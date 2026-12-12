import { AutoMovieEnginePhysics } from "@automovie/engine";
import type {
  IAutoMovieMotionHumanArmGeometry,
  IAutoMoviePhysicalShape,
} from "@automovie/interface";

const SEGMENT_DISTANCE_BY_SHAPE: WeakMap<
  IAutoMoviePhysicalShape,
  ReturnType<typeof AutoMovieEnginePhysics.preparePhysicalShapeSegmentDistance>
> = new WeakMap();

/**
 * A segment's signed distance to one shape of a frame, metres, negative
 * inside; a point is a segment of one end twice.
 * Parameter at: The frame.
 * Parameter shape: The shape's index, with unchanged pose and shape geometry.
 * Returns: The reader of the distance at the segment's ends, world metres.
 */
export function prepareHumanArmShapeGap(
  at: IAutoMovieMotionHumanArmGeometry.IFrame,
  shape: number,
): AutoMovieEnginePhysics.SegmentDistance {
  const s: IAutoMovieMotionHumanArmGeometry.IShape = at.shapes[shape]!;
  try {
    let reader:
      | ReturnType<
          typeof AutoMovieEnginePhysics.preparePhysicalShapeSegmentDistance
        >
      | undefined = SEGMENT_DISTANCE_BY_SHAPE.get(s.shape);
    if (reader === undefined) {
      reader = AutoMovieEnginePhysics.preparePhysicalShapeSegmentDistance(
        s.shape,
      );
      SEGMENT_DISTANCE_BY_SHAPE.set(s.shape, reader);
    }
    return reader(s.pose);
  } catch (error) {
    return (): never => {
      throw error;
    };
  }
}
