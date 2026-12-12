import type {
  AutoMovieHumanSide,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanDefault,
  IAutoMovieMotionHumanVariation,
} from "@automovie/interface";

import { AutoMovieMotionHumanVariation } from "../../authoring/AutoMovieMotionHumanVariation";

/**
 * This performer's turn of an akimbo hand's fingers down from forward along
 * the iliac crest, degrees (`restGoal`'s `drop`): fingers forward and down,
 * the thumb back round the waist.
 *
 * Akimbo is not trained, so the nominal holds at every skill; the spread is
 * the person's habit and the occasion's, the habit shared by both hands and
 * each hand drawn on its own, so one person sets the hands steeper than
 * another and the two hands differ a little (provisional).
 *
 * The nominal and its envelope lie inside the band where every thumb and hand
 * segment stays within the skin on the small woman and the average man, 10 to
 * 45 degrees: the habit's and the occasion's draws are each truncated at two
 * spreads, so a fifth of the nominal reaches 11 to 39 degrees. Laid unturned
 * along the crest, the average man's thumb base sinks 10.6 mm into the
 * pelvis, past the skin's 10 mm; turned 60 degrees, the heel of his hand
 * sinks 12 mm.
 *
 * @param context The occurrence, whose seed, style and skill draw.
 * @param side The hand, which keys its own draw.
 * @returns The drawn turn and its report entry.
 */
export function akimboDrop(
  context: IAutoMovieMotionHumanActionContext,
  side: AutoMovieHumanSide,
): IAutoMovieMotionHumanVariation.IQuantified {
  return AutoMovieMotionHumanVariation.quantity(context, {
    range: {
      key: "rest.hip.drop",
      novice: DROP,
      elite: DROP,
      unit: "degrees",
      scatter: SCATTER,
      source: SOURCE,
    },
    repeat: side === "left" ? 0 : 1,
  });
}

const DROP: number = 25;

const SCATTER: readonly [number, number] = [0.2, 0.2];

const SOURCE: IAutoMovieMotionHumanDefault.ISource = {
  type: "provisional",
  missing:
    "the turn of an akimbo hand on the iliac crest and its spread between and within people; the bounds are the measured band where the fixture bodies' thumbs and hands stay within the skin",
};
