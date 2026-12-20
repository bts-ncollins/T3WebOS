# Phase 4 interaction audit

Reviewed against the installed T3 Code nightly `0.1.17-nightly.20261217.6360`, protocol 2, on 20 December 2026. The scope is user interactions with a thread and its running work. The TV uses the same [Actions panel](../app/actions.js) on every dashboard, in the list and in all three reader modes.

Use Actions as the design reference for future TV modals. Keep the underlying screen visible, show the current context above the controls, and give remote focus a clear outline. Back should return to the previous step or close the modal and restore the original view.

## What signals an interaction

The live shell supplies a compact summary. A pending runtime request, actionable plan or pending guest message marks a thread as needing input. The number on **Actions** counts threads. The badge beside **Requests** counts individual requests in the loaded thread. Feedback, handoffs and workflow choices can appear in the detail view without a shell flag.

Settling a thread hides its pending requests and clears any open request review. The TV leaves those requests untouched in T3. Completing a run alone does not suppress requests.

The [projection reader](../app/interactions.js) joins runtime requests to turn items by request ID. It fetches full history when the bounded projection indicates missing details. It also checks the available handoff destinations and the associated workflow when present. Use Blue to refresh after a change elsewhere. Closing the panel discards local edits.

## Request handling

| T3 signal | TV behaviour |
| --- | --- |
| `command`, `file-read`, `file-change`, `permission`, `mcp-elicitation` | Show the prompt, reason, app, hooks and warnings where supplied. Use advertised decisions, including session grants. Only show a permanent grant if offered. Project-wide policy changes require the computer. |
| Live approval with feedback | Send optional feedback with a decline only. |
| `user_input` with live delivery | Render the questions, options, custom input and selection limits. Send the option value when supplied. Allow cancellation without an answer. |
| `user_input` with message delivery | Submit a response or dismiss it using `thread.user-input.dismiss`. |
| `auth_refresh`, `dynamic_tool_call`, unknown or incomplete request | Leave provider operations with the provider. Show a computer fallback without inventing an approval. |
| `not_resumable` | Show the reason when available. Never offer a response to a resolved, cancelled or expired request. |
| `proposed_plan` | Read the active plan, request revisions or implement it with its source reference. Leaving plan mode and dispatching work are separate commands. If the second fails, check the mode and run on the computer. |
| `secret_request` | Decline on the TV or supply credentials privately on the computer. No TV password or token entry for a thread. |
| `link_request` | Review the requested access. Machine pairing and access management stay on the computer. |
| `feedback_request` | Review the report and send without attaching the conversation, or decline. |
| `handoff_request` | Pick an eligible destination and project or decline. Unavailable destinations require the computer. |
| Guest message | Review text and attachment names. Submit the guest message by ID or dismiss it. |
| Linked workflow | Choose an advertised answer and include a reason when required. Resume paused work or cancel the workflow. |

## Direct controls

- **Message** supports immediate dispatch, explicit queueing, steering and restart. Steering and restart specify the run ID.
- **Run & queue** supports interruption, holding and resuming the queue, promoting a message to steering, starting, editing, moving or cancelling queued work, retrying preparation and continuing interrupted or failed work. You can stop individual agents and workflows, stop a thread with delegated work and request a force stop when the shell reports an outstanding stop.
- **Thread** supports pinning, settling, snoozing for an hour, reversing those choices, renaming, archiving and switching between default and plan mode.
- **New thread** uses the project’s default model or the model of an available thread in that project. It starts in the project root with approval required. Projects without a known model need setup on the computer.
- **TV session** shows the local access level. Forgetting a session removes the local token. Revoke old sessions separately in T3.

**Thread** displays the current model. Interactive sessions can choose another model on the same provider using the T3 provider catalogue. **Run & queue** opens read-only agent conversations by child thread ID, including children omitted from the dashboard. Unlinked agents show a task summary where available.

Use desktop T3 for file uploads, provider sign-in, provider switches, advanced model options and runtime permissions, workspace and Git operations, checkpoint rollback, forks, machine administration and standalone workflow management. TV messages and question answers are text only.

## Delivery and verification

The [client](../app/client.js) accepts read-only pairing or read plus operate. The latter grants real command authority. Do not grant it on an untrusted network or shared TV. The server address is supplied at build time.

A review captures the target and checks current thread state before dispatch. This reduces stale submissions but cannot make a read and a later write atomic. Commands use a new socket ticket. The client waits for the RPC receipt, blocks duplicate confirms and never retries a write automatically. A receipt confirms T3 accepted the command. It does not guarantee the resulting run will succeed.

- **Isolated T3 server** — Verified scoped pairing, command acknowledgements, thread creation, pinning, snoozing, deferred dispatch, queueing, editing, cancelling and stopping with disposable data.
- **Chromium fixtures** — Exercised remote navigation across all surfaces, request types, review and cancellation, stale answers, read-only access, long plans, workflow choices, queue controls and new thread creation. Screenshots use synthetic data.
- **Automated client tests** — Check scope enforcement, missing receipts, command construction, request matching and answer validation.
- **Remaining hardware checks** — Physical Magic Remote, webOS keyboard and live provider approval flows on an interactively paired TV.
