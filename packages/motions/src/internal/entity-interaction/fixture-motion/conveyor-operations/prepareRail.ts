import { AutoMovieEngineRigidTransform } from "@automovie/engine";
import type {
  IAutoMovieMotionConveyor,
  IAutoMovieMotionFixture,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

/**
 * Prepare the handrail point over the tread at a station.
 * Parameter placement: The fixture's placement.
 * Parameter prepared: The band's prepared frames.
 * Parameter rail: The rail's offset across and height above the tread.
 * Returns: The reader of the rail's place by a station and a second.
 */
export function prepareRail(
  placement: IAutoMovieRigidTransform,
  prepared: IAutoMovieMotionConveyor.IPrepared,
  rail: IAutoMovieMotionFixture.IRail,
): IAutoMovieMotionFixture.IConveyorBand["tread"] {
  const point: ReturnType<typeof AutoMovieEngineRigidTransform.preparePoint> =
    AutoMovieEngineRigidTransform.preparePoint(placement);
  const { offset, height }: IAutoMovieMotionFixture.IRail = rail;
  return (station: number) => {
    const frame = prepared.frame(station);
    return (t: number): IAutoMovieRigidTransform => {
      const under: IAutoMovieVector3 = frame(t).translation;
      return {
        position: point({
          x: under.x + offset,
          y: under.y + height,
          z: under.z,
        }),
        rotation: placement.rotation,
      };
    };
  };
}
