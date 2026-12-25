import { FileBox, SelectBox, Spinner } from "./controls.tsx";
import { useState } from "react";
import type { Job, Item, Quote, Invoice } from "../shared/domain.ts";
import {
  checklist,
  line,
  total,
  paid,
  balance,
  visit,
  plus,
} from "../shared/domain.ts";
import {
  useApp,
  api,
  Field,
  Form,
  money,
  Badge,
  Empty,
  type Data,
} from "./ui.tsx";
import {
  Download,
  Camera,
  Plus,
  Trash2,
  CheckCircle,
  FileText,
} from "lucide-react";
export const cents = (n: unknown) => Math.round(Number(n) * 100);
const dollars = (n: number) => (n / 100).toFixed(2);
function NumberInput({
  label,
  name,
  value,
  min = "0",
  max,
}: {
  label: string;
  name: string;
  value: number;
  min?: string;
  max?: number;
}) {
  return (
    <Field
      label={label}
      name={name}
      type="number"
      step="0.01"
      value={dollars(value)}
      min={min}
      max={max}
    />
  );
}
function Editor({
  j,
  manual,
  done,
}: {
  j: Job;
  manual: boolean;
  done: () => void;
}) {
  const { c, act, today } = useApp(),
    q = j.quotes.at(-1);
  const [originalVersion] = useState(q?.id || "");
  const [items, update] = useState<Item[]>(q?.items || c.prices.slice(0, 3)),
    [tax, setTax] = useState(q?.tax ?? c.tax),
    [discount, setDiscount] = useState(q?.discount || 0);
  const change = (i: number, v: Partial<Item>) =>
    update(items.map((x, k) => (i === k ? { ...x, ...v } : x)));
  return (
    <div className="panel stack pad">
      <h3>
        {manual ? "Manual invoice" : "Estimate draft"} · {c.currency}
      </h3>
      <Form
        submit={manual ? "Issue manual invoice" : "Save estimate draft"}
        onSave={async (b) => {
          if (
            await act(manual ? "manual" : "draft", {
              ...b,
              job: j.id,
              version: originalVersion,
              items,
              tax,
              discount,
            })
          )
            done();
        }}
      >
        {items.map((x, i) => (
          <div className="item" key={items.length + "-" + i}>
            <label>
              Item
              <input
                required
                value={x.name}
                onChange={(e) => change(i, { name: e.target.value })}
              />
            </label>
            <label>
              Qty
              <input
                type="number"
                required
                step=".001"
                min=".001"
                max="999"
                value={x.qty}
                onChange={(e) => change(i, { qty: e.target.value })}
              />
            </label>
            <label>
              Rate
              <input
                type="number"
                step=".01"
                min="0"
                required
                defaultValue={dollars(x.price)}
                onChange={(e) => change(i, { price: cents(e.target.value) })}
              />
            </label>
            <button
              type="button"
              aria-label={"Remove " + x.name}
              onClick={() => update(items.filter((_, k) => i !== k))}
            >
              <Trash2 />
            </button>
          </div>
        ))}
        <SelectBox
          aria-label="Add price book item"
          value=""
          onChange={(e) =>
            update([
              ...items,
              c.prices[+e.target.value] || { qty: "1", price: 0, name: "" },
            ])
          }
        >
          <option value="" disabled>
            Add line item…
          </option>
          {c.prices.map((x, i) => (
            <option key={i} value={i}>
              {x.name}
            </option>
          ))}
          <option value="-1">Custom item</option>
        </SelectBox>
        <div className="grid">
          <label>
            Tax %
            <input
              type="number"
              step=".01"
              min="0"
              max="100"
              defaultValue={dollars(tax)}
              onChange={(e) => setTax(cents(e.target.value))}
            />
          </label>
          <label>
            Discount
            <input
              type="number"
              step=".01"
              min="0"
              defaultValue={dollars(discount)}
              onChange={(e) => setDiscount(cents(e.target.value))}
            />
          </label>
        </div>
        <Field
          name="due"
          label={manual ? "Due date" : "Valid through"}
          type="date"
          min={today}
          value={plus(today, 14)}
        />
        <Field
          name="terms"
          label="Notes & terms"
          value={q?.terms || "Parts and labor included."}
        />
        <h2>Total {money(c, total(items, tax, discount))}</h2>
      </Form>
      <button onClick={done}>Discard draft</button>
    </div>
  );
}
function Document({ j, d, receipt }: { j: Job; d: Quote; receipt?: string }) {
  const { c } = useApp();
  return (
    <a
      className="download"
      href={
        "/api/v1/files/" +
        j.id +
        "/" +
        d.id +
        (receipt ? "?receipt=" + encodeURIComponent(receipt) : "")
      }
      download
    >
      <Download />
      {receipt ? "Receipt PDF" : "Download PDF"}
    </a>
  );
}
function Sheet({ j, d }: { j: Job; d: Quote }) {
  const { c } = useApp();
  return (
    <div className="stack sheet">
      <div className="row">
        <FileText />
        <b>
          {d.number} {"payments" in d ? "" : " · v" + d.version}
        </b>
        <span className="grow" />
        <Document j={j} d={d} />
      </div>
      {d.items.map((x, i) => (
        <div className="row" key={i}>
          {x.name}
          <span className="grow" />
          <small>
            {x.qty} × {money(c, x.price)}
          </small>
          <b>{money(c, line(x))}</b>
        </div>
      ))}
      <small>
        Tax {d.tax / 100}% · Discount {money(c, d.discount)} ·{" "}
        {"payments" in d ? "Due" : "Valid through"} {d.due}
      </small>
      <div className="row">
        <b>Total</b>
        <span className="grow" />
        <h2>{money(c, d.total)}</h2>
      </div>
      <small>{d.terms}</small>
      {d.comment && <p>Customer comment · {d.comment}</p>}
    </div>
  );
}
function Bill({ j, i }: { j: Job; i: Invoice }) {
  const { u, c, act, today } = useApp(),
    due = balance(i),
    billing = ["Owner", "Billing"].includes(u.role);
  const [result, set] = useState("");
  return (
    <div className="panel pad stack">
      <div className="row">
        <h2>Invoice</h2>
        <Badge
          text={
            !due
              ? "Paid"
              : i.due < today
                ? "Overdue"
                : paid(i) > 0
                  ? "Partly paid"
                  : "Due"
          }
        />
      </div>
      <Sheet j={j} d={i} />
      {i.adjustments.map((x, k) => (
        <p key={k}>
          {x.reason} · {money(c, x.amount)}
        </p>
      ))}
      <div className="notice">
        <b>Balance {money(c, due)}</b> · Net paid {money(c, paid(i))}
      </div>
      {i.pending && (billing || u.role === "Customer") && (
        <div className="notice stack">
          <b>Pending payment · {money(c, i.pending.amount)}</b>
          <span>
            The ledger changes only when you deliver the simulated event.
          </span>
          <div className="row wrap">
            {["success", "cancel"].map((outcome) => (
              <button
                key={outcome}
                onClick={async () => {
                  if (
                    await act("pay", {
                      job: j.id,
                      invoice: i.id,
                      ...i.pending,
                      outcome,
                    })
                  )
                    set(
                      outcome === "cancel"
                        ? "Payment cancelled"
                        : "Event applied",
                    );
                }}
              >
                {outcome === "cancel"
                  ? "Cancel pending"
                  : "Deliver delayed event"}
              </button>
            ))}
          </div>
        </div>
      )}
      {due > 0 && !i.pending && (billing || u.role === "Customer") && (
        <Form
          key={due}
          submit={billing ? "Record payment" : "Pay with simulator"}
          onSave={async (b) => {
            const info = {
              ...b,
              job: j.id,
              invoice: i.id,
              amount: cents(b.amount),
              event: crypto.randomUUID(),
            };
            if (await act("pay", info)) {
              set(
                ["cancel", "decline"].includes(b.outcome)
                  ? "Payment " +
                      (b.outcome === "cancel" ? "cancelled" : "declined") +
                      " · Balance unchanged"
                  : b.outcome === "delay"
                    ? "Awaiting simulated event"
                    : "Payment recorded",
              );
              if (b.outcome === "duplicate")
                await api("action", {
                  ...info,
                  action: "pay",
                  key: crypto.randomUUID(),
                  rev: (await api("state")).company.rev,
                });
            }
          }}
        >
          <NumberInput
            name="amount"
            label="Payment amount"
            min="0.01"
            max={due / 100}
            value={due}
          />
          <Field
            name="outcome"
            label="Local payment simulator"
            items={[
              ...(billing ? [["cash", "Cash"] as [string, string]] : []),
              ["success", "Successful payment"],
              ["duplicate", "Duplicate event"],
              ["delay", "Delay event"],
              ["decline", "Decline"],
              ["cancel", "Cancel"],
            ]}
          />
          <small>No card details or real charges.</small>
        </Form>
      )}
      {result && <div role="status">{result}</div>}
      {i.payments.map((p) => {
        const available =
          p.amount +
          i.payments
            .filter((x) => x.ref === p.id)
            .reduce((a, x) => a + x.amount, 0);
        return (
          <div key={p.id}>
            <div className="row wrap">
              <b>
                {p.method} · {money(c, p.amount)}
              </b>
              <span className="grow" />
              <Document j={j} d={i} receipt={p.id} />
            </div>
            <small>
              {p.date} · {p.actor}
            </small>
            {billing && available > 0 && (
              <details>
                <summary>Refund payment</summary>
                <Form
                  submit="Confirm refund"
                  onSave={(b) =>
                    act("refund", {
                      job: j.id,
                      invoice: i.id,
                      ref: p.id,
                      event: crypto.randomUUID(),
                      amount: cents(b.amount),
                    })
                  }
                >
                  <NumberInput
                    name="amount"
                    label="Refund"
                    value={available}
                    min="0.01"
                    max={available / 100}
                  />
                </Form>
              </details>
            )}
          </div>
        );
      })}
      {billing && (
        <>
          <details>
            <summary>Adjust invoice</summary>
            <Form
              submit="Post adjustment"
              onSave={(b) =>
                act("adjust", {
                  job: j.id,
                  invoice: i.id,
                  amount: cents(b.amount),
                  reason: b.reason,
                })
              }
            >
              <NumberInput
                label="Adjustment (+/−)"
                value={0}
                name="amount"
                min="-1000000"
              />
              <Field label="Reason" name="reason" />
            </Form>
          </details>
          {due > 0 && (
            <button onClick={() => act("remind", { job: j.id, invoice: i.id })}>
              Send demo reminder
            </button>
          )}
        </>
      )}
    </div>
  );
}
function Work({ j }: { j: Job }) {
  const { c, act, s } = useApp(),
    key = "work/" + c._id + "/" + j.id,
    v = visit(j)!,
    draft = JSON.parse(sessionStorage.getItem(key) || "{}");
  const [wait, waiting] = useState(false);
  const serialize = (form: HTMLFormElement) => {
    const f = new FormData(form);
    return { ...Object.fromEntries(f), checks: f.getAll("checks") };
  };
  return (
    <div className="stack">
      <h3>
        Work log ·{" "}
        {Math.max(
          0,
          Math.floor((Date.parse(s.now) - Date.parse(v.started!)) / 60000),
        )}{" "}
        min
      </h3>
      <div
        onChange={(e) => {
          const f = (e.target as HTMLInputElement).form;
          if (f) sessionStorage.setItem(key, JSON.stringify(serialize(f)));
        }}
      >
        <Form
          submit={wait ? "Close visit · waiting for parts" : "Save work log"}
          onSave={async (b) => {
            if (
              await act("work", {
                ...b,
                job: j.id,
                checks:
                  JSON.parse(sessionStorage.getItem(key) || "{}").checks ||
                  j.checks,
                expense: cents(b.expense),
                wait,
              })
            )
              sessionStorage.removeItem(key);
          }}
        >
          <Field
            label="Diagnosis"
            name="diagnosis"
            required={false}
            value={draft.diagnosis ?? j.diagnosis}
          />
          {checklist(j.service).map((x) => (
            <label className="inline" key={x}>
              <input
                type="checkbox"
                name="checks"
                value={x}
                defaultChecked={(draft.checks || j.checks).includes(x)}
              />
              {x}
            </label>
          ))}
          <Field
            label="Repair summary"
            type="area"
            name="summary"
            value={draft.summary ?? j.summary}
            required={false}
          />
          <Field
            label="Parts used"
            name="parts"
            value={draft.parts ?? j.parts}
            required={false}
          />
          <NumberInput
            label="Internal expenses"
            name="expense"
            value={draft.expense ? cents(draft.expense) : j.expense}
          />
          <Field
            label="Customer sign-off (optional)"
            name="signature"
            value={draft.signature ?? j.signature}
            required={false}
          />
          <label className="inline">
            <input
              type="checkbox"
              checked={wait}
              onChange={(e) => waiting(e.target.checked)}
            />
            Waiting for parts
          </label>
          {wait && <Field name="part" label="Part needed" />}
        </Form>
      </div>
      {j.summary && j.checks.length === 4 && (
        <button
          className="primary"
          onClick={() => act("progress", { job: j.id, next: "Completed" })}
        >
          Complete visit
        </button>
      )}
    </div>
  );
}
function Photos({ j }: { j: Job }) {
  const { s, u, act, run, refresh, busy } = useApp(),
    [kind, setKind] = useState("Before"),
    [file, pick] = useState<{ name: string; data: string }>();
  const allowed =
    u.role === "Customer"
      ? j.status === "Unassigned"
      : u.role === "Technician"
        ? j.status === "In progress"
        : ["Owner", "Dispatcher"].includes(u.role);
  async function upload() {
    if (!file) return;
    await api("upload", { job: j.id, kind, data: file.data });
    await refresh();
    pick(undefined);
  }
  return (
    <>
      {!!j.photos.length && (
        <div className="row wrap photos">
          {j.photos.map((p, i) => (
            <a
              target="_blank"
              rel="noreferrer"
              href={
                p.id.startsWith("sample")
                  ? "/" + p.id + ".svg"
                  : "/api/v1/files/" + j.id + "/" + p.id
              }
              key={i}
            >
              <img
                src={
                  p.id.startsWith("sample")
                    ? "/" + p.id + ".svg"
                    : "/api/v1/files/" + j.id + "/" + p.id
                }
                alt={p.kind}
              />
              <small>
                {p.kind} {p.id.startsWith("sample") ? "illustration" : ""}
              </small>
            </a>
          ))}
        </div>
      )}
      {allowed && (
        <details>
          <summary>Photos & attachments</summary>
          <div className="stack">
            {u.role !== "Customer" && (
              <SelectBox
                aria-label="Photo type"
                value={kind}
                onChange={(e) => setKind(e.target.value)}
              >
                <option>Before</option>
                <option>After</option>
                <option>Private</option>
              </SelectBox>
            )}
            <FileBox
              label="Select image"
              resetKey={file ? "picked" : "empty"}
              disabled={busy}
              onPick={(image, data) =>
                pick(image && data ? { name: image.name, data } : undefined)
              }
            />
            {file && (
              <button
                className="primary"
                disabled={busy}
                onClick={() => run(upload)}
              >
                {busy && <Spinner small label="Uploading image" />}Upload{" "}
                {file.name}
              </button>
            )}
            {s.mode !== "standard" && (
              <button onClick={() => act("sample", { job: j.id, kind })}>
                <Camera />
                Add sample illustration
              </button>
            )}
          </div>
        </details>
      )}
    </>
  );
}
export function Finance({ j }: { j: Job }) {
  const { c, u, today, act } = useApp(),
    client = u.role === "Customer",
    tech = u.role === "Technician",
    staff = !tech && !client,
    q = j.quotes.at(-1),
    i = j.invoice;
  const [editing, edit] = useState(""),
    [comment, set] = useState("");
  const doDoc = (action: string, b: Data = {}) =>
    act(action, { ...b, job: j.id, version: q?.id, comment });
  return (
    <>
      <Photos j={j} />
      {i && <Bill j={j} i={i} />}
      {q && (
        <div className="stack panel pad">
          <div className="row">
            <h2>Estimate</h2>
            <Badge text={q.status} />
          </div>
          <Sheet j={j} d={q} />
          {!i && staff && q.status === "Draft" && (
            <button className="primary" onClick={() => doDoc("send")}>
              Send estimate
            </button>
          )}
          {staff && q.status === "Sent" && (
            <button onClick={() => doDoc("expire")}>Expire estimate</button>
          )}
          {client && q.status === "Sent" && q.due >= today && (
            <>
              <label>
                Comment (optional)
                <input value={comment} onChange={(e) => set(e.target.value)} />
              </label>
              <button className="primary" onClick={() => doDoc("approve")}>
                <CheckCircle />
                Approve {money(c, q.total)}
              </button>
              <button onClick={() => doDoc("decline")}>Decline estimate</button>
            </>
          )}
          {staff && !i && q.status === "Approved" && (
            <Form
              submit="Convert to invoice"
              onSave={(b) => doDoc("invoice", b)}
            >
              <Field
                name="due"
                label="Invoice due"
                type="date"
                min={today}
                value={plus(today, 14)}
              />
            </Form>
          )}
          {j.quotes.slice(0, -1).map((x) => (
            <details key={x.id}>
              <summary>
                v{x.version} · {x.status} · {money(c, x.total)}
              </summary>
              <Sheet j={j} d={x} />
            </details>
          ))}
        </div>
      )}
      {!i &&
        j.status !== "Cancelled" &&
        (staff || (tech && j.status === "In progress")) &&
        (editing ? (
          <Editor j={j} manual={editing === "manual"} done={() => edit("")} />
        ) : (
          <div className="row wrap">
            <button onClick={() => edit("draft")}>
              <Plus />
              {q ? "Revise estimate" : "Create estimate"}
            </button>
            {staff && !q && (
              <button onClick={() => edit("manual")}>Manual invoice</button>
            )}
          </div>
        ))}
      {tech && j.status === "In progress" && <Work j={j} />}
      {j.summary && j.status === "Completed" && (
        <div className="notice">Work completed · {j.summary}</div>
      )}
      {client && j.status === "Completed" && !j.review && (
        <details>
          <summary>Review service</summary>
          <Form
            submit="Submit review"
            onSave={(b) => act("review", { job: j.id, ...b })}
          >
            <Field
              label="Rating"
              name="score"
              items={["5", "4", "3", "2", "1"]}
            />
            <Field label="Feedback" name="text" />
          </Form>
        </details>
      )}
    </>
  );
}
export function Ledger() {
  const { c, page, open, today, search, filter, setFilter } = useApp();
  const estimates = page === "Estimates",
    payments = page === "Payments";
  const rows = c.jobs.flatMap((j) => {
    const i = j.invoice,
      q = j.quotes.at(-1),
      name = c.customers.find((x) => x.id === j.customer)!.name;
    if (payments)
      return (i?.payments || []).map((x) => ({
        j,
        name,
        num: i!.number,
        status: x.method,
        amount: x.amount,
        date: x.date,
      }));
    return estimates
      ? q
        ? [
            {
              j,
              name,
              num: q.number,
              status: q.status,
              amount: q.total,
              date: q.date,
            },
          ]
        : []
      : i
        ? [
            {
              j,
              name,
              num: i.number,
              status:
                balance(i) === 0
                  ? "Paid"
                  : i.due < today
                    ? "Overdue"
                    : paid(i) > 0
                      ? "Partly paid"
                      : "Due",
              amount: balance(i),
              date: i.due,
            },
          ]
        : [];
  });
  const visible = rows.filter(
    (x) =>
      (!filter ||
        filter === x.status ||
        (filter === "Outstanding" && x.amount > 0)) &&
      [x.name, x.num, x.j.number]
        .join(" ")
        .toLowerCase()
        .includes(search.toLowerCase()),
  );
  return (
    <div className="stack">
      <div className="row wrap">
        <h1>{page}</h1>
        <span className="grow" />
        <SelectBox
          aria-label="Filter status"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
        >
          <option value="">All statuses</option>
          {[...new Set(rows.map((x) => x.status))].map((x) => (
            <option key={x}>{x}</option>
          ))}
          {page === "Invoices" && <option>Outstanding</option>}
        </SelectBox>
      </div>
      <div className="panel pad">
        <small>
          {page === "Invoices"
            ? "Outstanding balance"
            : payments
              ? "Net collections"
              : "Estimate value"}{" "}
          · {visible.length} records
        </small>
        <h1>
          {money(
            c,
            visible.reduce((a, x) => a + x.amount, 0),
          )}
        </h1>
      </div>
      <div className="panel rows">
        {visible.map((x, k) => (
          <button className="wrap" key={k} onClick={() => open(x.j)}>
            <div>
              <b>
                {x.num} · {x.name}
              </b>
              <small>
                {x.j.number} · {x.j.service} ·{" "}
                {page === "Invoices" ? "Due " : ""}
                {x.date}
              </small>
            </div>
            <span className="grow" />
            <Badge text={x.status} />
            <b>{money(c, x.amount)}</b>
          </button>
        ))}
        {!visible.length && <Empty />}
      </div>
    </div>
  );
}
