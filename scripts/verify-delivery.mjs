import assert from "node:assert/strict";
const base = process.env.APP_ORIGIN || "http://127.0.0.1:3070";
let cookie = "";
async function request(cmd, data = {}) {
  const r = await fetch(base + "/api/desk", {
    method: cmd ? "POST" : "GET",
    headers: { origin: base, cookie, "content-type": "application/json" },
    body: cmd ? JSON.stringify({ cmd, ...data }) : undefined,
  });
  const session = r.headers.get("set-cookie");
  if (session) cookie = session.split(";")[0];
  const json = await r.json();
  assert.equal(r.status, 200, JSON.stringify({ cmd, json }));
  return json;
}
assert.equal((await request()).demo, true);
await request("demo", { role: "patient" });
const p = (await request()).products.find((p) => !p.rx);
const input = {
  address: "Demo holding 12, Dhanmondi",
  lat: 23.747,
  lng: 90.381,
  key: crypto.randomUUID(),
  lines: [{ id: p.id, qty: 2 }],
};
const quote = await request("quote", input);
const { id } = await request("create", { ...input, quote });
assert.equal((await request("create", { ...input, quote })).id, id);
await request("demo", { role: "rider" });
assert((await request()).alerts.some((a) => a.id === id));
await request("decline", { id });
await request("demo", { role: "second" });
assert((await request()).alerts.some((a) => a.id === id));
await request("accept", { id });
await request("pickup", { id });
await request("deliver", { id, cash: quote.subtotal + quote.fee });
await request("demo", { role: "patient" });
assert.equal(
  (await request("receipt", { id })).snapshot.cash,
  quote.subtotal + quote.fee,
);
console.log(
  "PASS: isolated patient order, idempotent reservation, nearest offer, fallback inbox, pickup, COD and receipt",
);
const custom = {
  ...input,
  key: crypto.randomUUID(),
  lines: [],
  custom: "One approved sample unit",
};
const pending = await request("quote", custom);
const reviewed = await request("create", { ...custom, quote: pending });
await request("demo", { role: "admin" });
await request("review", {
  id: reviewed.id,
  extras: [{ name: "Sample unit", qty: 1, form: "Pack", price: 500 }],
});
await request("demo", { role: "patient" });
await request("confirm", { id: reviewed.id });
await request("cancel", { id: reviewed.id });
assert.equal(
  (await request()).orders.find((o) => o.id === reviewed.id).status,
  "cancelled",
);
const other = await fetch(base + "/api/desk", {
  method: "POST",
  headers: { origin: base, "content-type": "application/json" },
  body: JSON.stringify({ cmd: "receipt", id }),
});
assert.equal(other.status, 401);
const blocked = await fetch(base + "/api/desk", {
  method: "POST",
  headers: {
    origin: "https://example.invalid",
    cookie,
    "content-type": "application/json",
  },
  body: JSON.stringify({ cmd: "logout" }),
});
assert.equal(blocked.status, 403);
console.log(
  "PASS: custom review, patient approval, cancellation, private receipt and cross-origin controls",
);
const pdf =
  "data:application/pdf;base64," +
  Buffer.from("%PDF-1.4\n% Synthetic test attachment").toString("base64");
const rxInput = { ...custom, key: crypto.randomUUID(), custom: "", rx: pdf };
const rxQuote = await request("quote", rxInput);
const rxOrder = await request("create", { ...rxInput, quote: rxQuote });
await request("demo", { role: "admin" });
assert.equal((await request("rx", { id: rxOrder.id })).rx, pdf);
await request("review", {
  id: rxOrder.id,
  extras: [{ name: "Reviewed item", qty: 1, form: "Pack", price: 100 }],
});
await request("demo", { role: "rider" });
const forbidden = await fetch(base + "/api/desk", {
  method: "POST",
  headers: { origin: base, cookie, "content-type": "application/json" },
  body: JSON.stringify({ cmd: "rx", id: rxOrder.id }),
});
assert.equal(forbidden.status, 403);
await request("demo", { role: "patient" });
await request("confirm", { id: rxOrder.id });
await request("report", { id: rxOrder.id, reason: "help" });
await request("demo", { role: "admin" });
await request("resolve", { id: rxOrder.id });
await request("remit", { id, cash: quote.subtotal + quote.fee });
assert.equal((await request()).orders.find((o) => o.id === id).settled, true);
console.log(
  "PASS: prescription-only quote, rider document denial, support resolution and remittance",
);
await request("demo", { role: "rider" });
await request("duty", { online: false, lat: 23.748, lng: 90.376 });
await request("demo", { role: "patient" });
const distantInput = { ...input, key: crypto.randomUUID() };
const distantQuote = await request("quote", distantInput);
const distantOrder = await request("create", {
  ...distantInput,
  quote: distantQuote,
});
await request("demo", { role: "second" });
assert((await request()).alerts.some((a) => a.id === distantOrder.id));
console.log("PASS: no nearby rider triggers immediate wider fleet alert");
