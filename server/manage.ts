import type { Company, User, Job } from "../shared/domain.ts";
import {
  limits,
  local,
  plus,
  visit,
  conflict,
  stamp,
  checklist,
} from "../shared/domain.ts";
import { id, job, person, empty } from "./seed.ts";
import { issue, email, slug } from "./auth.ts";
import { audit, check, mode, companies } from "./db.ts";
import { itemsSchema } from "./finance.ts";
import {
  str,
  opt,
  num,
  property,
  customer,
  notify,
  date,
} from "./operations.ts";
import { z } from "zod";
export const operations = [
  "profile",
  "archive",
  "customer",
  "asset",
  "property",
  "invite",
  "member",
  "plan",
  "suspend",
  "settings",
  "catalog",
  "ticket",
  "reply",
  "review",
  "recurring",
  "company",
  "retry",
  "failMessage",
];
const seats = (c: Company) =>
  c.users.filter((u) => u.active && !["Platform", "Customer"].includes(u.role))
    .length;
export async function manage(c: Company, u: User, b: Record<string, any>) {
  const owner = u.role === "Owner",
    office = owner || u.role === "Dispatcher",
    client = u.role === "Customer",
    platform = u.role === "Platform";
  const k = c.customers.find(
      (x) => x.id === (client ? u.customer : b.customer),
    ),
    j = c.jobs.find((x) => x.id === b.job),
    a = b.action;
  const result: Record<string, unknown> = {};
  let text = "",
    jid = "";
  switch (a) {
    case "customer":
      check(office);
      result.customer = customer(c, b).id;
      text = "Customer added";
      break;
    case "profile":
    case "archive": {
      check(office && k);
      if (a === "archive") {
        k.archived = !k.archived;
        text = k.archived ? "Account archived" : "Account restored";
        break;
      }
      const mail = email.parse(b.email);
      check(
        !c.customers.some((x) => x.id !== k.id && x.email === mail),
        "Duplicate email",
        409,
      );
      k.name = str(b.name, 80);
      k.phone = str(b.phone, 40);
      k.email = mail;
      k.notes = opt(b.notes);
      k.preference = b.preference === "SMS" ? "SMS" : "Email";
      text = "Customer updated";
      break;
    }
    case "property":
    case "asset": {
      check((client || office) && k && !k.archived);
      const p = k.properties.find((x) => x.id === b.property);
      if (a === "property") {
        if (p) Object.assign(p, property(c, b), { id: p.id, assets: p.assets });
        else k.properties.push(property(c, b));
        text = "Property saved";
      } else {
        check(p && office);
        const item = {
          name: str(b.name),
          model: str(b.model),
          serial: str(b.serial),
          warranty: date(b.warranty),
        };
        const found = p.assets.find((x) => x.serial === item.serial);
        if (found) Object.assign(found, item);
        else p.assets.push(item);
        text = "Equipment saved";
      }
      break;
    }
    case "invite": {
      check(
        owner &&
          mode !== "public-demo" &&
          !["Cancelled", "Past due"].includes(c.subscription),
      );
      const mail = email.parse(b.email),
        role = z
          .enum(["Technician", "Dispatcher", "Billing", "Owner", "Customer"])
          .parse(b.role);
      check(
        !(await companies.findOne({ scope: c.scope, "users.email": mail })),
        "Email already in use.",
        409,
      );
      const x = person(str(b.name, 80), role, mail, "");
      if (role === "Customer") {
        check(k && k.email === mail);
        x.customer = k.id;
      }
      if (role === "Technician") x.skills = c.services.slice();
      c.users.push(x);
      check(
        seats(c) <= limits[c.plan],
        "Staff limit reached. Upgrade the plan or deactivate a seat.",
        409,
      );
      result.token = issue(c, x, "invitation");
      text = "Invitation created for " + x.name;
      break;
    }
    case "member": {
      check(owner);
      const x = c.users.find(
        (y) =>
          y.id === b.user &&
          y.id !== u.id &&
          !["Platform", "Customer"].includes(y.role),
      );
      check(x);
      if (b.revoke) {
        x.epoch++;
        text = "Sessions revoked for " + x.name;
        break;
      }
      const role = z
          .enum(["Owner", "Dispatcher", "Billing", "Technician"])
          .parse(b.role),
        active = !!b.active;
      if (!active || role !== "Technician")
        check(
          !c.jobs.some(
            (j) =>
              visit(j)?.tech === x.id &&
              ["Scheduled", "En route", "Arrived", "In progress"].includes(
                j.status,
              ),
          ),
          "Reassign open visits first.",
          409,
        );
      x.role = role;
      x.active = active;
      x.epoch++;
      x.start = num(b.start, 360, 1080);
      x.end = num(b.end, 480, 1320);
      x.breakAt = num(b.breakAt, 360, 1290);
      x.leave = b.leave ? date(b.leave) : "";
      check(
        x.start < x.end && x.breakAt >= x.start && x.breakAt + 30 <= x.end,
        "Check shift and break times.",
        422,
      );
      x.skills = c.services.filter((s, i) => b["skill" + i]);
      check(seats(c) <= limits[c.plan], "Plan seat limit reached.", 409);
      if (role === "Technician" && active)
        for (const y of c.jobs) {
          const v = visit(y);
          if (
            v?.tech === x.id &&
            ["Scheduled", "En route", "Arrived", "In progress"].includes(
              y.status,
            )
          )
            check(
              !conflict(c, x, y, v.day, v.start, v.duration),
              "Schedule conflicts with " + y.number,
              409,
            );
        }
      text = "Permissions and availability updated · " + x.name;
      break;
    }
    case "plan": {
      check(owner || platform);
      const plan = z.enum(["Starter", "Team", "Pro"]).parse(b.plan),
        status = z
          .enum(["Trial", "Active", "Past due", "Cancelled"])
          .parse(b.status);
      check(
        seats(c) <= limits[plan],
        "Requires " +
          seats(c) +
          " seats. This tier permits " +
          limits[plan] +
          ".",
        409,
      );
      const changed = c.plan !== plan || status !== c.subscription;
      c.plan = plan;
      c.subscription = status;
      text = plan + " · " + status + " · " + seats(c) + " seats";
      if (changed && status === "Active")
        text +=
          " · Simulated subscription payment $" +
          { Starter: 29, Team: 79, Pro: 149 }[plan];
      if (changed)
        c.history.unshift(
          local(Date.now() + c.clock, c.zone).day + " · " + text,
        );
      break;
    }
    case "suspend":
      check(platform);
      c.suspended = !c.suspended;
      text = c.suspended ? "Company suspended" : "Company restored";
      break;
    case "company": {
      check(platform && mode !== "public-demo");
      let x = empty(c.scope, slug.parse(b.newSlug), str(b.name, 80));
      if (c.expires) x.expires = c.expires;
      const mail = email.parse(b.email);
      check(
        !(await companies.findOne({ scope: c.scope, "users.email": mail })),
        "Email already in use.",
        409,
      );
      const person1 = person(str(b.owner, 80), "Owner", mail, "");
      x.users.push(person1);
      result.token = issue(x, person1, "invitation");
      await companies.insertOne(x);
      text = "Company created · " + x.name;
      break;
    }
    case "settings": {
      check(owner);
      c.name = str(b.name, 80);
      c.zip = z
        .string()
        .regex(/^\d{1,5}(,\d{1,5})*$/)
        .parse(b.zip);
      c.prefix = z
        .string()
        .regex(/^[A-Za-z0-9-]{1,12}$/)
        .parse(b.prefix);
      c.buffer = num(b.buffer, 0, 90);
      c.tax = num(b.tax, 0, 10000);
      c.template = opt(b.template, 140);
      c.zone = z
        .enum([
          "America/Chicago",
          "America/New_York",
          "America/Denver",
          "America/Los_Angeles",
          "Asia/Karachi",
          "UTC",
        ])
        .parse(b.zone);
      c.currency = z
        .enum(["USD", "CAD", "GBP", "EUR", "PKR"])
        .parse(b.currency);
      if (b.logo)
        c.logo = z
          .string()
          .regex(/^data:image\/(png|jpeg);base64,[a-z0-9+/=]+$/i)
          .max(120000)
          .parse(b.logo);
      text = "Business details updated";
      break;
    }
    case "catalog": {
      check(owner);
      if (b.service) {
        let name = str(b.service, 60);
        check(!c.services.includes(name), "Service already exists", 409);
        c.services.push(name);
      } else {
        const item = itemsSchema.parse([
            { name: b.name, price: b.price, qty: "1" },
          ])[0],
          i = c.prices.findIndex((p) => p.name === item.name);
        if (i === -1) c.prices.push(item);
        else c.prices[i] = item;
      }
      text = "Price book updated";
      break;
    }
    case "ticket":
    case "reply": {
      check(j && (office || (client && j.customer === u.customer)));
      jid = j.id;
      if (a === "ticket") {
        c.tickets.unshift({
          id: id(),
          job: j.id,
          title: str(b.title, 110),
          status: "Open",
          assignee: "",
          replies: [u.name + " · " + str(b.text)],
        });
        text = "Support ticket opened";
      } else {
        const t = c.tickets.find((x) => x.job === j.id && x.id === b.ticket);
        check(t);
        if (office) {
          t.status = z
            .enum(["Open", "In progress", "Resolved", "Reopened"])
            .parse(b.status);
          t.assignee =
            c.users.find(
              (x) =>
                x.id === b.assignee && ["Dispatcher", "Owner"].includes(x.role),
            )?.id || "";
        } else if (t.status === "Resolved") t.status = "Reopened";
        t.replies.push(u.name + " · " + str(b.text));
        text = "Support reply · " + t.status;
        if (office) notify(c, j, text);
      }
      break;
    }
    case "review":
      check(
        client &&
          j &&
          j.customer === u.customer &&
          j.status === "Completed" &&
          !j.review,
      );
      j.review = { score: num(b.score, 1, 5), text: str(b.text) };
      text = "Service reviewed";
      jid = j.id;
      break;
    case "recurring": {
      check(office && j && k && !k.archived && k.id === j.customer);
      const every = num(b.every, 7, 90),
        count = num(b.count, 1, 12),
        first = date(b.day),
        today = local(Date.now() + c.clock, c.zone).day;
      check(
        first >= today && plus(first, every * (count - 1)) <= plus(today, 365),
        "Schedule within the next year.",
        422,
      );
      const rule =
        "Every " + every + " days · " + count + " requests · " + c.zone;
      for (let i = 0; i < count; i++) {
        const x = job(c, k, j.service, j.issue, plus(first, every * i));
        x.property = j.property;
        x.recurrence = rule;
        c.jobs.push(x);
      }
      j.recurrence = rule;
      text = rule;
      jid = j.id;
      break;
    }
    case "retry":
    case "failMessage": {
      check(office || u.role === "Billing");
      const m = c.messages.find((x) => x.id === b.id);
      check(m && !m.sender && m.attempts < 3 && mode !== "standard");
      m.status = a === "retry" ? "Captured" : "Failed";
      m.attempts++;
      text = "Delivery simulator · " + m.status;
      break;
    }
    default:
      check(false);
  }
  audit(c, u, text, jid, !jid);
  return result;
}
