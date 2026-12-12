import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieMotionHumanLadder, IAutoMovieMotionHumanBody, IAutoMovieMotionHumanActionContext } from "@automovie/interface";

import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";
import { admitLadderClimb } from "./admitLadderClimb";
import { requireMotionValue } from "../test/motions/requireMotionValue";
import type { IAdmitted } from "./admit-ladder-climb/IAdmitted";

function verticalLadder(
  z: number,
  width: number = 0.5,
  rungCount: number = 8,
  rungWidth: number = 0.45,
): IAutoMovieMotionHumanLadder.ILadder {
  const radius: number = 0.016;
  return {
    frame: {
      origin: { x: 0, y: 0, z },
      yaw: 0,
    },
    ahead: 0,
    width,
    count: rungCount,
    spacing: 0.3,
    radius,
    rungs: Array.from(
      { length: rungCount },
      (_, index: number): IAutoMovieMotionHumanLadder.IRung => ({
        id: `rung-${index + 1}`,
        width: rungWidth,
        radius,
        center: { x: 0, y: 0.3 * (index + 1), z },
        axis: { x: 1, y: 0, z: 0 },
        normal: { x: 0, y: 0, z: -1 },
        crown: { x: 0, y: radius, z: 0 },
      }),
    ),
  };
}

describe("admitLadderClimb", () => {
  test("admits a centered standing entry facing the rungs and selects the hand rung near shoulder height minus gripDrop", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const context: IAutoMovieMotionHumanActionContext = motionActionContext(body, {});
    const ladder: IAutoMovieMotionHumanLadder.ILadder = verticalLadder(0.22);

    const admitted: IAdmitted = requireMotionValue(admitLadderClimb(context, ladder, 2));
    assert.ok(admitted.hands >= 3 && admitted.hands <= 6);
    assert.ok(admitted.lane.left > 0 && admitted.lane.right < 0);
    assert.equal(admitted.defaults.length, 3);
  });

  test("refuses misaligned yaw, distant toes, lateral rail offset, insufficient top rungs, or narrow rungs", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const baseLadder: IAutoMovieMotionHumanLadder.ILadder = verticalLadder(0.22);
    const entered: IAutoMovieMotionHumanActionContext = motionActionContext(body, {}, { offset: 2 });
    for (const [context, ladder, count, axis] of [
      [motionActionContext(body, {}, { yaw: 120 }), baseLadder, 1, "facing"],
      [entered, verticalLadder(1.5), 1, "toes"],
      [motionActionContext(body, {}, { at: { x: 0.6, y: 0, z: 0 } }), baseLadder, 1, "beside"],
      [entered, verticalLadder(0.22, 0.5, 4), 3, "rungs"],
      [entered, verticalLadder(0.22, 0.5, 8, 0.04), 1, "rung-1.leftFoot"],
    ] as const) {
      const result: ReturnType<typeof admitLadderClimb> = admitLadderClimb(context, ladder, count);
      assert.ok(!result.success);
      assert.equal(result.value, null);
      assert.equal(result.errors[0]!.axis, axis);
      assert.equal(result.errors[0]!.kind, "parameter");
      assert.equal(result.errors[0]!.location?.filmTime, context.offset);
    }
  });
});
