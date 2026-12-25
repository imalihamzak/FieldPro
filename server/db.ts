import { MongoClient, Binary } from "mongodb";
import { existsSync } from "node:fs";
import { createHash } from "node:crypto";
import type { Company, User } from "../shared/domain.ts";
import { seed, id } from "./seed.ts";
if (existsSync(".env")) process.loadEnvFile();
export const mode = process.env.MODE || "local",
  demo = mode !== "standard",
  dbName = process.env.DB_NAME || "fieldpro_demo",
  base = process.env.BASE_URL || "http://localhost:4173";
if (
  !["local", "public-demo", "standard"].includes(mode) ||
  !/^fieldpro_(demo|test|standard)(_[a-z0-9]+)?$/.test(dbName) ||
  demo === dbName.startsWith("fieldpro_standard") ||
  (mode === "local" &&
    (!/^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(base) ||
      process.env.NODE_ENV === "production")) ||
  (mode !== "local" && !base.startsWith("https://"))
)
  throw Error("Check MODE, DB_NAME and BASE_URL before starting FieldPro.");
export const mongo = new MongoClient(
    process.env.MONGO_URI || "mongodb://127.0.0.1:27017",
    { serverSelectionTimeoutMS: 2500 },
  ),
  db = mongo.db(dbName);
export const companies = db.collection<Company>("companies"),
  sessions = db.collection<{
    _id: string;
    company: string;
    user: string;
    epoch: number;
    expires: Date;
    invite?: boolean;
  }>("sessions"),
  files = db.collection<{
    _id: string;
    company: string;
    job: string;
    data: Binary;
    type: string;
    expires?: Date;
  }>("files"),
  health = db.collection<{ _id: string; at: Date }>("health");
export const digest = (s: string) =>
  createHash("sha256").update(s).digest("hex");
export function check(
  ok: unknown,
  message = "Permission denied",
  status = 403,
): asserts ok {
  if (!ok) throw Object.assign(Error(message), { status });
}
export async function migrate() {
  await mongo.connect();
  await Promise.all([
    companies.createIndex({ scope: 1, slug: 1 }, { unique: true }),
    companies.createIndex({ scope: 1, "users.email": 1 }),
    ...["customer", "status", "visits.tech", "visits.day", "number"].map(
      (field) => companies.createIndex({ scope: 1, ["jobs." + field]: 1 }),
    ),
    sessions.createIndex({ company: 1, user: 1 }),
    files.createIndex({ company: 1, job: 1 }),
    ...[companies, sessions, files].map((x) =>
      x.createIndex({ expires: 1 }, { expireAfterSeconds: 0 }),
    ),
  ]);
  await db
    .collection("migrations")
    .updateOne(
      { version: 1 },
      { $setOnInsert: { applied: new Date() } },
      { upsert: true },
    );
}
export async function provision(scope = id()) {
  check(demo);
  for (const river of [false, true]) {
    const c = seed(scope, river);
    if (scope === "fixtures") delete c.expires;
    await companies.updateOne(
      { _id: c._id },
      { $setOnInsert: c },
      { upsert: true },
    );
  }
  return scope;
}
export async function reset(scope: string) {
  check(demo && /^[a-f0-9]{24}$/.test(scope));
  const ids = (
    await companies.find({ scope }, { projection: { _id: 1 } }).toArray()
  ).map((c) => c._id);
  await sessions.deleteMany({ company: { $in: ids } });
  await files.deleteMany({ company: { $in: ids } });
  await companies.deleteMany({ scope });
  await provision(scope);
}
export async function save(c: Company) {
  const rev = c.rev;
  c.rev++;
  const result = await companies.replaceOne({ _id: c._id, rev }, c);
  check(
    result.modifiedCount,
    "Another update was saved. Refresh and review the latest schedule.",
    409,
  );
}
export function audit(
  c: Company,
  u: User,
  text: string,
  job = "",
  internal = true,
) {
  c.events.unshift({
    id: id(),
    at: new Date(Date.now() + c.clock).toISOString(),
    actor: u.name,
    text,
    job,
    internal,
  });
}
export function project(c: Company, u: User) {
  const k = structuredClone(c),
    tech = u.role === "Technician",
    client = u.role === "Customer",
    privateView = tech || client;
  k.tokens = [];
  k.keys = [];
  k.users = k.users.map(({ hash, ...x }) => x);
  if (u.role === "Platform") {
    k.jobs = [];
    k.users = [];
    k.customers = [];
    k.events = k.events.filter((e) => !e.job);
    k.tickets = [];
    k.messages = [];
    k.prices = [];
    return k;
  }
  if (u.role !== "Owner")
    k.users = k.users.filter((x) => x.role !== "Platform");
  if (privateView) {
    k.jobs = k.jobs.filter((j) =>
      tech
        ? j.visits.at(-1)?.tech === u.id &&
          !["Cancelled", "Rescheduled"].includes(j.visits.at(-1)!.status)
        : j.customer === u.customer,
    );
    const ids = k.jobs.map((j) => j.id);
    k.customers = k.customers.filter((x) =>
      client ? x.id === u.customer : k.jobs.some((j) => j.customer === x.id),
    );
    for (const x of k.customers) {
      x.notes = "";
      if (tech)
        x.properties = x.properties.filter((p) =>
          k.jobs.some((j) => j.property === p.id),
        );
    }
    k.events = k.events.filter(
      (e) => ids.includes(e.job) && (!client || !e.internal),
    );
    k.messages = client
      ? k.messages.filter((m) => m.recipient === u.customer)
      : [];
    k.tickets = client ? k.tickets.filter((t) => ids.includes(t.job)) : [];
    k.users = k.users
      .filter(
        (x) =>
          x.id === u.id ||
          k.jobs.some((j) => j.visits.some((v) => v.tech === x.id)),
      )
      .map((x) =>
        x.id === u.id ? x : { ...x, email: "", leave: "", skills: [] },
      );
    for (const j of k.jobs) {
      if (tech) {
        delete j.invoice;
        j.visits = j.visits.filter((v) => v.tech === u.id);
      } else {
        j.expense = 0;
        for (const v of j.visits) {
          delete v.reason;
          delete v.started;
          delete v.ended;
          if (!v.share) delete v.depart;
        }
        j.diagnosis = "";
        j.parts = "";
        j.notes = j.notes.filter((n) => !n.internal);
        j.quotes = j.quotes.filter((q) => q.status !== "Draft");
        j.checks = [];
        j.photos = j.photos.filter((x) => x.kind !== "Private");
      }
    }
  }
  if (u.role !== "Owner") {
    k.history = [];
    k.template = "";
    k.subscription = "";
    k.plan = "";
  }
  if (client) k.prices = [];
  return k;
}
