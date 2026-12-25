import { DateBox, SelectBox, Loading, Spinner } from "./controls.tsx";
import { createRoot } from "react-dom/client";
import { useState, useEffect, useRef } from "react";
import {
  Menu,
  X,
  Building2,
  ChevronDown,
  LayoutDashboard,
  CalendarRange,
  ClipboardList,
  Users,
  Receipt,
  FileText,
  Wallet,
  Settings,
  MessageCircle,
  LifeBuoy,
  ChartColumn,
  Star,
  LogOut,
  Search,
  Bell,
  FlaskConical,
  Play,
  RotateCcw,
  Clock3,
  MapPin,
  ArrowRight,
  Check,
  PanelLeft,
  BriefcaseBusiness,
  House,
  Truck,
  Plus,
  ShieldCheck,
  ExternalLink,
} from "lucide-react";
import type { State, Job, Role } from "../shared/domain.ts";
import {
  balance,
  visit,
  local,
  time,
  labels,
  addressOf,
  travel,
  plus,
} from "../shared/domain.ts";
import {
  ctx,
  api,
  useApp,
  homes,
  Jobs,
  Dialog,
  Avatar,
  Form,
  Field,
  Empty,
  Badge,
  dateText,
  stampText,
  type Data,
} from "./ui.tsx";
import { Dispatch, Assign, Booking, RouteMap } from "./Dispatch.tsx";
import { Finance, Ledger } from "./Finance.tsx";
import { Other, Management, Public } from "./Other.tsx";
import { Messages } from "./Messages.tsx";
const nav: Record<Role, string[]> = {
  Owner: [
    "Overview",
    "Dispatch",
    "Jobs",
    "Customers",
    "Estimates",
    "Invoices",
    "Payments",
    "Messages",
    "Support",
    "Reports",
    "Reviews",
    "Settings",
  ],
  Dispatcher: [
    "Dispatch",
    "Jobs",
    "Customers",
    "Estimates",
    "Invoices",
    "Messages",
    "Support",
  ],
  Technician: ["My day", "Jobs"],
  Billing: ["Invoices", "Estimates", "Payments", "Reports", "Messages"],
  Customer: [
    "My home",
    "Properties",
    "Estimates",
    "Invoices",
    "Support",
    "Messages",
  ],
  Platform: ["Platform"],
};
const icons: Record<string, typeof Menu> = {
  Overview: LayoutDashboard,
  Dispatch: CalendarRange,
  Jobs: ClipboardList,
  Customers: Users,
  Estimates: FileText,
  Invoices: Receipt,
  Payments: Wallet,
  Messages: MessageCircle,
  Support: LifeBuoy,
  Reports: ChartColumn,
  Reviews: Star,
  Settings,
  Platform: ShieldCheck,
  "My home": House,
  "My day": Truck,
  Properties: Building2,
};
const path = (page: string) => "/app/" + page.toLowerCase().replace(" ", "-");
const current = () => new URL(location.href);
const isPublicPage = (screen: string) =>
  screen === "/" ||
  /^\/(product|login|signup|forgot|redeem|book)(\/|$)/.test(screen);
function App() {
  const [s, set] = useState<State>(),
    [screen, route] = useState(location.pathname),
    [modal, setModal] = useState(""),
    [arg, params] = useState<Data>({}),
    [error, fail] = useState(""),
    [toast, msg] = useState(""),
    [busy, lock] = useState(false),
    [offline, stale] = useState(false),
    [search, setSearch] = useState(""),
    [filter, setFilter] = useState(""),
    [date, setDay] = useState(""),
    [menu, toggle] = useState(false),
    [compact, collapse] = useState(false);
  const menuButton = useRef<HTMLButtonElement>(null);
  const sidebar = useRef<HTMLElement>(null);
  const generation = useRef(0),
    loading = useRef(false),
    ref = useRef<State>(undefined);
  const c = s?.company,
    u = s?.user;
  const page = u
    ? nav[u.role].find((p) => path(p) === screen) || homes[u.role]
    : "";
  function show(v: string, d: Data = {}) {
    fail("");
    setModal(v);
    params(d);
    toggle(false);
  }
  function go(p: string, j?: string, replace = false) {
    msg("");
    const url = path(p);
    const params = new URLSearchParams();
    if (j) params.set("job", j);
    const thread = current().searchParams.get("thread");
    if (p === "Messages" && thread) params.set("thread", thread);
    history[replace ? "replaceState" : "pushState"](
      {},
      "",
      url + (params.size ? "?" + params : ""),
    );
    route(url);
    setSearch("");
    setFilter("");
    show(j ? "Job details" : "", { id: j });
    window.scrollTo(0, 0);
  }
  function open(j: Job) {
    go(page, j.id);
  }
  async function refresh(first = false) {
    const id = ++generation.current;
    try {
      const next: State = await api("state");
      if (id !== generation.current) return;
      stale(false);
      set(next);
      ref.current = next;
      if (first) {
        let p = nav[next.user.role].find((x) => path(x) === location.pathname),
          job = current().searchParams.get("job") || "";
        go(
          p || homes[next.user.role],
          next.company.jobs.some((x) => x.id === job) ? job : undefined,
          true,
        );
      }
    } catch (e: any) {
      if (e.status === 401 || e.status === 403) {
        set(undefined);
        route("/login");
        fail(e.message);
      } else {
        stale(true);
        if (first) throw e;
      }
    }
  }
  async function run(f: () => Promise<unknown>) {
    if (loading.current) return;
    loading.current = true;
    lock(true);
    fail("");
    try {
      await f();
    } catch (e: any) {
      fail(e.message);
      if (e.status === 409) await refresh();
    } finally {
      lock(false);
      loading.current = false;
    }
  }
  async function act(action: string, b: Data = {}) {
    let result: Data | null = null;
    await run(async () => {
      const command = { key: crypto.randomUUID(), rev: c!.rev, action, ...b };
      const chat = ["sendMessage", "react", "read"].includes(action);
      try {
        result = await api("action", command);
      } catch (e: any) {
        // A read receipt or a worker reminder can race a chat action. Retry only
        // against the same account and thread, using the original command key.
        if (!chat || e.status !== 409) throw e;
        if (action === "read") {
          if (!b.job) throw e;
          // The open conversation will acknowledge the new snapshot only if
          // the user is still viewing its latest messages.
          await refresh();
          return;
        }
        const latest: State = await api("state");
        if (latest.user.id !== u?.id || latest.company._id !== c?._id) throw e;
        result = await api("action", { ...command, rev: latest.company.rev });
      }
      await refresh();
      if (!chat) {
        document
          .querySelectorAll<HTMLDialogElement>("dialog[open]")
          .forEach((d) => delete d.dataset.dirty);
        msg("Saved");
      }
    });
    return result as Data | null;
  }
  async function switchTo(slug: string, id: string, j?: string) {
    await run(async () => {
      generation.current++;
      await api("auth", { kind: "demo", slug, id });
      await refresh();
      const n = ref.current!;
      go(
        homes[n.user.role],
        n.company.jobs.some((x) => x.id === j) ? j : undefined,
      );
      setDay("");
    });
  }
  useEffect(() => {
    if (isPublicPage(screen)) return;
    run(async () => {
      if (screen === "/join") {
        await api("auth", { kind: "join", token: location.hash.slice(1) });
        history.replaceState({}, "", "/app");
      }
      try {
        await api("state");
      } catch (e: any) {
        if (e.status !== 401) throw e;
        if ((await api("health")).mode === "standard") {
          route("/product");
          return;
        }
        await api("auth", { kind: "demo" });
      }
      await refresh(true);
      if (screen === "/demo/roles") show("View as");
    });
    const f = () => {
      route(location.pathname);
      let j = current().searchParams.get("job");
      show(j ? "Job details" : "", { id: j });
    };
    window.addEventListener("popstate", f);
    return () => window.removeEventListener("popstate", f);
  }, []);
  useEffect(() => {
    if (!s) return;
    const i = setInterval(
      () => {
        if (!loading.current) refresh();
      },
      page === "Messages" ? 2000 : 5000,
    );
    return () => clearInterval(i);
  }, [!!s, page]);
  useEffect(() => {
    if (toast) {
      let t = setTimeout(() => msg(""), 4500);
      return () => clearTimeout(t);
    }
  }, [toast]);
  useEffect(() => {
    if (!menu) return;
    const desktop = window.matchMedia("(min-width: 961px)");
    const onResize = () => {
      if (desktop.matches) toggle(false);
    };
    desktop.addEventListener("change", onResize);
    sidebar.current
      ?.querySelector<HTMLButtonElement>(".close-menu")
      ?.focus({ preventScroll: true });
    function keys(e: KeyboardEvent) {
      if (e.key === "Escape") {
        e.preventDefault();
        toggle(false);
      }
      if (e.key === "Tab") {
        const items = sidebar.current?.querySelectorAll<HTMLElement>(
          "a[href], button:not(:disabled)",
        );
        if (!items?.length) return;
        const first = items[0],
          last = items[items.length - 1];
        if (document.activeElement === (e.shiftKey ? first : last)) {
          e.preventDefault();
          (e.shiftKey ? last : first).focus();
        }
      }
    }
    window.addEventListener("keydown", keys);
    return () => {
      window.removeEventListener("keydown", keys);
      desktop.removeEventListener("change", onResize);
      if (!desktop.matches && !document.querySelector("dialog[open]"))
        menuButton.current?.focus({ preventScroll: true });
    };
  }, [menu]);
  if (!s && !isPublicPage(screen))
    return error ? (
      <div className="public panel pad stack" role="alert">
        {error}
        <button className="primary" onClick={() => location.reload()}>
          Retry
        </button>
      </div>
    ) : (
      <Loading />
    );
  if (!s || !c || !u) return <Public screen={screen} error={error} />;
  const { day: today, minute } = local(s.now, c.zone),
    day = date || today,
    demo = s.mode !== "standard",
    unread = c.messages.filter((m) => !m.read.includes(u.id)).length;
  const job = c.jobs.find((j) => j.id === arg.id);
  function close(v: string, d: Data = {}) {
    if (!v && current().searchParams.has("job")) {
      const url = current();
      url.searchParams.delete("job");
      history.replaceState({}, "", url);
    }
    show(v, d);
  }
  const list = c.jobs.filter(
    (j) =>
      [
        j.number,
        j.issue,
        j.service,
        c.customers.find((k) => k.id === j.customer)?.name,
      ]
        .join(" ")
        .toLowerCase()
        .includes(search.toLowerCase()) &&
      (!filter || j.status === filter),
  );
  return (
    <ctx.Provider
      value={{
        s,
        c,
        u,
        today,
        minute,
        day,
        setDay,
        page,
        go,
        open,
        modal,
        show: close,
        arg,
        act,
        msg,
        error,
        run,
        switchTo,
        refresh,
        search,
        setSearch,
        filter,
        setFilter,
        busy,
      }}
    >
      <div
        className={
          "app " + (compact ? "compact " : "") + (menu ? "menu " : "") + u.role
        }
      >
        <div
          className="shade"
          aria-hidden="true"
          onClick={() => toggle(false)}
        />
        <aside
          id="workspace-sidebar"
          ref={sidebar}
          role={menu ? "dialog" : undefined}
          aria-modal={menu || undefined}
          aria-label="Workspace navigation"
        >
          <button
            type="button"
            className="mobile close-menu"
            aria-label="Close navigation"
            onClick={() => toggle(false)}
          >
            <X />
          </button>
          <a className="brand" href="/">
            <img alt="" src="/mark.svg" />
            FieldPro
          </a>
          <button
            className="company"
            disabled={!demo}
            onClick={() => show("View as")}
          >
            {c.logo ? <img src={c.logo} alt="" width={24} /> : <Building2 />}
            <span>{u.role === "Platform" ? "Platform admin" : c.name}</span>
            {demo && <ChevronDown />}
          </button>
          <nav>
            {nav[u.role].map((p, i) => {
              const Icon = icons[p];
              return (
                <div key={p}>
                  {(i === 0 || p === "Estimates" || p === "Messages") && (
                    <small>
                      {i === 0
                        ? "Workspace"
                        : p === "Estimates"
                          ? "Billing"
                          : "Manage"}
                    </small>
                  )}
                  <button
                    title={p}
                    aria-current={page === p ? "page" : undefined}
                    className={page === p ? "active" : ""}
                    onClick={() => go(p)}
                  >
                    <Icon />
                    <span>{p}</span>
                    {p === "Messages" && !!unread && <b>{unread}</b>}
                  </button>
                </div>
              );
            })}
          </nav>
          <button className="account" onClick={() => show("Account")}>
            <Avatar name={u.name} />
            <div>
              <b>{u.name}</b>
              <small>{u.role}</small>
            </div>
            <ChevronDown />
          </button>
        </aside>
        <main inert={menu}>
          <header className="top">
            <button
              className="mobile"
              aria-label="Open navigation"
              ref={menuButton}
              aria-controls="workspace-sidebar"
              aria-expanded={menu}
              onClick={() => toggle(true)}
            >
              <Menu />
            </button>
            <button
              className="desktop"
              aria-label="Toggle sidebar"
              onClick={() => collapse(!compact)}
            >
              <PanelLeft />
            </button>
            <label className="search">
              <Search />
              <input
                aria-label="Search jobs and customers"
                placeholder="Search jobs, customers…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") show("Search results");
                }}
              />
            </label>
            <span className="grow" />
            {busy && !modal && <Spinner small label="Working" />}
            {demo && (
              <>
                <button className="demo" onClick={() => show("View as")}>
                  <FlaskConical />
                  <span>Demo · </span>
                  {u.role}
                  <ChevronDown />
                </button>
                {c.slug === "cedar" && s.identities.length > 0 && (
                  <button className="tour" onClick={() => show("Try a repair")}>
                    <Play />
                    Try a repair
                  </button>
                )}
                <button
                  aria-label="Advance demo clock"
                  title="Demo clock"
                  onClick={() => show("Demo clock")}
                >
                  <Clock3 />
                </button>
                <button
                  aria-label="Reset demo"
                  title="Reset demo"
                  onClick={() => show("Reset demo")}
                >
                  <RotateCcw />
                </button>
              </>
            )}
            {nav[u.role].includes("Messages") && (
              <button
                className="bell"
                aria-label="Notifications"
                onClick={() => go("Messages")}
              >
                <Bell />
                {!!unread && <i />}
              </button>
            )}
          </header>
          <div
            className={
              page === "Messages" ? "content inbox-content" : "content"
            }
          >
            {offline && (
              <div className="error">
                Offline · Showing saved data. Reconnecting…
              </div>
            )}
            {error && !modal && (
              <div className="error" role="alert">
                {error}
              </div>
            )}
            {page === "Messages" ? (
              <Messages key={c._id + "/" + u.id} />
            ) : page === "Dispatch" ? (
              <Dispatch />
            ) : page === "Jobs" ? (
              <div className="stack">
                <div className="row wrap">
                  <h1>Jobs</h1>
                  <SelectBox
                    aria-label="Status"
                    value={filter}
                    onChange={(e) => setFilter(e.target.value)}
                  >
                    <option value="">All statuses</option>
                    {[
                      "Unassigned",
                      ...labels,
                      "Waiting for parts",
                      "Cancelled",
                    ].map((v) => (
                      <option key={v}>{v}</option>
                    ))}
                  </SelectBox>
                </div>
                <Jobs jobs={list} />
              </div>
            ) : page === "My day" || page === "My home" ? (
              <Day />
            ) : ["Estimates", "Invoices", "Payments"].includes(page) ? (
              <Ledger />
            ) : (
              <Other />
            )}
          </div>
          {u.role === "Technician" && (
            <div className="bottom">
              <button onClick={() => go("My day")}>
                <Truck />
                My day
              </button>
              <button onClick={() => go("Jobs")}>
                <ClipboardList />
                Jobs
              </button>
              <button onClick={() => show("Account")}>
                <Users />
                Account
              </button>
            </div>
          )}
        </main>
        {modal === "Job details" && job ? (
          <Details j={job} />
        ) : modal === "Assign visit" ? (
          <Assign />
        ) : ["New job", "Intake assistant", "Request service"].includes(
            modal,
          ) ? (
          <Booking />
        ) : modal === "View as" ||
          modal === "Account" ||
          modal === "Demo clock" ||
          modal === "Try a repair" ||
          modal === "Reset demo" ||
          modal === "Search results" ? (
          <Controls list={list} />
        ) : modal ? (
          <Management />
        ) : null}
        {toast && (
          <div className="toast" role="status">
            {toast}
          </div>
        )}
      </div>
    </ctx.Provider>
  );
}
function Controls({ list }: { list: Job[] }) {
  const { modal, s, c, u, show, switchTo, act, refresh, go, run } = useApp();
  const [link, setLink] = useState(""),
    j = c.jobs.find((x) => x.id === "repair"),
    q = j?.quotes.at(-1);
  const step = !j
    ? -1
    : j.invoice
      ? balance(j.invoice) === 0
        ? 6
        : 5
      : j.status === "Completed"
        ? 4
        : q?.status === "Approved"
          ? 3
          : q?.status === "Sent"
            ? 2
            : q?.status === "Draft"
              ? 1
              : j.status === "Unassigned"
                ? 0
                : 0.5;
  const steps: [number, string, string][] = [
    [0, "dispatch", "Dispatch · Assign Alex Rivera"],
    [0.5, "tech0", "Alex · Start visit and draft $250 estimate"],
    [1, "dispatch", "Jordan · Review and send"],
    [2, "client0", "Maya · Approve estimate"],
    [3, "tech0", "Alex · Record repair and complete"],
    [4, "dispatch", "Jordan · Issue invoice"],
    [5, "client0", "Maya · Pay invoice and view receipt"],
    [6, "owner", "Owner · Check collections"],
  ];
  return (
    <Dialog title={modal}>
      {modal === "View as" ? (
        <>
          <small>
            Each role uses its own account. Open a guest link in a separate
            browser profile.
          </small>
          {link && (
            <label>
              One-use guest link · 5 min
              <input readOnly value={link} onFocus={(e) => e.target.select()} />
            </label>
          )}
          {s.identities.map((x) => (
            <div className="row" key={x.email}>
              <button
                className="identity"
                onClick={() =>
                  switchTo(
                    x.slug,
                    x.id,
                    current().searchParams.get("job") || undefined,
                  )
                }
              >
                <Avatar name={x.name} />
                <div>
                  <b>
                    {x.name} · {x.role}
                  </b>
                  <small>{x.company}</small>
                </div>
              </button>
              <button
                aria-label={"Share " + x.name}
                onClick={() =>
                  run(async () =>
                    setLink(
                      location.origin +
                        "/join#" +
                        (
                          await api("auth", {
                            kind: "inviteWindow",
                            id: x.id,
                            slug: x.slug,
                          })
                        ).token,
                    ),
                  )
                }
              >
                <ExternalLink />
              </button>
            </div>
          ))}
        </>
      ) : modal === "Account" ? (
        <>
          <b>
            {u.name} · {u.email}
          </b>
          <span>
            {c.name} · {u.role}
          </span>
          <button
            onClick={() =>
              run(async () => {
                await api("auth", { kind: "logout" });
                location.href = "/login";
              })
            }
          >
            <LogOut />
            Sign out
          </button>
        </>
      ) : modal === "Search results" ? (
        <Jobs jobs={list} />
      ) : modal === "Demo clock" ? (
        <>
          <b>
            {stampText(s.now, c)} · {c.zone}
          </b>
          {[15, 60, 1440, 10080].map((m) => (
            <button
              key={m}
              onClick={async () => {
                if (await act("clock", { minutes: m })) show("");
              }}
            >
              Advance {m < 1440 ? m + " minutes" : m / 1440 + " days"}
            </button>
          ))}
        </>
      ) : modal === "Reset demo" ? (
        <>
          <p>
            Replace all work in this visitor sandbox, including both companies,
            with fresh demo data?
          </p>
          <button
            className="primary"
            onClick={() =>
              run(async () => {
                await api("auth", { kind: "reset", confirm: true });
                location.href = "/app";
              })
            }
          >
            Reset my sandbox
          </button>
        </>
      ) : (
        <>
          <p>Maya Chen · Urgent AC repair · $250</p>
          {step === -1 && (
            <button
              className="primary"
              onClick={() => switchTo("cedar", "dispatch", "repair")}
            >
              Open with Jordan
            </button>
          )}
          {steps.map(([i, id, label]) => (
            <button
              key={i}
              className={step === i ? "primary" : ""}
              onClick={() =>
                switchTo("cedar", id, i === 6 ? undefined : "repair")
              }
            >
              {i < step && <Check />}
              {label}
            </button>
          ))}
        </>
      )}
    </Dialog>
  );
}
function Day() {
  const { c, u, open, today, day, setDay, show, search } = useApp(),
    tech = u.role === "Technician";
  const list = c.jobs
    .filter(
      (j) =>
        (!tech || visit(j)?.day === day) &&
        (j.number + j.service).toLowerCase().includes(search.toLowerCase()),
    )
    .sort((a, b) => (tech ? visit(a)!.start - visit(b)!.start : 0));
  return (
    <div className="stack narrow">
      <div className="row wrap">
        <h1>{tech ? "My day" : c.name}</h1>
        <span className="grow" />
        {tech ? (
          <DateBox
            aria-label="Visit day"
            today={today}
            value={day}
            onChange={(e) => setDay(e.target.value)}
          />
        ) : (
          <button className="primary" onClick={() => show("Request service")}>
            <Plus />
            Request service
          </button>
        )}
      </div>
      <h3>{tech ? dateText(day, true) : "Your service visits"}</h3>
      {list.map((j) => (
        <div className="panel pad stack" key={j.id}>
          <div className="row">
            <b>
              {visit(j)
                ? dateText(visit(j)!.day) + " · " + time(visit(j)!.start)
                : j.number}
            </b>
            <span className="grow" />
            <Badge text={j.status} />
          </div>
          <h2>{j.service}</h2>
          <div className="row">
            <MapPin />
            {addressOf(c, j).address}
          </div>
          {!visit(j) && (
            <small>Request received · Awaiting dispatch confirmation</small>
          )}
          <button onClick={() => open(j)}>
            Open {j.number}
            <ArrowRight />
          </button>
        </div>
      ))}
      {!list.length && <Empty text="No visits here yet" />}
    </div>
  );
}
function Details({ j }: { j: Job }) {
  const { c, u, act, show, open, s } = useApp(),
    k = c.customers.find((x) => x.id === j.customer)!,
    p = addressOf(c, j),
    v = visit(j),
    t = c.users.find((x) => x.id === v?.tech),
    tech = u.role === "Technician",
    client = u.role === "Customer",
    office = ["Dispatcher", "Owner"].includes(u.role),
    next = labels[labels.indexOf(j.status) + 1];
  const [sharing, share] = useState(true),
    [cancel, setCancel] = useState(false);
  return (
    <Dialog title={j.number + " · " + j.service} drawer>
      {s.mode !== "standard" && (
        <div className="row wrap">
          <button onClick={() => show("View as")}>View as…</button>
          {j.id === "repair" && c.slug === "cedar" && (
            <button onClick={() => show("Try a repair")}>Repair guide</button>
          )}
        </div>
      )}
      <div className="row">
        <Badge text={j.status} />
        <Badge text={j.priority} />
        <span className="grow" />
        <small>{j.window} requested</small>
      </div>
      <div className="stack summary">
        <h2>{k.name}</h2>
        <span>
          {p.address} · {p.area}, TX {p.zip}
        </span>
        <small>
          {k.phone} · {p.access}
        </small>
        <p>{j.issue}</p>
        {!tech && (
          <a
            className="thread-link"
            href={"/app/messages?thread=" + encodeURIComponent(j.id)}
          >
            <MessageCircle />
            {client ? "Message the team" : "Open conversation"}
          </a>
        )}
      </div>
      {client && v && (
        <div className="steps">
          {labels.map((l, i) => (
            <small
              className={labels.indexOf(v.status) >= i ? "reached" : ""}
              key={l}
            >
              {l}
            </small>
          ))}
        </div>
      )}
      {v && (
        <div className="notice">
          <b>
            {dateText(v.day)} · {time(v.start)} – {time(v.start + v.duration)}
          </b>
          <div>
            {t?.name} · {v.status}
          </div>
        </div>
      )}
      {office &&
        ["Unassigned", "Scheduled", "Waiting for parts"].includes(j.status) && (
          <button
            className="primary"
            onClick={() => show("Assign visit", { id: j.id, tech: v?.tech })}
          >
            {v?.status === "Scheduled"
              ? "Reschedule"
              : v
                ? "Schedule return visit"
                : "Assign technician"}
            <ArrowRight />
          </button>
        )}
      {client && !v && <p>Dispatch still needs to confirm the appointment.</p>}
      {v &&
        t &&
        (tech || v.share || office) &&
        !["Completed", "Cancelled"].includes(j.status) && (
          <>
            <RouteMap jobs={[j]} />
            <small>
              Demo route · Cedar hub to {p.area} via I-35 · ~{travel(t, p)} min
            </small>
          </>
        )}
      {tech && j.status === "Scheduled" && (
        <label className="inline">
          <input
            type="checkbox"
            checked={sharing}
            onChange={(e) => share(e.target.checked)}
          />
          Share simulated route with customer
        </label>
      )}
      {tech &&
        v &&
        next &&
        labels.includes(j.status) &&
        j.status !== "In progress" && (
          <button
            className="primary sticky"
            onClick={() => act("progress", { job: j.id, next, share: sharing })}
          >
            {next === "En route"
              ? "Go en route"
              : next === "Arrived"
                ? "Mark arrived"
                : "Start work"}
          </button>
        )}
      <Finance key={j.id} j={j} />
      {office && (
        <details>
          <summary>Recurring maintenance</summary>
          <Form
            submit="Create future requests"
            onSave={(b) =>
              act("recurring", { ...b, job: j.id, customer: j.customer })
            }
          >
            <Field label="First date" name="day" type="date" />
            <Field label="Every (days)" name="every" value="30" />
            <Field label="Number of requests" name="count" value="3" />
          </Form>
          {j.recurrence}
        </details>
      )}
      {!client && (
        <details>
          <summary>Property history & equipment</summary>
          {p.assets.map((a) => (
            <p key={a.serial}>
              {a.name} · {a.model} · {a.serial} · warranty to {a.warranty}
            </p>
          ))}
          {c.jobs
            .filter((x) => x.property === j.property && x.id !== j.id)
            .map((x) => (
              <button key={x.id} onClick={() => open(x)}>
                {x.number} · {x.service} · {x.status}
              </button>
            ))}
        </details>
      )}
      <details open>
        <summary>Notes & updates</summary>
        {j.notes.map((n, i) => (
          <p key={i}>
            {n.actor} {n.internal ? "(internal)" : ""} · {n.text}
          </p>
        ))}
        <Form
          key={j.notes.length}
          submit="Add note"
          onSave={(b) => act("note", { ...b, job: j.id })}
        >
          <Field label="Message" name="text" />
          {!client && (
            <label className="inline">
              <input type="checkbox" name="internal" defaultChecked />
              Internal only
            </label>
          )}
        </Form>
      </details>
      <h3>Activity</h3>
      {c.events
        .filter((e) => e.job === j.id)
        .map((e) => (
          <div key={e.id}>
            <b>{e.text}</b>
            <small>
              {e.actor} · {stampText(e.at, c)}
            </small>
          </div>
        ))}
      {office &&
        !["Cancelled", "Completed"].includes(j.status) &&
        (cancel ? (
          <Form
            submit="Confirm cancellation"
            onSave={(b) => act("cancel", { ...b, job: j.id })}
          >
            <Field name="reason" label="Cancellation reason" />
          </Form>
        ) : (
          <button onClick={() => setCancel(true)}>Cancel job</button>
        ))}
    </Dialog>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
