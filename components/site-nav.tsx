"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, X, ArrowUpRight } from "lucide-react";
import { useState } from "react";

const primaryLinks = [
  { href: "/analyze", label: "Analyzer" },
  { href: "/models", label: "Models" },
  { href: "/compare", label: "Compare" },
  { href: "/spot-check", label: "Spot-check" },
];

const secondaryLinks = [
  { href: "/methodology", label: "Methodology" },
  { href: "/sources", label: "Pricing sources" },
  { href: "/contact", label: "Consultation" },
];

export function SiteNav() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  const isActive = (href: string) => pathname === href || pathname.startsWith(`${href}/`);

  return (
    <header className="no-print sticky top-0 z-40 border-b border-[#d8d2c4] bg-[#f6f3ec]/95 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-[1240px] items-center justify-between px-5 sm:px-8">
        <Link href="/" className="group flex items-center gap-3" aria-label="ModelWise home">
          <span className="flex h-9 w-9 items-center justify-center bg-[#171815] text-[#f6f3ec] transition-colors group-hover:bg-[#1d4d3f]">
            <svg width="20" height="20" viewBox="0 0 20 20" fill="none" aria-hidden="true">
              <path d="M2 14.5L6.4 8.2L10.2 12L14.1 4.5L18 10.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
              <circle cx="14.1" cy="4.5" r="1.5" fill="currentColor" />
            </svg>
          </span>
          <span className="leading-none">
            <span className="block font-display text-[1.35rem] tracking-tight text-[#171815]">ModelWise</span>
            <span className="mt-0.5 block text-[0.58rem] font-semibold uppercase tracking-[0.2em] text-[#7c7d73]">by Meterline</span>
          </span>
        </Link>

        <nav className="hidden items-center gap-7 lg:flex" aria-label="Primary">
          {primaryLinks.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className={`relative py-1 text-sm ${
                isActive(link.href) ? "font-semibold text-[#171815]" : "text-[#4e5049] hover:text-[#171815]"
              }`}
            >
              {link.label}
              {isActive(link.href) && <span className="absolute -bottom-[21px] left-0 right-0 h-0.5 bg-[#1d4d3f]" />}
            </Link>
          ))}
          <span className="h-4 w-px bg-[#d8d2c4]" />
          {secondaryLinks.slice(0, 2).map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className={`py-1 text-sm ${isActive(link.href) ? "font-semibold text-[#171815]" : "text-[#4e5049] hover:text-[#171815]"}`}
            >
              {link.label}
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          <Link
            href="/contact"
            className="hidden items-center gap-1.5 border border-[#171815] px-4 py-2 text-xs font-semibold uppercase tracking-[0.08em] text-[#171815] transition-colors hover:bg-[#171815] hover:text-[#f6f3ec] sm:inline-flex"
          >
            Book a review <ArrowUpRight className="h-3.5 w-3.5" />
          </Link>
          <button
            className="p-2 text-[#171815] lg:hidden"
            onClick={() => setOpen((value) => !value)}
            aria-label="Toggle navigation"
            aria-expanded={open}
          >
            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {open && (
        <div className="border-t border-[#d8d2c4] bg-[#f6f3ec] px-5 py-5 lg:hidden">
          <div className="grid gap-1">
            {[...primaryLinks, ...secondaryLinks].map((link) => (
              <Link
                key={link.href}
                href={link.href}
                onClick={() => setOpen(false)}
                className="flex items-center justify-between border-b border-[#e6e0d3] py-3 text-sm font-medium text-[#171815]"
              >
                {link.label}
                <ArrowUpRight className="h-4 w-4 text-[#7c7d73]" />
              </Link>
            ))}
          </div>
          <Link
            href="/analyze"
            onClick={() => setOpen(false)}
            className="mt-5 block bg-[#171815] px-4 py-3 text-center text-sm font-semibold text-[#f6f3ec]"
          >
            Analyze my LLM costs
          </Link>
        </div>
      )}
    </header>
  );
}
