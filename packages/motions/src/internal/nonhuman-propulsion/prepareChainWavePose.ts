import {
  AutoMovieEngineMotionChain,
  AutoMovieEngineRigidTransform,
  type IAutoMovieEngineMotionChainHinges,
  type IAutoMovieEngineMotionChainWaveSerpenoid,
  type IAutoMovieEngineMotionChainWaveTransverse,
  type IAutoMovieEngineKernelError,
} from "@automovie/engine";
import type {
  IAutoMovieEntity,
  IAutoMovieMotionEntityPlan,
  IAutoMovieMotionPose,
  IAutoMovieResult,
  IAutoMovieRigidTransform,
} from "@automovie/interface";

/**
 * Play a bending wave on an entity's chain of hinges at a fixed placement.
 *
 * The wave turns the root about the chain's head and each hinge between its
 * links (`AutoMovieEngineMotionChain.hinges`); the placement carries the
 * root's frame into the world. The plan holds its first and last poses
 * outside its window, each read once here.
 */
export function prepareChainWavePose<Link extends string>(
  entity: IAutoMovieEntity<Link>,
  hinges: readonly Link[],
  wave:
    | IAutoMovieEngineMotionChainWaveTransverse
    | IAutoMovieEngineMotionChainWaveSerpenoid,
  placement: IAutoMovieRigidTransform,
  start: number,
  end: number,
): IAutoMovieResult<
  IAutoMovieMotionEntityPlan<Link>,
  IAutoMovieEngineKernelError<IAutoMovieEngineMotionChainHinges.RefusalKind | "clock">
> {
  const bound = AutoMovieEngineMotionChain.hinges({ rig: entity.rig, hinges, wave });
  const clock: IAutoMovieEngineKernelError<"clock"> | null = end > start
    ? null
    : {
        domain: "constraint",
        kind: "temporal",
        severity: "error",
        cause: "clock",
        axis: "end",
        path: "$input.end",
        value: end,
        feasible: { kind: "range", minimum: start, maximum: null, open: "minimum", unit: "s" },
        expected: `a film time later than ${start} seconds`,
        reason: "The wave window has no positive duration.",
        fix: "End the wave after it starts.",
      };
  const advice = bound.warnings === undefined ? {} : { warnings: bound.warnings };
  if (!bound.success || clock !== null) {
    const held = copy({ root: placement, links: {}, travels: {} });
    return {
      success: false,
      value: {
        entity,
        start,
        end: Math.max(start, end),
        cycles: [],
        instants: [],
        pose: (): IAutoMovieMotionPose<Link> => copy(held),
        rate: (): null => null,
      },
      errors: [...(clock === null ? [] : [clock]), ...(bound.success ? [] : bound.errors)],
      ...advice,
    };
  }
  const chain: IAutoMovieEngineMotionChainHinges.IPrepared<Link> = bound.value;
  const place: (local: IAutoMovieRigidTransform) => IAutoMovieRigidTransform =
    AutoMovieEngineRigidTransform.prepareCompose(placement);
  function poseAt(t: number): IAutoMovieMotionPose<Link> {
    const read: IAutoMovieEngineMotionChainHinges.IPose<Link> = chain.at(t);
    return { root: place(read.root), links: {}, travels: read.travels };
  }
  const opening: IAutoMovieMotionPose<Link> = poseAt(start);
  const closing: IAutoMovieMotionPose<Link> = poseAt(end);
  return {
    success: true,
    value: {
      entity,
      start,
      end,
      cycles: [],
      instants: [],
      pose: (t: number): IAutoMovieMotionPose<Link> =>
        t <= start ? copy(opening) : t >= end ? copy(closing) : poseAt(t),
      rate: (): null => null,
    },
    ...advice,
  };

  function copy(pose: IAutoMovieMotionPose<Link>): IAutoMovieMotionPose<Link> {
    return {
      root: {
        position: { ...pose.root.position },
        rotation: { ...pose.root.rotation },
      },
      links: {},
      travels: { ...pose.travels },
    };
  }
}
