import * as React from "react";
import { cn } from "@/lib/utils";

export const Textarea = React.forwardRef<HTMLTextAreaElement, React.TextareaHTMLAttributes<HTMLTextAreaElement>>(
  ({ className, ...props }, ref) => (
    <textarea
      ref={ref}
      className={cn(
        "min-h-[120px] w-full rounded-sm border border-[#cfc8b8] bg-[#fffdf8] px-3 py-2.5 text-sm text-[#171815] placeholder:text-[#9b988d] transition-colors focus:border-[#1d4d3f] focus:outline-none focus:ring-2 focus:ring-[#1d4d3f]/15",
        className,
      )}
      {...props}
    />
  ),
);
Textarea.displayName = "Textarea";
