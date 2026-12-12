import type {
  AutoMovieHumanSide,
  IAutoMovieMotionHumanEffectorGoal,
} from "@automovie/interface";

/**
 * The hand's pass beside its own thigh on the way behind the back: the grip
 * socket of the arm hanging straight from its shoulder, clear of the thigh
 * (the `hang` place). A hand bound for the lower back turns too far to keep
 * the elbow path it starts on; straight and hanging, the arm has no elbow
 * path to keep, so it takes the one behind the body from there, as a hand let
 * fall to the side and then taken back does.
 *
 * @param side The hand.
 * @returns The goal of the hand's pass.
 */
export function hangingPort(
  side: AutoMovieHumanSide,
): IAutoMovieMotionHumanEffectorGoal {
  return {
    effector: { type: "hand", side, surface: "grip" },
    target: { type: "place", name: "hang", side },
  };
}
