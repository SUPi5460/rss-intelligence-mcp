import { extract } from "@extractus/article-extractor";
import { validateUrl } from "./url-validator.js";

export interface ArticleResult {
  title: string;
  content: string;
  author: string;
  publishedDate: string;
  source: string;
  description: string;
}

export async function fetchArticle(url: string): Promise<ArticleResult> {
  if (!url || typeof url !== "string") {
    throw new Error("Invalid article URL: URL must be a non-empty string");
  }

  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    throw new Error(`Invalid article URL: "${url}" is not a valid URL`);
  }

  if (!["http:", "https:"].includes(parsed.protocol)) {
    throw new Error(
      `Invalid article URL: unsupported protocol "${parsed.protocol}"`
    );
  }

  // SSRF protection: block private/internal IPs
  validateUrl(url);

  let article;
  try {
    article = await extract(url);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    throw new Error(`Failed to extract article from "${url}": ${message}`);
  }

  if (!article) {
    throw new Error(
      `No article content could be extracted from "${url}". The page may not contain an article.`
    );
  }

  return {
    title: article.title ?? "",
    content: article.content ?? "",
    author: article.author ?? "",
    publishedDate: article.published ?? "",
    source: article.source ?? url,
    description: article.description ?? "",
  };
}
