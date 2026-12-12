import {
  AutoMovieEnginePhysics,
  type AutoMovieEnginePhysicsGjkTypes,
} from "@automovie/engine";
import type {
  IAutoMovieMotionHumanArmGeometry,
  IAutoMoviePhysicalShape,
} from "@automovie/interface";

/**
 * Bind the fixed solids used by one arm trajectory and its windows.
 *
 * Pair, overlap and sweep certificates share the same waypoint placement.
 * A new placement of the same physical shape reuses only its local geometry.
 */
export function prepareFixedArmCollisionSolid(): (
  placement: IAutoMovieMotionHumanArmGeometry.IShape,
) => () => AutoMovieEnginePhysicsGjkTypes.ISolid {
  type Place = ReturnType<typeof AutoMovieEnginePhysics.preparePhysicalShapeGjkSolid>;
  type Read = () => AutoMovieEnginePhysicsGjkTypes.ISolid;
  const geometry: WeakMap<IAutoMoviePhysicalShape, Place> = new WeakMap();
  const readers: WeakMap<IAutoMovieMotionHumanArmGeometry.IShape, Read> = new WeakMap();
  return (placement: IAutoMovieMotionHumanArmGeometry.IShape): Read => {
    const bound: Read | undefined = readers.get(placement);
    if (bound !== undefined) return bound;
    let read: Read | undefined;
    function solid(): AutoMovieEnginePhysicsGjkTypes.ISolid {
      if (read !== undefined) return read();
      try {
        const shape: IAutoMoviePhysicalShape = placement.shape;
        let place: Place | undefined = geometry.get(shape);
        if (place === undefined) {
          place = AutoMovieEnginePhysics.preparePhysicalShapeGjkSolid(shape);
          geometry.set(shape, place);
        }
        const placed: AutoMovieEnginePhysicsGjkTypes.ISolid = place(placement.pose);
        read = (): AutoMovieEnginePhysicsGjkTypes.ISolid => placed;
      } catch (error: unknown) {
        read = (): never => {
          throw error;
        };
      }
      return read();
    }
    readers.set(placement, solid);
    return solid;
  };
}
