import sample from "./sample-catalog.json";
import type { Tx } from "./db";
export async function seed(q: Tx, t: string) {
  const b = t + "-branch";
  await q.query(
    "insert into desk.branch values($1,$2,$3,$4,23.7465,90.376,true)",
    [b, t, "Dhanmondi Community Pharmacy", "DEMO"],
  );
  for (const [role, name, suffix, lat] of [
    ["patient", "Samira", "patient", 0],
    ["admin", "Nadia", "admin", 0],
    ["rider", "Arif", "rider", 23.748],
    ["rider", "Rafi", "second", 23.77],
  ]) {
    await q.query(
      "insert into desk.actor(id,tenant,role,name,branch,online,lat,lng,seen) values($1,$2,$3,$4,$5,$6,$7,90.376,$8)",
      [t + "-" + suffix, t, role, name, b, role === "rider", lat, Date.now()],
    );
  }
  const products = [
    ["Napa", "Paracetamol", "500 mg · Tablet", "Beximco", 120, false],
    ["Ace", "Paracetamol", "500 mg · Tablet", "Square", 120, false],
    ["Seclo", "Omeprazole", "20 mg · Capsule", "Square", 600, true],
    ["Monas", "Montelukast", "10 mg · Tablet", "ACME", 1750, true],
    ["Sergel", "Esomeprazole", "20 mg · Capsule", "Healthcare", 700, true],
    ["Maxpro", "Esomeprazole", "20 mg · Tablet", "Renata", 700, true],
    ["ORS", "Oral rehydration salts", "Sachet", "SMC", 600, false],
    [
      "Napa Syrup",
      "Paracetamol",
      "120 mg/5 mL · Bottle",
      "Beximco",
      3500,
      false,
    ],
  ];
  for (const p of sample)
    products.push([p.name, p.generic, p.form, p.maker, p.price, true]);
  for (const [i, p] of products.entries())
    await q.query(
      "insert into desk.product values($1,$2,$3,$4,$5,$6,$7,100,$8)",
      [b + i, b, ...p],
    );
  await q.query(
    "update desk.actor set finance=true where branch=$1 and role='admin'",
    [b],
  );
  await q.query("update desk.product set lot='DEMO-01' where branch=$1", [b]);
}
