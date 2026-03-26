# RSS Intelligence MCP Server

> Read RSS/Atom feeds, extract full articles, discover feeds, monitor keywords, and manage OPML — all through the Model Context Protocol.

[![npm version](https://img.shields.io/npm/v/rss-intelligence-mcp.svg)](https://www.npmjs.com/package/rss-intelligence-mcp)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

## Features

- **7 tools** for RSS intelligence
- **5 free tools** — no API key required
- **Full article extraction** — get article text from any URL
- **Feed discovery** — find RSS feeds from any website
- **Keyword monitoring** — track topics across multiple feeds (Pro)
- **OPML support** — import/export feed lists

## Quick Start

Add to your MCP configuration:

```json
{
  "mcpServers": {
    "rss-intel": {
      "command": "npx",
      "args": ["-y", "rss-intelligence-mcp"]
    }
  }
}
```

No API key needed for free tier!

## Tools

### Free Tier (No API key)
| Tool | Description | Daily Limit |
|------|-------------|-------------|
| `fetch_feed` | Parse RSS/Atom feed and return entries | 50/day |
| `fetch_article` | Extract full article content from URL | 20/day |
| `discover_feeds` | Find RSS feeds from a website URL | 10/day |
| `import_opml` | Parse OPML file to feed list | Unlimited |
| `export_opml` | Generate OPML from feed list | Unlimited |

### Pro Tier ($4.99/month)
| Tool | Description |
|------|-------------|
| `monitor_keywords` | Search multiple feeds for keyword matches |
| `analyze_feed` | Analyze posting frequency and topics |
| + All free tools with no daily limits |

## Examples

### Read a news feed
"Fetch the latest entries from https://hnrss.org/frontpage"

### Extract an article
"Get the full text of this article: https://example.com/article"

### Find feeds
"Discover RSS feeds on techcrunch.com"

### Monitor keywords
"Check these feeds for mentions of 'AI' and 'LLM': [feed URLs]"

## Environment Variables

| Variable | Required | Description |
|----------|----------|-------------|
| `RSS_INTEL_API_KEY` | No | Pro API key for unlimited access |

## Data Sources

All data is fetched directly from the RSS/Atom feeds and web pages you specify. No intermediary service.

## License

MIT
