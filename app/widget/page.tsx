"use client";

import { useState } from "react";
import { Copy, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";

export default function WidgetPage() {
  const [origin, setOrigin] = useState("");
  const [copied, setCopied] = useState(false);

  const snippet = `<div id="modelwise-calculator"></div>
<script
  src="${origin || "https://your-modelwise-domain"}/widget.js"
  data-mount="#modelwise-calculator"
  data-height="560"
  async
></script>`;

  const copy = async () => {
    await navigator.clipboard.writeText(snippet);
    setCopied(true);
    toast.success("Snippet copied.");
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div>
      <section className="border-b border-[#d8d2c4] bg-[#fffdf8]">
        <div className="mx-auto max-w-[1240px] px-5 py-12 sm:px-8 sm:py-16">
          <p className="eyebrow">Embeddable calculator</p>
          <h1 className="mt-4 font-display text-4xl leading-tight text-[#171815] sm:text-5xl">Put a cost estimate on your own site.</h1>
          <p className="mt-4 max-w-2xl text-sm leading-relaxed text-[#5c5e56]">
            A lightweight iframe widget. It loads only the calculator, runs without third-party trackers, and scales to
            the width of its container.
          </p>
        </div>
      </section>

      <section className="mx-auto grid max-w-[1240px] gap-10 px-5 py-12 sm:px-8 lg:grid-cols-[1.1fr_0.9fr]">
        <div>
          <p className="eyebrow-muted">Live preview</p>
          <div className="mt-3 border border-[#d8d2c4] bg-[#fffdf8] p-3">
            <iframe
              src="/embed/calculator"
              title="ModelWise calculator preview"
              className="h-[580px] w-full border border-[#e6e0d3]"
              sandbox="allow-scripts allow-same-origin allow-popups"
              ref={(node) => {
                if (node && !origin) setOrigin(window.location.origin);
              }}
            />
          </div>
        </div>
        <div>
          <p className="eyebrow-muted">Integration snippet</p>
          <pre className="mt-3 overflow-x-auto border border-[#d8d2c4] bg-[#171815] p-4 font-data text-[0.7rem] leading-relaxed text-[#e8e3d7]">
            {snippet}
          </pre>
          <div className="mt-3 flex items-center gap-2">
            <Button onClick={copy}>
              {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
              {copied ? "Copied" : "Copy snippet"}
            </Button>
          </div>
          <div className="mt-7 divide-y divide-[#d8d2c4] border-y border-[#d8d2c4] text-sm">
            {[
              ["Container width", "The iframe fills up to 460px and stays responsive on mobile."],
              ["Safe embedding", "The widget is sandboxed and only uses same-origin assets from your ModelWise deployment."],
              ["Custom mount", "Set data-mount to any CSS selector, or omit it to insert after the script tag."],
              ["Height", "Set data-height in pixels. Default is 560."],
            ].map(([title, body]) => (
              <div key={title} className="py-3.5">
                <p className="font-semibold text-[#171815]">{title}</p>
                <p className="mt-1 text-xs leading-relaxed text-[#5c5e56]">{body}</p>
              </div>
            ))}
          </div>
          <p className="mt-4 text-xs leading-relaxed text-[#7c7d73]">
            Replace the placeholder domain with your deployed ModelWise origin. The widget uses list prices from the
            deployed catalog and does not call AI models.
          </p>
        </div>
      </section>
    </div>
  );
}
