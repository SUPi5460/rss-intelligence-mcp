/**
 * MCP Tool definitions for Pro-tier features.
 * Requires RSS_INTEL_API_KEY environment variable.
 */
import { z } from "zod";
import { fetchFeed } from "../lib/feed-parser.js";

/**
 * Guard: require Pro subscription.
 * Throws if RSS_INTEL_API_KEY is not set.
 */
function requirePro(): void {
  if (!process.env.RSS_INTEL_API_KEY) {
    throw new Error(
      "This tool requires an RSS Intelligence Pro subscription. " +
        "Set RSS_INTEL_API_KEY environment variable.",
    );
  }
}

/**
 * Tool: monitor_keywords
 * Search multiple RSS feeds for entries matching specific keywords.
 */
export const monitorKeywordsTool = {
  name: "monitor_keywords",
  description:
    "Search multiple RSS feeds for entries matching specific keywords. Pro feature. " +
    "Fetches each feed and filters entries where keywords appear in title or summary. " +
    "Returns matching entries with the keywords that matched.",
  schema: z.object({
    feed_urls: z
      .array(z.string().url())
      .min(1)
      .max(20)
      .describe("RSS feed URLs to monitor (1-20)"),
    keywords: z
      .array(z.string())
      .min(1)
      .max(10)
      .describe("Keywords to search for (1-10)"),
    limit: z
      .number()
      .int()
      .min(1)
      .max(100)
      .default(20)
      .describe("Max results to return (1-100, default 20)"),
  }),
  handler: async ({
    feed_urls,
    keywords,
    limit,
  }: {
    feed_urls: string[];
    keywords: string[];
    limit: number;
  }) => {
    requirePro();

    const lowerKeywords = keywords.map((k) => k.toLowerCase());
    const allMatches: Array<{
      feedTitle: string;
      title: string;
      link: string;
      pubDate: string;
      summary: string;
      matchedKeywords: string[];
    }> = [];

    const feedPromises = feed_urls.map(async (feedUrl) => {
      try {
        const feed = await fetchFeed(feedUrl, 100);
        for (const entry of feed.entries) {
          const text =
            `${entry.title} ${entry.summary}`.toLowerCase();
          const matched = keywords.filter((_k, i) =>
            text.includes(lowerKeywords[i]),
          );
          if (matched.length > 0) {
            allMatches.push({
              feedTitle: feed.title,
              title: entry.title,
              link: entry.link,
              pubDate: entry.pubDate,
              summary:
                entry.summary.length > 200
                  ? entry.summary.slice(0, 200) + "..."
                  : entry.summary,
              matchedKeywords: matched,
            });
          }
        }
      } catch (err: unknown) {
        const message = err instanceof Error ? err.message : String(err);
        console.error(
          `Failed to fetch feed "${feedUrl}": ${message}`,
        );
      }
    });

    await Promise.all(feedPromises);

    // Sort by pubDate descending, take up to limit
    allMatches.sort(
      (a, b) =>
        new Date(b.pubDate).getTime() - new Date(a.pubDate).getTime(),
    );
    const results = allMatches.slice(0, limit);

    return {
      content: [
        {
          type: "text" as const,
          text: JSON.stringify(
            {
              keywords,
              feedsSearched: feed_urls.length,
              matchesFound: results.length,
              matches: results,
            },
            null,
            2,
          ),
        },
      ],
    };
  },
};

/**
 * Tool: analyze_feed
 * Analyze an RSS feed's posting frequency, topics, and activity.
 */
export const analyzeFeedTool = {
  name: "analyze_feed",
  description:
    "Analyze an RSS feed's posting frequency, topics, and activity. Pro feature. " +
    "Returns post count, date range, average posts per week, top categories, last post date, and active status.",
  schema: z.object({
    url: z.string().url().describe("RSS feed URL to analyze"),
  }),
  handler: async ({ url }: { url: string }) => {
    requirePro();

    const feed = await fetchFeed(url, 100);
    const entries = feed.entries;

    // Collect dates
    const dates = entries
      .map((e) => new Date(e.pubDate).getTime())
      .filter((t) => !isNaN(t))
      .sort((a, b) => a - b);

    // Date range
    const firstPostDate =
      dates.length > 0 ? new Date(dates[0]).toISOString() : null;
    const lastPostDate =
      dates.length > 0
        ? new Date(dates[dates.length - 1]).toISOString()
        : null;

    // Average posts per week
    let averagePostsPerWeek = 0;
    if (dates.length >= 2) {
      const rangeMs = dates[dates.length - 1] - dates[0];
      const weeks = rangeMs / (7 * 24 * 60 * 60 * 1000);
      averagePostsPerWeek =
        weeks > 0
          ? Math.round((dates.length / weeks) * 10) / 10
          : dates.length;
    }

    // Top categories
    const categoryCount = new Map<string, number>();
    for (const entry of entries) {
      for (const cat of entry.categories) {
        categoryCount.set(cat, (categoryCount.get(cat) ?? 0) + 1);
      }
    }
    const topCategories = [...categoryCount.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 10)
      .map(([name, count]) => ({ name, count }));

    // Active status: last post within 30 days
    const thirtyDaysAgo = Date.now() - 30 * 24 * 60 * 60 * 1000;
    const isActive =
      dates.length > 0 && dates[dates.length - 1] > thirtyDaysAgo;

    return {
      content: [
        {
          type: "text" as const,
          text: JSON.stringify(
            {
              feedTitle: feed.title,
              feedUrl: url,
              postsCount: entries.length,
              firstPostDate,
              lastPostDate,
              averagePostsPerWeek,
              topCategories,
              isActive,
            },
            null,
            2,
          ),
        },
      ],
    };
  },
};
