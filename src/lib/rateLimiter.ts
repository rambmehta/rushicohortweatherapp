interface Window {
  count: number;
  resetsAt: number;
}

/** Counts requests per client in fixed windows. Each server instance keeps its own counts. */
export class RateLimiter {
  private readonly windows = new Map<string, Window>();

  constructor(
    private readonly limit: number,
    private readonly windowMs: number,
    private readonly maxClients = 10_000,
  ) {}

  /** Counts one request. Returns 0 if it is allowed, or the seconds to wait if it is not. */
  hit(client: string): number {
    const now = Date.now();
    const current = this.windows.get(client);
    if (current && current.resetsAt > now) {
      current.count += 1;
      return current.count > this.limit ? Math.ceil((current.resetsAt - now) / 1000) : 0;
    }
    this.windows.delete(client);
    if (this.windows.size >= this.maxClients) {
      const oldest = this.windows.keys().next();
      if (!oldest.done) this.windows.delete(oldest.value);
    }
    this.windows.set(client, { count: 1, resetsAt: now + this.windowMs });
    return 0;
  }
}
