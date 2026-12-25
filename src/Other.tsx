import { DateBox, FileBox, Loading } from "./controls.tsx";
import { useEffect, useState } from "react";
import {
  ArrowRight,
  Building2,
  Plus,
  Download,
  Activity,
  Users,
  CalendarDays,
  Wallet,
  ShieldCheck,
  CheckCircle2,
} from "lucide-react";
import {
  useApp,
  api,
  Field,
  Form,
  money,
  Badge,
  Empty,
  Jobs,
  dateText,
  stampText,
  Dialog,
  Avatar,
  type Data,
} from "./ui.tsx";
import { Landing } from "./Landing.tsx";
import { Contact, RequestFields } from "./Dispatch.tsx";
import {
  plus,
  local,
  visit,
  time,
  balance,
  paid,
  limits,
} from "../shared/domain.ts";
import type { Job, Customer } from "../shared/domain.ts";
import { cents } from "./Finance.tsx";
const plans = ["Starter", "Team", "Pro"],
  statuses = ["Trial", "Active", "Past due", "Cancelled"];
function Plan({ x }: { x: Data }) {
  const { act } = useApp();
  return (
    <Form
      submit="Apply plan"
      onSave={(b) => act("plan", { ...b, rev: x.rev, slug: x.slug })}
    >
      <div className="grid">
        <Field name="plan" label="Tier" value={x.plan} items={plans} />
        <Field
          name="status"
          label="Subscription"
          value={x.status || x.subscription}
          items={statuses}
        />
      </div>
      <small>
        Effective immediately. Starter $29 / 3 staff, Team $79 / 12, Pro $149 /
        50 per month. Illustrative only. Cancelled and past-due accounts keep
        records and cannot invite staff.
      </small>
    </Form>
  );
}
function Platform() {
  const { s, c, act, show } = useApp();
  return (
    <div className="stack">
      <div className="row wrap">
        <h1>Platform operations</h1>
        <span className="grow" />
        {s.mode !== "public-demo" && (
          <button className="primary" onClick={() => show("Add company")}>
            <Plus />
            Add company
          </button>
        )}
      </div>
      <div className="platform row wrap">
        <Activity />
        <b>
          Worker ·{" "}
          {Date.now() - Date.parse(s.worker) < 60000
            ? "Healthy"
            : "Check worker"}
        </b>
        <span className="grow" />
        {s.directory.length} companies ·{" "}
        {s.directory.reduce((a, x) => a + x.seats, 0)} seats
      </div>
      <div className="grid">
        {s.directory.map((x) => (
          <div className="panel stack pad" key={x.slug}>
            <div className="row wrap">
              <Building2 />
              <h2>{x.name}</h2>
              <span className="grow" />
              <Badge text={x.suspended ? "Suspended" : x.status} />
            </div>
            <p>
              {x.seats} of {limits[x.plan]} seats · {x.jobs} work orders
            </p>
            <Plan x={x} />
            <button
              onClick={() => act("suspend", { slug: x.slug, rev: x.rev })}
            >
              {x.suspended ? "Restore company" : "Suspend company"}
            </button>
          </div>
        ))}
      </div>
      <div className="panel pad stack">
        <h2>Platform audit</h2>
        {c.events.map((x) => (
          <div key={x.id}>
            <b>{x.text}</b>
            <small>
              {x.actor} · {stampText(x.at, c)}
            </small>
          </div>
        ))}
        {!c.events.length && (
          <Empty text="No administrative changes in this sandbox yet." />
        )}
      </div>
    </div>
  );
}
function Reports() {
  const { c, page, today, show, open, go, setFilter } = useApp(),
    owner = page === "Overview";
  const [from, start] = useState(plus(today, -29)),
    [to, end] = useState(today);
  const within = (d: string) => d >= from && d <= to;
  const inRange = c.jobs.filter((j) => within(visit(j)?.day || j.requested)),
    completed = inRange.filter((j) => j.status === "Completed"),
    cancelled = inRange.filter((j) => j.status === "Cancelled"),
    booked = inRange.filter((j) => j.visits.length && j.status !== "Cancelled");
  const outstanding = c.jobs.filter(
    (j) => j.invoice && within(j.invoice.date) && balance(j.invoice) > 0,
  );
  const payments = c.jobs.flatMap((j) =>
    (j.invoice?.payments || [])
      .filter((x) => within(x.date))
      .map((x) => ({ ...x, j })),
  );
  const sales = payments.reduce((a, x) => a + x.amount, 0);
  const repeats = completed.filter(
    (j) => completed.filter((x) => x.customer === j.customer).length > 1,
  );
  const billed = completed.filter((j) => j.invoice);
  const metrics: [string, string, Job[]][] = [
    [
      "Net collections",
      money(c, sales),
      Array.from(new Set(payments.map((x) => x.j))),
    ],
    [
      "Outstanding",
      money(
        c,
        outstanding.reduce((a, j) => a + balance(j.invoice!), 0),
      ),
      outstanding,
    ],
    ["Completed jobs", String(completed.length), completed],
    [
      "Average ticket",
      money(
        c,
        billed.reduce((a, x) => a + x.invoice!.total, 0) / (billed.length || 1),
      ),
      billed,
    ],
    ["Booked jobs", String(booked.length), booked],
    ["Cancellations", String(cancelled.length), cancelled],
    [
      "Repeat customers",
      String(new Set(repeats.map((j) => j.customer)).size),
      repeats,
    ],
  ];
  const trend = Array.from({ length: 7 }, (_, i) => {
      let d = plus(to, i - 6),
        xs = payments.filter((p) => p.date === d);
      return {
        d,
        jobs: xs.map((x) => x.j),
        sum: xs.reduce((a, x) => a + x.amount, 0),
      };
    }),
    max = Math.max(1, ...trend.map((x) => Math.abs(x.sum)));
  const techs = c.users.filter((x) => x.active && x.role === "Technician");
  const slots = c.jobs
    .filter((j) => visit(j)?.day === today && j.status !== "Cancelled")
    .sort((a, b) => visit(a)!.start - visit(b)!.start);
  const exceptions = c.jobs.filter(
    (x) =>
      x.status === "Unassigned" ||
      x.status === "Waiting for parts" ||
      (x.invoice && balance(x.invoice) > 0 && x.invoice.due < today),
  );
  function exportCSV() {
    let rows = [
      ["Metric", "Value"],
      ...metrics.map(([l, v]) => [l, v]),
      [],
      ["Date", "Job", "Transaction", "Amount", "Currency"],
      ...payments.map((p) => [
        p.date,
        p.j.number,
        p.method,
        (p.amount / 100).toFixed(2),
        c.currency,
      ]),
    ];
    const link = document.createElement("a");
    link.href = URL.createObjectURL(
      new Blob(
        [
          rows
            .map((r) => r.map((v) => JSON.stringify(v)).join(","))
            .join("\r\n"),
        ],
        { type: "text/csv" },
      ),
    );
    link.download = "FieldPro-" + from + "-" + to + ".csv";
    link.click();
    URL.revokeObjectURL(link.href);
  }
  return (
    <div className="stack">
      <div className="row wrap">
        <h1>{owner ? "Business overview" : "Reports"}</h1>
        <span className="grow" />
        <DateBox
          aria-label="From date"
          today={today}
          value={from}
          max={to}
          onChange={(e) => start(e.target.value)}
        />
        <DateBox
          aria-label="To date"
          today={today}
          value={to}
          min={from}
          onChange={(e) => end(e.target.value)}
        />
        <button onClick={exportCSV}>
          <Download />
          CSV
        </button>
      </div>
      <div className="metrics">
        {metrics.slice(0, owner ? 4 : 7).map(([title, value, jobs]) => (
          <button
            className="panel"
            key={title}
            onClick={() => show(title, { ids: jobs.map((j) => j.id) })}
          >
            <small>{title}</small>
            <strong>{value}</strong>
          </button>
        ))}
      </div>
      <div className="grid">
        <div className="panel pad stack">
          <div className="row">
            <h3>Daily collections</h3>
            <span className="grow" />
            <small>Last 7 days in range</small>
          </div>
          <div className="chart">
            {trend.map((x) => (
              <button
                key={x.d}
                onClick={() =>
                  show(dateText(x.d), { ids: x.jobs.map((j) => j.id) })
                }
              >
                <small>{money(c, x.sum).split(".")[0]}</small>
                <i
                  style={{
                    height: Math.max(2, (135 * Math.abs(x.sum)) / max),
                    background: x.sum < 0 ? "#c8584a" : "",
                  }}
                />
                <small>{x.d.slice(5)}</small>
              </button>
            ))}
          </div>
        </div>
        <div className="panel pad stack">
          <h3>{owner ? "Today’s workload" : "Technician utilization"}</h3>
          {techs.map((t) => {
            const jobs = (owner ? slots : booked).filter(
                (j) => visit(j)?.tech === t.id,
              ),
              available =
                (t.end - t.start - 30) *
                (owner
                  ? 1
                  : 1 + (Date.parse(to) - Date.parse(from)) / 86400000),
              value = jobs.reduce((a, x) => a + visit(x)!.duration, 0);
            return (
              <button
                className="workload"
                key={t.id}
                onClick={() => show(t.name, { ids: jobs.map((j) => j.id) })}
              >
                <span>{t.name}</span>
                <progress value={value} max={available} />
                <small>
                  {owner
                    ? t.leave === today
                      ? "Leave"
                      : jobs.length + " visits"
                    : Math.round((100 * value) / available) + "%"}
                </small>
              </button>
            );
          })}
        </div>
      </div>
      {owner ? (
        <div className="grid">
          <div className="stack">
            <div className="row">
              <h3>Needs attention</h3>
              <span className="grow" />
              <button
                onClick={() =>
                  show("Needs attention", { ids: exceptions.map((x) => x.id) })
                }
              >
                View all
              </button>
            </div>
            <Jobs jobs={exceptions.slice(0, 5)} />
          </div>
          <div className="stack">
            <div className="row">
              <h3>Today · {dateText(today)}</h3>
              <span className="grow" />
              <button onClick={() => go("Dispatch")}>
                Dispatch <ArrowRight />
              </button>
            </div>
            <Jobs jobs={slots.slice(0, 5)} />
          </div>
        </div>
      ) : (
        <div className="panel pad stack">
          <h3>Calculation notes · {c.zone}</h3>
          <p>
            Collections use payment dates less refunds. Outstanding uses current
            balances for invoices issued in range. Booked, completed, cancelled
            and repeat work use the latest appointment day or requested day.
            Average ticket uses original invoice totals for completed billed
            jobs. Repeat customers have at least two completions. Utilization
            divides booked visit minutes by shift minutes less lunch for each
            calendar day.
          </p>
        </div>
      )}
    </div>
  );
}
function Customers() {
  const { u, c, search, show, act } = useApp(),
    client = u.role === "Customer";
  const [archived, set] = useState(false);
  const users = c.customers.filter(
    (k) =>
      (client || k.archived === archived) &&
      [k.name, k.email, k.phone, ...k.properties.map((p) => p.address)]
        .join(" ")
        .toLowerCase()
        .includes(search.toLowerCase()),
  );
  return (
    <div className="stack">
      <div className="row wrap">
        <h1>{client ? "My properties" : "Customers"}</h1>
        <span className="grow" />
        {!client && (
          <>
            <button onClick={() => set(!archived)}>
              {archived ? "Show active" : "Archived"}
            </button>
            <button className="primary" onClick={() => show("Add customer")}>
              <Plus />
              Add customer
            </button>
          </>
        )}
      </div>
      {users.map((k) => (
        <details key={k.id} open={client}>
          <summary>
            {k.name} · {k.properties.length}{" "}
            {k.properties.length > 1 ? "properties" : "property"}{" "}
            <small>
              {k.email} · {k.phone}
            </small>
          </summary>
          <div className="stack">
            {!client && (
              <div className="row wrap">
                <button onClick={() => show("Edit customer", { k })}>
                  Edit
                </button>
                <button onClick={() => act("archive", { customer: k.id })}>
                  {k.archived ? "Restore" : "Archive"}
                </button>
                {u.role === "Owner" && (
                  <button onClick={() => show("Invite", { k })}>
                    Invite to portal
                  </button>
                )}
              </div>
            )}
            {!k.archived && (
              <button onClick={() => show("Property", { k })}>
                Add property
              </button>
            )}
            {k.properties.map((p) => (
              <div key={p.id} className="summary stack">
                <b>
                  {p.address} · {p.area} {p.zip}
                </b>
                <small>{p.access}</small>
                {p.assets.map((a) => (
                  <p key={a.serial}>
                    {a.name} · {a.model} · {a.serial} · Warranty {a.warranty}
                  </p>
                ))}
                {!k.archived && (
                  <div className="row wrap">
                    <button onClick={() => show("Property", { k, p })}>
                      Edit address
                    </button>
                    {!client && (
                      <button onClick={() => show("Equipment", { k, p })}>
                        Add or update equipment
                      </button>
                    )}
                  </div>
                )}
              </div>
            ))}
            <Jobs jobs={c.jobs.filter((j) => j.customer === k.id)} />
          </div>
        </details>
      ))}
      {!users.length && <Empty />}
    </div>
  );
}
function Settings() {
  const { c, act, show } = useApp();
  const [logo, choose] = useState("");
  return (
    <div className="stack narrow">
      <h1>Company settings</h1>
      <details open>
        <summary>Team & permissions</summary>
        <div className="stack">
          <div className="row wrap">
            <a href={"/book/" + c.slug}>Public booking page</a>
            <span className="grow" />
            <button onClick={() => show("Invite")}>Invite staff</button>
          </div>
          {c.users
            .filter((x) => x.role !== "Customer" && x.role !== "Platform")
            .map((x) => (
              <button
                className="identity"
                key={x.id}
                onClick={() => show("Team member", { x })}
              >
                <Avatar name={x.name} />
                <span>
                  {x.name} · {x.role}
                </span>
                <span className="grow" />
                <small>{x.active ? x.email : "Inactive"}</small>
              </button>
            ))}
        </div>
      </details>
      <details>
        <summary>Business, service area & invoice defaults</summary>
        <Form
          submit="Save company"
          onSave={(b) => act("settings", { ...b, logo, tax: cents(b.tax) })}
        >
          <Field label="Company name" name="name" value={c.name} />
          <FileBox
            label="Company logo"
            limit={85 * 1024}
            onPick={(_, data) => choose(data || "")}
          />
          <div className="grid">
            <Field
              label="Time zone"
              name="zone"
              items={[
                "America/Chicago",
                "America/New_York",
                "America/Denver",
                "America/Los_Angeles",
                "Asia/Karachi",
                "UTC",
              ]}
              value={c.zone}
            />
            <Field
              label="Currency"
              name="currency"
              items={["USD", "GBP", "CAD", "EUR", "PKR"]}
              value={c.currency}
            />
            <Field
              label="ZIP prefixes (comma separated)"
              name="zip"
              value={c.zip}
            />
            <Field label="Travel buffer (min)" name="buffer" value={c.buffer} />
            <Field label="Invoice prefix" name="prefix" value={c.prefix} />
            <Field label="Sales tax %" name="tax" value={c.tax / 100} />
          </div>
          <Field
            label="Message footer"
            name="template"
            value={c.template}
            required={false}
          />
        </Form>
      </details>
      <details>
        <summary>Services & price book</summary>
        <div className="stack">
          {c.services.join(" · ")}
          <Form submit="Add service" onSave={(b) => act("catalog", b)}>
            <Field label="Service" name="service" />
          </Form>
          {c.prices.map((p) => (
            <b key={p.name}>
              {p.name} · {money(c, p.price)}
            </b>
          ))}
          <Form
            submit="Save price"
            onSave={(b) =>
              act("catalog", { name: b.name, price: cents(b.price) })
            }
          >
            <Field name="name" label="Item name (reuse to edit)" />
            <Field label="Unit price" name="price" type="number" step=".01" />
          </Form>
        </div>
      </details>
      <details>
        <summary>Plan & subscription history · {c.plan}</summary>
        <Plan x={c} />
        {c.history.map((v, i) => (
          <p key={i}>{v}</p>
        ))}
      </details>
      <details>
        <summary>Activity log</summary>
        {c.events.map((e) => (
          <p key={e.id}>
            {stampText(e.at, c)} · {e.actor} · {e.text}
          </p>
        ))}
      </details>
    </div>
  );
}
export function Management() {
  const { c, u, show, modal, arg, act } = useApp(),
    { k, p, x } = arg;
  async function save(action: string, b: Data) {
    const result = await act(action, b);
    if (result) {
      if (result.token) show("Demo inbox", result);
      else show("");
    }
  }
  let fields = <></>;
  if (arg.ids)
    fields = <Jobs jobs={c.jobs.filter((j) => arg.ids.includes(j.id))} />;
  if (modal === "Demo inbox")
    fields = (
      <a href={"/redeem#" + arg.token}>Accept invitation · valid 30 minutes</a>
    );
  if (modal === "Add company")
    fields = (
      <Form submit="Create company" onSave={(b) => save("company", b)}>
        <Field label="Company" name="name" />
        <Field label="Slug" name="newSlug" />
        <Field label="Owner" name="owner" />
        <Field label="Owner email" name="email" />
      </Form>
    );
  if (modal === "Invite")
    fields = (
      <Form
        submit="Create invitation"
        onSave={(b) => save("invite", { ...b, customer: k?.id })}
      >
        <Field label="Name" name="name" value={k?.name} />
        <Field label="Email" name="email" value={k?.email} />
        <Field
          label="Role"
          name="role"
          items={
            k ? ["Customer"] : ["Technician", "Dispatcher", "Owner", "Billing"]
          }
        />
      </Form>
    );
  if (modal === "Team member")
    fields =
      x.id === u.id ? (
        <p>Your account · {x.email}</p>
      ) : (
        <>
          <Form
            submit="Update member"
            onSave={(b) => save("member", { ...b, user: x.id })}
          >
            <Field
              label="Role"
              name="role"
              value={x.role}
              items={["Owner", "Dispatcher", "Technician", "Billing"]}
            />
            <label className="inline">
              <input name="active" type="checkbox" defaultChecked={x.active} />
              Active member
            </label>
            {["start", "end", "breakAt"].map((key, i) => (
              <Field
                key={key}
                label={["Shift start", "Shift end", "Break"][i]}
                name={key}
                value={x[key]}
                items={Array.from(
                  { length: 65 },
                  (_, i) =>
                    [String(360 + i * 15), time(360 + i * 15)] as [
                      string,
                      string,
                    ],
                )}
              />
            ))}
            <Field
              label="Time off"
              type="date"
              name="leave"
              value={x.leave}
              required={false}
            />
            {c.services.map((s, i) => (
              <label className="inline" key={s}>
                <input
                  type="checkbox"
                  name={"skill" + i}
                  defaultChecked={x.skills.includes(s)}
                />
                {s}
              </label>
            ))}
          </Form>
          <button onClick={() => save("member", { user: x.id, revoke: true })}>
            Revoke all sessions
          </button>
        </>
      );
  if (modal === "Add customer")
    fields = (
      <Form submit="Add customer" onSave={(b) => save("customer", b)}>
        <Contact />
      </Form>
    );
  if (modal === "Edit customer")
    fields = (
      <Form
        submit="Save contact"
        onSave={(b) => save("profile", { ...b, customer: k.id })}
      >
        {["name", "phone", "email", "notes"].map((key) => (
          <Field
            name={key}
            label={key}
            value={k[key]}
            required={key !== "notes"}
            key={key}
          />
        ))}
        <Field
          label="Contact by"
          name="preference"
          items={["SMS", "Email"]}
          value={k.preference}
        />
      </Form>
    );
  if (modal === "Property" || modal === "Equipment")
    fields = (
      <Form
        submit="Save"
        onSave={(b) =>
          save(modal.toLowerCase() === "property" ? "property" : "asset", {
            ...b,
            customer: k.id,
            property: p?.id,
          })
        }
      >
        {(modal === "Property"
          ? ["address", "area", "zip", "access"]
          : ["name", "model", "serial", "warranty"]
        ).map((key) => (
          <Field
            key={key}
            name={key}
            label={key}
            type={key === "warranty" ? "date" : "text"}
            value={p?.[key]}
            required={key !== "access"}
          />
        ))}
      </Form>
    );
  return <Dialog title={modal}>{fields}</Dialog>;
}
export function Other() {
  const { page, c, act, u, open, search } = useApp();
  if (page === "Platform") return <Platform />;
  if (["Overview", "Reports"].includes(page)) return <Reports />;
  if (page === "Customers" || page === "Properties") return <Customers />;
  if (page === "Settings") return <Settings />;
  const client = u.role === "Customer";
  return (
    <div className="stack narrow">
      <h1>{page}</h1>
      {page === "Support" ? (
        <>
          <details>
            <summary>New ticket</summary>
            <Form submit="Open ticket" onSave={(b) => act("ticket", b)}>
              <Field
                name="job"
                label="Job"
                items={c.jobs.map((j) => [j.id, j.number + " · " + j.service])}
              />
              <Field name="title" label="Subject" />
              <Field name="text" label="Message" />
            </Form>
          </details>
          {c.tickets.map((t) => (
            <div className="panel pad stack" key={t.id}>
              <div className="row wrap">
                <b>{t.title}</b>
                <Badge text={t.status} />
                <button
                  onClick={() => open(c.jobs.find((j) => j.id === t.job)!)}
                >
                  View job
                </button>
              </div>
              {t.replies.map((v, i) => (
                <p key={i}>{v}</p>
              ))}
              <Form
                key={t.replies.length}
                submit="Reply"
                onSave={(b) => act("reply", { ...b, job: t.job, ticket: t.id })}
              >
                {!client && (
                  <div className="grid">
                    <Field
                      label="Status"
                      name="status"
                      value={t.status}
                      items={["Open", "In progress", "Resolved", "Reopened"]}
                    />
                    <Field
                      label="Assigned to"
                      name="assignee"
                      value={t.assignee}
                      items={c.users
                        .filter((x) => ["Dispatcher", "Owner"].includes(x.role))
                        .map((x) => [x.id, x.name])}
                    />
                  </div>
                )}
                <Field label="Reply" name="text" />
              </Form>
            </div>
          ))}
        </>
      ) : (
        <>
          {c.jobs
            .filter((j) => j.review)
            .map((j) => (
              <button className="panel pad" key={j.id} onClick={() => open(j)}>
                {j.number} · {j.review?.score}/5 · {j.review?.text}
              </button>
            ))}
          {!c.jobs.some((j) => j.review) && <Empty text="No reviews yet" />}
        </>
      )}
    </div>
  );
}
export function Public({ screen, error }: { screen: string; error: string }) {
  const [e, fail] = useState(""),
    [cfg, set] = useState<Data>(),
    [token, link] = useState(""),
    [ref, result] = useState("");
  const booking = screen.startsWith("/book/"),
    signup = screen === "/signup",
    forgot = screen === "/forgot",
    redeem = screen === "/redeem",
    product = screen === "/" || screen === "/product" || screen === "/product/";
  useEffect(() => {
    if (booking)
      api(screen.slice(1))
        .then(set)
        .catch((x) => fail(x.message));
  }, [screen]);
  const submit = async (b: Data) => {
    try {
      fail("");
      const v = await api(booking ? screen.slice(1) : "auth", {
        ...b,
        kind: screen.slice(1),
        token: location.hash.slice(1),
      });
      if (booking) result(v.reference);
      else if (forgot) link(v.token || "none");
      else location.href = "/app";
    } catch (x: any) {
      fail(x.message);
      window.scrollTo({ top: 0 });
    }
  };
  const title = booking
    ? cfg?.name || "Service request"
    : signup
      ? "Create company"
      : forgot
        ? "Reset password"
        : redeem
          ? "Set your password"
          : "Sign in";
  if (product) return <Landing plans={plans} />;
  if (booking && !cfg && !e) return <Loading label="Loading booking form" />;
  return (
    <main className={"public" + (booking ? " booking" : "")}>
      <a className="brand" href="/">
        <img src="/mark.svg" alt="" />
        FieldPro
      </a>
      <div className="panel pad stack">
        <h1>{title}</h1>
        {(e || error) && (
          <div role="alert" className="error">
            {e || error}
          </div>
        )}
        {ref ? (
          <div className="notice" role="status">
            {ref} received · Dispatch will confirm your appointment.
          </div>
        ) : booking && cfg ? (
          <Form submit="Request appointment" onSave={submit}>
            <h2 className="form-heading">Contact details</h2>
            <Contact />
            <h2 className="form-heading">Service request</h2>
            <RequestFields day={cfg.day} services={cfg.services} />
          </Form>
        ) : !booking &&
          ["/login", "/signup", "/redeem", "/forgot"].includes(screen) ? (
          <>
            <Form submit={title} onSave={submit}>
              {signup && (
                <>
                  <Field label="Company" name="company" />
                  <Field
                    label="Booking slug"
                    name="slug"
                    pattern="[a-z0-9-]+"
                  />
                  <Field label="Your name" name="name" />
                </>
              )}
              {!redeem && <Field label="Email" type="email" name="email" />}
              {!forgot && (
                <Field
                  label="Password (10+ characters)"
                  type="password"
                  name="password"
                  minLength={10}
                />
              )}
            </Form>
            {token && (
              <div className="notice">
                {token === "none" ? (
                  "No local link available."
                ) : (
                  <a href={"/redeem#" + token}>Demo inbox · Reset password</a>
                )}
              </div>
            )}
            <div className="row wrap">
              <a href="/login">Login</a>
              <a href="/signup">Sign up</a>
              <a href="/forgot">Forgot password?</a>
              <a href="/demo">Demo</a>
            </div>
          </>
        ) : (
          <button onClick={() => location.reload()}>Retry</button>
        )}
      </div>
    </main>
  );
}
