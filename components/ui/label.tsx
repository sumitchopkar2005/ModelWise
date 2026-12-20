import * as React from "react";
import { cn } from "@/lib/utils";

export const Label = React.forwardRef<HTMLLabelElement, React.LabelHTMLAttributes<HTMLLabelElement>>(
  ({ className, ...props }, ref) => (
    <label ref={ref} className={cn("mb-1.5 block text-[0.7rem] font-semibold uppercase tracking-[0.1em] text-[#6b6c63]", className)} {...props} />
  ),
);
Label.displayName = "Label";
