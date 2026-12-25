import { reset, mode, mongo, dbName } from "./db.ts";
if (
  mode !== "local" ||
  !dbName.startsWith("fieldpro_demo") ||
  process.argv[3] !== "--confirm"
)
  throw Error(
    "Use npm run reset:demo -- <sandbox ID> --confirm on the local demo only.",
  );
try {
  await reset(process.argv[2]);
} finally {
  await mongo.close();
}
