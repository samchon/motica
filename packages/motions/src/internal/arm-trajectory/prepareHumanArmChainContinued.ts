import {
  AutoMovieEngineHingedArmSwivel,
  AutoMovieEngineKeyframeSearch,
} from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieMotionHumanArmAngles,
  IAutoMovieMotionHumanArmClearance,
  IAutoMovieMotionHumanArmTrajectory,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanResolveHumanPosture,
  IAutoMovieSwivelSeed,
} from "@automovie/interface";

import { prepareHumanArmPlayed } from "../arm-contact-playback/prepareHumanArmPlayed";
import { prepareHumanArmPlayedWritten } from "../arm-contact-playback/prepareHumanArmPlayedWritten";
import { prepareHumanArmAnglesAngles } from "../arm-placement/prepareHumanArmAnglesAngles";
import { captureHumanArmFitInput } from "../arm-targeting/captureHumanArmFitInput";
import { sameHumanArmFitInput } from "../arm-targeting/sameHumanArmFitInput";
import { prepareResolveHumanPosture } from "../body-kinematics/prepareResolveHumanPosture";
import type { TrajectoryHumanElbowPathLimb } from "../walk-tempo/TrajectoryHumanElbowPathLimb";
import { prepareTrajectoryHumanElbowPathSeed } from "../walk-tempo/prepareTrajectoryHumanElbowPathSeed";
import { trajectoryHumanElbowPathLaid } from "../walk-tempo/trajectoryHumanElbowPathLaid";
import { HUMAN_ARM_TRAJECTORY_STEP } from "./HUMAN_ARM_TRAJECTORY_STEP";
import type { HumanArmChainReader } from "./HumanArmChainReader";
import { prepareHumanArmChainBlend } from "./prepareHumanArmChainBlend";

/*
 * A law's arm goals fitted along the action's trajectory, each instant's fit
 * continuing the swivel and the branch the trajectory chose before it.
 */

/**
 * The posture at a second with its arm goals solved along the trajectory and
 * written as joints.
 *
 * A goal fitted alone at each second takes the best of the arm's swivels for
 * that second, and where two swivels trade places the arm jumps between two
 * seconds a frame apart (a bending free arm's elbow moved 0.2 m between the
 * descent's shares 0.7475 and 0.7474). The trajectory is therefore fitted on the
 * planner's frame grid from the action's start, each instant continuing the
 * swivel, the branch and the arms the instant before chose
 * (`IAutoMovieSwivelNear`), the per-frame coherence a game's IK keeps. A
 * continued fit holds its hand on the goal and moves the swivel at most one
 * articulation step from its seed (`hingedSwivelNear`), so the elbow follows
 * its hint smoothly and never across a ridge of the room. Where the arc of
 * swivels that takes the hand's turn vanishes on that path while another
 * path takes it, the arm's change of path over the stretch about the instant
 * is planned by the trajectory planner (`trajectoryHumanElbowPath`) rather than
 * jumped between two instants. The trajectory is plan
 * data: every instant is fitted once, in order, when the trajectory is made, and
 * a second reads its arms off the two instants about it, blended joint by
 * joint (`blendHumanJoint`), with no fit of its own; so a second's arms do
 * not depend on the order the seconds are read in.
 * Parameter body: The body.
 * Parameter end: The action's end, seconds.
 * Parameter posture: The law's posture at a second, its arms as goals.
 * Parameter sides: The arms to fit along the trajectory.
 * Parameter playback: Write the prepared arms and digits on a goal-free base
 * over the whole span when `angles`; otherwise write only active goals.
 * Parameter knots: Seconds whose goal must be met exactly, such as a key
 * press's deepest instant; each becomes an instant of the grid. None when
 * absent.
 * Returns: The posture at a second, those arms written as joints with their
 * goals removed; given the law's posture at that second already read, that
 * posture is the one written.
 */
export function prepareHumanArmChainContinued(
  body: IAutoMovieMotionHumanBody,
  end: number,
  posture: (t: number) => IAutoMovieMotionHumanPosture,
  sides: readonly AutoMovieHumanSide[] = ["left", "right"],
  playback?: "angles",
  knots: readonly number[] = [],
): IAutoMovieResult<HumanArmChainReader, IAutoMovieMotionError, null> {
  const step: number = HUMAN_ARM_TRAJECTORY_STEP;
  const chained: readonly IChained[] = sides.map(
    (side: AutoMovieHumanSide): IChained => ({
      left: side === "left",
      angles: prepareHumanArmAnglesAngles(side),
      written: prepareHumanArmPlayedWritten(side),
      blend: prepareHumanArmChainBlend(body, side),
    }),
  );
  const resolve: ReturnType<typeof prepareResolveHumanPosture> =
    prepareResolveHumanPosture(body);
  const leftSeed: ReturnType<typeof prepareTrajectoryHumanElbowPathSeed> =
    prepareTrajectoryHumanElbowPathSeed(body, "leftArm");
  const rightSeed: ReturnType<typeof prepareTrajectoryHumanElbowPathSeed> =
    prepareTrajectoryHumanElbowPathSeed(body, "rightArm");
  const leftWritten: ReturnType<typeof prepareHumanArmPlayedWritten> =
    prepareHumanArmPlayedWritten("left");
  const rightWritten: ReturnType<typeof prepareHumanArmPlayedWritten> =
    prepareHumanArmPlayedWritten("right");

  // The grid's instants: the frames from the start, the knots and the
  // action's end. A knot between two frames would otherwise be met only by
  // the blend of their joints, which cuts a sharp goal short, as trajopt
  // imposes a pose term at a timestep (`humanArmTrajectoryGrid`).
  const times: number[] = [];
  for (let k: number = 0; k * step < end - 1e-9; ++k) times.push(k * step);
  times.push(end);
  for (const knot of knots)
    if (
      knot > 0 &&
      times.every((t: number): boolean => Math.abs(t - knot) > 1e-9)
    )
      times.push(knot);
  times.sort((a: number, b: number): number => a - b);
  while (times.at(-1)! > end) times.pop();
  const after: (t: number) => number =
    AutoMovieEngineKeyframeSearch.prepareFirstAfter(
      times.length,
      (k: number): number => times[k]!,
    );

  // An instant's goals fitted continuing the seeds given: the arms the fit
  // chose and their seeds; a fit that names no seed leaves the one it
  // continued. A released arm supplies its actual unforced endpoint
  // angles for the preceding interpolation without supplying an IK seed.
  function fit(
    goaled: IAutoMovieMotionHumanPosture,
    near: IAutoMovieMotionHumanResolveHumanPosture.INear,
  ): IInstant {
    const solved: IAutoMovieMotionHumanResolveHumanPosture.ISeeded =
      resolve(goaled, { near });
    let left: IAutoMovieMotionHumanArmAngles.IAngles | undefined;
    let right: IAutoMovieMotionHumanArmAngles.IAngles | undefined;
    let next: IAutoMovieMotionHumanResolveHumanPosture.INear = { ...near };
    for (const arm of chained)
      if (arm.left) {
        left = arm.angles(solved.pose);
        if (goaled.limbs.leftArm !== undefined && solved.seeds.leftArm)
          next = {
            ...next,
            leftArm: {
              ...solved.seeds.leftArm,
              tolerance: AutoMovieEngineHingedArmSwivel.RESOLUTION,
            },
          };
      } else {
        right = arm.angles(solved.pose);
        if (goaled.limbs.rightArm !== undefined && solved.seeds.rightArm)
          next = {
            ...next,
            rightArm: {
              ...solved.seeds.rightArm,
              tolerance: AutoMovieEngineHingedArmSwivel.RESOLUTION,
            },
          };
      }
    return { left, right, near: next, input: undefined, admission: solved.admission };
  }
  // An instant whose posture, goals included, is the one before it keeps
  // that instant's fit: the refinement a continued fit runs never returns
  // its seed exactly (the golden-section search's last probes, within the
  // swivel's resolution of the optimum: Kiefer 1953), so re-fitting an
  // unchanged goal stepped a held arm between two swivels a resolution
  // apart every frame (the overhead stretch's hold, 0.0004 degrees each
  // way). An IK seeded by the frame before solves nothing for a target
  // that has not moved, so a hold stays still.
  // Every instant is fitted here, in order from the start, so a second
  // read after is a closed-form blend of the two instants about it.
  // Where a continued arm's admitted arc vanishes while another elbow path
  // takes the hand's turn, its change of path is planned and the stretch's
  // instants take the planned arm, the other arms fitted on it
  // (`trajectoryHumanElbowPathLaid`). An instant whose posture, goals included,
  // is the one before it keeps that instant's fit.
  function next(
    goaled: IAutoMovieMotionHumanPosture,
    before?: IInstant,
  ): IInstant {
    const input: ReturnType<typeof captureHumanArmFitInput> =
      captureHumanArmFitInput(goaled);
    return before !== undefined && sameHumanArmFitInput(input, before.input)
      ? before
      : { ...fit(goaled, before === undefined ? {} : before.near), input };
  }
  const path: ReturnType<typeof trajectoryHumanElbowPathLaid<IInstant>> = trajectoryHumanElbowPathLaid<IInstant>(
    {
      body,
      times,
      instants: distinct(knots),
      posture,
      first: (): IInstant => next(posture(times[0]!)),
      admission: (instant: IInstant): IInstant["admission"] => instant.admission,
      next: (k: number, before: IInstant): IInstant =>
        next(posture(times[k]!), before),
      arm: (
        knot: IInstant,
        _k: number,
        limb: TrajectoryHumanElbowPathLimb,
      ): IAutoMovieMotionHumanArmAngles.IAngles =>
        (limb === "leftArm" ? knot.left : knot.right)!,
      seed: (
        knot: IInstant,
        limb: TrajectoryHumanElbowPathLimb,
      ): IAutoMovieSwivelSeed | undefined =>
        limb === "leftArm" ? knot.near.leftArm : knot.near.rightArm,
      planned: (
        k: number,
        before: IInstant,
        limb: TrajectoryHumanElbowPathLimb,
        arm: IAutoMovieMotionHumanArmTrajectory.IPlayed,
      ): IInstant => {
        const left: boolean = limb === "leftArm";
        const goaled: IAutoMovieMotionHumanPosture = posture(times[k]!);
        const instant: IInstant = fit(
          (left ? leftWritten : rightWritten)(goaled, arm, arm.digits),
          before.near,
        );
        const seed: IAutoMovieSwivelSeed | null = (left ? leftSeed : rightSeed)(
          goaled,
          arm,
        );
        if (seed === null) return instant;
        const refined: IAutoMovieSwivelSeed & { tolerance: number } = {
          ...seed,
          tolerance: AutoMovieEngineHingedArmSwivel.RESOLUTION,
        };
        return {
          ...instant,
          near: left
            ? { ...instant.near, leftArm: refined }
            : { ...instant.near, rightArm: refined },
        };
      },
    },
  );
  if (!path.success) return { ...path, value: null };
  const trajectory: readonly IInstant[] = path.value;
  // Each arm's blends between two neighbouring instants, by the first one. Every
  // instant of the trajectory is one `fit` gave, and `fit` gives the angles of
  // every arm of `sides`, so none is missing.
  const last: number = times.length - 1;
  const tracks: readonly ITrack[] = chained.map((arm: IChained): ITrack => {
    function angles(k: number): IAutoMovieMotionHumanArmAngles.IAngles {
      const instant: IInstant = trajectory[k]!;
      return (arm.left ? instant.left : instant.right)!;
    }
    return {
      left: arm.left,
      written: arm.written,
      fingers: prepareHumanArmPlayed(
        times,
        times.map((_, k) => angles(k).fingers ?? {}),
      ),
      intervals: times.map((_, k) =>
        arm.blend(angles(k), angles(Math.min(k + 1, last))),
      ),
    };
  });
  function read(
    t: number,
    given?: IAutoMovieMotionHumanPosture,
  ): IAutoMovieMotionHumanPosture {
    const held: number = Math.min(end, Math.max(0, t));
    const goaled: IAutoMovieMotionHumanPosture = given ?? posture(held);
    // The instants about the time: the instant at or before it and the
    // next, found by bisection since knots break the frames' even spacing.
    const k: number = Math.min(last - 1, after(held) - 1);
    const u: number =
      k < 0
        ? 0
        : Math.min(
            1,
            Math.max(0, (held - times[k]!) / (times[k + 1]! - times[k]!)),
          );
    const interval: number = Math.max(0, k);
    let out: IAutoMovieMotionHumanPosture = goaled;
    if (playback !== undefined) {
      for (const track of tracks)
        out = track.written(
          out,
          track.intervals[interval]!(u),
          track.fingers(held),
        );
      return out;
    }
    out = {
      ...goaled,
      joints: { ...goaled.joints },
      limbs: { ...goaled.limbs },
    };
    for (const track of tracks) {
      if (track.left) {
        if (goaled.limbs.leftArm === undefined) continue;
        const arm: IAutoMovieMotionHumanArmClearance.IArm =
          track.intervals[interval]!(u);
        const { leftArm: _, ...limbs } = out.limbs;
        out = {
          ...out,
          joints: {
            ...out.joints,
            leftUpperArm: arm.upper,
            leftLowerArm: arm.lower,
            leftHand: arm.hand,
          },
          limbs,
        };
      } else {
        if (goaled.limbs.rightArm === undefined) continue;
        const arm: IAutoMovieMotionHumanArmClearance.IArm =
          track.intervals[interval]!(u);
        const { rightArm: _, ...limbs } = out.limbs;
        out = {
          ...out,
          joints: {
            ...out.joints,
            rightUpperArm: arm.upper,
            rightLowerArm: arm.lower,
            rightHand: arm.hand,
          },
          limbs,
        };
      }
    }
    return out;
  }
  return { ...path, value: read };
}

/**
 * The times without their repeats, in order of first appearance.
 */
function distinct(times: readonly number[]): number[] {
  const out: number[] = [];
  for (const t of times)
    if (out.every((other: number): boolean => other !== t)) out.push(t);
  return out;
}

/**
 * One arm fitted along the trajectory, its readers of the body alone.
 */
interface IChained {
  left: boolean;
  angles: ReturnType<typeof prepareHumanArmAnglesAngles>;
  written: ReturnType<typeof prepareHumanArmPlayedWritten>;
  blend: ReturnType<typeof prepareHumanArmChainBlend>;
}

/**
 * One arm's readers of the trajectory.
 */
interface ITrack {
  left: boolean;
  written: ReturnType<typeof prepareHumanArmPlayedWritten>;
  fingers: (t: number) => IAutoMovieMotionHumanPosture["joints"];
  intervals: ((u: number) => IAutoMovieMotionHumanArmClearance.IArm)[];
}

/**
 * A grid instant of the trajectory: each goaled arm's fitted angles, the seeds
 * that continue them and the sampled inputs it was fitted on. A re-laid arm
 * does not carry the input of the replaced fit.
 */
interface IInstant {
  admission?: IAutoMovieMotionHumanResolveHumanPosture.ISeeded["admission"];
  left: IAutoMovieMotionHumanArmAngles.IAngles | undefined;
  right: IAutoMovieMotionHumanArmAngles.IAngles | undefined;
  near: IAutoMovieMotionHumanResolveHumanPosture.INear;
  input: ReturnType<typeof captureHumanArmFitInput> | undefined;
}
