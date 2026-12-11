import type { Tx, Row } from "./db";
import { chooseOffers } from "./policy";
export type Point = { lat: number; lng: number };
export function distance(a: Point, b: Point) {
  const rad = Math.PI / 180;
  const h =
    Math.sin(((a.lat - b.lat) * rad) / 2) ** 2 +
    Math.cos(a.lat * rad) *
      Math.cos(b.lat * rad) *
      Math.sin(((a.lng - b.lng) * rad) / 2) ** 2;
  return 12742000 * Math.asin(Math.sqrt(h));
}
export async function route(a: Point, b: Point, demo: boolean) {
  if (demo) {
    const meters = Math.round(distance(a, b) * 1.3);
    return { meters, minutes: Math.max(1, Math.ceil(meters / 300)) };
  }
  const res = await fetch(
    "https://routes.googleapis.com/directions/v2:computeRoutes",
    {
      method: "POST",
      signal: AbortSignal.timeout(4500),
      headers: {
        "Content-Type": "application/json",
        "X-Goog-Api-Key": process.env.GOOGLE_MAPS_SERVER_API_KEY || "",
        "X-Goog-FieldMask": "routes.duration,routes.distanceMeters",
      },
      body: JSON.stringify({
        origin: { location: { latLng: { latitude: a.lat, longitude: a.lng } } },
        destination: {
          location: { latLng: { latitude: b.lat, longitude: b.lng } },
        },
        travelMode: "DRIVE",
        routingPreference: "TRAFFIC_AWARE",
      }),
    },
  );
  const r = (await res.json()).routes?.[0];
  if (
    !res.ok ||
    !r ||
    !Number.isFinite(r.distanceMeters) ||
    !Number.isFinite(parseFloat(r.duration))
  )
    throw Error("ROUTE");
  return {
    meters: Number(r.distanceMeters),
    minutes: Math.ceil(parseFloat(r.duration) / 60),
  };
}
export async function fleet(q: Tx, branch: Row) {
  const { rows } = await q.query(
    "select a.* from desk.actor a where tenant=$3 and (branch=$1 or exists(select 1 from desk.rider_branch rb where rb.rider=a.id and rb.branch=$1)) and role='rider' and online and (seen>$2 or tenant like 'demo-%') and not exists(select 1 from desk.orders o where o.rider=a.id and status in ('assigned','picked')) order by id",
    [branch.id, Date.now() - 90000, branch.tenant],
  );
  return Promise.all(
    rows.map(async (r) => ({
      id: r.id as string,
      minutes: (
        await route(
          { lat: r.lat, lng: r.lng },
          { lat: branch.lat, lng: branch.lng },
          branch.tenant.startsWith("demo-"),
        )
      ).minutes,
    })),
  );
}
export async function issue(q: Tx, branch: Row, order: string, wide: boolean) {
  const riders = await fleet(q, branch);
  const ids = chooseOffers(riders, wide);
  const local = !wide && riders.some((r) => r.minutes <= 4);
  for (const id of ids)
    await q.query(
      "insert into desk.offer(order_id,id,expires) values($1,$2,$3) on conflict(order_id,id) do nothing",
      [order, id, Date.now() + (local ? 15000 : 120000)],
    );
}
export async function refresh(q: Tx, branch: Row) {
  const { rows } = await q.query(
    "select id from desk.orders o where branch=$1 and status='confirmed' and not exists(select 1 from desk.offer f where f.order_id=o.id and expires>$2 and not declined) limit 25 for update skip locked",
    [branch.id, Date.now()],
  );
  for (const o of rows) await issue(q, branch, o.id, true);
}
