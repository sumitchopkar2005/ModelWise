import { NextRequest, NextResponse } from "next/server";
import { getReport } from "@/lib/db/repository";
import { reportIdSchema } from "@/lib/validation/schemas";
import { formatMicros } from "@/lib/utils";

export const runtime = "nodejs";

function pdfEscape(value: string): string {
  return value.replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");
}

export async function GET(_request: NextRequest, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const parsed = reportIdSchema.safeParse(id);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid report identifier." }, { status: 400 });
  }
  const stored = await getReport(parsed.data);
  if (!stored) {
    return NextResponse.json({ error: "Report not found." }, { status: 404 });
  }
  const report = stored.report;
  const lines: string[] = [];
  lines.push("ModelWise LLM Cost Report");
  lines.push(`Created: ${stored.createdAt}`);
  lines.push(`Current monthly: ${formatMicros(report.totals.baselineMonthlyMicros)}`);
  lines.push(`Optimized monthly: ${formatMicros(report.totals.optimizedMonthlyMicros)}`);
  lines.push(`Monthly savings: ${formatMicros(report.totals.totalMonthlySavingsMicros)}`);
  lines.push(`Annual savings: ${formatMicros(report.totals.totalAnnualSavingsMicros)}`);
  lines.push("");
  lines.push("Per-workload results:");
  for (const workload of report.workloads) {
    lines.push(`${workload.name}: ${workload.currentModelName} -> ${workload.selectedModelName}`);
    lines.push(`  Current: ${formatMicros(workload.currentMonthlyMicros)} | Optimized: ${formatMicros(workload.finalMonthlyMicros)} | Savings: ${formatMicros(workload.monthlySavingsMicros)}`);
  }
  lines.push("");
  lines.push("Assumptions:");
  for (const assumption of report.assumptions) {
    lines.push(`- ${assumption.title}: ${assumption.detail}`);
  }
  lines.push("");
  lines.push("Limitations:");
  for (const limitation of report.limitations) {
    lines.push(`- ${limitation}`);
  }

  const content = lines
    .map((line, index) => `BT /F1 10 Tf 50 ${760 - index * 14} Td (${pdfEscape(line)}) Tj ET`)
    .join("\n");
  const pdf = `%PDF-1.4
1 0 obj
<< /Type /Catalog /Pages 2 0 R >>
endobj
2 0 obj
<< /Type /Pages /Kids [3 0 R] /Count 1 >>
endobj
3 0 obj
<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>
endobj
4 0 obj
<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>
endobj
5 0 obj
<< /Length ${content.length} >>
stream
${content}
endstream
endobj
xref
0 6
0000000000 65535 f 
0000000009 0000000058 0000000000 n 
0000000115 0000000174 0000000000 n 
0000000231 0000000336 0000000000 n 
0000000423 0000000492 0000000000 n 
0000000549 0000000${String(549 + content.length).padStart(3, "0")} 00000 n 
trailer
<< /Size 6 /Root 1 0 R >>
startxref
${549 + content.length + 20}
%%EOF`;

  return new NextResponse(pdf, {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="modelwise-report-${id}.pdf"`,
    },
  });
}
