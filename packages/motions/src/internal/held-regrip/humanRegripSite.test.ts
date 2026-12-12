import assert from "node:assert/strict";
import { test } from "vitest";
import type { IAutoMovieMotionHumanProp } from "@automovie/interface";

import { readHumanRegripSite } from "./humanRegripSite";
import { requireMotionValue } from "../test/motions/requireMotionValue";

const prop = {
  subject: "wrench",
  affordances: [
    { id: "handle", kind: "grip" },
    { id: "head", kind: "grip" },
  ],
} as unknown as IAutoMovieMotionHumanProp;

test("returns the named site of the prop", (): void => {
  assert.equal(requireMotionValue(readHumanRegripSite(prop, "head")), prop.affordances![1]);
});

test("refuses an absent site with the sites the prop declares", (): void => {
  const missing: ReturnType<typeof readHumanRegripSite> = readHumanRegripSite(prop, "blade", 2);
  assert.ok(!missing.success);
  assert.equal(missing.value, null);
  assert.equal(missing.errors[0]!.kind, "affordance");
  assert.equal(missing.errors[0]!.value, "blade");
  assert.equal(missing.errors[0]!.location?.filmTime, 2);
  assert.deepEqual(missing.errors[0]!.feasible, { kind: "alternatives", values: ["handle", "head"] });
  const bare = { subject: "stone" } as unknown as IAutoMovieMotionHumanProp;
  const absent: ReturnType<typeof readHumanRegripSite> = readHumanRegripSite(bare, "handle");
  assert.ok(!absent.success);
  assert.equal(absent.errors[0]!.kind, "affordance");
});
