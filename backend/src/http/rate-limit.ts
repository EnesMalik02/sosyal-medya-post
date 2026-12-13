import { isIPv4, isIPv6 } from "node:net";
import type { RequestHandler, Response } from "express";
import { tooManyRequests } from "./problem.ts";

export interface RateLimitOptions {
  limit: number;
  windowMs: number;
  detail: string;
  maxKeys?: number;
  now?: () => number;
}

interface Window {
  count: number;
  resetAt: number;
}

const MAX_KEYS = 10_000;
const MAPPED_IPV4 = /^::ffff:(\d{1,3}(?:\.\d{1,3}){3})$/i;

function hextets(part: string): string[] {
  if (!part) return [];
  return part.split(":").flatMap((group) => (group.includes(".") ? ["0", "0"] : [group]));
}

function ipv6Prefix(address: string): string {
  const [head = "", tail] = address.replace(/%.*$/, "").toLowerCase().split("::");
  const front = hextets(head);
  const back = tail === undefined ? [] : hextets(tail);
  const gap = Array<string>(Math.max(0, 8 - front.length - back.length)).fill("0");
  const prefix = [...front, ...gap, ...back].slice(0, 4);
  return `${prefix.map((group) => group.replace(/^0+(?=.)/, "")).join(":")}::/64`;
}

export function clientKey(address = ""): string {
  const ip = MAPPED_IPV4.exec(address)?.[1] ?? address;
  if (isIPv4(ip)) return ip;
  if (isIPv6(ip)) return ipv6Prefix(ip);
  return "unknown";
}

function dropExpired(windows: Map<string, Window>, now: number): void {
  for (const [key, window] of windows) {
    if (window.resetAt > now) return;
    windows.delete(key);
  }
}

function refuse(response: Response, retryAt: number, now: number, detail: string): never {
  response.set("Retry-After", String(Math.ceil((retryAt - now) / 1000)));
  throw tooManyRequests(detail);
}

export function rateLimit(options: RateLimitOptions): RequestHandler {
  const windows = new Map<string, Window>();
  const clock = options.now ?? (() => performance.now());
  const maxKeys = options.maxKeys ?? MAX_KEYS;
  return (request, response, next) => {
    const now = clock();
    dropExpired(windows, now);
    const key = clientKey(request.ip);
    let window = windows.get(key);
    if (!window || window.resetAt <= now) {
      windows.delete(key);
      if (windows.size >= maxKeys) {
        const oldest = windows.keys().next().value;
        if (oldest !== undefined) windows.delete(oldest);
      }
      window = { count: 0, resetAt: now + options.windowMs };
      windows.set(key, window);
    }
    window.count += 1;
    if (window.count > options.limit) refuse(response, window.resetAt, now, options.detail);
    next();
  };
}
