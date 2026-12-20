import Link from "next/link";
import { ArrowRight, Check, Minus } from "lucide-react";
import { ExampleCalculator } from "@/components/landing/example-calculator";

const providerMarks = [
  { name: "OpenAI", mark: "OA" },
  { name: "Anthropic", mark: "AN" },
  { name: "Google Gemini", mark: "GG" },
  { name: "Mistral AI", mark: "MI" },
  { name: "DeepSeek", mark: "DS" },
  { name: "Groq", mark: "GQ" },
];

const steps = [
  {
    n: "01",
    title: "Describe the work — not the invoice",
    body: "Enter requests, token shape, task type, and quality floor. Or paste a plain-English description and let AI intake draft the structure for your review.",
  },
  {
    n: "02",
    title: "Let the engine test every eligible path",
    body: "Model replacement, prompt caching, batch processing, routing, and committed-use capacity are applied in order. Nothing is double-counted.",
  },
  {
    n: "03",
    title: "Get a report you can defend",
    body: "Every number traces to a verified list price and an explicit assumption. Share it publicly without exposing lead data, or export PDF and CSV.",
  },
];

const strategies = [
  ["Model replacement", "Right-size to the least expensive model that clears your task and quality floor."],
  ["Prompt caching", "Apply provider-specific cache discounts only to the repeated prefix you declare."],
  ["Batch processing", "Model asynchronous work at batch rates, with a clear eligibility ceiling."],
  ["Intelligent routing", "Split traffic between a strong model and a cheaper fallback where quality tolerates it."],
  ["Committed-use capacity", "Model discounted committed spend as a scenario, never as a guaranteed offer."],
];

const useCases = [
  { label: "For founders", value: "Extend runway without degrading the product.", detail: "Find the real cost curve before the next fundraise or pricing decision." },
  { label: "For engineering leads", value: "Turn model choice into an engineering decision.", detail: "Compare quality floors, context limits, caching support, and unit economics in one place." },
  { label: "For finance partners", value: "Replace spreadsheet guesses with a traceable model.", detail: "Every report shows assumptions, limitations, and pricing sources." },
];

export default function LandingPage() {
  return (
    <div>
      {/* Hero */}
      <section className="paper-grid border-b border-[#d8d2c4]">
        <div className="mx-auto max-w-[1240px] px-5 pb-16 pt-12 sm:px-8 sm:pb-20 sm:pt-16">
          <div className="grid gap-12 lg:grid-cols-[1.08fr_0.92fr] lg:items-center">
            <div className="max-w-2xl">
              <div className="flex items-center gap-3">
                <span className="h-px w-8 bg-[#1d4d3f]" />
                <p className="eyebrow">LLM cost intelligence</p>
              </div>
              <h1 className="mt-6 font-display text-[2.7rem] leading-[1.04] text-[#171815] sm:text-6xl lg:text-[4.2rem]">
                Know what your AI should cost.
                <span className="mt-2 block italic text-[#1d4d3f]">Before you pay for it.</span>
              </h1>
              <p className="mt-6 max-w-xl text-base leading-relaxed text-[#4e5049] sm:text-[1.05rem]">
                ModelWise builds a defensible cost model for every AI workload you run. Verified list prices.
                Deterministic math. Clear assumptions. A report your finance and engineering teams can both sign off on.
              </p>
              <div className="mt-8 flex flex-wrap items-center gap-3">
                <Link
                  href="/analyze"
                  className="inline-flex items-center gap-2 bg-[#171815] px-5 py-3.5 text-sm font-semibold text-[#f6f3ec] transition-colors hover:bg-[#1d4d3f]"
                >
                  Analyze my LLM costs <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  href="/report/sample"
                  className="inline-flex items-center gap-2 border border-[#171815] px-5 py-3.5 text-sm font-semibold text-[#171815] transition-colors hover:bg-[#eee9df]"
                >
                  Open a sample report
                </Link>
              </div>
              <div className="mt-7 flex flex-wrap gap-x-6 gap-y-2 text-xs text-[#4e5049]">
                {["No sign-up required", "Prices with source links", "No AI in the math"].map((item) => (
                  <span key={item} className="flex items-center gap-1.5">
                    <Check className="h-3.5 w-3.5 text-[#1d4d3f]" /> {item}
                  </span>
                ))}
              </div>
            </div>
            <ExampleCalculator />
          </div>
        </div>
      </section>

      {/* Proof strip */}
      <section className="border-b border-[#d8d2c4] bg-[#fffdf8]">
        <div className="mx-auto grid max-w-[1240px] grid-cols-2 divide-x divide-[#d8d2c4] px-5 sm:grid-cols-4 sm:px-8">
          {[
            ["20", "models tracked"],
            ["6", "providers covered"],
            ["3", "optimization layers"],
            ["0", "black-box estimates"],
          ].map(([value, label]) => (
            <div key={label} className="px-4 py-7 first:pl-0">
              <p className="font-data text-3xl text-[#171815]">{value}</p>
              <p className="mt-1 text-xs uppercase tracking-[0.12em] text-[#7c7d73]">{label}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Providers */}
      <section className="border-b border-[#d8d2c4]">
        <div className="mx-auto max-w-[1240px] px-5 py-8 sm:px-8">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
            <p className="eyebrow-muted shrink-0">Coverage across the major API providers</p>
            <div className="flex flex-wrap items-center gap-x-7 gap-y-4">
              {providerMarks.map((provider) => (
                <div key={provider.name} className="flex items-center gap-2.5">
                  <span className="flex h-7 w-7 items-center justify-center border border-[#cfc8b8] bg-[#fffdf8] font-data text-[0.62rem] font-semibold text-[#171815]">
                    {provider.mark}
                  </span>
                  <span className="text-sm font-semibold text-[#2f302c]">{provider.name}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Thesis + mock dashboard */}
      <section className="border-b border-[#d8d2c4] bg-[#fffdf8]">
        <div className="mx-auto max-w-[1240px] px-5 py-20 sm:px-8 sm:py-24">
          <div className="grid gap-12 lg:grid-cols-[0.82fr_1.18fr] lg:items-center">
            <div>
              <p className="eyebrow">The real question</p>
              <h2 className="mt-4 font-display text-4xl leading-tight text-[#171815] sm:text-5xl">
                Most LLM spend is not a pricing problem.
                <span className="block italic text-[#1d4d3f]">It is a visibility problem.</span>
              </h2>
              <p className="mt-5 text-sm leading-relaxed text-[#4e5049]">
                The same workload can differ by an order of magnitude across models and operating modes. But a
                cheaper list price is not a saving if the model fails your quality bar, misses the context window,
                or cannot use caching or batch rates.
              </p>
              <div className="mt-8 space-y-4">
                {[
                  ["Quality gates first", "Models that cannot meet the task or context requirement are excluded before cost is compared."],
                  ["Stacked savings, not guessed savings", "Each optimization is applied to the remaining eligible cost so discounts never double-count."],
                  ["Assumptions on the page", "Every report shows what was assumed, what was excluded, and where prices came from."],
                ].map(([title, body]) => (
                  <div key={title} className="border-l-2 border-[#1d4d3f] pl-4">
                    <p className="text-sm font-semibold text-[#171815]">{title}</p>
                    <p className="mt-1 text-sm leading-relaxed text-[#5c5e56]">{body}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="border border-[#d8d2c4] bg-[#f6f3ec] p-3 shadow-[10px_10px_0_0_#e6e0d3]">
              <div className="border border-[#e0dacc] bg-[#fffdf8]">
                <div className="flex items-center justify-between border-b border-[#e6e0d3] px-4 py-3">
                  <div>
                    <p className="text-[0.62rem] font-semibold uppercase tracking-[0.15em] text-[#7c7d73]">Report preview</p>
                    <p className="mt-0.5 font-display text-lg text-[#171815]">Support + document pipeline</p>
                  </div>
                  <span className="border border-[#b9d1c5] bg-[#edf5f1] px-2 py-1 text-[0.6rem] font-semibold uppercase tracking-wider text-[#1d4d3f]">
                    Modeled
                  </span>
                </div>
                <div className="grid grid-cols-3 divide-x divide-[#e6e0d3] border-b border-[#e6e0d3]">
                  {[
                    ["Current", "$2,860", "monthly"],
                    ["Optimized", "$1,142", "monthly"],
                    ["Savings", "$1,718", "60.1%"],
                  ].map(([label, value, sub]) => (
                    <div key={label} className="p-4">
                      <p className="text-[0.62rem] uppercase tracking-[0.12em] text-[#7c7d73]">{label}</p>
                      <p className="font-data mt-1.5 text-2xl text-[#171815]">{value}</p>
                      <p className="mt-0.5 text-[0.68rem] text-[#7c7d73]">{sub}</p>
                    </div>
                  ))}
                </div>
                <div className="p-5">
                  <div className="flex items-center justify-between text-[0.65rem] uppercase tracking-[0.12em] text-[#7c7d73]">
                    <span>Optimization waterfall</span>
                    <span>Monthly cost</span>
                  </div>
                  <div className="mt-5 space-y-4">
                    {[
                      ["Baseline model cost", 100, "$2,860"],
                      ["Model replacement", 66, "$1,887"],
                      ["Prompt caching", 54, "$1,544"],
                      ["Batch processing", 46, "$1,315"],
                      ["Routing + committed use", 40, "$1,142"],
                    ].map(([label, width, value], index) => (
                      <div key={label as string} className="grid grid-cols-[150px_1fr_76px] items-center gap-3 sm:grid-cols-[190px_1fr_76px]">
                        <span className="truncate text-xs text-[#4e5049]">{label}</span>
                        <div className="h-5 w-full bg-[#eee9df]">
                          <div
                            className={index === 0 ? "h-5 bg-[#171815]" : index === 4 ? "h-5 bg-[#1d4d3f]" : "h-5 bg-[#8eaa9d]"}
                            style={{ width: `${width}%` }}
                          />
                        </div>
                        <span className="font-data text-right text-xs text-[#171815]">{value}</span>
                      </div>
                    ))}
                  </div>
                  <div className="mt-5 flex items-center gap-2 border-t border-[#e6e0d3] pt-4 text-[0.68rem] text-[#7c7d73]">
                    <Minus className="h-3 w-3" /> Illustrative report layout. Your numbers depend on your workload inputs.
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* How it works */}
      <section className="border-b border-[#d8d2c4]">
        <div className="mx-auto max-w-[1240px] px-5 py-20 sm:px-8 sm:py-24">
          <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
            <div>
              <p className="eyebrow">How ModelWise works</p>
              <h2 className="mt-4 max-w-xl font-display text-4xl leading-tight text-[#171815] sm:text-5xl">
                From rough estimate to board-ready answer.
              </h2>
            </div>
            <Link href="/methodology" className="link-underline inline-flex items-center gap-1.5 text-sm font-semibold text-[#1d4d3f]">
              Read the methodology <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
          <div className="mt-12 grid gap-px border border-[#d8d2c4] bg-[#d8d2c4] md:grid-cols-3">
            {steps.map((step) => (
              <article key={step.n} className="bg-[#fffdf8] p-7 sm:p-8">
                <span className="font-data text-xs text-[#1d4d3f]">{step.n}</span>
                <h3 className="mt-4 font-display text-2xl leading-snug text-[#171815]">{step.title}</h3>
                <p className="mt-4 text-sm leading-relaxed text-[#5c5e56]">{step.body}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* Strategies */}
      <section className="border-b border-[#d8d2c4] bg-[#171815] text-[#f6f3ec]">
        <div className="mx-auto max-w-[1240px] px-5 py-20 sm:px-8 sm:py-24">
          <div className="grid gap-12 lg:grid-cols-[0.8fr_1.2fr]">
            <div>
              <p className="eyebrow text-[#9bb8aa]">What the engine tests</p>
              <h2 className="mt-4 font-display text-4xl leading-tight sm:text-5xl">
                Five levers. One accumulated answer.
              </h2>
              <p className="mt-5 max-w-md text-sm leading-relaxed text-[#c9c5b9]">
                Most savings tools stop at model swapping. ModelWise layers each eligible optimization in a fixed
                order and shows the cost after every step.
              </p>
              <Link href="/analyze" className="mt-8 inline-flex items-center gap-2 border border-[#f6f3ec] px-4 py-3 text-sm font-semibold hover:bg-[#f6f3ec] hover:text-[#171815]">
                Build a full model <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
            <div className="divide-y divide-white/15 border-y border-white/15">
              {strategies.map(([title, body], index) => (
                <div key={title} className="grid grid-cols-[36px_1fr] gap-4 py-5">
                  <span className="font-data text-xs text-[#9bb8aa]">0{index + 1}</span>
                  <div>
                    <h3 className="text-base font-semibold">{title}</h3>
                    <p className="mt-1.5 text-sm leading-relaxed text-[#c9c5b9]">{body}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Use cases */}
      <section className="border-b border-[#d8d2c4] bg-[#fffdf8]">
        <div className="mx-auto max-w-[1240px] px-5 py-20 sm:px-8 sm:py-24">
          <p className="eyebrow">Built for the people who sign the invoice</p>
          <div className="mt-10 grid gap-px border border-[#d8d2c4] bg-[#d8d2c4] md:grid-cols-3">
            {useCases.map((item) => (
              <article key={item.label} className="bg-[#fffdf8] p-7 sm:p-8">
                <p className="eyebrow-muted">{item.label}</p>
                <h3 className="mt-4 font-display text-2xl leading-snug text-[#171815]">{item.value}</h3>
                <p className="mt-3 text-sm leading-relaxed text-[#5c5e56]">{item.detail}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section className="border-b border-[#d8d2c4]">
        <div className="mx-auto grid max-w-[1240px] gap-10 px-5 py-20 sm:px-8 sm:py-24 lg:grid-cols-[0.7fr_1.3fr]">
          <div>
            <p className="eyebrow">Questions, answered plainly</p>
            <h2 className="mt-4 font-display text-4xl leading-tight text-[#171815]">What to expect before you rely on a number.</h2>
          </div>
          <div className="divide-y divide-[#d8d2c4] border-y border-[#d8d2c4]">
            {[
              ["Is my data stored?", "Workloads stay in your browser unless you run an analysis or save a report. Public reports never include email, company name, or lead details."],
              ["How accurate are the numbers?", "Calculations use verified provider list prices and explicit assumptions. They are planning estimates, not provider quotes. Validate quality and latency on real traffic before switching."],
              ["Can I use ModelWise without AI?", "Yes. Manual workload entry covers the full model. AI intake is optional and only converts plain-English descriptions into editable fields."],
              ["Are savings guaranteed?", "No. Savings depend on model quality, traffic mix, context limits, and whether your provider enables caching, batch, or committed-use terms."],
              ["What is the Meterline discount?", "A hypothetical 20% committed-use assumption for scenario planning. It is not a verified offer from any provider."],
            ].map(([question, answer]) => (
              <details key={question} className="group py-5">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-base font-semibold text-[#171815] [&::-webkit-details-marker]:hidden">
                  {question}
                  <span className="font-data text-lg text-[#1d4d3f] group-open:hidden">+</span>
                  <span className="hidden font-data text-lg text-[#1d4d3f] group-open:inline">−</span>
                </summary>
                <p className="mt-3 max-w-2xl text-sm leading-relaxed text-[#5c5e56]">{answer}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="bg-[#1d4d3f] text-[#f6f3ec]">
        <div className="mx-auto flex max-w-[1240px] flex-col items-start justify-between gap-8 px-5 py-16 sm:px-8 md:flex-row md:items-center">
          <div>
            <p className="text-[0.68rem] font-semibold uppercase tracking-[0.18em] text-[#b9d1c5]">Start with one workload</p>
            <h2 className="mt-3 max-w-2xl font-display text-4xl leading-tight sm:text-5xl">
              Find out what your AI stack should cost.
            </h2>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link href="/analyze" className="inline-flex items-center gap-2 bg-[#f6f3ec] px-5 py-3.5 text-sm font-semibold text-[#171815] hover:bg-white">
              Analyze costs <ArrowRight className="h-4 w-4" />
            </Link>
            <Link href="/contact" className="inline-flex items-center gap-2 border border-[#f6f3ec]/60 px-5 py-3.5 text-sm font-semibold text-[#f6f3ec] hover:bg-[#174033]">
              Talk to Meterline
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
