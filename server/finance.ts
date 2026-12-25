import { z } from "zod";
import type {
  Company,
  User,
  Job,
  Quote,
  Invoice,
  Item,
} from "../shared/domain.ts";
import {
  total,
  balance,
  local,
  line,
  paid,
  plus,
  addressOf,
} from "../shared/domain.ts";
import { id } from "./seed.ts";
import { check, audit } from "./db.ts";
import { notify, num, opt, str, date } from "./operations.ts";
export const itemsSchema = z
  .array(
    z.object({
      name: z.string().trim().min(1).max(64),
      qty: z
        .string()
        .regex(/^\d{1,3}(\.\d{1,3})?$/)
        .refine((x) => Number(x) > 0),
      price: z.number().int().min(0).max(10000000),
    }),
  )
  .min(1)
  .max(12);
export function finance(c: Company, u: User, j: Job, b: Record<string, any>) {
  const staff = ["Owner", "Dispatcher", "Billing"].includes(u.role),
    billing = ["Owner", "Billing"].includes(u.role),
    customer = u.role === "Customer",
    tech = u.role === "Technician";
  const today = local(Date.now() + c.clock, c.zone).day,
    q = j.quotes.at(-1),
    inv = j.invoice,
    a = b.action;
  function doc(): Quote {
    const items = itemsSchema.parse(b.items),
      tax = num(b.tax, 0, 10000),
      discount = num(b.discount),
      due = date(b.due),
      amount = total(items, tax, discount);
    check(
      due >= today && amount > 0 && amount <= 100000000,
      "Check the amount and expiration date.",
      422,
    );
    return {
      items,
      tax,
      discount,
      due,
      id: id(),
      version: j.quotes.length + 1,
      date: today,
      terms: opt(b.terms, 450),
      number: q?.number || "EST-" + ++c.seq,
      total: amount,
      status: "Draft",
    };
  }
  let text = "";
  if (a === "draft") {
    check(
      (staff || (tech && j.status === "In progress")) &&
        !inv &&
        j.status !== "Cancelled",
    );
    check(
      (q?.id || "") === b.version,
      "Estimate changed. Open the latest version.",
      409,
    );
    const d = doc();
    j.quotes.push(d);
    text = "Estimate v" + d.version + " drafted";
  } else if (
    a === "send" ||
    a === "expire" ||
    a === "approve" ||
    a === "decline"
  ) {
    check(
      q && q.id === b.version && !inv && j.status !== "Cancelled",
      "This version is no longer current.",
      409,
    );
    if (a === "send") {
      check(staff && q.status === "Draft" && q.due >= today);
      q.status = "Sent";
    } else if (a === "expire") {
      check(staff && q.status === "Sent");
      q.status = "Expired";
    } else {
      check(
        customer && q.status === "Sent" && q.due >= today,
        "This estimate is no longer awaiting approval.",
        409,
      );
      q.status = a === "approve" ? "Approved" : "Declined";
      q.comment = opt(b.comment);
    }
    text = q.number + " v" + q.version + " · " + q.status;
  } else if (a === "invoice" || a === "manual") {
    check(
      staff && !inv && j.status !== "Cancelled",
      "Invoice unavailable or already issued.",
      409,
    );
    const source = a === "manual" ? doc() : q;
    check(
      source &&
        (a === "manual"
          ? !q
          : source.status === "Approved" && source.id === b.version),
      "Use the latest approved estimate.",
      409,
    );
    const due = date(b.due || plus(today, 14));
    check(due >= today, "Due date is in the past.", 422);
    j.invoice = {
      ...source,
      id: id(),
      date: today,
      due,
      source: a === "manual" ? "" : source.id,
      number: c.prefix + "-" + ++c.seq,
      status: "Issued",
      payments: [],
      adjustments: [],
    };
    text = j.invoice.number + " issued · due " + due;
  } else {
    check(inv && inv.id === b.invoice);
    if (a === "adjust") {
      check(billing && !inv.pending);
      const amount = num(b.amount, -100000000, 100000000);
      check(
        amount && balance(inv) + amount >= 0,
        "Adjustment creates a credit. Refund first.",
        422,
      );
      inv.adjustments.push({ amount, date: today, reason: str(b.reason) });
      text = "Invoice adjusted · " + b.reason;
    } else if (a === "pay" || a === "refund") {
      const refund = a === "refund";
      check(refund ? billing : billing || customer);
      const event = str(b.event, 90);
      if (c.jobs.some((x) => x.invoice?.payments.some((p) => p.id === event)))
        return;
      const amount = num(b.amount, 1);
      if (!refund && b.outcome === "delay") {
        check(
          !inv.pending && amount <= balance(inv),
          "Check current balance or pending payment.",
          409,
        );
        inv.pending = { event, amount, actor: u.name };
        audit(c, u, "Payment pending in simulator", j.id, false);
        return;
      }
      if (!refund && inv.pending) {
        check(
          event === inv.pending.event &&
            amount === inv.pending.amount &&
            ["success", "cancel"].includes(b.outcome),
          "Resolve the pending simulator event first.",
          409,
        );
        delete inv.pending;
      }
      if (!refund && ["decline", "cancel"].includes(b.outcome)) {
        audit(c, u, "Payment simulator · " + b.outcome, j.id, false);
        return;
      }
      if (refund) {
        const original = inv.payments.find(
          (x) => x.id === b.ref && x.amount > 0,
        );
        check(
          original &&
            amount <=
              original.amount +
                inv.payments
                  .filter((x) => x.ref === original.id)
                  .reduce((a, x) => a + x.amount, 0),
          "Amount exceeds refundable payment.",
          422,
        );
      } else
        check(
          amount <= balance(inv) &&
            ["success", "duplicate", "cash"].includes(b.outcome) &&
            (!customer || b.outcome !== "cash"),
          "Check payment amount or outcome.",
          422,
        );
      inv.payments.push({
        amount: refund ? -amount : amount,
        method: refund ? "Refund" : b.outcome === "cash" ? "Cash" : "Demo card",
        date: today,
        id: event,
        actor: u.name,
        ...(refund ? { ref: b.ref } : {}),
      });
      text =
        (refund ? "Refund recorded" : "Payment received") +
        " · " +
        c.currency +
        " " +
        (amount / 100).toFixed(2);
    } else if (a === "remind") {
      check(billing && balance(inv) > 0);
      text = inv.number + " outstanding · due " + inv.due;
    } else check(false, "Unknown action", 400);
  }
  audit(c, u, text, j.id, a === "draft");
  if (a !== "draft") notify(c, j, text);
}
export function pdf(c: Company, j: Job, d: Quote, receipt?: string) {
  const invoice = "payments" in d ? (d as Invoice) : undefined,
    p = invoice?.payments.find((x) => x.id === receipt);
  check(!receipt || p, "Receipt not found", 404);
  const fmt = (n: number) => c.currency + " " + (n / 100).toFixed(2);
  const lines = [
    "FieldPro    /    " + c.name,
    "",
    (p ? "Receipt" : invoice ? "Invoice" : "Estimate v" + d.version) +
      "    " +
      d.number,
    j.number + "    " + j.service,
    c.customers.find((x) => x.id === j.customer)?.name || "",
    addressOf(c, j).address,
    "Issued " + d.date + "      Due " + d.due,
    "",
    ...d.items.map(
      (i) =>
        i.name.slice(0, 47) +
        "    " +
        i.qty +
        " x " +
        fmt(i.price) +
        "    " +
        fmt(line(i)),
    ),
    "Discount    " + fmt(d.discount) + "       Tax    " + d.tax / 100 + "%",
    "Total    " + fmt(d.total),
  ];
  if (invoice)
    lines.push(
      "Adjustments    " +
        fmt(invoice.adjustments.reduce((a, x) => a + x.amount, 0)),
      "Net paid    " + fmt(paid(invoice)),
      "Balance    " + fmt(balance(invoice)),
    );
  if (p)
    lines.push(
      "",
      p.date + "     " + p.method + "     " + fmt(p.amount),
      "Reference    " + p.id,
    );
  lines.push(
    "",
    ...(d.terms.match(/.{1,78}/g) || []),
    "",
    "Demonstration only. No real payment processed.",
  );
  let stream =
    "0.06 0.14 0.23 rg 0 715 612 77 re f 0.05 0.55 0.49 rg 44 737 32 32 re f 1 1 1 rg 52 745 4 17 re f 52 759 17 4 re f 52 752 12 3 re f\n";
  lines.forEach((l, i) => {
    stream +=
      (i ? "0.08 0.14 0.23" : "1 1 1") +
      " rg BT /F1 " +
      (i === 0 ? 17 : i === 2 ? 16 : 11) +
      " Tf " +
      (i === 0 ? 90 : 44) +
      " " +
      (i ? 738 - i * 19 : 747) +
      " Td (" +
      l.replace(/[^ -~]/g, " ").replace(/[()\\]/g, "\\$&") +
      ") Tj ET\n";
  });
  const objs = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    "<< /Length " + stream.length + " >>\nstream\n" + stream + "endstream",
  ];
  let out = "%PDF-1.4\n",
    xref = "xref\n0 6\n0000000000 65535 f \n";
  objs.forEach((x, i) => {
    xref += String(out.length).padStart(10, "0") + " 00000 n \n";
    out += i + 1 + " 0 obj\n" + x + "\nendobj\n";
  });
  return Buffer.from(
    out +
      xref +
      "trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n" +
      out.length +
      "\n%%EOF",
  );
}
