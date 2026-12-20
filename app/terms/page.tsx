const sections = [
  ["Planning estimates", "ModelWise provides cost estimates based on verified list prices and stated assumptions. Estimates are not quotes or guarantees."],
  ["Committed-use scenario", "The 20% committed-use discount is a hypothetical assumption for scenario planning, not a verified commercial offer."],
  ["Fair use", "Use of the platform is subject to fair-use limits, including daily AI budget caps and rate limits."],
  ["Quality and latency", "Validate model quality, latency, and reliability on representative traffic before switching production workloads."],
];

export default function TermsPage() {
  return (
    <div>
      <section className="border-b border-[#d8d2c4] bg-[#fffdf8]">
        <div className="mx-auto max-w-[1240px] px-5 py-12 sm:px-8 sm:py-16">
          <p className="eyebrow">Legal</p>
          <h1 className="mt-4 font-display text-4xl leading-tight text-[#171815] sm:text-5xl">Terms of service</h1>
          <p className="mt-4 max-w-2xl text-sm leading-relaxed text-[#5c5e56]">The limits of ModelWise estimates and how the platform may be used.</p>
        </div>
      </section>
      <section className="mx-auto max-w-[1240px] px-5 py-12 sm:px-8">
        <div className="grid gap-px border border-[#d8d2c4] bg-[#d8d2c4] md:grid-cols-2">
          {sections.map(([title, body]) => (
            <article key={title} className="bg-[#fffdf8] p-6 sm:p-8">
              <h2 className="font-display text-2xl text-[#171815]">{title}</h2>
              <p className="mt-3 text-sm leading-relaxed text-[#5c5e56]">{body}</p>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
