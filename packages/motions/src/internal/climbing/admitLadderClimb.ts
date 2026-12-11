import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineMath,
} from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanDefault,
  IAutoMovieMotionHumanLadder,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieMotionHumanDefaults } from "../../authoring/AutoMovieMotionHumanDefaults";
import { AutoMovieMotionHumanFrame } from "../../authoring/AutoMovieMotionHumanFrame";
import { prepareHumanFrameLocal } from "../reference-frames/prepareHumanFrameLocal";
import { withContactWarnings } from "../partner-contact/withContactWarnings";
import type { IAdmitted } from "./admit-ladder-climb/IAdmitted";
import { admitLadderRange } from "./admitLadderRange";

/**
 * Admit a standing entry before a fixed ladder (`climbLadder`): facing it
 * within the defaults key `ladder.facing`, the toes within `ladder.near` of
 * the rungs, the feet between the rails and on every rung they climb, and
 * enough rungs above the hands. The hands take the rung nearest
 * `ladder.gripDrop` upper arms below the shoulders, each in its shoulder's
 * plane (the upper arm's rest offset); the feet keep their lateral places.
 * Parameter context: The climb's context.
 * Parameter ladder: The ladder.
 * Parameter count: How many rungs the feet climb.
 * Returns: The admitted entry, with the defaults it read.
 * Refuses (parameter) on `facing`, `toes`, `beside`, `rungs` and
 * `<rung>.<side>Foot` when the entry falls outside its bound.
 */
export function admitLadderClimb(
  context: IAutoMovieMotionHumanActionContext,
  ladder: IAutoMovieMotionHumanLadder.ILadder,
  count: number,
): IAutoMovieResult<IAdmitted, IAutoMovieMotionError, null> {
  const body: IAutoMovieMotionHumanActionContext["body"] = context.body;
  const facing: IAutoMovieMotionHumanDefault.INumbered =
    AutoMovieMotionHumanDefaults.number(context, { key: "ladder.facing" });
  const near: IAutoMovieMotionHumanDefault.INumbered =
    AutoMovieMotionHumanDefaults.number(context, { key: "ladder.near" });
  const drop: IAutoMovieMotionHumanDefault.INumbered =
    AutoMovieMotionHumanDefaults.number(context, { key: "ladder.gripDrop" });
  const facingCheck: ReturnType<typeof admitLadderRange> = admitLadderRange(
    context, "facing",
    Math.abs(
      AutoMovieEngineMath.wrapDegrees(
        context.entry.posture.yaw - ladder.frame.yaw,
      ),
    ),
    0,
    facing.value,
    "degrees",
  );
  if (!facingCheck.success) return facingCheck;
  const leftToe: ReturnType<ReturnType<typeof AutoMovieMotionHumanFrame.prepareAtResult>> =
    AutoMovieMotionHumanFrame.prepareAtResult(context, { target: { type: "link", link: "leftToes" } })(0);
  if (!leftToe.success) return leftToe;
  const rightToe: ReturnType<ReturnType<typeof AutoMovieMotionHumanFrame.prepareAtResult>> =
    AutoMovieMotionHumanFrame.prepareAtResult(context, { target: { type: "link", link: "rightToes" } })(0);
  if (!rightToe.success) return withContactWarnings(rightToe, leftToe);
  const local: ReturnType<typeof prepareHumanFrameLocal> =
    prepareHumanFrameLocal(ladder.frame);
  const toes: Record<AutoMovieHumanSide, IAutoMovieVector3> = {
    left: leftToe.value.position,
    right: rightToe.value.position,
  };
  const toesCheck: ReturnType<typeof admitLadderRange> = admitLadderRange(
    context, "toes",
    -Math.max(
      local(toes.left).z,
      local(toes.right).z,
    ),
    0,
    near.value,
    "m",
  );
  if (!toesCheck.success) return withContactWarnings(toesCheck, leftToe, rightToe);
  const leftFoot: ReturnType<ReturnType<typeof AutoMovieMotionHumanFrame.prepareAtResult>> =
    AutoMovieMotionHumanFrame.prepareAtResult(context, { target: { type: "link", link: "leftFoot" } })(0);
  if (!leftFoot.success) return withContactWarnings(leftFoot, leftToe, rightToe);
  const rightFoot: ReturnType<ReturnType<typeof AutoMovieMotionHumanFrame.prepareAtResult>> =
    AutoMovieMotionHumanFrame.prepareAtResult(context, { target: { type: "link", link: "rightFoot" } })(0);
  if (!rightFoot.success) return withContactWarnings(rightFoot, leftToe, rightToe, leftFoot);
  const feet: Record<AutoMovieHumanSide, number> = {
    left: local(leftFoot.value.position).x,
    right: local(rightFoot.value.position).x,
  };
  const besideCheck: ReturnType<typeof admitLadderRange> = admitLadderRange(
    context, "beside",
    Math.abs((feet.left + feet.right) / 2),
    0,
    ladder.width / 2,
    "m",
  );
  if (!besideCheck.success) return withContactWarnings(besideCheck, leftToe, rightToe, leftFoot, rightFoot);
  const rungs: readonly IAutoMovieMotionHumanLadder.IRung[] = ladder.rungs!;
  const grip: number =
    body.measure.shoulderHeight - drop.value * body.measure.upperArm;
  function off(index: number): number {
    return Math.abs(rungs[index]!.center.y - ladder.frame.origin.y - grip);
  }
  const hands: number =
    1 +
    rungs.reduce(
      (
        nearest: number,
        _: IAutoMovieMotionHumanLadder.IRung,
        index: number,
      ): number => (off(index) < off(nearest) ? index : nearest),
      0,
    );
  const rungsCheck: ReturnType<typeof admitLadderRange> = admitLadderRange(
    context, "rungs",
    hands + count,
    1,
    ladder.count,
    "",
  );
  if (!rungsCheck.success) return withContactWarnings(rungsCheck, leftToe, rightToe, leftFoot, rightFoot);
  for (const rung of rungs.slice(0, count))
    for (const side of ["left", "right"] as const) {
      const lane: ReturnType<typeof admitLadderRange> = admitLadderRange(
        context,
        `${rung.id}.${side}Foot`,
        Math.abs(feet[side]),
        0,
        rung.width / 2,
        "m",
      );
      if (!lane.success) return withContactWarnings(lane, leftToe, rightToe, leftFoot, rightFoot);
    }
  const value: IAdmitted = {
    hands,
    lane: {
      left: body.rest[AutoMovieEngineBoneIndex.leftUpperArm]!.x,
      right: body.rest[AutoMovieEngineBoneIndex.rightUpperArm]!.x,
    },
    feet,
    toes,
    defaults: [facing.use, near.use, drop.use],
  };
  return withContactWarnings({ success: true, value }, leftToe, rightToe, leftFoot, rightFoot);
}
