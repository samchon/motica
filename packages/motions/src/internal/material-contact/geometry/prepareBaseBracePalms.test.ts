import type { IAutoMovieMotionHumanPhases } from "@automovie/interface";
import { requireMotionValue } from "../../test/motions/requireMotionValue";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieMotionHumanProp } from "@automovie/interface";

import { humanFixtureBody } from "../../test/motions/humanFixtureBody";
import { motionActionContext } from "../../test/motions/motionActionContext";
import { readMotionFinding } from "../../test/motions/readMotionFinding";

import { AutoMovieMotionHumanPhases } from "../../../authoring/AutoMovieMotionHumanPhases";
import { prepareBaseBracePalms } from "./prepareBaseBracePalms";

describe("prepareBaseBracePalms", () => {
  const identity = { x: 0, y: 0, z: 0, w: 1 };
  const rail: IAutoMovieMotionHumanProp = {
    subject: "rail",
    fixed: true,
    frame: { position: { x: 0, y: 0, z: 0 }, rotation: identity },
    points: {},
    affordances: [
      {
        id: "padLeft",
        kind: "surface",
        width: 0.25,
        depth: 0.25,
        frame: { translation: { x: 0.22, y: 0.85, z: 0.25 }, rotation: identity, scale: { x: 1, y: 1, z: 1 } },
        extent: null,
      },
      {
        id: "padRight",
        kind: "surface",
        width: 0.25,
        depth: 0.25,
        frame: { translation: { x: -0.22, y: 0.85, z: 0.25 }, rotation: identity, scale: { x: 1, y: 1, z: 1 } },
        extent: null,
      },
    ],
  };

  test("refuses set instants at or after end, duplicate left/right pads, and active balance corrections", async () => {
    const body = await humanFixtureBody("m-average");
    const baseCtx = motionActionContext(body, {}, { props: [rail] });
    const ctx = {
      ...baseCtx,
      prop: (name: string) => ({ ...baseCtx.prop(name), restsThrough: () => true }),
    };
    const phases: IAutoMovieMotionHumanPhases<"start" | "end" | "lead" | "set"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(ctx, {
      phases: [
        { name: "lead", length: 1.0, fixed: true, event: false },
        { name: "set", length: 1.0, fixed: true },
      ],
    }));
    const distinctPads = {
      left: { prop: "rail", site: "padLeft" },
      right: { prop: "rail", site: "padRight" },
    };

    assert.equal(
      readMotionFinding(prepareBaseBracePalms(ctx, phases, "end", distinctPads, 2.0, null)).axis,
      "time",
    );

    assert.equal(
      readMotionFinding(prepareBaseBracePalms(
          ctx,
          phases,
          "set",
          {
            left: { prop: "rail", site: "padLeft" },
            right: { prop: "rail", site: "padLeft" },
          },
          1.0,
          null,
      )).axis,
      "palms",
    );

    assert.equal(
      readMotionFinding(prepareBaseBracePalms(ctx, phases, "set", distinctPads, 1.0, {
        by: "hips",
        start: 0,
        end: 2,
        weight: 1,
        ramp: { in: 0.2, out: 0.2 },
      })).axis,
      "palms",
    );
  });
});
