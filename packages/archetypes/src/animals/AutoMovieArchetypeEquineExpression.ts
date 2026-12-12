import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import type { AutoMovieArchetypeRide } from "../core/AutoMovieArchetypeRide";
import { layerEquineExpressionArchetype } from "../internal/equine-body-placement/layerEquineExpressionArchetype";
import type { AutoMovieArchetypeEquineExpressionCue } from "./AutoMovieArchetypeEquineExpressionCue";

/**
 * An equid's expression layer over any of its rides: attention, muzzle reaches
 * for sniffing, greeting, feeding, drinking, rubbing and grooming, held head
 * carriages (doze, flehmen, yawn), each ear, the jaw, the lips, a neck shake
 * and the tail, and vocal and skin-twitch marks.
 *
 * The layer is a pose layer in the motion skill's sense: it samples the base
 * ride and re-poses only the neck and head, the ears, the jaw and the tail
 * through the animal's rig, so the base's stride, hooves, trunk, tack and
 * contacts are kept exactly and its timing and instants are kept. Each held cue
 * blends in and out on a minimum-jerk share over its `ease`; outside every cue
 * a sample is the base ride's own. On the head channel a cue that starts where
 * the one before it ends blends from that cue's turns rather than from rest,
 * and the one before holds until it hands over; a reach given another body to
 * go around plans its neck and head trajectory around that body's bars, refusing
 * when none clears. A muzzle reach solves the neck and head in closed form, a
 * suckling foal's with its poll bent down so it reaches up under the belly, its
 * head first dipped low and then raised to the udder, against the target read
 * at that sample, in the horse's current frame, so a moving partner is tracked;
 * a target out of reach, or one the head or neck could only reach through a
 * forelimb, is refused. A carriage pitches the neck and head by authored
 * angles; a curled upper lip turns about its root and a slack lower lip drops
 * the jaw a little; a shake rolls the neck about its own bar. Each vocalization
 * adds exactly one mark, `vocal:<call>`, to the instants and to `marks`, and
 * each skin twitch one instant `twitch:<region>`; each reach adds `<act>On` and
 * `<act>Off` where it is fully held.
 */
export namespace AutoMovieArchetypeEquineExpression {
  /**
   * The layered ride: the base ride's plan and duration, its instants with the
   * cues' added, and its vocal marks.
   */
  export interface IRide<
    Id extends string,
    D extends string,
  > extends AutoMovieArchetypeRide.IRide<Id, D> {
    /** The vocal marks, in time order. */
    marks: readonly AutoMovieArchetypeEquineExpressionCue.IMark[];
  }

  /**
   * Layer cues over an equid's ride.
   *
   * @param animal The equid at rest, as its producer built it: the rest frames
   *   the ears' and jaw's carriages are read in.
   * @param ride Any ride of that equid.
   * @param cues The cues.
   * @returns The layered ride.
   * The failure reports these input findings. For a non-equid, a malformed window,
   *   cues overlapping on one channel, a clearance that contradicts its act, or
   *   a fixed target out of reach where it is first fully held; a tracked
   *   target out of reach refuses at the sample that reads it.
   */
  export function layer<Id extends string, D extends string>(
    animal: AutoMovieArchetype<Id, D>,
    ride: AutoMovieArchetypeRide.IRide<Id, D>,
    cues: readonly AutoMovieArchetypeEquineExpressionCue.Cue[],
  ): AutoMovieArchetype.IAdmission<IRide<Id, D>> {
    return layerEquineExpressionArchetype(animal, ride, cues);
  }
}
