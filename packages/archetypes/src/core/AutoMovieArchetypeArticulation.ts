import { AutoMovieEngineAffordanceArticulation } from "@automovie/engine";
import type {
  IAutoMovieAffordance,
  IAutoMovieModelPart,
  IAutoMovieTransform,
} from "@automovie/interface";

import { motionArticulationArchetype } from "../internal/articulated-placement/motionArticulationArchetype";
import { prepareArticulationArchetype } from "../internal/articulated-placement/prepareArticulationArchetype";
import { preparePoseArticulationArchetype } from "../internal/articulated-placement/preparePoseArticulationArchetype";
import { travelsArticulationArchetype } from "../internal/articulated-placement/travelsArticulationArchetype";
import { AutoMovieArchetypeFrame } from "./AutoMovieArchetypeFrame";
import type { AutoMovieArchetype } from "./AutoMovieArchetype";

/**
 * Resolves articulation travels and poses the model parts they carry.
 *
 * The model declares attached parts, carriers and linked travel. Each kind
 * moves about or along the specified axis of its own rest frame, as
 * `AutoMovieAffordanceKind` states: a `hinge`, `knob`, `crank` and `wheel` turn
 * about `+Y`, a `slider` runs along `+X`, a `button`, a `pedal` and a `trigger`
 * go in along `-Y`. A carried affordance takes its carrier's motion after its
 * own, up the chain of `rides`, so a door's lever turns on the leaf and swings
 * with it. An articulation's own frame moves with its own travel, so a drawer's
 * grip is where the hand holds it at every travel.
 *
 * A follower's travel is set by its leader's (`follows`), resolved before any
 * motion. A state names independent leaders, or explicitly reversible followers
 * whose requested travels uniquely determine their leaders. Spatial parentage
 * (`rides`) is resolved afterwards as a separate dependency graph.
 *
 * A `pedal` carried by a `crank` goes round with it and keeps its orientation,
 * since a pedal turns freely on its spindle and the foot holds it level.
 */
export namespace AutoMovieArchetypeArticulation {
  /** The kinds whose travel moves parts and carried affordances. */
  export const KINDS: readonly IAutoMovieAffordance["kind"][] =
    AutoMovieEngineAffordanceArticulation.KINDS;

  /**
   * A model's moving data: its parts and its affordances, both in the model's
   * space.
   */
  export interface IPosed {
    /** The parts, each at its transform. */
    parts: IAutoMovieModelPart[];

    /** The affordances, each at its frame. */
    affordances: IAutoMovieAffordance[];
  }

  /**
   * A model's parts and affordances at an articulation state, with the travel
   * every articulation took.
   */
  export interface IResult extends IPosed {
    /**
     * Every articulation's travel by id: the state's for a leader, 0 for one
     * not set, the rule's for a follower.
     */
    travels: ReadonlyMap<string, number>;
  }

  /**
   * Creates a caller-owned rigid motion for the supplied travel.
   *
   * @param affordance The articulation at rest.
   * @param travel The travel, degrees for the turning kinds and metres for the
   *   others.
   * @returns The model-space motion from rest, with identity for a stationary
   *   contact kind.
   */
  export function motion(
    affordance: IAutoMovieAffordance,
    travel: number,
  ): AutoMovieArchetypeFrame.IMotion {
    return motionArticulationArchetype(affordance, travel);
  }

  /**
   * Applies one admitted articulation state to the model.
   *
   * @param archetype The name refusals carry.
   * @param rest The model's parts and affordances at rest.
   * @param state One travel per coupled degree of freedom, named by its leader
   *   or an explicitly reversible follower; an independent articulation not
   *   listed stays at rest.
   * @returns Posed parts and affordances with every articulation's travel.
   *   Unmoved parts keep their existing records.
   * The failure reports these input findings. For an unknown articulation, an
   *   out-of-range travel, an unmarked follower input, a non-invertible reverse
   *   input, duplicate inputs for one coupled degree of freedom, an unresolved
   *   or cyclic follows chain, or a followed travel outside its range. Model
   *   admission owns the separate acyclic rides graph.
   */
  export function pose(
    archetype: string,
    rest: IPosed,
    state: ReadonlyMap<string, number>,
  ): AutoMovieArchetype.IAdmission<IResult> {
    return preparePose(archetype, rest)(state);
  }

  /** Prepare a rest model's complete posed representation. */
  export function preparePose(
    archetype: string,
    rest: IPosed,
  ): IPreparedPose {
    return preparePoseArticulationArchetype(archetype, rest);
  }

  /** Full and selected reads backed by the same prepared rest model. */
  export interface IPreparedPose {
    /** Pose the articulation at a travel state, with every contact frame. */
    (state: ReadonlyMap<string, number>): AutoMovieArchetype.IAdmission<IResult>;

    /** Admit a travel state and defer its contact frames to selected reads. */
    project: Project;
  }

  /** Copies supplied absolute travel entries into a new map for admission. */
  export function travels<Id extends string>(
    state: Partial<Record<Id, number>>,
  ): Map<string, number> {
    return travelsArticulationArchetype<Id>(state);
  }
  /**
   * One admitted travel state, whose contact frames can be evaluated
   * independently.
   */
  export interface IProjection {
    /** Admitted travel of every articulation, including followers. */
    travels: ReadonlyMap<string, number>;
    /** Reads a caller-owned model-space motion for the indexed rest contact. */
    motion: (contact: IAutoMovieAffordance) => AutoMovieArchetypeFrame.IMotion;
    /** Model-space frame at the admitted travels, absent for an unknown id. */
    frame: (id: string) => IAutoMovieTransform | undefined;
  }

  /** Admits a travel state before exposing its selected contact reads. */
  export type Project = (
    state: ReadonlyMap<string, number>,
  ) => AutoMovieArchetype.IAdmission<IProjection>;

  /**
   * Prepares a rest model to evaluate independent travel states and contacts.
   *
   * Keep the indexed rest records fixed during reuse. Each submitted state
   * resolves its coupled travels and sets an absent independent drive to rest.
   * Within that state, contact reads share the internal motion plan and return
   * caller-owned motion or frame records.
   *
   * @param archetype Name used in structured refusals.
   * @param rest The admitted rest parts and affordances.
   * @returns A projector for this rest model that validates each travel state.
   * A projector call returns the input findings that `pose` describes.
   */
  export function prepare(
    archetype: string,
    rest: IPosed,
  ): Project {
    return prepareArticulationArchetype(archetype, rest);
  }

  /** The result of `range`. */
  export interface IRangeResult {
    /** Least travel in the kind's unit, or null for an end without a limit. */
    minimum: number | null;

    /** Greatest travel in the kind's unit, or null for an end without a limit. */
    maximum: number | null;
  }
}
