# Testing FieldPro

Run `npm run verify` after installing the dependencies. MongoDB must be reachable and Google Chrome must be installed for the browser suite. The default browser channel is `chrome`. Set `BROWSER_CHANNEL=msedge` to use Edge.

## Checks

| Command | Coverage |
| --- | --- |
| `npm run lint` | ESLint on the client, server and shared domain code |
| `npm run typecheck` | Strict TypeScript checks including the test suite |
| `npm test` | Fractional quantities and rounding, daylight saving transitions, scheduling conflicts, intake parsing |
| `npm run build` | Client bundle, CSS and static assets |
| `npm run test:integration` | Account access across six roles, session isolation, work orders, billing, file permissions, support and conversations |
| `npm run test:e2e` | Chrome walkthrough of scheduling, technician updates, estimate approval, invoice and receipt PDFs, payment, booking, mobile navigation and chat |

Build the application before running the browser suite on its own. The full verification command does this automatically.

## Database isolation

The test runner launches a separate HTTP server on a loopback port for each suite. It creates randomly named `fieldpro_test_*` databases and drops them on completion. The login matrix runs separately so it does not consume the API suite's authentication rate limit.

Set `TEST_MONGO_URI` to an isolated instance with permission to create and drop test databases. It defaults to `mongodb://127.0.0.1:27017`. Use synthetic records throughout.

## Walkthrough

The [dispatch board](screenshots/dispatch.png) starts with four unassigned jobs. Assign the urgent repair, follow the [technician](screenshots/technician.png) and [customer](screenshots/tracking.png) views, approve the [estimate](screenshots/approval.png) and inspect the [paid invoice](screenshots/paid.png). The [owner dashboard](screenshots/owner.png) should show exactly one additional $250 collection. The [platform view](screenshots/platform.png) shows company and worker status.

The browser suite also checks keyboard navigation, focus behavior, reduced motion, a range of viewport sizes and selected axe accessibility rules. Automated checks cover specific states. Physical devices, screen readers, other browser engines and hosted environments require separate testing.

## Additional manual checks

- Send a message from a dispatcher and open the same repair using a customer guest link in a second browser profile. Check reactions, quoted replies and the read receipt after scrolling back to the latest message.
- Drag a request into a busy slot and try a technician who is on leave. Confirm an alternative slot fits the service duration and travel buffer.
- Put a job on hold for parts, schedule a return and confirm that the work history stays on the same record.
- Test slow connections, loss of connectivity, simultaneous edits and service restarts before deploying a shared demo.
