/**
 * MCP Tool definition for article content extraction.
 * Free tier tool.
 */
import { z } from "zod";
import { fetchArticle } from "../lib/article-extractor.js";

/**
 * Tool: fetch_article
 * Extract full article content from a URL.
 */
export const fetchArticleTool = {
  name: "fetch_article",
  description:
    "Extract full article content from a URL. " +
    "Returns structured article data including title, content (HTML), author, published date, source, and description. " +
    "Useful for reading full articles from RSS entry links.",
  schema: z.object({
    url: z.string().url().describe("Article URL to extract content from"),
  }),
  handler: async ({ url }: { url: string }) => {
    const article = await fetchArticle(url);
    return {
      content: [
        {
          type: "text" as const,
          text: JSON.stringify(article, null, 2),
        },
      ],
    };
  },
};
