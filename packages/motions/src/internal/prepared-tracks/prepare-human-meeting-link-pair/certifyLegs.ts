import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineFilmTolerance,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPreparedCurve,
  IAutoMovieMotionHumanPreparedLimb,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionHumanPreparedRoot,
  IAutoMovieMotionHumanPreparedTrack,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import {
  prepareAssembleHumanPosture,
} from "../../body-kinematics/prepareAssembleHumanPosture";
import { preparePoseBones } from "../../body-kinematics/preparePoseBones";
import { prepareReadPreparedVector } from "../../prepared-track-sampling/prepareReadPreparedVector";
import { SIDES } from "../../reference-frames/SIDES";
import { withContactWarnings } from "../../partner-contact/withContactWarnings";
import { prepareHumanBeneathObservation } from "../../reference-frames/prepareHumanBeneathObservation";
import { polynomialThroughReads } from "../polynomialThroughReads";
import {
  prepareBernsteinHumanSegment,
} from "../prepareBernsteinHumanSegment";
import { unsupported } from "./unsupported";
import { refuseHumanMotion } from "../../human-refusal-diagnostics/refuseHumanMotion";

/** Bound hip-to-ankle distance on each world leg path after moving its root. */
export function certifyLegs(
  context: IAutoMovieMotionHumanActionContext,
  base: IAutoMovieMotionHumanPreparedPart,
  offset: IAutoMovieMotionHumanPreparedRoot,
  end: number,
): IAutoMovieResult<undefined, IAutoMovieMotionError, null> {
  let root: IAutoMovieMotionHumanPreparedRoot | undefined;
  const legs: Partial<Record<"leftLeg" | "rightLeg", IAutoMovieMotionHumanPreparedLimb>> = {};
  for (let i: number = base.tracks.length - 1; i >= 0; --i) {
    const track: IAutoMovieMotionHumanPreparedTrack = base.tracks[i]!;
    if (track.start !== offset.start) continue;
    if (track.type === "root") root ??= track;
    else if (track.type === "limb" && (track.limb === "leftLeg" || track.limb === "rightLeg"))
      legs[track.limb] ??= track;
    if (root !== undefined && legs.leftLeg !== undefined && legs.rightLeg !== undefined)
      break;
  }
  if (root === undefined)
    return unsupported(context, "the gait has no native root over the complete link");
  const rootAt = prepareReadPreparedVector(root.position);
  const offsetAt = prepareReadPreparedVector(offset.position);
  const observed: ReturnType<ReturnType<typeof prepareHumanBeneathObservation>> =
    prepareHumanBeneathObservation({ ...context, beneath: [base] }, end)(offset.start);
  if (!observed.success) return observed;
  const opening: typeof observed.value = observed.value;
  const pose = prepareAssembleHumanPosture(context.body)(opening).pose;
  for (const side of SIDES) {
    const limb = `${side}Leg` as const;
    const joint = `${side}UpperLeg` as const;
    const track: IAutoMovieMotionHumanPreparedLimb | undefined = legs[limb];
    const chain = context.body.chains[limb];
    if (track === undefined || chain === undefined || track.pivot !== undefined)
      return withContactWarnings(unsupported(context, `the ${side} leg has no grounded native ankle path`), observed);
    const hip = AutoMovieEngineVector3.subtract(
      preparePoseBones(context.body, [joint])(pose)[AutoMovieEngineBoneIndex[joint]]!.worldPosition,
      opening.root,
    );
    const ankleAt = prepareReadPreparedVector(track.position);
    const reach = AutoMovieEngineVector3.length(chain.lowerOffset) + AutoMovieEngineVector3.length(chain.effectorOffset);
    const admitted = reach + AutoMovieEngineFilmTolerance.SITE;
    const times = [...new Set([offset.start, end, ...root.position.times, ...track.position.times, ...offset.position.times])]
      .filter((t): boolean => t >= offset.start && t <= end).sort((a, b): number => a - b);
    const degree = Math.max(
      root.position.degree,
      offset.position.degree,
      track.position.degree,
    ) as IAutoMovieMotionHumanPreparedCurve["degree"];
    function relative(t: number): IAutoMovieVector3 {
      return AutoMovieEngineVector3.subtract(
        AutoMovieEngineVector3.add(
          AutoMovieEngineVector3.add(rootAt(t), offsetAt(t)),
          hip,
        ),
        ankleAt(t),
      );
    }
    for (let i = 1; i < times.length; ++i) {
      const start: number = times[i - 1]!;
      const until: number = times[i]!;
      // This is one polynomial span for all three curves. In its normalized
      // time, the relative vector lies in the convex hull of its controls.
      const samples: readonly IAutoMovieVector3[] = Array.from(
        { length: degree + 1 },
        (_unused, key): IAutoMovieVector3 =>
          relative(start + (until - start) * key / Math.max(1, degree)),
      );
      const curve: IAutoMovieMotionHumanPreparedCurve = {
        times: [0, 1],
        width: 3,
        degree,
        coefficients: (["x", "y", "z"] as const).flatMap((axis): number[] =>
          polynomialThroughReads(
            samples.map((point): number => point[axis]),
            1,
          ),
        ),
      };
      const controls = [0, 1, 2].map((axis) =>
        prepareBernsteinHumanSegment(curve, 0, axis),
      );
      function bound(from: number, to: number): number {
        const [x, y, z] = controls.map((read) => read(from, to));
        return Math.max(
          ...x!.map((value, key): number => Math.hypot(value, y![key]!, z![key]!)),
        );
      }
      const excursion: number = bound(0, 1);
      if (excursion <= admitted || Math.max(bound(0, 0.5), bound(0.5, 1)) <= admitted)
        continue;
      return withContactWarnings(refuseHumanMotion({
        kind: "reach",
        axis: "restOffset",
        value: excursion,
        feasible: { kind: "range", minimum: 0, maximum: admitted, unit: "m" },
        reason: `the link cannot keep ${context.subject}'s ${side} ankle in reach from ${start} to ${until} action s`,
        fix: "reduce the spring's opening extension or shorten the walk's stride",
      }), observed);
    }
  }
  return { ...observed, value: undefined };
}
