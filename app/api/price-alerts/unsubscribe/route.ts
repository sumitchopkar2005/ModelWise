import { NextRequest, NextResponse } from "next/server";
import { getPriceAlertByToken, updatePriceAlert } from "@/lib/db/repository";

export const runtime = "nodejs";

function htmlPage(title: string, message: string, status = 200) {
  const body = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title></head>
<body style="margin:0;background:#f6f3ec;color:#171815;font-family:'Segoe UI',system-ui,sans-serif;display:flex;min-height:100vh;align-items:center;justify-content:center;padding:24px;">
<main style="max-width:480px;border:1px solid #d8d2c4;background:#fffdf8;padding:32px;">
<p style="font-size:11px;letter-spacing:.16em;text-transform:uppercase;color:#1d4d3f;margin:0 0 12px;">ModelWise price alerts</p>
<h1 style="font-size:28px;font-weight:500;margin:0 0 12px;">${title}</h1>
<p style="font-size:14px;line-height:1.6;color:#4e5049;margin:0 0 24px;">${message}</p>
<a href="/" style="color:#1d4d3f;font-size:13px;font-weight:600;">Return to ModelWise</a>
</main></body></html>`;
  return new NextResponse(body, { status, headers: { "Content-Type": "text/html; charset=utf-8" } });
}

export async function GET(request: NextRequest) {
  const token = request.nextUrl.searchParams.get("token");
  if (!token || token.length < 10) {
    return htmlPage("Invalid link", "This unsubscribe link is not valid.", 400);
  }
  const alert = await getPriceAlertByToken(token);
  if (!alert) {
    return htmlPage("Subscription not found", "We could not find a price alert subscription for this link.", 404);
  }
  await updatePriceAlert(alert.id, { active: false });
  return htmlPage("You are unsubscribed", "You will no longer receive ModelWise price-change emails for this report.");
}
