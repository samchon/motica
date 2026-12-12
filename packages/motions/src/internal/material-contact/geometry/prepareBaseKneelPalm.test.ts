import type { IAutoMovieMotionHumanPhases } from "@automovie/interface";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieMotionHumanProp } from "@automovie/interface";

import { humanFixtureBody } from "../../test/motions/humanFixtureBody";
import { motionActionContext } from "../../test/motions/motionActionContext";
import { readMotionFinding } from "../../test/motions/readMotionFinding";
import { requireMotionValue } from "../../test/motions/requireMotionValue";

import { AutoMovieMotionHumanPhases } from "../../../authoring/AutoMovieMotionHumanPhases";
import { prepareBasePhaseSupport } from "../../phase-clock/prepareBasePhaseSupport";
import { prepareBaseKneelPalm } from "./prepareBaseKneelPalm";

describe("prepareBaseKneelPalm", () => {
  const identity = { x: 0, y: 0, z: 0, w: 1 };

  function matProp(y: number): IAutoMovieMotionHumanProp {
    return {
      subject: "mat",
      fixed: true,
      frame: { position: { x: 0, y: 0, z: 0 }, rotation: identity },
      points: {},
      affordances: [
        {
          id: "pad",
          kind: "surface",
          width: 0.4,
          depth: 0.4,
          frame: { translation: { x: -0.2, y, z: 0.35 }, rotation: identity, scale: { x: 1, y: 1, z: 1 } },
          extent: null,
        },
      ],
    };
  }

  test("refuses out-of-order palm arrival, single-knee kneel, occupied hands, and elevated non-flush pads", async () => {
    const body = await humanFixtureBody("m-average");
    const baseCtx = motionActionContext(body, {}, { props: [matProp(0)] });
    const ctx = {
      ...baseCtx,
      prop: (name: string) => ({ ...baseCtx.prop(name), restsThrough: () => true }),
    };
    const phases: IAutoMovieMotionHumanPhases<"start" | "end" | "lead" | "settled" | "palm"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(ctx, {
      phases: [
        { name: "lead", length: 1.0, fixed: true, event: false },
        { name: "settled", length: 0.5, fixed: true },
        { name: "palm", length: 0.5, fixed: true },
      ],
    }));
    const supports: NonNullable<ReturnType<typeof prepareBasePhaseSupport>["value"]> =
      requireMotionValue(prepareBasePhaseSupport(ctx, phases.end));
    const props = {
      phases,
      knees: "both" as const,
      times: { contact: "lead" as const, settled: "settled" as const },
    };
    const pad = {
      side: "right" as const,
      prop: "mat",
      site: "pad",
      arrival: "palm" as const,
    };

    assert.equal(
      readMotionFinding(prepareBaseKneelPalm(
          ctx,
          props,
          { ...pad, arrival: "settled" },
          1.0,
          supports,
      )).axis,
      "palm.arrival",
    );

    assert.equal(
      readMotionFinding(prepareBaseKneelPalm(
          ctx,
          { ...props, knees: "one" },
          pad,
          1.0,
          supports,
      )).axis,
      "hands",
    );

    const raisedBase = motionActionContext(body, {}, { props: [matProp(0.2)] });
    const raisedCtx = {
      ...raisedBase,
      prop: (name: string) => ({ ...raisedBase.prop(name), restsThrough: () => true }),
    };
    assert.equal(
      readMotionFinding(prepareBaseKneelPalm(raisedCtx, props, pad, 1.0, supports)).axis,
      "palm.site",
    );
  });
});
