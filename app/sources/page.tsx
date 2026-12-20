import { MODELS, PROVIDERS } from "@/lib/catalog";
import { formatMicros } from "@/lib/utils";

export default function SourcesPage() {
  return (
    <div>
      <section className="border-b border-[#d8d2c4] bg-[#fffdf8]">
        <div className="mx-auto max-w-[1240px] px-5 py-12 sm:px-8 sm:py-16">
          <p className="eyebrow">Pricing sources</p>
          <h1 className="mt-4 font-display text-4xl leading-tight text-[#171815] sm:text-5xl">Every price has a source and a date.</h1>
          <p className="mt-4 max-w-2xl text-sm leading-relaxed text-[#5c5e56]">
            ModelWise uses public list prices from official provider pages. Prices are verified manually and stored
            with a verification date. Custom enterprise terms are out of scope.
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-[1240px] space-y-12 px-5 py-14 sm:px-8">
        {PROVIDERS.map((provider) => {
          const models = MODELS.filter((model) => model.providerId === provider.id);
          if (models.length === 0) return null;
          return (
            <div key={provider.id}>
              <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#171815] pb-4">
                <div className="flex items-center gap-3">
                  <span className="flex h-9 w-9 items-center justify-center border border-[#cfc8b8] bg-[#fffdf8] font-data text-[0.65rem] font-semibold uppercase">
                    {provider.name.slice(0, 2)}
                  </span>
                  <div>
                    <h2 className="font-display text-2xl text-[#171815]">{provider.name}</h2>
                    <p className="text-xs text-[#7c7d73]">{models.length} models · verified {models[0]?.lastVerified}</p>
                  </div>
                </div>
                <a
                  className="link-underline text-sm font-semibold text-[#1d4d3f]"
                  href={provider.pricingUrl}
                  target="_blank"
                  rel="noreferrer"
                >
                  Official pricing page ↗
                </a>
              </div>
              <div className="mt-4 overflow-x-auto">
                <table className="data-table w-full text-sm">
                  <thead>
                    <tr className="border-b border-[#d8d2c4] text-left">
                      <th className="py-2 pr-3">Model</th>
                      <th className="py-2 pr-3">Input / 1M</th>
                      <th className="py-2 pr-3">Output / 1M</th>
                      <th className="py-2 pr-3">Cached input</th>
                      <th className="py-2 pr-3">Batch discount</th>
                      <th className="py-2 pr-3">Source</th>
                    </tr>
                  </thead>
                  <tbody>
                    {models.map((model) => (
                      <tr key={model.id} className="border-b border-[#e6e0d3]">
                        <td className="py-3 pr-3">
                          <p className="font-semibold text-[#171815]">{model.displayName}</p>
                          <p className="text-xs text-[#7c7d73]">{model.family} · {model.tierLabel}</p>
                        </td>
                        <td className="font-data py-3 pr-3">{formatMicros(Math.round(model.pricing.inputPerMillion * 1_000_000))}</td>
                        <td className="font-data py-3 pr-3">{formatMicros(Math.round(model.pricing.outputPerMillion * 1_000_000))}</td>
                        <td className="font-data py-3 pr-3">
                          {model.promptCaching.supported && model.pricing.cacheReadPerMillion !== undefined ? formatMicros(Math.round(model.pricing.cacheReadPerMillion * 1_000_000)) : "—"}
                        </td>
                        <td className="py-3 pr-3">
                          {model.batch.supported && model.pricing.batchInputPerMillion !== undefined ? `${Math.round((1 - model.pricing.batchInputPerMillion / model.pricing.inputPerMillion) * 100)}%` : "—"}
                        </td>
                        <td className="py-3 pr-3">
                          <a className="link-underline text-[#1d4d3f]" href={model.pricingSourceUrl} target="_blank" rel="noreferrer">
                            {provider.name} ↗
                          </a>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          );
        })}
      </section>
    </div>
  );
}
