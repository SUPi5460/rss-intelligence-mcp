import Parser from "rss-parser";
import { validateUrl } from "./url-validator.js";

export interface FeedEntry {
  title: string;
  link: string;
  pubDate: string;
  summary: string;
  author: string;
  categories: string[];
}

export interface FeedResult {
  title: string;
  description: string;
  link: string;
  language: string;
  entries: FeedEntry[];
}

const TIMEOUT_MS = 15_000;

export async function fetchFeed(
  url: string,
  limit: number = 20
): Promise<FeedResult> {
  if (!url || typeof url !== "string") {
    throw new Error("Invalid feed URL: URL must be a non-empty string");
  }

  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    throw new Error(`Invalid feed URL: "${url}" is not a valid URL`);
  }

  if (!["http:", "https:"].includes(parsed.protocol)) {
    throw new Error(
      `Invalid feed URL: unsupported protocol "${parsed.protocol}"`
    );
  }

  // SSRF protection: block private/internal IPs
  validateUrl(url);

  const parser = new Parser({
    timeout: TIMEOUT_MS,
    headers: {
      "User-Agent": "RSS-Intelligence-MCP/0.1.0",
      Accept: "application/rss+xml, application/atom+xml, application/xml, text/xml",
    },
  });

  let feed;
  try {
    feed = await parser.parseURL(url);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    if (message.includes("ECONNREFUSED") || message.includes("ENOTFOUND")) {
      throw new Error(`Network error fetching feed: ${message}`);
    }
    if (message.includes("timeout") || message.includes("ETIMEDOUT")) {
      throw new Error(`Timeout fetching feed from "${url}" (${TIMEOUT_MS}ms)`);
    }
    throw new Error(`Failed to parse feed from "${url}": ${message}`);
  }

  const entries: FeedEntry[] = (feed.items ?? []).slice(0, limit).map((item) => ({
    title: item.title ?? "",
    link: item.link ?? "",
    pubDate: item.pubDate ?? item.isoDate ?? "",
    summary: item.contentSnippet ?? item.content ?? "",
    author: item.creator ?? item.author ?? "",
    categories: (item.categories ?? []) as string[],
  }));

  return {
    title: feed.title ?? "",
    description: feed.description ?? "",
    link: feed.link ?? "",
    language: feed.language ?? "",
    entries,
  };
}
