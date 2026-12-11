import type { IAutoMovieMotionError, IAutoMovieResult } from "@automovie/interface";
import { AutoMovieEngineVector3 } from "@automovie/engine";
import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanGuard,
  IAutoMovieVector3,
} from "@automovie/interface";

import { readHumanGuardStance } from "../guard-pose/readHumanGuardStance";
import type { IHumanReachMeasuredResult } from "../reach-placement/IHumanReachMeasuredResult";
import { prepareHumanReachMeasuredTarget } from "../reach-placement/prepareHumanReachMeasuredTarget";
import { readHumanReachDistalShare } from "../reach-placement/readHumanReachDistalShare";

/**
 * Read the level travel that sets a striking limb on its target as
 * `Weapon.strike` lays it, its striking surface on the target
 * (`align: "contact"`): the limb that carries the effector (the arm for a hand
 * or an elbow, the leg for a foot, a knee or a shin) measured from its root at
 * the end joint that goal lays, or at a middle-joint effector's point.
 *
 * The travel `d` runs along the floor toward the target, unit `h`, carrying
 * the root by `d h`; with `v` from the root to the judged point and `L` the
 * reach, the root lies `L` from it where `|v - d h| = L`, so
 * `d = (v·h) ∓ sqrt((v·h)^2 - |v|^2 + L^2)` and the least `|d|` is taken. An
 * end effector reaches anything within `L`, so it travels only from beyond
 * it; a limb landing bent at a stated flexion reaches only its segments'
 * chord `sqrt(a^2 + b^2 + 2ab cos(flexion))`. An elbow or a knee is laid on
 * the target with its upper segment's length to spare exactly, so it closes
 * on a far target and backs off a near one. With no level travel that sets
 * it (the target above or below the reach), the travel is the nearest level
 * approach, `v·h`. Either way it is at most the stance's length.
 */
export function readHumanGuardAdvance(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanGuard.IAdvance,
): IAutoMovieResult<IAutoMovieVector3, IAutoMovieMotionError, null> {
  const leg: boolean =
    props.effector.type === "foot" ||
    props.effector.type === "knee" ||
    props.effector.type === "shin";
  const share: number | undefined = readHumanReachDistalShare(props.effector);
  const measured: IAutoMovieResult<IHumanReachMeasuredResult, IAutoMovieMotionError, null> = prepareHumanReachMeasuredTarget(
    context,
    {
      limb: leg ? `${props.side}Leg` : `${props.side}Arm`,
      side: props.side,
      effector: props.effector,
      align: "contact",
    },
  )(props.target)(0);
  if (!measured.success) return measured;
  const judged: IHumanReachMeasuredResult = measured.value;
  const toward: IAutoMovieVector3 = AutoMovieEngineVector3.horizontal(
    AutoMovieEngineVector3.subtract(
      judged.frame.position,
      context.entry.posture.root,
    ),
  );
  const apart: number = AutoMovieEngineVector3.length(toward);
  if (apart === 0) return { ...measured, value: { x: 0, y: 0, z: 0 } };
  const h: IAutoMovieVector3 = AutoMovieEngineVector3.scale(toward, 1 / apart);
  const v: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(
    judged.end,
    judged.root,
  );
  const along: number = AutoMovieEngineVector3.dot(v, h);
  const square: number = AutoMovieEngineVector3.dot(v, v);
  const reach: number =
    share === undefined
      ? Math.min(judged.measured.reach, chord(context, leg, props.flexion ?? 0))
      : judged.measured.reach;
  if (share !== 0 && square <= reach * reach) return { ...measured, value: { x: 0, y: 0, z: 0 } };
  const discriminant: number = along * along - square + reach * reach;
  const root: number = discriminant < 0 ? 0 : Math.sqrt(discriminant);
  const travel: number =
    Math.abs(along - root) <= Math.abs(along + root)
      ? along - root
      : along + root;
  const longest: number = readHumanGuardStance(context).length;
  const value: IAutoMovieVector3 = AutoMovieEngineVector3.scale(
    h,
    Math.max(-longest, Math.min(longest, travel)),
  );
  return { ...measured, value };
}

/**
 * The distance a limb's two segments span with the middle joint flexed,
 * metres, by the law of cosines.
 */
function chord(
  context: IAutoMovieMotionHumanActionContext,
  leg: boolean,
  flexion: number,
): number {
  const a: number = leg
    ? context.body.measure.thigh
    : context.body.measure.upperArm;
  const b: number = leg
    ? context.body.measure.shank
    : context.body.measure.forearm;
  return Math.sqrt(
    a * a + b * b + 2 * a * b * Math.cos((flexion * Math.PI) / 180),
  );
}
