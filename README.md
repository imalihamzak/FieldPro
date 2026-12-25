# FieldPro

FieldPro is a field service management application for small HVAC and plumbing teams. It follows a service request from the first call through scheduling, on-site work, estimate approval and payment.

![Dispatch board with a request queue and technician availability](docs/screenshots/dispatch.png)

## Run locally

Use Node.js 24.12+ or 26, npm and MongoDB. The default database connection is `mongodb://127.0.0.1:27017`.

```sh
git clone https://github.com/imalihamzak/FieldPro.git
cd FieldPro
npm ci
npm run setup:demo
npm run dev
```

Setup creates a local `.env` from the example if needed and prepares the sample data. On subsequent starts, run `npm run dev`. The development command builds the React client and serves it alongside the API at [localhost:4173](http://localhost:4173/).

For a containerized setup, run `docker compose up --build` from the repository root with ports 4173 and 27017 free. Compose runs the web app, MongoDB and the reminder worker.

## Walk through a service call

Select **Try the demo** on the home page, then **Try a repair** from the dashboard. A new visitor gets an isolated set of fictional customers and jobs.

1. **Dispatch** — Assign Maya Chen’s urgent AC repair to a technician. The scheduler checks qualifications, working hours, breaks and travel time.
2. **Field work** — Start the visit on mobile, add a photo, record the diagnosis and prepare an estimate.
3. **Approval** — Review the customer’s view of the visit, approve the estimate and exchange messages in the job conversation.
4. **Billing** — Finish the checklist, issue the invoice and simulate a payment. Download the receipt and check collections in the owner dashboard.

The [walkthrough](docs/DEMO.md) covers all six roles, sample logins and testing in two browser profiles. The demo uses simulated payments, route tracking and outbound notifications. Use fictional data only.

| Technician | Customer |
| --- | --- |
| ![Technician visit details](docs/screenshots/technician.png) | ![Customer visit tracking](docs/screenshots/tracking.png) |

## Engineering notes

- **React and TypeScript** power the dispatch board, mobile work orders, customer portal and job inbox. Messages support quoted replies, reactions and read receipts.
- **Express and MongoDB** enforce role and company access on the server. Revision checks prevent overlapping changes from silently overwriting each other.
- **Billing** stores money in integer cents, versions estimates and checks payment event IDs to prevent duplicate collections.
- **Background processing** handles visit reminders, expired estimates and notification retries.

## Verification

See the [testing guide](docs/QA.md) for individual checks. Run `npm run verify` with MongoDB and Google Chrome available. It runs ESLint, TypeScript, unit tests, a production client build, API tests and a Playwright walkthrough. To use Microsoft Edge, set `BROWSER_CHANNEL=msedge`.

Integration and browser tests use temporary databases. Set `TEST_MONGO_URI` to a dedicated MongoDB instance with permission to create and drop test databases. The default is local MongoDB. Browser tests refresh the screenshots under `docs/screenshots/`.

## Documentation

[Architecture](docs/ARCHITECTURE.md) · [HTTP API](docs/API.md) · [Demo guide](docs/DEMO.md) · [Deployment](docs/DEPLOYMENT.md)
