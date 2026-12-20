import * as React from "react";
import { cn } from "@/lib/utils";

export const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(
  ({ className, ...props }, ref) => (
    <input
      ref={ref}
      className={cn(
        "h-10 w-full rounded-sm border border-[#cfc8b8] bg-[#fffdf8] px-3 text-sm text-[#171815] placeholder:text-[#9b988d] transition-colors focus:border-[#1d4d3f] focus:outline-none focus:ring-2 focus:ring-[#1d4d3f]/15",
        className,
      )}
      {...props}
    />
  ),
);
Input.displayName = "Input";
