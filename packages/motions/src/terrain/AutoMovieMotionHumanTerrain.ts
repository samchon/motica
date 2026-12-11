import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanBase,
  IAutoMovieMotionHumanClimbStairs,
  IAutoMovieMotionHumanPrepared,
  IAutoMovieMotionHumanStep,
  IAutoMovieMotionHumanSupport,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import { terrainClimbStairs } from "../internal/terrain/terrainClimbStairs";
import { terrainMediumWalk } from "../internal/terrain/terrainMediumWalk";
import { terrainScramble } from "../internal/terrain/terrainScramble";
import { terrainSlideOff } from "../internal/terrain/terrainSlideOff";
import { terrainSupport } from "../internal/terrain/terrainSupport";
import { terrainTraverse } from "../internal/terrain/terrainTraverse";

/**
 * Action templates that move a person across terrain.
 *
 * Each template prepares its motion once from a bound context and returns it
 * as data, with its cuts and the channels it yields.
 */
export namespace AutoMovieMotionHumanTerrain {
  /** A level walk with one or more simultaneous media. */
  export interface IMediumWalk {
    /** The floor destination at the midpoint of the final ankles, in world metres. */
    to: IAutoMovieVector3;

    /** The floor points to pass before the destination, in world metres. */
    via?: readonly IAutoMovieVector3[];

    /** The media along the route. Omit for firm ground with no wind. */
    medium?: readonly IAutoMovieMotionHumanStep.IMedium[];
  }

  /**
   * Walk on a level route with the pace and posture adapted to its media.
   *
   * Enter standing on both feet. Wind takes world air velocity in m/s; water
   * takes depth up to the shoulders and an optional world current in m/s.
   * Water drag, snow, sand and mud slow the walk. Snow, sand and mud take
   * depths from zero to the shank length and lift each swing over the layer.
   * Ice at zero depth leaves the level gait unchanged. To stage a bearing
   * slide on ice, use {@link traverse}.
   *
   * The foot cues keep their gait seconds; `arrived` marks the end with both
   * feet planted. The head, arms and hands are available to overlays.
   *
   * @param context The standing entry, floor route and media.
   * @returns The prepared walk with its foot cues and terminal cuts, or the
   *   admitted motion and findings. An invalid depth or a supplied friction
   *   coefficient identifies `medium.depth` or `medium.friction`.
   * @see https://doi.org/10.1371/journal.pone.0138105
   * @see https://github.com/jrouwe/JoltPhysics/blob/7f019b736a52c6ab2585583d588308cd50615292/Jolt/Physics/Body/Body.cpp#L206-L226
   * @mechanics delegated
   */
  export function mediumWalk(
    context: IAutoMovieMotionHumanActionContext<IMediumWalk>,
  ): IAutoMovieResult<IAutoMovieMotionHumanPrepared, IAutoMovieMotionError, IAutoMovieMotionHumanPrepared | null> {
    return terrainMediumWalk(context);
  }

  /**
   * Transfer body weight through an ordered sequence of supported stances.
   *
   * Each stance names its bearing parts and may set its duration and arrival
   * cue. The base command places each part and emits the lift, bearing
   * and arrival cues. A stand may take over with a deliberate blend.
   * The head and arms without hand contacts remain available to overlays.
   *
   * @param context The entry and the stances with their support targets.
   * @returns The support sequence on the base command's clock, with the
   *   realized prefix and original findings if a later stance fails.
   * @mechanics delegated
   */
  export function support(
    context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanSupport.IParams>,
  ): ReturnType<typeof terrainSupport> {
    return terrainSupport(context);
  }

  /**
   * Scramble onto a ledge over the palms, right knee and left foot.
   *
   * The `handsFree` cue precedes the final transfer onto both feet at
   * `stance3`. The provisional five-stance sequence lasts four seconds.
   *
   * @param context The entry facing the ledge and its reachable top edge.
   * @returns The ledge ascent row of {@link support}.
   * @mechanics delegated
   */
  export function scramble(
    context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanSupport.IRow>,
  ): ReturnType<typeof terrainScramble> {
    return terrainScramble(context);
  }

  /**
   * Slide off the edge of a surface, plant both feet on the floor and stand.
   *
   * Enter seated with both palms planted beside the seat, half a forearm and
   * hand's length behind the edge. The first two stances use the entry's
   * posture as their preference. Each stance takes one provisional second.
   *
   * @param context The seated entry facing away from the edge and its support
   *   target.
   * @returns The seated descent row of {@link support}.
   * @mechanics delegated
   */
  export function slideOff(
    context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanSupport.IRow>,
  ): ReturnType<typeof terrainSlideOff> {
    return terrainSlideOff(context);
  }

  /** One authored footfall or bearing slide on the terrain. */
  export interface ITraverseStep extends Omit<
    IAutoMovieMotionHumanBase.IFootfall,
    "leave" | "time"
  > {
    /** Seconds from the previous landing, or from entry for the first step. */
    seconds: number;
  }

  /** The contact sequence and exit hold of a terrain traversal. */
  export interface ITraverse {
    /** Footfalls in execution order, each starting when the previous one ends. */
    steps: readonly [ITraverseStep, ...ITraverseStep[]];

    /** Seconds to hold the final stance, greater than zero. */
    settle: number;

    /** Swing clearance in metres. Omit for the walking swing's default. */
    lift?: number;

    /**
     * The fixed terrain prop that carries all plants, including the stance at
     * entry. Omit for level ground.
     */
    on?: string;
  }

  /**
   * Traverse terrain over authored footfalls, then hold the last stance.
   *
   * Enter with both feet planted. Give each footfall's contact frame with +Y
   * along the surface normal and +Z along the foot's heading. For a slope or
   * ramp, align the frame to its grade. For rough ground, a curb or stepping
   * stones, give each landing its own height and orientation in the scene.
   * Use one terrain prop for the whole sequence, with separate contact frames
   * for its patches. Author the sites and clearance around edges and gaps.
   *
   * Set a step's `slide` for a staged glide on ice with an authored endpoint
   * at the same sole height. The foot bears throughout the slide. A swing
   * releases its plant when it leaves and plants again when it lands.
   * Each step emits `footfall1`, `footfall2`, and so on in execution order.
   * `arrived` coincides with the last landing and opens the exit hold, when
   * a cut to another `traverseTerrain` may carry the stance foot.
   *
   * Times and contact frames are fixed scene cues. The upper body retains
   * its entry posture and yields the head, arms and hands to overlays.
   * Swing clearance uses the lowest sole point (Winter 1992, Phys Ther
   * 72(1):45-53), as in `AutoMovieMotionHumanBase.footwork`.
   *
   * @param context The occurrence, with its authored steps and terrain.
   * @returns The traversal, with `arrived` as the decisive instant, or the
   *   playable prefix and the duration, support or reach finding that ended it.
   * @mechanics delegated
   */
  export function traverse(
    context: IAutoMovieMotionHumanActionContext<ITraverse>,
  ): ReturnType<typeof terrainTraverse> {
    return terrainTraverse(context);
  }

  /**
   * Climb a flight of stairs up or down from standing before its first
   * nosing, ending with both feet on the last tread.
   *
   * Use it for any staircase, step over step (one foot per tread) or step by
   * step (both feet on each tread). For a ladder use the climbing templates;
   * for a single obstacle use `AutoMovieMotionHumanStep.over`.
   *
   * The steps are `AutoMovieMotionHumanStep.climb`'s: each foot on the middle
   * of its tread, each swing clearing every nosing, the pelvis as high as both
   * legs reach, the trunk inclined forward going up and by a walk's
   * inclination going down, at 90 steps a minute scaled by the square root of
   * the hip height, timed by `AutoMovieMotionHumanStep.climbing` and varied by
   * the manner's tempo. A foot on a tread bears on the prop `on` names, or on
   * the fixed floor when no prop is named. A `rail` names the gripping hand
   * and a bar on the fixed stair prop; the grip bears along that axis and
   * releases before the final stance.
   *
   * Cases: up a flight step over step (`direction: "up"`, `pattern:
   * "stepOverStep"`); down a flight holding the rail (`direction: "down"`,
   * `rail: { hand, bar }`); a child or an elder step by step (`pattern:
   * "stepByStep"`).
   *
   * Result: the legs and trunk over the climb; events `toeOff<n>` and
   * `treadContact<n>` per step from 1, and `arrived` (the decisive instant)
   * when the last foot lands. The head, the arms and the hands stay free, but
   * a hand on the rail is the rail's.
   *
   * Skill and seed vary the time of each intermediate step and keep the
   * arrival.
   *
   * Source: Mian, Narici, Minetti and Baltzopoulos 2007, Gait Posture 26:463
   * (stair cadence); Alexander 1984 (scaling by leg length).
   *
   * @param context The occurrence, with the flight, the pattern, the lead, the
   *   prop, the rail and the manner bound.
   * @returns The climb, or any admitted motion and the findings for the
   *   stairs, timing or rail reach.
   * @mechanics delegated
   */
  export function climbStairs(
    context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanClimbStairs.IParams>,
  ): ReturnType<typeof terrainClimbStairs> {
    return terrainClimbStairs(context);
  }
}
