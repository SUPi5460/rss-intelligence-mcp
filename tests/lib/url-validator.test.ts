import { describe, it, expect } from "vitest";
import { validateUrl } from "../../src/lib/url-validator.js";

describe("validateUrl", () => {
  // --- Allowed URLs ---

  it("should allow normal HTTPS URLs", () => {
    expect(() => validateUrl("https://example.com")).not.toThrow();
  });

  it("should allow normal HTTP URLs", () => {
    expect(() => validateUrl("http://example.com")).not.toThrow();
  });

  it("should allow URLs with paths and query strings", () => {
    expect(() =>
      validateUrl("https://example.com/feed?page=1&sort=date")
    ).not.toThrow();
  });

  it("should allow URLs with ports", () => {
    expect(() => validateUrl("https://example.com:8080/api")).not.toThrow();
  });

  // --- Blocked protocols ---

  it("should block ftp protocol", () => {
    expect(() => validateUrl("ftp://example.com/file")).toThrow(
      "Only HTTP and HTTPS URLs are allowed"
    );
  });

  it("should block file protocol", () => {
    expect(() => validateUrl("file:///etc/passwd")).toThrow(
      "Only HTTP and HTTPS URLs are allowed"
    );
  });

  it("should block data protocol", () => {
    expect(() => validateUrl("data:text/html,<h1>test</h1>")).toThrow(
      "Only HTTP and HTTPS URLs are allowed"
    );
  });

  // --- Blocked hostnames: localhost ---

  it("should block localhost", () => {
    expect(() => validateUrl("http://localhost/admin")).toThrow(
      "Access to localhost is not allowed"
    );
  });

  it("should block localhost with port", () => {
    expect(() => validateUrl("http://localhost:3000")).toThrow(
      "Access to localhost is not allowed"
    );
  });

  // --- Blocked hostnames: IPv4 loopback ---

  it("should block 127.0.0.1", () => {
    expect(() => validateUrl("http://127.0.0.1")).toThrow(
      "Access to 127.0.0.1 is not allowed"
    );
  });

  it("should block 127.x.x.x range", () => {
    expect(() => validateUrl("http://127.255.255.255")).toThrow(
      "Access to 127.255.255.255 is not allowed"
    );
  });

  // --- Blocked hostnames: private 10.x.x.x ---

  it("should block 10.0.0.1", () => {
    expect(() => validateUrl("http://10.0.0.1")).toThrow(
      "Access to 10.0.0.1 is not allowed"
    );
  });

  it("should block 10.255.255.255", () => {
    expect(() => validateUrl("http://10.255.255.255")).toThrow(
      "Access to 10.255.255.255 is not allowed"
    );
  });

  // --- Blocked hostnames: private 172.16-31.x.x ---

  it("should block 172.16.0.1", () => {
    expect(() => validateUrl("http://172.16.0.1")).toThrow(
      "Access to 172.16.0.1 is not allowed"
    );
  });

  it("should block 172.31.255.255", () => {
    expect(() => validateUrl("http://172.31.255.255")).toThrow(
      "Access to 172.31.255.255 is not allowed"
    );
  });

  it("should allow 172.32.0.1 (outside private range)", () => {
    expect(() => validateUrl("http://172.32.0.1")).not.toThrow();
  });

  // --- Blocked hostnames: private 192.168.x.x ---

  it("should block 192.168.0.1", () => {
    expect(() => validateUrl("http://192.168.0.1")).toThrow(
      "Access to 192.168.0.1 is not allowed"
    );
  });

  it("should block 192.168.255.255", () => {
    expect(() => validateUrl("http://192.168.255.255")).toThrow(
      "Access to 192.168.255.255 is not allowed"
    );
  });

  // --- Blocked hostnames: link-local ---

  it("should block 169.254.x.x (link-local)", () => {
    expect(() => validateUrl("http://169.254.169.254")).toThrow(
      "Access to 169.254.169.254 is not allowed"
    );
  });

  // --- Blocked hostnames: 0.x.x.x ---

  it("should block 0.0.0.0", () => {
    expect(() => validateUrl("http://0.0.0.0")).toThrow(
      "Access to 0.0.0.0 is not allowed"
    );
  });

  // --- Blocked hostnames: cloud metadata ---

  it("should block metadata.google.internal", () => {
    expect(() => validateUrl("http://metadata.google.internal")).toThrow(
      "Access to metadata.google.internal is not allowed"
    );
  });

  it("should block instance-data", () => {
    expect(() => validateUrl("http://instance-data")).toThrow(
      "Access to instance-data is not allowed"
    );
  });

  // --- Blocked hostnames: IPv6 ---

  it("should block IPv6 loopback [::1]", () => {
    expect(() => validateUrl("http://[::1]")).toThrow(
      "Access to [::1] is not allowed"
    );
  });

  // --- SSRF bypass: IPv4 integer notation ---

  it("should block IPv4 integer notation for 127.0.0.1 (2130706433)", () => {
    // Node's URL parser normalizes integer IPs to dotted notation
    expect(() => validateUrl("http://2130706433/")).toThrow(
      "is not allowed"
    );
  });

  it("should block IPv4 integer notation for 10.0.0.1 (167772161)", () => {
    expect(() => validateUrl("http://167772161/")).toThrow(
      "is not allowed"
    );
  });

  // --- SSRF bypass: IPv4 hex notation ---

  it("should block hex notation 0x7f.0x00.0x00.0x01 (127.0.0.1)", () => {
    expect(() => validateUrl("http://0x7f.0x00.0x00.0x01/")).toThrow(
      "is not allowed"
    );
  });

  it("should block hex notation for 10.0.0.1", () => {
    expect(() => validateUrl("http://0x0a.0x00.0x00.0x01/")).toThrow(
      "is not allowed"
    );
  });

  // --- SSRF bypass: IPv4 octal notation ---

  it("should block octal notation 0177.0.0.01 (127.0.0.1)", () => {
    expect(() => validateUrl("http://0177.0.0.01/")).toThrow(
      "is not allowed"
    );
  });

  it("should block octal notation for 10.0.0.1", () => {
    expect(() => validateUrl("http://012.0.0.01/")).toThrow(
      "is not allowed"
    );
  });

  // --- SSRF bypass: IPv6 shorthand ---

  it("should block IPv6 shorthand [0:0:0:0:0:0:0:1] (loopback)", () => {
    expect(() => validateUrl("http://[0:0:0:0:0:0:0:1]/")).toThrow(
      "is not allowed"
    );
  });

  it("should block IPv6 private fc00::", () => {
    expect(() => validateUrl("http://[fc00::1]/")).toThrow(
      "is not allowed"
    );
  });

  it("should block IPv6 private fd00::", () => {
    expect(() => validateUrl("http://[fd12:3456::1]/")).toThrow(
      "is not allowed"
    );
  });

  it("should block IPv6 link-local fe80::", () => {
    expect(() => validateUrl("http://[fe80::1]/")).toThrow(
      "is not allowed"
    );
  });

  // --- Public IPs should still be allowed ---

  it("should allow public IPv4 8.8.8.8", () => {
    expect(() => validateUrl("http://8.8.8.8/")).not.toThrow();
  });

  it("should allow public domain names", () => {
    expect(() => validateUrl("https://feeds.example.com/rss")).not.toThrow();
  });

  // --- Invalid URLs ---

  it("should throw on invalid URL string", () => {
    expect(() => validateUrl("not-a-url")).toThrow();
  });
});
