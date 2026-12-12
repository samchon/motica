import type {
  IAutoMoviePhysicalSegment,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { AutoMovieEnginePhysicalFloorChainTarget } from "../../physics/AutoMovieEnginePhysicalFloorChainTarget";
import { preparePhysicalShapeBoundsLowest } from "../physical-bounds/preparePhysicalShapeBoundsLowest";
import { prepareSolvePhysicalArticulationTargets } from "../physical-joint-targets/prepareSolvePhysicalArticulationTargets";
import { preparePhysicalSupportPoint } from "../physical-shape-reads/preparePhysicalSupportPoint";
import { refusePhysicalSimulation } from "../physical-simulation/refusePhysicalSimulation";
import type { IPhysicalFloorChainFit } from "./IPhysicalFloorChainFit";
import type { IPhysicalFloorChainFitPatch } from "./IPhysicalFloorChainFitPatch";
import type { PhysicalFloorChainFitMeasure } from "./PhysicalFloorChainFitMeasure";

export function preparePhysicalFloorChainFit(
  input: AutoMovieEnginePhysicalFloorChainTarget.FixedInput,
  minimum?: (poses: Readonly<Record<string, IAutoMovieRigidTransform>>) => number,
): IPhysicalFloorChainFit {
  const invalid: string | undefined =
    input.iterations < 1 ||
    input.iterations > 64 ||
    input.tolerance <= 0 ||
    input.chain.length < 2 ||
    !input.contacts.length
      ? "Invalid physical floor-chain target"
      : (input.endpointBone !== undefined &&
            !input.chain.includes(input.endpointBone)) ||
          (input.floorPoints !== undefined &&
            (input.floorPoints.length > 64 ||
              input.floorPoints.some(
                (point): boolean => !input.contacts.includes(point.bone),
              )))
        ? "Invalid physical support-plane or endpoint witness"
        : undefined;
  if (invalid !== undefined)
    return rejected(invalid);
  const floorPoints = (input.floorPoints ?? []).map((point) => ({
    bone: point.bone,
    place: preparePhysicalSupportPoint(point.localPoint),
  }));
  const endpointBone: string = (input.endpointBone ?? input.chain.at(-1))!;
  const placeEndpoint = preparePhysicalSupportPoint(input.localPoint);
  const patches: readonly IPhysicalFloorChainFitPatch[] = minimum === undefined ? input.contacts.map(
    (bone: string): IPhysicalFloorChainFitPatch => {
      const segment = input.profile.segments.find(
        (candidate: IAutoMoviePhysicalSegment): boolean =>
          candidate.bone === bone,
      );
      return {
        bone,
        shapes: segment?.shapes.map(
          preparePhysicalShapeBoundsLowest,
        ),
      };
    },
  ) : [];
  if (minimum === undefined && (
    patches.some((patch) => patch.shapes === undefined) ||
    !patches.some((patch) => (patch.shapes?.length ?? 0) > 0)
  ))
    return rejected("The declared floor chain does not have a complete physical patch.");
  const lowest = minimum ?? readLowest;
  const solve = prepareSolvePhysicalArticulationTargets({
    profile: input.profile,
    bones: input.chain,
  });
  function lowerBound(
    moment: AutoMovieEnginePhysicalFloorChainTarget.MomentInput,
  ): boolean {
    return (
      floorPoints.length > 0 ||
      (moment.endpointHeight !== undefined && input.fitPatchMinimum !== true)
    );
  }
  function fit(
    moment: AutoMovieEnginePhysicalFloorChainTarget.MomentInput,
  ): ReturnType<IPhysicalFloorChainFit["solve"]> {
    const floorLowerBound: boolean = lowerBound(moment);
    const measure: PhysicalFloorChainFitMeasure = prepareMeasure(
      moment,
      floorLowerBound,
    );
    return solve({
      targets: moment.targets,
      iterations: input.iterations,
      tolerance: input.tolerance,
      measure,
      linearize: (
        poses: Readonly<Record<string, IAutoMovieRigidTransform>>,
      ): ((
        probe: Readonly<Record<string, IAutoMovieRigidTransform>>,
      ) => number[]) => {
        const active: boolean | undefined = floorLowerBound
          ? lowest(poses) < moment.floor
          : undefined;
        return (
          probe: Readonly<Record<string, IAutoMovieRigidTransform>>,
        ): number[] => measure(probe, active);
      },
    });
  }
  return {
    solve: fit,
    residual: (moment, clearance) => {
      const absent = [endpointBone, ...(clearance === undefined ? input.contacts : []), ...floorPoints.map(({ bone }) => bone)]
        .find((bone) => !Object.hasOwn(moment.targets, bone));
      if (absent !== undefined)
        return rejected(`The floor chain has no target pose for ${absent}.`).residual(moment);
      return { success: true, value: Math.hypot(
        ...prepareMeasure(moment, lowerBound(moment))(
          moment.targets, undefined, clearance,
        ),
      ) };
    },
  };

  function readLowest(
    poses: Readonly<Record<string, IAutoMovieRigidTransform>>,
  ): number {
    let result: number = Infinity;
    for (const { bone, shapes } of patches) {
      const pose: IAutoMovieRigidTransform = poses[bone]!;
      for (const read of shapes!) result = Math.min(result, read(pose));
    }
    return result;
  }

  function rejected(reason: string): IPhysicalFloorChainFit {
    const failure = refusePhysicalSimulation({
      kind: "relationship", path: "$input.chain", value: input.chain,
      expected: "an admitted floor chain, a known endpoint and a nonempty declared support patch",
      reason,
      fix: "Name valid chain and support geometry and use a supported solve budget.",
    });
    return { solve: () => failure, residual: () => failure };
  }

  /**
   * Prepare the residual of one goal: the nonlinear height witness follows the
   * same complete convex patch as contact.
   */
  function prepareMeasure(
    moment: AutoMovieEnginePhysicalFloorChainTarget.MomentInput,
    floorLowerBound: boolean,
  ): PhysicalFloorChainFitMeasure {
    const { goal, endpointHeight } = moment;
    return (
      poses: Readonly<Record<string, IAutoMovieRigidTransform>>,
      activeFloor?: boolean,
      measuredClearance?: number,
    ): number[] => {
      const endpoint: IAutoMovieVector3 = placeEndpoint(poses[endpointBone]!);
      const clearance: number = measuredClearance ?? (lowest(poses) - moment.floor);
      const floor: number =
        !floorLowerBound || activeFloor === true
          ? clearance
          : activeFloor === false
            ? 0
            : Math.min(0, clearance);
      const rows: number[] = [endpoint.x - goal.x, endpoint.z - goal.z];
      if (endpointHeight !== undefined) rows.push(endpoint.y - endpointHeight);
      for (const point of floorPoints)
        rows.push(point.place(poses[point.bone]!).y - moment.floor);
      rows.push(floor);
      return rows;
    };
  }
}
