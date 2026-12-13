import { useSyncExternalStore } from "react";

const NAVIGATION_EVENT = "app:navigate";

function subscribe(onChange: () => void): () => void {
  window.addEventListener("popstate", onChange);
  window.addEventListener(NAVIGATION_EVENT, onChange);
  return () => {
    window.removeEventListener("popstate", onChange);
    window.removeEventListener(NAVIGATION_EVENT, onChange);
  };
}

export function normalizePath(pathname: string): string {
  return pathname.replace(/(.)\/+$/, "$1");
}

function currentPathname(): string {
  return normalizePath(window.location.pathname);
}

export function usePathname(): string {
  return useSyncExternalStore(subscribe, currentPathname);
}

export function isSamePageAnchor(to: string): boolean {
  const target = new URL(to, window.location.href);
  return (
    target.hash !== "" &&
    target.pathname === window.location.pathname &&
    target.search === window.location.search
  );
}

function anchorId(hash: string): string {
  try {
    return decodeURIComponent(hash.slice(1));
  } catch {
    return hash.slice(1);
  }
}

function scrollToAnchor(hash: string, attempts = 20): void {
  const target = document.getElementById(anchorId(hash));
  if (target) target.scrollIntoView();
  else if (attempts > 1) window.setTimeout(() => scrollToAnchor(hash, attempts - 1), 50);
}

export function navigate(to: string): void {
  const target = new URL(to, window.location.href);
  if (target.href !== window.location.href) {
    window.history.pushState(null, "", target);
    window.dispatchEvent(new Event(NAVIGATION_EVENT));
  }
  if (target.hash) window.setTimeout(() => scrollToAnchor(target.hash), 0);
  else document.documentElement.scrollTop = 0;
}

export function routeRest(pathname: string, prefix: string): string | undefined {
  if (pathname === prefix) return "";
  return pathname.startsWith(`${prefix}/`) ? pathname.slice(prefix.length + 1) : undefined;
}
