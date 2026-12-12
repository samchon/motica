import {
  AutoMovieEngineFilmTolerance,
  AutoMovieEngineMotionSampling,
  AutoMovieEnginePhysicalRotationVector,
  AutoMovieEngineQuaternion,
} from "@automovie/engine";
import type { IAutoMovieQuaternion } from "@automovie/interface";

import { prepareRelateHumanRotation } from "../../action-preparation/prepareRelateHumanRotation";
import { HUMAN_ARM_TRAJECTORY_STEP } from "../../arm-trajectory/HUMAN_ARM_TRAJECTORY_STEP";
import { prepareHumanAdaptiveKnots } from "../../posture-curves/prepareHumanAdaptiveKnots";
import { polynomialThroughReads } from "../../prepared-tracks/polynomialThroughReads";
import { type IWalkFootEnd } from "../../walk-foot-contacts/IWalkFootEnd";
import type { IHumanWalkFootTracks } from "../IHumanWalkFootTracks";
import type { IWalkFootRate } from "./IWalkFootRate";
import type { IWalkFootSpan } from "./IWalkFootSpan";
import { ZERO_TAIL } from "./ZERO_TAIL";
import { quaternion } from "./quaternion";

/**
 * Fit the shared ankle, attitude and toe path at preparation only, using the
 * existing AutoKnots trajectory (Vitenti et al. 2024). A flat hold is one
 * constant piece. Scaling radians to metres gives all lanes the same error
 * budget at the sole. Playback still reads native polynomial tracks.
 */
export function bake(
  spans: readonly IWalkFootSpan[],
  start: number,
  lever: number,
): Pick<IHumanWalkFootTracks, "position" | "rotation" | "angles"> {
  const toeLever: number = (lever * Math.PI) / 180;
  const times: number[] = [start];
  const position: number[] = [];
  const rotation: number[] = [];
  const angles: number[] = [];
  const origins: number[] = [];
  for (const span of spans) {
    const first: IWalkFootEnd = span.hold ?? span.read!(0);
    const origin: IAutoMovieQuaternion = first.rotation;
    const relative: ReturnType<typeof prepareRelateHumanRotation> =
      prepareRelateHumanRotation(quaternion(origin));
    const duration: number = span.end - span.start;
    const bias: ((u: number) => readonly number[]) | undefined =
      prepareRateBias(span, duration, toeLever);
    const knots: ReturnType<typeof prepareHumanAdaptiveKnots> | undefined =
      span.read === undefined ? undefined : prepareHumanAdaptiveKnots({
        start: 0,
        end: 1,
        finest: Math.min(0.2, HUMAN_ARM_TRAJECTORY_STEP / duration),
        tolerance: { kind: "absolute", absolute: AutoMovieEngineFilmTolerance.REFINEMENT },
        evaluate: (u: number): readonly number[] => {
          const { ankle, rotation, toes }: IWalkFootEnd =
            u === 0 ? first : span.read!(u);
          const v: readonly number[] = relative(quaternion(rotation));
          const value: number[] = [
            ankle.x, ankle.y, ankle.z,
            v[0]! * lever, v[1]! * lever, v[2]! * lever, toes * toeLever,
          ];
          const carried: readonly number[] | undefined = bias?.(u);
          return carried === undefined
            ? value
            : value.map((lane, index) => lane - carried[index]!);
        },
      });
    const breaks: readonly number[] = knots?.times ?? [0, 1];
    for (let i: number = 1; i < breaks.length; ++i) {
      const a: number = breaks[i - 1]!;
      const b: number = breaks[i]!;
      const end: number = start + (b === 1 ? span.end : span.start + b * duration);
      const length: number = end - times.at(-1)!;
      times.push(end);
      if (knots === undefined) {
        origins.push(...quaternion(origin));
        position.push(
          first.ankle.x,
          ...ZERO_TAIL,
          first.ankle.y,
          ...ZERO_TAIL,
          first.ankle.z,
          ...ZERO_TAIL,
        );
        rotation.push(0, ...ZERO_TAIL, 0, ...ZERO_TAIL, 0, ...ZERO_TAIL);
        angles.push(first.toes, ...ZERO_TAIL, 0, ...ZERO_TAIL, 0, ...ZERO_TAIL);
        continue;
      }
      const reads: readonly (readonly number[])[] = Array.from(
        { length: 6 },
        (_: unknown, j: number): readonly number[] => {
          const u: number = j === 5 ? b : a + ((b - a) * j) / 5;
          const value: readonly number[] = j === 0
            ? knots.values[i - 1]!
            : j === 5
              ? knots.values[i]!
              : knots.trajectory.position(u);
          const carried: readonly number[] | undefined = bias?.(u);
          return carried === undefined
            ? value
            : value.map((lane, index) => lane + carried[index]!);
        },
      );
      function at(value: readonly number[]): readonly number[] {
        return quaternion(
          AutoMovieEngineQuaternion.multiply(
            origin,
            AutoMovieEnginePhysicalRotationVector.exp({
              x: value[3]! / lever,
              y: value[4]! / lever,
              z: value[5]! / lever,
            }),
          ),
        );
      }
      const rotated: (value: readonly number[]) => readonly number[] =
        prepareRelateHumanRotation(at(reads[0]!));
      origins.push(...at(reads[0]!));
      const vectors: readonly (readonly number[])[] = reads.map(
        (read: readonly number[]): readonly number[] => rotated(at(read)),
      );
      for (const axis of [0, 1, 2])
        position.push(...polynomialThroughReads(reads.map((r) => r[axis]!), length));
      const firstRate: IWalkFootRate | undefined = i === 1 ? span.firstRate : undefined;
      const lastRate: IWalkFootRate | undefined = b === 1 ? span.lastRate : undefined;
      const endpoint: IWalkFootRate | undefined = firstRate ?? lastRate;
      const carry: ((time: number) => number) | undefined =
        endpoint === undefined ? undefined : AutoMovieEngineMotionSampling.prepareCarriedRate(length);
      // Converting the whole span's rotation vector to this cell's own
      // origin is nonlinear when the foot turns as it swings. Put back the
      // exact local pitch rate at toe-off after that conversion.
      const tangent: number[] | undefined = carry === undefined
        ? undefined
        : polynomialThroughReads(Array.from({ length: 6 }, (_, j) =>
            firstRate !== undefined ? carry((j / 5) * length) : -carry(((5 - j) / 5) * length),
          ), length);
      for (const axis of [0, 1, 2]) {
        const coefficients: number[] = polynomialThroughReads(vectors.map((r) => r[axis]!), length);
        if (endpoint !== undefined && tangent !== undefined) {
          const rate: number = axis === 0 ? endpoint.plantarflexion * Math.PI / 180 : 0;
          let actual: number = coefficients[1]!;
          if (firstRate === undefined)
            actual = coefficients.reduce(
              (sum, coefficient, power) =>
                power === 0 ? sum : sum + power * coefficient * length ** (power - 1),
              0,
            );
          for (let power: number = 1; power < coefficients.length; ++power)
            coefficients[power]! += (rate - actual) * tangent[power]!;
        }
        rotation.push(...coefficients);
      }
      angles.push(
        ...polynomialThroughReads(reads.map((r) => r[6]! / toeLever), length),
        0,
        ...ZERO_TAIL,
        0,
        ...ZERO_TAIL,
      );
    }
  }
  return {
    position: { times, width: 3, degree: 5, coefficients: position },
    rotation: { times, width: 4, degree: 5, coefficients: rotation, origins },
    angles: { times, width: 3, degree: 5, coefficients: angles },
  };
}

/**
 * Fit the residual after removing the known endpoint slopes. Adding back the
 * same quintic keeps the adaptive fit's tolerances and the physical rates.
 */
function prepareRateBias(
  { firstRate, lastRate }: IWalkFootSpan,
  duration: number,
  toeLever: number,
): ((u: number) => readonly number[]) | undefined {
  const rate: IWalkFootRate | undefined = firstRate ?? lastRate;
  if (rate === undefined) return undefined;
  const carry: (t: number) => number = AutoMovieEngineMotionSampling.prepareCarriedRate(duration);
  // Only one endpoint of a rocker or swing has a carried rate.
  const { ankle, plantarflexion }: IWalkFootRate = rate;
  const rotation: number = plantarflexion * toeLever;
  return (u: number): readonly number[] => {
    const share: number = firstRate === undefined
      ? -carry((1 - u) * duration)
      : carry(u * duration);
    return [ankle.x * share, ankle.y * share, ankle.z * share,
      rotation * share, 0, 0, rotation * share];
  };
}
