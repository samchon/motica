import { prepareHumanGlances } from "../gaze/prepareHumanGlances";
import type { IConversationGazeProps } from "./IConversationGazeProps";

/**
 * Plan one participant's glances toward a fixed partner.
 *
 * Longer face dwell while listening follows Acarturk et al. (2021),
 * Tables 3 and 5, through {@link AutoMovieMotionHumanLook.glances}.
 *
 * @returns Gaze layers or a `parameter` finding on `turns.start` below
 *   zero, `turns.end` outside the finite seconds after the turn's start, or
 *   `turns.anchor` for an empty or repeated anchor. Give each turn a positive
 *   span on the film clock and each anchored turn a distinct id.
 * @see https://doi.org/10.16910/jemr.14.1.1
 */
export function planConversationGaze(
  props: IConversationGazeProps,
): ReturnType<typeof prepareHumanGlances> {
  const { partner, ...plan } = props;
  return prepareHumanGlances({
    ...plan,
    partner: (): string => partner,
  });
}
