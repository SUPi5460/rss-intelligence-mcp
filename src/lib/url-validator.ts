/**
 * URL validation for SSRF protection.
 * Blocks access to private/internal IP ranges and non-HTTP protocols.
 */
export function validateUrl(url: string): void {
  const parsed = new URL(url);

  // Only allow http and https
  if (!["http:", "https:"].includes(parsed.protocol)) {
    throw new Error("Only HTTP and HTTPS URLs are allowed");
  }

  // Block private/internal hostnames
  const hostname = parsed.hostname.toLowerCase();
  const blockedPatterns = [
    /^localhost$/,
    /^127\./,
    /^10\./,
    /^172\.(1[6-9]|2\d|3[01])\./,
    /^192\.168\./,
    /^169\.254\./, // link-local
    /^0\./,
    /^\[::1\]$/, // IPv6 loopback
    /^\[fc/i, // IPv6 private
    /^\[fd/i, // IPv6 private
    /^\[fe80/i, // IPv6 link-local
    /^metadata\.google\.internal$/,
    /^instance-data$/,
  ];

  for (const pattern of blockedPatterns) {
    if (pattern.test(hostname)) {
      throw new Error(`Access to ${hostname} is not allowed`);
    }
  }
}
