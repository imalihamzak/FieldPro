export type Role =
  "Dispatcher" | "Technician" | "Owner" | "Customer" | "Billing" | "Platform";
export type User = {
  id: string;
  name: string;
  email: string;
  role: Role;
  active: boolean;
  hash?: string;
  skills: string[];
  start: number;
  end: number;
  leave: string;
  breakAt: number;
  customer?: string;
  epoch: number;
};
export type Asset = {
  name: string;
  model: string;
  serial: string;
  warranty: string;
};
export type Property = {
  id: string;
  address: string;
  area: string;
  zip: string;
  access: string;
  assets: Asset[];
  x: number;
  y: number;
};
export type Customer = {
  id: string;
  name: string;
  email: string;
  phone: string;
  preference: string;
  properties: Property[];
  archived: boolean;
  notes: string;
};
export type Item = { name: string; price: number; qty: string };
export type Visit = {
  id: string;
  tech: string;
  day: string;
  start: number;
  duration: number;
  at: string;
  status: string;
  depart?: string;
  arrive?: string;
  started?: string;
  ended?: string;
  share?: boolean;
  part?: string;
  reason?: string;
};
export type Quote = {
  id: string;
  number: string;
  version: number;
  status: string;
  items: Item[];
  total: number;
  tax: number;
  discount: number;
  terms: string;
  due: string;
  date: string;
  comment?: string;
};
export type Payment = {
  id: string;
  amount: number;
  date: string;
  method: string;
  actor: string;
  ref?: string;
};
export type Invoice = Quote & {
  payments: Payment[];
  pending?: { event: string; amount: number; actor: string };
  adjustments: { amount: number; reason: string; date: string }[];
  source: string;
};
export type Job = {
  id: string;
  number: string;
  customer: string;
  property: string;
  service: string;
  issue: string;
  priority: string;
  window: string;
  requested: string;
  created: string;
  status: string;
  visits: Visit[];
  notes: { text: string; internal: boolean; at: string; actor: string }[];
  photos: { id: string; kind: string }[];
  quotes: Quote[];
  invoice?: Invoice;
  checks: string[];
  diagnosis: string;
  summary: string;
  parts: string;
  expense: number;
  signature: string;
  review?: { score: number; text: string };
  recurrence?: string;
};
export type Ticket = {
  id: string;
  job: string;
  title: string;
  status: string;
  assignee: string;
  replies: string[];
};
export type Event = {
  id: string;
  job: string;
  at: string;
  actor: string;
  text: string;
  internal: boolean;
};
export const reactions = [
  "👍",
  "❤️",
  "😂",
  "😮",
  "😢",
  "🙏",
  "✅",
  "👏",
] as const;
export type Message = {
  sender?: Pick<User, "id" | "name" | "role">;
  replyTo?: string;
  reactions?: { user: string; emoji: string }[];
  seenAt?: string;
  id: string;
  job: string;
  recipient: string;
  channel: string;
  text: string;
  at: string;
  status: string;
  read: string[];
  attempts: number;
  key: string;
};
export type Company = {
  _id: string;
  scope: string;
  slug: string;
  name: string;
  zone: string;
  currency: string;
  zip: string;
  buffer: number;
  tax: number;
  prefix: string;
  seq: number;
  clock: number;
  rev: number;
  expires?: Date;
  users: User[];
  customers: Customer[];
  jobs: Job[];
  tickets: Ticket[];
  events: Event[];
  messages: Message[];
  services: string[];
  prices: Item[];
  plan: string;
  subscription: string;
  suspended: boolean;
  history: string[];
  template: string;
  logo: string;
  keys: string[];
  tokens: { hash: string; user: string; expires: number; kind: string }[];
};
export type State = {
  company: Company;
  user: User;
  identities: (Pick<User, "id" | "name" | "role" | "email"> & {
    company: string;
    slug: string;
  })[];
  directory: {
    name: string;
    slug: string;
    plan: string;
    status: string;
    seats: number;
    jobs: number;
    suspended: boolean;
    rev: number;
  }[];
  mode: string;
  worker: string;
  now: string;
};
export function local(instant: number | string, zone: string) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: zone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date(instant));
  const val = (k: string) => parts.find((x) => x.type === k)!.value;
  return {
    day: [val("year"), val("month"), val("day")].join("-"),
    minute: +val("hour") * 60 + +val("minute"),
  };
}
export function plus(day: string, n: number) {
  return new Date(Date.parse(day + "T12:00:00Z") + n * 86400000)
    .toISOString()
    .slice(0, 10);
}
export function time(m: number) {
  return (
    (Math.floor(m / 60) % 12 || 12) +
    ":" +
    String(m % 60).padStart(2, "0") +
    (m < 720 ? " AM" : " PM")
  );
}
export function stamp(day: string, m: number, zone: string) {
  const base = Date.parse(day + "T00:00:00Z") + m * 60000,
    offsets = new Set<number>();
  for (const t of [base - 86400000, base + 86400000]) {
    const d = local(t, zone);
    offsets.add(t - Date.parse(d.day + "T00:00:00Z") - d.minute * 60000);
  }
  const matches = [...offsets]
    .map((x) => base + x)
    .filter((t) => {
      const d = local(t, zone);
      return d.day === day && d.minute === m;
    });
  if (matches.length !== 1) throw Error("Invalid or ambiguous local time");
  return new Date(matches[0]).toISOString();
}
export function line(i: Item) {
  return Math.round((i.price * Math.round(Number(i.qty) * 1000)) / 1000);
}
export function total(items: Item[], tax: number, discount: number) {
  let net = items.reduce((a, i) => a + line(i), 0) - discount;
  return net + Math.round((net * tax) / 10000);
}
export function paid(i: Invoice) {
  return i.payments.reduce((a, p) => a + p.amount, 0);
}
export function balance(i: Invoice) {
  return i.total + i.adjustments.reduce((a, p) => a + p.amount, 0) - paid(i);
}
export const checklist = (s: string) =>
  /AC|HVAC|Heat|Cooling|Duct/.test(s)
    ? [
        "Inspect equipment",
        "Verify electrical connections",
        "Test cooling cycle",
        "Review work with customer",
      ]
    : [
        "Inspect site",
        "Test equipment",
        "Verify repair",
        "Review work with customer",
      ];
export const visit = (j: Job) => j.visits.at(-1);
export const labels = [
  "Scheduled",
  "En route",
  "Arrived",
  "In progress",
  "Completed",
];
export const limits: Record<string, number> = { Starter: 3, Team: 12, Pro: 50 };
export function conflict(
  c: Company,
  u: User,
  j: Job,
  d: string,
  m: number,
  len: number,
) {
  if (!u.active || u.role !== "Technician" || !u.skills.includes(j.service))
    return "Requires " + j.service + " qualification";
  if (u.leave === d) return "On leave";
  if (m < u.start || m + len > u.end) return "Outside working hours";
  if (m < u.breakAt + 30 && m + len > u.breakAt)
    return "Lunch break at " + time(u.breakAt);
  for (let other of c.jobs) {
    if (other.id === j.id) continue;
    for (let v of other.visits)
      if (
        v.tech === u.id &&
        v.day === d &&
        !["Cancelled", "Rescheduled"].includes(v.status) &&
        m < v.start + v.duration + c.buffer &&
        m + len + c.buffer > v.start
      )
        return (
          other.number +
          " at " +
          time(v.start) +
          " needs a " +
          c.buffer +
          " min travel buffer"
        );
  }
  return "";
}
export function slot(
  c: Company,
  u: User,
  j: Job,
  d: string,
  len: number,
  from: number,
) {
  for (
    let m = Math.ceil(Math.max(u.start, from) / 15) * 15;
    m + len <= u.end;
    m += 15
  )
    if (!conflict(c, u, j, d, m, len)) return m;
  return -1;
}
export const addressOf = (c: Company, j: Job) =>
  c.customers
    .find((x) => x.id === j.customer)!
    .properties.find((p) => p.id === j.property)!;
export const travel = (u: User, p: Property) =>
  8 +
  Math.round(
    Math.hypot(
      p.x - (((u.name.charCodeAt(0) * 9) % 76) + 10),
      p.y - (((u.name.charCodeAt(2) * 13) % 68) + 10),
    ) / 4,
  );
export function parseIntake(source: string, services: string[]) {
  const pref = source
    .match(
      /(?:today|tomorrow|next \w+day|\w+day)?\s*(?:(?:after|before|around|at)\s*\d{1,2}(?::\d\d)?\s*(?:am|pm)?|morning|afternoon|evening)|today|tomorrow/i,
    )?.[0]
    .trim();
  return {
    issue: source.trim().slice(0, 900),
    service:
      services.find((x) => source.toLowerCase().includes(x.toLowerCase())) ||
      (/\bAC\b|warm air|cooling/i.test(source)
        ? services.find((x) => x.includes("AC"))
        : "") ||
      "",
    priority: /urgent|emergency|flood|no cooling/i.test(source)
      ? "Urgent"
      : "Normal",
    window: pref || "",
    missing: [
      "Confirm customer and service address",
      ...(!pref ? ["Which arrival window works best?"] : []),
    ],
  };
}
