import {
  AutoMovieEngineFilmTolerance,
  AutoMovieEngineRigidTransform,
  AutoMovieEngineVector3,
  type AutoMovieEngineMotionKeyCurve,
} from "@automovie/engine";
import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieResult,
  IAutoMovieMotionHumanPreparedCurve,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieMotionHumanBend } from "../../authoring/AutoMovieMotionHumanBend";
import { prepareHumanNaturalBend } from "../body-kinematics/prepareHumanNaturalBend";
import { prepareReadPreparedVector } from "../prepared-track-sampling/prepareReadPreparedVector";
import type { IHumanLimbKey } from "../prepared-tracks/IHumanLimbKey";
import type { HumanFittedKeyProbe } from "../prepared-tracks/HumanFittedKeyProbe";
import { placeHumanFittedKeys } from "../prepared-tracks/placeHumanFittedKeys";
import { prepareHumanCurve } from "../prepared-tracks/prepareHumanCurve";
import type { IHumanLimbBeneathGoal } from "../reach-placement/IHumanLimbBeneathGoal";
import type { IGiveSample } from "./IGiveSample";
import type { IGiven } from "./IGiven";
import type { IHeld } from "./IHeld";

/**
 * Prepare the displaced goal in its holding frame at the response's
 * landmarks, the meeting first, then the window's end. Each landmark's sample
 * is read once here; the position curve refines the response between them
 * without fitting the arm again, sampling the goal only at the points it
 * tests.
 */
export function prepareGiven(
  context: IAutoMovieMotionHumanActionContext,
  hand: IHeld,
  shiftAt: (t: number) => IAutoMovieVector3,
  times: readonly number[],
  end: number,
): IAutoMovieResult<IGiven, IAutoMovieMotionError, null> {
  const hanging: IAutoMovieVector3 = AutoMovieMotionHumanBend.prepareHang(
    context.body,
    hand.side,
  )(context.entry.posture);
  const natural: (wrist: IAutoMovieVector3) => IAutoMovieVector3 | null =
    prepareHumanNaturalBend(context, hand.side);
  function sample(t: number): IAutoMovieResult<IGiveSample, IAutoMovieMotionError, null> {
    const goal: ReturnType<typeof hand.beneath.goal> = hand.beneath.goal(t);
    if (!goal.success) return goal;
    const held: IHumanLimbBeneathGoal = goal.value;
    const shift: IAutoMovieVector3 = shiftAt(t);
    const value: IGiveSample = {
      held,
      shift,
      point: AutoMovieEngineVector3.add(
        held.point,
        held.frame === undefined
          ? shift
          : AutoMovieEngineRigidTransform.prepareLocalDirection(held.frame)(
              shift,
            ),
      ),
    };
    return { ...goal, value };
  }
  const opening: IGiveSample[] = [];
  const warnings: IAutoMovieMotionError[] = [];
  for (const time of times) {
    const fitted: ReturnType<typeof sample> = sample(time);
    warnings.push(...(fitted.warnings ?? []));
    if (!fitted.success) return { ...fitted, ...(warnings.length ? { warnings } : {}) };
    opening.push(fitted.value);
  }
  const value: IGiven = {
    keys: times.map((t: number, index: number): IHumanLimbKey => {
      const { held, point, shift }: IGiveSample = opening[index]!;
      const frame: IAutoMovieRigidTransform | undefined = held.frame;
      // A catch declares no pole of its own at a singular natural bend.
      const bend: IAutoMovieVector3 =
        natural(AutoMovieEngineVector3.add(held.world, shift)) ?? hanging;
      return {
        type: index === 0 ? "pass" : "stop",
        time: t,
        goal: {
          point,
          rotation: held.rotation,
          bend:
            frame === undefined
              ? bend
              : AutoMovieEngineRigidTransform.prepareLocalPoint(frame)(bend),
        },
        pose: context.entry.pose,
        ...(frame === undefined ? {} : { frame }),
      };
    }),
    position(): ReturnType<IGiven["position"]> {
      // The landmarks: every response key, then the window's end when no
      // key falls on it. Between them the refinement samples the goal only
      // at the seconds it tests.
      const closed: boolean = times.at(-1) === end;
      const landmarks: readonly number[] = closed ? times : [...times, end];
      const stops: ReadonlySet<number> = new Set(landmarks.slice(1));
      let curve!: IAutoMovieMotionHumanPreparedCurve;
      const placement: ReturnType<typeof placeHumanFittedKeys<IGiveSample>> = placeHumanFittedKeys<IGiveSample>({
        type: "checked",
        times: landmarks,
        opening,
        fitResult: sample,
        error: (keys: readonly IGiveSample[], seconds: readonly number[]): HumanFittedKeyProbe<IGiveSample> => {
          curve = prepareHumanCurve({
            type: "vector",
            keys: keys.map(
              ({ point }: IGiveSample, index: number): AutoMovieEngineMotionKeyCurve.IVectorKey => ({
                type: stops.has(seconds[index]!) ? "stop" : "pass",
                time: seconds[index]!,
                value: point,
              }),
            ),
          });
          const read: (t: number) => IAutoMovieVector3 =
            prepareReadPreparedVector(curve);
          return (t: number): ReturnType<HumanFittedKeyProbe<IGiveSample>> => {
            const measured: ReturnType<typeof sample> = sample(t);
            if (!measured.success) return measured;
            const key: IGiveSample = measured.value;
            const error: number = AutoMovieEngineVector3.distance(read(t), key.point) /
              AutoMovieEngineFilmTolerance.REFINEMENT;
            return { ...measured, value: error <= 1 ? error : {
              error,
              fit: (): ReturnType<typeof sample> => ({ success: true, value: key }),
            } };
          };
        },
      });
      return placement.success ? { ...placement, value: curve } : { ...placement, value: null };
    },
  };
  return { success: true, value, ...(warnings.length ? { warnings } : {}) };
}
