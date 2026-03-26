/**
 * MCP Tool definitions for RSS/Atom feed operations.
 * Free tier tools.
 */
import { z } from "zod";
import { fetchFeed } from "../lib/feed-parser.js";
import { discoverFeeds } from "../lib/feed-discovery.js";

/**
 * Tool: fetch_feed
 * Parse an RSS or Atom feed URL and return structured entries.
 */
export const fetchFeedTool = {
  name: "fetch_feed",
  description:
    "Parse an RSS or Atom feed URL and return structured entries. " +
    "Returns feed metadata (title, description, link) and entries with title, link, pubDate, summary, author, and categories.",
  schema: z.object({
    url: z.string().url().describe("RSS or Atom feed URL"),
    limit: z
      .number()
      .int()
      .min(1)
      .max(100)
      .default(20)
      .describe("Max entries to return (1-100, default 20)"),
  }),
  handler: async ({ url, limit }: { url: string; limit: number }) => {
    const result = await fetchFeed(url, limit);
    return {
      content: [
        {
          type: "text" as const,
          text: JSON.stringify(result, null, 2),
        },
      ],
    };
  },
};

/**
 * Tool: discover_feeds
 * Discover RSS/Atom feeds from a website URL.
 */
export const discoverFeedsTool = {
  name: "discover_feeds",
  description:
    "Discover RSS/Atom feeds from a website URL. " +
    "Checks HTML <link> tags and probes common feed paths (/feed, /rss, /atom.xml, etc.). " +
    "Returns discovered feed URLs with type (rss/atom) and title.",
  schema: z.object({
    url: z.string().url().describe("Website URL to discover feeds from"),
  }),
  handler: async ({ url }: { url: string }) => {
    const feeds = await discoverFeeds(url);
    return {
      content: [
        {
          type: "text" as const,
          text: JSON.stringify(
            {
              url,
              feedsFound: feeds.length,
              feeds,
            },
            null,
            2,
          ),
        },
      ],
    };
  },
};
