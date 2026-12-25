import { spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { MongoClient } from "mongodb";
import { existsSync } from "node:fs";
if (existsSync(".env")) process.loadEnvFile();
const db = "fieldpro_test_" + randomBytes(5).toString("hex");
const uri = process.env.TEST_MONGO_URI || "mongodb://127.0.0.1:27017",
  port = String(19000 + Math.floor(Math.random() * 15000));
Object.assign(process.env, {
  MODE: "local",
  NODE_ENV: "test",
  DB_NAME: db,
  MONGO_URI: uri,
  PORT: port,
  BASE_URL: "http://127.0.0.1:" + port,
  HOST: "127.0.0.1",
});
const server = spawn(process.execPath, ["server/start.ts"], {
  stdio: "inherit",
});
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
try {
  for (let i = 0; i < 100; i++) {
    try {
      const r = await fetch(process.env.BASE_URL + "/api/v1/health");
      if (r.ok) break;
    } catch {}
    await wait(200);
    if (i === 99) throw Error("Test server did not start");
  }
  // Run the login matrix in its own server so the other suites don't share
  // its per-minute authentication budget.
  const suites = {
    foundation: ["tests/foundation.mjs"],
    browser: ["tests/browser.mjs"],
    integration: ["--test", "tests/integration.ts"],
  };
  const proc = spawn(process.execPath, suites[process.argv[2]], {
    stdio: "inherit",
  });
  process.exitCode = await new Promise((r) =>
    proc.on("exit", (code) => r(code ?? 1)),
  );
} finally {
  server.kill();
  const client = new MongoClient(uri);
  try {
    if (/^fieldpro_test_[0-9a-f]{10}$/.test(db))
      await client.db(db).dropDatabase();
  } finally {
    await client.close();
  }
}
