import Link from "next/link";
import { ArrowRight } from "lucide-react";

const stages = [
  { n: "01", title: "Baseline", body: "Price the current model at standard on-demand list rates using monthly requests, average input tokens, and average output tokens." },
  { n: "02", title: "Model replacement", body: "Exclude models that fail the task quality floor, context window, or output limit. Pick the cheapest remaining eligible model." },
  { n: "03", title: "Routing", body: "For good-enough workloads, move a conservative share of easy traffic to the cheapest economy-tier candidate." },
  { n: "04", title: "Prompt caching", body: "Reprice the declared repeated prefix at the provider's cache read and write rates with an 85% hit assumption." },
  { n: "05", title: "Batch processing", body: "Reprice the declared batch-eligible share at provider batch rates. Non-stacking rules are respected." },
  { n: "06", title: "Committed use", body: "Apply a hypothetical 20% Meterline discount to remaining modeled spend as a clearly labeled scenario." },
];

export default function MethodologyPage() {
  return (
    <div>
      <section className="border-b border-[#d8d2c4] bg-[#fffdf8]">
        <div className="mx-auto max-w-[1240px] px-5 py-12 sm:px-8 sm:py-16">
          <p className="eyebrow">Methodology</p>
          <h1 className="mt-4 max-w-3xl font-display text-4xl leading-tight text-[#171815] sm:text-5xl">
            Deterministic math. Explicit assumptions. No hidden model magic.
          </h1>
          <p className="mt-5 max-w-2xl text-base leading-relaxed text-[#4e5049]">
            ModelWise uses ordinary code for every cost calculation and recommendation. AI is used only, optionally,
            to turn a plain-English description into editable workload fields.
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-[1240px] px-5 py-14 sm:px-8">
        <div className="grid gap-10 lg:grid-cols-[0.75fr_1.25fr]">
          <div>
            <p className="eyebrow-muted">The stack of savings</p>
            <h2 className="mt-3 font-display text-3xl leading-tight text-[#171815]">Applied in a fixed order so discounts never double-count.</h2>
            <p className="mt-4 text-sm leading-relaxed text-[#5c5e56]">
              Incremental savings telescope exactly: the sum of each stage equals baseline monthly cost minus final
              optimized monthly cost. If the math is off by even one micro-dollar, the test suite fails.
            </p>
            <Link href="/analyze" className="mt-6 inline-flex items-center gap-1.5 text-sm font-semibold text-[#1d4d3f] link-underline">
              Put it to work on your workload <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
          <ol className="divide-y divide-[#d8d2c4] border-y border-[#d8d2c4]">
            {stages.map((stage) => (
              <li key={stage.n} className="grid grid-cols-[44px_1fr] gap-4 py-5">
                <span className="font-data text-xs text-[#1d4d3f]">{stage.n}</span>
                <div>
                  <h3 className="font-display text-xl text-[#171815]">{stage.title}</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-[#5c5e56]">{stage.body}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="border-t border-[#d8d2c4] bg-[#fffdf8]">
        <div className="mx-auto grid max-w-[1240px] gap-px bg-[#d8d2c4] px-5 sm:px-8 md:grid-cols-3">
          {[
            ["Quality gates", "Task tier, context length, max output, caching, and batch support are checked before price."],
            ["Visible limitations", "Every workload and every report lists what was excluded or assumed."],
            ["Source discipline", "Prices link to provider pages and carry a verification date."],
          ].map(([title, body]) => (
            <div key={title} className="bg-[#fffdf8] px-6 py-8">
              <h2 className="font-display text-xl text-[#171815]">{title}</h2>
              <p className="mt-2 text-sm leading-relaxed text-[#5c5e56]">{body}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
