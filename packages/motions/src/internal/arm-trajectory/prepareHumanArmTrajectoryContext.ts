import type {
  AutoMovieHumanSide,
  IAutoMovieMotionHumanArmGeometry,
  IAutoMovieMotionHumanAuditTangleModel,
  IAutoMovieMotionHumanBody,
  IAutoMovieResolvedBones,
} from "@automovie/interface";

import { prepareHumanArmPartContacts } from "../../internal/arm-trajectory/clearance/prepareHumanArmPartContacts";
import { HUMAN_ARM_DIMENSIONS } from "../../internal/arm-trajectory/kinematics/HUMAN_ARM_DIMENSIONS";
import type { IHumanArmBase } from "../../internal/arm-trajectory/kinematics/IHumanArmBase";
import type {
  IHumanArmTrajectoryContextProblem,
} from "../../internal/arm-trajectory/kinematics/IHumanArmTrajectoryContextProblem";
import type {
  IHumanArmTrajectoryWaypoint,
} from "../../internal/arm-trajectory/kinematics/IHumanArmTrajectoryWaypoint";
import { prepareHumanArmFrame } from "../../internal/arm-trajectory/kinematics/prepareHumanArmFrame";
import { prepareHumanArmSetup } from "../../internal/arm-trajectory/kinematics/prepareHumanArmSetup";
import {
  prepareHumanArmTrajectoryWaypoint,
} from "../../internal/arm-trajectory/kinematics/prepareHumanArmTrajectoryWaypoint";
import { HumanArmTrajectoryAllowances } from "../../internal/arm-trajectory/solver/HumanArmTrajectoryAllowances";
import type { IHumanAngleRange } from "../../internal/arm-trajectory/solver/IHumanAngleRange";
import type {
  IHumanArmTrajectoryAllowancesReaders,
} from "../../internal/arm-trajectory/solver/IHumanArmTrajectoryAllowancesReaders";
import { prepareEncodeHumanArm } from "../arm-placement/prepareEncodeHumanArm";
import { prepareFixedArmCollisionSolid } from "../arm-shape/HumanArmShapes";
import type { IContext as IHumanArmTrajectoryModelContext } from "./human-arm-trajectory-model/IContext";
import type { ISite as IHumanArmTrajectoryModelSite } from "./human-arm-trajectory-model/ISite";
import type { IHumanArmHeld } from "./kinematics/IHumanArmHeld";
import { prepareHumanArmHeld } from "./kinematics/prepareHumanArmHeld";

/**
 * The contexts of one body's arms' problems: each arm's setup, frames and
 * bounds are prepared once for the body and the arms.
 * Parameter body: The body.
 * Parameter sides: The arms.
 * Returns: The reader of the context of a problem of these arms, at the problem
 * and the context of the same arms on other waypoints, an earlier reading of
 * the trajectory a refinement splits, whose speed bound and beyond reading the
 * new context keeps. An owned static base may lend its one resolved skeleton.
 */
export function prepareHumanArmTrajectoryContext(
  body: IAutoMovieMotionHumanBody,
  sides: readonly AutoMovieHumanSide[],
): (
  problem: IHumanArmTrajectoryContextProblem,
  previous?: IHumanArmTrajectoryModelContext,
  placed?: IStaticArmBase,
) => IHumanArmTrajectoryModelContext {
  const alone: boolean = sides.length === 1;
  const setups: IAutoMovieMotionHumanArmGeometry.ISetup[] = sides.map(
    (side: AutoMovieHumanSide): IAutoMovieMotionHumanArmGeometry.ISetup =>
      prepareHumanArmSetup(body, side),
  );
  const framers: readonly ReturnType<typeof prepareHumanArmFrame>[] =
    setups.map(
      (
        setup: IAutoMovieMotionHumanArmGeometry.ISetup,
      ): ReturnType<typeof prepareHumanArmFrame> =>
        prepareHumanArmFrame(setup, alone),
    );
  const bounds: readonly ReturnType<typeof prepareBoxes>[] =
    setups.map(prepareBoxes);
  const encoders: readonly ReturnType<typeof prepareEncodeHumanArm>[] =
    setups.map(
      (
        setup: IAutoMovieMotionHumanArmGeometry.ISetup,
      ): ReturnType<typeof prepareEncodeHumanArm> =>
        prepareEncodeHumanArm(setup),
    );
  const free: number[][] = setups.map(
    (setup: IAutoMovieMotionHumanArmGeometry.ISetup): number[] => {
      const out: number[] = [];
      for (let d: number = 0; d < HUMAN_ARM_DIMENSIONS; ++d)
        if (setup.free[d]!) out.push(d);
      return out;
    },
  );
  const offset: number[] = [];
  let width: number = 0;
  for (const f of free) {
    offset.push(width);
    width += f.length;
  }
  const model: IAutoMovieMotionHumanAuditTangleModel.IModel = body.tangle;
  const partContacts: ReturnType<typeof prepareHumanArmPartContacts> =
    prepareHumanArmPartContacts(model, sides);
  return (
    problem: IHumanArmTrajectoryContextProblem,
    previous?: IHumanArmTrajectoryModelContext,
    placed?: IStaticArmBase,
  ): IHumanArmTrajectoryModelContext => {
    // Another body's problem, or other arms', is read on its own setups.
    if (
      problem.body !== body ||
      problem.arms.length !== sides.length ||
      sides.some(
        (side: AutoMovieHumanSide, a: number): boolean =>
          problem.arms[a]!.side !== side,
      )
    )
      return prepareHumanArmTrajectoryContext(
        problem.body,
        problem.arms.map(
          (
            arm: IHumanArmTrajectoryContextProblem["arms"][number],
          ): AutoMovieHumanSide => arm.side,
        ),
      )(problem, previous);
    const preceding: IHumanArmTrajectoryModelContext | undefined =
      previous?.setups.length === setups.length &&
      setups.every((setup, a): boolean =>
        previous.setups[a]!.body === setup.body &&
        previous.setups[a]!.bones.upper === setup.bones.upper,
      )
        ? previous
        : undefined;
    const n: number = problem.times.length;
    // What each hand holds, prepared once for every frame it rides.
    const helds: readonly (IHumanArmHeld | undefined)[] = problem.arms.map(
      (
        arm: IHumanArmTrajectoryContextProblem["arms"][number],
      ): IHumanArmHeld | undefined =>
        arm.held === undefined ? undefined : prepareHumanArmHeld(arm.held),
    );
    const rest: number[][] = problem.arms.map(
      (
        arm: IHumanArmTrajectoryContextProblem["arms"][number],
        a: number,
      ): number[] => encoders[a]!(arm.rest),
    );
    const back: number[][] = problem.arms.map(
      (
        arm: IHumanArmTrajectoryContextProblem["arms"][number],
        a: number,
      ): number[] => encoders[a]!(arm.end ?? arm.back ?? arm.rest),
    );

    // A hold that lasts to the end leaves the last waypoint to be solved,
    // unless the law fixes every arm's there (`end`): a boundary condition, as
    // drake's `KinematicTrajectoryOptimization` fixes a boundary position by a
    // path position constraint at s = 1 with equal bounds; a still
    // configuration keeps both its ends.
    const open: boolean =
      problem.still !== true &&
      n > 1 &&
      problem.arms.every(
        (arm: IHumanArmTrajectoryContextProblem["arms"][number]): boolean =>
          arm.sites[n - 1] !== undefined,
      ) &&
      !problem.arms.every(
        (arm: IHumanArmTrajectoryContextProblem["arms"][number]): boolean =>
          arm.end !== undefined,
      );

    // Each waypoint's record. A fixed last waypoint holds the arm the action
    // leaves to, so the arm resting there is that one.
    const waypoint: ReturnType<typeof prepareHumanArmTrajectoryWaypoint> =
      prepareHumanArmTrajectoryWaypoint(problem, setups);
    const points: IHumanArmTrajectoryWaypoint[] = problem.times.map(
      (_: number, k: number): IHumanArmTrajectoryWaypoint => {
        // Each arm reads its own view of the base where it has one
        // (`IBase.arms`): its own rests, never the other hand's.
        const base: IHumanArmTrajectoryContextProblem["bases"][number] =
          problem.bases[k]!;
        return waypoint(
          k === n - 1 && !open ? back : rest,
          framers.map(
            (
              frame: ReturnType<typeof prepareHumanArmFrame>,
              a: number,
            ): IAutoMovieMotionHumanArmGeometry.IFrame => {
              const view: IHumanArmBase = base.arms?.[a] ?? base;
              return frame(
                view,
                placed !== undefined && view === placed.base
                  ? placed.bones
                  : undefined,
                helds[a],
              );
            },
          ),
          problem.arms.map(
            (
              arm: IHumanArmTrajectoryContextProblem["arms"][number],
            ): IHumanArmTrajectoryModelSite | undefined => arm.sites[k],
          ),
        );
      },
    );

    /**
     * One of the waypoints' fields by arm, then by waypoint.
     */
    function columns<T>(
      field: (point: IHumanArmTrajectoryWaypoint) => readonly T[],
    ): T[][] {
      return setups.map(
        (_: IAutoMovieMotionHumanArmGeometry.ISetup, a: number): T[] =>
          points.map(
            (point: IHumanArmTrajectoryWaypoint): T => field(point)[a]!,
          ),
      );
    }
    const frames: IAutoMovieMotionHumanArmGeometry.IFrame[][] = columns(
      (point: IHumanArmTrajectoryWaypoint) => point.frames,
    );
    const sites: (IHumanArmTrajectoryModelSite | undefined)[][] = columns(
      (point: IHumanArmTrajectoryWaypoint) => point.sites,
    );
    const readers: IHumanArmTrajectoryAllowancesReaders =
      HumanArmTrajectoryAllowances({
        problem,
        setups,
        model,
        points,
        frames,
        sites,
      });
    const { material }: IHumanArmTrajectoryContextProblem = problem;
    return {
      ...(material === undefined
        ? {}
        : {
            material: {
              parts: material.bones.map((bone) =>
                model.parts.findIndex((part) => part.bone === bone),
              ),
              frame: (
                a: number,
                t: number,
              ): IAutoMovieMotionHumanArmGeometry.IFrame => {
                const base: IHumanArmTrajectoryContextProblem["bases"][number] =
                  material.at(t);
                return framers[a]!(base.arms?.[a] ?? base, undefined, helds[a]);
              },
            },
          }),
      n,
      still: problem.still === true,
      open,
      ...(problem.arms.some(
        (arm: IHumanArmTrajectoryContextProblem["arms"][number]): boolean =>
          arm.anchor !== undefined,
      )
        ? {
            anchor: problem.arms.map(
              (
                arm: IHumanArmTrajectoryContextProblem["arms"][number],
                a: number,
              ): number[] | undefined =>
                arm.anchor === undefined
                  ? undefined
                  : encoders[a]!(arm.anchor),
            ),
          }
        : {}),
      times: problem.times,
      // The law's pace the laid trajectory sets (`prepareAdmittedHumanArmTrajectory`), kept
      // by a refinement of the same arms; none read yet bounds nothing.
      speed: preceding?.speed ?? ((): number => Infinity),
      // A stretch's trajectory beyond its ends, kept by the contexts of the same
      // stretch.
      ...(preceding?.beyond === undefined ? {} : { beyond: preceding.beyond }),
      setups,
      partContacts,
      fixedSolid: prepareFixedArmCollisionSolid(),
      frames,
      sites,
      rest,
      back,
      free,
      offset,
      width,
      bounds: bounds.map(
        (
          boxes: ReturnType<typeof prepareBoxes>,
          a: number,
        ): ([number, number] | null)[] => boxes(rest[a]!, back[a]!),
      ),
      allowed: readers.allowed,
      between: readers.between,
      grasped: readers.grasped,
      inside: readers.inside,
      lying: readers.lying,
      normals: columns((point: IHumanArmTrajectoryWaypoint) => point.normals),
      touched: columns((point: IHumanArmTrajectoryWaypoint) => point.touched),
      siteHeights: columns(
        (point: IHumanArmTrajectoryWaypoint) => point.heights,
      ),
      reachable: columns(
        (point: IHumanArmTrajectoryWaypoint) => point.reachable,
      ),
      rested: readers.rested,
    };
  };
}

/** Bones of the exact owned base reused by a static pair. */
interface IStaticArmBase {
  readonly base: IHumanArmBase;
  readonly bones: IAutoMovieResolvedBones;
}

/**
 * Each coordinate's hard bounds, every QP's box constraints as in TrajOpt: the
 * twist interval and the elbow's and wrist's ranges of the skeleton, not
 * widened, so no iterate leaves the range forward kinematics clamps to; the
 * rest and the back arm enter clamped (`prepareEncodeHumanArm`). The
 * shoulder's twist stays widened to the rest and the back arm's chart reading,
 * which a clamped clinical triple meets only to its rounding. None for the
 * chart's two, which the chart's disc bounds.
 */
function prepareBoxes(
  setup: IAutoMovieMotionHumanArmGeometry.ISetup,
): (
  rest: readonly number[],
  back: readonly number[],
) => ([number, number] | null)[] {
  const { upper, lower, hand }: IAutoMovieMotionHumanArmGeometry.ISetup["constraint"] =
    setup.constraint;
  const twist: IHumanAngleRange = upper.swingTwist!.twist;
  const distal: readonly ([number, number] | null)[] = [
    lower?.flexion,
    lower?.abduction,
    lower?.twist,
    hand?.flexion,
    hand?.abduction,
    hand?.twist,
  ].map(
    (range: IHumanAngleRange | null | undefined): [number, number] | null =>
      range === null || range === undefined ? null : [range.min, range.max],
  );
  return (
    rest: readonly number[],
    back: readonly number[],
  ): ([number, number] | null)[] => [
    null,
    null,
    [
      Math.min(twist.min, rest[2]!, back[2]!),
      Math.max(twist.max, rest[2]!, back[2]!),
    ],
    ...distal,
  ];
}
