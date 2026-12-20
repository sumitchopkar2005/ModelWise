import { ImageResponse } from "next/og";
import { getReport } from "@/lib/db/repository";
import { reportIdSchema } from "@/lib/validation/schemas";

export const runtime = "nodejs";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const parsed = reportIdSchema.safeParse(id);
  if (!parsed.success) {
    return new Response("Invalid report id", { status: 400 });
  }
  const stored = await getReport(parsed.data);
  if (!stored) {
    return new Response("Report not found", { status: 404 });
  }

  const savings = stored.report.totals.totalMonthlySavingsMicros / 1_000_000;
  const baseline = stored.report.totals.baselineMonthlyMicros / 1_000_000;
  const optimized = stored.report.totals.optimizedMonthlyMicros / 1_000_000;

  return new ImageResponse(
    (
      <div
        style={{
          width: "1200px",
          height: "630px",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "64px",
          background: "#F8FAFC",
          color: "#101828",
          fontFamily: "Inter, system-ui, sans-serif",
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div style={{ fontSize: 34, fontWeight: 700 }}>ModelWise</div>
          <div style={{ fontSize: 20, color: "#475467" }}>by Meterline</div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          <div style={{ fontSize: 26, color: "#475467" }}>Estimated monthly savings</div>
          <div style={{ fontSize: 96, fontWeight: 800, color: "#16A34A" }}>
            ${savings.toLocaleString("en-US", { maximumFractionDigits: 0 })}
          </div>
          <div style={{ fontSize: 24, color: "#475467" }}>
            From ${baseline.toLocaleString("en-US", { maximumFractionDigits: 0 })} to ${optimized.toLocaleString("en-US", { maximumFractionDigits: 0 })} per month
          </div>
        </div>
        <div style={{ fontSize: 18, color: "#667085" }}>Smarter models. Lower AI costs.</div>
      </div>
    ),
    { width: 1200, height: 630 },
  );
}
