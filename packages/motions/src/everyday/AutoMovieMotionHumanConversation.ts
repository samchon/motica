import type {
  IAutoMovieMotionHumanConversation,
  IAutoMovieMotionHumanLook,
} from "@automovie/interface";

import { planGroupGlances } from "../internal/gaze/planGroupGlances";
import { readHumanGazeShare } from "../internal/gaze/readHumanGazeShare";
import { planConversationGaze } from "../internal/human-gesture/planConversationGaze";

/** Plans and measures a participant's attention during conversation. */
export namespace AutoMovieMotionHumanConversation {
  /**
   * Plans one participant's glances toward a fixed conversation partner.
   *
   * Each speaking or listening turn opens on the partner's face. The seeded
   * looks then alternate between the face and points in the performer's frame.
   * Listening dwells on the face longer, following Acarturk et al. (2021,
   * Tables 3 and 5) through {@link AutoMovieMotionHumanLook.glances}.
   * A turn anchor gives its durations and aversions a replayable stream.
   * The final glance of each turn holds until another gaze cue supersedes it.
   *
   * @param props The participant, their partner's subject id, the turns in
   *   film-second order, the random stream and eye height in metres.
   * @returns Ordered gaze layer requests, or a `parameter` finding on `turns.start` below
   *   zero, `turns.end` outside the finite seconds after the turn's start, or
   *   `turns.anchor` for an empty or repeated anchor. Give each turn a positive
   *   span on the film clock and each anchored turn a distinct id.
   * @see https://doi.org/10.16910/jemr.14.1.1
   */
  export function gaze(
    props: Omit<IAutoMovieMotionHumanLook.IGlances, "partner" | "release"> & {
      partner: string;
    },
  ): ReturnType<typeof planConversationGaze> {
    return planConversationGaze(props);
  }

  /**
   * Directs a participant's gaze across a group conversation.
   *
   * Split a continuous utterance into turns when the speaker changes
   * addressee. Each turn's last gaze releases at its authored end.
   *
   * @param props The group and the speaking spans that direct the gaze.
   * @returns Glance requests or findings as in {@link AutoMovieMotionHumanLook.groupGlances}.
   */
  export function groupGaze(
    props: IAutoMovieMotionHumanConversation.IGroupGaze,
  ): ReturnType<typeof planGroupGlances> {
    return planGroupGlances(props);
  }

  /**
   * Measures the fraction of a film window spent looking at people.
   *
   * Give the gaze layers in time order and a finite window. Each layer holds
   * until its release or the next layer's start, whichever comes first. At a
   * shared start the last layer takes effect. Time spent looking away or
   * without an active layer counts toward the window's length.
   *
   * @param props The gaze layers and the window in film seconds.
   * @returns The authored person-target time divided by the window's length,
   *   in [0, 1], or a `parameter` finding on a nonfinite `start`,
   *   or an `end` outside the finite seconds after `start`.
   */
  export function share(
    props: IAutoMovieMotionHumanLook.IShare,
  ): ReturnType<typeof readHumanGazeShare> {
    return readHumanGazeShare(props);
  }
}
