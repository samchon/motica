import { AutoMovieEngineMath } from "@automovie/engine";
import type { IAutoMovieVector3 } from "@automovie/interface";

import type { IHumanColliderPlacementPlaced } from "../collider-placement/IHumanColliderPlacementPlaced";
import type { IHumanColliderDistanceRead } from "./IHumanColliderDistanceRead";
import type { IHumanPlacedColliderReading } from "./IHumanPlacedColliderReading";
import type { IHumanPlacedColliderShape } from "./IHumanPlacedColliderShape";

/**
 * Ordered signed-distance reduction over one actual collider placement. The
 * first strict minimum wins; conservative world spheres screen only shapes
 * unable to improve it. Each placement carries its fixed shape readers.
 */
export function prepareHumanPlacedColliderDistance<Result>(
  placements: readonly IHumanColliderPlacementPlaced<readonly IHumanPlacedColliderShape[]>[],
  result: (distance: number, bone: IHumanPlacedColliderReading["bone"]) => Result,
): IHumanColliderDistanceRead<Result> {
  const readings: readonly IHumanPlacedColliderReading[] = placements.flatMap(
    ({ bone, pose, prepared }): IHumanPlacedColliderReading[] =>
      prepared.map(
        ({ sphere, distance }): IHumanPlacedColliderReading => ({
          bone,
          bound: sphere(pose),
          distance: distance(pose),
        }),
      ),
  );
  return Object.assign(read, { empty: readings.length === 0 });

  function read(
    a: IAutoMovieVector3,
    b: IAutoMovieVector3,
    taper?: readonly [number, number],
    widest: number = taper === undefined ? 0 : Math.max(taper[0], taper[1]),
  ): Result {
    let best: IHumanPlacedColliderReading | undefined;
    let least: number = Infinity;
    for (const reading of readings) {
      const { bound, distance }: IHumanPlacedColliderReading = reading;
      // A containing sphere cannot improve a distance it already lies beyond.
      if (
        best !== undefined &&
        AutoMovieEngineMath.closestPointsBetweenSegments(
          a,
          b,
          bound.centre,
          bound.centre,
        ).distance -
          bound.radius -
          widest >=
          least
      )
        continue;
      const d: number = distance(a, b, taper);
      if (best === undefined || d < least) {
        best = reading;
        least = d;
      }
    }
    if (best === undefined)
      throw new Error("A body without colliders has no distance");
    return result(least, best.bone);
  }
}
