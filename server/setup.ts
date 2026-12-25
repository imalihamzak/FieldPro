import { existsSync, copyFileSync, constants } from "node:fs";
import { spawnSync } from "node:child_process";
if (!existsSync(".env"))
  copyFileSync(".env.example", ".env", constants.COPYFILE_EXCL);
const { mongo, migrate, provision, mode, dbName, companies } =
  await import("./db.ts");
try {
  if (mode !== "local" || !dbName.startsWith("fieldpro_demo"))
    throw Error("Demo setup requires a local demo database.");
  try {
    await migrate();
  } catch (err) {
    if (
      process.env.MONGO_URI !== "mongodb://127.0.0.1:27017" ||
      spawnSync("docker", ["compose", "up", "-d", "mongo"], {
        stdio: "inherit",
      }).status !== 0
    )
      throw err;
    for (let i = 0; i < 25; i++) {
      await new Promise((r) => setTimeout(r, 1200));
      try {
        await migrate();
        break;
      } catch (e) {
        if (i === 24) throw e;
      }
    }
  }
  await provision("fixtures");
  console.log(
    "MongoDB ready • migration 1 •",
    await companies.countDocuments({ scope: "fixtures" }),
    "fixture companies. Run npm run dev.",
  );
} finally {
  await mongo.close();
}
