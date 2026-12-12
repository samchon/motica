import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanHighFive,
  IAutoMovieMotionHumanKiss,
  IAutoMovieMotionHumanTouch,
} from "@automovie/interface";

import { HUMAN_TOUCH_EMBLEM_BLOWN_KISS } from "../internal/hand-object-interaction/touch-presets/HUMAN_TOUCH_EMBLEM_BLOWN_KISS";
import { HUMAN_TOUCH_EMBLEM_BLOWN_KISS_SEND } from "../internal/hand-object-interaction/touch-presets/HUMAN_TOUCH_EMBLEM_BLOWN_KISS_SEND";
import { HUMAN_TOUCH_EMBLEM_HAND_ON_HEART } from "../internal/hand-object-interaction/touch-presets/HUMAN_TOUCH_EMBLEM_HAND_ON_HEART";
import { prepareHumanKiss } from "../internal/kiss/prepareHumanKiss";
import { prepareHumanHighFive } from "../internal/partner-contact/prepareHumanHighFive";
import { prepareHumanTouch } from "../internal/touch-contact/prepareHumanTouch";

/**
 * Touch action templates between partners. Each prepares its motion once as
 * data.
 */
export namespace AutoMovieMotionHumanTouch {
  /**
   * Touch a named region or affordance with one or both hands. The approach,
   * stroke, hold and return follow the declared touch kind and effector.
   * A still fingertip touch to the performer's shoulder keeps the fingers
   * relaxed and brings the elbow forward.
   *
   * @param context The occurrence with its touch parameters.
   * @param repetition The fixed seconds per repetition for a measured touch row.
   * @returns The prepared touch with contact and release events, or findings for its parameters or reach.
   * @mechanics delegated
   */
  export function touch(
    context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanTouch.IParams>,
    repetition?: number,
  ): ReturnType<typeof prepareHumanTouch> {
    return prepareHumanTouch(context, repetition);
  }

  /**
   * Bring the lips to a partner's region, or share a presented-hand kiss.
   * @param context The performer, partner, region, hold and optional role.
   * @returns The prepared approach, contact and parting, or findings for an unreachable region or invalid hand role.
   * @mechanics delegated
   */
  export function kiss(
    context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanKiss.IParams>,
  ): ReturnType<typeof prepareHumanKiss> {
    return prepareHumanKiss(context);
  }

  /**
   * Bring one hand, or the prop it holds, to one contact shared with a partner
   * at one shared second, then part.
   *
   * The contact, its facing, its second and its dwell are the meeting's
   * (`AutoMovieMotionHumanMeeting.share`), so both partners read one record
   * whichever prepares first; the earlier subject initiates. Each hand reaches
   * its contact frame exactly at the meeting's second, stays the dwell, and
   * goes back over its free-space travel time (`AutoMovieMotionHumanReach.arm`).
   * A striking hand's last stretch in and first stretch out run along the
   * contact's normal, half a hand's length each (MoveIt's pre-grasp approach
   * and post-grasp retreat; the length is provisional), so the two hands never
   * pass through each other.
   *
   * Cases, by parameter:
   *
   * - `kind: "high"` (default): a high five at the crowns' band, palms flat.
   * - `kind: "low"`: a low five at the waists'; the initiator holds its palm up
   *   and only the responder strikes.
   * - `kind: "fist"`: a fist bump at the chests', hands closed.
   * - `prop`: a toast, the prop's `point` (a glass's `lip` when absent)
   *   meeting glass to glass at the chests', the grip kept.
   * - `window`: the contact falls at its `from` and parts at its `to`.
   * - `at`: the hand goes to that world point, as pairs meet at one point in a
   *   toast of four, keeping the pair's second and facing.
   *
   * Events: `meet` at the contact, shared by both partners, and `rebound` as
   * the hands part.
   *
   * @param context The occurrence, with the partner, variant, hand, prop,
   *   window and point bound.
   * @returns The prepared meeting or findings for its roles, reach or held prop.
   * @mechanics delegated
   */
  export function highFive(
    context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanHighFive.IParams>,
  ): ReturnType<typeof prepareHumanHighFive> {
    return prepareHumanHighFive(context);
  }

  /**
   * A hand on the heart: the right palm laid and held on the left chest, a
   * row of {@link touch}.
   *
   * @param context The occurrence with the touch's remaining parameters.
   * @returns The prepared reach, hold and return, or the findings from {@link touch}.
   * @mechanics delegated
   */
  export function handOnHeart(
    context: IAutoMovieMotionHumanActionContext<
      Omit<
        IAutoMovieMotionHumanTouch.IParams,
        keyof IAutoMovieMotionHumanTouch.ITouchTargetEffectorKindHandPreset
      >
    >,
  ): ReturnType<typeof prepareHumanTouch> {
    return prepareHumanTouch({
      ...context,
      params: { ...context.params, ...HUMAN_TOUCH_EMBLEM_HAND_ON_HEART },
    });
  }

  /**
   * A blown kiss's first half, a row of {@link touch}: the right index
   * fingertip, laid flat, tapped once on the lips and held 0.2 s, then away.
   * {@link blownKissSend} sweeps the open hand forward after it.
   *
   * @param context The occurrence with the touch's remaining parameters.
   * @returns The prepared reach, tap and return, or the findings from {@link touch}.
   * @mechanics delegated
   */
  export function blownKiss(
    context: IAutoMovieMotionHumanActionContext<
      Omit<
        IAutoMovieMotionHumanTouch.IParams,
        "target" | "effector" | "kind" | "hand" | "count" | "hold" | "tangent"
      >
    >,
  ): ReturnType<typeof prepareHumanTouch> {
    return prepareHumanTouch({
      ...context,
      params: { ...context.params, ...HUMAN_TOUCH_EMBLEM_BLOWN_KISS },
    });
  }

  /**
   * A blown kiss's send, a row of {@link touch} played after
   * {@link blownKiss}: the open hand, palm up, swept forward from the lips and
   * held 0.3 s at the shoulder's height, 0.818 of the stature, the forearm
   * and the hand's length ahead, 0.146 and 0.108 of it (Drillis and Contini's
   * segment proportions, as Winter tabulates them).
   *
   * @param context The occurrence with the touch's remaining parameters.
   * @returns The prepared sweep, hold and return, or the findings from {@link touch}.
   * @mechanics delegated
   */
  export function blownKissSend(
    context: IAutoMovieMotionHumanActionContext<
      Omit<
        IAutoMovieMotionHumanTouch.IParams,
        keyof IAutoMovieMotionHumanTouch.ITouchTargetEffectorKindHoldPreset
      >
    >,
  ): ReturnType<typeof prepareHumanTouch> {
    return prepareHumanTouch({
      ...context,
      params: { ...context.params, ...HUMAN_TOUCH_EMBLEM_BLOWN_KISS_SEND },
    });
  }
}
