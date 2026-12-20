import * as React from "react";
import { cn } from "@/lib/utils";

export const Select = React.forwardRef<HTMLSelectElement, React.SelectHTMLAttributes<HTMLSelectElement>>(
  ({ className, children, ...props }, ref) => (
    <select
      ref={ref}
      className={cn(
        "h-10 w-full rounded-sm border border-[#cfc8b8] bg-[#fffdf8] px-3 text-sm text-[#171815] transition-colors focus:border-[#1d4d3f] focus:outline-none focus:ring-2 focus:ring-[#1d4d3f]/15",
        className,
      )}
      {...props}
    >
      {children}
    </select>
  ),
);
Select.displayName = "Select";
