import { describe, it, expect, vi, beforeEach } from "vitest";
import { fetchFeed } from "../../src/lib/feed-parser.js";

// Mock rss-parser
vi.mock("rss-parser", () => {
  const MockParser = vi.fn();
  MockParser.prototype.parseURL = vi.fn();
  return { default: MockParser };
});

import Parser from "rss-parser";

const mockParseURL = Parser.prototype.parseURL as ReturnType<typeof vi.fn>;

describe("fetchFeed", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("should parse a valid RSS feed", async () => {
    mockParseURL.mockResolvedValue({
      title: "Test Blog",
      description: "A test blog",
      link: "https://example.com",
      language: "en",
      items: [
        {
          title: "Post 1",
          link: "https://example.com/post-1",
          pubDate: "Mon, 01 Jan 2024 00:00:00 GMT",
          contentSnippet: "Summary of post 1",
          creator: "Author A",
          categories: ["tech", "news"],
        },
        {
          title: "Post 2",
          link: "https://example.com/post-2",
          isoDate: "2024-01-02T00:00:00Z",
          content: "<p>Full content of post 2</p>",
          author: "Author B",
          categories: [],
        },
      ],
    });

    const result = await fetchFeed("https://example.com/feed");

    expect(result.title).toBe("Test Blog");
    expect(result.description).toBe("A test blog");
    expect(result.link).toBe("https://example.com");
    expect(result.language).toBe("en");
    expect(result.entries).toHaveLength(2);

    expect(result.entries[0]).toEqual({
      title: "Post 1",
      link: "https://example.com/post-1",
      pubDate: "Mon, 01 Jan 2024 00:00:00 GMT",
      summary: "Summary of post 1",
      author: "Author A",
      categories: ["tech", "news"],
    });

    expect(result.entries[1]).toEqual({
      title: "Post 2",
      link: "https://example.com/post-2",
      pubDate: "2024-01-02T00:00:00Z",
      summary: "<p>Full content of post 2</p>",
      author: "Author B",
      categories: [],
    });
  });

  it("should handle missing item fields gracefully", async () => {
    mockParseURL.mockResolvedValue({
      title: "Sparse Feed",
      items: [
        {
          // minimal item — most fields missing
        },
      ],
    });

    const result = await fetchFeed("https://example.com/feed");

    expect(result.entries[0]).toEqual({
      title: "",
      link: "",
      pubDate: "",
      summary: "",
      author: "",
      categories: [],
    });
  });

  it("should respect the limit parameter", async () => {
    const items = Array.from({ length: 50 }, (_, i) => ({
      title: `Post ${i}`,
      link: `https://example.com/post-${i}`,
      pubDate: "2024-01-01",
      contentSnippet: `Summary ${i}`,
      creator: "Author",
      categories: [],
    }));

    mockParseURL.mockResolvedValue({
      title: "Big Feed",
      items,
    });

    const result = await fetchFeed("https://example.com/feed", 5);
    expect(result.entries).toHaveLength(5);
    expect(result.entries[0].title).toBe("Post 0");
    expect(result.entries[4].title).toBe("Post 4");
  });

  it("should default limit to 20", async () => {
    const items = Array.from({ length: 30 }, (_, i) => ({
      title: `Post ${i}`,
      link: `https://example.com/post-${i}`,
    }));

    mockParseURL.mockResolvedValue({
      title: "Big Feed",
      items,
    });

    const result = await fetchFeed("https://example.com/feed");
    expect(result.entries).toHaveLength(20);
  });

  it("should throw on empty URL", async () => {
    await expect(fetchFeed("")).rejects.toThrow(
      "Invalid feed URL: URL must be a non-empty string"
    );
  });

  it("should throw on invalid URL", async () => {
    await expect(fetchFeed("not-a-url")).rejects.toThrow(
      'Invalid feed URL: "not-a-url" is not a valid URL'
    );
  });

  it("should throw on unsupported protocol", async () => {
    await expect(fetchFeed("ftp://example.com/feed")).rejects.toThrow(
      'Invalid feed URL: unsupported protocol "ftp:"'
    );
  });

  it("should wrap network errors", async () => {
    mockParseURL.mockRejectedValue(new Error("ECONNREFUSED"));

    await expect(fetchFeed("https://example.com/feed")).rejects.toThrow(
      "Network error fetching feed: ECONNREFUSED"
    );
  });

  it("should wrap timeout errors", async () => {
    mockParseURL.mockRejectedValue(new Error("Request timeout"));

    await expect(fetchFeed("https://example.com/feed")).rejects.toThrow(
      "Timeout fetching feed"
    );
  });

  it("should wrap parse errors", async () => {
    mockParseURL.mockRejectedValue(new Error("Not a feed"));

    await expect(fetchFeed("https://example.com/feed")).rejects.toThrow(
      'Failed to parse feed from "https://example.com/feed": Not a feed'
    );
  });

  it("should handle feed with no items", async () => {
    mockParseURL.mockResolvedValue({
      title: "Empty Feed",
      description: "Nothing here",
      link: "https://example.com",
      language: "en",
    });

    const result = await fetchFeed("https://example.com/feed");
    expect(result.entries).toHaveLength(0);
  });
});
