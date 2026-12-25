import test from "node:test";
import assert from "node:assert/strict";
import {
  total,
  stamp,
  local,
  plus,
  parseIntake,
  conflict,
  visit,
} from "../shared/domain.ts";
import { seed } from "../server/seed.ts";
test("minor units, fractional quantities, tax rounds half up", () => {
  assert.equal(total([{ name: "part", price: 1999, qty: "1.5" }], 0, 0), 2999);
  assert.equal(
    total([{ name: "part", price: 1100, qty: "1" }], 825, 100),
    1083,
  );
  assert.equal(total(seed("x").prices, 0, 0), 25000);
});
test("spring gap, fall overlap and midnight in Austin", () => {
  const zone = "America/Chicago";
  assert.throws(() => stamp("2026-03-08", 150, zone));
  assert.throws(() => stamp("2026-11-01", 90, zone));
  assert.equal(local(stamp("2026-11-02", 0, zone), zone).day, "2026-11-02");
  assert.equal(plus("2026-12-31", 1), "2027-01-01");
});
test("seed slots and exact buffer edge, leave and skill checks", () => {
  const c = seed("x"),
    alex = c.users.find((x) => x.id === "tech0")!,
    j = c.jobs[0];
  const d = j.requested;
  assert.match(conflict(c, alex, j, d, 750, 45), /buffer/);
  assert.equal(conflict(c, alex, j, d, 750, 30), "");
  assert.match(
    conflict(
      c,
      c.users.find((x) => x.id === "tech7")!,
      j,
      d,
      600,
      60,
    ),
    /leave/,
  );
  for (const x of c.jobs) {
    let v = visit(x);
    if (v && v.day === d)
      assert.equal(
        conflict(
          c,
          c.users.find((y) => y.id === v.tech)!,
          x,
          d,
          v.start,
          v.duration,
        ),
        "",
        x.number,
      );
  }
});
test("intake preserves preference and requests address", () => {
  let d = parseIntake(
    "The upstairs AC at my property is blowing warm air. Could someone come tomorrow after 2?",
    ["AC repair"],
  );
  assert.equal(d.service, "AC repair");
  assert.equal(d.window, "tomorrow after 2");
  assert(d.missing[0].includes("address"));
});
