import { nclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanPhases,
  IAutoMovieMotionHumanPreparedPart,
} from "@automovie/interface";

import { readMotionFinding } from "../test/motions/readMotionFinding";
import { requireMotionValue } from "../test/motions/requireMotionValue";
import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";
import { AutoMovieMotionHumanPhases } from "../../authoring/AutoMovieMotionHumanPhases";
import { prepareHumanTrunkPoseTwistRoom } from "../trunk-pose/prepareHumanTrunkPoseTwistRoom";
import { prepareAuthoredHumanTrunkTurn } from "./prepareAuthoredHumanTrunkTurn";

describe("prepareAuthoredHumanTrunkTurn", async () => {
  const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
  // A trained performer standing facing +Z, over a reach's phases.
  const context: IAutoMovieMotionHumanActionContext = motionActionContext(body, {});
  const phases: IAutoMovieMotionHumanPhases = requireMotionValue(AutoMovieMotionHumanPhases.of(context, {
    approach: 0.6,
    hold: 0.5,
    release: 0.4,
  }));
  const turn = (degrees: number, righting?: boolean): ReturnType<typeof prepareAuthoredHumanTrunkTurn> =>
    prepareAuthoredHumanTrunkTurn(context, {
      phases,
      start: "start",
      end: "end",
      by: { type: "yaw", degrees },
      ...(righting === undefined ? {} : { righting }),
    });
  const bones = (part: IAutoMovieMotionHumanPreparedPart): string[] =>
    part.tracks.map((track) => (track.type === "joint" ? track.bone : track.type));

  test("adds joint tracks on the lumbar and thoracic joints only", () => {
    const part: IAutoMovieMotionHumanPreparedPart = requireMotionValue(turn(20));
    assert.deepEqual(bones(part), ["spine", "chest"]);
    // A turn declares no contact and claims nothing of the base beneath.
    assert.deepEqual([part.contacts, part.claims], [[], []]);
    assert.deepEqual(
      part.defaults.map((use) => use.key),
      ["trunk.twist.lumbar", "trunk.twist.thoracic"],
    );
  });

  test("adds the neck and the head when righting", () => {
    assert.deepEqual(bones(requireMotionValue(turn(20, true))), ["spine", "chest", "neck", "head"]);
  });

  test("refuses a yaw past the joints' summed room with that room on its side", () => {
    const room = prepareHumanTrunkPoseTwistRoom(body, { lumbar: 0.4, thoracic: 0.6, cervical: 0 });
    for (const sign of [1, -1]) {
      const total: number = room(context.entry.posture, sign);
      assert.equal(turn(sign * 0.95 * total).success, true);
      const error: ReturnType<typeof readMotionFinding> = readMotionFinding(turn(sign * 1.05 * total));
      assert.deepEqual([error.kind, error.axis], ["parameter", "by.degrees"]);
      assert.ok(error.feasible?.kind === "range");
      const bound: number = sign > 0 ? error.feasible.maximum! : -error.feasible.minimum!;
      assert.ok(nclose(bound, total, 1e-9));
    }
  });
});
