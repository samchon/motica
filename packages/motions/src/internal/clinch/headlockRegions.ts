import type {
  AutoMovieHumanSide,
  IAutoMovieMotionHumanClinch,
} from "@automovie/interface";

/**
 * The headlock's partner region by hand, from behind the partner: the collar
 * arm reaches over the partner's shoulder on its own side, its forearm across
 * the throat, and its palm closes on the far side of the neck; the other palm
 * cups the back of the head, the rear naked choke's arms. Neither moves
 * across its region.
 * Parameter collar: The arm around the neck.
 * Returns: The region and offset by hand.
 */
export function headlockRegions(
  collar: AutoMovieHumanSide,
): IAutoMovieMotionHumanClinch.IRegionsResult {
  const neck: IAutoMovieMotionHumanClinch.IRegionsResultEntry = {
    region: collar === "right" ? "neckLeft" : "neckRight",
    across: 0,
  };
  const head: IAutoMovieMotionHumanClinch.IRegionsResultEntry = {
    region: "headBack",
    across: 0,
  };
  return collar === "right"
    ? { right: neck, left: head }
    : { left: neck, right: head };
}
