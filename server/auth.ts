import type { Request, Response } from "express";
import { hash, compare } from "bcryptjs";
import { id, empty, person } from "./seed.ts";
import {
  sessions,
  companies,
  digest,
  mode,
  demo,
  base,
  check,
  health,
  project,
  save,
  audit,
  reset,
  provision,
} from "./db.ts";
import type { Company, User } from "../shared/domain.ts";
import { z } from "zod";
export const email = z.string().trim().email().max(180).toLowerCase(),
  password = z.string().min(10).max(64),
  slug = z.string().regex(/^[a-z0-9-]{2,40}$/);
const cookie = (req: Request, name: string) =>
  req.headers.cookie
    ?.split("; ")
    .find((s) => s.startsWith(name + "="))
    ?.split("=")[1] || "";
const attrs = {
  httpOnly: true,
  sameSite: "strict",
  secure: base.startsWith("https"),
  path: "/",
};
const key = (req: Request) => digest(cookie(req, "fp_sid"));
async function createSession(
  req: Request,
  res: Response,
  c: Company,
  u: User,
  invite = false,
) {
  check(
    u?.active && (!c.suspended || u.role === "Platform"),
    "Account unavailable",
    403,
  );
  const token = id() + id(),
    ms = invite ? 300000 : 3600000 * Number(process.env.SESSION_HOURS || 12);
  await sessions.insertOne({
    _id: digest(token),
    user: u.id,
    epoch: u.epoch,
    company: c._id,
    expires: new Date(Date.now() + ms),
    invite,
  });
  if (!invite) {
    await sessions.deleteOne({ _id: key(req) });
    res.cookie("fp_sid", token, { ...attrs, maxAge: ms });
    if (demo) res.cookie("fp_scope", c.scope, { ...attrs, maxAge: 86400000 });
  }
  return token;
}
export async function auth(req: Request) {
  const s = await sessions.findOne({
    _id: key(req),
    invite: false,
    expires: { $gt: new Date() },
  });
  check(s, "Please sign in again.", 401);
  const c = await companies.findOne({ _id: s.company }),
    u = c?.users.find(
      (x) => x.id === s.user && x.active && x.epoch === s.epoch,
    );
  check(
    c && u && (!c.expires || c.expires > new Date()),
    "Session expired",
    401,
  );
  check(!c.suspended || u.role === "Platform", "Company suspended", 403);
  return { c, u };
}
export async function scopeFor(req: Request, res: Response) {
  if (!demo) return "standard";
  let scope = cookie(req, "fp_scope");
  if (
    !/^[a-f0-9]{24}$/.test(scope) ||
    !(await companies.findOne(
      { scope, expires: { $gt: new Date() } },
      { projection: { _id: 1 } },
    ))
  ) {
    scope = await provision();
    res.cookie("fp_scope", scope, { ...attrs, maxAge: 86400000 });
  }
  return scope;
}
export async function state(c: Company, u: User) {
  const all =
    demo || u.role === "Platform"
      ? await companies
          .find(
            { scope: c.scope },
            {
              projection: {
                slug: 1,
                name: 1,
                plan: 1,
                subscription: 1,
                suspended: 1,
                rev: 1,
                "users.name": 1,
                "users.email": 1,
                "users.id": 1,
                "users.role": 1,
                "users.active": 1,
                "jobs.id": 1,
              },
            },
          )
          .toArray()
      : [];
  const identities = demo
    ? all
        .filter((x) => ["cedar", "riverbend"].includes(x.slug))
        .flatMap((x) =>
          x.users
            .filter((y) => y.active && y.id.length < 16)
            .map(({ id, name, email, role }) => ({
              id,
              name,
              email,
              role,
              company: x.name,
              slug: x.slug,
            })),
        )
    : [];
  const directory =
    u.role === "Platform"
      ? all.map((x) => ({
          slug: x.slug,
          name: x.name,
          plan: x.plan,
          status: x.subscription,
          suspended: x.suspended,
          rev: x.rev,
          jobs: x.jobs.length,
          seats: x.users.filter(
            (y) => y.active && !["Customer", "Platform"].includes(y.role),
          ).length,
        }))
      : [];
  if (u.role === "Platform") {
    c.events = (
      await companies
        .find({ scope: c.scope }, { projection: { events: 1, slug: 1 } })
        .toArray()
    )
      .flatMap((x) =>
        x.events
          .filter(
            (e) =>
              !e.job &&
              /trial started|Company suspended|Company restored|Company created|seats/.test(
                e.text,
              ),
          )
          .map((e) => ({ ...e, text: x.slug + " · " + e.text })),
      )
      .sort((a, b) => b.at.localeCompare(a.at));
  }
  const { hash: _, ...user } = u;
  return {
    user,
    company: project(c, u),
    identities,
    directory,
    mode,
    worker: (await health.findOne({ _id: "worker" }))?.at || "",
    now: new Date(Date.now() + c.clock).toISOString(),
  };
}
export async function account(req: Request, res: Response) {
  const b = req.body,
    kind = String(b.kind);
  if (kind === "logout") {
    await sessions.deleteOne({ _id: key(req) });
    return res.cookie("fp_sid", "", { ...attrs, maxAge: 0 }).json({ ok: true });
  }
  if (kind === "join") {
    check(demo);
    const s = await sessions.findOneAndDelete({
      _id: digest(String(b.token)),
      invite: true,
      expires: { $gt: new Date() },
    });
    check(s, "Invitation expired.", 410);
    const c = await companies.findOne({ _id: s.company });
    check(c && c.expires! > new Date());
    await createSession(
      req,
      res,
      c,
      c.users.find((u) => u.id === s.user && u.epoch === s.epoch)!,
    );
    return res.json({ ok: true });
  }
  const scope = await scopeFor(req, res);
  if (kind === "reset") {
    const { c } = await auth(req);
    check(demo && c.scope === scope && b.confirm === true);
    await reset(scope);
  }
  if (kind === "demo" || kind === "reset" || kind === "inviteWindow") {
    check(demo);
    const c = await companies.findOne({
      scope,
      slug: slug.parse(b.slug || "cedar"),
    });
    check(c && ["cedar", "riverbend"].includes(c.slug));
    const u = c.users.find(
      (x) => x.id === (b.id || "dispatch") && x.id.length < 16,
    );
    check(u);
    if (kind === "inviteWindow") {
      const who = await auth(req);
      check(who.c.scope === scope);
      return res.json({ token: await createSession(req, res, c, u, true) });
    }
    await createSession(req, res, c, u);
    return res.json({ ok: true });
  }
  check(mode !== "public-demo", "Use the demo role switcher.");
  if (kind === "signup") {
    const c = empty(
        scope,
        slug.parse(b.slug),
        z.string().trim().min(2).max(80).parse(b.company),
      ),
      u = person(
        z.string().trim().min(2).max(80).parse(b.name),
        "Owner",
        email.parse(b.email),
        await hash(password.parse(b.password), 10),
      );
    c.users.push(u);
    if (demo) c.expires = new Date(Date.now() + 86400000);
    check(
      !(await companies.findOne({ scope, "users.email": u.email })),
      "This email already belongs to a company.",
      409,
    );
    await companies.insertOne(c);
    await createSession(req, res, c, u);
    return res.json({ ok: true });
  }
  if (kind === "redeem") {
    const token = digest(String(b.token)),
      c = await companies.findOne({ scope, "tokens.hash": token });
    const t = c?.tokens.find((x) => x.hash === token && x.expires > Date.now()),
      u = c?.users.find((x) => x.id === t?.user);
    check(c && t && u && u.active, "Expired or used link.", 410);
    u.hash = await hash(password.parse(b.password), 10);
    u.epoch++;
    c.tokens = c.tokens.filter((x) => x.user !== u.id);
    audit(c, u, "Password set");
    await save(c);
    await createSession(req, res, c, u);
    return res.json({ ok: true });
  }
  const mail = email.parse(b.email),
    c = await companies.findOne({ scope, "users.email": mail }),
    u = c?.users.find((x) => x.email === mail && x.active);
  if (kind === "forgot") {
    if (c && u && mode === "local") {
      const token = issue(c, u, "reset");
      await save(c);
      return res.json({ token });
    }
    return res.json({ ok: true });
  }
  check(
    kind === "login" &&
      c &&
      u?.hash &&
      (await compare(password.parse(b.password), u.hash)),
    "Check your email and password.",
    401,
  );
  await createSession(req, res, c, u);
  res.json({ ok: true });
}
export function issue(c: Company, u: User, kind: string) {
  const token = id() + id();
  c.tokens = c.tokens.filter((t) => t.expires > Date.now() && t.user !== u.id);
  c.tokens.push({
    user: u.id,
    hash: digest(token),
    kind,
    expires: Date.now() + 1800000,
  });
  return token;
}
