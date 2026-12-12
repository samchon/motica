import type { IAutoMovieArchetypeError, IAutoMovieResult } from "@automovie/interface";

import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import type { AutoMovieArchetypeRide } from "../core/AutoMovieArchetypeRide";
import type { EquineEncounterPair } from "../internal/quadruped-anatomy/EquineEncounterPair";
import { stageEquineEncounterArchetype } from "../internal/quadruped-anatomy/stageEquineEncounterArchetype";
import type { AutoMovieArchetypeEquineEncounterCue } from "./AutoMovieArchetypeEquineEncounterCue";

/**
 * Two horses' agonistic encounter on one scene clock: threats, bites, rearing
 * strikes and double-barrel kicks aimed at named regions of the other horse,
 * the struck horse's response and an optional retreat.
 *
 * Each horse rides into the encounter and halts. A strike or kick is a stance
 * row whose hooves go to the aimed region's surface on the other horse's halted
 * body, read from its bar: the region's point on the bar's axis pushed out
 * toward the attacker to the bar's surface, the barrel's oval on the trunk and
 * the hindquarters; the hoof's endpoint goes onto that point with its terminal
 * bar along the inward normal, so the hoof's sole meets the surface end-on
 * without entering it. A bite is a touching muzzle reach
 * (`AutoMovieArchetypeEquineExpression`) onto the region's surface facing the
 * biter's poll, so the head comes in along the surface's normal, tracked on the
 * other horse's staged ride. A threat pins both ears back and faces the other
 * horse's head. When each contact act ends the struck horse pins its ears and
 * turns its head to the attacker for `RESPONSE`, so the touched region holds
 * still while touched and the attacker's limbs are back down. A retreat plays
 * its own ride from its start second, beginning at the halt. An unreachable
 * region is refused by the stance or the reach.
 */
export namespace AutoMovieArchetypeEquineEncounter {
  /**
   * Stage an encounter.
   *
   * @param animals The two equids at rest, as their producers built them.
   * @param horses Their rides into the encounter and their retreats.
   * @param acts The acts.
   * @returns The two staged rides.
   * The failure reports these input findings. As the stance and the expression layer
   *   refuse: an act while moving, overlapping acts, or an unreachable region.
   */
  export function stage<Id extends string, D extends string>(
    animals: EquineEncounterPair<AutoMovieArchetype<Id, D>>,
    horses: EquineEncounterPair<AutoMovieArchetypeEquineEncounterCue.IHorse<Id, D>>,
    acts: readonly AutoMovieArchetypeEquineEncounterCue.Act[],
  ): IAutoMovieResult<EquineEncounterPair<AutoMovieArchetypeRide.IRide<Id, D>>, IAutoMovieArchetypeError> {
    return stageEquineEncounterArchetype(animals, horses, acts);
  }
}
