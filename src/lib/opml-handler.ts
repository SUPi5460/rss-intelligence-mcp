export interface OPMLFeed {
  title: string;
  xmlUrl: string;
  htmlUrl: string;
  category: string;
}

// Regex-based OPML parser (avoids ESM compatibility issues with opml package)
// Uses full-content regex matching for robustness across multi-line elements

const ATTR_REGEX = /(\w+)\s*=\s*["']([^"']*?)["']/gi;

function decodeXmlEntities(str: string): string {
  return str
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'");
}

function parseAttributes(tag: string): Record<string, string> {
  const attrs: Record<string, string> = {};
  const regex = new RegExp(ATTR_REGEX.source, ATTR_REGEX.flags);
  let match: RegExpExecArray | null;
  while ((match = regex.exec(tag)) !== null) {
    attrs[match[1].toLowerCase()] = decodeXmlEntities(match[2]);
  }
  return attrs;
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

export function parseOPML(xmlContent: string): OPMLFeed[] {
  if (!xmlContent || typeof xmlContent !== "string") {
    throw new Error("Invalid OPML: content must be a non-empty string");
  }

  if (!xmlContent.includes("<opml") && !xmlContent.includes("<OPML")) {
    throw new Error("Invalid OPML: missing <opml> root element");
  }

  const feeds: OPMLFeed[] = [];

  // Step 1: Find category containers (outline elements with children but no xmlUrl)
  // Extract category context by finding outline elements that contain nested outlines
  const categoryRegex =
    /<outline\b(?=[^>]*(?:text|title)\s*=)[^>]*(?!xmlUrl|xmlurl)[^>]*>[\s\S]*?<\/outline>/gi;
  const categoryMap = new Map<string, string>();

  // Build a simple category context map by scanning outline nesting
  // Find all category outlines: those with text/title but no xmlUrl, followed by child outlines
  const catContainerRegex =
    /<outline\b([^>]*)>[\s\S]*?<\/outline>/gi;
  let catMatch: RegExpExecArray | null;
  while ((catMatch = catContainerRegex.exec(xmlContent)) !== null) {
    const outerAttrs = parseAttributes(catMatch[0].slice(0, catMatch[0].indexOf(">")));
    // If this outline has no xmlUrl, it's a category container
    if (!outerAttrs.xmlurl && (outerAttrs.text || outerAttrs.title)) {
      const categoryName = outerAttrs.text ?? outerAttrs.title ?? "";
      // Find all feed outlines within this container
      const innerFeedRegex = /<outline\b[^>]*xmlUrl\s*=\s*["'][^"']*["'][^>]*\/?>/gi;
      let innerMatch: RegExpExecArray | null;
      const innerContent = catMatch[0];
      while ((innerMatch = innerFeedRegex.exec(innerContent)) !== null) {
        const innerAttrs = parseAttributes(innerMatch[0]);
        const innerXmlUrl = innerAttrs.xmlurl ?? "";
        if (innerXmlUrl) {
          categoryMap.set(innerXmlUrl, categoryName);
        }
      }
    }
  }

  // Step 2: Find all outline elements with xmlUrl across the entire content
  const outlineRegex = /<outline\b[^>]*xmlUrl\s*=\s*["'][^"']*["'][^>]*\/?>/gi;
  let match: RegExpExecArray | null;
  while ((match = outlineRegex.exec(xmlContent)) !== null) {
    const attrs = parseAttributes(match[0]);
    const xmlUrl = attrs.xmlurl ?? "";
    if (xmlUrl) {
      feeds.push({
        title: attrs.text ?? attrs.title ?? "",
        xmlUrl,
        htmlUrl: attrs.htmlurl ?? "",
        category: categoryMap.get(xmlUrl) ?? "",
      });
    }
  }

  return feeds;
}

export function generateOPML(feeds: OPMLFeed[], title?: string): string {
  if (!Array.isArray(feeds)) {
    throw new Error("Invalid feeds: must be an array");
  }

  const opmlTitle = title ?? "RSS Intelligence MCP Feeds";
  const now = new Date().toUTCString();

  // Group feeds by category
  const grouped = new Map<string, OPMLFeed[]>();
  for (const feed of feeds) {
    const cat = feed.category || "";
    if (!grouped.has(cat)) {
      grouped.set(cat, []);
    }
    grouped.get(cat)!.push(feed);
  }

  const bodyLines: string[] = [];

  for (const [category, categoryFeeds] of grouped) {
    if (category) {
      bodyLines.push(
        `      <outline text="${escapeXml(category)}" title="${escapeXml(category)}">`
      );
    }

    for (const feed of categoryFeeds) {
      const indent = category ? "        " : "      ";
      bodyLines.push(
        `${indent}<outline type="rss" text="${escapeXml(feed.title)}" title="${escapeXml(feed.title)}" xmlUrl="${escapeXml(feed.xmlUrl)}" htmlUrl="${escapeXml(feed.htmlUrl)}" />`
      );
    }

    if (category) {
      bodyLines.push("      </outline>");
    }
  }

  return `<?xml version="1.0" encoding="UTF-8"?>
<opml version="2.0">
  <head>
    <title>${escapeXml(opmlTitle)}</title>
    <dateCreated>${now}</dateCreated>
  </head>
  <body>
${bodyLines.join("\n")}
  </body>
</opml>`;
}
