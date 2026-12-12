import { AutoMovieEngineQuaternion } from "@automovie/engine";
import type {
  IAutoMovieMotionHumanContactWindow,
  IAutoMovieRigidTransform,
} from "@automovie/interface";

import { worldPoint } from "../../worldPoint";
import type { ContactPoint } from "../ContactPoint";

export function materialPoint(
  material: Pick<IAutoMovieMotionHumanContactWindow.IMaterial, "point" | "normal">,
  frame: IAutoMovieRigidTransform,
): ContactPoint {
  return {
    geometry: {
      type: "normal",
      point: worldPoint(frame, material.point),
      normal: AutoMovieEngineQuaternion.rotateVector(
        frame.rotation,
        material.normal,
      ),
    },
  };
}
