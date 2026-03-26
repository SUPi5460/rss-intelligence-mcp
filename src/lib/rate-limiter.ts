export class RateLimiter {
  private counts: Map<string, { count: number; resetAt: number }>;

  constructor(private limits: Record<string, number>) {
    this.counts = new Map();
  }

  private getStartOfDay(): number {
    const now = new Date();
    return new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate()
    ).getTime();
  }

  private getEndOfDay(): number {
    const now = new Date();
    return new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate() + 1
    ).getTime();
  }

  private getEntry(tool: string): { count: number; resetAt: number } {
    const existing = this.counts.get(tool);
    const now = Date.now();

    // If entry exists and hasn't expired, return it
    if (existing && now < existing.resetAt) {
      return existing;
    }

    // Create new entry with reset at end of day
    const entry = { count: 0, resetAt: this.getEndOfDay() };
    this.counts.set(tool, entry);
    return entry;
  }

  check(tool: string): void {
    const limit = this.limits[tool];
    if (limit === undefined) {
      // No limit configured for this tool — allow
      return;
    }

    const entry = this.getEntry(tool);
    if (entry.count >= limit) {
      throw new Error(
        `Free tier limit reached for ${tool} (${limit}/day). Upgrade to Pro for unlimited access.`
      );
    }
  }

  increment(tool: string): void {
    const entry = this.getEntry(tool);
    entry.count += 1;
  }

  /** Get current count for a tool (useful for testing/diagnostics) */
  getCount(tool: string): number {
    return this.getEntry(tool).count;
  }

  /** Reset all counts (useful for testing) */
  reset(): void {
    this.counts.clear();
  }
}
