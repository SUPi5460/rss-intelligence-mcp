import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { RateLimiter } from "../../src/lib/rate-limiter.js";

describe("RateLimiter", () => {
  let limiter: RateLimiter;

  beforeEach(() => {
    limiter = new RateLimiter({
      fetch_feed: 10,
      fetch_article: 5,
      discover_feeds: 3,
    });
  });

  it("should allow requests within limits", () => {
    expect(() => limiter.check("fetch_feed")).not.toThrow();
    limiter.increment("fetch_feed");
    expect(() => limiter.check("fetch_feed")).not.toThrow();
  });

  it("should throw when limit is reached", () => {
    for (let i = 0; i < 5; i++) {
      limiter.check("fetch_article");
      limiter.increment("fetch_article");
    }

    expect(() => limiter.check("fetch_article")).toThrow(
      "Free tier limit reached for fetch_article (5/day). Upgrade to Pro for unlimited access."
    );
  });

  it("should track counts per tool independently", () => {
    for (let i = 0; i < 10; i++) {
      limiter.increment("fetch_feed");
    }

    // fetch_feed is exhausted
    expect(() => limiter.check("fetch_feed")).toThrow();

    // fetch_article should still be available
    expect(() => limiter.check("fetch_article")).not.toThrow();
  });

  it("should allow tools without configured limits", () => {
    expect(() => limiter.check("unknown_tool")).not.toThrow();
    limiter.increment("unknown_tool");
    expect(() => limiter.check("unknown_tool")).not.toThrow();
  });

  it("should track count correctly", () => {
    expect(limiter.getCount("fetch_feed")).toBe(0);

    limiter.increment("fetch_feed");
    expect(limiter.getCount("fetch_feed")).toBe(1);

    limiter.increment("fetch_feed");
    limiter.increment("fetch_feed");
    expect(limiter.getCount("fetch_feed")).toBe(3);
  });

  it("should reset all counts", () => {
    limiter.increment("fetch_feed");
    limiter.increment("fetch_article");

    expect(limiter.getCount("fetch_feed")).toBe(1);
    expect(limiter.getCount("fetch_article")).toBe(1);

    limiter.reset();

    expect(limiter.getCount("fetch_feed")).toBe(0);
    expect(limiter.getCount("fetch_article")).toBe(0);
  });

  it("should reset counts when day changes", () => {
    // Increment to the limit
    for (let i = 0; i < 3; i++) {
      limiter.increment("discover_feeds");
    }
    expect(() => limiter.check("discover_feeds")).toThrow();

    // Mock time to next day
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    tomorrow.setHours(12, 0, 0, 0);

    vi.useFakeTimers();
    vi.setSystemTime(tomorrow);

    // Should be reset
    expect(() => limiter.check("discover_feeds")).not.toThrow();
    expect(limiter.getCount("discover_feeds")).toBe(0);

    vi.useRealTimers();
  });

  it("should not reset counts within the same day", () => {
    vi.useFakeTimers();
    const now = new Date();
    now.setHours(10, 0, 0, 0);
    vi.setSystemTime(now);

    limiter.increment("fetch_feed");
    limiter.increment("fetch_feed");

    // Move forward 2 hours within the same day
    const later = new Date(now);
    later.setHours(12, 0, 0, 0);
    vi.setSystemTime(later);

    expect(limiter.getCount("fetch_feed")).toBe(2);

    vi.useRealTimers();
  });

  it("should enforce exact limit boundary", () => {
    const smallLimiter = new RateLimiter({ test_tool: 1 });

    smallLimiter.check("test_tool");
    smallLimiter.increment("test_tool");

    expect(() => smallLimiter.check("test_tool")).toThrow(
      "Free tier limit reached for test_tool (1/day)"
    );
  });
});
