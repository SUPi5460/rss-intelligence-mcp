import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { monitorKeywordsTool, analyzeFeedTool } from "../../src/tools/pro.js";

describe("monitorKeywordsTool", () => {
  const originalEnv = process.env.RSS_INTEL_API_KEY;

  beforeEach(() => {
    delete process.env.RSS_INTEL_API_KEY;
  });

  afterEach(() => {
    if (originalEnv !== undefined) {
      process.env.RSS_INTEL_API_KEY = originalEnv;
    } else {
      delete process.env.RSS_INTEL_API_KEY;
    }
    vi.restoreAllMocks();
  });

  it("has correct name", () => {
    expect(monitorKeywordsTool.name).toBe("monitor_keywords");
  });

  it("has description", () => {
    expect(monitorKeywordsTool.description).toBeTruthy();
    expect(typeof monitorKeywordsTool.description).toBe("string");
  });

  it("has schema with feed_urls, keywords, and limit fields", () => {
    const schema = monitorKeywordsTool.schema;

    // Valid input
    const valid = schema.safeParse({
      feed_urls: ["https://example.com/feed.xml"],
      keywords: ["typescript"],
      limit: 10,
    });
    expect(valid.success).toBe(true);

    // Default limit
    const withDefault = schema.safeParse({
      feed_urls: ["https://example.com/feed.xml"],
      keywords: ["typescript"],
    });
    expect(withDefault.success).toBe(true);
    if (withDefault.success) {
      expect(withDefault.data.limit).toBe(20);
    }

    // Empty feed_urls
    const emptyFeeds = schema.safeParse({
      feed_urls: [],
      keywords: ["typescript"],
    });
    expect(emptyFeeds.success).toBe(false);

    // Empty keywords
    const emptyKeywords = schema.safeParse({
      feed_urls: ["https://example.com/feed.xml"],
      keywords: [],
    });
    expect(emptyKeywords.success).toBe(false);

    // Too many feed_urls
    const tooManyFeeds = schema.safeParse({
      feed_urls: Array.from({ length: 21 }, (_, i) => `https://example.com/feed${i}.xml`),
      keywords: ["test"],
    });
    expect(tooManyFeeds.success).toBe(false);

    // Too many keywords
    const tooManyKeywords = schema.safeParse({
      feed_urls: ["https://example.com/feed.xml"],
      keywords: Array.from({ length: 11 }, (_, i) => `keyword${i}`),
    });
    expect(tooManyKeywords.success).toBe(false);
  });

  it("throws error without RSS_INTEL_API_KEY", async () => {
    await expect(
      monitorKeywordsTool.handler({
        feed_urls: ["https://example.com/feed.xml"],
        keywords: ["test"],
        limit: 10,
      }),
    ).rejects.toThrow("RSS Intelligence Pro subscription");
  });

  it("works with RSS_INTEL_API_KEY set", async () => {
    process.env.RSS_INTEL_API_KEY = "test-key";

    const mockFeedParser = await import("../../src/lib/feed-parser.js");
    vi.spyOn(mockFeedParser, "fetchFeed").mockResolvedValueOnce({
      title: "Test Feed",
      description: "",
      link: "https://example.com",
      language: "en",
      entries: [
        {
          title: "TypeScript 6.0 Released",
          link: "https://example.com/ts6",
          pubDate: "2026-03-27T00:00:00Z",
          summary: "New features in TypeScript 6.0",
          author: "Author",
          categories: ["tech"],
        },
        {
          title: "Cooking Tips",
          link: "https://example.com/cooking",
          pubDate: "2026-03-26T00:00:00Z",
          summary: "Best recipes for spring",
          author: "Chef",
          categories: ["food"],
        },
      ],
    });

    const result = await monitorKeywordsTool.handler({
      feed_urls: ["https://example.com/feed.xml"],
      keywords: ["typescript"],
      limit: 10,
    });

    expect(result.content).toHaveLength(1);
    const parsed = JSON.parse(result.content[0].text);
    expect(parsed.matchesFound).toBe(1);
    expect(parsed.matches[0].title).toBe("TypeScript 6.0 Released");
    expect(parsed.matches[0].matchedKeywords).toContain("typescript");
  });
});

describe("analyzeFeedTool", () => {
  const originalEnv = process.env.RSS_INTEL_API_KEY;

  beforeEach(() => {
    delete process.env.RSS_INTEL_API_KEY;
  });

  afterEach(() => {
    if (originalEnv !== undefined) {
      process.env.RSS_INTEL_API_KEY = originalEnv;
    } else {
      delete process.env.RSS_INTEL_API_KEY;
    }
    vi.restoreAllMocks();
  });

  it("has correct name", () => {
    expect(analyzeFeedTool.name).toBe("analyze_feed");
  });

  it("has description", () => {
    expect(analyzeFeedTool.description).toBeTruthy();
    expect(typeof analyzeFeedTool.description).toBe("string");
  });

  it("has schema with url field", () => {
    const schema = analyzeFeedTool.schema;

    // Valid input
    const valid = schema.safeParse({ url: "https://example.com/feed.xml" });
    expect(valid.success).toBe(true);

    // Invalid URL
    const invalidUrl = schema.safeParse({ url: "not-a-url" });
    expect(invalidUrl.success).toBe(false);
  });

  it("throws error without RSS_INTEL_API_KEY", async () => {
    await expect(
      analyzeFeedTool.handler({ url: "https://example.com/feed.xml" }),
    ).rejects.toThrow("RSS Intelligence Pro subscription");
  });

  it("works with RSS_INTEL_API_KEY set", async () => {
    process.env.RSS_INTEL_API_KEY = "test-key";

    const mockFeedParser = await import("../../src/lib/feed-parser.js");
    vi.spyOn(mockFeedParser, "fetchFeed").mockResolvedValueOnce({
      title: "Tech Blog",
      description: "A tech blog",
      link: "https://example.com",
      language: "en",
      entries: [
        {
          title: "Post 1",
          link: "https://example.com/1",
          pubDate: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString(),
          summary: "Summary 1",
          author: "Author",
          categories: ["javascript", "web"],
        },
        {
          title: "Post 2",
          link: "https://example.com/2",
          pubDate: new Date(Date.now() - 14 * 24 * 60 * 60 * 1000).toISOString(),
          summary: "Summary 2",
          author: "Author",
          categories: ["javascript", "nodejs"],
        },
      ],
    });

    const result = await analyzeFeedTool.handler({
      url: "https://example.com/feed.xml",
    });

    expect(result.content).toHaveLength(1);
    const parsed = JSON.parse(result.content[0].text);
    expect(parsed.feedTitle).toBe("Tech Blog");
    expect(parsed.postsCount).toBe(2);
    expect(parsed.isActive).toBe(true);
    expect(parsed.topCategories).toBeDefined();
    expect(parsed.averagePostsPerWeek).toBeGreaterThan(0);
  });
});
