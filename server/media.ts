import type { Company, Job } from "../shared/domain.ts";
import { Binary } from "mongodb";
import type { Request, Response } from "express";
import { check, project, files, save, audit } from "./db.ts";
import { auth } from "./auth.ts";
import { id } from "./seed.ts";
import { pdf } from "./finance.ts";
export async function download(req: Request, res: Response) {
  const { c, u } = await auth(req),
    view = project(c, u),
    j = view.jobs.find((x) => x.id === req.params.job);
  check(j);
  const d = [...j.quotes, j.invoice].find((x) => x?.id === req.params.id);
  if (d) {
    res.setHeader(
      "Content-Disposition",
      'attachment; filename="' +
        (req.query.receipt ? "receipt-" : "") +
        d.number +
        '.pdf"',
    );
    return res.type("application/pdf").send(pdf(view, j, d, req.query.receipt));
  }
  check(j.photos.some((p) => p.id === req.params.id));
  const f = await files.findOne({
    _id: req.params.id,
    company: c._id,
    job: j.id,
  });
  check(f);
  res.type(f.type).send(Buffer.from(f.data.buffer));
}
export async function upload(req: Request, res: Response) {
  const { c, u } = await auth(req),
    b = req.body,
    j = c.jobs.find((x) => x.id === b.job);
  check(j && project(c, u).jobs.some((y) => y.id === b.job));
  check(
    ["Owner", "Dispatcher"].includes(u.role) ||
      (u.role === "Customer" && j.status === "Unassigned") ||
      (u.role === "Technician" && j.status === "In progress"),
  );
  audit(c, u, "Image uploaded", j.id, b.kind === "Private");
  await storeImage(
    c,
    j,
    b.data,
    u.role === "Customer"
      ? "Request"
      : ["After", "Before", "Private"].includes(b.kind)
        ? b.kind
        : "Before",
  );
  res.json({ ok: true });
}
export async function storeImage(
  c: Company,
  j: Job,
  payload: string,
  kind: string,
) {
  const data = Buffer.from(String(payload).split(",")[1] || "", "base64");
  const type =
    data.subarray(0, 8).toString("hex") === "89504e470d0a1a0a"
      ? "image/png"
      : data.subarray(0, 3).toString("hex") === "ffd8ff"
        ? "image/jpeg"
        : "";
  check(
    type && data.length > 32 && data.length <= 3145728 && j.photos.length < 20,
    "Use a JPEG or PNG up to 3 MB. Limit 20 files.",
    422,
  );
  const fid = id();
  await files.insertOne({
    _id: fid,
    company: c._id,
    job: j.id,
    data: new Binary(data),
    type,
    ...(c.expires ? { expires: c.expires } : {}),
  });
  j.photos.push({ id: fid, kind });
  try {
    await save(c);
  } catch (e) {
    await files.deleteOne({ _id: fid });
    throw e;
  }
}
