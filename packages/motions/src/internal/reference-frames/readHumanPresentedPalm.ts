import { AutoMovieEngineBoneIndex } from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieVector3,
} from "@automovie/interface";

/**
 * The palm point that presents one's own forearm to the other hand, in the
 * performer's frame: on the body's midline, halfway from the hips to the
 * shoulders and a forearm's length ahead of the hips. The forearm held there
 * lies across the front of the waist, palm down and its back up, within reach
 * of the other hand; a hanging forearm faces the thigh, out of that reach.
 * Parameter body: The performer's body.
 * Parameter side: The presented arm.
 * Returns: The palm point, relative to the performer's root and heading.
 */
export function readHumanPresentedPalm(
  body: IAutoMovieMotionHumanActionContext["body"],
  side: AutoMovieHumanSide,
): IAutoMovieVector3 {
  const hips: IAutoMovieVector3 = body.rest[AutoMovieEngineBoneIndex.hips]!;
  const shoulder: IAutoMovieVector3 =
    body.rest[AutoMovieEngineBoneIndex[`${side}UpperArm`]]!;
  return {
    x: 0,
    y: (hips.y + shoulder.y) / 2,
    z: hips.z + body.measure.forearm,
  };
}
