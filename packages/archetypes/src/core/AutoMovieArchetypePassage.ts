import type {
  IAutoMovieCrowdAgent,
  IAutoMovieModel,
  IAutoMovieVector3,
} from "@automovie/interface";

import { admitPassageArchetype } from "../internal/path-clearance/admitPassageArchetype";
import { conflictsPassageArchetype } from "../internal/path-clearance/conflictsPassageArchetype";
import { envelopePassageArchetype } from "../internal/path-clearance/envelopePassageArchetype";
import { footprintPassageArchetype } from "../internal/path-clearance/footprintPassageArchetype";
import { obstaclePassageArchetype } from "../internal/path-clearance/obstaclePassageArchetype";
import type { AutoMovieArchetypeRide } from "./AutoMovieArchetypeRide";
import type { AutoMovieArchetypeTrajectory } from "./AutoMovieArchetypeTrajectory";
import type { AutoMovieArchetype } from "./AutoMovieArchetype";

/**
 * Clearance between bodies that pass one another on planned trajectories: ridden or
 * driven supports, walkers given a timed trajectory, and fixed set pieces.
 *
 * Each body is a footprint on the floor: the convex hull of an outline, grown
 * by a radius, so a rest-extent box, a disc and a capsule are one form. A
 * participant's footprint is carried by its trajectory plan's placement at every
 * second; an obstacle's stands in the world. Each body keeps its own margin
 * from any other, and a pair keeps the larger of its two.
 */
export namespace AutoMovieArchetypePassage {
  /** A body's floor footprint. */
  export interface IFootprint {
    /**
     * The outline's points, metres; their convex hull on the floor is the
     * outline. A participant's are in its root's frame, `+X` to its left and
     * `+Z` ahead; an obstacle's are in the world. At least one.
     */
    outline: readonly IAutoMovieVector3[];

    /**
     * Metres the outline grows by on every side, at least 0: a disc's radius
     * about one point, a capsule's about two.
     *
     * @minimum 0
     */
    radius: number;
  }

  /** A body that moves on a planned trajectory. */
  export interface IParticipant {
    /** Its name, unique among the participants and obstacles; conflicts name it. */
    id: string;

    /** Its trajectory; the footprint rides the plan's placement. */
    plan: AutoMovieArchetypeTrajectory.IPlan;

    /** Its footprint in its root's frame. */
    footprint: IFootprint;

    /**
     * The clearance it keeps from every other body, metres, at least 0.
     *
     * @minimum 0
     */
    margin: number;
  }

  /** A body fixed in the set. */
  export interface IObstacle {
    /** Its name, unique among the participants and obstacles; conflicts name it. */
    id: string;

    /** Its footprint in the world. */
    footprint: IFootprint;

    /**
     * The clearance it keeps from every participant, metres, at least 0.
     *
     * @minimum 0
     */
    margin: number;
  }

  /** A passage to measure. */
  export interface IProps {
    /** The moving bodies. */
    participants: readonly IParticipant[];

    /**
     * The fixed bodies; none when absent. Obstacles are measured against
     * participants only.
     */
    obstacles?: readonly IObstacle[];

    /** The first film second measured; 0 when absent. */
    from?: number;

    /**
     * The last film second measured, after `from`; the latest participant
     * plan's end when absent.
     */
    to?: number;

    /**
     * Seconds between measured instants, positive, such as one film frame; each
     * sampled minimum between instants is refined.
     *
     * @exclusiveMinimum 0
     */
    step: number;
  }

  /** An interval in which two bodies come inside their margin. */
  export interface IConflict {
    /** The earlier-listed participant. */
    subject: string;

    /** The later-listed participant, or the obstacle. */
    other: string;

    /** The first film second inside the margin. */
    from: number;

    /** The last film second inside the margin. */
    to: number;

    /** The film second the two come closest in the interval. */
    seconds: number;

    /**
     * Their least clearance in the interval, metres: the outlines' distance
     * less both radii, negative only where the radii overlap.
     */
    clearance: number;

    /** The margin the pair keeps, metres: the larger of the two bodies'. */
    required: number;
  }

  /**
   * A model's footprint: the floor rectangle of its rest-pose extent,
   * everything its portable parts draw, carried equipment included.
   *
   * @param model The model, standing in its own frame.
   * @returns The rectangle's four corners in the model's frame, radius 0.
   * The failure reports these input findings. When the model has no portable geometry
   *   to measure.
   */
  export function footprint(model: IAutoMovieModel): AutoMovieArchetype.IAdmission<IFootprint> {
    return footprintPassageArchetype(model);
  }

  /**
   * A ride's footprint over a window: the floor rectangle holding every posed
   * extent of the ridden model in its root's frame, so swinging limbs, a
   * nodding head and anything the ride carries count.
   *
   * @param ride The ride, whose samples carry the posed model and its
   *   placement.
   * @param from The first film second.
   * @param to The last film second, after `from`.
   * @param step Seconds between poses read, positive.
   * @param carried The world points of a body the ride carries at a second,
   *   such as a seated rider's bones; none when absent.
   * @returns The rectangle's four corners in the root's frame, radius 0.
   * The failure reports these input findings. When no posed model has portable
   *   geometry to measure.
   */
  export function envelope(
    ride: AutoMovieArchetypeRide.IRide<string, string>,
    from: number,
    to: number,
    step: number,
    carried: ((seconds: number) => readonly IAutoMovieVector3[]) | undefined =
      undefined,
  ): AutoMovieArchetype.IAdmission<IFootprint> {
    return envelopePassageArchetype(ride, from, to, step, carried);
  }

  /**
   * Every interval in which a pair of bodies comes inside its margin, in time
   * order.
   *
   * @param archetype The name a refusal carries.
   * @param props The passage.
   * @returns The conflicts, each pair's intervals separately; empty for an
   *   admitted passage and for one without participants, since obstacles are
   *   measured only against them.
   * The failure reports these input findings. When a name is empty or repeated, a
   *   footprint is empty or has a negative radius, a margin is negative, the
   *   window does not run forward, or the step is not positive.
   */
  export function conflicts(archetype: string, props: IProps): AutoMovieArchetype.IAdmission<IConflict[]> {
    return conflictsPassageArchetype(archetype, props);
  }

  /**
   * A participant as a moving obstacle crowd steering walks round: its
   * footprint's hull in its own frame, carried by its plan.
   *
   * @param participant The participant; its footprint's radius must be 0, since
   *   a steering obstacle is a bare polygon.
   * @returns The obstacle; its motion reads the plan's position and heading at
   *   a film second.
   * The failure reports these input findings. On `footprint.radius` when the radius
   *   is not 0.
   */
  export function obstacle(
    participant: IParticipant,
  ): AutoMovieArchetype.IAdmission<IAutoMovieCrowdAgent.IObstacle> {
    return obstaclePassageArchetype(participant);
  }

  /**
   * Admit a passage: refuse its first conflict.
   *
   * @param archetype The name the refusal carries.
   * @param props The passage.
   * The failure reports these input findings. As `conflicts` does for malformed
   *   inputs, and at the earliest conflict on the later-listed participant's
   *   plan, `participants[i].plan`, with the conflict as its value, the
   *   required clearance as its feasible range and both names and the interval
   *   in its reason.
   */
  export function admit(archetype: string, props: IProps): AutoMovieArchetype.IAdmission<null> {
    return admitPassageArchetype(archetype, props);
  }
}
