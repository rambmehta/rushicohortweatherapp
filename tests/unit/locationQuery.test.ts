import { describe, expect, it } from "vitest";
import { MAX_QUERY_LENGTH, parseLocationQuery } from "@/lib/locationQuery";

describe("parseLocationQuery", () => {
  it.each([
    ["  New   York ", "New York"],
    ["10001", "10001"],
    ["São Paulo", "São Paulo"],
    ["東京", "東京"],
    ["Москва", "Москва"],
    ["<script>alert(1)</script>", "<script>alert(1)</script>"],
    ["a".repeat(MAX_QUERY_LENGTH), "a".repeat(MAX_QUERY_LENGTH)],
  ])("accepts %j", (input, query) => {
    expect(parseLocationQuery(input)).toEqual({ ok: true, query });
  });

  it.each([["", "Enter a city"], ["   \t", "Enter a city"], [42, "Enter a city"], ["x", "at least 2"], ["a".repeat(MAX_QUERY_LENGTH + 1), "100 characters or fewer"]])(
    "rejects %j",
    (input, message) => {
      expect(parseLocationQuery(input)).toEqual({ ok: false, message: expect.stringContaining(message) });
    },
  );
});
