import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanAssistedTransfer,
  IAutoMovieMotionHumanCarried,
  IAutoMovieMotionHumanEnsemble,
  IAutoMovieMotionHumanFormation,
  IAutoMovieMotionHumanGroup,
  IAutoMovieMotionHumanManoeuvre,
  IAutoMovieMotionHumanMutual,
  IAutoMovieMotionHumanPerformer,
  IAutoMovieResult,
} from "@automovie/interface";

import { assistedTransferMutual } from "../internal/assisted-transitions/assistedTransferMutual";
import { humanCarriedBearing } from "../internal/assisted-transitions/humanCarriedBearing";
import { humanCarriedBorne } from "../internal/assisted-transitions/humanCarriedBorne";
import { prepareAssistedTransferRole } from "../internal/assisted-transitions/prepareAssistedTransferRole";
import { resolve as humanEnsembleMembersResolve } from "../internal/ensemble/human-ensemble-members/resolve";
import { performers as humanEnsemblePerformers } from "../internal/ensemble/human-ensemble/performers";
import { groupApplause } from "../internal/group/groupApplause";
import { groupCrowd } from "../internal/group/groupCrowd";
import { groupManoeuvre } from "../internal/group/groupManoeuvre";
import { groupQueue } from "../internal/group/groupQueue";
import { prepareGroupReaction } from "../internal/group/prepareGroupReaction";
import { groupStation } from "../internal/group/groupStation";
import { groupWave } from "../internal/group/groupWave";

/**
 * Moves many people together: formations, drill manoeuvres, crowds, queues,
 * stadium waves and applause.
 */
export namespace AutoMovieMotionHumanGroup {
  /** Assign the helper and helped roles to the same supported transfer. */
  export const assistedTransfer: IAutoMovieMotionHumanMutual<
    IAutoMovieMotionHumanAssistedTransfer,
    IAutoMovieMotionHumanAssistedTransfer.Role
  > = assistedTransferMutual;

  /**
   * Prepare one role of a supported transfer between two seats.
   *
   * @param context The performer, role, partner and named support sites.
   * @returns The role's prepared body on the shared transfer clock.
   */
  export function assistedTransferBody(
    context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanAssistedTransfer.IRoleParams>,
  ): ReturnType<typeof prepareAssistedTransferRole> {
    return prepareAssistedTransferRole(context);
  }

  /**
   * Be carried by another performer through a shared span.
   *
   * @param context The carried performer and its bearer.
   * @returns The prepared body following the bearer's displayed support.
   */
  export function borne(
    context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanCarried.IBorne>,
  ): ReturnType<typeof humanCarriedBorne> {
    return humanCarriedBorne(context);
  }

  /**
   * Carry another performer through a shared span with the available support.
   *
   * @param context The bearer and carried partner.
   * @returns The prepared bearing role on the shared clock.
   */
  export function bearing(
    context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanCarried.IBearing>,
  ): ReturnType<typeof humanCarriedBearing> {
    return humanCarriedBearing(context);
  }

  /**
   * Track a group's shared focus and perform one brief individual reaction.
   *
   * Sync each actor's action to the same cue. Each actor's seed sets its
   * onset and gesture size. The existing gesture law returns the moving
   * limbs to rest while the gaze continues tracking the focal target.
   *
   * @param context The reacting performer, focus and response.
   * @returns The prepared response with its `reaction` and `reactionSettled` events.
   * @mechanics delegated
   */
  export function reactToCue(
    context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanGroup.IReaction>,
  ): ReturnType<typeof prepareGroupReaction> {
    return prepareGroupReaction(context);
  }

  /**
   * Resolve a group's members: their bodies, roles, places and proficiency.
   *
   * Call it first; every other command here reads its result. For one performer's
   * starting marks use `AutoMovieMotionHumanFrame.formation`.
   *
   * Members come out in index order, and the same input gives the same members.
   * The seed draws attributes, roles and bodies, and changes no count.
   *
   * Modeled on gdx-ai `6726e34`, `fma/Formation.java`.
   *
   * @param input The group: its count, bodies, roles and formation.
   * @param read Reads a guide's place; required by a formation on a guide.
   * @returns The group, or findings if the count, body pool, placement,
   *   distribution or role allocation cannot supply the requested members.
   */
  export function create(
    input: IAutoMovieMotionHumanEnsemble.IInput,
    read?: IAutoMovieMotionHumanFormation.Reader,
  ): ReturnType<typeof humanEnsembleMembersResolve> {
    return humanEnsembleMembersResolve(input, read);
  }

  /**
   * Read a group's members as the performers of a performance.
   *
   * Use it once, when the performance is built. A member drawn as part of a distant
   * population is left out. No refusal; skill and seed change nothing.
   *
   * Modeled on gdx-ai `6726e34`, `fma/FormationMember.java`.
   *
   * @param ensemble The group, from `create`.
   * @returns The performers, in member order.
   */
  export function performers(
    ensemble: IAutoMovieMotionHumanEnsemble.IEnsemble,
  ): IAutoMovieMotionHumanPerformer[] {
    return humanEnsemblePerformers(ensemble);
  }

  /**
   * Read a member's moving place in a formation, for `station` of
   * `AutoMovieMotionHumanBase.travel`.
   *
   * Use it for marches and processions, where a walker fits their steps to a moving
   * place. For a change of formation use `manoeuvre`. Skill and seed change nothing.
   *
   * Modeled on gdx-ai `6726e34`, `fma/Formation.java`: slot locations from the
   * anchor.
   *
   * @param props The group, the member, the formation and its end.
   * @returns The station, or a `participant` finding on `member` without a place
   *   in the formation: give it one; `parameter` on `formation` when the group has
   *   none: pass one.
   */
  export function station(
    props: IAutoMovieMotionHumanGroup.IStationProps,
  ): ReturnType<typeof groupStation> {
    return groupStation(props);
  }

  /**
   * Plan each member's move from one formation to another.
   *
   * Use it for a wheel, a deployment, opening ranks or a free change. Each part
   * gives a member's slot, delay, path, heading and station. No two members cross
   * one point at once. Skill and seed change nothing.
   *
   * Modeled on gdx-ai `6726e34`, `fma/SlotAssignmentStrategy.java`.
   *
   * @param ensemble The group, from `create`.
   * @param props The two formations, the rule, the cue and the gait.
   * @returns The parts in member order, or the finding and any steered
   *   frames prepared before the first persistent overlap.
   */
  export function manoeuvre(
    ensemble: IAutoMovieMotionHumanEnsemble.IEnsemble,
    props: IAutoMovieMotionHumanManoeuvre,
  ): IAutoMovieMotionHumanManoeuvre.IResult {
    return groupManoeuvre(ensemble, props);
  }

  /**
   * Steer members to their goals around one another and fixed obstacles.
   *
   * Use it for milling and walking groups. For members in ranks use `station`
   * or `manoeuvre`. Use each returned frame as a travel station. An authored
   * panic profile adds planar compression and slip damping while steering
   * individual shoulder discs. Persistent proxy overlap refuses travel.
   * Clustered members follow the first member's goals and keep their authored
   * spacing in world axes. Each frame starts at its own member's mark.
   *
   * Skill and attributes set each member's speed and reaction; the seed varies both.
   *
   * Modeled on RVO2 `662cbf7`, `src/RVOSimulator.h`. Source: Helbing, Farkas and
   * Vicsek 2000 (escape panic).
   *
   * @param props The group, goals, gait, window, mood, obstacles and optional
   *   pressure law for panic.
   * @returns The frames and arrivals, or why it cannot be steered: `parameter` on
   *   `goals` without a list for each member, `end` not after `start`, invalid
   *   group membership, or the shared crowd planner's contact refusal. A
   *   persistent overlap retains the frames through the preceding integration knot.
   */
  export function crowd(
    props: IAutoMovieMotionHumanGroup.ICrowd,
  ): IAutoMovieMotionHumanGroup.ICrowdResult {
    return groupCrowd(props);
  }

  /**
   * Advance a queue: the head leaves for the exit and each other member steps up
   * into the place ahead.
   *
   * Use it for ticket lines, boarding and counters. Call it again for the next head.
   * Each move gives its start, path and heading. A follower's cue includes
   * the preceding walk's nominal duration and the authored wait.
   *
   * Modeled on gdx-ai `6726e34`, `fma/BoundedSlotAssignmentStrategy.java`.
   *
   * @param props The group, exit, time and delay.
   * @returns The moves in member order, or a finding for missing members, invalid wait or queue spacing.
   */
  export function queue(
    props: IAutoMovieMotionHumanGroup.IQueue,
  ): ReturnType<typeof groupQueue> {
    return groupQueue(props);
  }

  /**
   * Time a stadium wave: when each seated member rises, peaks and sits.
   *
   * The wave reaches each seat at its projected distance along `direction`
   * divided by `speed`. Seats at or behind `from` rise at `time`. Peak comes
   * halfway through the `width / speed` interval. Use these three marks to
   * cue each member's rise, raised pose and return to its seat.
   *
   * @see {@link https://arxiv.org/abs/cond-mat/0210073 | Farkas, Helbing and Vicsek (2002), stadium wave speed and width}
   *
   * @param props The group, from, direction, time, speed and width.
   * @returns The members' parts in member order, or a `parameter` finding on a nonpositive speed or width.
   */
  export function wave(
    props: IAutoMovieMotionHumanGroup.IWave,
  ): ReturnType<typeof groupWave> {
    return groupWave(props);
  }

  /**
   * Time every member's claps, alone or falling into step.
   *
   * `sync` gives each member its seeded chance of joining the shared 2 Hz
   * beat. The others draw independent rates from 3.6 to 4.4 Hz and start
   * within one clap period. Member zero always starts at `start`. Claps can
   * land on `start` and must precede `end`.
   *
   * @see {@link https://arxiv.org/abs/cond-mat/0006423 | Neda et al. (2000), period doubling in rhythmic applause}
   *
   * @param props The group, window and synchrony.
   * @returns The admitted members' claps and any timing findings.
   */
  export function applause(
    props: IAutoMovieMotionHumanGroup.IApplause,
  ): IAutoMovieResult<
    readonly IAutoMovieMotionHumanGroup.IClaps[],
    IAutoMovieMotionError,
    readonly IAutoMovieMotionHumanGroup.IClaps[] | null
  > {
    return groupApplause(props);
  }
}
