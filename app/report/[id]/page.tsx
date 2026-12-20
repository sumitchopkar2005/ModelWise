import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getReport } from "@/lib/db/repository";
import { ReportDashboard } from "@/components/report/report-dashboard";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const stored = await getReport(id);
  if (!stored) return { title: "Report not found — ModelWise" };
  const savings = stored.report.totals.totalMonthlySavingsMicros / 1_000_000;
  return {
    title: `ModelWise report: ${new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(savings)} monthly savings`,
    description: "LLM cost optimization report by ModelWise.",
    openGraph: {
      title: "ModelWise LLM cost report",
      description: `Estimated monthly savings: ${new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(savings)}`,
      images: [`/api/og/${id}`],
      type: "website",
    },
    twitter: {
      card: "summary_large_image",
      images: [`/api/og/${id}`],
    },
  };
}

export default async function ReportPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const stored = await getReport(id);
  if (!stored) notFound();
  return <ReportDashboard stored={stored} />;
}
