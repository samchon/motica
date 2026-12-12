import { AutoMovieEnginePhysicalShapeRay } from "@automovie/engine";
import type {
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanColliders,
  IAutoMovieResolvedBones,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { IHumanCollidersReadingResult } from "./IHumanCollidersReadingResult";
import { prepareHumanColliderDistanceBody } from "./prepareHumanColliderDistanceBody";

/**
 * Query varying world segments and rays against one unchanged posed body
 * during a synchronous contact operation. Release the reader with that
 * operation; changed bones/profile geometry require a new reading.
 */
export function prepareHumanCollidersReading(
  body: IAutoMovieMotionHumanBody,
): (bones: IAutoMovieResolvedBones) => IHumanCollidersReadingResult {
  const distance: ReturnType<typeof prepareHumanColliderDistanceBody> =
    prepareHumanColliderDistanceBody(body);
  return (bones: IAutoMovieResolvedBones): IHumanCollidersReadingResult => {
    const segment: ReturnType<typeof distance> = distance(bones);
    return {
      segment,
      cast: (
        from: IAutoMovieVector3,
        direction: IAutoMovieVector3,
        reach: number,
      ): IAutoMovieMotionHumanColliders.IHit | undefined => {
        if (segment.empty) return undefined;
        const hit: AutoMovieEnginePhysicalShapeRay.IHit<
          IAutoMovieMotionHumanColliders.IDistance
        > | undefined = AutoMovieEnginePhysicalShapeRay.cast(
          (
            point: IAutoMovieVector3,
          ): IAutoMovieMotionHumanColliders.IDistance => segment(point, point),
          from,
          direction,
          reach,
        );
        return hit === undefined
          ? undefined
          : { point: hit.point, normal: hit.normal, bone: hit.sample.bone };
      },
    };
  };
}
