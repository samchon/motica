import {
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieAffordance,
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanLadder,
  IAutoMovieMotionHumanPropReader,
  IAutoMovieQuaternion,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { OfContext } from "./human-ladder/OfContext";
import { RUNG } from "./human-ladder/RUNG";
import { UPRIGHT as HUMAN_LADDER_UPRIGHT } from "./human-ladder/UPRIGHT";
import { humanValidationFailure } from "../human-refusal-diagnostics/humanValidationFailure";
import { readHumanFrameProp } from "../reference-frames/readHumanFrameProp";
import { admitLadderRange } from "./admitLadderRange";

/**
 * The ladder a prop declares, where it stands at the action's start.
 * Parameter context: The action's context.
 * Parameter subject: The ladder's prop subject.
 * Returns: The ladder.
 * When the prop is no fixture, declares fewer than two
 * rungs, leans more than `UPRIGHT` or spaces its rungs outside OSHA's band.
 */
export function HumanLadder(
  context: Pick<IAutoMovieMotionHumanActionContext, OfContext>,
  subject: string,
): IAutoMovieResult<IAutoMovieMotionHumanLadder.ILadder, IAutoMovieMotionError, null> {
  const read: IAutoMovieMotionHumanPropReader | undefined = readHumanFrameProp(context, subject);
  if (read === undefined)
    return humanValidationFailure(context, [{
      kind: "affordance", axis: "ladder", value: subject,
      reason: `the performance has no ladder named ${subject}`,
      fix: "name a fixed ladder in the performance",
    }]);
  if (read.prop.fixed !== true)
    return humanValidationFailure(context, [{
      kind: "affordance",
      axis: "ladder",
      value: subject,
      feasible: null,
      reason: `${subject} is not a fixture, so the hands that grip its rungs would carry it off`,
      fix: "place the ladder as a fixture (`fixed: true`)",
    }]);
  const frame: IAutoMovieRigidTransform = read.frame(context.offset);
  const rungs: IAutoMovieAffordance[] = (read.prop.affordances ?? [])
    .filter((a: IAutoMovieAffordance): boolean => /^rung\d+$/.test(a.id))
    .sort(
      (a: IAutoMovieAffordance, b: IAutoMovieAffordance): number =>
        Number(a.id.slice(4)) - Number(b.id.slice(4)),
    );
  if (rungs.length < 2)
    return humanValidationFailure(context, [{
      kind: "affordance",
      axis: "ladder",
      value: subject,
      feasible: {
        kind: "alternatives",
        values: (read.prop.affordances ?? []).map(
          (a: IAutoMovieAffordance): string => a.id,
        ),
      },
      reason: `${subject} declares ${rungs.length} rungs; a ladder climbed has at least two, named rung1 upward`,
      fix: "give the ladder rungs named rung1, rung2 and up",
    }]);
  function world(local: IAutoMovieVector3): IAutoMovieVector3 {
    return AutoMovieEngineVector3.add(
      frame.position,
      AutoMovieEngineQuaternion.rotateVector(frame.rotation, local),
    );
  }
  const first: IAutoMovieVector3 = world(rungs[0]!.frame.translation);
  const rise: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(
    world(rungs[1]!.frame.translation),
    first,
  );
  const spacing: number = AutoMovieEngineVector3.length(rise);
  const spaced: ReturnType<typeof admitLadderRange> = admitLadderRange(context, "spacing", spacing, 0.25, 0.36, "m");
  if (!spaced.success) return spaced;
  const lean: number =
    (Math.acos(Math.min(1, Math.max(-1, rise.y / spacing))) * 180) / Math.PI;
  const upright: ReturnType<typeof admitLadderRange> = admitLadderRange(
    context, "lean",
    lean,
    0,
    HUMAN_LADDER_UPRIGHT,
    "degrees",
  );
  if (!upright.success) return upright;
  const out: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
    AutoMovieEngineQuaternion.multiply(
      frame.rotation,
      rungs[0]!.frame.rotation,
    ),
    { x: 0, y: 1, z: 0 },
  );
  const yaw: number = (Math.atan2(-out.x, -out.z) * 180) / Math.PI;
  const lateral: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
    AutoMovieEngineQuaternion.prepareAxisAngle({ x: 0, y: 1, z: 0 })(yaw),
    { x: 1, y: 0, z: 0 },
  );
  const material: IAutoMovieMotionHumanLadder.IRung[] = [];
  for (const [index, rung] of rungs.entries()) {
    const center: IAutoMovieVector3 = world(rung.frame.translation);
    const rotation: IAutoMovieQuaternion = AutoMovieEngineQuaternion.multiply(
      frame.rotation,
      rung.frame.rotation,
    );
    const along: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
      rotation,
      {
        x: 1,
        y: 0,
        z: 0,
      },
    );
    const axis: IAutoMovieVector3 = AutoMovieEngineVector3.scale(
      along,
      AutoMovieEngineVector3.dot(along, lateral) < 0 ? -1 : 1,
    );
    const normal: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
      rotation,
      {
        x: 0,
        y: 1,
        z: 0,
      },
    );
    const radius: number = (rung.aperture ?? 2 * RUNG) / 2;
    const width: number = rung.length ?? Infinity;
    if (
      rung.id !== `rung${index + 1}` ||
      Math.abs(axis.y) > 0.5 ||
      radius <= 0 ||
      width <= 0
    )
      return humanValidationFailure(context, [{
        kind: "affordance",
        axis: "ladder",
        value: rung.id,
        reason:
          "rung IDs must be consecutive, with positive material dimensions and a transverse axis",
        fix: "author each usable bar from rung1 upward",
      }]);
    const crown: IAutoMovieVector3 = AutoMovieEngineVector3.scale(
      AutoMovieEngineVector3.normalize(
        AutoMovieEngineVector3.subtract(
          { x: 0, y: 1, z: 0 },
          AutoMovieEngineVector3.scale(axis, axis.y),
        ),
      ),
      radius,
    );
    material.push({ id: rung.id, center, axis, normal, crown, radius, width });
  }
  for (let index: number = 2; index < material.length; ++index) {
    const step: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(
      material[index]!.center,
      material[index - 1]!.center,
    );
    const gap: number = AutoMovieEngineVector3.length(step);
    const gapResult: ReturnType<typeof admitLadderRange> = admitLadderRange(
      context, `${material[index]!.id}.spacing`,
      gap,
      0.25,
      0.36,
      "m",
    );
    if (!gapResult.success) return gapResult;
    const tilt: ReturnType<typeof admitLadderRange> = admitLadderRange(
      context, `${material[index]!.id}.lean`,
      (Math.atan2(Math.hypot(step.x, step.z), step.y) * 180) / Math.PI,
      0,
      HUMAN_LADDER_UPRIGHT,
      "degrees",
    );
    if (!tilt.success) return tilt;
  }
  const value: IAutoMovieMotionHumanLadder.ILadder = {
    frame: {
      origin: { ...first, y: first.y - spacing },
      yaw,
    },
    ahead: 0,
    spacing,
    count: rungs.length,
    radius: material[0]!.radius,
    width: material[0]!.width,
    rungs: material,
  };
  return { success: true, value };
}
