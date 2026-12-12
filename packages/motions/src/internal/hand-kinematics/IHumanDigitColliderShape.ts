import { AutoMovieEnginePhysics } from "@automovie/engine";
import type { IAutoMovieRigidTransform } from "@automovie/interface";

import type { IHumanBall } from "../ball-play/IHumanBall";

interface IDigitShape {
  sphere: (pose: IAutoMovieRigidTransform) => IHumanBall;
  distance: (
    pose: IAutoMovieRigidTransform,
  ) => AutoMovieEnginePhysics.SegmentDistance;
}

export type { IDigitShape as IHumanDigitColliderShape };
