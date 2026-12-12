import type {
  AutoMovieHumanSide,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanHandover,
  IAutoMovieMotionHumanMeeting,
  IAutoMovieMotionHumanPrepared,
  IAutoMovieMotionError,
  IAutoMovieResult,
} from "@automovie/interface";

import { readHumanPerformerBinding } from "../human-performance-reading/readHumanPerformerBinding";

import { AutoMovieMotionHumanAuthoring } from "../../authoring/AutoMovieMotionHumanAuthoring";
import { AutoMovieMotionHumanBase } from "../../authoring/AutoMovieMotionHumanBase";
import { AutoMovieMotionHumanCustody } from "../../authoring/AutoMovieMotionHumanCustody";
import { AutoMovieMotionHumanDominance } from "../../authoring/AutoMovieMotionHumanDominance";
import type { AutoMovieMotionHumanExchange } from "../../handling/AutoMovieMotionHumanExchange";
import { withContactWarnings } from "../partner-contact/withContactWarnings";
import { HANDOVER_INTERRUPTS } from "./HANDOVER_INTERRUPTS";
import { RETAINED_OFFER_CUTS } from "./RETAINED_OFFER_CUTS";
import { prepareOfferMeeting } from "./prepareOfferMeeting";
import { prepareOfferPhases } from "./prepareOfferPhases";

/**
 * Offer the held prop at the shared meeting: a transfer opens the hand at
 * `release` once the receiver's grip has held, a withdrawal or a decline
 * keeps the prop in the giving hand.
 */
export function prepareHandover(
  context: IAutoMovieMotionHumanActionContext<AutoMovieMotionHumanExchange.IHandOverParams>,
): IAutoMovieResult<IAutoMovieMotionHumanPrepared, IAutoMovieMotionError, IAutoMovieMotionHumanPrepared | null> {
  const { prop, to, handle }: AutoMovieMotionHumanExchange.IHandOverParams = context.params;
  const outcome: IAutoMovieMotionHumanHandover.Outcome =
    context.params.outcome ?? "transfer";
  const side: AutoMovieHumanSide = AutoMovieMotionHumanDominance.hand(
    context,
    context.params.hand,
  );
  const receiver: ReturnType<typeof readHumanPerformerBinding> =
    readHumanPerformerBinding(context, to);
  if (!receiver.success) return receiver;
  const result: ReturnType<typeof prepareOfferMeeting> = prepareOfferMeeting(
    context,
    prop,
    handle,
    { name: "giver", subject: context.subject, side },
    {
      name: "receiver",
      subject: to,
      side: AutoMovieMotionHumanDominance.hand(
        receiver.value,
        context.params.receiverHand,
      ),
    },
  );
  if (!result.success) return result;
  const meeting: IAutoMovieMotionHumanMeeting.IShared = result.value;
  const transfers: boolean = outcome === "transfer";
  const clock: ReturnType<typeof prepareOfferPhases> = prepareOfferPhases(
    context,
    meeting,
    outcome,
    { contact: "offered", release: "offerEnd" },
    transfers,
  );
  if (!clock.success) return withContactWarnings(clock, result);
  const phases: typeof clock.value = clock.value;
  const prepared: ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> = AutoMovieMotionHumanAuthoring.prepareResult(context, {
    family: "handOver",
    phases,
    base: AutoMovieMotionHumanBase.entered(context, { phases }),
    parts: [
      AutoMovieMotionHumanCustody.give(context, {
        phases,
        prop,
        side,
        meeting,
        outcome,
        // A prop is handed over upright, turned about the vertical to offer
        // its free grip.
        orientation: "upright",
      }),
    ],
    decisive: "offered",
    interrupts: transfers ? HANDOVER_INTERRUPTS : RETAINED_OFFER_CUTS,
  });
  return withContactWarnings(prepared, result, clock);
}
