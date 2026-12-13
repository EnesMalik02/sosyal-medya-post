import assert from "node:assert/strict";
import { test } from "node:test";
import type { NextFunction, Request, Response } from "express";
import { HttpProblem } from "../src/http/problem.ts";
import { clientKey, rateLimit, type RateLimitOptions } from "../src/http/rate-limit.ts";

function limiter(options: Partial<RateLimitOptions> = {}) {
  let now = 0;
  const handler = rateLimit({
    limit: 1,
    windowMs: 1000,
    detail: "Slow down.",
    now: () => now,
    ...options,
  });
  return {
    advance(ms: number) {
      now += ms;
    },
    send(ip: string | undefined): number {
      const response = { set: () => undefined } as unknown as Response;
      let passed = false;
      const next = (() => {
        passed = true;
      }) as NextFunction;
      try {
        void handler({ ip } as Request, response, next);
      } catch (error) {
        if (error instanceof HttpProblem) return error.status;
        throw error;
      }
      return passed ? 200 : 0;
    },
  };
}

test("keys IPv4 visitors by address and IPv6 visitors by their /64 network", () => {
  assert.equal(clientKey("203.0.113.7"), "203.0.113.7");
  assert.equal(clientKey("::ffff:203.0.113.7"), "203.0.113.7");
  assert.equal(clientKey("2001:db8:1:2::1"), "2001:db8:1:2::/64");
  assert.equal(clientKey("2001:0DB8:0001:0002:ffff:ffff:ffff:ffff"), "2001:db8:1:2::/64");
  assert.equal(clientKey("2001:db8::1"), "2001:db8:0:0::/64");
  assert.equal(clientKey("::1"), "0:0:0:0::/64");
  assert.equal(clientKey("not-an-address"), "unknown");
  assert.equal(clientKey(undefined), "unknown");
});

test("counts every address in one IPv6 /64 together", () => {
  const limit = limiter();
  assert.equal(limit.send("2001:db8:1:2::1"), 200);
  assert.equal(limit.send("2001:db8:1:2::beef"), 429);
  assert.equal(limit.send("2001:db8:1:3::1"), 200);
  assert.equal(limit.send("::ffff:203.0.113.7"), 200);
  assert.equal(limit.send("203.0.113.7"), 429);
});

test("drops the oldest visitor instead of growing past the key cap", () => {
  const limit = limiter({ limit: 1, maxKeys: 2 });
  assert.equal(limit.send("203.0.113.1"), 200);
  assert.equal(limit.send("203.0.113.1"), 429);
  assert.equal(limit.send("203.0.113.2"), 200);
  assert.equal(limit.send("203.0.113.3"), 200);
  assert.equal(limit.send("203.0.113.3"), 429);
  assert.equal(limit.send("203.0.113.1"), 200);
  assert.equal(limit.send("203.0.113.2"), 200);
});
