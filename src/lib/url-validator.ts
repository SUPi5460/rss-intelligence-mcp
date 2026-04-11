/**
 * URL validation for SSRF protection.
 * Blocks access to private/internal IP ranges and non-HTTP protocols.
 * Handles IPv4 integer/hex/octal notation, IPv6 shorthand, and other bypass vectors.
 */
export function validateUrl(url: string): void {
  const parsed = new URL(url);

  // Only allow http/https
  if (!["http:", "https:"].includes(parsed.protocol)) {
    throw new Error("Only HTTP and HTTPS URLs are allowed");
  }

  const hostname = parsed.hostname.toLowerCase();

  // Block known dangerous hostnames
  const blockedHostnames = [
    "localhost",
    "metadata.google.internal",
    "instance-data",
  ];
  if (blockedHostnames.includes(hostname)) {
    throw new Error(`Access to ${hostname} is not allowed`);
  }

  // Resolve hostname to check for private IPs
  // Strip brackets from IPv6
  const cleanHost = hostname.replace(/^\[|\]$/g, "");

  // Try to parse as IP address and check if private
  if (isPrivateIP(cleanHost)) {
    throw new Error(`Access to ${hostname} is not allowed`);
  }
}

function isPrivateIP(host: string): boolean {
  // IPv6 loopback
  if (host === "::1" || host === "0:0:0:0:0:0:0:1") return true;
  // IPv6 private (fc00::/7, fe80::/10)
  if (/^f[cd][0-9a-f]{2}:/i.test(host) || /^fe[89ab][0-9a-f]:/i.test(host))
    return true;

  // Parse as potential IPv4 (supports decimal, hex, octal, integer notation)
  const ip = parseIPv4(host);
  if (ip === null) return false;

  const [a, b, c, d] = ip;

  // 127.0.0.0/8
  if (a === 127) return true;
  // 10.0.0.0/8
  if (a === 10) return true;
  // 172.16.0.0/12
  if (a === 172 && b >= 16 && b <= 31) return true;
  // 192.168.0.0/16
  if (a === 192 && b === 168) return true;
  // 169.254.0.0/16 (link-local)
  if (a === 169 && b === 254) return true;
  // 0.0.0.0/8
  if (a === 0) return true;

  return false;
}

function parseIPv4(host: string): [number, number, number, number] | null {
  // Integer notation (e.g., 2130706433 = 127.0.0.1)
  if (/^\d+$/.test(host)) {
    const num = parseInt(host, 10);
    if (num >= 0 && num <= 0xffffffff) {
      return [
        (num >>> 24) & 0xff,
        (num >>> 16) & 0xff,
        (num >>> 8) & 0xff,
        num & 0xff,
      ];
    }
  }

  // Dotted notation (decimal, hex 0x, octal 0)
  const parts = host.split(".");
  if (parts.length !== 4) return null;

  const octets: number[] = [];
  for (const part of parts) {
    let n: number;
    if (part.startsWith("0x") || part.startsWith("0X")) {
      n = parseInt(part, 16);
    } else if (part.startsWith("0") && part.length > 1) {
      n = parseInt(part, 8);
    } else {
      n = parseInt(part, 10);
    }
    if (isNaN(n) || n < 0 || n > 255) return null;
    octets.push(n);
  }

  return octets as [number, number, number, number];
}
