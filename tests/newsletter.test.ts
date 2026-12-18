import { test } from "node:test";
import assert from "node:assert/strict";
import { newsletterKeys, verifyNewsletter } from "../lib/newsletter-guard";

test("Vercel single IP and separate HMAC scopes", () => {
  const keys = (ip: string, email = "a@example.org") =>
    newsletterKeys(ip, email, "test-secret-12345678");
  assert.throws(() => keys("1.2.3.4, 5.6.7.8"));
  assert.deepEqual(keys("::1"), keys("0:0:0:0:0:0:0:1"));
  const a = keys("::1"),
    b = keys("::1", "b@example.org");
  assert.equal(new Set(a).size, 7);
  assert.ok(a.every((k) => /^[a-f0-9]{64}$/.test(k)));
  assert.equal(a[0], b[0]);
  assert.notEqual(a[2], b[2]);
  assert.equal(a[5], b[5]);
});
test("Siteverify fails closed on missing, rejected, replayed, expired, wrong origin/action or offline", async (t) => {
  process.env.TURNSTILE_SECRET_KEY = "mock";
  process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY = "mock";
  const valid = {
    success: true,
    hostname: "northernstingers.store",
    action: "newsletter",
  };
  const responses = [
    valid,
    { success: false, "error-codes": ["timeout-or-duplicate"] },
    { success: false },
    { ...valid, hostname: "example.org" },
    { ...valid, action: "checkout" },
  ];
  const request = t.mock.method(globalThis, "fetch", async () =>
    Response.json(responses.shift()),
  );
  assert.equal(await verifyNewsletter(null), false);
  assert.equal(request.mock.callCount(), 0);
  assert.equal(await verifyNewsletter("once"), true);
  for (const token of ["once", "invalid", "host", "action", "offline"])
    assert.equal(await verifyNewsletter(token), false);
});
