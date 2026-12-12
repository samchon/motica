import type { IAutoMovieArchetypeError, IAutoMovieResult } from "@automovie/interface";

import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import type { AutoMovieArchetypeRide } from "../core/AutoMovieArchetypeRide";
import { afterEquineStanceArchetype } from "../internal/equine-footing/afterEquineStanceArchetype";
import type { AutoMovieArchetypeEquineStanceCue } from "./AutoMovieArchetypeEquineStanceCue";

/**
 * An equid's standing performance after its ride halts: authored whole-body
 * responses played one after another over the halted stance.
 *
 * The halt is the base ride's own last sample, its grounded halt: its four hoof
 * endpoints are the stance's anchors and its trunk the stance's rest. Each
 * response is a row that gives a whole-body pose at each share of its entry,
 * held through its hold and played back through its exit, the settle; a step
 * aside ends standing where it stepped, and the next response starts from
 * there. A response requested while the base ride still moves is refused, as is
 * one whose pose a limb cannot reach or that puts a part under the floor, found
 * when the response is admitted at its key instants. Before a response, and
 * between responses, the sample is the stance at rest. The ride publishes each
 * response's `<kind>:entry`, `:hold`, `:settle` and `:end` and its support
 * events, such as `leftForeOff` and `leftForeOn`.
 */
export namespace AutoMovieArchetypeEquineStance {
  /**
   * Play responses after a ride halts.
   *
   * @param animal The equid at rest, as its producer built it.
   * @param ride Its ride, ending at a halt.
   * @param cues The responses, in time order, not overlapping.
   * @returns The ride continued by the admitted stance. A refusal keeps the
   *   completed responses and reports the rejected row.
   */
  export function after<Id extends string, D extends string>(
    animal: AutoMovieArchetype<Id, D>,
    ride: AutoMovieArchetypeRide.IRide<Id, D>,
    cues: readonly AutoMovieArchetypeEquineStanceCue.Cue[],
  ): IAutoMovieResult<AutoMovieArchetypeRide.IRide<Id, D>, IAutoMovieArchetypeError> {
    return afterEquineStanceArchetype(animal, ride, cues);
  }
}
