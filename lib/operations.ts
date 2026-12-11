import type { Row, Tx } from "./db";
import { z } from "zod";
import { randomUUID } from "node:crypto";
export class OperationsError extends Error {
  status = 409;
}
function requireState(ok: unknown) {
  if (!ok) throw new OperationsError("STATE");
}
const note = z.string().trim().min(3).max(180);
export async function operationsView(q: Tx, a: Row) {
  if (a.role !== "admin" || !a.branch) return {};
  const stock = (
    await q.query(
      "select id,name,form,lot,recalled from desk.product where branch=$1 order by name,form",
      [a.branch],
    )
  ).rows;
  if (!a.finance) return { stock };
  const entries = (
    await q.query(
      "select order_id,kind,amount from desk.partner_entry where branch=$1 and payout is null order by order_id,kind",
      [a.branch],
    )
  ).rows;
  const payouts = (
    await q.query(
      "select id,amount,recipient,voucher,issued_at from desk.payout where branch=$1 order by issued_at desc limit 50",
      [a.branch],
    )
  ).rows;
  return { stock, entries, payouts };
}
export async function recall(q: Tx, a: Row, d: Row) {
  requireState(a.role === "admin" && a.branch);
  const id = z.string().max(160).parse(d.product),
    reason = note.parse(d.reason);
  const p = (
    await q.query(
      "select * from desk.product where id=$1 and branch=$2 for update",
      [id, a.branch],
    )
  ).rows[0];
  requireState(p);
  await q.query(
    "insert into desk.recall(product,branch,lot,reason,issued_by) values($1,$2,$3,$4,$5) on conflict do nothing",
    [id, a.branch, p.lot, reason, a.id],
  );
  await q.query("update desk.product set recalled=true where id=$1", [id]);
  // Include historical matching labels for manually quoted lines without a SKU or lot.
  await q.query(
    `insert into desk.exposure(order_id,product)
 select o.id,$1 from desk.orders o where o.branch=$2 and exists(select 1 from jsonb_array_elements(o.items) i where
 (i->>'id'=$1 or (i->>'id' is null and lower(trim(i->>'name'))=lower(trim($3)))) and ($4::text is null or i->>'lot' is null or i->>'lot'=$4)) on conflict do nothing`,
    [id, a.branch, p.name, p.lot],
  );
}
export async function postPayout(q: Tx, a: Row, d: Row) {
  requireState(a.role === "admin" && a.finance && a.branch);
  const voucher = note.parse(d.voucher),
    recipient = note.parse(d.recipient),
    expected = z.int().positive().parse(d.amount);
  await q.query("select id from desk.branch where id=$1 for update", [
    a.branch,
  ]);
  const old = (
    await q.query("select * from desk.payout where branch=$1 and voucher=$2", [
      a.branch,
      voucher,
    ])
  ).rows[0];
  if (old) {
    requireState(
      Number(old.amount) === expected && old.recipient === recipient,
    );
    return;
  }
  const entries = (
    await q.query(
      "select * from desk.partner_entry where branch=$1 and payout is null order by order_id,kind for update",
      [a.branch],
    )
  ).rows;
  requireState(entries.reduce((s, l) => s + Number(l.amount), 0) === expected);
  const id = randomUUID();
  await q.query(
    "insert into desk.payout(id,branch,amount,recipient,voucher,actor) values($1,$2,$3,$4,$5,$6)",
    [id, a.branch, expected, recipient, voucher, a.id],
  );
  for (const e of entries)
    await q.query(
      "update desk.partner_entry set payout=$3 where order_id=$1 and kind=$2",
      [e.order_id, e.kind, id],
    );
}
export async function returnStep(q: Tx, a: Row, o: Row, d: Row) {
  const staff = a.role === "admin" && a.branch === o.branch;
  const r = (
    await q.query(
      "select * from desk.return_case where order_id=$1 for update",
      [o.id],
    )
  ).rows[0];
  if (d.step === "request") {
    requireState(
      !r &&
        (o.patient === a.id || staff || o.rider === a.id) &&
        ["picked", "delivered"].includes(o.status),
    );
    await q.query(
      "insert into desk.return_case(order_id,stage,reason,opened) values($1,'requested',$2,$3)",
      [o.id, note.parse(d.reason), Date.now()],
    );
    return;
  }
  requireState(r);
  const next = z
    .enum(["approved", "declined", "collected", "quarantined", "closed"])
    .parse(d.step);
  if (next === "collected")
    requireState(r.stage === "approved" && o.rider === a.id);
  else if (next === "approved" || next === "declined")
    requireState(staff && r.stage === "requested");
  else if (next === "quarantined")
    requireState(staff && r.stage === "collected");
  else {
    requireState(staff && a.finance && r.stage === "quarantined");
    const refund = o.status === "delivered" ? o.subtotal : 0,
      ref = note.parse(d.reference);
    await q.query(
      "update desk.return_case set refund=$2,reference=$3 where order_id=$1",
      [o.id, refund, ref],
    );
    if (refund)
      await q.query(
        "insert into desk.partner_entry(order_id,kind,branch,amount) values($1,'refund',$2,$3)",
        [o.id, o.branch, -refund],
      );
    if (o.status === "picked")
      await q.query("update desk.orders set status='returned' where id=$1", [
        o.id,
      ]);
  }
  await q.query("update desk.return_case set stage=$2 where order_id=$1", [
    o.id,
    next,
  ]);
}
