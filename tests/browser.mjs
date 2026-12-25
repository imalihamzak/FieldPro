import { chromium } from "playwright";
import fs from "node:fs";
import assert from "node:assert/strict";
const browser = await chromium.launch({
    channel: process.env.BROWSER_CHANNEL || "chrome",
  }),
  base = process.env.BASE_URL || "http://localhost:4173";
const ctx = await browser.newContext({
    locale: "en-US",
    viewport: { width: 1440, height: 900 },
  }),
  p = await ctx.newPage();
await ctx.addInitScript({ path: "node_modules/axe-core/axe.min.js" });
p.setDefaultTimeout(10000);
const errors = [];
p.on("dialog", (d) => {
  errors.push("Unexpected native dialog: " + d.message());
  return d.dismiss();
});
const guided = async (text) => {
  await click("Close");
  await click("Try a repair");
  await dialog.getByRole("button").filter({ hasText: text }).click();
  await p.getByRole("dialog", { name: /FP-/ }).waitFor();
};
const data = () =>
  p.evaluate(() => fetch("/api/v1/state").then((r) => r.json()));
const net = (s) =>
  s.company.jobs
    .flatMap((j) => j.invoice?.payments || [])
    .reduce((a, b) => a + b.amount, 0);
p.on("pageerror", (e) => {
  errors.push(e);
  console.error(e);
});
p.on("response", (r) => {
  if (r.status() >= 400 && !r.url().includes("state")) {
    console.log(r.status(), r.url(), r.request().method());
    errors.push(r.status());
  }
});
const btn = (name) => p.getByRole("button", { name, exact: true }).first(),
  click = async (name) => btn(name).click(),
  dialog = p.locator("dialog[open]"),
  shot = async (name) => {
    await p.waitForTimeout(300);
    await p.screenshot({
      path: "docs/screenshots/" + name + ".png",
      fullPage: true,
    });
  };
const role = async (name) => {
  await p.locator(".demo").click();
  await dialog.locator(".identity").filter({ hasText: name }).click();
  await dialog.waitFor({ state: "hidden" });
};
fs.mkdirSync(".temp", { recursive: true });
fs.mkdirSync("docs/screenshots", { recursive: true });
try {
  // Process seeded reminders before the scripted repair. Otherwise the first
  // 15-second worker sweep can race a save and change the company revision.
  if (
    process.env.NODE_ENV === "test" &&
    /^fieldpro_test_[0-9a-f]{10}$/.test(process.env.DB_NAME || "")
  ) {
    assert((await ctx.request.get(base + "/api/v1/book/cedar")).ok());
    const { sweep } = await import("../server/worker.ts");
    const { mongo } = await import("../server/db.ts");
    try {
      await sweep();
    } finally {
      await mongo.close();
    }
  }
  await p.goto(base);
  await p.locator(".lp-hero").waitFor();
  assert.equal(new URL(p.url()).pathname, "/");
  await p.getByRole("link", { name: "Try the demo", exact: true }).click();
  await p.locator(".hot").waitFor();
  assert.equal(new URL(p.url()).pathname, "/app/dispatch");
  assert.equal(await dialog.count(), 0);
  await p.locator(".demo").click();
  const sheet = dialog.locator(":scope > section");
  await sheet.waitFor();
  assert(
    await sheet.evaluate((el) => {
      const frame = el.parentElement.getBoundingClientRect(),
        body = el.getBoundingClientRect();
      return (
        getComputedStyle(el.parentElement).overflow === "hidden" &&
        el.scrollHeight > el.clientHeight &&
        body.top > frame.top + 40 &&
        body.right < frame.right &&
        body.bottom < frame.bottom
      );
    }),
  );
  await click("Close");
  await shot("dispatch");
  const violations = await p.evaluate(async () =>
    (
      await window.axe.run(document, { runOnly: ["wcag2a", "wcag2aa"] })
    ).violations.map((x) => [x.id, x.nodes.slice(0, 4).map((n) => n.target)]),
  );
  console.log("axe dispatch", JSON.stringify(violations));
  assert.deepEqual(violations, []);
  const initial = net(await data());
  await p.locator(".hot").first().click();
  await click("Assign technician");
  await click("Confirm assignment");
  await dialog.locator(".field-error").waitFor();
  assert.equal(
    await p
      .getByRole("combobox", { name: "Technician", exact: true })
      .getAttribute("aria-invalid"),
    "true",
  );
  await p.getByRole("combobox", { name: "Technician", exact: true }).click();
  await p.getByRole("option", { name: /Alex Rivera/ }).click();
  await click("Confirm assignment");
  await dialog.waitFor({ state: "hidden" });
  await role("Alex Rivera");
  await p.setViewportSize({ width: 390, height: 844 });
  await p.locator(".narrow .panel").first().locator("button").click();
  await click("Go en route");
  await btn("Mark arrived").waitFor();
  await shot("technician");
  await guided("Maya · Approve");
  await shot("tracking");
  await guided("Alex · Start");
  await click("Mark arrived");
  await btn("Start work").waitFor();
  console.log("Assignment and arrival OK");
  await click("Start work");
  await dialog.locator("summary").filter({ hasText: "Photos" }).click();
  await click("Add sample illustration");
  await dialog.locator('img[alt="Before"]').waitFor();
  await dialog.locator('[name="diagnosis"]').fill("Failed capacitor");
  await click("Save work log");
  await dialog.getByText("Work log saved").first().waitFor();
  await click("Create estimate");
  await click("Save estimate draft");
  await dialog.getByText("Draft", { exact: true }).waitFor();
  await p.setViewportSize({ width: 1440, height: 900 });
  await p.setViewportSize({ width: 1440, height: 1140 });
  await guided("Jordan · Review");
  await click("Send estimate");
  await dialog.getByText("Sent", { exact: true }).waitFor();
  await guided("Maya · Approve");
  await btn("Approve $250.00").scrollIntoViewIfNeeded();
  await shot("approval");
  await click("Approve $250.00");
  await dialog.getByText("Approved", { exact: true }).waitFor();
  await guided("Alex · Record");
  await dialog.locator("summary").filter({ hasText: "Photos" }).click();
  await dialog.getByRole("combobox", { name: "Photo type" }).click();
  await p.getByRole("option", { name: "After", exact: true }).click();
  await click("Add sample illustration");
  await dialog.locator('img[alt="After"]').waitFor();
  for (let box of await dialog.locator('[name="checks"]').all())
    await box.check();
  await dialog
    .locator('[name="summary"]')
    .fill("Replaced capacitor and verified cooling.");
  await click("Save work log");
  await click("Complete visit");
  await dialog.getByText("Completed", { exact: true }).first().waitFor();
  await guided("Jordan · Issue");
  await click("Convert to invoice");
  await dialog.getByText("Invoice", { exact: true }).waitFor();
  await guided("Maya · Pay");
  const url = await dialog
    .getByText("Download PDF")
    .first()
    .getAttribute("href");
  const pdf = await ctx.request.get(base + url);
  assert((await pdf.body()).toString().startsWith("%PDF"));
  await click("Pay with simulator");
  await dialog.getByText("Paid", { exact: true }).waitFor();
  await p.reload();
  await dialog.getByText("Receipt PDF").waitFor();
  const receipt = await ctx.request.get(
    base + (await dialog.getByText("Receipt PDF").getAttribute("href")),
  );
  assert((await receipt.body()).toString().includes("Balance    USD 0.00"));
  await shot("paid");

  assert((await dialog.innerText()).includes("Balance $0.00"));
  await click("Close");
  await role("Casey Morgan");
  assert.equal(net(await data()) - initial, 25000);
  console.log("Repair, PDF, payment and balance OK");
  await p.setViewportSize({ width: 1440, height: 900 });
  await p.getByText("Business overview").waitFor();
  await shot("owner");
  await role("Sam Ellis");
  await p.getByText("Platform operations").waitFor();
  await shot("platform");
  await role("Jordan Lee");

  for (let [width, height] of [
    [1440, 900],
    [1280, 800],
    [768, 1024],
    [390, 844],
    [360, 800],
  ]) {
    await p.setViewportSize({ width, height });
    await p.locator(".timeline").waitFor();
    assert(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      "overflow " + width,
    );
    if (width <= 960) {
      await click("Open navigation");
      await p.getByRole("navigation").waitFor();
      assert(
        await p
          .locator("aside")
          .evaluate((el) =>
            getComputedStyle(el).transitionProperty.includes("transform"),
          ),
      );
      assert(await p.locator("main").evaluate((el) => el.inert));
      await btn("Close navigation").waitFor();
      await p.keyboard.press("Escape");
      await p.getByRole("navigation").waitFor({ state: "hidden" });
      assert(
        await btn("Open navigation").evaluate(
          (el) => document.activeElement === el,
        ),
      );
    }
    await p.locator(".request").first().focus();
    await p.keyboard.press("Enter");
    await click("Assign technician");
    await p.keyboard.press("Escape");
    await dialog.waitFor({ state: "hidden" });
  }
  await p.emulateMedia({ reducedMotion: "reduce" });
  await click("Open navigation");
  assert.equal(
    await p
      .locator("aside")
      .evaluate((el) => getComputedStyle(el).transitionDuration),
    "0s",
  );
  await p.locator(".shade").click({ position: { x: 340, y: 80 } });
  await p.emulateMedia({ reducedMotion: "no-preference" });
  await click("New job");
  await dialog.getByRole("button", { name: /Preferred day/ }).click();
  await p.keyboard.press("Escape");
  assert(await dialog.isVisible());
  await dialog.getByRole("combobox", { name: "Priority" }).click();
  await dialog.getByRole("option", { name: "Urgent" }).click();
  await click("Close");
  await click("Keep editing");
  assert.equal(await dialog.locator("[name=priority]").inputValue(), "Urgent");
  await click("Close");
  await click("Discard changes");
  await dialog.waitFor({ state: "hidden" });
  await p.setViewportSize({ width: 1440, height: 900 });
  for (const name of ["Week", "List", "Map", "Day"]) await click(name);
  await role("Casey Morgan");
  for (const name of [
    "Customers",
    "Estimates",
    "Invoices",
    "Payments",
    "Messages",
    "Support",
    "Reports",
    "Reviews",
    "Settings",
  ]) {
    await p.getByRole("navigation").getByText(name, { exact: true }).click();
    await p.locator(".content h1").first().waitFor();
  }
  await p.goto(base + "/product");
  await p.getByText("Try the demo").waitFor();
  const checkControls = async () => {
    await p.evaluate(() =>
      Promise.allSettled(
        document
          .getAnimations()
          .filter((a) => a.effect?.getTiming().iterations !== Infinity)
          .map((a) => a.finished),
      ),
    );
    const failures = await p.evaluate(async () =>
      (
        await window.axe.run(document, {
          runOnly: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"],
        })
      ).violations.map((x) => [x.id, x.nodes[0].target]),
    );
    assert.deepEqual(failures, []);
  };
  await checkControls();
  await click("Next visit");
  await p.locator(".preview-job").getByText("Duct inspection").waitFor();
  await click("Previous visit");
  await click("Keep the crew connected");
  await p.getByText("Visit complete", { exact: true }).waitFor();
  await click("Turn work into an invoice");
  await p.getByText("$250.00", { exact: true }).waitFor();
  await p.setViewportSize({ width: 360, height: 800 });
  assert(
    await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  );
  await click("Open menu");
  await p.getByRole("navigation").getByText("FAQ").click();
  await p.getByText("Will I be charged?").click();
  await p.getByText(/No. The plans/).waitFor();
  // Hold the booking response until the loading state has been observed.
  const gate = Promise.withResolvers();
  await p.route(
    "**/api/v1/book/cedar",
    async (route) => {
      await gate.promise;
      await route.continue();
    },
    { times: 1 },
  );
  await p.goto(base + "/book/cedar");
  await p.getByRole("status", { name: "Loading booking form" }).waitFor();
  gate.resolve();
  await btn("Request appointment").waitFor();
  assert.equal(
    await p.locator("select,input[type=date],input[type=file]:visible").count(),
    0,
  );
  await checkControls();
  await click("Request appointment");
  await p.locator(".field-error").waitFor();
  await p.waitForFunction(
    () =>
      getComputedStyle(document.querySelector("[name=name]")).borderColor ===
      "rgb(188, 69, 78)",
  );
  await p.locator("[name=name]").fill("Cindy");
  await p.locator(".field-error").waitFor({ state: "detached" });
  assert.equal(
    await p
      .locator("[name=name]")
      .evaluate((el) => getComputedStyle(el).caretColor),
    "rgb(8, 118, 108)",
  );
  const service = p.getByRole("combobox", { name: "Service", exact: true });
  await service.click();
  await checkControls();
  await p.keyboard.press("ArrowDown");
  await p.keyboard.press("Enter");
  assert.equal(
    await p.locator("[name=service]").inputValue(),
    "HVAC maintenance",
  );
  await service.press("a");
  await p.keyboard.press("Enter");
  assert.equal(await p.locator("[name=service]").inputValue(), "AC repair");
  const dateButton = p.getByRole("button", { name: /Preferred day/ });
  const date = p.locator("[name=day]"),
    originalDate = await date.inputValue();
  await dateButton.click();
  await checkControls();
  const popup = p.getByRole("dialog", { name: "Choose date" });
  const box = await popup.boundingBox();
  assert(
    box.x >= 0 &&
      box.x + box.width <= 360 &&
      box.y >= 0 &&
      box.y + box.height <= 800,
  );
  await p.keyboard.press("ArrowLeft");
  await p.keyboard.press("Enter");
  assert.equal(await date.inputValue(), originalDate);
  await dateButton.click();
  await p.keyboard.press("ArrowRight");
  await p.keyboard.press("Enter");
  assert.notEqual(await date.inputValue(), originalDate);
  await dateButton.click();
  await click("Today");
  assert.equal(await date.inputValue(), originalDate);
  const upload = p.locator("input[type=file]");
  await upload.setInputFiles({
    name: "invalid.txt",
    mimeType: "text/plain",
    buffer: Buffer.from("not a photo"),
  });
  await p.locator(".file-error").waitFor();
  const chooser = p.waitForEvent("filechooser");
  await p.getByRole("button", { name: /Choose image/ }).click();
  await (await chooser).setFiles("docs/screenshots/technician.png");
  await click("Remove image");
  assert.equal(await p.locator("[name=image]").inputValue(), "");
  console.log(
    "Custom controls, validation, navigation, landing and booking accessibility OK",
  );
  await p.setViewportSize({ width: 1440, height: 900 });
  for (const [field, value] of Object.entries({
    name: "Cindy Doe",
    email: "cindy@example.test",
    phone: "5125550192",
    address: "88 Orchard St",
    zip: "78723",
    issue: "No cooling",
  }))
    await p.locator('[name="' + field + '"]').fill(value);
  await p
    .locator("input[type=file]")
    .setInputFiles("docs/screenshots/technician.png");
  await p.waitForFunction(
    () => document.querySelector("[name=image]").value.length > 0,
  );
  await click("Request appointment");
  await p.getByText(/received · Dispatch/).waitFor();
  // The landing page remains the entry point even with an active session.
  await p.goto(base);
  await p.locator(".sign-in").click();
  await p.waitForURL(base + "/login");
  await p.locator("[name=email]").fill("dispatch@cedar.test");
  await p.locator("[name=password]").fill("FieldPro-Demo-2026!");
  await click("Sign in");
  await p.waitForURL(base + "/app/dispatch");
  await p
    .getByText(/Cindy Doe/)
    .first()
    .waitFor();
  await p.locator(".request").filter({ hasText: "Cindy Doe" }).click();
  await dialog.locator(".photos img").evaluate((el) => el.decode());
  await click("Close");
  await role("Morgan Blake");
  await p.getByRole("heading", { name: "Invoices", exact: true }).waitFor();
  await role("Devon Ross");
  await p.locator("aside").getByText("Riverbend Plumbing").waitFor();
  await p.getByRole("navigation").getByText("Dispatch").click();
  await p.locator(".request").filter({ hasText: "Leak repair" }).waitFor();
  console.log(
    "Five dispatch sizes, menu, views, keyboard, owner navigation, product and booking loaded",
  );
  await role("Jordan Lee");
  await p.goto(base + "/app/messages?thread=repair");
  await p.locator(".chat-heading").getByText("Maya Chen").waitFor();
  const composer = p.locator(".composer textarea");
  await checkControls();
  await composer.fill("Your receipt is ready. ");
  await click("Insert emoji");
  await click("Insert 👍");
  await click("Send message");
  const sent = p
    .locator(".chat-entry")
    .filter({ hasText: "Your receipt is ready. 👍" })
    .first();
  await sent.waitFor();
  await click("View job");
  await dialog.waitFor();
  await click("Close");
  assert.equal(new URL(p.url()).searchParams.get("thread"), "repair");
  await role("Maya Chen");
  await p.setViewportSize({ width: 390, height: 844 });
  await p.goto(base + "/app/messages");
  await p
    .locator(".thread-row")
    .filter({ hasText: "Your receipt is ready." })
    .click();
  await sent.getByRole("button", { name: "React to message" }).click();
  await click("React with ❤️");
  await sent.locator(".reaction-summary").getByText("❤️").waitFor();
  await sent.getByRole("button", { name: "Reply to message" }).click();
  await composer.fill("Thanks for the quick service.");
  await click("Send message");
  const reply = p
    .locator(".chat-entry")
    .filter({ hasText: "Thanks for the quick service." });
  await reply
    .locator(".quoted")
    .getByText("Your receipt is ready. 👍")
    .waitFor();
  assert(
    await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  );
  await checkControls();
  await click("All conversations");
  await p
    .locator(".thread-row")
    .filter({ hasText: "Thanks for the quick service." })
    .waitFor();
  await p.setViewportSize({ width: 1440, height: 900 });
  await role("Jordan Lee");
  await p.goto(base + "/app/messages?thread=repair");
  await reply.waitFor();
  await sent.locator(".reaction-summary").getByText("❤️").waitFor();
  await sent.getByRole("img", { name: "Read" }).waitFor();
  console.log(
    "Job chat, reactions, quoted replies, read receipts and mobile inbox OK",
  );
} catch (e) {
  console.error((await p.locator("body").innerText()).slice(-1400));
  await p.screenshot({ path: ".temp/error.png" });
  throw e;
} finally {
  await browser.close();
}
assert.equal(errors.length, 0);
