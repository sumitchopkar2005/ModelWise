import Link from "next/link";

export function SiteFooter() {
  return (
    <footer className="no-print border-t border-[#d8d2c4] bg-[#171815] text-[#f6f3ec]">
      <div className="mx-auto max-w-[1240px] px-5 py-14 sm:px-8">
        <div className="grid gap-12 border-b border-white/15 pb-12 lg:grid-cols-[1.2fr_2fr]">
          <div>
            <div className="flex items-center gap-3">
              <span className="flex h-9 w-9 items-center justify-center bg-[#f6f3ec] text-[#171815]">
                <svg width="20" height="20" viewBox="0 0 20 20" fill="none" aria-hidden="true">
                  <path d="M2 14.5L6.4 8.2L10.2 12L14.1 4.5L18 10.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                  <circle cx="14.1" cy="4.5" r="1.5" fill="currentColor" />
                </svg>
              </span>
              <span className="font-display text-2xl">ModelWise</span>
            </div>
            <p className="mt-5 max-w-sm text-sm leading-relaxed text-[#c9c5b9]">
              LLM cost intelligence for teams that need defensible numbers. Verified pricing.
              Deterministic modeling. No black-box estimates.
            </p>
            <p className="mt-6 text-xs uppercase tracking-[0.18em] text-[#8d8b81]">A Meterline product</p>
          </div>

          <div className="grid gap-8 sm:grid-cols-3">
            <div>
              <h4 className="eyebrow text-[#8d8b81]">Analyze</h4>
              <ul className="mt-4 space-y-2.5 text-sm text-[#e8e3d7]">
                <li><Link className="hover:text-white" href="/analyze">Workload analyzer</Link></li>
                <li><Link className="hover:text-white" href="/import">CSV import</Link></li>
                <li><Link className="hover:text-white" href="/spot-check">Live spot-check</Link></li>
                <li><Link className="hover:text-white" href="/report/sample">Sample report</Link></li>
              </ul>
            </div>
            <div>
              <h4 className="eyebrow text-[#8d8b81]">Research</h4>
              <ul className="mt-4 space-y-2.5 text-sm text-[#e8e3d7]">
                <li><Link className="hover:text-white" href="/models">Model catalog</Link></li>
                <li><Link className="hover:text-white" href="/compare">Side-by-side compare</Link></li>
                <li><Link className="hover:text-white" href="/methodology">Methodology</Link></li>
                <li><Link className="hover:text-white" href="/sources">Pricing sources</Link></li>
              </ul>
            </div>
            <div>
              <h4 className="eyebrow text-[#8d8b81]">Company</h4>
              <ul className="mt-4 space-y-2.5 text-sm text-[#e8e3d7]">
                <li><Link className="hover:text-white" href="/contact">Consultation</Link></li>
                <li><Link className="hover:text-white" href="/widget">Embed widget</Link></li>
                <li><Link className="hover:text-white" href="/privacy">Privacy</Link></li>
                <li><Link className="hover:text-white" href="/terms">Terms</Link></li>
              </ul>
            </div>
          </div>
        </div>
        <div className="flex flex-col gap-3 pt-6 text-xs text-[#8d8b81] sm:flex-row sm:items-center sm:justify-between">
          <p>© {new Date().getFullYear()} Meterline. ModelWise is a planning tool, not a provider quote.</p>
          <p>Prices are list prices. Savings are estimates and require validation.</p>
        </div>
      </div>
    </footer>
  );
}
