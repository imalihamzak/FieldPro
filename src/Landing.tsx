import { useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  ArrowDown,
  CalendarCheck,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  CircleCheck,
  Check,
  ClipboardCheck,
  Clock3,
  FileText,
  House,
  MapPin,
  Menu,
  Navigation,
  Plus,
  ReceiptText,
  Route,
  Snowflake,
  Truck,
  Users,
  Wrench,
  X,
} from "lucide-react";
import { limits } from "../shared/domain.ts";
import { Avatar, api } from "./ui.tsx";

const visits = [
  {
    id: "FP-2192",
    service: "HVAC maintenance",
    contact: "Ethan Brooks",
    address: "2332 Avenue G",
    time: "8:30 – 9:45 AM",
    status: "Completed",
    x: 139,
    y: 130,
    icon: Check,
  },
  {
    id: "FP-2193",
    service: "AC repair",
    contact: "Maya Chen",
    address: "2301 Aldrich St",
    time: "10:15 – 11:30 AM",
    status: "En route",
    x: 487,
    y: 115,
    icon: House,
  },
  {
    id: "FP-2191",
    service: "Duct inspection",
    contact: "Liam Foster",
    address: "2394 North Loop Blvd",
    time: "1:00 – 2:15 PM",
    status: "Scheduled",
    x: 548,
    y: 372,
    icon: Wrench,
  },
];

function Brand() {
  return (
    <a href="/" className="brand">
      <img width="34" height="34" src="/mark.svg" alt="" />
      FieldPro
    </a>
  );
}

// The illustration and its buttons share a 620 x 520 coordinate system.
// Locations are illustrative and don't require a mapping provider.
function RoutePreview() {
  const [selection, select] = useState(1);
  const visit = visits[selection];
  const road = "M139 130 L174 206 251 170 284 241 372 200 360 174 487 115";
  const next = "M487 115 L505 155 479 167 540 300 519 310 548 372";
  return (
    <div
      className="route-preview"
      role="group"
      aria-label="Explore a sample technician route"
    >
      <div className="map-layer">
        <svg
          className="street-map"
          aria-hidden="true"
          viewBox="0 0 620 520"
          preserveAspectRatio="none"
        >
          <defs>
            <pattern
              id="blocks"
              width="124"
              height="88"
              patternUnits="userSpaceOnUse"
              patternTransform="rotate(-25 251 170)"
            >
              <rect width="124" height="88" fill="#e4eeed" />
              <path
                d="M0 0H124V88H0Z M0 29H124 M0 59H124 M42 0V59 M83 29V88"
                fill="none"
                stroke="white"
                strokeWidth="4"
              />
            </pattern>
            <pattern
              id="parkside"
              width="97"
              height="68"
              patternUnits="userSpaceOnUse"
              patternTransform="rotate(17)"
            >
              <rect width="97" height="68" fill="#e8f0ef" />
              <path
                d="M0 0H97V68H0Z M32 0V68 M64 0V68 M0 34H64"
                fill="none"
                stroke="white"
                strokeWidth="3.6"
              />
            </pattern>
            <path
              id="highways"
              d="M-400 475 L66 302 Q107 286 138 279 L205 266 482 138 Q567 97 597 46 L758 -211 M92 -192 L284 241 L302 280 C338 353 456 365 477 420 L638 790 M388 -183 L425 -18 479 98 597 354 Q613 391 642 406 L941 555 M-250 -78 L-8 74 Q25 90 52 99 L134 124 226 322 750 93 M-150 640 L372 387 Q393 375 406 356 L509 220 895 38"
            />
            <path
              id="side-roads"
              d="M8 229L495 3 M-90 179L437 -65 M44 258L-35 81 M151 -117L363 333 M-149 360L652 -12 M25 399L-31 283 M341 267L592 150 M280 -35L437 309 M346 -53L460 190 M220 400L497 271 M404 273L563 615 M436 259L565 536 M463 239 L602 537 M500 50L670 422 M569 39L762 292 M595 349L892 210 M33 439L147 714"
            />
            <path
              id="lake"
              d="M-391 315 C-156 179 -72 266 -40 359 S100 519 253 452 S451 252 594 287 S746 369 830 332 S979 73 1216 186"
            />
          </defs>
          <path fill="url(#blocks)" d="M-640 -400H1500V980H-640Z" />
          <path
            fill="url(#parkside)"
            d="M-650 -380H-30L-8 74 134 124 201 264 -650 544ZM596 48L724 -220 1300 -270V700L597 354 495 130Z M-245 711 L383 369 477 420 656 845 H-245Z"
          />
          <g fill="#c6e5d2">
            <path d="M38 102 L130 132 158 193 46 245 28 234 60 171Z M182 12L237 -15 261 36 204 62Z M315 96L369 71 389 116 335 140Z M400 179L440 160 453 188 414 205Z M575 164L628 180 608 244 596 249 566 185Z M513 379L547 363 583 442 549 459Z" />
            <path d="M-67 339Q22 241 123 371T309 401L309 497 67 532ZM621 35L763 -130 792 22 676 61 645 107 607 92Z M245 555L326 459 390 516 327 638Z" />
          </g>
          <g
            stroke="white"
            fill="none"
            strokeLinejoin="round"
            strokeLinecap="round"
          >
            <use href="#side-roads" strokeWidth="6" />
            <use href="#lake" stroke="#d2eada" strokeWidth="55" />
            <use href="#lake" stroke="#a4dcec" strokeWidth="33" />
            <use href="#highways" stroke="#d6e4e2" strokeWidth="15" />
            <use href="#highways" strokeWidth="12" />
            <use href="#highways" stroke="#ecf2ef" strokeWidth="3" />
            <path d={road} strokeWidth="12" />
            <path d={next} strokeWidth="10" />
            <path d={road} stroke="#098778" strokeWidth="6" />
            <path
              d={next}
              stroke="#168c80"
              strokeDasharray="5 10"
              strokeWidth="4"
            />
          </g>
          <g
            fill="#61817f"
            fontFamily="inherit"
            fontWeight="650"
            fontSize="12"
            letterSpacing="2"
          >
            <text x="90" y="57">
              HYDE PARK
            </text>
            <text x="361" y="83">
              MUELLER
            </text>
            <text x="404" y="268" fontSize="18" letterSpacing="4">
              AUSTIN
            </text>
            <text x="426" y="448" className="east-label">
              EAST AUSTIN
            </text>
          </g>
        </svg>
        {visits.map(({ x, y, id, icon: Icon, service, status }, i) => (
          <button
            type="button"
            key={id}
            style={{ left: x / 6.2 + "%", top: y / 5.2 + "%" }}
            className={"map-stop stop-" + i}
            aria-pressed={selection === i}
            aria-label={service + ", " + status}
            onClick={() => select(i)}
          >
            <span>
              <Icon />
            </span>
          </button>
        ))}
        <div className="van" aria-hidden="true">
          <Truck />
        </div>
      </div>
      <div className="preview-job">
        <div className="preview-head">
          <span>
            <span className="preview-dot" />
            Today's route
          </span>
          <div>
            <span>
              {selection + 1} / {visits.length}
            </span>
            <button
              aria-label="Previous visit"
              onClick={() =>
                select((selection + visits.length - 1) % visits.length)
              }
            >
              <ChevronLeft />
            </button>
            <button
              aria-label="Next visit"
              onClick={() => select((selection + 1) % visits.length)}
            >
              <ChevronRight />
            </button>
          </div>
        </div>
        <div className="preview-body" aria-live="polite" aria-atomic="true">
          <div className="preview-details" key={visit.id}>
            <div>
              <strong>{visit.service}</strong>
              <span className={"visit-tag tag-" + selection}>
                {selection === 1 ? (
                  <Navigation />
                ) : selection === 0 ? (
                  <Check />
                ) : (
                  <CalendarDays />
                )}
                {visit.status}
              </span>
            </div>
            <p>
              <MapPin />
              {visit.address} · {visit.contact}
            </p>
            <p>
              <Clock3 />
              {visit.time}
            </p>
          </div>
          <div className="preview-tech">
            <Avatar name="Alex Rivera" />
            <b>Alex Rivera</b>
            <span>{visit.id}</span>
          </div>
        </div>
      </div>
    </div>
  );
}

const tour = [
  {
    title: "Plan the day",
    text: "Match each request with an available technician. Check skills, travel time and scheduling conflicts before you confirm a visit.",
    icon: CalendarCheck,
  },
  {
    title: "Keep the crew connected",
    text: "Technicians can share their arrival status, attach photos and record the work from a phone. Customers can follow the visit from home.",
    icon: Truck,
  },
  {
    title: "Turn work into an invoice",
    text: "Send an itemized estimate for approval, convert it to an invoice and track the balance through to a PDF receipt.",
    icon: ReceiptText,
  },
];
function Tour({ demo }: { demo: boolean }) {
  const [active, setActive] = useState(0);
  return (
    <section className="lp-section lp-width product-tour" id="features">
      <div>
        <p className="kicker">Inside FieldPro</p>
        <h2>One job, from start to finish.</h2>
        <div className="tour-choices">
          {tour.map(({ title, text, icon: Icon }, i) => (
            <div key={title} className={active === i ? "current" : ""}>
              <button
                aria-expanded={active === i}
                aria-disabled={active === i}
                aria-controls={"tour-text-" + i}
                onClick={() => setActive(i)}
              >
                <Icon />
                {title}
                <ChevronRight />
              </button>
              <p id={"tour-text-" + i} hidden={active !== i}>
                {text}
              </p>
            </div>
          ))}
        </div>
      </div>
      <div className="preview-frame" key={active} aria-live="polite">
        {active === 0 ? (
          <img
            src="/dispatch.png"
            loading="lazy"
            alt="Dispatch board with a request queue, daily visit totals and team schedule"
            width={1440}
            height={935}
          />
        ) : active === 1 ? (
          <div className="work-preview">
            <div>
              <span>
                <Truck />
                My day
              </span>
              <Avatar name="Alex Rivera" />
            </div>
            <small>10:15 – 11:30 AM</small>
            <h3>AC repair</h3>
            <p>Maya Chen · 2301 Aldrich St</p>
            <div className="work-line">
              <CircleCheck />
              Arrived on site
            </div>
            <div className="work-line">
              <CircleCheck />
              Estimate approved
            </div>
            <div className="work-line">
              <CircleCheck />
              Capacitor replaced
            </div>
            <b>
              <Check />
              Visit complete
            </b>
          </div>
        ) : (
          <div className="invoice-preview">
            <div>
              <span>
                <img src="/mark.svg" alt="" />
                Cedar Air &amp; Heat
              </span>
              <b>
                <Check />
                Paid
              </b>
            </div>
            <small>Invoice · FP-2193</small>
            <h3>Maya Chen</h3>
            {["Diagnostic visit", "Replacement capacitor", "Labor"].map(
              (line, i) => (
                <div className="invoice-line" key={line}>
                  {line}
                  <b>{["$89.00", "$65.00", "$96.00"][i]}</b>
                </div>
              ),
            )}
            <div className="invoice-total">
              Total paid <b>$250.00</b>
            </div>
          </div>
        )}
        <a className="text-link" href={demo ? "/demo" : "/login"}>
          {demo ? "Explore the workspace" : "Sign in to FieldPro"}
          <ArrowUpRight />
        </a>
      </div>
    </section>
  );
}
const questions = [
  [
    "Can I try FieldPro without creating an account?",
    "Yes. Open the demo to use a sample company. Each browser gets a separate workspace with fictional customers and jobs.",
  ],
  [
    "Can I see what the customer sees?",
    "Choose a customer from the demo role menu. You can follow the visit, approve an estimate and open the receipt for that customer.",
  ],
  [
    "Can I use FieldPro on a phone?",
    "Yes. Technicians can check their schedule, update job status and add photos from a phone. Customers can also submit requests and review estimates on mobile.",
  ],
  [
    "Will I be charged?",
    "No. The plans illustrate how staff limits work. Payments run in a simulator, and messages stay in the local outbox.",
  ],
];
const links = [
  ["Features", "features"],
  ["How it works", "workflow"],
  ["Pricing", "pricing"],
  ["FAQ", "faq"],
];
export function Landing({ plans }: { plans: string[] }) {
  const [menu, setMenu] = useState(false),
    [mode, setMode] = useState("local");
  const nav = useRef<HTMLElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const demo = mode !== "standard",
    signup = mode !== "public-demo";
  useEffect(() => {
    document.title = "FieldPro · Field service management";
    api("health")
      .then((r) => setMode(r.mode))
      .catch(() => {});
    if (location.hash)
      document.getElementById(location.hash.slice(1))?.scrollIntoView();
  }, []);
  useEffect(() => {
    if (!menu) return;
    nav.current
      ?.querySelector<HTMLAnchorElement>("nav a")
      ?.focus({ preventScroll: true });
    function outside(e: Event) {
      if (!nav.current?.contains(e.target as Node)) setMenu(false);
    }
    function escape(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setMenu(false);
        trigger.current?.focus();
      }
    }
    document.addEventListener("keydown", escape);
    document.addEventListener("pointerdown", outside);
    document.addEventListener("focusin", outside);
    return () => {
      document.removeEventListener("keydown", escape);
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("focusin", outside);
    };
  }, [menu]);
  return (
    <div className="landing">
      <header ref={nav} className={"lp-nav" + (menu ? " is-open" : "")}>
        <div className="lp-width">
          <Brand />
          <nav id="product-nav" aria-label="Product">
            {links.map(([label, id]) => (
              <a key={id} href={"#" + id} onClick={() => setMenu(false)}>
                {label}
              </a>
            ))}
            {signup && (
              <a className="only-mobile" href="/login">
                Sign in
              </a>
            )}
          </nav>
          <div className="lp-actions">
            {signup && (
              <a className="sign-in" href="/login">
                Sign in
              </a>
            )}
            <a href={signup ? "/signup" : "/demo"} className="lp-button">
              {signup ? "Get started" : "Open demo"}
              <ArrowUpRight />
            </a>
            <button
              className="nav-toggle"
              aria-expanded={menu}
              aria-label={menu ? "Close menu" : "Open menu"}
              aria-controls="product-nav"
              ref={trigger}
              onClick={() => setMenu(!menu)}
            >
              {menu ? <X /> : <Menu />}
            </button>
          </div>
        </div>
      </header>
      <main>
        <section className="lp-hero">
          <div className="lp-width">
            <div className="hero-copy">
              <p className="kicker">
                <Route />
                Field service management
              </p>
              <h1>
                Every job,
                <br />
                <em>under control.</em>
              </h1>
              <p>
                Book service calls, dispatch your crew and get paid. FieldPro
                keeps the office, technicians and customers on the same page.
              </p>
              <div className="lp-actions">
                <a className="lp-button" href={demo ? "/demo" : "/signup"}>
                  {demo ? "Try the demo" : "Create company"}
                  <ArrowRight />
                </a>
                <a className="lp-button secondary" href="#workflow">
                  See how it works
                  <ArrowDown />
                </a>
              </div>
              {demo && (
                <small>
                  <CircleCheck />
                  No sign-up required <i /> Sample data included
                </small>
              )}
            </div>
            <RoutePreview />
          </div>
        </section>
        <div className="lp-band">
          <div className="lp-width">
            {[
              "Online booking",
              "Scheduling & dispatch",
              "Mobile work orders",
              "Estimates & invoices",
            ].map((title, i) => {
              const Icon = [CalendarDays, Route, ClipboardCheck, FileText][i];
              return (
                <span key={title}>
                  <Icon />
                  {title}
                </span>
              );
            })}
          </div>
        </div>
        <Tour demo={demo} />
        <section className="workflow lp-section" id="workflow">
          <div className="lp-width">
            <div className="section-heading">
              <div>
                <p className="kicker">How it works</p>
                <h2>Follow a $250 AC repair.</h2>
              </div>
              {demo && (
                <a href="/book/cedar" className="text-link">
                  Try the booking form
                  <ArrowUpRight />
                </a>
              )}
            </div>
            <div className="repair-steps">
              {[
                [
                  "Request a visit",
                  "Maya reports warm air from her AC, adds a photo and chooses a morning visit.",
                ],
                [
                  "Assign a technician",
                  "Jordan sees the request in dispatch and finds an opening on Alex’s route.",
                ],
                [
                  "Approve the fix",
                  "Alex finds a faulty capacitor. Maya reviews the $250 estimate and approves the repair.",
                ],
                [
                  "Close the job",
                  "Alex logs the repair. The office issues an invoice and Maya pays in the simulator.",
                ],
              ].map(([title, text], i) => {
                const Icon = [CalendarCheck, Truck, Snowflake, ReceiptText][i];
                return (
                  <article key={title}>
                    <div>
                      <Icon />
                    </div>
                    <h3>{title}</h3>
                    <p>{text}</p>
                  </article>
                );
              })}
            </div>
          </div>
        </section>
        <section className="lp-section lp-width lp-plans" id="pricing">
          <p className="kicker">Pricing</p>
          <h2>Choose a plan for your crew.</h2>
          <p>Illustrative monthly pricing in USD. No real charges.</p>
          <div className="plan-grid">
            {plans.map((plan, i) => (
              <article key={plan}>
                <h3>{plan}</h3>
                <div>
                  <strong>${[29, 79, 149][i]}</strong> / month
                </div>
                <p>
                  <Users /> Up to {limits[plan]} staff
                </p>
                <p>
                  <Check />
                  Scheduling and dispatch
                </p>
                <p>
                  <Check />
                  Customer portal and billing
                </p>
                <a
                  className={"lp-button" + (i === 1 ? "" : " secondary")}
                  href={signup ? "/signup" : "/demo"}
                >
                  {signup ? "Create company" : "Explore demo"}
                  <ArrowRight />
                </a>
              </article>
            ))}
          </div>
        </section>
        <section className="lp-section lp-width lp-faq" id="faq">
          <div>
            <p className="kicker">FAQ</p>
            <h2>Common questions</h2>
          </div>
          <div>
            {questions.slice(demo ? 0 : 2).map(([q, a]) => (
              <details key={q}>
                <summary>
                  {q}
                  <Plus />
                </summary>
                <p>{a}</p>
              </details>
            ))}
          </div>
        </section>
        <section className="closing">
          <div className="lp-width">
            <h2>Ready to dispatch your first job?</h2>
            <a className="lp-button" href={demo ? "/demo" : "/signup"}>
              {demo ? "Open the demo" : "Create company"}
              <ArrowRight />
            </a>
          </div>
        </section>
      </main>
      <footer className="lp-width">
        <Brand />
        <span>Field service management</span>
        {links.map(([label, id]) => (
          <a key={id} href={"#" + id}>
            {label}
          </a>
        ))}
      </footer>
    </div>
  );
}
