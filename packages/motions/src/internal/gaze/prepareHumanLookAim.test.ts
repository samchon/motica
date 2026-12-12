import type { IAutoMovieMotionHumanPhases } from "@automovie/interface";
import { nclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieMotionHumanBody } from "@automovie/interface";

import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";
import { readMotionFinding } from "../test/motions/readMotionFinding";
import { requireMotionValue } from "../test/motions/requireMotionValue";
import { prepareAuthoredHumanPhaseSequenceResult } from "../phase-clock/prepareAuthoredHumanPhaseSequenceResult";
import { prepareHumanLookAim } from "./prepareHumanLookAim";

const BODY: Promise<IAutoMovieMotionHumanBody> = humanFixtureBody("m-average");

describe("prepareHumanLookAim", () => {
  test("refuses a root bone that is not an ancestor of the aimed effector", async () => {
    const body: IAutoMovieMotionHumanBody = await BODY;
    const context = motionActionContext(body, {});
    const phases: IAutoMovieMotionHumanPhases<"start" | "end" | "aim"> = requireMotionValue(prepareAuthoredHumanPhaseSequenceResult(context, {
      phases: [{ name: "aim", length: 1, fixed: true, event: false }],
    }));
    const result = prepareHumanLookAim(context, {
          phases,
          start: "start",
          end: "end",
          root: "leftUpperLeg",
          effector: { type: "bone", bone: "head" },
          axis: { x: 0, y: 0, z: 1 },
          target: {
            type: "world",
            transform: {
              position: { x: 0, y: 1.6, z: 3 },
              rotation: { x: 0, y: 0, z: 0, w: 1 },
            },
          },
        });
    const finding = readMotionFinding(result);
    assert.deepEqual([finding.kind, finding.path, finding.value], ["parameter", "root", "leftUpperLeg"]);
  });

  test("emits a live aim track with monotonically increasing weights for track='live' and static joint tracks for track='frozen'", async () => {
    const body: IAutoMovieMotionHumanBody = await BODY;
    const context = motionActionContext(body, {});
    const phases: IAutoMovieMotionHumanPhases<"start" | "end" | "aim"> = requireMotionValue(prepareAuthoredHumanPhaseSequenceResult(context, {
      phases: [{ name: "aim", length: 1, fixed: true, event: false }],
    }));
    const common = {
      phases,
      start: "start" as const,
      end: "end" as const,
      root: "neck" as const,
      effector: { type: "bone" as const, bone: "head" as const },
      axis: { x: 0, y: 0, z: 1 },
      target: {
        type: "world" as const,
        transform: {
          position: { x: 0.4, y: 1.6, z: 3 },
          rotation: { x: 0, y: 0, z: 0, w: 1 },
        },
      },
    };

    const live = requireMotionValue(prepareHumanLookAim(context, { ...common, track: "live" }));
    assert.equal(live.tracks.length, 1);
    assert.equal(live.tracks[0]!.type, "aim");
    assert.equal(live.inputs.length, 1);
    if (live.tracks[0]!.type === "aim") {
      // Weights are 1/(n-i): for [neck, head] -> [0.5, 1].
      assert.equal(live.tracks[0]!.chain.length, 2);
      assert.equal(live.tracks[0]!.chain[0]!.bone, "neck");
      assert.equal(live.tracks[0]!.chain[1]!.bone, "head");
      assert.ok(nclose(live.tracks[0]!.chain[0]!.weight, 0.5, 1e-12));
      assert.ok(nclose(live.tracks[0]!.chain[1]!.weight, 1, 1e-12));
    }

    const still = requireMotionValue(prepareHumanLookAim(context, { ...common, track: "frozen" }));
    assert.equal(still.inputs.length, 0);
    assert.equal(still.tracks.length, 2);
    assert.ok(still.tracks.every((t): boolean => t.type === "joint"));
  });
});
