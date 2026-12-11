import type {
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieMotionHumanObstacle,
  IAutoMovieMotionHumanTravelDoor,
  IAutoMovieMotionObstacleAperture,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { IHumanTravelDoorWayWay } from "./IHumanTravelDoorWayWay";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/**
 * The way through a door: the named obstacle's named opening (its only one when
 * none is named), and the level direction through it at right angles to its
 * width, away from where the walker stands.
 * @param obstacles The performance's obstacles.
 * @param params The obstacle and opening to pass through.
 * @param offset Film second at which the walker enters.
 * @returns The crossing reader or the available obstacle or aperture names
 *   if the requested opening cannot be selected.
 */
export function prepareHumanTravelDoorWay(
  obstacles: readonly IAutoMovieMotionHumanObstacle[],
  params: Pick<IAutoMovieMotionHumanTravelDoor.IParams, "through" | "aperture">,
  offset: number,
): IAutoMovieResult<(here: IAutoMovieVector3) => IHumanTravelDoorWayWay, IAutoMovieMotionError, null> {
  const obstacle: IAutoMovieMotionHumanObstacle | undefined = obstacles.find(
    (o: IAutoMovieMotionHumanObstacle): boolean => o.subject === params.through,
  );
  const openings: readonly IAutoMovieMotionObstacleAperture[] =
    obstacle?.apertures ?? [];
  const opening: IAutoMovieMotionObstacleAperture | undefined =
    params.aperture === undefined
      ? openings.length === 1
        ? openings[0]
        : undefined
      : openings.find(
          (a: IAutoMovieMotionObstacleAperture): boolean =>
            a.id === params.aperture,
        );
  if (obstacle === undefined || opening === undefined)
    return refuseHumanMotion({
      kind: obstacle === undefined ? "participant" : "affordance",
      axis: obstacle === undefined ? "obstacle" : "aperture",
      value:
        obstacle === undefined ? params.through : (params.aperture ?? null),
      feasible: {
        kind: "alternatives",
        values:
          obstacle === undefined
            ? obstacles.map(
                (o: IAutoMovieMotionHumanObstacle): string => o.subject,
              )
            : openings.map(
                (a: IAutoMovieMotionObstacleAperture): string => a.id,
              ),
      },
      reason:
        obstacle === undefined
          ? `the performance has no obstacle ${params.through}`
          : params.aperture === undefined
            ? `${params.through} has ${openings.length} openings, and none was named`
            : `${params.through} has no opening ${params.aperture}`,
      fix: "name an obstacle of the performance and one of its openings",
    }, offset);
  const { at, across }: IAutoMovieMotionObstacleAperture = opening;
  return { success: true, value: (here: IAutoMovieVector3): IHumanTravelDoorWayWay => {
    const side: number =
      (at.x - here.x) * -across.z + (at.z - here.z) * across.x >= 0 ? 1 : -1;
    const out: IAutoMovieVector3 = {
      x: -across.z * side,
      y: 0,
      z: across.x * side,
    };
    return {
      obstacle,
      opening,
      out,
      along: (metres: number): IAutoMovieVector3 => ({
        x: at.x + out.x * metres,
        y: 0,
        z: at.z + out.z * metres,
      }),
    };
  } };
}
