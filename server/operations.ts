import { storeImage } from "./media.ts";
import { manage, operations } from "./manage.ts";
import { finance } from "./finance.ts";
import { z } from "zod";
import type { Request, Response } from "express";
import type {
  Company,
  User,
  Job,
  Customer,
  Message,
} from "../shared/domain.ts";
import {
  visit,
  conflict,
  slot,
  local,
  stamp,
  plus,
  labels,
  reactions,
  checklist,
  time,
} from "../shared/domain.ts";
import { auth, email, slug, scopeFor } from "./auth.ts";
import { companies, check, audit, save, mode, demo } from "./db.ts";
import { id, job } from "./seed.ts";
export const str = (v: unknown, max = 800) =>
  z.string().trim().min(1).max(max).parse(v);
export const opt = (v: unknown, max = 800) => (v ? str(v, max) : "");
export const num = (v: unknown, min = 0, max = 100000000) =>
  z.coerce.number().int().min(min).max(max).parse(v);
export function date(v: unknown) {
  return z.iso.date().parse(v);
}
export function notify(c: Company, j: Job, text: string, key = id()) {
  const k = c.customers.find((x) => x.id === j.customer)!;
  if (c.messages.some((m) => m.key === key)) return;
  const m: Message = {
    id: id(),
    job: j.id,
    recipient: k.id,
    at: new Date(Date.now() + c.clock).toISOString(),
    channel: k.preference,
    text: j.number + " · " + text + " " + c.template,
    status: "Captured",
    key,
    attempts: 1,
    read: [],
  };
  c.messages.unshift(m);
}
export function property(c: Company, b: Record<string, any>) {
  const zip = z
    .string()
    .regex(/^\d{5}$/)
    .parse(b.zip);
  check(
    c.zip.split(",").some((x) => zip.startsWith(x.trim())),
    "Outside service area. ZIP must start with " + c.zip,
    422,
  );
  return {
    id: id(),
    address: str(b.address, 140),
    area: opt(b.area, 80) || "Austin",
    zip,
    access: opt(b.access),
    assets: [],
    x: 12 + (Number(zip) % 75),
    y: 18 + (Number(zip) % 54),
  };
}
export function customer(c: Company, b: Record<string, any>) {
  const mail = email.parse(b.email);
  check(
    !c.customers.some((k) => k.email === mail),
    "Customer already exists. Select the existing account.",
    409,
  );
  const k: Customer = {
    id: id(),
    name: str(b.name, 80),
    email: mail,
    phone: str(b.phone, 30),
    preference: b.preference === "SMS" ? "SMS" : "Email",
    properties: [property(c, b)],
    notes: "",
    archived: false,
  };
  c.customers.push(k);
  return k;
}
function booking(c: Company, k: Customer, b: Record<string, any>) {
  const today = local(Date.now() + c.clock, c.zone),
    day = date(b.day),
    service = str(b.service, 70);
  check(
    !k.archived && c.services.includes(service),
    "Select an active account and service.",
    422,
  );
  check(
    day >= today.day && day <= plus(today.day, 90),
    "Choose a date in the next 90 days.",
    422,
  );
  const j = job(c, k, service, str(b.issue, 900), day);
  j.property = b.property || k.properties[0].id;
  check(k.properties.some((p) => p.id === j.property));
  j.window = str(b.window, 90);
  j.priority = b.priority === "Urgent" ? "Urgent" : "Normal";
  if (b.preference) k.preference = b.preference === "SMS" ? "SMS" : "Email";
  check(
    c.users.some(
      (u) =>
        u.role === "Technician" &&
        slot(c, u, j, day, 60, day === today.day ? today.minute : 0) >= 0,
    ),
    "No eligible technician has an open hour on this day. Try another date.",
    409,
  );
  if (b.sample) j.photos.push({ id: "sample-before", kind: "Request" });
  c.jobs.unshift(j);
  notify(c, j, "Request received. Dispatch will confirm a time.");
  return j;
}
export async function publicBook(req: Request, res: Response) {
  const c = await companies.findOne({
    scope: await scopeFor(req, res),
    slug: slug.parse(req.params.slug),
  });
  check(c && !c.suspended, "Company unavailable", 404);
  if (req.method === "GET")
    return res.json({
      name: c.name,
      services: c.services,
      zip: c.zip,
      day: local(Date.now() + c.clock, c.zone).day,
    });
  const b = req.body,
    k = customer(c, b),
    j = booking(c, k, b);
  audit(c, { name: k.name } as User, "Service requested", j.id, false);
  if (b.image) await storeImage(c, j, b.image, "Request");
  else await save(c);
  res.json({ reference: j.number });
}
export async function action(req: Request, res: Response) {
  const who = await auth(req),
    u = who.u,
    b = req.body,
    a = str(b.action, 32),
    r = u.role;
  let c = who.c;
  const owner = r === "Owner",
    office = owner || r === "Dispatcher",
    billing = owner || r === "Billing",
    tech = r === "Technician",
    client = r === "Customer",
    platform = r === "Platform";
  if (platform && b.slug) {
    const x = await companies.findOne({
      scope: c.scope,
      slug: slug.parse(b.slug),
    });
    check(x);
    c = x;
  }
  const key = u.id + ":" + str(b.key, 80);
  if (c.keys.includes(key)) return res.json({ duplicate: true });
  check(
    c.rev === b.rev,
    "Data changed. Review the latest record and retry.",
    409,
  );
  const now = new Date(Date.now() + c.clock).toISOString(),
    today = local(now, c.zone);
  function markRead(m: Message) {
    if (m.read.includes(u.id)) return;
    m.read.push(u.id);
    if (m.sender && (m.sender.role === "Customer") !== client) m.seenAt ??= now;
  }
  let result: Record<string, unknown> = {};
  if (a === "clock") {
    check(demo);
    c.clock += num(b.minutes, 1, 43200) * 60000;
    audit(c, u, "Advanced demo clock");
  } else if (a === "book") {
    check(client || office);
    const k =
      b.newCustomer && office
        ? customer(c, b)
        : c.customers.find((x) => x.id === (client ? u.customer : b.customer));
    check(k);
    const j = booking(c, k, b);
    audit(c, u, "Service requested · " + j.window, j.id, false);
    result = { job: j.id, reference: j.number };
  } else if (a === "read") {
    check(!platform && !tech);
    // Limit automatic receipts to the displayed thread and its visible snapshot.
    if (b.job !== undefined)
      check(
        c.jobs.some(
          (j) => j.id === b.job && (!client || j.customer === u.customer),
        ),
      );
    for (const m of c.messages) {
      if (
        (b.job !== undefined && m.job !== b.job) ||
        (client && m.recipient !== u.customer)
      )
        continue;
      markRead(m);
    }
  } else if (operations.includes(a)) {
    result = await manage(c, u, b);
  } else {
    const j = c.jobs.find((x) => x.id === b.job);
    check(
      j &&
        !platform &&
        (!client || j.customer === u.customer) &&
        (!tech || visit(j)?.tech === u.id),
    );
    const v = visit(j),
      log = (text: string, internal = false) =>
        audit(c, u, text, j.id, internal);
    switch (a) {
      case "sendMessage": {
        check(office || billing || client);
        const text = str(b.text, 2000);
        const replyTo =
          b.replyTo === undefined ? undefined : str(b.replyTo, 80);
        if (replyTo) {
          const original = c.messages.find(
            (m) =>
              m.id === replyTo && m.job === j.id && m.recipient === j.customer,
          );
          check(original, "Choose a message in this conversation.", 422);
          markRead(original);
        }
        const message: Message = {
          id: id(),
          job: j.id,
          recipient: j.customer,
          channel: "Chat",
          at: now,
          text,
          sender: { id: u.id, name: u.name, role: u.role },
          replyTo,
          read: [u.id],
          attempts: 0,
          status: "Sent",
          key: id(),
        };
        c.messages.unshift(message);
        result = { id: message.id };
        break;
      }
      case "react": {
        check(office || billing || client);
        const m = c.messages.find(
          (item) =>
            item.job === j.id &&
            item.recipient === j.customer &&
            item.id === b.id,
        );
        check(m, "Message unavailable.", 404);
        const emoji = z
          .union([z.enum(reactions), z.literal("")])
          .parse(b.emoji);
        markRead(m);
        m.reactions = (m.reactions || []).filter((item) => item.user !== u.id);
        if (emoji) m.reactions.push({ user: u.id, emoji });
        break;
      }
      case "assign": {
        check(
          !c.customers.find((k) => k.id === j.customer)?.archived,
          "Restore the archived customer before scheduling.",
          409,
        );
        check(
          office &&
            ["Unassigned", "Scheduled", "Waiting for parts"].includes(j.status),
        );
        const d = date(b.day),
          m = num(b.start, 0, 1439),
          len = num(b.duration, 15, 480),
          t = c.users.find((x) => x.id === b.tech);
        check(t && t.role === "Technician" && t.active);
        check(
          d >= today.day && (d > today.day || m >= today.minute),
          "Choose a future start time.",
          409,
        );
        const problem = conflict(c, t, j, d, m, len),
          alt = slot(c, t, j, d, len, d === today.day ? today.minute : 0);
        check(
          !problem,
          problem +
            (alt < 0
              ? ". Try another technician or date."
              : ". Available at " + time(alt)),
          409,
        );
        const at = stamp(d, m, c.zone),
          reschedule = j.status === "Scheduled";
        if (reschedule && v) {
          v.status = "Rescheduled";
          v.share = false;
          v.reason = opt(b.reason) || "Schedule change";
        }
        j.priority = b.priority === "Urgent" ? "Urgent" : "Normal";
        j.status = "Scheduled";
        j.visits.push({
          id: id(),
          day: d,
          start: m,
          duration: len,
          at,
          tech: t.id,
          status: "Scheduled",
        });
        const text =
          (reschedule ? "Rescheduled" : "Confirmed") +
          " · " +
          t.name +
          " · " +
          d +
          " at " +
          time(m);
        log(text);
        notify(c, j, text);
        break;
      }
      case "cancel": {
        check(office && !["Cancelled", "Completed"].includes(j.status));
        const reason = str(b.reason);
        if (v && v.status !== "Waiting for parts") {
          v.status = "Cancelled";
          v.reason = reason;
          v.share = false;
          v.ended = now;
        }
        j.status = "Cancelled";
        log("Cancelled · " + reason);
        notify(c, j, "Appointment cancelled · " + reason);
        break;
      }
      case "progress": {
        check(
          tech &&
            v &&
            v.status === j.status &&
            labels.includes(j.status) &&
            j.status !== "Completed",
        );
        const next = labels[labels.indexOf(j.status) + 1];
        check(next === b.next, "Review current visit status.", 409);
        check(
          v.day === today.day || v.status !== "Scheduled",
          "This visit is scheduled for a different day.",
          409,
        );
        if (next === "En route")
          check(
            !c.jobs.some(
              (x) =>
                x.id !== j.id &&
                visit(x)?.tech === u.id &&
                ["En route", "Arrived", "In progress"].includes(x.status),
            ),
            "Finish the active visit first.",
            409,
          );
        if (next === "En route") {
          v.depart = now;
          v.share = demo && !!b.share;
          notify(c, j, u.name + " is en route.");
        }
        if (next === "Arrived") {
          v.arrive = now;
          v.share = false;
        }
        if (next === "In progress") v.started = now;
        if (next === "Completed") {
          check(
            checklist(j.service).every((x) => j.checks.includes(x)) &&
              j.summary &&
              j.diagnosis,
            "Save diagnosis, work summary and all checklist items.",
            422,
          );
          check(
            !j.quotes.length || j.quotes.at(-1)?.status === "Approved",
            "The latest estimate requires approval.",
            422,
          );
          v.ended = now;
          notify(c, j, "Service completed. Please review your visit.");
        }
        v.status = j.status = next;
        log(next);
        break;
      }
      case "work": {
        check(tech && j.status === "In progress" && v);
        j.diagnosis = opt(b.diagnosis);
        j.summary = opt(b.summary);
        j.parts = opt(b.parts);
        j.expense = num(b.expense || 0);
        j.signature = opt(b.signature, 80);
        j.checks = checklist(j.service).filter(
          (x) => Array.isArray(b.checks) && b.checks.includes(x),
        );
        if (b.wait) {
          v.part = str(b.part);
          check(j.diagnosis, "Add a diagnosis first.", 422);
          v.ended = now;
          j.status = v.status = "Waiting for parts";
          log("Waiting for parts · " + v.part);
          notify(c, j, "Waiting for " + v.part);
        } else log("Work log saved", true);
        break;
      }
      case "note": {
        check(office || tech || client || billing);
        const internal = !client && !!b.internal;
        j.notes.push({ text: str(b.text), internal, actor: u.name, at: now });
        log(internal ? "Internal note added" : "Message added", internal);
        if (!internal && !client) notify(c, j, b.text);
        break;
      }
      case "sample": {
        check(
          demo &&
            ((tech && j.status === "In progress") ||
              (client && j.status === "Unassigned")),
        );
        const kind = client
          ? "Request"
          : b.kind === "After"
            ? "After"
            : "Before";
        j.photos.push({
          id: kind === "After" ? "sample-after" : "sample-before",
          kind,
        });
        log(kind + " illustration added");
        break;
      }
      case "draft":
      case "send":
      case "decline":
      case "approve":
      case "expire":
      case "manual":
      case "invoice":
      case "pay":
      case "refund":
      case "adjust":
      case "remind":
        finance(c, u, j, b);
        break;
      default:
        check(false, "Unknown action", 400);
    }
  }
  c.keys = [key, ...c.keys.slice(0, 999)];
  if (a === "book" && b.image)
    await storeImage(c, c.jobs[0], b.image, "Request");
  else await save(c);
  res.json(result);
}
