import {
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieMotionProp,
  IAutoMovieResult,
  IAutoMovieTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { ISelectedHinge } from "./ISelectedHinge";
import type { IWorldHinge } from "./IWorldHinge";
import { refusePropMotion } from "../prop-motion/refusePropMotion";

/**
 * Bind a world-space beam and its hinge's transverse bend response.
 *
 * The branch runs along the link's `+X`, as an archetype's hinge frame lays
 * its moving part (`along`), and `AutoMovieEngineEntity.fromModel` turns a
 * lowered hinge about the link's `+Y`, square to it.
 */
export function prepareWorldHinge<Link extends string>(
  hinge: ISelectedHinge<Link>,
  rest: IAutoMovieTransform,
  wind: IAutoMovieVector3,
):
  | IAutoMovieResult.ISuccess<IWorldHinge<Link>, IAutoMovieMotionProp.IError<"hinge">>
  | IAutoMovieResult.IFailure<null, IAutoMovieMotionProp.IError<"hinge">> {
  const direction: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
    rest.rotation,
    { x: 1, y: 0, z: 0 },
  );
  const jointAxis: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
    rest.rotation,
    AutoMovieEngineVector3.normalize(hinge.axis),
  );
  const bendAxis: IAutoMovieVector3 = AutoMovieEngineVector3.cross(
    direction,
    wind,
  );
  const magnitude: number = AutoMovieEngineVector3.length(bendAxis);
  const projection: number = magnitude === 0
    ? 0
    : AutoMovieEngineVector3.dot(jointAxis, bendAxis) / magnitude;
  // A roundoff-sized component carries no mean bending moment through the hinge.
  if (magnitude !== 0 && Math.abs(projection) <= 32 * Number.EPSILON)
    return refusePropMotion("", "worldHinge", null, "hinge", {
      axis: `${hinge.path}link.axis`,
      value: projection,
      feasible: null,
      fix: "Give the hinge an axis that can bend the branch with the mean wind.",
    }, { point: rest.translation });
  return {
    success: true,
    value: {
      link: hinge.link,
      branch: { ...hinge.branch, base: rest.translation, direction },
      projection,
      path: hinge.path,
    },
  };
}
