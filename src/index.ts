#!/usr/bin/env node
/**
 * RSS Intelligence MCP Server
 *
 * Provides RSS/Atom feed parsing, article extraction, feed discovery,
 * OPML management, and Pro-tier keyword monitoring and feed analysis
 * via the Model Context Protocol (MCP).
 */
import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
} from "@modelcontextprotocol/sdk/types.js";
import { zodToJsonSchema } from "zod-to-json-schema";
import { fetchFeedTool, discoverFeedsTool } from "./tools/feed.js";
import { fetchArticleTool } from "./tools/article.js";
import { importOPMLTool, exportOPMLTool } from "./tools/opml.js";
import { monitorKeywordsTool, analyzeFeedTool } from "./tools/pro.js";
import { RateLimiter } from "./lib/rate-limiter.js";

// All available tools
const tools = [
  // Free tier
  fetchFeedTool,
  discoverFeedsTool,
  fetchArticleTool,
  importOPMLTool,
  exportOPMLTool,
  // Pro tier
  monitorKeywordsTool,
  analyzeFeedTool,
] as const;

// Build a lookup map for CallTool dispatch
const toolMap = new Map(tools.map((t) => [t.name, t]));

// Free tier rate limits (per day)
const rateLimiter = new RateLimiter({
  fetch_feed: 50,
  fetch_article: 20,
  discover_feeds: 10,
});

// Tools subject to free-tier rate limiting
const rateLimitedTools = ["fetch_feed", "fetch_article", "discover_feeds"];

// Create the MCP server
const server = new Server(
  {
    name: "rss-intelligence-mcp",
    version: "0.1.0",
  },
  {
    capabilities: {
      tools: {},
    },
  },
);

/**
 * Handler: tools/list
 * Returns the list of available tools with JSON Schema input definitions.
 */
server.setRequestHandler(ListToolsRequestSchema, async () => {
  return {
    tools: tools.map((tool) => {
      const jsonSchema = zodToJsonSchema(tool.schema, {
        target: "jsonSchema7",
      });

      return {
        name: tool.name,
        description: tool.description,
        inputSchema: {
          type: "object" as const,
          properties: (jsonSchema as Record<string, unknown>).properties as
            | Record<string, unknown>
            | undefined,
          required: (jsonSchema as Record<string, unknown>).required as
            | string[]
            | undefined,
        },
      };
    }),
  };
});

/**
 * Handler: tools/call
 * Dispatches tool calls to the appropriate handler after zod validation.
 * Applies rate limiting for free-tier users on applicable tools.
 */
server.setRequestHandler(CallToolRequestSchema, async (request) => {
  const { name, arguments: args } = request.params;

  const tool = toolMap.get(name);
  if (!tool) {
    return {
      content: [
        {
          type: "text" as const,
          text: `Error: Unknown tool "${name}". Available tools: ${tools.map((t) => t.name).join(", ")}`,
        },
      ],
      isError: true,
    };
  }

  // Validate arguments with zod
  const parseResult = tool.schema.safeParse(args);
  if (!parseResult.success) {
    return {
      content: [
        {
          type: "text" as const,
          text: `Error: Invalid arguments for "${name}": ${parseResult.error.message}`,
        },
      ],
      isError: true,
    };
  }

  try {
    // Rate limiting for free-tier users
    const isPro = !!process.env.RSS_INTEL_API_KEY;
    if (!isPro && rateLimitedTools.includes(name)) {
      rateLimiter.check(name); // throws if limit exceeded
      rateLimiter.increment(name); // Count the attempt, not just success
    }

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const result = await (tool.handler as (args: any) => Promise<any>)(
      parseResult.data,
    );

    return result;
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error(`Tool "${name}" error:`, message);
    return {
      content: [
        {
          type: "text" as const,
          text: `Error executing "${name}": ${message}`,
        },
      ],
      isError: true,
    };
  }
});

/**
 * Start the server with STDIO transport.
 */
async function main(): Promise<void> {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error("RSS Intelligence MCP Server running on stdio");
}

main().catch((error) => {
  console.error("Fatal error:", error);
  process.exit(1);
});
