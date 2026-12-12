import assert from "node:assert/strict";
import { describe, test } from "node:test";
import {
  emailKey,
  hashCode,
  hashesMatch,
  hashToken,
  maskEmail,
  networkKey,
  networkPrefix,
  newCode,
  newToken,
  normalizeEmail,
  safeNextPath,
} from "./crypto";

describe("tokens and codes", () => {
  test("tokens are long, random and URL-safe", () => {
    const a = newToken();
    assert.match(a, /^[A-Za-z0-9_-]{43}$/);
    assert.notEqual(a, newToken());
    assert.equal(hashToken(a), hashToken(a));
    assert.notEqual(hashToken(a), a);
  });

  test("codes are always six digits", () => {
    for (let i = 0; i < 200; i++) assert.match(newCode(), /^\d{6}$/);
  });

  test("a code only matches its own request and the right secret", () => {
    const stored = hashCode("secret", "request-1", "123456");
    assert.ok(hashesMatch(stored, hashCode("secret", "request-1", "123456")));
    assert.ok(!hashesMatch(stored, hashCode("secret", "request-1", "123457")));
    assert.ok(!hashesMatch(stored, hashCode("secret", "request-2", "123456")));
    assert.ok(!hashesMatch(stored, hashCode("other-secret", "request-1", "123456")));
  });
});

describe("normalizeEmail", () => {
  test("lowercases and trims", () => {
    assert.equal(normalizeEmail("  Jordan@Example.COM "), "jordan@example.com");
  });

  test("rejects things that aren't email addresses", () => {
    for (const bad of ["", "jordan", "jordan@", "@example.com", "a b@example.com", "jordan@example", null, 42]) {
      assert.equal(normalizeEmail(bad), null, String(bad));
    }
  });
});

test("maskEmail shows only the first letter", () => {
  assert.equal(maskEmail("jordan@example.com"), "j•••@example.com");
});

describe("safeNextPath", () => {
  test("keeps same-site paths", () => {
    assert.equal(safeNextPath("/places/12"), "/places/12");
    assert.equal(safeNextPath("/account"), "/account");
  });

  test("refuses anything that could leave the site", () => {
    for (const bad of ["https://evil.example", "//evil.example", "/\\evil.example", "places/12", "", null]) {
      assert.equal(safeNextPath(bad), "/", String(bad));
    }
  });
});

describe("networkPrefix", () => {
  test("IPv4 keeps the first three numbers", () => {
    assert.equal(networkPrefix("203.0.113.77"), "203.0.113");
    assert.equal(networkPrefix("203.0.113.77, 10.0.0.1"), "203.0.113");
    assert.equal(networkPrefix("::ffff:203.0.113.77"), "203.0.113");
  });

  test("IPv6 keeps the first four groups, however it's written", () => {
    assert.equal(networkPrefix("2001:db8:85a3:12:8a2e:370:7334:1"), "2001:db8:85a3:12");
    assert.equal(networkPrefix("2001:db8::1"), "2001:db8:0:0");
    assert.equal(networkPrefix("2001:0DB8:0000:0012::7334"), "2001:db8:0:12");
  });

  test("anything unreadable shares one 'unknown' bucket", () => {
    for (const bad of [null, undefined, "", "not-an-ip", "1:2:3", "1::2::3"]) {
      assert.equal(networkPrefix(bad), "unknown", String(bad));
    }
  });
});

describe("networkKey", () => {
  const day1 = new Date("2026-12-12T10:00:00Z");
  const laterDay1 = new Date("2026-12-12T23:59:00Z");
  const day2 = new Date("2026-12-13T00:01:00Z");

  test("devices on one network share a key for the day", () => {
    assert.equal(networkKey("s", "203.0.113.5", day1), networkKey("s", "203.0.113.200", laterDay1));
  });

  test("different networks get different keys", () => {
    assert.notEqual(networkKey("s", "203.0.113.5", day1), networkKey("s", "198.51.100.5", day1));
  });

  test("the key changes every day and depends on the secret", () => {
    assert.notEqual(networkKey("s", "203.0.113.5", day1), networkKey("s", "203.0.113.5", day2));
    assert.notEqual(networkKey("s", "203.0.113.5", day1), networkKey("t", "203.0.113.5", day1));
  });

  test("never contains the address itself", () => {
    assert.ok(!networkKey("s", "203.0.113.5", day1).includes("203"));
    assert.ok(!emailKey("s", "jordan@example.com").includes("jordan"));
  });
});
