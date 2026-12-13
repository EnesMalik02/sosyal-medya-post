import type { ComponentProps, MouseEvent } from "react";
import { isSamePageAnchor, navigate } from "@/lib/navigation";

type LinkProps = Omit<ComponentProps<"a">, "href"> & { to: string };

function opensElsewhere(event: MouseEvent<HTMLAnchorElement>): boolean {
  return (
    event.defaultPrevented ||
    event.button !== 0 ||
    event.metaKey ||
    event.ctrlKey ||
    event.shiftKey ||
    event.altKey
  );
}

export function Link({ to, onClick, target, children, ...props }: LinkProps) {
  return (
    <a
      {...props}
      href={to}
      target={target}
      onClick={(event) => {
        onClick?.(event);
        if (target || opensElsewhere(event) || isSamePageAnchor(to)) return;
        event.preventDefault();
        navigate(to);
      }}
    >
      {children}
    </a>
  );
}
