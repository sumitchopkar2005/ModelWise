import * as React from "react";
import { cn } from "@/lib/utils";

type Variant = "primary" | "secondary" | "ghost" | "danger" | "outline";
type Size = "sm" | "md" | "lg";

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
}

const variants: Record<Variant, string> = {
  primary: "bg-[#171815] text-[#f6f3ec] hover:bg-[#1d4d3f]",
  secondary: "bg-[#eee9df] text-[#171815] hover:bg-[#e2dccf]",
  ghost: "bg-transparent text-[#4e5049] hover:bg-[#eee9df] hover:text-[#171815]",
  danger: "bg-[#a63a2b] text-white hover:bg-[#8d3023]",
  outline: "border border-[#c9c2b2] bg-[#fffdf8] text-[#171815] hover:border-[#171815] hover:bg-[#eee9df]",
};

const sizes: Record<Size, string> = {
  sm: "h-8 px-3 text-xs",
  md: "h-10 px-4 text-sm",
  lg: "h-12 px-5 text-sm",
};

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = "primary", size = "md", ...props }, ref) => (
    <button
      ref={ref}
      className={cn(
        "inline-flex items-center justify-center gap-2 rounded-sm font-semibold tracking-[0.01em] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1d4d3f] focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-45",
        variants[variant],
        sizes[size],
        className,
      )}
      {...props}
    />
  ),
);
Button.displayName = "Button";
