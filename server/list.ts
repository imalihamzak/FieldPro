import type { Request, Response } from "express";
import { auth } from "./auth.ts";
import { project, check } from "./db.ts";
import { num, date } from "./operations.ts";
import { visit } from "../shared/domain.ts";
export async function jobs(req: Request, res: Response) {
  const { c, u } = await auth(req);
  check(u.role !== "Platform");
  const view = project(c, u),
    page = num(req.query.page || 1, 1, 100000),
    limit = num(req.query.limit || 25, 1, 100);
  const from = req.query.from ? date(req.query.from) : "",
    to = req.query.to ? date(req.query.to) : "9999-12-31",
    q = String(req.query.q || "").toLowerCase();
  const rows = view.jobs.filter((j) => {
    const day = visit(j)?.day || j.requested,
      k = view.customers.find((k) => k.id === j.customer);
    return (
      day >= from &&
      day <= to &&
      (!req.query.status || j.status === req.query.status) &&
      [j.number, j.issue, j.service, k?.name]
        .join(" ")
        .toLowerCase()
        .includes(q)
    );
  });
  res.json({
    page,
    limit,
    total: rows.length,
    items: rows.slice((page - 1) * limit, page * limit),
  });
}
