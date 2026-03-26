import { describe, it, expect, vi, beforeEach } from "vitest";
import { fetchArticle } from "../../src/lib/article-extractor.js";

// Mock @extractus/article-extractor
vi.mock("@extractus/article-extractor", () => ({
  extract: vi.fn(),
}));

import { extract } from "@extractus/article-extractor";

const mockExtract = extract as ReturnType<typeof vi.fn>;

describe("fetchArticle", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("should extract a valid article", async () => {
    mockExtract.mockResolvedValue({
      title: "Test Article",
      content: "<p>Article body content here</p>",
      author: "Jane Doe",
      published: "2024-01-15T10:00:00Z",
      source: "https://example.com",
      description: "A test article about testing",
    });

    const result = await fetchArticle("https://example.com/article");

    expect(result).toEqual({
      title: "Test Article",
      content: "<p>Article body content here</p>",
      author: "Jane Doe",
      publishedDate: "2024-01-15T10:00:00Z",
      source: "https://example.com",
      description: "A test article about testing",
    });

    expect(mockExtract).toHaveBeenCalledWith("https://example.com/article");
  });

  it("should handle missing fields from extract result", async () => {
    mockExtract.mockResolvedValue({
      title: "Minimal Article",
      content: "<p>Content</p>",
    });

    const result = await fetchArticle("https://example.com/article");

    expect(result.title).toBe("Minimal Article");
    expect(result.content).toBe("<p>Content</p>");
    expect(result.author).toBe("");
    expect(result.publishedDate).toBe("");
    expect(result.source).toBe("https://example.com/article");
    expect(result.description).toBe("");
  });

  it("should throw on empty URL", async () => {
    await expect(fetchArticle("")).rejects.toThrow(
      "Invalid article URL: URL must be a non-empty string"
    );
  });

  it("should throw on invalid URL", async () => {
    await expect(fetchArticle("not-valid")).rejects.toThrow(
      'Invalid article URL: "not-valid" is not a valid URL'
    );
  });

  it("should throw on unsupported protocol", async () => {
    await expect(fetchArticle("ftp://example.com")).rejects.toThrow(
      'Invalid article URL: unsupported protocol "ftp:"'
    );
  });

  it("should throw when extract returns null", async () => {
    mockExtract.mockResolvedValue(null);

    await expect(
      fetchArticle("https://example.com/not-an-article")
    ).rejects.toThrow(
      'No article content could be extracted from "https://example.com/not-an-article"'
    );
  });

  it("should wrap extraction errors", async () => {
    mockExtract.mockRejectedValue(new Error("Network failure"));

    await expect(
      fetchArticle("https://example.com/article")
    ).rejects.toThrow(
      'Failed to extract article from "https://example.com/article": Network failure'
    );
  });
});
