import { validateUrl } from "./url-validator.js";

export interface DiscoveredFeed {
  url: string;
  title: string;
  type: "rss" | "atom" | "unknown";
}

const TIMEOUT_MS = 10_000;

const COMMON_FEED_PATHS = [
  "/feed",
  "/rss",
  "/atom.xml",
  "/feed.xml",
  "/rss.xml",
  "/index.xml",
];

const LINK_TAG_REGEX =
  /<link[^>]+(?:type\s*=\s*["']application\/(?:rss|atom)\+xml["'])[^>]*>/gi;
const TYPE_REGEX = /type\s*=\s*["'](application\/(?:rss|atom)\+xml)["']/i;
const HREF_REGEX = /href\s*=\s*["']([^"']+)["']/i;
const TITLE_REGEX = /title\s*=\s*["']([^"']+)["']/i;

function resolveUrl(base: string, relative: string): string {
  try {
    return new URL(relative, base).href;
  } catch {
    return relative;
  }
}

function feedTypeFromMime(mime: string): "rss" | "atom" | "unknown" {
  if (mime.includes("rss")) return "rss";
  if (mime.includes("atom")) return "atom";
  return "unknown";
}

async function fetchWithTimeout(
  url: string,
  timeoutMs: number
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, {
      signal: controller.signal,
      headers: {
        "User-Agent": "RSS-Intelligence-MCP/0.1.0",
        Accept: "text/html",
      },
      redirect: "follow",
    });
  } finally {
    clearTimeout(timer);
  }
}

function parseLinkTags(html: string, baseUrl: string): DiscoveredFeed[] {
  const feeds: DiscoveredFeed[] = [];
  const seen = new Set<string>();

  let match: RegExpExecArray | null;
  while ((match = LINK_TAG_REGEX.exec(html)) !== null) {
    const tag = match[0];
    const hrefMatch = HREF_REGEX.exec(tag);
    const typeMatch = TYPE_REGEX.exec(tag);
    const titleMatch = TITLE_REGEX.exec(tag);

    if (hrefMatch && typeMatch) {
      const resolvedUrl = resolveUrl(baseUrl, hrefMatch[1]);
      if (!seen.has(resolvedUrl)) {
        seen.add(resolvedUrl);
        feeds.push({
          url: resolvedUrl,
          title: titleMatch ? titleMatch[1] : "",
          type: feedTypeFromMime(typeMatch[1]),
        });
      }
    }
  }

  return feeds;
}

async function probeCommonPaths(baseUrl: string): Promise<DiscoveredFeed[]> {
  const feeds: DiscoveredFeed[] = [];
  const origin = new URL(baseUrl).origin;

  const probes = COMMON_FEED_PATHS.map(async (path) => {
    const feedUrl = `${origin}${path}`;
    try {
      const resp = await fetchWithTimeout(feedUrl, TIMEOUT_MS);
      const contentType = resp.headers.get("content-type") ?? "";
      if (
        resp.ok &&
        (contentType.includes("xml") ||
          contentType.includes("rss") ||
          contentType.includes("atom"))
      ) {
        return {
          url: feedUrl,
          title: "",
          type: feedTypeFromMime(contentType),
        } as DiscoveredFeed;
      }
    } catch {
      // Probe failed — skip silently
    }
    return null;
  });

  const results = await Promise.allSettled(probes);
  for (const result of results) {
    if (result.status === "fulfilled" && result.value) {
      feeds.push(result.value);
    }
  }

  return feeds;
}

export async function discoverFeeds(url: string): Promise<DiscoveredFeed[]> {
  if (!url || typeof url !== "string") {
    throw new Error("Invalid URL: URL must be a non-empty string");
  }

  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    throw new Error(`Invalid URL: "${url}" is not a valid URL`);
  }

  if (!["http:", "https:"].includes(parsed.protocol)) {
    throw new Error(
      `Invalid URL: unsupported protocol "${parsed.protocol}"`
    );
  }

  // SSRF protection: block private/internal IPs
  validateUrl(url);

  const feeds: DiscoveredFeed[] = [];
  const seenUrls = new Set<string>();

  // Step 1: Fetch HTML and parse <link> tags
  try {
    const resp = await fetchWithTimeout(url, TIMEOUT_MS);
    if (resp.ok) {
      const html = await resp.text();
      const linkFeeds = parseLinkTags(html, url);
      for (const feed of linkFeeds) {
        if (!seenUrls.has(feed.url)) {
          seenUrls.add(feed.url);
          feeds.push(feed);
        }
      }
    }
  } catch {
    // HTML fetch failed — continue to common path probing
  }

  // Step 2: Probe common feed paths
  try {
    const commonFeeds = await probeCommonPaths(url);
    for (const feed of commonFeeds) {
      if (!seenUrls.has(feed.url)) {
        seenUrls.add(feed.url);
        feeds.push(feed);
      }
    }
  } catch {
    // Probing failed — return whatever we found from <link> tags
  }

  return feeds;
}
