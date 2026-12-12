import type {
  IAutoMoviePhysicalSegment,
  IAutoMoviePhysicalShape,
  IAutoMoviePhysicalSimulationError,
  IAutoMoviePlanPhysicalFloorSupportTargets,
  IAutoMoviePlanPhysicalSupportTargets,
  IAutoMovieResult,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import {
  preparePhysicalFloorChainFit,
} from "../physical-balance/preparePhysicalFloorChainFit";
import {
  preparePhysicalShapeBoundsLowest,
} from "../physical-bounds/preparePhysicalShapeBoundsLowest";
import {
  preparePhysicalSupportPoint,
} from "../physical-shape-reads/preparePhysicalSupportPoint";
import { refusePhysicalSimulation } from "../physical-simulation/refusePhysicalSimulation";
import type {
  IPlanPhysicalFloorSupportTargetsLimb,
} from "./IPlanPhysicalFloorSupportTargetsLimb";
import type {
  IPlanPhysicalFloorSupportTargetsStance,
} from "./IPlanPhysicalFloorSupportTargetsStance";
import {
  preparePlanPhysicalSupportTargets,
} from "./preparePlanPhysicalSupportTargets";

export function preparePlanPhysicalFloorSupportTargets(
  fixed: Omit<
    IAutoMoviePlanPhysicalFloorSupportTargets.IInput,
    "targets" | "goals" | "planted" | "endpointHeights"
  >,
): (
  input: Pick<
    IAutoMoviePlanPhysicalFloorSupportTargets.IInput,
    "targets" | "goals" | "planted" | "endpointHeights"
  >,
) => IAutoMovieResult<IAutoMoviePlanPhysicalFloorSupportTargets.IResult, IAutoMoviePhysicalSimulationError, IAutoMoviePlanPhysicalFloorSupportTargets.IResult | null> {
  const refused: boolean =
    fixed.passes < 1 || fixed.passes > 16 || fixed.maximumRootDrop < 0;
  const limbs: readonly IPlanPhysicalFloorSupportTargetsLimb[] =
    fixed.pattern.limbs.map((limb): IPlanPhysicalFloorSupportTargetsLimb => ({
      limb,
      point: preparePhysicalSupportPoint(
        limb.localPoint,
      ),
      patch: (limb.contacts ?? [limb.bone]).map((bone: string) => ({
        bone,
        bounds: fixed.profile.segments
          .find(
            (candidate: IAutoMoviePhysicalSegment): boolean =>
              candidate.bone === bone,
          )
          ?.shapes.map((shape: IAutoMoviePhysicalShape) =>
            preparePhysicalShapeBoundsLowest(shape),
          ),
      })),
    }));
  const plan: ReturnType<
    typeof preparePlanPhysicalSupportTargets
  > = preparePlanPhysicalSupportTargets(fixed);
  function minimum(
    { patch }: IPlanPhysicalFloorSupportTargetsLimb,
    targets: Readonly<Record<string, IAutoMovieRigidTransform>>,
  ): number {
    let lowest: number = Infinity;
    for (const { bone, bounds } of patch) {
      const pose: IAutoMovieRigidTransform = targets[bone]!;
      for (const read of bounds!) lowest = Math.min(lowest, read(pose));
    }
    return lowest;
  }
  const fits = limbs.map((entry) => {
    function prepare(planted: boolean): ReturnType<typeof preparePhysicalFloorChainFit> {
      const { limb } = entry;
      return preparePhysicalFloorChainFit({
          profile: fixed.profile,
          chain: limb.chain,
          contacts: limb.contacts ?? [limb.bone],
          localPoint: limb.localPoint,
          floorPoints: planted ? limb.floorPoints : undefined,
          fitPatchMinimum: planted,
          iterations: fixed.iterations,
          tolerance: fixed.tolerance,
      }, (targets) => minimum(entry, targets));
    }
    return { planted: prepare(true), flying: prepare(false) };
  });
  return (
    input: Pick<
      IAutoMoviePlanPhysicalFloorSupportTargets.IInput,
      "targets" | "goals" | "planted" | "endpointHeights"
    >,
  ): IAutoMovieResult<IAutoMoviePlanPhysicalFloorSupportTargets.IResult, IAutoMoviePhysicalSimulationError, IAutoMoviePlanPhysicalFloorSupportTargets.IResult | null> => {
  /*
   * Fit declared support patches to a plane using their actual convex geometry.
   * Keep authored endpoint goals and their floor constraints in the same fit,
   * retaining any unresolved residual. A shared root-drop budget is consumed
   * across passes; cached bodies are never corrected. Non-planted patches
   * preserve their authored clearance, clamped to the floor, so a root-drop
   * correction cannot drive a swinging sole below it.
   */
    if (
    refused ||
    Object.keys(input.endpointHeights ?? {}).some(
      (bone: string): boolean =>
        !limbs.some(({ limb }): boolean => limb.bone === bone),
    ) ||
    input.planted.some(
      (bone: string): boolean =>
        !limbs.some(({ limb }): boolean => limb.bone === bone),
    )
  )
      return refusePhysicalSimulation({
        kind: "settings", path: "$input", value: fixed.passes,
        expected: "1–16 passes, nonnegative root-drop limit, and endpoint heights and planted names on declared support limbs",
        reason: "The floor-support fitting policy is outside the supported ranges.",
        fix: "Correct the floor-support fitting budget and select declared support limbs.",
      });
    const invalidPatch = limbs.find(({ limb, patch }) =>
      !Object.hasOwn(input.targets, limb.bone) ||
      patch.some(({ bone, bounds }) => !Object.hasOwn(input.targets, bone) || bounds === undefined) ||
      !patch.some(({ bounds }) => (bounds?.length ?? 0) > 0),
    );
    if (invalidPatch !== undefined)
      return refusePhysicalSimulation({
        kind: "relationship", path: "$input.pattern", value: invalidPatch.limb.bone,
        expected: "placed collider shapes on every declared floor-support patch",
        reason: "The support limb cannot be measured against the floor.",
        fix: "Provide the requested support patch geometry and its segment poses.",
      });
  // Owned copies of each pose's two vectors, the generic serializer's result
  // without its cost.
    let targets: Record<string, IAutoMovieRigidTransform> = Object.create(null);
    for (const [bone, pose] of Object.entries(input.targets))
      targets[bone] = { position: { ...pose.position }, rotation: { ...pose.rotation } };
    const goals: Record<string, IAutoMovieVector3> = Object.create(null);
    for (const { limb, point } of limbs)
      goals[limb.bone] = { ...(input.goals[limb.bone] ?? point(targets[limb.bone]!)) };
    const stances: readonly IPlanPhysicalFloorSupportTargetsStance[] =
    limbs.map((entry, index): IPlanPhysicalFloorSupportTargetsStance => {
      const planted: boolean = input.planted.includes(entry.limb.bone);
      return {
        entry,
        fit: planted ? fits[index]!.planted : fits[index]!.flying,
        height: input.endpointHeights?.[entry.limb.bone],
        plane: planted
          ? fixed.floor
          : Math.max(
              fixed.floor,
              minimum(entry, targets) +
                goals[entry.limb.bone]!.y -
                entry.point(targets[entry.limb.bone]!).y,
            ),
      };
    });
    let rootDrop: number = 0;
    const residuals: Record<string, number> = Object.create(null);
    const floorErrors: Record<string, number> = Object.create(null);
    for (let pass: number = 0; pass < fixed.passes; pass++) {
      for (const { entry, height, plane } of stances)
      goals[entry.limb.bone]!.y =
        height ??
        entry.point(targets[entry.limb.bone]!).y +
          plane -
          minimum(entry, targets);
      const result: IAutoMoviePlanPhysicalSupportTargets.IResult = plan({
        targets,
        goals,
        maximumRootDrop: Math.max(0, fixed.maximumRootDrop - rootDrop),
      });
      targets = result.targets;
      rootDrop += result.rootDrop;
      for (const { entry, height, plane, fit } of stances) {
        const { limb } = entry;
        const solved = fit.solve({
        targets,
        goal: goals[limb.bone]!,
        endpointHeight: height,
        floor: plane,
        });
        if (!solved.success)
          return {
            ...solved,
            value: {
              targets: solved.value?.targets ?? targets,
              goals, residuals: {}, floorErrors: {}, rootDrop,
            },
          };
        targets = solved.value.targets;
      }
    // Later fits may move an earlier limb through a shared joint.
      let settled: boolean = true;
      for (const { entry, height, plane, fit } of stances) {
        const bone: string = entry.limb.bone;
        const error: number = minimum(entry, targets) - plane;
        goals[bone]!.y = height ?? entry.point(targets[bone]!).y - error;
        const residual = fit.residual(
          {
            targets,
            goal: goals[bone]!,
            endpointHeight: height,
            floor: plane,
          },
          error,
        );
        if (!residual.success)
          return { ...residual, value: { targets, goals, residuals, floorErrors, rootDrop } };
        residuals[bone] = residual.value;
        floorErrors[bone] = error;
        if (
        !(
          residual.value <= fixed.tolerance &&
          Math.abs(error) <= fixed.tolerance
        )
      )
        settled = false;
      }
      if (settled) break;
    }
    return { success: true, value: { targets, goals, residuals, floorErrors, rootDrop } };
  };
}
