import { describe, it, expect } from "vitest";
import { parseOPML, generateOPML } from "../../src/lib/opml-handler.js";
import type { OPMLFeed } from "../../src/lib/opml-handler.js";

describe("parseOPML", () => {
  it("should parse feeds from valid OPML", () => {
    const opml = `<?xml version="1.0" encoding="UTF-8"?>
<opml version="2.0">
  <head><title>My Feeds</title></head>
  <body>
    <outline type="rss" text="TechCrunch" title="TechCrunch" xmlUrl="https://techcrunch.com/feed/" htmlUrl="https://techcrunch.com" />
    <outline type="rss" text="Hacker News" title="Hacker News" xmlUrl="https://news.ycombinator.com/rss" htmlUrl="https://news.ycombinator.com" />
  </body>
</opml>`;

    const feeds = parseOPML(opml);

    expect(feeds).toHaveLength(2);
    expect(feeds[0]).toEqual({
      title: "TechCrunch",
      xmlUrl: "https://techcrunch.com/feed/",
      htmlUrl: "https://techcrunch.com",
      category: "",
    });
    expect(feeds[1]).toEqual({
      title: "Hacker News",
      xmlUrl: "https://news.ycombinator.com/rss",
      htmlUrl: "https://news.ycombinator.com",
      category: "",
    });
  });

  it("should parse feeds with categories", () => {
    const opml = `<?xml version="1.0" encoding="UTF-8"?>
<opml version="2.0">
  <head><title>Categorized Feeds</title></head>
  <body>
    <outline text="Technology" title="Technology">
      <outline type="rss" text="Ars Technica" xmlUrl="https://arstechnica.com/feed/" htmlUrl="https://arstechnica.com" />
    </outline>
    <outline text="News" title="News">
      <outline type="rss" text="BBC News" xmlUrl="https://feeds.bbci.co.uk/news/rss.xml" htmlUrl="https://bbc.co.uk/news" />
    </outline>
  </body>
</opml>`;

    const feeds = parseOPML(opml);

    expect(feeds).toHaveLength(2);
    expect(feeds[0].title).toBe("Ars Technica");
    expect(feeds[0].category).toBe("Technology");
    expect(feeds[1].title).toBe("BBC News");
    expect(feeds[1].category).toBe("News");
  });

  it("should handle empty OPML", () => {
    const opml = `<?xml version="1.0"?>
<opml version="2.0">
  <head><title>Empty</title></head>
  <body>
  </body>
</opml>`;

    const feeds = parseOPML(opml);
    expect(feeds).toHaveLength(0);
  });

  it("should throw on non-string input", () => {
    expect(() => parseOPML("")).toThrow(
      "Invalid OPML: content must be a non-empty string"
    );
  });

  it("should throw on missing opml root element", () => {
    expect(() => parseOPML("<html><body>Not OPML</body></html>")).toThrow(
      "Invalid OPML: missing <opml> root element"
    );
  });

  it("should handle feeds without title attribute", () => {
    const opml = `<?xml version="1.0"?>
<opml version="2.0">
  <head><title>Test</title></head>
  <body>
    <outline type="rss" xmlUrl="https://example.com/feed" htmlUrl="https://example.com" />
  </body>
</opml>`;

    const feeds = parseOPML(opml);
    expect(feeds).toHaveLength(1);
    expect(feeds[0].title).toBe("");
    expect(feeds[0].xmlUrl).toBe("https://example.com/feed");
  });

  it("should decode XML entities in attributes", () => {
    const opml = `<?xml version="1.0"?>
<opml version="2.0">
  <head><title>Entity Test</title></head>
  <body>
    <outline type="rss" text="Feed &amp; More" title="Feed &amp; More" xmlUrl="https://example.com/feed?a=1&amp;b=2" htmlUrl="https://example.com" />
    <outline type="rss" text="&quot;Quoted&quot; Feed" xmlUrl="https://example.com/quoted" htmlUrl="https://example.com" />
    <outline type="rss" text="&lt;Special&gt; &apos;Feed&apos;" xmlUrl="https://example.com/special" htmlUrl="https://example.com" />
  </body>
</opml>`;

    const feeds = parseOPML(opml);

    expect(feeds).toHaveLength(3);
    expect(feeds[0].title).toBe("Feed & More");
    expect(feeds[0].xmlUrl).toBe("https://example.com/feed?a=1&b=2");
    expect(feeds[1].title).toBe('"Quoted" Feed');
    expect(feeds[2].title).toBe("<Special> 'Feed'");
  });

  it("should parse multi-line outline elements", () => {
    const opml = `<?xml version="1.0"?>
<opml version="2.0">
  <head><title>Multi-line Test</title></head>
  <body>
    <outline
      type="rss"
      text="Multi Line Feed"
      title="Multi Line Feed"
      xmlUrl="https://example.com/multiline"
      htmlUrl="https://example.com" />
  </body>
</opml>`;

    const feeds = parseOPML(opml);
    expect(feeds).toHaveLength(1);
    expect(feeds[0].title).toBe("Multi Line Feed");
    expect(feeds[0].xmlUrl).toBe("https://example.com/multiline");
  });
});

describe("generateOPML", () => {
  it("should generate valid OPML from feeds", () => {
    const feeds: OPMLFeed[] = [
      {
        title: "TechCrunch",
        xmlUrl: "https://techcrunch.com/feed/",
        htmlUrl: "https://techcrunch.com",
        category: "",
      },
    ];

    const result = generateOPML(feeds, "My Feeds");

    expect(result).toContain('<?xml version="1.0" encoding="UTF-8"?>');
    expect(result).toContain('<opml version="2.0">');
    expect(result).toContain("<title>My Feeds</title>");
    expect(result).toContain('text="TechCrunch"');
    expect(result).toContain('xmlUrl="https://techcrunch.com/feed/"');
    expect(result).toContain("</opml>");
  });

  it("should group feeds by category", () => {
    const feeds: OPMLFeed[] = [
      {
        title: "Feed A",
        xmlUrl: "https://a.com/feed",
        htmlUrl: "https://a.com",
        category: "Tech",
      },
      {
        title: "Feed B",
        xmlUrl: "https://b.com/feed",
        htmlUrl: "https://b.com",
        category: "Tech",
      },
      {
        title: "Feed C",
        xmlUrl: "https://c.com/feed",
        htmlUrl: "https://c.com",
        category: "News",
      },
    ];

    const result = generateOPML(feeds);

    // Should have category outlines
    expect(result).toContain('text="Tech"');
    expect(result).toContain('text="News"');
    // All feeds should be present
    expect(result).toContain('text="Feed A"');
    expect(result).toContain('text="Feed B"');
    expect(result).toContain('text="Feed C"');
  });

  it("should use default title when none provided", () => {
    const result = generateOPML([]);
    expect(result).toContain("<title>RSS Intelligence MCP Feeds</title>");
  });

  it("should escape XML special characters", () => {
    const feeds: OPMLFeed[] = [
      {
        title: 'Feed & "Stuff" <test>',
        xmlUrl: "https://example.com/feed?a=1&b=2",
        htmlUrl: "https://example.com",
        category: "",
      },
    ];

    const result = generateOPML(feeds);

    expect(result).toContain("Feed &amp; &quot;Stuff&quot; &lt;test&gt;");
    expect(result).toContain("https://example.com/feed?a=1&amp;b=2");
  });

  it("should generate empty body for empty feeds array", () => {
    const result = generateOPML([]);

    expect(result).toContain("<body>");
    expect(result).toContain("</body>");
    expect(result).not.toContain("<outline");
  });

  it("should roundtrip: generate then parse", () => {
    const original: OPMLFeed[] = [
      {
        title: "Feed Alpha",
        xmlUrl: "https://alpha.com/feed",
        htmlUrl: "https://alpha.com",
        category: "Cat1",
      },
      {
        title: "Feed Beta",
        xmlUrl: "https://beta.com/feed",
        htmlUrl: "https://beta.com",
        category: "Cat1",
      },
      {
        title: "Feed Gamma",
        xmlUrl: "https://gamma.com/feed",
        htmlUrl: "https://gamma.com",
        category: "",
      },
    ];

    const opmlXml = generateOPML(original, "Roundtrip Test");
    const parsed = parseOPML(opmlXml);

    expect(parsed).toHaveLength(3);
    expect(parsed[0].title).toBe("Feed Alpha");
    expect(parsed[0].xmlUrl).toBe("https://alpha.com/feed");
    expect(parsed[0].category).toBe("Cat1");
    expect(parsed[2].title).toBe("Feed Gamma");
    expect(parsed[2].category).toBe("");
  });
});
