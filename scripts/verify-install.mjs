import { chromium } from "@playwright/test";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "chrome" });
try {
  const page = await browser.newPage({
    viewport: { width: 320, height: 720 },
    isMobile: true,
    hasTouch: true,
  });
  await page.goto("http://127.0.0.1:3070");
  await page.getByRole("button", { name: "Sign up", exact: true }).click();
  assert.equal(
    await page
      .getByRole("button", { name: "Sign up", exact: true })
      .getAttribute("aria-pressed"),
    "true",
  );
  await page.evaluate(() => navigator.serviceWorker.ready);
  const manifest = await (
    await page.request.get("http://127.0.0.1:3070/manifest.webmanifest")
  ).json();
  assert.equal(manifest.display, "standalone");
  for (const icon of manifest.icons)
    assert((await page.request.get(new URL(icon.src, page.url()).href)).ok());
  assert(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  );
  await page.context().setOffline(true);
  await page.reload();
  await page.getByText("Reconnect to continue.").waitFor();
  console.log(
    "PASS: 320px account screen, manifest, icons, service worker and offline message",
  );
} finally {
  await browser.close();
}
