import type {
  AutoMovieHumanSide,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanHandover,
  IAutoMovieMotionHumanMeeting,
  IAutoMovieMotionHumanPrepared,
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieRigidTransform,
} from "@automovie/interface";

import { readHumanPerformerBinding } from "../human-performance-reading/readHumanPerformerBinding";

import { readHumanPropBinding } from "../human-performance-reading/readHumanPropBinding";

import { AutoMovieMotionHumanAuthoring } from "../../authoring/AutoMovieMotionHumanAuthoring";
import { AutoMovieMotionHumanBase } from "../../authoring/AutoMovieMotionHumanBase";
import { AutoMovieMotionHumanCustody } from "../../authoring/AutoMovieMotionHumanCustody";
import { AutoMovieMotionHumanDominance } from "../../authoring/AutoMovieMotionHumanDominance";
import type { AutoMovieMotionHumanExchange } from "../../handling/AutoMovieMotionHumanExchange";
import { readHumanValidation } from "../human-refusal-diagnostics/readHumanValidation";
import { withContactWarnings } from "../partner-contact/withContactWarnings";
import { RECEIVE_INTERRUPTS } from "./RECEIVE_INTERRUPTS";
import { RECEIVE_TAKEN_CUTS } from "./RECEIVE_TAKEN_CUTS";
import { prepareOfferMeeting } from "./prepareOfferMeeting";
import { prepareOfferPhases } from "./prepareOfferPhases";

/**
 * Take the offered prop at the shared meeting, hold it where it was offered
 * until the giver lets go, and bring it to the carrying place; or stop short
 * of a withdrawn offer, or stay at rest in a decline.
 */
export function prepareReceive(
  context: IAutoMovieMotionHumanActionContext<AutoMovieMotionHumanExchange.IReceiveParams>,
): IAutoMovieResult<IAutoMovieMotionHumanPrepared, IAutoMovieMotionError, IAutoMovieMotionHumanPrepared | null> {
  const { prop, partner, handle }: AutoMovieMotionHumanExchange.IReceiveParams = context.params;
  const outcome: IAutoMovieMotionHumanHandover.Outcome =
    context.params.outcome ?? "transfer";
  const side: AutoMovieHumanSide = AutoMovieMotionHumanDominance.hand(
    context,
    context.params.hand,
  );
  const giver: ReturnType<typeof readHumanPerformerBinding> =
    readHumanPerformerBinding(context, partner);
  if (!giver.success) return giver;
  const result: ReturnType<typeof prepareOfferMeeting> = prepareOfferMeeting(
    context,
    prop,
    handle,
    {
      name: "giver",
      subject: partner,
      side: AutoMovieMotionHumanDominance.hand(
        giver.value,
        context.params.giverHand,
      ),
    },
    { name: "receiver", subject: context.subject, side },
  );
  if (!result.success) return result;
  const meeting: IAutoMovieMotionHumanMeeting.IShared = result.value;
  const transfers: boolean = outcome === "transfer";
  const clock: ReturnType<typeof prepareOfferPhases> = prepareOfferPhases(
    context,
    meeting,
    outcome,
    outcome === "withdraw" ? { contact: "stopped" } : {},
  );
  if (!clock.success) return withContactWarnings(clock, result);
  const phases: typeof clock.value = clock.value;
  const contact: number = phases.time("contact");
  const bound: ReturnType<typeof readHumanPropBinding> | undefined =
    transfers ? readHumanPropBinding(context, prop, contact) : undefined;
  if (bound?.success === false) return withContactWarnings(bound, result, clock);
  const offered: ReturnType<typeof readHumanValidation<IAutoMovieRigidTransform>> | undefined = bound === undefined
    ? undefined
    : readHumanValidation(context, (): IAutoMovieRigidTransform => bound.value.frame(context.offset + contact), contact);
  if (offered?.success === false) return withContactWarnings(offered, result, clock);
  const prepared: ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> = AutoMovieMotionHumanAuthoring.prepareResult(context, {
    family: "receive",
    phases,
    base: AutoMovieMotionHumanBase.entered(context, { phases }),
    parts: [
      AutoMovieMotionHumanCustody.receive(context, {
        phases,
        prop,
        site: handle,
        side,
        meeting,
        outcome,
        ...(offered !== undefined
          ? {
              // The taken prop stays where the giver offered it until the
              // giver's hand opens, then comes to the carrying place.
              stages: [
                {
                  type: "goal",
                  goal: {
                    effector: { type: "held", prop },
                    target: {
                      type: "world",
                      transform: offered.value,
                    },
                    align: "frame",
                    track: "frozen",
                  },
                  start: "release",
                },
                {
                  type: "goal",
                  // Only the carrying place is asked: the arm brings the
                  // gripped prop there in its most comfortable turn.
                  goal: {
                    effector: { type: "held", prop, site: handle },
                    target: { type: "place", name: "carry", side },
                    tolerance: { rotation: { type: "angle", degrees: 180 } },
                  },
                  start: "end",
                },
              ],
            }
          : {}),
      }),
    ],
    interrupts: transfers ? RECEIVE_TAKEN_CUTS : RECEIVE_INTERRUPTS,
  });
  return withContactWarnings(prepared, result, clock);
}
