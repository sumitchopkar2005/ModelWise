import * as React from "react";
import { cn } from "@/lib/utils";

type Variant = "default" | "success" | "warning" | "error" | "outline";

const variants: Record<Variant, string> = {
  default: "border-[#d8d2c4] bg-[#eee9df] text-[#4e5049]",
  success: "border-[#b9d1c5] bg-[#edf5f1] text-[#1d4d3f]",
  warning: "border-[#e3c9a5] bg-[#fbf1e2] text-[#8f5216]",
  error: "border-[#e0b9b2] bg-[#faeeec] text-[#8d3023]",
  outline: "border-[#d8d2c4] bg-transparent text-[#5c5e56]",
};

export function Badge({ className, variant = "default", ...props }: React.HTMLAttributes<HTMLSpanElement> & { variant?: Variant }) {
  return (
    <span
      className={cn("inline-flex items-center rounded-sm border px-2 py-0.5 text-[0.66rem] font-semibold uppercase tracking-[0.08em]", variants[variant], className)}
      {...props}
    />
  );
}
