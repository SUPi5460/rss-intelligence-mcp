import { describe, it, expect, vi } from "vitest";
import { fetchArticleTool } from "../../src/tools/article.js";

describe("fetchArticleTool", () => {
  it("has correct name", () => {
    expect(fetchArticleTool.name).toBe("fetch_article");
  });

  it("has description", () => {
    expect(fetchArticleTool.description).toBeTruthy();
    expect(typeof fetchArticleTool.description).toBe("string");
  });

  it("has schema with url field", () => {
    const schema = fetchArticleTool.schema;

    // Valid input
    const valid = schema.safeParse({ url: "https://example.com/article" });
    expect(valid.success).toBe(true);

    // Invalid URL
    const invalidUrl = schema.safeParse({ url: "not-a-url" });
    expect(invalidUrl.success).toBe(false);

    // Missing URL
    const missing = schema.safeParse({});
    expect(missing.success).toBe(false);
  });

  it("has handler function", () => {
    expect(typeof fetchArticleTool.handler).toBe("function");
  });

  it("handler calls fetchArticle and returns MCP content format", async () => {
    const mockExtractor = await import("../../src/lib/article-extractor.js");
    vi.spyOn(mockExtractor, "fetchArticle").mockResolvedValueOnce({
      title: "Test Article",
      content: "<p>Article content</p>",
      author: "Author Name",
      publishedDate: "2026-03-27T00:00:00Z",
      source: "https://example.com",
      description: "A test article",
    });

    const result = await fetchArticleTool.handler({
      url: "https://example.com/article",
    });

    expect(result.content).toHaveLength(1);
    expect(result.content[0].type).toBe("text");
    const parsed = JSON.parse(result.content[0].text);
    expect(parsed.title).toBe("Test Article");
    expect(parsed.content).toBe("<p>Article content</p>");
    expect(parsed.author).toBe("Author Name");
  });
});
