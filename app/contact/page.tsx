"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select } from "@/components/ui/select";
import { SPEND_BANDS, JOB_ROLES } from "@/lib/types";

export default function ContactPage() {
  const [form, setForm] = useState({ name: "", email: "", companyName: "", jobRole: "", spendBand: "", message: "", consent: false });
  const [submitting, setSubmitting] = useState(false);

  const submit = async () => {
    setSubmitting(true);
    try {
      const response = await fetch("/api/consultations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Submission failed.");
      toast.success("Request submitted. We will be in touch.");
      setForm({ name: "", email: "", companyName: "", jobRole: "", spendBand: "", message: "", consent: false });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Submission failed.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div>
      <section className="border-b border-[#d8d2c4] bg-[#fffdf8]">
        <div className="mx-auto max-w-[1240px] px-5 py-12 sm:px-8 sm:py-16">
          <p className="eyebrow">Consultation</p>
          <h1 className="mt-4 max-w-3xl font-display text-4xl leading-tight text-[#171815] sm:text-5xl">
            Bring us your highest-cost workload.
          </h1>
          <p className="mt-4 max-w-2xl text-sm leading-relaxed text-[#5c5e56]">
            Meterline reviews your current model mix, traffic shape, and quality constraints. We return a prioritized
            savings plan with the assumptions your team can test.
          </p>
        </div>
      </section>

      <section className="mx-auto grid max-w-[1240px] gap-12 px-5 py-14 sm:px-8 lg:grid-cols-[0.75fr_1.25fr]">
        <aside>
          <p className="eyebrow-muted">What happens next</p>
          <ol className="mt-5 divide-y divide-[#d8d2c4] border-y border-[#d8d2c4]">
            {[
              ["01", "We review your report or workload description."],
              ["02", "We validate model fit and flag quality risks."],
              ["03", "We share a savings plan with clear assumptions."],
            ].map(([n, text]) => (
              <li key={n} className="grid grid-cols-[36px_1fr] gap-3 py-4 text-sm text-[#4e5049]">
                <span className="font-data text-xs text-[#1d4d3f]">{n}</span>
                {text}
              </li>
            ))}
          </ol>
          <p className="mt-6 text-xs leading-relaxed text-[#7c7d73]">
            No spam, no automated sales sequence. We only use your details to respond to this request.
          </p>
        </aside>

        <form
          className="border border-[#d8d2c4] bg-[#fffdf8] p-6 sm:p-8"
          onSubmit={(event) => { event.preventDefault(); submit(); }}
        >
          <div className="grid gap-5 sm:grid-cols-2">
            <div><Label htmlFor="name">Name</Label><Input id="name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
            <div><Label htmlFor="email">Work email</Label><Input id="email" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></div>
            <div><Label htmlFor="company">Company</Label><Input id="company" value={form.companyName} onChange={(e) => setForm({ ...form, companyName: e.target.value })} /></div>
            <div>
              <Label htmlFor="role">Role</Label>
              <Select id="role" value={form.jobRole} onChange={(e) => setForm({ ...form, jobRole: e.target.value })}>
                <option value="">Select role</option>
                {JOB_ROLES.map((role) => <option key={role} value={role}>{role}</option>)}
              </Select>
            </div>
          </div>
          <div className="mt-5">
            <Label htmlFor="spend">Monthly LLM spend</Label>
            <Select id="spend" value={form.spendBand} onChange={(e) => setForm({ ...form, spendBand: e.target.value })}>
              <option value="">Select band</option>
              {SPEND_BANDS.map((band) => <option key={band} value={band}>{band}</option>)}
            </Select>
          </div>
          <div className="mt-5">
            <Label htmlFor="message">What would you like to solve?</Label>
            <Textarea id="message" rows={5} value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} />
          </div>
          <label className="mt-5 flex items-start gap-2.5 text-sm text-[#4e5049]">
            <input className="mt-1" type="checkbox" checked={form.consent} onChange={(e) => setForm({ ...form, consent: e.target.checked })} />
            I agree to be contacted about this request.
          </label>
          <Button type="submit" size="lg" className="mt-6" disabled={submitting}>
            {submitting ? "Submitting..." : "Request a consultation"}
          </Button>
        </form>
      </section>
    </div>
  );
}
