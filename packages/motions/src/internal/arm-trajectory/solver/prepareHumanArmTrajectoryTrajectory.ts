import { AutoMovieEngineHingedArmSwivel } from "@automovie/engine";
import type {
  IAutoMovieHumanLimbGoal,
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieMotionHumanArmClearance,
  IAutoMovieMotionHumanResolveHumanPosture,
  IAutoMoviePose,
  IAutoMovieSeededChainFit,
  IAutoMovieSwivelSeed,
} from "@automovie/interface";

import { preparePosedHumanArmClearance } from "../../arm-clearance/HumanArmClearance";
import { prepareHumanArmAnglesAngles } from "../../arm-placement/prepareHumanArmAnglesAngles";
import type { prepareFitHumanLimb } from "../../arm-pose-planning/prepareFitHumanLimb";
import { captureHumanArmFitInput } from "../../arm-targeting/captureHumanArmFitInput";
import { sameHumanArmFitInput } from "../../arm-targeting/sameHumanArmFitInput";
import { prepareReadHumanLimbSeed } from "../../body-kinematics/prepareReadHumanLimbSeed";
import { withContactWarnings } from "../../partner-contact/withContactWarnings";
import type { IHumanArmTrajectoryProps } from "../IHumanArmTrajectoryProps";
import type { IProblem as IHumanArmTrajectoryProblem } from "../human-arm-trajectory/IProblem";
import type { prepareHumanArmTrajectoryContext } from "../prepareHumanArmTrajectoryContext";
import { HumanArmTrajectoryContactContinuation } from "./HumanArmTrajectoryContactContinuation";
import type {
  IAdmittedHumanArmTrajectory,
} from "./IAdmittedHumanArmTrajectory";
import {
  prepareAdmittedHumanArmTrajectory,
} from "./prepareAdmittedHumanArmTrajectory";

/**
 * The group's trajectory: its trajectories and whether the model admits them;
 * none when the span holds no instant on the hold. A vanished swivel arc
 * starts a fresh fit of that arm at that station. The model then checks
 * the recovered pose and sweeps into and out of it.
 * Parameter props: The planner's readers.
 * Parameter inheritedPace: The original coupled speed limits for a separate trial
 * of one member.
 * Parameter contextOf: The group's prepared body and limb geometry.
 * Parameter certificateOnly: Whether to keep a vanished swivel's refusal for
 * the authored route.
 * Returns: The trajectories in the group's order and the admission; none
 * without a hold instant.
 */
export function prepareHumanArmTrajectoryTrajectory(
  props: IHumanArmTrajectoryProps,
  inheritedPace: ((t: number) => number) | undefined,
  fits: readonly ReturnType<typeof prepareFitHumanLimb>[],
  contextOf: ReturnType<typeof prepareHumanArmTrajectoryContext>,
  certificateOnly: boolean = false,
): IAutoMovieResult<IAdmittedHumanArmTrajectory | undefined, IAutoMovieMotionError, null> {
  const { span, arms } = props;

  // The held site has its own adaptive stations. The entry and return use
  // the arm's own probe travel, with all named events kept on the path.
  const times: readonly number[] = props.waypoints();
  const held: number[] = [];
  times.forEach((t: number, k: number): void => {
    if (t >= span.ready - 1e-9 && t <= span.relax + 1e-9) held.push(k);
  });
  if (held.length === 0) return { success: true, value: undefined };
  // The held arms, by the instant's place in the grid.
  const trajectory: IAutoMovieMotionHumanArmClearance.IArm[][] = [];
  const members: readonly IDeclaredArm[] = arms.map(
    (arm: IDeclaredArm["arm"]): IDeclaredArm => ({
      arm,
      placeArm: preparePosedHumanArmClearance(arm.side),
    }),
  );
  const fit: ReturnType<typeof prepareSolver> = prepareSolver(
    props,
    members,
    fits,
    certificateOnly,
  );

  // The hold continued frame by frame: its first instant continuing the
  // law's own fit of its goal where the law gives its seed (`hold`), or,
  // with no reach before it, the arms the trajectory leaves from (`entered`),
  // else fitted on its own, and every later one continuing the instant
  // before it
  // (interval continuation of the swivel, an arm's
  // one free coordinate on its goal: Tolani, Goswami and Badler 2000,
  // section 3.2.4), so each instant is reached from its neighbour by the
  // continued fit's own bounded step and neither the elbow's side nor the
  // forearm's twist can jump between two frames; a continuation whose
  // admitted arc vanished refits that arm at the affected instant. The reach and the return are
  // the reader's to lay between the rest and these. The full frame-grid
  // admission still checks every displayed instant.
  const problem: IHumanArmTrajectoryProblem = props.problem(times);
  // Each arm's goal at a time, prepared once.
  const goalOf: ((t: number) => IAutoMovieHumanLimbGoal)[] = arms.map(
    (
      _: IHumanArmTrajectoryProps["arms"][number],
      a: number,
    ): ((t: number) => IAutoMovieHumanLimbGoal) => props.aimed(a),
  );
  // What a hold's instant is fitted of: every arm's goal and the base pose.
  function knotOf(k: number): IKnot {
    const t: number = times[k]!;
    const goals: IAutoMovieHumanLimbGoal[] = goalOf.map(
      (goal: (t: number) => IAutoMovieHumanLimbGoal): IAutoMovieHumanLimbGoal =>
        goal(t),
    );
    const pose: IAutoMoviePose = props.at(t).pose;
    return { t, goals, pose, input: captureHumanArmFitInput([goals, pose]) };
  }
  // A hold from the trajectory's start, with no reach before it, starts on the
  // arms the trajectory leaves from; after a reach the reader lays the way to
  // whichever solution the hold's first instant takes, the law's own where
  // it gives that solution's seed.
  // A frame whose goals and posture so far read as the frame before's,
  // where that frame's fit returned the very arms and seeds it continued,
  // takes that fit again without solving: the fit is a function of those
  // inputs and that state, so on them it returns them again, a fixed point
  // every later frame of the same reading keeps. The state is recomputed
  // only where an input changes, as a skeleton updates only its dirty bones
  // (godotengine/godot 7c97c297793ce4711679491d34693a5719a79ebe,
  // `scene/3d/skeleton_3d.cpp`, `Skeleton3D::_make_dirty` and
  // `force_update_all_dirty_bones`, MIT).
  const start: number = held[0]!;
  const enter: ReturnType<typeof prepareEntered> = prepareEntered(
    props,
    members,
    span.ready > span.start + 1e-9,
  );
  let knot: IKnot = knotOf(start);
  const from: IEntered | undefined = enter?.(knot.pose);
  const opening: ReturnType<typeof fit> = fit(knot, from?.near ?? {}, from?.arms);
  if (!opening.success) return opening;
  const warnings: IAutoMovieMotionError[] = [...(opening.warnings ?? [])];
  let previous: ISolved = opening.value;
  trajectory[start] = previous.arms;
  let settled: boolean = false;
  for (const k of held.slice(1)) {
    const next: IKnot = knotOf(k);
    const still: boolean = sameHumanArmFitInput(next.input, knot.input);
    if (settled && still) {
      trajectory[k] = previous.arms;
      continue;
    }
    const observed: ReturnType<typeof fit> = fit(next, previous.near, previous.arms);
    if (!observed.success) return withContactWarnings(observed, { warnings });
    if (observed.warnings !== undefined) warnings.push(...observed.warnings);
    const fitted: ISolved = observed.value;
    settled =
      still &&
      sameHumanArmFitInput(
        captureHumanArmFitInput([fitted.arms, fitted.near]),
        captureHumanArmFitInput([previous.arms, previous.near]),
      );
    previous = fitted;
    knot = next;
    trajectory[k] = previous.arms;
  }
  const read: IAdmittedHumanArmTrajectory =
    prepareAdmittedHumanArmTrajectory(
      problem,
      arms.map(
        (
          _: IHumanArmTrajectoryProps["arms"][number],
          a: number,
        ): (IAutoMovieMotionHumanArmClearance.IArm | undefined)[] =>
          times.map(
            (
              _: number,
              k: number,
            ): IAutoMovieMotionHumanArmClearance.IArm | undefined =>
              trajectory[k]?.[a],
          ),
      ),
      props.tempo,
      inheritedPace,
      contextOf,
    );
  return withContactWarnings({ success: true, value: HumanArmTrajectoryContactContinuation(held, read, props.tempo) }, { warnings });
}

/**
 * The arms an instant's fit laid, the seeds it reports for each and the pose
 * they stand in.
 */
interface ISolved {
  /**
   * Each arm's clinical triples, in the group's order.
   */
  arms: IAutoMovieMotionHumanArmClearance.IArm[];

  /**
   * Each fitted arm's seed, refined to the cold sweep's resolution.
   */
  near: IAutoMovieMotionHumanResolveHumanPosture.INear;

  /**
   * The pose with every arm fitted.
   */
  pose: IAutoMoviePose;
}

/**
 * What one hold instant is fitted on.
 */
interface IKnot {
  /**
   * The instant's time, seconds.
   */
  t: number;

  /**
   * Each arm's goal, in the group's order.
   */
  goals: readonly IAutoMovieHumanLimbGoal[];

  /**
   * The base pose, the group's arms left out.
   */
  pose: IAutoMoviePose;

  /**
   * The captured goal and base data.
   */
  input: ReturnType<typeof captureHumanArmFitInput>;
}

/**
 * One arm of the group as its fit reads it: its place in the group and its side.
 */
interface IFitted {
  place: number;
  left: boolean;
  angles: ReturnType<typeof prepareHumanArmAnglesAngles>;
  fit: ReturnType<typeof prepareFitHumanLimb>;
  placeArm: ReturnType<typeof preparePosedHumanArmClearance>;
}

/**
 * The posture solve of every arm's goal at an instant, continued from (or
 * placed at) the seeds given.
 */
function prepareSolver(
  props: IHumanArmTrajectoryProps,
  members: readonly IDeclaredArm[],
  fits: readonly ReturnType<typeof prepareFitHumanLimb>[],
  certificateOnly: boolean,
): (
  knot: IKnot,
  near: IAutoMovieMotionHumanResolveHumanPosture.INear,
  before?: readonly IAutoMovieMotionHumanArmClearance.IArm[],
) => IAutoMovieResult<ISolved, IAutoMovieMotionError, null> {
  const arms: readonly IFitted[] = members.map(
    (
      { arm, placeArm }: IDeclaredArm,
      place: number,
    ): IFitted => ({
      place,
      left: arm.side === "left",
      angles: prepareHumanArmAnglesAngles(arm.side),
      placeArm,
      fit: fits[place]!,
    }),
  );
  // An arm that rides another is fitted after it, on the pose it placed.
  const order: readonly IFitted[] = [...arms].sort(
    (p: IFitted, q: IFitted): number =>
      Number(props.arms[p.place]!.on !== undefined) -
        Number(props.arms[q.place]!.on !== undefined) || p.place - q.place,
  );
  return (
    knot: IKnot,
    near: IAutoMovieMotionHumanResolveHumanPosture.INear,
    before?: readonly IAutoMovieMotionHumanArmClearance.IArm[],
  ): IAutoMovieResult<ISolved, IAutoMovieMotionError, null> => {
    const warnings: IAutoMovieMotionError[] = [];
    // Each arm alone on the base the planner already solved, the rest of
    // the body as it stands: one two-bone fit per arm, no posture solve.
    // The base holds the planned arms at rest, and a fit reads the pose it
    // is given for what it continues: the forearm's twist has two solutions
    // and takes the one nearer the pose's own (`solveDistalTwist`), the
    // wrist the one nearer its held angles. Fitted on the resting arm, each
    // instant chose alone and consecutive instants took different solutions
    // (a forearm twist of +41 then -41 degrees at one hand place). So the
    // arms the instant before are posed in first, and the fit continues
    // them.
    let pose: IAutoMoviePose = knot.pose;
    if (before !== undefined)
      for (const arm of arms) pose = arm.placeArm(pose, before[arm.place]!);
    let next: IAutoMovieMotionHumanResolveHumanPosture.INear = {};
    for (const arm of order) {
      const last: Near | undefined = arm.left ? near.leftArm : near.rightArm;
      // The fit itself, not `fitHumanLimb`'s independent
      // copy of it: the trajectory only reads the pose it returns and spreads its
      // seed, and a fit leaves its input pose's records as they are.
      const goal: IAutoMovieHumanLimbGoal = knot.goals[arm.place]!;
      let continued: Near | undefined = last;
      let observed: ReturnType<typeof arm.fit> = arm.fit(pose, goal, ["left", "right"], undefined, last);
      if (!observed.success && !certificateOnly && last !== undefined &&
          observed.errors.every((error: IAutoMovieMotionError): boolean =>
            error.kind === "reach" && error.axis === "rotation" &&
            error.value === (arm.left ? "leftArm" : "rightArm"))) {
        // Keep the placed base and preceding arm. A different elbow path
        // still has to pass both joins at the trajectory certificate.
        if (observed.warnings !== undefined) warnings.push(...observed.warnings);
        continued = undefined;
        observed = arm.fit(pose, goal, ["left", "right"]);
      }
      if (!observed.success) return withContactWarnings(observed, { warnings });
      if (observed.warnings !== undefined) warnings.push(...observed.warnings);
      const fitted: IAutoMovieSeededChainFit = observed.value;
      pose = fitted.pose;

      // Refined to the cold sweep's own resolution, so a continued fit
      // resolves its swivel as finely as a cold one.
      // A fit that names no seed (another candidate won) leaves the last one,
      // so the next instant still continues rather than sweeping afresh.
      const seed: Near | undefined =
        fitted.seed !== undefined && fitted.seed !== null
          ? {
              ...fitted.seed,
              tolerance: AutoMovieEngineHingedArmSwivel.RESOLUTION,
            }
          : continued;
      if (seed !== undefined)
        next = arm.left
          ? { ...next, leftArm: seed }
          : { ...next, rightArm: seed };
    }
    const placed: IAutoMoviePose = pose;
    return withContactWarnings({ success: true, value: {
      arms: arms.map((arm: IFitted): IAutoMovieMotionHumanArmClearance.IArm =>
        arm.angles(placed),
      ),
      near: next,
      pose: placed,
    } }, { warnings });
  };
}

/**
 * A limb's seed as a continued fit takes it.
 */
type Near = NonNullable<
  IAutoMovieMotionHumanResolveHumanPosture.INear["leftArm"]
>;

/**
 * One arm of the group and its reader of the seed its rest shows, where the
 * hold has no reach before it.
 */
interface IDeclaredArm {
  arm: IHumanArmTrajectoryProps["arms"][number];
  placeArm: ReturnType<typeof preparePosedHumanArmClearance>;
}

interface IMember extends IDeclaredArm {
  seed?: ReturnType<typeof prepareReadHumanLimbSeed>;
}

/**
 * What a hold's first instant continues: the seeds of its arms' fits, and the
 * arms posed in first where they stand on the trajectory's own arms.
 */
interface IEntered {
  /**
   * Each continued arm's seed.
   */
  near: IAutoMovieMotionHumanResolveHumanPosture.INear;

  /**
   * The arms posed in before the fit, in the group's order; none when absent.
   */
  arms?: readonly IAutoMovieMotionHumanArmClearance.IArm[];
}

/**
 * What a hold's first instant continues. An arm whose law gives the seed of its
 * own fit of the hold's first goal (`hold`, the grasp the law chose) continues
 * that fit, one model between the law's search and its trajectory. With no reach
 * before the hold (the hold from the trajectory's start), an arm continues the arm
 * the trajectory leaves from: its rest posed on the base the planner solved at that
 * instant, and the swivel and branch it shows there (`readHumanLimbSeed`, in
 * closed form), the solution of its goal nearest the arm shown, which a plan
 * starts from (its displayed entry), rather than a cold fit's, which may place
 * the same hand with the elbow elsewhere: with no reach between them that
 * difference is a step. After a reach, an arm with no seed of its law's is
 * fitted on its own, the reader laying the way to it.
 * Returns: The continuation's reader, at the hold's first instant's base pose;
 * none where every arm is fitted on its own.
 */
function prepareEntered(
  props: IHumanArmTrajectoryProps,
  arms: readonly IDeclaredArm[],
  reached: boolean,
): ((base: IAutoMoviePose) => IEntered) | undefined {
  if (
    reached &&
    props.arms.every(
      (arm: IHumanArmTrajectoryProps["arms"][number]): boolean =>
        arm.hold === undefined,
    )
  )
    return undefined;
  const rests: IAutoMovieMotionHumanArmClearance.IArm[] = props.arms.map(
    (
      arm: IHumanArmTrajectoryProps["arms"][number],
    ): IAutoMovieMotionHumanArmClearance.IArm => arm.rest,
  );
  const members: readonly IMember[] = arms.map(
    ({ arm, placeArm }: IDeclaredArm): IMember => ({
      arm,
      placeArm,
      ...(reached
        ? {}
        : {
            seed: prepareReadHumanLimbSeed(
              props.body,
              arm.side === "left" ? "leftArm" : "rightArm",
            ),
          }),
    }),
  );
  return (base: IAutoMoviePose): IEntered => {
    let pose: IAutoMoviePose = base;
    if (!reached)
      for (const { arm, placeArm } of members) pose = placeArm(pose, arm.rest);
    let near: IAutoMovieMotionHumanResolveHumanPosture.INear = {};
    for (const { arm, seed: read } of members) {
      const left: boolean = arm.side === "left";
      const seed: IAutoMovieSwivelSeed | null =
        arm.hold ?? (read === undefined ? null : read(pose));
      if (seed !== null) {
        const refined: Near = {
          ...seed,
          tolerance: AutoMovieEngineHingedArmSwivel.RESOLUTION,
        };
        near = left
          ? { ...near, leftArm: refined }
          : { ...near, rightArm: refined };
      }
    }
    return reached ? { near } : { near, arms: rests };
  };
}
