import { normalizeBangladeshPhone } from "../../../lib/profile";
import { NextRequest, NextResponse } from "next/server";
import { randomBytes, createHash, randomUUID } from "node:crypto";
import { z } from "zod";
import { transaction, type Row, type Tx } from "../../../lib/db";
import { distance, route, fleet, issue, refresh } from "../../../lib/dispatch";
import { arrival, fare } from "../../../lib/policy";
import { seed } from "../../../lib/seed";
import { savePrescription, readPrescription } from "../../../lib/prescriptions";
import { inventoryRow, previewPartnerFeed } from "../../../lib/catalog-feed";
import {
  operationsView,
  OperationsError,
  postPayout,
  returnStep,
  recall,
} from "../../../lib/operations";
export const dynamic = "force-dynamic";
const hash = (v: string) => createHash("sha256").update(v).digest("hex");
class Fault extends Error {
  constructor(
    public status: number,
    code: string,
  ) {
    super(code);
  }
}
function need(ok: unknown, code = "INVALID", status = 400): asserts ok {
  if (!ok) throw new Fault(status, code);
}
const role = z.enum(["patient", "admin", "rider", "second"]);
const point = z.object({
  lat: z.number().min(20.34).max(26.64),
  lng: z.number().min(88.01).max(92.67),
});
const DEMO =
  !process.env.DATABASE_URL &&
  (process.env.NODE_ENV !== "production" ||
    process.env.MEDIDASH_LOCAL_DEMO === "1");
async function one(q: Tx, sql: string, args: unknown[]) {
  return (await q.query(sql, args)).rows[0];
}
async function run(req: NextRequest) {
  if (req.method === "GET" && req.nextUrl.searchParams.has("verify")) {
    const token = z.uuid().parse(req.nextUrl.searchParams.get("verify"));
    const receipt = await transaction((q) =>
      one(q, "select order_id from desk.receipt where verifier=$1", [token]),
    );
    return NextResponse.json(
      { valid: !!receipt, order: receipt?.order_id?.slice(0, 8) },
      { headers: { "Cache-Control": "no-store" } },
    );
  }
  const post = req.method === "POST";
  if (post) {
    const origin = req.headers.get("origin");
    const expected = process.env.APP_ORIGIN || req.nextUrl.origin;
    need(
      origin === expected ||
        (DEMO &&
          !!origin &&
          ["localhost", "127.0.0.1", "[::1]"].includes(
            new URL(origin).hostname,
          ) &&
          new URL(origin).host === req.headers.get("host")),
      "ORIGIN",
      403,
    );
  }
  let body = "{}";
  if (post) {
    const reader = req.body?.getReader();
    need(reader, "INVALID");
    const parts: Uint8Array[] = [];
    let length = 0;
    for (;;) {
      const chunk = await reader.read();
      if (chunk.done) break;
      length += chunk.value.length;
      if (length > 14_100_000) {
        await reader.cancel();
        throw new Fault(413, "SIZE");
      }
      parts.push(chunk.value);
    }
    body = Buffer.concat(parts).toString("utf8");
  }
  need(body.length < 14_100_000, "SIZE", 413);
  const d = JSON.parse(body),
    cmd = post ? d.cmd : "state";
  const cookie = req.cookies.get("md_session")?.value || "";
  let session = "",
    clear = false;
  const data = await transaction(async (q) => {
    if (post && cmd !== "dispatch-tick") {
      const window = Math.floor(Date.now() / 60000);
      const bucket = hash((cookie || "guest") + ":" + window);
      const limit = cookie ? 160 : 60;
      const r = await one(
        q,
        "insert into desk.rate values($1,1,$2) on conflict(bucket) do update set hits=desk.rate.hits+1 returning hits",
        [bucket, (window + 1) * 60000],
      );
      need(r.hits <= limit, "LIMIT", 429);
      await q.query("delete from desk.rate where expires<$1", [Date.now()]);
    }
    let a = await one(
      q,
      "select a.* from desk.session s join desk.actor a on a.id=s.actor where token=$1 and expires>$2",
      [hash(cookie), Date.now()],
    );
    if (cmd === "dispatch-tick") {
      const secret = process.env.DISPATCH_WORKER_TOKEN;
      need(
        secret &&
          secret.length >= 32 &&
          req.headers.get("authorization") === "Bearer " + secret,
        "DENIED",
        403,
      );
      for (const b of (await q.query("select * from desk.branch where active"))
        .rows)
        await refresh(q, b);
      return {};
    }
    if (cmd === "logout") {
      await q.query("delete from desk.session where token=$1", [hash(cookie)]);
      clear = true;
      return {};
    }
    if (cmd === "demo" || cmd === "login") {
      if (cmd === "demo") {
        need(DEMO, "DISABLED", 403);
        const r = role.parse(d.role);
        const tenant = a?.tenant?.startsWith("demo-")
          ? a.tenant
          : "demo-" + randomUUID();
        if (!a) await seed(q, tenant);
        a = await one(q, "select * from desk.actor where id=$1", [
          tenant + "-" + r,
        ]);
      } else {
        need(
          !DEMO &&
            process.env.NEXT_PUBLIC_SUPABASE_URL &&
            process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
          "CONFIG",
          503,
        );
        const auth = await fetch(
          process.env.NEXT_PUBLIC_SUPABASE_URL + "/auth/v1/user",
          {
            headers: {
              apikey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
              Authorization: "Bearer " + z.string().max(8000).parse(d.token),
            },
            cache: "no-store",
          },
        );
        need(auth.ok, "LOGIN", 401);
        const u = await auth.json();
        const id = z.uuid().parse(u.id);
        const name = z
          .string()
          .trim()
          .min(2)
          .max(100)
          .safeParse(u.user_metadata?.full_name);
        const phone =
          normalizeBangladeshPhone(
            u.phone?.startsWith("880") ? "+" + u.phone : u.phone,
          ) ?? normalizeBangladeshPhone(u.user_metadata?.mobile_phone);
        await q.query(
          "insert into desk.actor(id,tenant,role,name,phone) values($1,'live','patient',$2,$3) on conflict do nothing",
          [
            id,
            name.success ? name.data : u.email?.split("@")[0] || "Patient",
            phone,
          ],
        );
        a = await one(q, "select * from desk.actor where id=$1", [id]);
      }
      session = randomBytes(32).toString("hex");
      await q.query("delete from desk.session where token=$1 or expires<$2", [
        hash(cookie),
        Date.now(),
      ]);
      await q.query("insert into desk.session values($1,$2,$3)", [
        hash(session),
        a.id,
        Date.now() + 3600000,
      ]);
      return { role: a.role };
    }
    if (!a) {
      need(cmd === "state", "LOGIN", 401);
      return { demo: DEMO };
    }
    const branches = (
      await q.query("select * from desk.branch where tenant=$1 and active", [
        a.tenant,
      ])
    ).rows;
    const branch = branches.find((b) => b.id === a.branch);
    if (cmd === "state") {
      if (branch && a.role !== "patient") await refresh(q, branch);
      const list = (
        await q.query(
          `select o.id,o.status,o.subtotal,o.fee,(select jsonb_build_object('stage',stage,'refund',refund) from desk.return_case where order_id=o.id) as return_case,(select string_agg(rc.reason,'; ') from desk.exposure e join desk.recall rc on rc.product=e.product where e.order_id=o.id) as recall,o.minutes,o.tender,o.lat,o.lng,b.lat as pharmacy_lat,b.lng as pharmacy_lng,case when $3='rider' then '[]'::jsonb else o.items end as items, (select reason from desk.incident i where i.order_id=o.id and not resolved) as incident, exists(select 1 from desk.remittance m where m.order_id=o.id) as settled,o.created,o.confirmed,o.delivered,o.cash,b.name as pharmacy,case when $3='rider' then '' else o.custom end as custom, o.attachment is not null as has_rx,
 case when o.patient=$1 or o.rider=$1 or $3='admin' then o.address end as address,
 case when o.status in ('assigned','picked') then r.lat end as rider_lat,case when o.status in ('assigned','picked') then r.lng end as rider_lng,case when o.status in ('assigned','picked') then r.seen end as rider_seen
 from desk.orders o join desk.branch b on b.id=o.branch left join desk.actor r on r.id=o.rider where o.patient=$1 or o.rider=$1 or ($3='admin' and o.branch=$2) order by created desc limit 100`,
          [a.id, a.branch, a.role],
        )
      ).rows;
      const products = (
        await q.query(
          "select p.*,b.name as pharmacy from desk.product p join desk.branch b on b.id=p.branch where b.tenant=$1 and b.active and stock>0 and not p.recalled order by name",
          [a.tenant],
        )
      ).rows;
      const alerts = (
        await q.query(
          "select o.id,b.name as pharmacy,f.expires from desk.offer f join desk.orders o on o.id=f.order_id join desk.branch b on b.id=o.branch where f.id=$1 and expires>$2 and not declined and o.status='confirmed'",
          [a.id, Date.now()],
        )
      ).rows;
      return {
        operations: await operationsView(q, a),
        demo: DEMO,
        actor: {
          name: a.name,
          role: a.role,
          online: a.online,
          finance: a.finance,
          phone: a.role === "patient" ? a.phone : null,
        },
        products,
        orders: list,
        alerts,
      };
    }
    if (post && !["duty", "position"].includes(cmd))
      await q.query(
        "insert into desk.event(actor,action,order_id) values($1,$2,$3)",
        [
          a.id,
          z.string().max(24).parse(cmd),
          typeof d.id === "string" ? d.id.slice(0, 64) : null,
        ],
      );
    if (cmd === "recall") {
      await recall(q, a, d);
      return {};
    }
    if (cmd === "payout") {
      await postPayout(q, a, d);
      return {};
    }
    if (cmd === "position") {
      need(a.role === "rider" && a.online, "DENIED", 403);
      const pos = point.parse(d),
        now = Date.now(),
        sample = z
          .int()
          .min(now - 90000)
          .max(now + 5000)
          .parse(d.at),
        accuracy = z.number().min(0).max(5000).parse(d.accuracy);
      const changed = await q.query(
        "update desk.actor set lat=$2,lng=$3,seen=$4,sample_at=$5,accuracy=$6 where id=$1 and online and sample_at<$5 returning id",
        [a.id, pos.lat, pos.lng, now, sample, accuracy],
      );
      if (changed.rows.length)
        await q.query("select pg_notify('md_positions',$1)", [a.id]);
      return {};
    }
    if (cmd === "duty") {
      need(a.role === "rider", "DENIED", 403);
      const pos = point.parse(d);
      await q.query(
        "update desk.actor set online=$2,lat=$3,lng=$4,seen=$5 where id=$1",
        [a.id, z.boolean().parse(d.online), pos.lat, pos.lng, Date.now()],
      );
      return {};
    }
    if (cmd === "quote" || cmd === "create") {
      need(a.role === "patient", "DENIED", 403);
      const lines = z
        .array(
          z.object({ id: z.string().max(150), qty: z.int().min(1).max(99) }),
        )
        .max(40)
        .parse(d.lines);
      need(new Set(lines.map((x) => x.id)).size === lines.length);
      const custom = z
        .string()
        .trim()
        .max(500)
        .parse(d.custom || "");
      need(lines.length || custom || d.rx);
      const pos = point.parse(d),
        address = z.string().trim().min(6).max(350).parse(d.address);
      const key = z.uuid().parse(d.key);
      if (cmd === "create") {
        const old = await one(
          q,
          "select id from desk.orders where patient=$1 and request_key=$2",
          [a.id, key],
        );
        if (old) return old;
      }
      const requested: Row[] = [];
      for (const l of lines) {
        const p = await one(
          q,
          "select p.* from desk.product p join desk.branch b on b.id=p.branch where p.id=$1 and b.tenant=$2 and b.active",
          [l.id, a.tenant],
        );
        need(p, "STOCK", 409);
        requested.push({ ...p, qty: l.qty });
      }
      const candidates = DEMO
        ? branches.filter(
            (b) => distance(pos, { lat: b.lat, lng: b.lng }) <= 8000,
          )
        : (
            await q.query(
              `select * from desk.branch where tenant=$1 and active and extensions.st_covers(service_area,extensions.st_setsrid(extensions.st_makepoint($2,$3),4326)) and extensions.st_dwithin(extensions.st_setsrid(extensions.st_makepoint(lng,lat),4326)::extensions.geography,extensions.st_setsrid(extensions.st_makepoint($2,$3),4326)::extensions.geography,8000)`,
              [a.tenant, pos.lng, pos.lat],
            )
          ).rows;
      need(candidates.length, "COVERAGE");
      if (!DEMO) {
        const geo = await fetch(
          "https://maps.googleapis.com/maps/api/geocode/json?" +
            new URLSearchParams({
              latlng: pos.lat + "," + pos.lng,
              key: process.env.GOOGLE_MAPS_SERVER_API_KEY || "",
              result_type: "country",
            }),
          { signal: AbortSignal.timeout(5000) },
        );
        const country = await geo.json();
        need(
          country.results?.some((r: Row) =>
            r.address_components?.some(
              (c: Row) => c.types.includes("country") && c.short_name === "BD",
            ),
          ),
          "COVERAGE",
        );
      }
      const eligible: {
        b: Row;
        items: Row[];
        minutes: number;
        meters: number;
      }[] = [];
      for (const b of candidates) {
        const items: Row[] = [];
        for (const p of requested) {
          const match = await one(
            q,
            "select * from desk.product where branch=$1 and name=$2 and generic=$3 and form=$4 and maker=$5 and not recalled and stock>=$6 order by price,id limit 1",
            [b.id, p.name, p.generic, p.form, p.maker, p.qty],
          );
          if (!match) break;
          items.push({
            id: match.id,
            lot: match.lot,
            name: match.name,
            form: match.form,
            price: match.price,
            rx: match.rx,
            qty: p.qty,
          });
        }
        if (items.length === requested.length)
          eligible.push({
            b,
            items,
            ...(await route({ lat: b.lat, lng: b.lng }, pos, DEMO)),
          });
      }
      need(eligible.length, "STOCK", 409);
      const best = eligible.sort(
          (x, y) => x.minutes - y.minutes || x.b.id.localeCompare(y.b.id),
        )[0],
        riders = await fleet(q, best.b);
      const items = best.items,
        subtotal = items.reduce((s, l) => s + l.price * l.qty, 0);
      need(!items.some((l) => l.rx) || d.rx, "RX");
      const eta = arrival(
        4,
        riders.length ? Math.min(...riders.map((r) => r.minutes)) : 15,
        best.minutes,
      );
      const fee = fare(best.meters, new Date()),
        review = Boolean(custom || d.rx);
      const tender = z
        .union([z.literal(0), z.literal(50000), z.literal(100000)])
        .parse(d.tender ?? 0);
      need(!tender || tender >= subtotal + fee, "CASH");
      const quote = {
        subtotal,
        fee,
        minutes: eta,
        pharmacy: best.b.name,
        branch: best.b.id,
        review,
      };
      if (cmd === "quote") return quote;
      need(JSON.stringify(d.quote) === JSON.stringify(quote), "CHANGED", 409);
      const rx = d.rx ? z.string().max(14_000_000).parse(d.rx) : null;
      if (rx) {
        need(
          /^data:(image\/(png|jpeg|webp)|application\/pdf);base64,[A-Za-z0-9+/=]+$/.test(
            rx,
          ),
          "RX",
        );
        const buf = Buffer.from(rx.split(",")[1], "base64");
        need(
          buf.length <= 10485760 &&
            (buf.subarray(0, 5).toString() === "%PDF-" ||
              buf.subarray(0, 8).toString("hex") === "89504e470d0a1a0a" ||
              buf.subarray(0, 3).toString("hex") === "ffd8ff" ||
              buf.subarray(8, 12).toString() === "WEBP"),
          "RX",
        );
      }
      const id = randomUUID(),
        now = Date.now();
      for (const l of [...items].sort((x, y) => x.id.localeCompare(y.id))) {
        const updated = await one(
          q,
          "update desk.product set stock=stock-$2 where id=$1 and not recalled and stock>=$2 returning id",
          [l.id, l.qty],
        );
        need(updated, "STOCK", 409);
      }
      await q.query(
        "insert into desk.orders(id,patient,branch,status,items,address,lat,lng,subtotal,fee,minutes,created,confirmed,attachment,custom,request_key) values($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16)",
        [
          id,
          a.id,
          best.b.id,
          review ? "review" : "confirmed",
          JSON.stringify(items),
          address,
          pos.lat,
          pos.lng,
          subtotal,
          fee,
          eta,
          now,
          review ? null : now,
          rx && !DEMO ? await savePrescription(a.id, key, rx) : rx,
          custom,
          key,
        ],
      );
      await q.query("update desk.orders set tender=$2 where id=$1", [
        id,
        tender,
      ]);
      if (!review) await issue(q, best.b, id, false);
      return { id };
    }
    if (cmd === "preview-feed") {
      need(a.role === "admin" && branch && !DEMO, "DENIED", 403);
      return { rows: await previewPartnerFeed() };
    }
    if (cmd === "catalog") {
      need(a.role === "admin" && branch, "DENIED", 403);
      const rows = z.array(inventoryRow).min(1).max(500).parse(d.rows);
      for (const r of rows) {
        const id = hash(
          JSON.stringify([
            branch.id,
            r.name,
            r.generic,
            r.maker,
            r.form,
            ...(r.lot ? [r.lot] : []),
          ]),
        );
        await q.query(
          "insert into desk.product(id,branch,name,generic,form,maker,price,stock,rx,lot) values($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) on conflict(id) do update set price=excluded.price,rx=excluded.rx",
          [
            id,
            branch.id,
            r.name,
            r.generic,
            r.form,
            r.maker,
            r.price,
            r.stock,
            r.rx,
            r.lot ?? null,
          ],
        );
      }
      return { imported: rows.length };
    }
    const id = z.uuid().parse(d.id);
    const o = await one(q, "select * from desk.orders where id=$1 for update", [
      id,
    ]);
    need(o, "MISSING", 404);
    const b = branches.find((b) => b.id === o.branch);
    need(b, "DENIED", 403);
    const pharmacist = a.role === "admin" && a.branch === b.id;
    if (cmd === "return") {
      await returnStep(q, a, o, d);
      return {};
    }
    if (["confirm", "pickup", "deliver", "accept", "review"].includes(cmd)) {
      need(
        !(await one(
          q,
          "select 1 from desk.exposure where order_id=$1 limit 1",
          [id],
        )),
        "RECALLED",
        409,
      );
      need(
        !(await one(
          q,
          "select 1 from desk.return_case where order_id=$1 and stage not in ('declined')",
          [id],
        )),
        "RETURN",
        409,
      );
    }
    if (cmd === "report") {
      need(o.patient === a.id || o.rider === a.id || pharmacist, "DENIED", 403);
      const reason = z
        .enum(["handoff", "damaged", "incorrect", "help"])
        .parse(d.reason);
      await q.query(
        "insert into desk.incident(order_id,opened_by,reason) values($1,$2,$3) on conflict(order_id) do update set reason=excluded.reason,resolved=false",
        [id, a.id, reason],
      );
      return {};
    }
    if (cmd === "resolve") {
      need(pharmacist, "DENIED", 403);
      await q.query(
        "update desk.incident set resolved=true where order_id=$1",
        [id],
      );
      return {};
    }
    if (cmd === "remit") {
      need(pharmacist && o.status === "delivered", "DENIED", 403);
      need(o.cash === d.cash, "CASH");
      await q.query(
        "insert into desk.remittance(order_id,amount,received_by) values($1,$2,$3) on conflict do nothing",
        [id, d.cash, a.id],
      );
      await q.query(
        "insert into desk.partner_entry(order_id,kind,branch,amount) values($1,'sale',$2,$3) on conflict do nothing",
        [id, o.branch, o.subtotal],
      );
      return {};
    }
    if (cmd === "rx") {
      need(pharmacist || o.patient === a.id, "DENIED", 403);
      need(o.attachment, "MISSING", 404);
      return { rx: await readPrescription(o.attachment) };
    }
    if (cmd === "review") {
      need(pharmacist && o.status === "review", "DENIED", 403);
      const extras = z
        .array(
          z.object({
            name: z.string().trim().min(1).max(120),
            form: z.string().max(120),
            price: z.int().positive().max(10000000),
            qty: z.int().min(1).max(99),
          }),
        )
        .max(20)
        .parse(d.extras);
      const items = [...o.items, ...extras];
      need(items.length && (!o.custom || extras.length));
      await q.query(
        "update desk.orders set status='quoted',items=$2,subtotal=$3 where id=$1",
        [
          id,
          JSON.stringify(items),
          items.reduce((s, l) => s + l.price * l.qty, 0),
        ],
      );
      return {};
    }
    if (cmd === "confirm") {
      need(o.patient === a.id && o.status === "quoted", "DENIED", 403);
      await q.query(
        "update desk.orders set status='confirmed',confirmed=$2 where id=$1",
        [id, Date.now()],
      );
      await issue(q, b, id, false);
      return {};
    }
    if (cmd === "cancel") {
      need(
        (o.patient === a.id || pharmacist) &&
          ["review", "quoted", "confirmed", "assigned"].includes(o.status),
        "DENIED",
        403,
      );
      for (const i of o.items)
        if (i.id)
          await q.query("update desk.product set stock=stock+$2 where id=$1", [
            i.id,
            i.qty,
          ]);
      await q.query("update desk.orders set status='cancelled' where id=$1", [
        id,
      ]);
      return {};
    }
    if (cmd === "accept" || cmd === "decline") {
      need(
        a.role === "rider" && a.online && o.status === "confirmed",
        "TAKEN",
        409,
      );
      const f = await one(
        q,
        "select * from desk.offer where order_id=$1 and id=$2 and expires>$3 and not declined",
        [id, a.id, Date.now()],
      );
      need(f, "EXPIRED", 409);
      if (cmd === "accept")
        await q.query(
          "update desk.orders set status='assigned',rider=$2 where id=$1",
          [id, a.id],
        );
      else {
        await q.query(
          "update desk.offer set declined=true where order_id=$1 and id=$2",
          [id, a.id],
        );
        await issue(q, b, id, true);
      }
      return {};
    }
    if (cmd === "pickup") {
      need(o.rider === a.id && o.status === "assigned", "DENIED", 403);
      await q.query("update desk.orders set status='picked' where id=$1", [id]);
      return {};
    }
    if (cmd === "deliver") {
      need(o.rider === a.id && o.status === "picked", "DENIED", 403);
      need(d.cash === o.subtotal + o.fee, "CASH");
      const now = Date.now();
      await q.query(
        "update desk.orders set status='delivered',cash=$2,delivered=$3 where id=$1",
        [id, d.cash, now],
      );
      await q.query("insert into desk.receipt values($1,$2,$3)", [
        id,
        randomUUID(),
        JSON.stringify({
          id,
          items: o.items,
          pharmacy: b.name,
          license: b.license,
          address: o.address,
          rider: a.name,
          subtotal: o.subtotal,
          fee: o.fee,
          cash: d.cash,
          delivered: now,
        }),
      ]);
      return {};
    }
    if (cmd === "receipt") {
      need(o.patient === a.id || pharmacist, "DENIED", 403);
      return await one(
        q,
        "select snapshot,verifier from desk.receipt where order_id=$1",
        [id],
      );
    }
    throw new Fault(400, "INVALID");
  });
  const res = NextResponse.json(data ?? {}, {
    headers: { "Cache-Control": "private, no-store" },
  });
  if (session || clear)
    res.cookies.set("md_session", session, {
      httpOnly: true,
      secure: !DEMO,
      sameSite: "strict",
      path: "/",
      maxAge: clear ? 0 : 3600,
    });
  return res;
}
async function handle(req: NextRequest) {
  try {
    return await run(req);
  } catch (e) {
    const status =
      e instanceof Fault || e instanceof OperationsError
        ? e.status
        : e instanceof z.ZodError || e instanceof SyntaxError
          ? 400
          : 503;
    return NextResponse.json(
      {
        error:
          e instanceof Fault || e instanceof OperationsError
            ? e.message
            : status === 400
              ? "INVALID"
              : "SERVICE",
      },
      { status, headers: { "Cache-Control": "no-store" } },
    );
  }
}
export { handle as GET, handle as POST };
