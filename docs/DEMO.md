# FieldPro demo guide

Open http://localhost:4173/ in a new browser profile and choose **Try the demo** to reach Dispatch. The home page remains available at / after signing in. The day starts at 10:15 AM on the Austin calendar date at sandbox creation. Time continues normally. The clock menu advances the active demo company's clock. No change is made to the computer clock. The reset icon restores this visitor's demo after confirmation.

## Accounts

Use **Demo** in the top bar or go to /demo/roles. For password login at /login, every fixture uses `FieldPro-Demo-2026!` in local mode only.

| Role | Cedar Air & Heat | Riverbend Plumbing |
| --- | --- | --- |
| Platform | platform@fieldpro.test | Same sandbox directory |
| Owner | owner@cedar.test | owner@riverbend.test |
| Dispatcher | dispatch@cedar.test | Owner handles dispatch |
| Billing | billing@cedar.test | Owner handles billing |
| Technician | alex@cedar.test, jamie@cedar.test, marcus@cedar.test, sofia@cedar.test, james@cedar.test, priya@cedar.test, ben@cedar.test, chloe@cedar.test | tech@riverbend.test, kai@riverbend.test |
| Customer | maya@cedar.test, ethan@cedar.test | customer@riverbend.test, julia@riverbend.test |

The role picker issues a real session. A job drawer also offers **View as** to retain that record when allowed. To keep two identities open, use the share icon beside an identity and paste the generated link into a **separate browser profile or private window**. The link works once for five minutes. Tabs in the same profile share a cookie. Messages refreshes every two seconds. Other views refresh every five seconds. An unrelated new visitor starts with new data.

## Try the inbox

1. As Jordan, open **Messages** and choose Maya's AC repair. Each job has its own conversation with the latest estimate number, if available. Use **View job** for the service record.
2. Send a short arrival update. Enter sends and Shift+Enter adds a line. Hover over a message for reply and reaction controls. On a phone the controls sit beside each message.
3. Switch to Maya or use her guest link in a separate profile. Open **Messages**, select the same repair, react to the update and send a quoted reply. Tap an existing reaction to add or remove your own.
4. In Jordan's account, a single check means sent. A double check means the customer has read the message. Customer messages receive a double check when a member of the service team reads them. Open chats check for changes every two seconds. Messages stay in FieldPro.

## The $250 repair

1. Open **Try a repair**. The highlighted step switches to the relevant person and opens the urgent AC repair. Each step still needs your input. Select **Repair guide** inside the job, or close it and use the top toolbar again. If a step was already completed you can reopen an earlier role.
2. As Jordan, open Maya's urgent request, check **Property history & equipment**, select **Assign technician**, pick Alex Rivera, review the available morning time and confirm. Find the captured confirmation under Messages.
3. As Alex, open the new morning visit in **My day**. Leave simulated sharing on, go en route, then switch to Maya to see tracking. Return to Alex, mark arrival and start work. Sharing stops at arrival.
4. Expand **Photos & attachments**. Add a before illustration or JPEG/PNG. Enter “Failed capacitor” in Diagnosis and save the work log. Select **Create estimate**. Verify $89 for diagnosis, $65 for the replacement capacitor and $96 for labor. Leave tax and discount at zero. Save the draft.
5. Jordan reviews and sends the estimate. Maya approves the $250 version. Return to Alex, use **After** in the photo selector and attach the second image. Check the four tasks, enter the repair summary, save the work log and complete the visit.
6. As Jordan, choose **Convert to invoice** and retain the default due date. As Maya, download the invoice PDF, keep the successful simulator outcome and pay. The drawer shows $0 outstanding and a receipt PDF. Open the owner overview to see $250 added once to collections.

## Other paths

- For a fresh request use Maya’s **Request service**, select a property, describe the issue and attach a sample or a photo. The customer receives a reference and sees a pending request. Use **View as** for this new job. The guided checklist always targets the original urgent fixture. Anonymous visitors can use /book/cedar with a new fictional email and a ZIP starting with 787.
- Use **Intake** to review the local parser. Select the property when the customer has more than one. Confirm the date and service before creating work.
- Drag a queue card into a technician row, or open it using Enter and assign with the keyboard. Try Alex’s existing afternoon visit or Chloe's leave. Select a suggested alternative. Reschedule or cancel from the drawer.
- Alex can save a diagnosis and a required part using **Waiting for parts**. Jordan finds that status in Jobs, schedules a return on the same record and advances the company clock if required.
- Decline an estimate, revise in the office, send it and approve the new version. For payments try decline, cancellation, $100 partial, duplicate event, cash, refund or an adjustment. Check Payments and Reports. To exercise reminders, advance the clock past a due date and allow 15 seconds for the worker.
- Under Settings an owner can add services and prices, invite team members and manage seats. Local invites and password resets return a one-use inbox link. /signup creates an empty company. Invite a technician, accept the link, then sign back in as the owner to configure availability. For demo-only platform changes, switch to Sam.
- Only synthetic images and contacts should be used. All maps, payment results, intake suggestions, messages and plan changes are local.

