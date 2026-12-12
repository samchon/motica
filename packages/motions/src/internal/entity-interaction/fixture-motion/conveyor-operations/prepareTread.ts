import { AutoMovieEngineRigidTransform } from "@automovie/engine";
import type {
  IAutoMovieMotionConveyor,
  IAutoMovieMotionFixture,
  IAutoMovieRigidTransform,
} from "@automovie/interface";

/**
 * Prepare the tread at a station of the band.
 * Parameter placement: The fixture's placement.
 * Parameter prepared: The band's prepared frames.
 * Returns: The reader of the tread's place by a station and a second.
 */
export function prepareTread(
  placement: IAutoMovieRigidTransform,
  prepared: IAutoMovieMotionConveyor.IPrepared,
): IAutoMovieMotionFixture.IConveyorBand["tread"] {
  const point: ReturnType<typeof AutoMovieEngineRigidTransform.preparePoint> =
    AutoMovieEngineRigidTransform.preparePoint(placement);
  return (station: number) => {
    const frame = prepared.frame(station);
    return (t: number): IAutoMovieRigidTransform => ({
      position: point(frame(t).translation),
      rotation: placement.rotation,
    });
  };
}
