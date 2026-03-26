import { describe, it, expect, vi } from "vitest";
import { fetchFeedTool, discoverFeedsTool } from "../../src/tools/feed.js";

describe("fetchFeedTool", () => {
  it("has correct name", () => {
    expect(fetchFeedTool.name).toBe("fetch_feed");
  });

  it("has description", () => {
    expect(fetchFeedTool.description).toBeTruthy();
    expect(typeof fetchFeedTool.description).toBe("string");
  });

  it("has schema with url and limit fields", () => {
    const schema = fetchFeedTool.schema;

    // Valid input
    const valid = schema.safeParse({ url: "https://example.com/feed.xml", limit: 10 });
    expect(valid.success).toBe(true);

    // Default limit
    const withDefault = schema.safeParse({ url: "https://example.com/feed.xml" });
    expect(withDefault.success).toBe(true);
    if (withDefault.success) {
      expect(withDefault.data.limit).toBe(20);
    }

    // Invalid URL
    const invalidUrl = schema.safeParse({ url: "not-a-url" });
    expect(invalidUrl.success).toBe(false);

    // Limit too large
    const limitTooLarge = schema.safeParse({ url: "https://example.com/feed.xml", limit: 200 });
    expect(limitTooLarge.success).toBe(false);

    // Limit too small
    const limitTooSmall = schema.safeParse({ url: "https://example.com/feed.xml", limit: 0 });
    expect(limitTooSmall.success).toBe(false);
  });

  it("has handler function", () => {
    expect(typeof fetchFeedTool.handler).toBe("function");
  });

  it("handler calls fetchFeed and returns MCP content format", async () => {
    const mockFeedParser = await import("../../src/lib/feed-parser.js");
    vi.spyOn(mockFeedParser, "fetchFeed").mockResolvedValueOnce({
      title: "Test Feed",
      description: "A test feed",
      link: "https://example.com",
      language: "en",
      entries: [
        {
          title: "Entry 1",
          link: "https://example.com/1",
          pubDate: "2026-03-27T00:00:00Z",
          summary: "Summary 1",
          author: "Author",
          categories: ["tech"],
        },
      ],
    });

    const result = await fetchFeedTool.handler({
      url: "https://example.com/feed.xml",
      limit: 10,
    });

    expect(result.content).toHaveLength(1);
    expect(result.content[0].type).toBe("text");
    const parsed = JSON.parse(result.content[0].text);
    expect(parsed.title).toBe("Test Feed");
    expect(parsed.entries).toHaveLength(1);
  });
});

describe("discoverFeedsTool", () => {
  it("has correct name", () => {
    expect(discoverFeedsTool.name).toBe("discover_feeds");
  });

  it("has description", () => {
    expect(discoverFeedsTool.description).toBeTruthy();
    expect(typeof discoverFeedsTool.description).toBe("string");
  });

  it("has schema with url field", () => {
    const schema = discoverFeedsTool.schema;

    // Valid input
    const valid = schema.safeParse({ url: "https://example.com" });
    expect(valid.success).toBe(true);

    // Invalid URL
    const invalidUrl = schema.safeParse({ url: "not-a-url" });
    expect(invalidUrl.success).toBe(false);

    // Missing URL
    const missing = schema.safeParse({});
    expect(missing.success).toBe(false);
  });

  it("has handler function", () => {
    expect(typeof discoverFeedsTool.handler).toBe("function");
  });

  it("handler calls discoverFeeds and returns MCP content format", async () => {
    const mockDiscovery = await import("../../src/lib/feed-discovery.js");
    vi.spyOn(mockDiscovery, "discoverFeeds").mockResolvedValueOnce([
      {
        url: "https://example.com/feed.xml",
        title: "Main Feed",
        type: "rss",
      },
    ]);

    const result = await discoverFeedsTool.handler({
      url: "https://example.com",
    });

    expect(result.content).toHaveLength(1);
    expect(result.content[0].type).toBe("text");
    const parsed = JSON.parse(result.content[0].text);
    expect(parsed.feedsFound).toBe(1);
    expect(parsed.feeds).toHaveLength(1);
    expect(parsed.feeds[0].url).toBe("https://example.com/feed.xml");
  });
});
