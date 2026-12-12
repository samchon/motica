import {
  AutoMovieEngineQuaternion,
  AutoMovieEngineTransform,
} from "@automovie/engine";
import type {
  IAutoMovieMotionHumanProp,
  IAutoMoviePhysicalShapeCapsule,
  IAutoMovieVector3,
} from "@automovie/interface";

/** The glass bottle fixture and its single power-grip site. */
export function handlingGraspBottle(at: IAutoMovieVector3): handlingGraspBottle.IProp {
  return {
    subject: "bottle",
    frame: {
      position: at,
      rotation: AutoMovieEngineQuaternion.identity(),
    },
    points: {},
    shapes: [handlingGraspBottle.SHAPE],
    affordances: [
      {
        id: "handle",
        kind: "handle",
        frame: AutoMovieEngineTransform.of(
          handlingGraspBottle.SHAPE.transform.position,
          GRIP_FRAME,
        ),
        extent: null,
        grip: "power",
        aperture: 2 * handlingGraspBottle.SHAPE.radius,
      },
    ],
  };
}

export namespace handlingGraspBottle {
  /** The glass profile shared by the grasp fixture and its contact checks. */
  export const SHAPE: IAutoMoviePhysicalShapeCapsule = {
    id: "glass",
    material: "glass",
    transform: {
      position: { x: 0, y: 0.095, z: 0 },
      rotation: AutoMovieEngineQuaternion.identity(),
    },
    kind: "capsule",
    radius: 0.035,
    halfLength: 0.06,
  };

  export interface IProp extends IAutoMovieMotionHumanProp {
    shapes: readonly IAutoMoviePhysicalShapeCapsule[];
  }

  /** The entry mark puts the bottle's near wall at 85 % of the arm's reach. */
  export function position(
    shoulder: IAutoMovieVector3,
    armLength: number,
    surface: number,
  ): IAutoMovieVector3 {
    const reach: number = armLength * 0.85;
    const drop: number = shoulder.y - surface - SHAPE.transform.position.y;
    if (Math.abs(drop) >= reach)
      throw new Error(
        `the bottle on a surface at ${surface.toFixed(3)} m lies beyond the standing reach`,
      );
    return {
      x: shoulder.x,
      y: surface,
      z: shoulder.z + Math.sqrt(reach * reach - drop * drop) + SHAPE.radius,
    };
  }
}

// +X along the bottle's axis, and +Y toward the performer.
const GRIP_FRAME = AutoMovieEngineQuaternion.normalize(
  AutoMovieEngineQuaternion.multiply(
    AutoMovieEngineQuaternion.prepareAxisAngle({ x: 0, y: 0, z: 1 })(90),
    AutoMovieEngineQuaternion.prepareAxisAngle({ x: 1, y: 0, z: 0 })(-90),
  ),
);
