import hashlib
import json
import unittest
from datetime import datetime, timedelta, timezone
from pathlib import Path
from unittest.mock import Mock, patch

from alerts import Alerts, quiet_now
from events import Connection, GROUPS, LABELS
from feed import Feed, FeedError
from notify import deliver, listen, status
from tv import TV, TVError


def request(tid, rid="first", **fields):
    return dict(id=tid, pendingRuntimeRequest={"id": rid, "kind": "user_input"}, **fields)


class PolicyTests(unittest.TestCase):
    def setUp(self):
        self.alerts = Alerts()
        self.alerts.snapshot([request("existing")], 0)

    def test_startup_and_reconnect(self):
        a = self.alerts
        a.snapshot([request("existing")], 4)
        self.assertEqual(a.take(10), 0)
        a.snapshot([request("existing", "second")], 15)
        self.assertEqual(a.take(20), 1)
        a.snapshot([], 21)
        a.snapshot([request("existing", "second")], 24)
        self.assertEqual(a.take(60), 0)

    def test_burst_count_by_thread_and_cooldown(self):
        a = self.alerts
        a.event(dict(kind="thread.updated", thread=request("a", pendingGuestMessageCount=1)), 2)
        a.update(dict(id="b", hasActionableProposedPlan=True, latestRunId="r"), 5)
        a.event(dict(kind="snapshot", snapshot={"threads": []}), 6)
        self.assertEqual(a.take(6), 0)
        self.assertEqual(a.take(7), 2)
        a.update(request("a", "another"), 11)
        self.assertEqual(a.take(36), 0)
        self.assertEqual(a.take(37), 1)

    def test_cancelled_by_authoritative_recheck(self):
        a = self.alerts
        a.update(request("a"), 1)
        self.assertTrue(a.due(6))
        a.snapshot([{"id": "a"}], 6)
        self.assertEqual(a.take(6), 0)

    def test_settlement_archiving_and_removal(self):
        a = self.alerts
        for tid in "abcd":
            a.update(request(tid), 1)
        a.update(request("a", settledOverride="settled"), 2)
        a.update(request("b", settledAt="now"), 2)
        a.event(dict(kind="thread.updated", thread=request("c"), location="archive"), 2)
        a.event(dict(kind="thread.removed", threadId="d"), 2)
        self.assertEqual(a.take(10), 0)
        a.update(request("a", "fresh", settledAt="then", settledOverride="unsettled"), 11)
        self.assertEqual(a.take(16), 1)

    def test_guest_counts_and_expiry(self):
        a = self.alerts
        a.update(dict(id="g", pendingGuestMessageCount=2), 1)
        self.assertEqual(a.take(6), 1)
        a.update(dict(id="g", pendingGuestMessageCount=1), 7)
        self.assertEqual(a.take(40), 0)
        a.update(dict(id="g", pendingGuestMessageCount=2), 41)
        self.assertEqual(a.take(131), 0)

    def test_quiet_hours_drop_instead_of_deferring(self):
        for hours, hour, expected in [("23:00-07:00", 0, True), ("23:00-07:00", 7, False),
                                      ("08:00-16:00", 8, True), ("08:00-16:00", 18, False)]:
            self.assertEqual(quiet_now(hours, datetime(2026, 1, 1, hour)), expected)
        a = self.alerts
        a.update(request("a"), 1)
        a.update(request("b"), 2, silent=True)
        self.assertEqual(a.take(6, silent=True), 0)
        a.snapshot([request("a"), request("b")], 10)
        self.assertEqual(a.take(20), 0)


    def test_lifecycle_and_agent_results(self):
        for group, states in [('work', ['running','completed','queued','preparing','starting','rolled_back']),
                              ('problems', ['cancelled','interrupted','failed','waiting']),
                              ('agents', ['running','completed','queued','failed','waiting','interrupted','cancelled'])]:
            for state in states:
                a = Alerts([group])
                a.snapshot([], 0)
                lineage = dict(relationshipToParent='subagent') if group == 'agents' else {}
                thread = dict(id='x', latestRunId='r', status=state, title='private', lineage=lineage)
                a.update(thread, 2)
                self.assertEqual(a.take(8), 1)
                label = GROUPS[group][('agent-' if group == 'agents' else '') + state]
                self.assertEqual(a.message, "T3 Code  |  " + label)
                a.snapshot([thread], 20)
                self.assertEqual(a.take(50), 0)

    def test_mixed_batch_privacy_and_filters(self):
        a = Alerts(['all'])
        a.snapshot([{'id':'a'}], 0)
        t = request('a', pendingBackgroundTasks=[dict(kind='monitor', taskId='private')],
                    status='failed', latestRunId='private', modelSelection={'model':'private'})
        a.update(t, 1)
        self.assertEqual(a.take(7), 1)
        self.assertEqual(a.message, 'T3 Code  |  Question waiting · Run failed · Monitor pending · +1 more')
        a.update(dict(t, status='completed', settledAt='now'), 8)
        self.assertEqual(a.take(40), 0)
        self.alerts.update(dict(id='a', status='completed', latestRunId='r'), 1)
        self.assertEqual(self.alerts.take(8), 0)
        self.assertEqual(self.alerts.current['a'], set())

    def test_connection_threshold_and_quiet(self):
        c = Connection()
        self.assertIsNone(c.change(False, 100, False))
        c.change(True, 101, False)
        self.assertIsNone(c.change(False, 160, False))
        self.assertIn('lost', c.change(False, 162, False))
        self.assertIsNone(c.change(False, 260, False))
        self.assertIn('restored', c.change(True, 270, False))
        self.assertIsNone(c.change(False, 390, True))
        self.assertIsNone(c.change(True, 400, False))

    def test_resumed_or_undated_threads_are_not_new(self):
        a = Alerts(['changes'])
        a.snapshot([], 0)
        for i, created in enumerate(['2020-01-01T00:00:00Z', 'invalid', None, '2020-01-01']):
            a.update(dict(id=str(i), createdAt=created), 1)
        a.update(dict(id='fork', createdAt='2020-01-01T00:00:00Z',
                      lineage={'relationshipToParent': 'fork'}), 1)
        self.assertEqual(a.take(7), 0)
        a.update(dict(id='new', createdAt=(a.baseline + timedelta(seconds=8)).isoformat()), 8)
        self.assertEqual(a.take(14), 1)
        self.assertEqual(a.message, 'T3 Code  |  New thread')

    def test_every_catalogued_thread_event_can_trigger(self):
        covered = set()

        def transition(before, after):
            batch = Alerts(['all'])
            batch.snapshot([] if before is None else [dict(id='test', **before)], 0)
            batch.update(dict(id='test', **after), 1)
            covered.update(kind for _, kind, _ in batch.pending)

        for kind in ['command', 'file-read', 'file-change', 'permission', 'mcp-elicitation',
                     'user_input', 'other']:
            transition({}, dict(pendingRuntimeRequest={'kind':kind, 'id':'req'}))
        transition({}, dict(hasActionableProposedPlan=True, pendingGuestMessageCount=1,
                            blockedOnThreadWait=True, latestRunStopRequested=True, lastError='private',
                            usageLimitResetAt='later', limitRecovery={'autoResume':True}))
        for status in ['queued','preparing','starting','running','waiting','completed',
                       'cancelled','interrupted','failed','rolled_back']:
            for relationship in [None, 'subagent']:
                transition({}, dict(status=status, latestRunId='r', lineage={'relationshipToParent':relationship}))
        tasks = dict(pendingBackgroundTasks=[{'kind':kind,'taskId':kind}
                     for kind in ['subagent','command','monitor','background_task']])
        transition({}, tasks)
        transition(tasks, {})
        created = (datetime.now(timezone.utc) + timedelta(seconds=10)).isoformat()
        transition(None, dict(createdAt=created))
        transition(None, dict(createdAt=created, lineage={'relationshipToParent':'fork'}))
        changed = dict(modelSelection={'model':'new'}, interactionMode='plan', runtimeMode='auto',
                       branch='new', pinnedAt='now', snoozedUntil='later', goal={'status':'active'})
        transition({}, changed)
        transition(changed, {})
        for snapshot in [{'mergedAt':'now'}, {'closedAt':'now'}, {'isDraft':True}, {'isDraft':False}]:
            transition({}, dict(pullRequests=[{'url':'private','snapshot':snapshot}]))
        self.assertEqual(covered, LABELS.keys() - GROUPS['connection'].keys())


class TransportTests(unittest.TestCase):
    def test_status_io_failure_does_not_stop_listener(self):
        data = {}
        with patch.object(Path, 'write_text', side_effect=OSError('disk full')):
            status(data, 'Connecting')
        with patch.object(Path, 'write_text'), patch.object(Path, 'replace', side_effect=PermissionError()):
            status(data, 'Live')
        self.assertEqual(data['state'], 'Live')

    @patch('tv.protect')
    def test_cached_pairing_checks_pin_and_reloads_after_rotation_or_decline(self, protect):
        tv = TV('192.0.2.2', Path('.'))
        tv.store = Mock()
        tv.store.read_text.return_value = 'original'
        ws = Mock()
        ws.socket.getpeercert.return_value = b'test'
        ws.recv.return_value = '{"type":"registered"}'
        cert = hashlib.sha256(b'test').hexdigest()
        protect.side_effect = lambda record, _: json.dumps({'cert':cert, 'key':record})
        tv.register(ws)
        tv.register(ws)
        protect.assert_called_once_with('original', False)
        tv.store.read_text.return_value = 'rotated'
        tv.register(ws)
        registration = json.loads(ws.send.call_args.args[0])['payload']
        self.assertEqual(registration['client-key'], 'rotated')
        info = Path(__file__).resolve().parents[1] / 'app' / 'appinfo.json'
        self.assertEqual(registration['manifest']['appVersion'], json.loads(info.read_text())['version'])
        ws.recv.return_value = '{"type":"error"}'
        with self.assertRaisesRegex(TVError, 'declined'):
            tv.register(ws)
        ws.recv.return_value = '{"type":"registered"}'
        tv.register(ws)
        self.assertEqual(protect.call_count, 3)
        ws.socket.getpeercert.return_value = b'changed'
        ws.send.reset_mock()
        with self.assertRaisesRegex(TVError, 'certificate'):
            tv.register(ws)
        ws.send.assert_not_called()

    @patch('feed.http.client.HTTPConnection')
    def test_expired_session_renews_on_reconnect(self, connection):
        feed = Feed(3773)
        feed.token = 'expired'
        feed.renew_at = float('inf')
        connection.return_value.getresponse.return_value.status = 401
        with self.assertRaises(FeedError):
            feed.threads()
        self.assertIsNone(feed.token)
        connection.return_value.close.assert_called_once()
        with patch('feed.subprocess.run', return_value=Mock(returncode=0, stdout='replacement')) as issue:
            feed.authorize()
            feed.authorize()
            issue.assert_called_once()
            self.assertEqual(feed.token, 'replacement')

    def test_pin_checked_before_register(self):
        tv = TV("192.0.2.2", Path("."))
        tv.store = Mock()
        ws = Mock()
        ws.socket.getpeercert.return_value = b"changed"
        with patch("tv.protect", return_value='{"cert":"different","key":"secret"}'):
            with self.assertRaises(TVError):
                tv.register(ws)
        ws.send.assert_not_called()

    def test_timeout_no_replay_or_error_content(self):
        tv = Mock()
        tv.toast.side_effect = TimeoutError("private")
        data = {"accepted": 0}
        deliver(tv, "test", data)
        tv.toast.assert_called_once()
        self.assertNotIn("private", json.dumps(data))
        self.assertEqual(data["accepted"], 0)

    @patch("notify.status")
    @patch("notify.STOP")
    @patch("notify.monotonic")
    def test_stream_to_generic_toast(self, clock, stop, status):
        clock.return_value = 1000
        stop.exists.return_value = False
        feed, tv = Mock(), Mock()
        threads = [request("a", title="private"), request("b"), request("c")]
        feed.threads.side_effect = [[], threads[:2]]

        def stream(_):
            yield [{"kind": "thread.updated", "thread": t} for t in threads]
            clock.return_value += 6
            yield []
            stop.exists.return_value = True

        feed.stream.side_effect = stream
        listen(feed, tv, "")
        tv.toast.assert_called_once_with("T3 Code  |  2 threads need your input")
        self.assertEqual(feed.threads.call_count, 2)
