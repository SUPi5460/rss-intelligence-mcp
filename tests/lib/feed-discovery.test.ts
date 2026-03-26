import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { discoverFeeds } from "../../src/lib/feed-discovery.js";

describe("discoverFeeds", () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    vi.clearAllMocks();
    globalThis.fetch = vi.fn();
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  const mockFetch = () => globalThis.fetch as ReturnType<typeof vi.fn>;

  it("should discover feeds from link tags", async () => {
    const html = `
      <html>
        <head>
          <link rel="alternate" type="application/rss+xml" title="RSS Feed" href="/feed.xml" />
          <link rel="alternate" type="application/atom+xml" title="Atom Feed" href="/atom.xml" />
        </head>
        <body></body>
      </html>
    `;

    mockFetch().mockImplementation(async (url: string) => {
      if (url === "https://example.com") {
        return new Response(html, {
          status: 200,
          headers: { "content-type": "text/html" },
        });
      }
      // Common path probes return 404
      return new Response("", { status: 404 });
    });

    const feeds = await discoverFeeds("https://example.com");

    expect(feeds).toContainEqual({
      url: "https://example.com/feed.xml",
      title: "RSS Feed",
      type: "rss",
    });
    expect(feeds).toContainEqual({
      url: "https://example.com/atom.xml",
      title: "Atom Feed",
      type: "atom",
    });
  });

  it("should discover feeds from common paths", async () => {
    mockFetch().mockImplementation(async (url: string) => {
      if (url === "https://example.com") {
        return new Response("<html><head></head><body></body></html>", {
          status: 200,
          headers: { "content-type": "text/html" },
        });
      }
      if (url === "https://example.com/feed") {
        return new Response("<rss></rss>", {
          status: 200,
          headers: { "content-type": "application/rss+xml" },
        });
      }
      if (url === "https://example.com/atom.xml") {
        return new Response("<feed></feed>", {
          status: 200,
          headers: { "content-type": "application/atom+xml" },
        });
      }
      return new Response("", { status: 404 });
    });

    const feeds = await discoverFeeds("https://example.com");

    expect(feeds).toContainEqual({
      url: "https://example.com/feed",
      title: "",
      type: "rss",
    });
    expect(feeds).toContainEqual({
      url: "https://example.com/atom.xml",
      title: "",
      type: "atom",
    });
  });

  it("should deduplicate feeds found via both methods", async () => {
    const html = `
      <html><head>
        <link rel="alternate" type="application/rss+xml" title="RSS" href="/feed" />
      </head><body></body></html>
    `;

    mockFetch().mockImplementation(async (url: string) => {
      if (url === "https://example.com") {
        return new Response(html, {
          status: 200,
          headers: { "content-type": "text/html" },
        });
      }
      if (url === "https://example.com/feed") {
        return new Response("<rss></rss>", {
          status: 200,
          headers: { "content-type": "application/rss+xml" },
        });
      }
      return new Response("", { status: 404 });
    });

    const feeds = await discoverFeeds("https://example.com");
    const feedUrls = feeds.map((f) => f.url);
    const uniqueFeedUrls = new Set(feedUrls);
    expect(feedUrls.length).toBe(uniqueFeedUrls.size);
  });

  it("should handle absolute href in link tags", async () => {
    const html = `
      <html><head>
        <link rel="alternate" type="application/rss+xml" title="Full URL" href="https://feeds.example.com/main.xml" />
      </head><body></body></html>
    `;

    mockFetch().mockImplementation(async (url: string) => {
      if (url === "https://example.com") {
        return new Response(html, {
          status: 200,
          headers: { "content-type": "text/html" },
        });
      }
      return new Response("", { status: 404 });
    });

    const feeds = await discoverFeeds("https://example.com");
    expect(feeds).toContainEqual({
      url: "https://feeds.example.com/main.xml",
      title: "Full URL",
      type: "rss",
    });
  });

  it("should return empty array when no feeds found", async () => {
    mockFetch().mockImplementation(async () => {
      return new Response("<html><body>No feeds here</body></html>", {
        status: 200,
        headers: { "content-type": "text/html" },
      });
    });

    // All common path probes return non-xml
    mockFetch().mockImplementation(async () => {
      return new Response("Not found", {
        status: 404,
        headers: { "content-type": "text/html" },
      });
    });

    const feeds = await discoverFeeds("https://example.com");
    expect(feeds).toEqual([]);
  });

  it("should throw on empty URL", async () => {
    await expect(discoverFeeds("")).rejects.toThrow(
      "Invalid URL: URL must be a non-empty string"
    );
  });

  it("should throw on invalid URL", async () => {
    await expect(discoverFeeds("not-a-url")).rejects.toThrow(
      'Invalid URL: "not-a-url" is not a valid URL'
    );
  });

  it("should throw on unsupported protocol", async () => {
    await expect(discoverFeeds("ftp://example.com")).rejects.toThrow(
      'Invalid URL: unsupported protocol "ftp:"'
    );
  });

  it("should handle network errors gracefully", async () => {
    mockFetch().mockRejectedValue(new Error("Network error"));

    const feeds = await discoverFeeds("https://example.com");
    expect(feeds).toEqual([]);
  });
});
