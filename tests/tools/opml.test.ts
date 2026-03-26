import { describe, it, expect } from "vitest";
import { importOPMLTool, exportOPMLTool } from "../../src/tools/opml.js";

describe("importOPMLTool", () => {
  it("has correct name", () => {
    expect(importOPMLTool.name).toBe("import_opml");
  });

  it("has description", () => {
    expect(importOPMLTool.description).toBeTruthy();
    expect(typeof importOPMLTool.description).toBe("string");
  });

  it("has schema with opml_content field", () => {
    const schema = importOPMLTool.schema;

    // Valid input
    const valid = schema.safeParse({ opml_content: "<opml>...</opml>" });
    expect(valid.success).toBe(true);

    // Missing field
    const missing = schema.safeParse({});
    expect(missing.success).toBe(false);
  });

  it("has handler function", () => {
    expect(typeof importOPMLTool.handler).toBe("function");
  });

  it("handler parses valid OPML and returns feeds in MCP format", async () => {
    const opmlContent = `<?xml version="1.0" encoding="UTF-8"?>
<opml version="2.0">
  <head><title>Test</title></head>
  <body>
    <outline text="Tech" title="Tech">
      <outline type="rss" text="Hacker News" title="Hacker News" xmlUrl="https://news.ycombinator.com/rss" htmlUrl="https://news.ycombinator.com" />
    </outline>
    <outline type="rss" text="BBC News" title="BBC News" xmlUrl="https://feeds.bbci.co.uk/news/rss.xml" htmlUrl="https://www.bbc.co.uk/news" />
  </body>
</opml>`;

    const result = await importOPMLTool.handler({ opml_content: opmlContent });

    expect(result.content).toHaveLength(1);
    expect(result.content[0].type).toBe("text");
    const parsed = JSON.parse(result.content[0].text);
    expect(parsed.feedCount).toBe(2);
    expect(parsed.feeds).toHaveLength(2);
    expect(parsed.feeds[0].title).toBe("Hacker News");
    expect(parsed.feeds[0].xmlUrl).toBe("https://news.ycombinator.com/rss");
    expect(parsed.feeds[0].category).toBe("Tech");
  });

  it("handler throws on invalid OPML", async () => {
    await expect(
      importOPMLTool.handler({ opml_content: "not xml" }),
    ).rejects.toThrow("Invalid OPML");
  });
});

describe("exportOPMLTool", () => {
  it("has correct name", () => {
    expect(exportOPMLTool.name).toBe("export_opml");
  });

  it("has description", () => {
    expect(exportOPMLTool.description).toBeTruthy();
    expect(typeof exportOPMLTool.description).toBe("string");
  });

  it("has schema with feeds and title fields", () => {
    const schema = exportOPMLTool.schema;

    // Valid input
    const valid = schema.safeParse({
      feeds: [
        { title: "Feed 1", xmlUrl: "https://example.com/feed.xml" },
      ],
      title: "My Feeds",
    });
    expect(valid.success).toBe(true);

    // Default title
    const withDefault = schema.safeParse({
      feeds: [
        { title: "Feed 1", xmlUrl: "https://example.com/feed.xml" },
      ],
    });
    expect(withDefault.success).toBe(true);
    if (withDefault.success) {
      expect(withDefault.data.title).toBe("My Feeds");
    }

    // Invalid feed URL
    const invalidUrl = schema.safeParse({
      feeds: [
        { title: "Feed 1", xmlUrl: "not-a-url" },
      ],
    });
    expect(invalidUrl.success).toBe(false);

    // Empty feeds array is valid
    const emptyFeeds = schema.safeParse({ feeds: [] });
    expect(emptyFeeds.success).toBe(true);
  });

  it("has handler function", () => {
    expect(typeof exportOPMLTool.handler).toBe("function");
  });

  it("handler generates valid OPML XML", async () => {
    const result = await exportOPMLTool.handler({
      feeds: [
        {
          title: "Hacker News",
          xmlUrl: "https://news.ycombinator.com/rss",
          htmlUrl: "https://news.ycombinator.com",
          category: "Tech",
        },
        {
          title: "BBC News",
          xmlUrl: "https://feeds.bbci.co.uk/news/rss.xml",
        },
      ],
      title: "My Test Feeds",
    });

    expect(result.content).toHaveLength(1);
    expect(result.content[0].type).toBe("text");
    const xml = result.content[0].text;
    expect(xml).toContain('<?xml version="1.0"');
    expect(xml).toContain("<opml");
    expect(xml).toContain("My Test Feeds");
    expect(xml).toContain("Hacker News");
    expect(xml).toContain("https://news.ycombinator.com/rss");
    expect(xml).toContain("BBC News");
  });
});
