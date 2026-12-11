import { chromium } from "@playwright/test";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "chrome", headless: true });
try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await page.goto(process.env.APP_ORIGIN || "http://127.0.0.1:3070");
  await page
    .getByRole("button", { name: "Open workspace", exact: true })
    .click();
  await page.getByRole("heading", { name: "Medicine catalog" }).waitFor();
  await page
    .getByPlaceholder("Search brand, generic or manufacturer")
    .fill("Napa");
  await page.getByRole("button", { name: "Add", exact: true }).first().click();
  await page.getByRole("button", { name: "Review basket" }).click();
  await page
    .getByPlaceholder("House, road, area, district")
    .fill("House 12, Dhanmondi");
  await page.getByRole("button", { name: "Check price and arrival" }).click();
  await page.getByRole("button", { name: "Confirm cash order" }).click();
  await page.getByText("Finding a rider", { exact: true }).waitFor();
  await page.getByRole("button", { name: "বাংলা", exact: true }).click();
  await page.getByRole("heading", { name: "রোগীর কর্মক্ষেত্র" }).waitFor();
  assert(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  );
  console.log("PASS: mobile browser checkout and Bangla workspace");
} finally {
  await browser.close();
}
