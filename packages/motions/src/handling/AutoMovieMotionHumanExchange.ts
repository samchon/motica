import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanHandover,
  IAutoMovieMotionHumanHandoverAction,
  IAutoMovieMotionHumanHandshake,
  IAutoMovieMotionHumanReceive,
} from "@automovie/interface";

import { prepareDeclinedHandshake } from "../internal/partner-exchange/prepareDeclinedHandshake";
import { prepareHandover } from "../internal/partner-exchange/prepareHandover";
import { prepareReceive } from "../internal/partner-exchange/prepareReceive";
import { prepareShakenHandshake } from "../internal/partner-exchange/prepareShakenHandshake";

/** Action templates for props handed over and hands offered between partners. */
export namespace AutoMovieMotionHumanExchange {
  /** Withdraw the offer on arrival or keep it out while the partner declines. */
  export type RetainedOutcome = Exclude<
    IAutoMovieMotionHumanHandover.Outcome,
    "transfer"
  >;

  /**
   * The giver's prop, receiving grip, partner and outcome, `transfer` when
   * absent.
   */
  export type IHandOverParams = Omit<
    IAutoMovieMotionHumanHandoverAction.IParams,
    "mass"
  >;

  /** The offered prop, grip, giver and the same outcome as the giver's. */
  export type IReceiveParams = Omit<IAutoMovieMotionHumanReceive.IParams, "mass">;

  /**
   * One partner's part of a handshake: the partner, the hand, the pump count
   * and the outcome, `shake` when absent.
   */
  export type IHandshakeParams = IAutoMovieMotionHumanHandshake.IParams;

  /**
   * Offer a prop already held in one hand to a partner.
   *
   * Play with `receive` at the same start, naming the same prop, grip, hands
   * and outcome. The waist-height meeting fixes `offered`. In a transfer, the
   * hand holds there through the meeting's dwell while the receiver's grip
   * closes, opens at `release` (also `offerEnd`) once `handover.overlap` has
   * passed, and returns empty. In a withdrawal, `offerEnd` coincides with
   * `offered`; in a decline, the meeting's dwell separates them; both bring
   * the prop back in its grip and keep it through a cut to stand or walk
   * after `offerEnd`. The return takes the approach's time. The prop turns
   * with the hand. The body keeps its entry support. The giving hand is the
   * performer's dominant hand when `hand` is absent, and the receiving hand
   * the receiver's when `receiverHand` is absent.
   *
   * @param context The occurrence and the prop already in the giving hand.
   * @returns The prepared offer or findings for the grip, held prop,
   *   partner or reachable meeting.
   * @mechanics delegated
   */
  export function handOver(
    context: IAutoMovieMotionHumanActionContext<IHandOverParams>,
  ): ReturnType<typeof prepareHandover> {
    return prepareHandover(context);
  }

  /**
   * Take a prop a partner offers, or answer an offer that is kept.
   *
   * Play with `handOver` at the same start, naming its prop, free grip and
   * outcome, and place this part before the giver's (first in
   * `AutoMovieMotionHumanChain.together`): its meeting then places the giver
   * whole, so the grip closes on the offered prop where it is shown. In a
   * transfer, the hand reaches the offered grip, closes on it at
   * `gripClosed` on the shared contact, holds still through the meeting's
   * dwell while the giver lets go, and brings the prop to the carrying place
   * by `taken`, keeping it through a cut to stand or walk. In a withdrawal,
   * `stopped` is the shared offer second; the hand stops short by the custody
   * command's `place.setback` and returns empty. A decline stays on the entry
   * pose through the shared clock. Every outcome preserves the entry
   * supports. The receiving hand is the performer's dominant hand when `hand`
   * is absent, and the giving hand the giver's when `giverHand` is absent.
   *
   * @param context The occurrence and the giver's corresponding offer.
   * @returns The prepared receiving role or findings for a missing grip or
   *   partner, or a meeting or withdrawn reach beyond reach.
   * @mechanics delegated
   */
  export function receive(
    context: IAutoMovieMotionHumanActionContext<IReceiveParams>,
  ): ReturnType<typeof prepareReceive> {
    return prepareReceive(context);
  }

  /**
   * Shake a partner's hand, or offer a hand the partner declines.
   *
   * Give both performers the same start, hand and pump count, and matching
   * outcomes: `shake` with `shake`, `offer` with `refuse`. Both read one
   * waist-height meeting, whose approach fixes `ready`.
   *
   * In a shake, each palm reaches the fitted clasp with the digits opening at
   * the defaults key `grip.preshapePeak`'s share of the approach (Jeannerod
   * 1984). They are closed around the partner's hand at `ready`, also
   * `clasp` and `gripClosed`, as `AutoMovieMotionHumanMeeting.clasp` fits
   * them on both entry postures. The joined hands pump `count` cycles (2
   * when absent) at 2.43 Hz (Tagne et al. 2016) about the clasp with the
   * meeting's shared amplitude, with no performer's scatter, ending at
   * `shakeEnd`. They hold still for the rest of the meeting's dwell, read at
   * the partners' skills (1.5 to 2.5 s) and lengthened to the pumps when
   * shorter, and part at `relax`, also `release`. The arm and digits return
   * to their entry over the approach's time.
   *
   * In an offer, the palm reaches the meeting with the fingers open, waits
   * through the meeting's dwell and returns from `relax`; the refuser keeps
   * the entry pose on the same clock.
   *
   * Every outcome leaves the feet or seat on the approach support. An early
   * cut to stand withdraws the reach before `ready`; stand and walk are
   * available again from `relax`. Both partners use one hand: `hand`, else
   * the dominant hand of the initiator, the partner whose subject sorts first
   * in a shake and the offerer in an offer.
   *
   * @param context The occurrence, partner, hand, pump count and outcome.
   * @returns The prepared part, or `parameter` (axis `count`) for a
   *   pump count that is not a whole number of at least 1; `participant` for a
   *   missing partner or one whose entry posture is not placed yet; `reach`
   *   for a meeting or palm goal beyond reach from the entry support.
   * @mechanics delegated
   */
  export function handshake(
    context: IAutoMovieMotionHumanActionContext<IHandshakeParams>,
  ): ReturnType<typeof prepareShakenHandshake> {
    return (context.params.outcome ?? "shake") === "shake"
      ? prepareShakenHandshake(context)
      : prepareDeclinedHandshake(context);
  }
}
