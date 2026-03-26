/**
 * MCP Tool definitions for OPML import/export.
 * Free tier tools.
 */
import { z } from "zod";
import { parseOPML, generateOPML } from "../lib/opml-handler.js";

/**
 * Tool: import_opml
 * Parse OPML content and extract feed list.
 */
export const importOPMLTool = {
  name: "import_opml",
  description:
    "Parse OPML content and extract feed list. " +
    "Accepts OPML XML string and returns structured array of feeds with title, xmlUrl, htmlUrl, and category.",
  schema: z.object({
    opml_content: z
      .string()
      .describe("OPML XML content string to parse"),
  }),
  handler: async ({ opml_content }: { opml_content: string }) => {
    const feeds = parseOPML(opml_content);
    return {
      content: [
        {
          type: "text" as const,
          text: JSON.stringify(
            {
              feedCount: feeds.length,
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

/**
 * Tool: export_opml
 * Generate OPML XML from a feed list.
 */
export const exportOPMLTool = {
  name: "export_opml",
  description:
    "Generate OPML XML from a feed list. " +
    "Takes an array of feed objects and produces valid OPML 2.0 XML. " +
    "Feeds are grouped by category in the output.",
  schema: z.object({
    feeds: z
      .array(
        z.object({
          title: z.string().describe("Feed title"),
          xmlUrl: z.string().url().describe("Feed XML URL"),
          htmlUrl: z.string().optional().describe("Feed website URL"),
          category: z.string().optional().describe("Feed category"),
        }),
      )
      .describe("Array of feed objects to export"),
    title: z
      .string()
      .default("My Feeds")
      .describe("OPML document title"),
  }),
  handler: async ({
    feeds,
    title,
  }: {
    feeds: Array<{
      title: string;
      xmlUrl: string;
      htmlUrl?: string;
      category?: string;
    }>;
    title: string;
  }) => {
    const opmlFeeds = feeds.map((f) => ({
      title: f.title,
      xmlUrl: f.xmlUrl,
      htmlUrl: f.htmlUrl ?? "",
      category: f.category ?? "",
    }));
    const opml = generateOPML(opmlFeeds, title);
    return {
      content: [
        {
          type: "text" as const,
          text: opml,
        },
      ],
    };
  },
};
