// src/lib/shared-cache.test.ts
import { describe, it, expect, vi } from "vitest";

vi.mock("next/cache", () => ({ unstable_cache: () => () => Promise.reject(new Error("Invariant: incrementalCache missing")) }));
const { encode, decode, sharedCached } = await import("./shared-cache");

describe("Ortak önbellek", () => {
  it("Tarihler JSON'dan Date olarak geri döner, BigInt sayıya çevrilir", () => {
    const value = { at: new Date("2026-12-05T15:00:00Z"), list: [{ d: new Date(0), n: 2 }], big: BigInt(5), text: "x" };
    const back = decode<typeof value>(encode(value));
    expect(back.at).toBeInstanceOf(Date);
    expect(back.at.toISOString()).toBe("2026-12-05T15:00:00.000Z");
    expect(back.list[0].d.getTime()).toBe(0);
    expect(back.big).toBe(5);
    expect(back.text).toBe("x");
  });

  it("Next dışında doğrudan hesaplar", async () => {
    await expect(sharedCached("test:direct", 1000, async () => ({ ok: 1 }))).resolves.toEqual({ ok: 1 });
  });
});
