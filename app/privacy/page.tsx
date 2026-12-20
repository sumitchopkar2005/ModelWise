const sections = [
  ["What we store", "ModelWise stores workload data only when you save or share a report. Email and company details are stored for lead follow-up and never appear in public reports."],
  ["AI intake", "Workload descriptions sent to AI intake are processed by the configured LLM provider. ModelWise does not use them for model training."],
  ["Price alerts", "You can unsubscribe from price alerts at any time using the link in each notification. Unsubscribing stops future price-change emails for that subscription."],
  ["Local storage", "Workload drafts stay in your browser until you run an analysis or clear the form. The CSV importer parses files in your browser."],
];

export default function PrivacyPage() {
  return (
    <div>
      <section className="border-b border-[#d8d2c4] bg-[#fffdf8]">
        <div className="mx-auto max-w-[1240px] px-5 py-12 sm:px-8 sm:py-16">
          <p className="eyebrow">Legal</p>
          <h1 className="mt-4 font-display text-4xl leading-tight text-[#171815] sm:text-5xl">Privacy policy</h1>
          <p className="mt-4 max-w-2xl text-sm leading-relaxed text-[#5c5e56]">How ModelWise handles workload data, lead details, and AI intake input.</p>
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
