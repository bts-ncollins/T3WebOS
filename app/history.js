'use strict';
// Only retain operational fields. Discard messages, prompts, tool arguments and answers.
function historyRecord(t, data) {
  const p = data?.projection || {};
  const runs = (p.runs || []).map((r) => ({
    id: r.id,
    status: r.status,
    start: Date.parse(r.startedAt || r.requestedAt),
    end: Date.parse(r.completedAt),
    provider: r.providerInstanceId || r.modelSelection?.instanceId,
    model: r.modelSelection?.model,
  }));
  if (
    (!runs.length || (t.latestRunId && !runs.some((r) => r.id === t.latestRunId))) &&
    (t.latestRunCompletedAt || t.latestRunStartedAt)
  )
    runs.push({
      id: t.latestRunId,
      status: t.status,
      start: Date.parse(t.latestRunStartedAt),
      end: Date.parse(t.latestRunCompletedAt),
      model: t.modelSelection?.model,
      provider: t.modelSelection?.instanceId,
    });
  const attempts = new Map((p.attempts || []).map((a) => [a.id, a.runId]));
  const turns = new Map((p.providerTurns || []).map((turn) => [turn.id, attempts.get(turn.runAttemptId)]));
  for (const turn of p.providerTurns || []) {
    const r = runs.find((r) => r.id === turns.get(turn.id));
    if (!r) continue;
    const u = turn.turnTokenUsage;
    (r.usage ??= []).push({
      at: Date.parse(turn.completedAt || turn.startedAt),
      model: u?.models?.length === 1 ? u.models[0] : r.model,
      input: u?.inputTokens,
      output: u?.outputTokens,
      cached: u?.cachedInputTokens,
      write: u?.cacheCreationTokens,
      complete: u?.usageStatus === 'complete',
    });
  }
  return {
    detailed: !!data,
    id: t.id,
    partial: !data || !!data.hasMoreHistory,
    runs,
    agents: (p.subagents || []).map((a) => ({
      id: a.id,
      runId: a.runId,
      active: ['pending', 'running', 'waiting'].includes(a.status),
      start: Date.parse(a.startedAt),
      end: Date.parse(a.completedAt),
    })),
    requests: (p.runtimeRequests || [])
      .filter((q) => !['auth_refresh', 'dynamic_tool_call'].includes(q.kind))
      .map((q) => ({
        id: q.id,
        runId: turns.get(q.providerTurnId),
        pending: q.status === 'pending',
        start: Date.parse(q.createdAt),
        end: Date.parse(q.resolvedAt),
      })),
  };
}
async function readHistory(list, valid, progress) {
  // Limit concurrent transfers and don't keep full projections around on the TV.
  const records = [];
  let next = 0;
  async function worker() {
    while (next < list.length && valid()) {
      const t = list[next++];
      let data;
      try {
        data = await api('orchestration/threads/' + encodeURIComponent(t.id) + '/bounded?compactTurnItems=1');
      } catch {
        /* Shell-only coverage is labelled. */
      }
      if (!valid()) return;
      records.push(historyRecord(t, data));
      progress?.(records.length, list.length, records.at(-1));
    }
  }
  await Promise.all([worker(), worker()]);
  return records;
}
