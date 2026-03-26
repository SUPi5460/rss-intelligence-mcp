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

  // --- Invalid URLs ---

  it("should throw on invalid URL string", () => {
    expect(() => validateUrl("not-a-url")).toThrow();
  });
});
