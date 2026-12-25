import assert from "node:assert/strict";
let url = (process.env.BASE_URL || "http://localhost:4173") + "/api/v1/",
  cookies = {};
async function call(body) {
  let r = await fetch(url + (body ? "auth" : "state"), {
    headers: {
      "Content-Type": "application/json",
      "x-fieldpro": "1",
      Cookie: Object.entries(cookies)
        .map(([k, v]) => k + "=" + v)
        .join("; "),
    },
    method: body ? "POST" : "GET",
    body: body ? JSON.stringify(body) : undefined,
  });
  for (let s of r.headers.getSetCookie()) {
    let [k, v] = s.split(";")[0].split("=");
    cookies[k] = v;
  }
  let data = await r.json();
  assert.equal(r.status, 200, JSON.stringify(data.error));
  return data;
}
await call({ kind: "demo" });
let s = await call(),
  scope = s.company.scope;
for (let u of s.identities) {
  await call({
    kind: "login",
    email: u.email,
    password: "FieldPro-Demo-2026!",
  });
  let d = await call();
  assert.equal(d.user.email, u.email);
  assert(!d.user.hash);
  if (u.role === "Customer")
    assert(d.company.jobs.every((j) => j.customer === d.user.customer));
  if (u.role === "Technician")
    assert(!d.company.jobs.find((j) => j.id === "repair"));
  if (u.role === "Platform") assert(!d.company.jobs.length);
}
cookies = {};
await call({ kind: "demo" });
assert.notEqual((await call()).company.scope, scope);
console.log(
  s.identities.length,
  "accounts, six roles and isolated visitor sessions verified",
);
