import { test, expect } from "@playwright/test";

test("sample report redirect reaches the rendered report", async ({ page }) => {
  await page.goto("/report/sample", { waitUntil: "networkidle" });
  await expect(page).toHaveURL(/\/report\/[^/]+$/);
  await expect(page.getByText("Cost report").first()).toBeVisible();
  await expect(page.getByText("Per-workload breakdown")).toBeVisible();
});

test("manual preset journey analyzes a workload and renders a shareable report", async ({ page }) => {
  await page.goto("/analyze", { waitUntil: "networkidle" });
  await page.getByRole("button", { name: /Use chatbot template/i }).click();
  await expect(page.getByText(/baseline/i).first()).toBeVisible();
  await page.getByRole("button", { name: /Analyze workloads/i }).click();
  await expect(page).toHaveURL(/\/report\/[^/]+$/, { timeout: 30_000 });
  await expect(page.getByText("Per-workload breakdown")).toBeVisible();
  await expect(page.getByText("Customer support chatbot").first()).toBeVisible();
});

test("workloads persist in local storage after reload", async ({ page }) => {
  await page.goto("/analyze", { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Add workload" }).click();
  await expect(page.locator('input[placeholder="Workload name"]')).toHaveValue("New workload");
  await page.reload({ waitUntil: "networkidle" });
  await expect(page.locator('input[placeholder="Workload name"]')).toHaveValue("New workload");
});

test("usage CSV import validates and hands off to the analyzer", async ({ page }) => {
  await page.goto("/import", { waitUntil: "networkidle" });
  const csv = "model,input_tokens,output_tokens,requests\ngpt-5.2,100000,20000,10\n";
  await page.locator('input[type="file"]').setInputFiles({
    name: "usage.csv",
    mimeType: "text/csv",
    buffer: Buffer.from(csv),
  });
  await expect(page.getByText(/workload ready/i)).toBeVisible();
  await expect(page.getByText("GPT-5.2", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: /Use imported workloads/i }).click();
  await expect(page).toHaveURL(/\/analyze$/);
  await expect(page.locator('input[placeholder="Workload name"]')).toHaveValue("gpt-5.2 imported usage");
});

test("model explorer filters and comparison table work", async ({ page }) => {
  await page.goto("/models", { waitUntil: "networkidle" });
  await expect(page.getByText(/model/i).first()).toBeVisible();
  await page.getByLabel("Filter by provider").selectOption("openai");
  await expect(page.getByText("GPT-5.2").first()).toBeVisible();

  await page.goto("/compare", { waitUntil: "networkidle" });
  await page.getByRole("button", { name: /Claude Haiku 5.5/ }).first().click();
  await page.getByRole("button", { name: /GPT-5.4 mini/ }).first().click();
  await expect(page.getByText("Est. monthly cost")).toBeVisible();
  await expect(page.getByText("Lowest cost").first()).toBeVisible();
});

test("PDF export returns a genuine PDF file", async ({ request }) => {
  const sample = await request.get("/report/sample", { maxRedirects: 0 });
  expect(sample.status()).toBe(307);
  const location = sample.headers()["location"];
  expect(location).toBeTruthy();
  const id = new URL(location!, "http://127.0.0.1:4317").pathname.split("/").pop();
  const pdf = await request.get(`/api/reports/${id}/pdf`);
  expect(pdf.status()).toBe(200);
  expect(pdf.headers()["content-type"]).toContain("application/pdf");
  const body = await pdf.body();
  expect(body.subarray(0, 5).toString()).toBe("%PDF-");
});

test("embed widget page and calculator frame render", async ({ page }) => {
  await page.goto("/widget", { waitUntil: "networkidle" });
  await expect(page.getByText("Integration snippet")).toBeVisible();
  const frame = page.frameLocator('iframe[title="ModelWise calculator preview"]');
  await expect(frame.getByText("Estimated monthly cost")).toBeVisible();

  await page.goto("/embed/calculator", { waitUntil: "networkidle" });
  await expect(page.getByText("Estimated monthly cost")).toBeVisible();
  await expect(page.getByText(/Run a full workload analysis/i)).toBeVisible();
});

test("admin analytics rejects unauthenticated requests", async ({ request }) => {
  const response = await request.get("/api/admin/analytics");
  expect(response.status()).toBe(401);
  const json = await response.json();
  expect(json.error).toMatch(/unauthorized/i);
});

test("price-alert cron endpoint is available in development", async ({ request }) => {
  const response = await request.post("/api/cron/price-alerts");
  expect([200, 401]).toContain(response.status());
  if (response.status() === 200) {
    const json = await response.json();
    expect(json.success).toBe(true);
    expect(typeof json.checked).toBe("number");
  }
});

test("spot-check page exposes model and prompt controls", async ({ page }) => {
  await page.goto("/spot-check", { waitUntil: "networkidle" });
  await expect(page.getByLabel("Model", { exact: true })).toBeVisible();
  await expect(page.getByLabel("Prompt")).toBeVisible();
  await expect(page.getByRole("button", { name: /Run spot-check/i })).toBeDisabled();
});
