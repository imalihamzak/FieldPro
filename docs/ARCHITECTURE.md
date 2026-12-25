# FieldPro architecture

## Boundaries

The browser runs a React application compiled from strict TypeScript. The small build script transpiles JSX and bundles the locally installed CommonJS modules into dist/app.js. Express serves the assets, History API fallback and /api/v1 routes. A process-local rate counter, Origin check, required custom request header and same-site HTTP-only cookies protect the local demo's mutation endpoints. The client never receives password hashes or account-token digests. Local provider simulations use no remote scripts, API accounts or secrets.

The Node server uses the MongoDB driver directly. Migration 1 lives in server/db.ts in migrate(). It creates lookup indexes on company scope/slug, identity email, job customer, status, technician, visit day, number, session owner and media links, plus expiration indexes. It records the applied version in migrations. Setup and process startup call the same migration. The fixture factory in server/seed.ts creates separate templates and date-relative visitor companies. Application work is stored in fieldpro_demo by default.

## Data model and consistency

- Each company document is keyed by visitor scope plus company slug. It contains users and memberships, customers with properties and assets, service definitions, staff qualifications and schedules, jobs with nested visits and logs, estimates, invoices, financial events, tickets, reviews, activity and captured messages. A pending request is the initial state of its job. Its reference survives scheduling and returns.
- A job references a customer and one of their properties. Visits reference active technicians from that company. A returning visit appends to the same history. Rescheduled and cancelled assignments stop blocking time. A waiting-for-parts visit retains its work and part information. The latest visit drives the live board.
- The company is an atomic write boundary for a small demo. A command must match a company revision. MongoDB replaces the document only if that revision still matches. A competing edit gets HTTP 409. The last 1,000 command keys are remembered per company and actor. The payment ledger additionally checks event identifiers. Separate blobs use an insert and compensating delete on failed company save. Onboarding and sandbox reset involve several documents and are not replica-set transactions.
- Single-company aggregation limits throughput, creates conservative write conflicts and must remain well below MongoDB’s document size limit. A larger system would partition visits, audit, ledger and messages into indexed collections with transactional reservations and outbox writes. The state endpoint currently returns an authorized snapshot. The jobs endpoint paginates. Reports aggregate the authorized snapshot in React.
- Sessions and guest invitations are separate records with random secrets stored as digests. Session authorization checks membership state and epoch on every request. Passwords use bcrypt. Role switching rotates sessions and expiry applies to both sessions and demo companies. Uploaded JPEG/PNG bytes are stored in the private files collection. Downloads recheck the session, selected company, job, photo visibility or document version. Demo thumbnails are original public illustrations.
- Actual timestamps use UTC. Appointments retain the service date and integer minutes in company time, together with their UTC instant. The scheduling helper rejects nonexistent and ambiguous wall times. The demo clock is an offset on the company. It never extends session lifetime.

## Capabilities

| Role | Primary access |
| --- | --- |
| Platform | Directory, counts, administrative changes, suspension and worker health |
| Owner | Operations, settings, staff, plans, billing, reports and reviews |
| Dispatcher | Queue, scheduling, customers, support, messages, quotes and invoice preparation |
| Technician | Assigned work, simulated travel, visit state, job logs, draft estimates and media |
| Billing | Quotes, invoices, payments, adjustments, reminders, reports and CSV |
| Customer | Own properties, requests, customer-safe tracking and messages, approvals, payments, tickets and reviews |

A sandbox contains both Cedar and Riverbend. Each company is filtered separately. Demo identity selection is deliberate impersonation of assigned fixtures only. A browser profile has one active session. A five-minute single-use guest token allows another profile to attach to the same visitor scenario. Browser polling runs every two seconds in Messages and every five seconds elsewhere and displays a stale status on disconnection. Technician work log inputs are temporarily backed up in session storage.

## State and money

Visits follow scheduled, en route, arrived, in progress and completed. The server checks the actor and requested next state. Assignment also checks qualifications, leave, working hours, breaks and buffers. Departure optionally starts route simulation. Arrival or cancellation ends it. The map estimates travel from synthetic coordinates and never requests GPS.

Each estimate revision receives a new identifier. Drafts are hidden from customers. Only the current sent version can be approved or declined. Conversion copies the approved version once. Manual invoices are allowed on jobs without a quote. Amounts are integer cents. Quantities allow three decimal places. Each extended line is rounded half up to cents, a fixed discount is deducted, then tax in basis points is rounded half up. A valid total is positive. Refunds reference and cannot exceed the remaining part of a positive payment. A paid state follows a zero adjusted balance. Net collections use dated signed ledger entries. Subscription history is stored separately.

## Simulators

The local intake parser extracts service, urgency and a time preference and leaves the draft for staff confirmation. The local map is schematic. Email and SMS are captured with the company footer and customer preference. A worker checks pending retries, quote expiry, next-day and overdue reminders every 15 seconds. Identifiers prevent repeated reminders for the same visit or invoice day. Historic captures stay visible. Payment success, duplicate events, pending delivery, decline, cancellation, cash, adjustments and refunds use the same server-side ledger. No webhooks or third-party network integrations are required.

