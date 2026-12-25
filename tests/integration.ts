import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import type { State } from "../shared/domain.ts";
import { balance, plus } from "../shared/domain.ts";
const base = process.env.BASE_URL + "/api/v1/";
type Body = Record<string, any>;
function browser() {
  const cookies = new Map();
  async function request(path: string, b?: Body, status = 200) {
    const r = await fetch(base + path, {
      headers: {
        cookie: Array.from(cookies)
          .map(([k, v]) => k + "=" + v)
          .join("; "),
        "X-FieldPro": "1",
        "Content-Type": "application/json",
      },
      method: b ? "POST" : "GET",
      body: b ? JSON.stringify(b) : undefined,
    });
    for (let s of r.headers.getSetCookie()) {
      let [k, v] = s.split(";")[0].split("=");
      cookies.set(k, v);
    }
    const data = await r.json();
    if (status)
      assert.equal(
        r.status,
        status,
        path + " " + (b?.action || "") + " " + data.error,
      );
    return { ...data, status: r.status };
  }
  const state = async () => (await request("state")) as State;
  const role = (id: string, slug = "cedar") =>
    request("auth", { kind: "demo", id, slug });
  const act = async (action: string, b: Body = {}, status = 200) =>
    request(
      "action",
      { action, rev: (await state()).company.rev, key: randomUUID(), ...b },
      status,
    );
  return { request, state, role, act };
}
test("isolated sessions, visitor reset, permissions, protected files, revocation", async () => {
  const a = browser(),
    b = browser(),
    guest = browser();
  await a.role("dispatch");
  await b.role("dispatch");
  const c = (await a.state()).company,
    s = (await b.state()).company;
  assert.notEqual(c.scope, s.scope);
  await a.act("plan", { plan: "Pro" }, 403);
  let invoice = c.jobs.find(
    (x) => x.invoice && x.customer !== c.customers[0].id,
  )!;
  await a.role("client0");
  await a.request(
    "files/" + invoice.id + "/" + invoice.invoice!.id,
    undefined,
    403,
  );
  await a.act("note", { job: invoice.id, text: "test" }, 403);
  await a.role("tech0");
  await a.act("note", { job: "repair", text: "test" }, 403);
  assert(!(await a.state()).company.jobs.some((j) => j.id === "repair"));
  await a.role("owner", "riverbend");
  await a.act("note", { job: invoice.id, text: "test" }, 403);
  await a.role("owner");
  let token = (await a.request("auth", { kind: "inviteWindow", id: "billing" }))
    .token;
  await guest.request("auth", { kind: "join", token });
  await b.request("auth", { kind: "join", token }, 410);
  await a.act("member", { user: "billing", revoke: true });
  await guest.request("state", undefined, 401);
  await a.act("plan", { plan: "Starter", status: "Active" }, 409);
  await a.act("plan", { plan: "Pro", status: "Active" });
  await a.role("platform");
  assert.equal((await a.state()).company.jobs.length, 0);
  await a.act("suspend", { slug: "cedar" });
  await a.request("auth", { kind: "demo", id: "owner" }, 403);
  await a.act("suspend", { slug: "cedar" });
  await a.request("auth", { kind: "reset", confirm: true });
  assert.equal((await b.state()).company.scope, s.scope);
  assert.equal((await a.state()).company.rev, 0);
});
test("concurrent dispatch, conflict, cancellation, reschedule, waiting for parts and return", async () => {
  const { act, state, role, request } = browser();
  await role("dispatch");
  const c = (await state()).company,
    d = c.jobs[0].requested,
    other = c.jobs[1].id;
  const slot = {
    day: d,
    start: 630,
    duration: 60,
    tech: "tech0",
    priority: "Urgent",
  };
  const results = await Promise.all(
    ["repair", other].map((job) =>
      request(
        "action",
        { job, ...slot, action: "assign", rev: c.rev, key: randomUUID() },
        0,
      ),
    ),
  );
  assert.deepEqual(results.map((x) => x.status).sort(), [200, 409]);
  const first = results[0].status === 200 ? "repair" : other,
    second = first === "repair" ? other : "repair";
  await act("assign", { ...slot, job: second }, 409);
  await act("cancel", { job: first, reason: "Customer cancelled" });
  await act("assign", { ...slot, job: second });
  await act("assign", { ...slot, job: second, start: 645 });
  await role("tech0");
  for (let next of ["En route", "Arrived", "In progress"])
    await act("progress", { job: second, next });
  await act("work", {
    job: second,
    wait: true,
    part: "Valve",
    diagnosis: "Worn valve",
  });
  await role("dispatch");
  await act("assign", { ...slot, job: second, day: plus(d, 1) });
  const j = (await state()).company.jobs.find((x) => x.id === second)!;
  assert.deepEqual(
    j.visits.map((v) => v.status),
    ["Rescheduled", "Waiting for parts", "Scheduled"],
  );
});
test("manual booking, immutable versions, duplicate conversion, failed, partial, duplicate and refund ledger", async () => {
  const { state, role, act } = browser();
  await role("client0");
  const c = (await state()).company,
    d = c.jobs[0].requested;
  const { job } = await act("book", {
    property: c.customers[0].properties[0].id,
    service: c.services[0],
    issue: "Warm air",
    day: d,
    window: "Morning",
    sample: true,
  });
  const current = async () =>
    (await state()).company.jobs.find((x) => x.id === job)!;
  await role("dispatch");
  const draft = {
    job,
    items: (await state()).company.prices,
    due: plus(d, 7),
    tax: 0,
    discount: 0,
  };
  await act("draft", { ...draft, version: "" });
  const first = (await current()).quotes[0].id;
  await act("send", { job, version: first });
  await role("client0");
  await act("decline", { job, version: first, comment: "Revise" });
  await role("dispatch");
  await act("draft", { ...draft, version: first });
  let version = (await current()).quotes[1].id;
  await act("send", { job, version });
  await role("client0");
  await act("approve", { job, version: first }, 409);
  await act("approve", { job, version });
  await role("dispatch");
  await act("invoice", { job, version });
  await act("invoice", { job, version }, 409);
  await role("client0");
  const i = (await current()).invoice!;
  const payment = {
    job,
    invoice: i.id,
    amount: 10000,
    event: "p1",
    outcome: "success",
  };
  await act("pay", { ...payment, outcome: "decline" });
  await act("pay", { ...payment, outcome: "delay" });
  assert.equal((await current()).invoice?.pending?.event, payment.event);
  assert.equal(balance((await current()).invoice!), 25000);
  await act("pay", payment);
  await act("pay", payment);
  assert.equal(balance((await current()).invoice!), 15000);
  await role("billing");
  await act("refund", { ...payment, event: "r1", ref: "p1" });
  assert.equal(balance((await current()).invoice!), 25000);
  await act("refund", { ...payment, event: "r2", ref: "p1" }, 422);
});
test("staff invitation, onboarding, reset tokens, messages, review, settings and support", async () => {
  const { request, role, state, act } = browser();
  await role("owner");
  const { token } = await act("invite", {
    name: "New Technician",
    email: "new@cedar.test",
    role: "Technician",
  });
  const password = "example-only-pass";
  await request("auth", { kind: "redeem", token, password });
  assert.equal((await state()).user.role, "Technician");
  await request("auth", { kind: "redeem", token, password }, 410);
  await request("auth", { kind: "logout" });
  await request("state", undefined, 401);
  let reset = await request("auth", {
    kind: "forgot",
    email: "new@cedar.test",
  });
  await request("auth", {
    kind: "redeem",
    token: reset.token,
    password: "a-new-example-pass",
  });
  await request(
    "auth",
    { kind: "login", email: "new@cedar.test", password },
    401,
  );
  await role("owner");
  await act(
    "invite",
    { name: "Extra Person", email: "full@cedar.test", role: "Billing" },
    409,
  );
  const msg = (await state()).company.messages[0];
  await act("failMessage", { id: msg.id });
  await act("retry", { id: msg.id });
  assert.equal(
    (await state()).company.messages.find((m) => m.id === msg.id)!.status,
    "Captured",
  );
  await role("client0");
  const job = (await state()).company.jobs.find(
    (j) => j.status === "Completed",
  )!.id;
  await act("review", { job, score: 5, text: "Excellent repair" });
  await act("ticket", {
    job,
    title: "Question",
    text: "Please check warranty.",
  });
  const ticket = (await state()).company.tickets[0].id;
  await role("dispatch");
  await act("reply", { job, ticket, text: "Confirmed", status: "Resolved" });
  await role("client0");
  await act("reply", { job, ticket, text: "Follow up" });
  assert.equal((await state()).company.tickets[0].status, "Reopened");
  await request("auth", {
    kind: "signup",
    name: "Kim",
    email: "kim@company.test",
    password,
    company: "Clean Start",
    slug: "clean-start",
  });
  assert.equal((await state()).company.jobs.length, 0);
  await act("catalog", { service: "House cleaning" });
  await act("settings", {
    name: "Home Cleaning",
    zip: "787,786",
    buffer: 10,
    zone: "America/Chicago",
    currency: "USD",
    tax: 825,
    prefix: "HC",
  });
  assert.equal((await state()).company.tax, 825);
});
test("upload rejection, private media access, signed-in pagination, clock and review requests", async () => {
  const { request, role, state, act } = browser();
  await role("dispatch");
  await request(
    "upload",
    { job: "repair", kind: "Private", data: "data:image/jpeg;base64,AAAA" },
    422,
  );
  const data =
    "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO5+X9sAAAAASUVORK5CYII=";
  await request("upload", { job: "repair", kind: "Private", data });
  const fid = (await state()).company.jobs[0].photos.at(-1)!.id;
  assert.equal((await request("jobs?limit=1&q=Maya")).items.length, 1);
  await role("client0");
  await request("files/repair/" + fid, undefined, 403);
  await act("clock", { minutes: 1440 });
  const after = await state();
  assert(after.company.clock > 0);
});

test("job conversations isolate customer messages, replies, reactions and read receipts", async () => {
  const { act, state, role } = browser();
  await role("dispatch");
  const job = "repair",
    other = (await state()).company.jobs.find((j) => j.id !== job)!.id;
  const key = randomUUID();
  const payload = {
    job,
    key,
    text: "  Your technician is on the way.  ",
    sender: "client0",
  };
  const { id } = await act("sendMessage", payload);
  assert(id);
  assert.equal((await act("sendMessage", payload)).duplicate, true);
  const message = async () =>
    (await state()).company.messages.find((m) => m.id === id)!;
  assert.equal((await message()).sender?.id, "dispatch");
  assert.equal((await message()).text, payload.text.trim());
  assert.equal(
    (await state()).company.messages.filter((m) => m.id === id).length,
    1,
  );
  await act("sendMessage", { job, text: "  " }, 400);
  await act("sendMessage", { job: other, text: "Thanks", replyTo: id }, 422);
  await act("react", { job: other, id, emoji: "👍" }, 404);
  await act("react", { job, id, emoji: "unknown" }, 400);
  await act("react", { job, id, emoji: "✅" });
  await role("billing");
  await act("read", { job });
  assert.equal((await message()).seenAt, undefined);
  await role("client1");
  assert.equal(await message(), undefined);
  await act("sendMessage", { job, text: "Hello" }, 403);
  await act("read", { job }, 403);
  await act("react", { job, id, emoji: "❤️" }, 403);
  await role("client0");
  assert.equal((await message()).seenAt, undefined);
  await act("react", { job, id, emoji: "❤️" });
  assert((await message()).seenAt);
  await act("react", { job, id, emoji: "👍" });
  assert.deepEqual((await message()).reactions, [
    { user: "dispatch", emoji: "✅" },
    { user: "client0", emoji: "👍" },
  ]);
  await act("react", { job, id, emoji: "" });
  assert.deepEqual((await message()).reactions, [
    { user: "dispatch", emoji: "✅" },
  ]);
  const reply = await act("sendMessage", {
    job,
    text: "See you soon!",
    replyTo: id,
  });
  await role("dispatch");
  assert.equal(
    (await state()).company.messages.find((m) => m.id === reply.id)?.replyTo,
    id,
  );
  await act("read", { job });
  assert(
    (await state()).company.messages.find((m) => m.id === reply.id)?.seenAt,
  );
  for (const user of ["tech0", "platform"]) {
    await role(user);
    await act("sendMessage", { job, text: "Hello" }, 403);
    await act("react", { job, id, emoji: "👍" }, 403);
    await act("read", { job }, 403);
  }
});
