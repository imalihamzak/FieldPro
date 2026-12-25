import { DateBox, SelectBox, FileBox } from "./controls.tsx";
import { useState } from "react";
import {
  CalendarDays,
  ChevronRight,
  ChevronLeft,
  Clock3,
  AlertTriangle,
  CheckCircle2,
  Truck,
  Inbox,
  Plus,
  MapPin,
  GripVertical,
  Map as MapIcon,
  SlidersHorizontal,
  CalendarRange,
  List,
  Check,
  Sparkles,
} from "lucide-react";
import {
  useApp,
  dateText,
  Dialog,
  Badge,
  Avatar,
  Jobs,
  Empty,
  Field,
  Form,
  type Data,
} from "./ui.tsx";
import type { Job, User } from "../shared/domain.ts";
import {
  addressOf,
  visit,
  local,
  time,
  slot,
  conflict,
  travel,
  plus,
  parseIntake,
} from "../shared/domain.ts";
const hours = Array.from({ length: 10 }, (_, i) => i + 8);
export function Dispatch() {
  const {
    c,
    today,
    day,
    minute,
    setDay,
    open,
    show,
    search,
    filter,
    setFilter,
  } = useApp();
  const [view, setView] = useState("Day"),
    [skill, setSkill] = useState(""),
    [pick, setPick] = useState("");
  const techs = c.users.filter(
    (t) =>
      t.role === "Technician" &&
      t.active &&
      (!skill || t.skills.includes(skill)),
  );
  const customer = (j: Job) => c.customers.find((k) => k.id === j.customer)!;
  const all = c.jobs.filter(
    (j) =>
      (!skill || j.service === skill) &&
      [j.service, customer(j).name, j.number, addressOf(c, j).address]
        .join(" ")
        .toLowerCase()
        .includes(search.toLowerCase()),
  );
  const queue = all.filter(
    (j) => j.status === "Unassigned" && j.requested <= day,
  );
  const visits = all.filter(
    (j) =>
      visit(j)?.day === day &&
      !["Cancelled", "Waiting for parts"].includes(j.status),
  );
  const risk = (j: Job) =>
    (j.status === "Scheduled" &&
      (day < today || (day === today && visit(j)!.start < minute))) ||
    (j.priority === "Urgent" && j.status === "Unassigned");
  const groups = [
    queue,
    visits.filter((j) => j.status === "Scheduled"),
    visits.filter((j) => j.status === "En route"),
    [...queue, ...visits].filter(risk),
    visits.filter((j) => j.status === "Completed"),
  ];
  const titles = [
    "Unassigned",
    "Scheduled",
    "En route",
    "At risk",
    "Completed",
  ];
  const filtered = groups[titles.indexOf(filter)] || [...queue, ...visits];
  const selected = all.find((j) => j.id === pick);
  const assign = (j: Job, tech?: User, start?: number) =>
    show("Assign visit", { id: j.id, tech: tech?.id, start });
  return (
    <div className="stack board">
      <div className="row wrap">
        <h1>Dispatch</h1>
        <div className="row dates">
          <button
            aria-label="Previous day"
            onClick={() => setDay(plus(day, view === "Week" ? -7 : -1))}
          >
            <ChevronLeft />
          </button>
          <button onClick={() => setDay(today)}>Today</button>
          <button
            aria-label="Next day"
            onClick={() => setDay(plus(day, view === "Week" ? 7 : 1))}
          >
            <ChevronRight />
          </button>
          <DateBox
            aria-label="Schedule date"
            display={dateText(day, true)}
            today={today}
            value={day}
            onChange={(e) => setDay(e.target.value)}
          />
        </div>
        <span className="grow" />
        <button onClick={() => show("Intake assistant")}>
          <Sparkles />
          Intake
        </button>
        <button className="primary" onClick={() => show("New job")}>
          <Plus />
          New job
        </button>
      </div>
      <div className="stats panel">
        {titles.map((t, i) => {
          const Icon = [
            Inbox,
            CalendarDays,
            Truck,
            AlertTriangle,
            CheckCircle2,
          ][i];
          return (
            <button
              key={t}
              className={filter === t ? "selected" : ""}
              onClick={() => setFilter(filter === t ? "" : t)}
            >
              <span className={"stat s" + i}>
                <Icon />
              </span>
              <div>
                <small>{t}</small>
                <strong>{groups[i].length}</strong>
              </div>
            </button>
          );
        })}
      </div>
      <div className="row">
        <h3>
          Request queue{" "}
          <span className="counter">
            {queue.filter((j) => filtered.includes(j)).length}
          </span>
        </h3>
        <span className="grow" />
        <small className="desktop">Drag to schedule or select a request</small>
      </div>
      <div className="queue">
        {queue
          .filter((j) => filtered.includes(j))
          .map((j) => (
            <button
              className={"request " + (j.priority === "Urgent" ? "hot" : "")}
              key={j.id}
              draggable
              onDragStart={(e) => e.dataTransfer.setData("text/plain", j.id)}
              onClick={() => open(j)}
            >
              <span className="row">
                <b>{j.service}</b>
                <span className="grow" />
                {j.priority === "Urgent" ? (
                  <Badge text="Urgent" />
                ) : (
                  <small>{j.number}</small>
                )}
                <GripVertical />
              </span>
              <span>
                {customer(j).name} · {addressOf(c, j).area}
              </span>
              <small>
                <Clock3 />
                {j.status === "Waiting for parts" ? "Parts pending" : j.window}
              </small>
            </button>
          ))}
        {!queue.some((j) => filtered.includes(j)) && (
          <Empty text="No open requests in this view" />
        )}
      </div>
      <div className="panel schedule">
        <div className="row wrap tools">
          <h3>Team schedule</h3>
          <div className="segments">
            {["Day", "Week", "List", "Map"].map((v, i) => {
              const Icon = [CalendarDays, CalendarRange, List, MapIcon][i];
              return (
                <button
                  className={v === view ? "selected" : ""}
                  key={v}
                  onClick={() => {
                    setView(v);
                    setFilter("");
                  }}
                >
                  <Icon />
                  {v}
                </button>
              );
            })}
          </div>
          <span className="grow" />
          <label className="inline">
            <SlidersHorizontal />
            <SelectBox
              aria-label="Service filter"
              value={skill}
              onChange={(e) => setSkill(e.target.value)}
            >
              <option value="">All services</option>
              {c.services.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </SelectBox>
          </label>
        </div>
        {view === "Day" ? (
          <div className="scroller">
            <div className="timeline">
              <div className="track">
                <b className="person">Technician · {techs.length}</b>
                <div className="hours">
                  {hours.map((h) => (
                    <span key={h}>
                      {h % 12 || 12} {h < 12 ? "AM" : "PM"}
                    </span>
                  ))}
                </div>
              </div>
              {techs.map((t) => {
                const list = visits.filter(
                    (j) => visit(j)?.tech === t.id && filtered.includes(j),
                  ),
                  active = list.find((j) =>
                    ["En route", "In progress", "Arrived"].includes(j.status),
                  ),
                  off = t.leave === day;
                return (
                  <div className="track" key={t.id}>
                    <div className="person">
                      <Avatar name={t.name} />
                      <div>
                        <b>{t.name}</b>
                        <small>
                          {off
                            ? "On leave"
                            : active?.status ||
                              list.length +
                                (list.length === 1 ? " visit" : " visits")}
                        </small>
                      </div>
                    </div>
                    <div
                      className="lane"
                      data-tech={t.id}
                      onDragOver={(e) => e.preventDefault()}
                      onDrop={(e) => {
                        e.preventDefault();
                        let j = all.find(
                          (x) => x.id === e.dataTransfer.getData("text/plain"),
                        );
                        if (j)
                          assign(
                            j,
                            t,
                            480 +
                              Math.floor(
                                ((e.clientX -
                                  e.currentTarget.getBoundingClientRect()
                                    .left) /
                                  e.currentTarget.clientWidth) *
                                  40,
                              ) *
                                15,
                          );
                      }}
                    >
                      {off ? (
                        <div className="leave">Time off</div>
                      ) : (
                        <>
                          <span
                            className="break"
                            title="Lunch"
                            style={{ left: (t.breakAt - 480) / 6 + "%" }}
                          ></span>
                          {list.map((j) => {
                            let v = visit(j)!;
                            return (
                              <button
                                draggable={j.status === "Scheduled"}
                                onDragStart={(e) =>
                                  e.dataTransfer.setData("text/plain", j.id)
                                }
                                className={
                                  "block " +
                                  j.status.toLowerCase().replace(" ", "-")
                                }
                                key={j.id}
                                style={{
                                  left: (v.start - 480) / 6 + "%",
                                  width: "calc(" + v.duration / 6 + "% - 3px)",
                                }}
                                title={
                                  j.service +
                                  " · " +
                                  customer(j).name +
                                  " · " +
                                  time(v.start) +
                                  " · " +
                                  j.status
                                }
                                onClick={() => open(j)}
                              >
                                <b>{j.service}</b>
                                <small>
                                  {time(v.start).replace(" ", "")} ·{" "}
                                  {customer(j).name.split(" ")[1]}
                                </small>
                                <i
                                  style={{
                                    width: (c.buffer / v.duration) * 100 + "%",
                                  }}
                                />
                              </button>
                            );
                          })}
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
              {day === today && minute >= 480 && minute < 1080 && (
                <div
                  className="now"
                  style={{
                    left:
                      "calc(192px + (100% - 192px) * " +
                      (minute - 480) / 600 +
                      ")",
                  }}
                >
                  <span>{time(minute).split(" ")[0]}</span>
                </div>
              )}
            </div>
          </div>
        ) : view === "List" ? (
          <Jobs jobs={filtered} />
        ) : view === "Week" ? (
          <div className="week">
            {Array.from({ length: 7 }, (_, i) => plus(day, i)).map((d) => (
              <div key={d}>
                <button
                  onClick={() => {
                    setDay(d);
                    setView("Day");
                  }}
                >
                  {dateText(d)}
                </button>
                <Jobs
                  jobs={all.filter(
                    (j) => visit(j)?.day === d && j.status !== "Cancelled",
                  )}
                />
              </div>
            ))}
          </div>
        ) : (
          <RouteMap
            jobs={filtered}
            onSelect={(j) => {
              setPick(j.id);
              open(j);
            }}
            selected={selected}
          />
        )}
        {view === "Day" && (
          <div className="row wrap legend">
            {[
              "Scheduled",
              "En route",
              "In progress",
              "Completed",
              "Break / time off",
              "Travel",
            ].map((s, i) => (
              <small key={s}>
                <i className={"key k" + i} />
                {s}
              </small>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
export function RouteMap({
  jobs,
  onSelect,
  selected,
}: {
  jobs: Job[];
  onSelect?: (j: Job) => void;
  selected?: Job;
}) {
  const { c, s } = useApp();
  const single = jobs.length === 1 ? jobs[0] : selected,
    v = single && visit(single),
    p = single && addressOf(c, single);
  const progress =
    v?.share && v.depart
      ? Math.min(0.95, (Date.parse(s.now) - Date.parse(v.depart)) / 1200000)
      : 0;
  return (
    <div>
      <div className="map">
        <div className="river" />
        <b className="place">AUSTIN</b>
        <span className="road">I-35</span>
        <span className="road west">MoPac</span>
        {p && (
          <>
            <span
              className="route"
              style={{
                width: Math.abs(p.x - 20) + "%",
                height: Math.abs(p.y - 74) + "%",
                left: Math.min(p.x, 20) + "%",
                top: Math.min(p.y, 74) + "%",
              }}
            />
            {v?.share && (
              <span
                className="vehicle"
                style={{
                  left: 20 + (p.x - 20) * progress + "%",
                  top: 74 + (p.y - 74) * progress + "%",
                }}
              >
                <Truck />
              </span>
            )}
          </>
        )}
        {jobs.map((j, i) => {
          const a = addressOf(c, j);
          return (
            <button
              key={j.id}
              className={"marker " + (j.id === single?.id ? "chosen" : "")}
              style={{ left: a.x + "%", top: a.y + "%" }}
              title={j.number + " " + j.service}
              onClick={() => onSelect?.(j)}
              disabled={!onSelect}
            >
              <MapPin />
              {onSelect ? i + 1 : a.area}
            </button>
          );
        })}
      </div>
      <small>
        Simulated Austin map ·{" "}
        {v?.share
          ? "Location shared · updated " + time(local(s.now, c.zone).minute)
          : "Illustrative locations"}
      </small>
      {onSelect && (
        <div className="row wrap tools">
          {jobs.map((j, i) => (
            <button key={j.id} onClick={() => onSelect(j)}>
              {i + 1} · {j.number}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
export function Assign() {
  const { c, arg, day, today, minute, act, show } = useApp(),
    j = c.jobs.find((x) => x.id === arg.id)!,
    p = addressOf(c, j);
  const [date, setDate] = useState(day < today ? today : day),
    [len, setLen] = useState(75),
    [tech, setTech] = useState(arg.tech || ""),
    [start, setStart] = useState<number>(arg.start ?? -1);
  const from = date === today ? minute : 0;
  const options = c.users
    .filter((t) => t.role === "Technician" && t.active)
    .map((u) => ({
      u,
      m: slot(c, u, j, date, len, from),
      distance: travel(u, p),
    }))
    .sort(
      (a, b) =>
        Number(a.m < 0) - Number(b.m < 0) ||
        a.m - b.m ||
        a.distance - b.distance,
    );
  const t = options.find((x) => x.u.id === tech),
    m = start < 0 ? (t?.m ?? -1) : start;
  const warning = !t
    ? "Select a technician to preview the visit."
    : m < 0
      ? "No eligible slot available"
      : m < from
        ? "Choose a future time"
        : conflict(c, t.u, j, date, m, len);
  return (
    <Dialog title="Assign visit">
      <b>
        {j.service} · {p.address}
      </b>
      <Form
        submit="Confirm assignment"
        onSave={async (b) => {
          if (
            await act("assign", {
              ...b,
              job: j.id,
              day: date,
              start: m,
              duration: len,
              tech,
            })
          )
            show("");
        }}
      >
        <div className="grid">
          <label>
            Visit date
            <DateBox
              aria-label="Visit date"
              today={today}
              min={today}
              value={date}
              onChange={(e) => {
                setDate(e.target.value);
                setStart(-1);
              }}
              required
            />
          </label>
          <label>
            Duration
            <SelectBox
              aria-label="Duration"
              value={len}
              onChange={(e) => setLen(+e.target.value)}
            >
              {[30, 45, 60, 75, 90, 120, 150, 180].map((l) => (
                <option value={l} key={l}>
                  {l} minutes
                </option>
              ))}
            </SelectBox>
          </label>
        </div>
        <label>
          Technician
          <SelectBox
            aria-label="Technician"
            required
            value={tech}
            onChange={(e) => {
              setTech(e.target.value);
              setStart(-1);
            }}
          >
            <option value="">Select technician</option>
            {options.map(({ u, m, distance }) => (
              <option key={u.id} value={u.id}>
                {u.name} ·{" "}
                {m >= 0
                  ? time(m) + " · ~" + distance + " min travel"
                  : conflict(c, u, j, date, 600, len) || "Unavailable"}
              </option>
            ))}
          </SelectBox>
        </label>
        <div className="grid">
          {!t && options[0]?.m >= 0 && (
            <button type="button" onClick={() => setTech(options[0].u.id)}>
              Use first opening · {options[0].u.name} at {time(options[0].m)}
            </button>
          )}
          <label>
            Start time
            <SelectBox
              aria-label="Start time"
              value={m}
              onChange={(e) => setStart(+e.target.value)}
              required
            >
              <option value="-1">Choose time</option>
              {Array.from({ length: 64 }, (_, i) => 360 + i * 15).map((x) => (
                <option key={x} value={x}>
                  {time(x)}
                </option>
              ))}
            </SelectBox>
          </label>
          <Field
            label="Priority"
            name="priority"
            value={j.priority}
            items={["Normal", "Urgent"]}
          />
        </div>
        <div className="notice">
          {warning ||
            "Available · " +
              t!.u.name +
              " · " +
              time(m) +
              " – " +
              time(m + len) +
              " · Confirmation will go to the demo outbox."}
          {warning && t && t.m >= 0 && (
            <button type="button" onClick={() => setStart(t.m)}>
              Use {time(t.m)}
            </button>
          )}
        </div>
      </Form>
    </Dialog>
  );
}
export function Booking() {
  const { c, u, modal, act, show, today, msg } = useApp(),
    intake = modal === "Intake assistant",
    client = u.role === "Customer";
  const [source, setSource] = useState(
      "The upstairs AC at my property is blowing warm air. Could someone come tomorrow after 2?",
    ),
    [draft, setDraft] = useState<Data>({}),
    [selected, setSelected] = useState(
      u.customer || c.customers.find((k) => !k.archived)?.id || "new",
    );
  const k = c.customers.find((x) => x.id === selected);
  return (
    <Dialog title={modal}>
      {intake && (
        <>
          <label>
            Customer message · Demo parser
            <textarea
              value={source}
              onChange={(e) => setSource(e.target.value)}
            />
          </label>
          <button onClick={() => setDraft(parseIntake(source, c.services))}>
            Draft for review
          </button>
          {draft.missing && (
            <div className="notice">{draft.missing.join(" · ")}</div>
          )}
        </>
      )}
      {(!intake || draft.issue) && (
        <Form
          key={JSON.stringify(draft)}
          submit={client ? "Request appointment" : "Create request"}
          onSave={async (b) => {
            const x = await act("book", {
              ...b,
              customer: selected,
              newCustomer: !k,
            });
            if (x) {
              show("");
              msg(
                x.reference +
                  " requested · Dispatch still needs to confirm a time.",
              );
            }
          }}
        >
          {!client && (
            <label>
              Customer
              <SelectBox
                aria-label="Customer"
                value={selected}
                onChange={(e) => setSelected(e.target.value)}
              >
                {c.customers
                  .filter((k) => !k.archived)
                  .map((k) => (
                    <option key={k.id} value={k.id}>
                      {k.name}
                    </option>
                  ))}
                <option value="new">+ New customer</option>
              </SelectBox>
            </label>
          )}
          {k ? (
            <Field
              label="Property"
              key={k.id}
              name="property"
              items={[
                ["", "Select property"],
                ...k.properties.map(
                  (p) => [p.id, p.address] as [string, string],
                ),
              ]}
              value={
                intake && k.properties.length > 1 ? "" : k.properties[0].id
              }
            />
          ) : (
            <Contact />
          )}
          <RequestFields
            services={c.services}
            today={today}
            day={draft.window?.includes("tomorrow") ? plus(today, 1) : today}
            draft={draft}
          />
        </Form>
      )}
    </Dialog>
  );
}
export function Contact() {
  return (
    <>
      <Field label="Name" name="name" />
      <div className="grid">
        <Field label="Email" name="email" type="email" />
        <Field label="Phone" name="phone" type="tel" />
      </div>
      <div className="grid address-line">
        <Field label="Street address" name="address" />
        <Field
          label="ZIP code"
          name="zip"
          inputMode="numeric"
          maxLength={5}
          pattern="[0-9]{5}"
        />
      </div>
    </>
  );
}
function RequestPhoto() {
  const [image, setImage] = useState("");
  return (
    <>
      <FileBox
        label="Photo (optional)"
        onPick={(_, data) => setImage(data || "")}
      />
      <input type="hidden" value={image} name="image" />
    </>
  );
}
export function RequestFields({
  services,
  day,
  draft = {},
  today = day,
}: {
  services: string[];
  day: string;
  draft?: Data;
  today?: string;
}) {
  return (
    <>
      <Field
        label="Service"
        name="service"
        items={services}
        value={draft.service}
      />
      <Field label="Problem" name="issue" type="area" value={draft.issue} />
      <div className="grid">
        <Field
          label="Preferred day"
          type="date"
          name="day"
          value={day}
          today={today}
          min={today}
          max={plus(today, 90)}
        />
        <Field
          label="Requested window"
          name="window"
          value={draft.window || "Morning"}
        />
        <Field
          label="Priority"
          name="priority"
          items={["Normal", "Urgent"]}
          value={draft.priority}
        />
        <Field label="Contact by" name="preference" items={["Email", "SMS"]} />
      </div>
      <RequestPhoto />
      <label className="inline">
        <input type="checkbox" name="sample" />
        Attach sample AC illustration
      </label>
      <small>Dispatch must confirm your requested window.</small>
    </>
  );
}
