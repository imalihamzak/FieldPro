# FieldPro HTTP API

The prefix is /api/v1. Send JSON for POST requests with X-FieldPro set to 1. Keep the session cookies. Browser origins must match BASE_URL. Responses include X-Request-ID. Request examples below are independent illustrations. Replace IDs, dates, command keys and revision numbers with the ones from your session. Use a fresh command key for each intention and reuse it on retries.

| Method and path | Purpose |
| --- | --- |
| GET /health | Mode and worker heartbeat |
| POST /auth | kind selects demo, login, logout, signup, forgot, redeem, inviteWindow, join or reset |
| GET /state | Role-projected company, signed-in user, optional fixture identities, admin directory, clock and worker |
| GET /jobs?q=maya&status=Scheduled&from=2026-12-01&to=2026-12-31&page=1&limit=25 | Authorized items, total, page and limit. Dates are inclusive. Maximum page size is 100. |
| GET /book/:slug | Public company name, service area, day and services |
| POST /book/:slug | New fictional contact, address, ZIP, service, preferred day/window, issue and optional image. Returns a reference. |
| POST /action | Authorized command against the current company revision |
| POST /upload | Job ID, kind and JPEG/PNG data URL under data. Maximum image size is 3 MB. |
| GET /files/:job/:id | Authorized media, invoice or estimate PDF. Add ?receipt=paymentId for a receipt. |

## Job conversations

Use POST /action with the current `rev`, a unique `key` and one of these actions. Owners, dispatchers and billing users can message their company's customers. Customers have access to their own jobs. FieldPro derives the sender and recipient from the session and job. No external messages are sent.

| Action | Fields and behavior |
| --- | --- |
| `sendMessage` | `job`, `text` (1–2,000 characters after trimming) and optional `replyTo` referencing a message on this job. Returns the new message ID. |
| `react` | `job`, message `id`, and `emoji` from the shared reaction list. A new emoji replaces this user's previous one. An empty string removes it. |
| `read` | Optional `job` limits read receipts to a single conversation. Omit it to mark all accessible messages read. |

A reaction or quoted reply also marks the referenced message read. The first read by the other side of a chat sets `seenAt`. Service notification delivery status remains separate from conversation receipts.

## Examples

Start a local dispatcher session with POST /auth.

```json
{"kind":"demo","slug":"cedar","id":"dispatch"}
```

A successful sign-in sets a session cookie and returns {"ok":true}. Read GET /state for company.rev and the company-local day. Assign the urgent request using POST /action.

```json
{"action":"assign","rev":0,"key":"assign-1","job":"repair","tech":"tech0","day":"2026-12-24","start":630,"duration":75,"priority":"Urgent"}
```

Successful commands usually return {}. GET /state then contains a visit with status Scheduled and the selected technician. A conflict returns HTTP 409, for example {"error":"Data changed. Review the latest record and retry."}. A booking command returns a job ID and a reference. Request validation uses 400 or 422. Session expiry uses 401, authorization failures use 403 and rate limits use 429.

Switch to Alex using POST /auth with kind demo and id tech0. Progress one step at a time using separate POST /action calls. Read the updated revision between commands.

```json
{"action":"progress","rev":1,"key":"route-1","job":"repair","next":"En route","share":true}
```

Then use Arrived and In progress. Create a draft as the technician. The first version uses an empty predecessor ID.

```json
{"action":"draft","key":"quote-1","rev":4,"job":"repair","version":"","due":"2027-01-07","tax":0,"discount":0,"items":[{"name":"Diagnostic visit","price":8900,"qty":"1"},{"name":"Replacement capacitor","price":6500,"qty":"1"},{"name":"Labor","price":9600,"qty":"1"}]}
```

The resulting quote has total 25000. Send it as office staff, approve as client0, then complete the work as Alex before using the office invoice action. Each JSON line below represents a separate request with the proper role.

```jsonl
{"action":"send","key":"send-1","rev":5,"job":"repair","version":"quoteId"}
{"action":"approve","key":"approve-1","rev":6,"job":"repair","version":"quoteId","comment":"Please proceed"}
{"action":"invoice","key":"invoice-1","rev":9,"job":"repair","version":"quoteId"}
{"action":"pay","key":"pay-1","rev":10,"job":"repair","invoice":"invoiceId","amount":25000,"event":"event-1","outcome":"success"}
```

The payment response is {}. The refreshed invoice contains one payment for 25000 cents. A repeated event has no additional credit. A repeated command key can return {"duplicate":true}. Other outcomes are decline, cancel, duplicate, delay and staff-only cash. To finish a pending event, submit success with the same event and amount and a new command key. A refund uses action refund with ref set to the original positive event and a distinct new event.

Other commands include book, cancel, work, sample, note, read, expire, decline, manual, adjust, remind, customer, profile, archive, property, asset, recurring, ticket, reply, review, settings, catalog, invite, member, plan, suspend, company, failMessage, retry and clock. See the handlers in server/operations.ts, server/manage.ts and server/finance.ts. There are no external webhook endpoints.

