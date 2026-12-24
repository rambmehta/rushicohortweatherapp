import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { RateLimiter } from "@/lib/rateLimiter";
import { TtlCache } from "@/lib/ttlCache";

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

describe("TtlCache", () => {
  it("reuses an entry until it expires", async () => {
    const cache = new TtlCache<string>(1000);
    const load = vi.fn(async () => "value");
    await cache.getOrLoad("a", load);
    vi.advanceTimersByTime(999);
    expect(await cache.getOrLoad("a", load)).toBe("value");
    expect(load).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(1);
    await cache.getOrLoad("a", load);
    expect(load).toHaveBeenCalledTimes(2);
  });

  it("does not store a failure", async () => {
    const cache = new TtlCache<string>(1000);
    await expect(cache.getOrLoad("a", () => Promise.reject(new Error("down")))).rejects.toThrow("down");
    expect(await cache.getOrLoad("a", async () => "ok")).toBe("ok");
  });

  it("drops the oldest entry when full", async () => {
    const cache = new TtlCache<string>(1000, 2);
    for (const key of ["a", "b", "c"]) await cache.getOrLoad(key, async () => key);
    const reload = vi.fn(async () => "new");
    expect(await cache.getOrLoad("c", reload)).toBe("c");
    expect(await cache.getOrLoad("a", reload)).toBe("new");
  });
});

describe("RateLimiter", () => {
  it("blocks a client over the limit, then allows it in the next window", () => {
    const limiter = new RateLimiter(2, 10_000);
    expect([limiter.hit("a"), limiter.hit("a"), limiter.hit("a")]).toEqual([0, 0, 10]);
    expect(limiter.hit("b")).toBe(0);
    vi.advanceTimersByTime(10_000);
    expect(limiter.hit("a")).toBe(0);
  });
});
