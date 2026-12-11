import { chromium } from "@playwright/test";
import assert from "node:assert/strict";
const origin = process.env.APP_ORIGIN || "http://127.0.0.1:3070";
const browser = await chromium.launch({ channel: "chrome", headless: true });
try {
  for (const bn of [false, true]) {
    const context = await browser.newContext({
      viewport: { width: 390, height: 844 },
    });
    const p = await context.newPage();
    p.setDefaultTimeout(12000);
    const t = (a, b) => (bn ? b : a);
    const btn = (a, b) => p.getByRole("button", { name: t(a, b), exact: true });
    const click = (a, b) => btn(a, b).click();
    const label = (a, b) => p.getByLabel(t(a, b), { exact: true });
    const open = () => click("Open workspace", "কর্মক্ষেত্র খুলুন");
    const state = async () =>
      (await context.request.get(origin + "/api/desk")).json();
    async function role(n, second = false) {
      await click("Workspaces", "কর্মক্ষেত্র");
      await p.locator(".role").nth(n).click();
      if (second)
        await click("Open alternate rider inbox", "অন্য রাইডারের ইনবক্স খুলুন");
      else await open();
    }
    async function expand(en, bd) {
      const el = p
        .locator("summary")
        .filter({ hasText: t(en, bd) })
        .first();
      if (!(await el.evaluate((n) => n.parentElement.open))) await el.click();
    }
    const status = (en, bd) =>
      p.getByText(t(en, bd), { exact: true }).first().waitFor();
    await p.goto(origin);
    if (bn) await p.getByRole("button", { name: "বাংলা", exact: true }).click();
    await open();
    await p
      .locator("article.product")
      .filter({ has: p.getByText("Napa", { exact: true }) })
      .getByRole("button")
      .click();
    await click("Review basket", "ব্যাগ দেখুন");
    await label(
      "Delivery address and landmark",
      "ডেলিভারি ঠিকানা ও ল্যান্ডমার্ক",
    ).fill(t("House 12, Dhaka", "বাড়ি ১২, ঢাকা"));
    await click("Check price and arrival", "মূল্য ও সময় দেখুন");
    await click("Confirm cash order", "নগদ অর্ডার নিশ্চিত করুন");
    await status("Finding a rider", "রাইডার খোঁজা হচ্ছে");
    const order = (await state()).orders[0],
      total = (order.subtotal + order.fee) / 100;
    await role(1);
    await click("Decline", "প্রত্যাখ্যান");
    await role(1, true);
    await click("Accept", "গ্রহণ");
    await click("Send demo GPS sample", "ডেমো অবস্থান পাঠান");
    await status("Live rider position", "রাইডারের লাইভ অবস্থান");
    await click("Confirm pickup", "পিকআপ নিশ্চিত করুন");
    await p
      .getByPlaceholder(t("Cash collected ৳", "সংগৃহীত নগদ ৳"))
      .fill(String(total));
    await click("Complete delivery", "ডেলিভারি সম্পন্ন করুন");
    await status("Delivered", "পৌঁছে গেছে");
    await role(2);
    await p
      .getByRole("button", {
        name: new RegExp(t("Record cash remittance", "নগদ জমা নিশ্চিত করুন")),
      })
      .click();
    await expand("Partner cash payouts", "অংশীদারের নগদ পরিশোধ");
    await label("Pharmacy cash recipient", "ফার্মেসির নগদ গ্রহণকারী").fill(
      "Demo Pharmacy",
    );
    await label(
      "Signed cash voucher reference",
      "স্বাক্ষরিত নগদ ভাউচার নম্বর",
    ).fill("COD-TEST-01");
    await click("Record completed cash payout", "সম্পন্ন নগদ পরিশোধ নথিভুক্ত করুন");
    await p.getByText(/COD-TEST-01 · Demo Pharmacy/).waitFor();
    await expand("Batch recalls", "ব্যাচ প্রত্যাহার");
    await p.locator("details select").first().selectOption(
      order.items[0].id,
    );
    await label("Recall notice", "প্রত্যাহার বার্তা").fill(
      t("Batch quality review", "ব্যাচের মান যাচাই"),
    );
    await click(
      "Freeze stock and notify affected orders",
      "মজুত বন্ধ ও সংশ্লিষ্ট অর্ডারকে জানান",
    );
    await p
      .getByRole("alert")
      .filter({ hasText: t("Medicine recall", "ওষুধ প্রত্যাহার") })
      .waitFor();
    await role(0);
    await click("My orders", "আমার অর্ডার");
    await expand("Return and refund", "পণ্য ও অর্থ ফেরত");
    await label("Return reason", "ফেরতের কারণ").fill(
      t("Recalled batch", "প্রত্যাহৃত ব্যাচ"),
    );
    await click("Request return", "ফেরতের অনুরোধ করুন");
    await status("Requested", "অনুরোধ করা হয়েছে");
    await role(2);
    await expand("Return and refund", "পণ্য ও অর্থ ফেরত");
    await click("Approve return", "ফেরত অনুমোদন করুন");
    await status("Approved", "অনুমোদিত");
    await role(1, true);
    await expand("Return and refund", "পণ্য ও অর্থ ফেরত");
    await click("Confirm return collection", "ফেরত সংগ্রহ নিশ্চিত করুন");
    await status("Collected", "সংগৃহীত");
    await role(2);
    await expand("Return and refund", "পণ্য ও অর্থ ফেরত");
    await click("Receive into quarantine", "আলাদা সংরক্ষণে গ্রহণ করুন");
    await label(
      "Refund or handback voucher",
      "অর্থ ফেরত বা হস্তান্তর ভাউচার",
    ).fill("REF-TEST-01");
    await click("Record handback and close", "হস্তান্তর নথিভুক্ত করে সমাপ্ত করুন");
    await status("Closed", "সম্পন্ন");
    const s = await state();
    assert.equal(s.operations.entries.length, 1);
    assert.equal(Number(s.operations.entries[0].amount), -order.subtotal);
    assert.equal(s.operations.payouts.length, 1);
    assert.equal(
      s.products.some((product) => product.id === order.items[0].id),
      false,
    );
    await context.close();
    console.log(
      "PASS " +
        (bn ? "Bangla" : "English") +
        " mobile checkout, fallback, live GPS, COD, payout, batch recall, reverse pickup, quarantine and refund adjustment",
    );
  }
} finally {
  await browser.close();
}
