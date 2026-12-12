import {
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieQuaternion,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { ZERO } from "../../reference-frames/ZERO";
import type { IOverheadSweep } from "./IOverheadSweep";
import { clearsOverheadSweep } from "./clearsOverheadSweep";

/** Certify the origin and short rotation arc used by two custody stop keys. */
export function clearsOverheadOriginSpan(
  from: IAutoMovieRigidTransform,
  to: IAutoMovieRigidTransform,
  sweep: IOverheadSweep,
  minimum: number,
  onRefusal?: (ratio: number, measured: number) => void,
): boolean {
  const position: (u: number) => IAutoMovieVector3 =
    AutoMovieEngineVector3.prepareLerp(from.position, to.position);
  const rotation: (u: number) => IAutoMovieQuaternion =
    AutoMovieEngineQuaternion.prepareSlerp(from.rotation, to.rotation);
  const travel: number = AutoMovieEngineVector3.distance(from.position, to.position) +
    sweep.radius(ZERO) * AutoMovieEngineQuaternion.angle(from.rotation, to.rotation);
  return clearsOverheadSweep(
    (u: number): number =>
      sweep.gap({ position: position(u), rotation: rotation(u) }),
    travel,
    minimum,
    onRefusal,
  );
}
