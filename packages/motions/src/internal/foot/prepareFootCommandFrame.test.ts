import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";
import { prepareFootCommandFrame } from "./prepareFootCommandFrame";
import type { IFootCommandFrame } from "./IFootCommandFrame";
import { requireMotionValue } from "../test/motions/requireMotionValue";

describe("prepareFootCommandFrame", async () => {
  const context = motionActionContext(await humanFixtureBody("m-average"), {});

  test("frames a foot that stands on the ground in no carrier at all", () => {
    for (const side of ["left", "right"] as const)
      for (const command of ["bounce", "slide"] as const) {
        const frame: IFootCommandFrame = requireMotionValue(prepareFootCommandFrame(context, side, command, 0));
        assert.equal(frame.support.kind, "ground");
        assert.equal("input" in frame, false);
        assert.equal("at" in frame, false);
      }
  });
});
