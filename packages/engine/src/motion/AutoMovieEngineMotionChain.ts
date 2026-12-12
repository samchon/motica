import { admitKernelResult } from "../internal/validation-shared/admitKernelResult";
import type { IAutoMovieEngineKernelError } from "./IAutoMovieEngineKernelError";
import type {
  IAutoMovieResult,
  IAutoMovieJointAxes,
  IAutoMovieJointLimitRotation,
  IAutoMovieMotionChain,
  IAutoMovieQuaternion,
} from "@automovie/interface";

import { prepareChainCrack } from "../internal/chain-wave/prepareChainCrack";
import { AIM_ITERATIONS as INTERNAL_AIM_ITERATIONS } from "../internal/motion-chain/AIM_ITERATIONS";
import { AIM_READ as INTERNAL_AIM_READ } from "../internal/motion-chain/AIM_READ";
import { AIM_TOLERANCE as INTERNAL_AIM_TOLERANCE } from "../internal/motion-chain/AIM_TOLERANCE";
import { REACH_TOLERANCE as INTERNAL_REACH_TOLERANCE } from "../internal/motion-chain/REACH_TOLERANCE";
import { chainAlongCurve } from "../internal/motion-chain/chainAlongCurve";
import { chainHinges } from "../internal/motion-chain/chainHinges";
import { chainPrepareAim } from "../internal/motion-chain/chainPrepareAim";
import { chainPrepareReach } from "../internal/motion-chain/chainPrepareReach";
import { chainPrepareReachAttitude } from "../internal/motion-chain/chainPrepareReachAttitude";
import { chainWave } from "../internal/motion-chain/chainWave";
import { prepareProject } from "../internal/motion-chain/prepareProject";
import type { IAutoMovieEngineMotionChainAlong } from "./IAutoMovieEngineMotionChainAlong";
import type { IAutoMovieEngineMotionChainCrack } from "./IAutoMovieEngineMotionChainCrack";
import type { IAutoMovieEngineMotionChainHinges } from "./IAutoMovieEngineMotionChainHinges";
import type { IAutoMovieEngineMotionChainWave } from "./IAutoMovieEngineMotionChainWave";

/**
 * Solves an articulated chain of any rig against a goal: aiming it, so an axis
 * fixed in its tip points at a world target (a head at a sound, a crane's jib
 * at a load, a turret at a mark), or reaching with it, so a point fixed in its
 * tip arrives at a world target (a foot on a step, a forehead on a partner's, a
 * hook on a load).
 *
 * Every solve starts from the given articulations, holds every link within its
 * limit at every step, carries no state between calls and runs a fixed budget
 * in a fixed link order, so the same inputs give the same rotations. No solve
 * stretches a link, moves the root or lays a chain straight toward a target it
 * cannot reach: what the limits or the chain's length leave is returned as a
 * residual, for the caller to accept or refuse.
 */
export namespace AutoMovieEngineMotionChain {
  /**
   * Prepare the projection of a link's local rotation into its authored
   * range. A rotation already within that range is returned by reference.
   *
   * @param limit The link's rotation limits.
   * @param axes The axes of the link's rest-frame chart.
   * @returns The projection of each requested local rotation.
   */
  export function prepareProjectRotation(
    limit: IAutoMovieJointLimitRotation,
    axes: IAutoMovieJointAxes,
  ): (rotation: IAutoMovieQuaternion) => IAutoMovieQuaternion {
    return prepareProject(limit, axes);
  }

  /** The pass budget for a joint-limited aim fitted at a key. */
  export const AIM_ITERATIONS: number = INTERNAL_AIM_ITERATIONS;

  /** The residual, degrees, at which a key fit stops. */
  export const AIM_TOLERANCE: number = INTERNAL_AIM_TOLERANCE;

  /**
   * The default aim budget for a moving target: one weighted pass, skipped
   * when the chain already points within the film's angular refinement.
   */
  export const AIM_READ: IAutoMovieMotionChain.ISolver = INTERNAL_AIM_READ;

  /**
   * The residual of a two-link or one-link reach, metres, at or below which an
   * asked attitude is kept: a tenth of a millimetre, far under any contact a
   * caller tests.
   */
  export const REACH_TOLERANCE: number = INTERNAL_REACH_TOLERANCE;

  /** Fixed aim geometry, with one optional weight in [0, 1] per link. */
  export type IAimSource = Pick<
    IAutoMovieMotionChain.IAim,
    "chain" | "axis" | "offset" | "solver" | "weights"
  >;

  /**
   * Prepares the turning of a chain so an axis fixed in its tip points at a
   * world target.
   *
   * The default `AIM_READ` budget makes one weighted pass from root to tip.
   * Each link turns by its share of the remaining angular correction about
   * its own pivot, then projects onto its limit. The next link sees that
   * projected turn. When weights are omitted, a link takes its fraction of
   * the remaining links' summed swing reach. Explicit weights force one pass
   * and zero preserves the supplied articulation. Each pivot aims the full
   * offset ray. A pivot whose target sphere cannot meet that ray contributes
   * no turn.
   *
   * A budget above one, without explicit weights, fits a key with repeated
   * reach-weighted passes. A terminal link constrained in the required
   * direction can leave a residual after one pass, even when an earlier
   * link could turn farther. A key can request `AIM_ITERATIONS` and
   * `AIM_TOLERANCE` to redistribute that turn. Passes stop at the budget or
   * the given angular tolerance. When the aim points straight away from its
   * target, the part of `up` across the aim chooses the side of the turn.
   *
   * Limits use clinical boxes on the link's axes or swing-twist projection
   * about its twist axis. A clinical limit's `abductionFlexed` and
   * `twistFlexed` ceilings and `swingTwist` region are not read. Use a swing-twist limit to admit a
   * swing-twist region.
   *
   * Use it when an axis must point along a direction: eyes, a head and spine at
   * a sound, a lamp, a jib, a muzzle held in a hand through `offset`. To bring
   * a tip's point onto a goal point, use `reach`. It reads no seed and no
   * clock: the same props give the same rotations. A residual above zero is not
   * an error; it reports how far the limits stopped the chain short.
   *
   * @param props The chain, aimed axis, offset and budget or joint weights.
   * @returns The reader of the articulations, the parent's frame, the target and
   *   the antiparallel axis: each link's articulation within its limit, and the
   *   residual angle, degrees.
   * @throws {RangeError} When the chain is empty or its articulations are not
   *   one per link (fix: give one base articulation per link, root to tip);
   *   when the budget is not a whole number of passes from 1 or its tolerance
   *   is negative (fix: give at least one pass and a tolerance from 0); when
   *   a weight is missing for a link or outside [0, 1]; when the target lies
   *   at the aimed axis's origin (fix: aim at a point away from
   *   the axis's origin); or when an antiparallel turn's `up` lies along the
   *   aimed axis (fix: give an `up` across the aimed axis).
   */
  export function prepareAim(
    props: IAimSource,
  ): (goal: IAimGoal) => IAutoMovieMotionChain.IAimResult {
    return chainPrepareAim(props);
  }

  /** One aim's articulations, parent frame, target and antiparallel axis. */
  export type IAimGoal = Pick<
    IAutoMovieMotionChain.IAim,
    "base" | "parent" | "target"
  > &
    Partial<Pick<IAutoMovieMotionChain.IAim, "up">>;

  /**
   * Prepares the turning of a chain so a point fixed in its tip arrives at a
   * world target, and its tip takes an asked attitude when the point still
   * arrives with it.
   *
   * `twoBone` is the closed form by the law of cosines (as Unity's
   * `SolveTwoBoneIK` and Godot's `TwoBoneIK3D` construct it): the middle joint
   * is placed where both links' lengths meet, in the plane through the root
   * joint, the target and the pole (or the side the posture so far bends to),
   * each link is turned onto its placed segment by the least rotation, and each
   * is projected onto its limit. When the second link is a hinge (a clinical
   * limit with flexion only), the first link is also rolled about its own
   * segment so the hinge's axis stands normal to the bend plane, trying both
   * normals and keeping the one that reaches nearer, so a knee or an elbow
   * bends about its own axis and within its range. `fabrik` alternates a
   * backward pass that lays the segments from the target toward the root, each
   * within the next link's swing reach of the segment after it, with a forward
   * pass that turns each link, root to tip, toward the laid points and projects
   * it onto its exact limit (Aristidou and Lasenby 2011, with the per-step
   * bound of Godot's `FABRIK3D` and its cone limitation, here for every limit
   * variant and its twist); a pole starts its first backward pass on the pole's
   * side. `ccd` turns each link, tip to root, so the point lies on the line
   * from the link's origin to the target, and projects it (Godot's `CCDIK3D`).
   * Both iterative solvers stop at the budget or once the residual is under its
   * tolerance. A chain lying straight along the line to a nearer target has no
   * plane to bend in: `fabrik` bends it toward a pole when one is given, and
   * otherwise either solver leaves it, with its residual. For a target the
   * limits cannot meet, `ccd` drives each link to its limit toward the target,
   * while `fabrik` returns where its passes settle, which can miss by more than
   * the limits require; a caller that reports how far short a chain falls reads
   * it from `ccd`.
   *
   * A target farther from the root joint than the chain's summed segment
   * lengths, or for `twoBone` nearer than the folded chain reaches, is not
   * reached for: the posture so far is returned, held within its limits, with
   * its residual, and `twoBone` reports the reachable `span` for the caller's
   * refusal. With `rotation`, the chain short of the tip first brings the tip's
   * origin to where the asked attitude puts it, and the tip takes that attitude
   * within its limit; when the point then misses by more than the tolerance
   * (`REACH_TOLERANCE` for the closed forms), the point is solved alone and the
   * result reports the attitude's miss as `turn`.
   *
   * Use it when a point must arrive somewhere: a foot on a step, a forehead, a
   * crown or a chin on a partner, a hook on a load. To point an axis, use
   * `aim`. Choose `twoBone` for a two-link limb, `fabrik` for a chain that
   * bends along its length (a spine, a neck, a tail, a three-link leg) and
   * `ccd` for a chain of hinges. FABRIK spreads the motion over the links by
   * geometry, not by each link's range: a spine that must share a lean by range
   * shares is the trunk owner's. It reads no seed and no clock: the same props
   * give the same rotations.
   *
   * @param props The chain, the point and the solver.
   * @returns The reader of the articulations, the parent's frame, the target,
   *   the attitude and the pole: each link's articulation within its limit, the
   *   residual in metres, the attitude's miss in degrees when one was asked, and
   *   the reachable span for `twoBone`.
   * @throws {RangeError} When the chain is empty or its articulations are not
   *   one per link (fix: give one base articulation per link, root to tip);
   *   when `twoBone` is given a chain of other than two links (fix: give two
   *   links, or use `fabrik` or `ccd`); when an iterative budget is not a whole
   *   number of passes from 1 or its tolerance is negative (fix: give at least
   *   one pass and a tolerance from 0); when a `twoBone` link has no length
   *   (fix: give each link a segment, the second ending at the point); or when
   *   `twoBone` cannot name its bend plane, because the pole lies on the line
   *   from the root joint to the target or, with no pole, the chain is straight
   *   along it (fix: give a pole off that line).
   */
  export function prepareReach(
    props: Pick<IAutoMovieMotionChain.IReach, "chain" | "point" | "solver">,
  ): (goal: IReachGoal) => IAutoMovieMotionChain.IReachResult {
    return chainPrepareReach(props);
  }

  /**
   * Prepare a reach whose tip always takes the asked attitude.
   *
   * It runs the attitude step of {@link prepareReach} alone: the chain short
   * of the tip brings the tip's origin to where the attitude puts it, and the
   * tip takes the attitude within its limit. The result is returned as is,
   * with its residual and `turn`; a miss is not replaced by a free solve, so a
   * caller holding its own free result compares the two itself.
   *
   * @param props The chain, the point and the solver.
   * @returns The reader of the articulations, the parent's frame, the target,
   *   the attitude and the pole.
   * @throws {RangeError} As {@link prepareReach}.
   */
  export function prepareReachAttitude(
    props: Pick<IAutoMovieMotionChain.IReach, "chain" | "point" | "solver">,
  ): (
    goal: IReachGoal & { rotation: IAutoMovieQuaternion },
  ) => IAutoMovieMotionChain.IReachResult {
    return chainPrepareReachAttitude(props);
  }

  /** One reach's articulations, parent frame, target, attitude and pole. */
  export type IReachGoal = Pick<
    IAutoMovieMotionChain.IReach,
    "base" | "parent" | "target" | "rotation" | "pole"
  >;

  /**
   * Place link frames at fixed arc distances behind the head.
   *
   * A frame starts at its leading point and turns the path frame so +Z runs
   * from its trailing point to its leading point. Lengths and gaps are arc
   * distances in metres. A bend can shorten the chord. The last gap is ignored.
   * Supply pure `head(t)` in metres at film seconds and optional `twist(s)` in
   * degrees at the leading point's path distance. Closed paths wrap both
   * stations, including the argument to `twist`.
   *
   * Preparation accumulates offsets in linear time without sampling the path.
   * A read takes at most two path samples per link and reuses the sample
   * where consecutive links meet.
   *
   * @returns The timed chain, or a refusal for empty links, invalid spans or
   *   gaps, insufficient path length, or a single link spanning a closed lap.
   * @throws {RangeError} At a read for a nonfinite head or twist, a head outside
   *   `[length, path.length]` on an open path, or coincident chord endpoints.
   */
  export function alongCurve(
    props: IAutoMovieEngineMotionChainAlong.IProps,
  ): IAutoMovieResult<
    IAutoMovieEngineMotionChainAlong.ILaid,
    IAutoMovieEngineKernelError<IAutoMovieEngineMotionChainAlong.RefusalKind>,
    null
  > {
    return admitKernelResult(chainAlongCurve(props));
  }

  /**
   * Prepare a travelling planar loop on a finite tapered cord.
   *
   * The nominal axis is local +Z and the loop rises in local +Y. The
   * centreline follows the inextensible travelling-loop profile, translated
   * to keep its material root at the origin. The leading-order thin,
   * slowly tapered model holds the loop scale fixed and increases the crest
   * speed inversely with the local radius.
   *
   * The visual crack cue marks the crest's arrival at the finite tip. It
   * represents no acoustic calculation, collision response or recoil.
   * Reads outside the release-to-arrival interval hold the closer end at
   * rest. The arrival itself retains the incoming velocity. Station reads
   * clamp to the finite cord. Preparation, time selection and each station
   * read take constant time.
   *
   * @param props The cord's length, loop scale, linear taper and release.
   * @returns The prepared pulse or a typed domain refusal.
   * @see {@link https://doi.org/10.1103/PhysRevLett.88.244301 | Goriely and McMillen's travelling loop and taper asymptotics}
   */
  export function crack(
    props: IAutoMovieEngineMotionChainCrack,
  ): IAutoMovieResult<
    IAutoMovieEngineMotionChainCrack.IPrepared,
    IAutoMovieEngineKernelError<IAutoMovieEngineMotionChainCrack.RefusalKind>,
    null
  > {
    return admitKernelResult(prepareChainCrack(props));
  }

  /**
   * Prepares a travelling wave in the chain's own frame.
   *
   * The signed phase speed is `wavelength * frequency` in metres per second.
   * Positive speed travels from head to tail. The head starts at the origin.
   *
   * Transverse waves read the envelope once at every rest endpoint, including
   * the tail. Give finite nonnegative amplitudes and zero at the head. Link
   * frames follow the chords between laterally displaced endpoints.
   * Serpenoid waves preserve link lengths and sample heading at rest arc
   * midpoints. A zero-duty peristaltic preview keeps the chain straight.
   * Each link reads phase at its rest midpoint. It rests at whole turns and
   * reaches maximum shortening at half turns. Zero strain gives a straight
   * resting chain for any admitted duty.
   *
   * A positive peristaltic duty keeps the shortened material points fixed
   * over that share of each cycle and advances the chain along +Z for a
   * head-to-tail wave. Its frames include that travel in the initial chain
   * frame. Other waves have zero advance and a fixed head.
   *
   * Preparation and each read take linear time in the number of links.
   */
  export function wave(
    wave: IAutoMovieEngineMotionChainWave,
  ): IAutoMovieResult<
    IAutoMovieEngineMotionChainWave.IPrepared,
    IAutoMovieEngineKernelError<IAutoMovieEngineMotionChainWave.RefusalKind>,
    null
  > {
    return admitKernelResult(chainWave(wave));
  }

  /**
   * Plays a bending wave on a rig's chain of hinges, as a fish's or a snake's
   * lowered archetype carries its body.
   *
   * The wave is prepared once, as {@link wave} prepares it. Its links turn about
   * one normal, `+Z × plane`, so each hinge turned about that normal takes the
   * turn between the links on either side of it, and the root takes the first
   * link's turn about the chain's head, which stays where it rests. At rest the
   * hinges lie on the root's `-Z` line, their height along the normal free, at
   * the stations of the wave's links: the head lies the first link's length
   * ahead of the first hinge, and the last link runs behind the last hinge to
   * the tail. A transverse wave's chords stretch (`stretch`) while hinges keep
   * their links' lengths, so its hinges take its turns and its tail lies short
   * of its stations by that stretch; a serpenoid wave keeps every length.
   *
   * Each hinge's travel over the whole wave is the wave's own turn range
   * (`turns`), checked against the hinge's range here so that no read leaves
   * it. Preparation reads the rig's rest once; a read takes linear time in the
   * links.
   *
   * @param props The rig, its hinges head to tail, and the bending wave.
   * @returns The prepared wave, each hinge's travel range and the pose reader,
   *   or a refusal: the wave's own; `links` for a hinge count other than one
   *   fewer than the links or a rest gap off the wave's link; `hinge` for a
   *   link that is not a free revolute or continuous hinge riding the one
   *   ahead (the first riding the root), one off the `-Z` line, one turning
   *   about another axis, or one whose range the wave's turn leaves.
   * @throws {RangeError} When the rig is not an admissible tree, as
   *   `AutoMovieEngineKinematics.prepareArticulatedRig` refuses it.
   */
  export function hinges<Link extends string>(
    props: IAutoMovieEngineMotionChainHinges<Link>,
  ): IAutoMovieResult<
    IAutoMovieEngineMotionChainHinges.IPrepared<Link>,
    IAutoMovieEngineKernelError<IAutoMovieEngineMotionChainHinges.RefusalKind>,
    null
  > {
    return admitKernelResult(chainHinges(props));
  }
}
