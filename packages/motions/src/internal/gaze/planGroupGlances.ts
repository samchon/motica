import type {
  IAutoMovieMotionHumanConversation,
  IAutoMovieMotionError,
  IAutoMovieResult,
} from "@automovie/interface";

import type { IHumanMotionAbortProps } from "../human-refusal-diagnostics/IHumanMotionAbortProps";
import { createHumanRangeRefusal } from "../human-refusal-diagnostics/createHumanRangeRefusal";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";
import { planGlances } from "./planGlances";

/**
 * Bind the face each group member attends to in every authored span.
 *
 * Restores the role routing in `18f0a3757^`'s `conversationGroupGaze.ts`.
 * Auer (2018, doi:10.1075/ais.10.09aue) describes addressee-directed speaker
 * gaze. Holler and Kendrick (2015, doi:10.3389/fpsyg.2015.00098) describe how
 * unaddressed listeners retain access to the speaker. The authored span
 * boundary sets the shift time in this plan.
 */
export function planGroupGlances(
  props: IAutoMovieMotionHumanConversation.IGroupGaze,
): ReturnType<typeof planGlances> {
  const { subject, participants, turns, random, eyes } = props;
  const roster: ReadonlySet<string> = new Set(participants);
  if (roster.size !== participants.length || roster.has(""))
    return refuseHumanMotion({
      kind: "parameter",
      performer: subject,
      axis: "participants",
      value: participants.join(", "),
      reason: "conversation participant ids must be distinct and nonempty",
      fix: "list each named participant once",
    });

  function admit(axis: string, member: string): IAutoMovieResult.IFailure<null, IAutoMovieMotionError> | null {
    if (roster.has(member)) return null;
    return refuseHumanMotion({
      kind: "participant",
      performer: subject,
      axis,
      value: member,
      reason: "the subject is outside the conversation roster",
      fix: "choose a subject from the participant roster",
    });
  }

  const entered: ReturnType<typeof admit> = admit("subject", subject);
  if (entered !== null) return entered;
  if (!(eyes > 0))
    return createHumanRangeRefusal("eyes", eyes, {
      kind: "range", minimum: 0, maximum: null, unit: "m", open: "minimum",
    }, (finding: IHumanMotionAbortProps): IAutoMovieResult.IFailure<null, IAutoMovieMotionError> =>
      refuseHumanMotion({ ...finding, performer: subject }));
  const partners: Map<IAutoMovieMotionHumanConversation.ITurn, string> = new Map();
  for (const turn of turns) {
    const speaker: ReturnType<typeof admit> = admit("turns.speaker", turn.speaker);
    if (speaker !== null) return speaker;
    const addressee: ReturnType<typeof admit> = admit("turns.addressee", turn.addressee);
    if (addressee !== null) return addressee;
    if (turn.speaker === turn.addressee)
      return refuseHumanMotion({
        kind: "parameter",
        performer: subject,
        axis: "turns.addressee",
        value: turn.addressee,
        reason: "a speaker must address another participant",
        fix: "name a different group member as the addressee",
      });
    partners.set(
      turn,
      turn.speaker === subject ? turn.addressee : turn.speaker,
    );
  }

  return planGlances({
    subject,
    turns,
    random,
    eyes,
    release: true,
    partner: (turn: IAutoMovieMotionHumanConversation.ITurn): string => partners.get(turn)!,
  }, "consecutive");
}
