import type {
  IAutoMovieHumanoidSurfaces,
  IAutoMovieMotionHumanHand,
  IAutoMovieVector3,
} from "@automovie/interface";

/**
 * A digit surface's forward in the hand's rest frame, the palm direction that
 * lies across the surface's own normal (`AutoMovieHumanoidSocket` `palm*`). A
 * tip faces along its digit, so the palm's normal crosses it; a pad faces the
 * palm's way, so the palm's forward along the fingers does. The palm's normal
 * as a pad's forward would lie along the pad's normal and leave its turn about
 * that normal unset.
 * Parameter palm: The hand's palm socket.
 * Parameter surface: The digit surface.
 * Returns: The forward, a unit vector in the hand's rest frame.
 */
export function humanDigitForward(
  palm: IAutoMovieHumanoidSurfaces.IFrame,
  surface: IAutoMovieMotionHumanHand.Surface,
): IAutoMovieVector3 {
  return surface.endsWith("Pad") ? palm.forward! : palm.normal;
}
