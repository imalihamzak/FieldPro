import { pathToFileURL } from "node:url";
import { companies, health, save, migrate } from "./db.ts";
import { balance, local, plus, visit } from "../shared/domain.ts";
import { notify } from "./operations.ts";
export async function sweep() {
  await health.updateOne(
    { _id: "worker" },
    { $set: { at: new Date() } },
    { upsert: true },
  );
  for await (const c of companies.find({
    suspended: false,
    scope: { $ne: "fixtures" },
  })) {
    const today = local(Date.now() + c.clock, c.zone).day;
    let changed = false;
    for (const j of c.jobs) {
      if (j.status === "Cancelled") continue;
      const q = j.quotes.at(-1),
        i = j.invoice,
        v = visit(j);
      if (q?.status === "Sent" && q.due < today) {
        q.status = "Expired";
        changed = true;
      }
      if (
        i &&
        balance(i) > 0 &&
        i.due < today &&
        !c.messages.some((m) => m.key === "due" + i.id + today)
      ) {
        notify(
          c,
          j,
          "Reminder · " + i.number + " is past due.",
          "due" + i.id + today,
        );
        changed = true;
      }
      if (
        v?.status === "Scheduled" &&
        v.day === plus(today, 1) &&
        !c.messages.some((m) => m.key === "visit" + v.id)
      ) {
        notify(c, j, "Reminder · service tomorrow.", "visit" + v.id);
        changed = true;
      }
    }
    for (const m of c.messages)
      if (m.status === "Queued" || (m.status === "Failed" && m.attempts < 3)) {
        m.attempts++;
        m.status = "Captured";
        changed = true;
      }
    if (changed)
      try {
        await save(c);
      } catch (e: any) {
        if (e.status !== 409) throw e;
      }
  }
}
export function startWorker() {
  let running = false;
  async function run() {
    if (!running) {
      running = true;
      try {
        await sweep();
      } catch (e: any) {
        console.error("Worker error", e.name);
      } finally {
        running = false;
      }
    }
  }
  run();
  setInterval(run, 15000);
}
if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  await migrate();
  startWorker();
}
