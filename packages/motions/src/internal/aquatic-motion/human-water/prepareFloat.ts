import { AutoMovieEngineGravity, AutoMovieEngineMath, AutoMovieEngineMotionHydrodynamics } from "@automovie/engine";
import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanWater,
  IAutoMovieResolvedBones,
  IAutoMovieResult,
} from "@automovie/interface";

import { refuseHumanMotion } from "../../human-refusal-diagnostics/refuseHumanMotion";
import { ZERO } from "../../reference-frames/ZERO";
import type { ISegment } from "./ISegment";
import { prepareSegments } from "./prepareSegments";

type IFloatResult = IAutoMovieResult<number, IAutoMovieMotionError, null>;

/** Bind the body and read the highest still placement that supports it. */
export function prepareFloat(
  body: IAutoMovieMotionHumanBody,
  water: IAutoMovieMotionHumanWater,
): (bones: IAutoMovieResolvedBones) => IFloatResult {
  const weight: number = body.profile.mass * AutoMovieEngineGravity.STANDARD;
  const surface: number = water.surface;
  const density: number = water.density ?? AutoMovieEngineMotionHydrodynamics.WATER;
  const segments: readonly ISegment[] = prepareSegments(body, {
    surface: 0,
    density,
  });
  // The side of an equal-volume cube bounds the equivalent sphere's radius.
  // JoltPhysics 7f019b7, SphereShape::GetSubmergedVolume.
  const reaches: readonly number[] = segments.map((segment: ISegment): number =>
    Math.cbrt(segment.volume),
  );
  return (bones: IAutoMovieResolvedBones): IFloatResult => {
    const heights: readonly number[] = segments.map(
      (segment: ISegment): number => segment.centreAt(bones).y - surface,
    );
    let low: number = Infinity;
    let high: number = -Infinity;
    for (const [i, height] of heights.entries()) {
      const reach: number = reaches[i]!;
      low = Math.min(low, -height - reach);
      high = Math.max(high, -height + reach);
    }
    const supportsWeight: (offset: number) => boolean = (
      offset: number,
    ): boolean => {
      let lift: number = 0;
      for (const [i, segment] of segments.entries())
        lift += segment.resolve({
          centre: { x: 0, y: heights[i]! + offset, z: 0 },
          velocity: ZERO,
        }).buoyancy.y;
      return lift >= weight;
    };
    if (!supportsWeight(low))
      return refuseHumanMotion({
        kind: "base",
        axis: "water.density",
        value: density,
        reason: `the fully submerged profile cannot displace its ${body.profile.mass} kg at this density`,
        fix: "use a buoyant profile or a medium that can support it",
      });
    const value: number = AutoMovieEngineMath.bracketedBisection(
      supportsWeight,
      low,
      high,
      1e-6,
      "lower",
    );
    return { success: true, value };
  };
}
