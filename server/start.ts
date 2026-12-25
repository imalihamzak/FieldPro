import express from "express";
import type { Request, Response } from "express";
import helmet from "helmet";
import { resolve } from "node:path";
import { ZodError } from "zod";
import { id } from "./seed.ts";
import { mode, base, check, health, migrate } from "./db.ts";
import { account, auth, state } from "./auth.ts";
const app = express(),
  api = "/api/v1";
const hits = new Map<string, number>();
setInterval(() => hits.clear(), 60000).unref();
app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        "upgrade-insecure-requests": null,
        "img-src": ["'self'", "data:", "blob:"],
      },
    },
  }),
);
app.use((req: Request, res: Response, next: () => void) => {
  res.setHeader("X-Request-ID", id());
  if (req.path.startsWith("/api/")) {
    res.setHeader("Cache-Control", "no-store");
    if (req.method === "POST") {
      check(
        req.get("x-fieldpro") === "1" &&
          (!req.get("origin") || req.get("origin") === base),
        "Reload from " + base,
      );
      const key = req.ip + req.path,
        n = (hits.get(key) || 0) + 1;
      hits.set(key, n);
      check(
        n <= (req.path.endsWith("/auth") ? 60 : 160),
        "Please wait one minute and retry.",
        429,
      );
    }
  }
  next();
});
app.use(express.json({ limit: "5mb" }));
app.get(api + "/health", async (req, res) =>
  res.json({
    ok: true,
    mode,
    worker: (await health.findOne({ _id: "worker" }))?.at || null,
  }),
);
app.post(api + "/auth", account);
app.get(api + "/state", async (req, res) => {
  const { c, u } = await auth(req);
  res.json(await state(c, u));
});
import { action, publicBook } from "./operations.ts";
app.post(api + "/action", action);
app.get(api + "/book/:slug", publicBook);
app.post(api + "/book/:slug", publicBook);
import { download, upload } from "./media.ts";
app.get(api + "/files/:job/:id", download);
app.post(api + "/upload", upload);
import { jobs } from "./list.ts";
app.get(api + "/jobs", jobs);
app.use("/api", (req: Request, res: Response) =>
  res.status(404).json({ error: "Unknown endpoint" }),
);
const clientRoot = resolve("dist");
app.use(express.static(clientRoot));
app.get(/.*/, (req, res) => res.sendFile("index.html", { root: clientRoot }));
app.use((e: any, req: Request, res: Response, next: unknown) => {
  const status =
    e instanceof ZodError ? 400 : e.code === 11000 ? 409 : e.status || 500;
  if (status >= 500)
    console.error(
      JSON.stringify({
        request: res.getHeader("X-Request-ID"),
        error: e.name,
        path: req.path,
      }),
    );
  res.status(status).json({
    error:
      e instanceof ZodError
        ? e.issues[0].path.join(".") + " " + e.issues[0].message
        : status === 500
          ? "Server error. Please retry."
          : e.code === 11000
            ? "Already exists"
            : e.message,
  });
});
import { startWorker } from "./worker.ts";
await migrate();
if (process.env.SEPARATE_WORKER !== "1") startWorker();
app.listen(
  Number(process.env.PORT || 4173),
  process.env.HOST || "127.0.0.1",
  () => console.log("FieldPro", mode, base),
);
