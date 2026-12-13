import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

export function Eyebrow({ className, ...props }: ComponentProps<"p">) {
  return (
    <p
      className={cn(
        "text-xs font-semibold tracking-widest text-muted-foreground uppercase",
        className,
      )}
      {...props}
    />
  );
}
