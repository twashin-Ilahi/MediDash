"use client";
import { useState } from "react";
type Row = Record<string, any>;
type Props = { bn: boolean; run: (cmd: string, data: Row) => Promise<void> };
export function BranchOperations({
  bn,
  data,
  run,
  finance,
}: { data: Row; finance: boolean } & Props) {
  const t = (a: string, b: string) => (bn ? b : a);
  const [product, P] = useState(""),
    [reason, R] = useState(""),
    [recipient, N] = useState(""),
    [voucher, V] = useState("");
  const balance = (data.entries || []).reduce(
    (s: number, e: Row) => s + Number(e.amount),
    0,
  );
  const money = (n: number) =>
    "৳" +
    (n / 100).toLocaleString(bn ? "bn-BD" : "en-BD", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
  return (
    <>
      <details className="order">
        <summary>{t("Batch recalls", "ব্যাচ প্রত্যাহার")}</summary>
        <label>
          {t("Medicine and batch", "ওষুধ ও ব্যাচ")}
          <select value={product} onChange={(e) => P(e.target.value)}>
            <option value="">{t("Select a batch", "ব্যাচ নির্বাচন করুন")}</option>
            {(data.stock || [])
              .filter((p: Row) => !p.recalled)
              .map((p: Row) => (
                <option key={p.id} value={p.id}>
                  {p.name} · {p.form} ·{" "}
                  {p.lot || t("All untraced units", "সব অচিহ্নিত ইউনিট")}
                </option>
              ))}
          </select>
        </label>
        <label>
          {t("Recall notice", "প্রত্যাহার বার্তা")}
          <input value={reason} onChange={(e) => R(e.target.value)} />
        </label>
        <button
          disabled={!product || reason.trim().length < 3}
          onClick={() => run("recall", { product, reason })}
        >
          {t(
            "Freeze stock and notify affected orders",
            "মজুত বন্ধ ও সংশ্লিষ্ট অর্ডারকে জানান",
          )}
        </button>
      </details>
      {finance && (
        <details className="order">
          <summary>{t("Partner cash payouts", "অংশীদারের নগদ পরিশোধ")}</summary>
          <h3>
            {t("Unpaid balance", "অপরিশোধিত পাওনা")} · {money(balance)}
          </h3>
          {(data.entries || []).map((e: Row) => (
            <p key={e.order_id + e.kind}>
              MD-{e.order_id.slice(0, 8)} ·{" "}
              {e.kind === "sale" ? t("Sale", "বিক্রয়") : t("Refund", "ফেরত")} ·{" "}
              {money(Number(e.amount))}
            </p>
          ))}
          <label>
            {t("Pharmacy cash recipient", "ফার্মেসির নগদ গ্রহণকারী")}
            <input value={recipient} onChange={(e) => N(e.target.value)} />
          </label>
          <label>
            {t("Signed cash voucher reference", "স্বাক্ষরিত নগদ ভাউচার নম্বর")}
            <input value={voucher} onChange={(e) => V(e.target.value)} />
          </label>
          <button
            disabled={
              balance <= 0 ||
              Math.min(voucher.trim().length, recipient.trim().length) < 3
            }
            onClick={() =>
              run("payout", { amount: balance, recipient, voucher })
            }
          >
            {t("Record completed cash payout", "সম্পন্ন নগদ পরিশোধ নথিভুক্ত করুন")}
          </button>
          {(data.payouts || []).map((p: Row) => (
            <p key={p.id}>
              {p.voucher} · {p.recipient} · {money(Number(p.amount))}
            </p>
          ))}
        </details>
      )}
    </>
  );
}
const stages: Record<string, [string, string]> = {
  requested: ["Requested", "অনুরোধ করা হয়েছে"],
  approved: ["Approved", "অনুমোদিত"],
  declined: ["Declined", "প্রত্যাখ্যাত"],
  collected: ["Collected", "সংগৃহীত"],
  quarantined: ["Quarantined", "আলাদা সংরক্ষিত"],
  closed: ["Closed", "সম্পন্ন"],
};
export function ReturnPanel({
  bn,
  o,
  role,
  finance,
  run,
}: { o: Row; role: string; finance: boolean } & Props) {
  const [reason, R] = useState(""),
    [reference, V] = useState("");
  const t = (a: string, b: string) => (bn ? b : a),
    stage = o.return_case?.stage,
    staff = role === "admin",
    step = (s: string) =>
      run("return", { id: o.id, step: s, reason, reference });
  if (!stage && !["delivered", "picked"].includes(o.status)) return null;
  return (
    <details>
      <summary>{t("Return and refund", "পণ্য ও অর্থ ফেরত")}</summary>
      {stage && <p>{stages[stage]?.[bn ? 1 : 0]}</p>}
      {!stage && (
        <>
          <label>
            {t("Return reason", "ফেরতের কারণ")}
            <input value={reason} onChange={(e) => R(e.target.value)} />
          </label>
          <button
            disabled={reason.trim().length < 3}
            onClick={() => step("request")}
          >
            {t("Request return", "ফেরতের অনুরোধ করুন")}
          </button>
        </>
      )}
      {stage === "requested" && staff && (
        <>
          <button onClick={() => step("approved")}>
            {t("Approve return", "ফেরত অনুমোদন করুন")}
          </button>
          <button onClick={() => step("declined")}>
            {t("Decline return", "ফেরত প্রত্যাখ্যান করুন")}
          </button>
        </>
      )}
      {stage === "approved" && role === "rider" && (
        <button onClick={() => step("collected")}>
          {t("Confirm return collection", "ফেরত সংগ্রহ নিশ্চিত করুন")}
        </button>
      )}
      {stage === "collected" && staff && (
        <button onClick={() => step("quarantined")}>
          {t("Receive into quarantine", "আলাদা সংরক্ষণে গ্রহণ করুন")}
        </button>
      )}
      {stage === "quarantined" && finance && (
        <>
          <p>
            {t("Cash refund due", "ফেরতযোগ্য নগদ")} · ৳
            {((o.status === "delivered" ? o.subtotal : 0) / 100).toFixed(2)}
          </p>
          <label>
            {t("Refund or handback voucher", "অর্থ ফেরত বা হস্তান্তর ভাউচার")}
            <input value={reference} onChange={(e) => V(e.target.value)} />
          </label>
          <button
            disabled={reference.trim().length < 3}
            onClick={() => step("closed")}
          >
            {t("Record handback and close", "হস্তান্তর নথিভুক্ত করে সমাপ্ত করুন")}
          </button>
        </>
      )}
    </details>
  );
}
