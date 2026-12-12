import { expect, test } from "vitest";
import { z } from "zod";

test("the project runs on Node 24 or newer", () => {
  expect(Number(process.versions.node.split(".")[0])).toBeGreaterThanOrEqual(24);
});

test("runtime validation rejects invalid inputs", () => {
  expect(z.boolean().safeParse("false").success).toBe(false);
});
