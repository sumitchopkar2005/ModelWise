import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";

const base = process.env.BASE_URL || "http://127.0.0.1:58163";
const outDir = path.resolve("docs/screenshots");
fs.mkdirSync(outDir, { recursive: true });

const pages = [
  ["landing", "/"],
  ["analyze", "/analyze"],
  ["models", "/models"],
  ["compare", "/compare"],
  ["methodology", "/methodology"],
  ["sources", "/sources"],
  ["import", "/import"],
  ["spot-check", "/spot-check"],
  ["widget", "/widget"],
  ["contact", "/contact"],
  ["admin", "/admin"],
];

const viewports = [
  ["desktop", { width: 1440, height: 1000 }],
  ["tablet", { width: 820, height: 1100 }],
  ["mobile", { width: 390, height: 844 }],
];

const browser = await chromium.launch();
const results = [];
for (const [vpName, viewport] of viewports) {
  const context = await browser.newContext({ viewport });
  const page = await context.newPage();
  const errors = [];
  page.on("console", (msg) => { if (msg.type() === "error") errors.push(msg.text()); });
  page.on("pageerror", (err) => errors.push(err.message));
  for (const [name, route] of pages) {
    errors.length = 0;
    const response = await page.goto(`${base}${route}`, { waitUntil: "networkidle" }).catch(() => null);
    const status = response?.status() ?? 0;
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 2);
    if (vpName === "desktop") {
      await page.screenshot({ path: path.join(outDir, `${name}-desktop.png`), fullPage: true });
    }
    if (vpName === "mobile" && ["landing", "analyze", "models"].includes(name)) {
      await page.screenshot({ path: path.join(outDir, `${name}-mobile.png`), fullPage: true });
    }
    const filteredErrors = name === "admin" ? errors.filter((message) => !message.includes("401")) : errors;
    results.push({ vp: vpName, name, status, overflow, errors: [...filteredErrors] });
  }
  await context.close();
}

// Sample report redirect check
const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
const page = await context.newPage();
const resp = await page.goto(`${base}/report/sample`, { waitUntil: "networkidle" });
await page.waitForTimeout(500);
const sampleOk = page.url().includes("/report/") && (await page.locator("text=Cost report").count()) > 0;
await page.screenshot({ path: path.join(outDir, "report-desktop.png"), fullPage: true });
results.push({ vp: "desktop", name: "report-sample", status: resp?.status() ?? 0, overflow: false, errors: sampleOk ? [] : ["sample report did not render"], finalUrl: page.url() });
await context.close();

await browser.close();
console.log(JSON.stringify(results, null, 2));
const failed = results.filter((r) => r.status >= 400 || r.overflow || r.errors.length > 0);
if (failed.length) {
  console.error(`FAILURES: ${failed.length}`);
  process.exitCode = 1;
}
