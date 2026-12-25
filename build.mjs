import fs from "node:fs";
import ts from "typescript";
import { createRequire } from "node:module";
const cache = new Map(),
  modules = [];
function bundle(path) {
  if (cache.has(path)) return cache.get(path);
  const id = modules.length;
  cache.set(path, id);
  modules.push("");
  let source = fs.readFileSync(path, "utf8");
  if (/\.tsx?$/.test(path))
    source = ts.transpileModule(source, {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2022,
        jsx: ts.JsxEmit.ReactJSX,
        esModuleInterop: true,
      },
    }).outputText;
  source = source
    .replaceAll("process.env.NODE_ENV", '"production"')
    .replace(/require\(["']([^"']+)["']\)/g, (_, p) =>
      p.includes(".development.js")
        ? "undefined"
        : "require(" + bundle(createRequire(path).resolve(p)) + ")",
    );
  modules[id] = "function(module,exports,require){\n" + source + "\n}";
  return id;
}
fs.mkdirSync("dist", { recursive: true });
bundle(createRequire(import.meta.url).resolve("./src/main.tsx"));
fs.cpSync("public", "dist", { recursive: true });
fs.copyFileSync("src/style.css", "dist/style.css");
fs.writeFileSync(
  "dist/app.js",
  "(()=>{const modules=[" +
    modules.join(",\n") +
    "],cache={};function load(i){if(!cache[i]){const m=cache[i]={exports:{}};modules[i](m,m.exports,load)}return cache[i].exports}load(0)})()",
);
console.log("Built", modules.length, "modules");
for (const file of ["extra", "controls", "landing", "messages"]) {
  fs.appendFileSync(
    "dist/style.css",
    "\n" + fs.readFileSync("src/" + file + ".css", "utf8"),
  );
}
