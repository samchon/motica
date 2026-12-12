import type {
  IAutoMoviePhysicalContactBindingRows,
  IAutoMoviePhysicalShape,
  IAutoMoviePhysicalShapeSurfaceAnchor,
  IAutoMoviePhysicalSimulationError,
  IAutoMoviePoses,
  IAutoMoviePreparePhysicalGeometry,
  IAutoMovieResult,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { prepareLinearizePhysicalSeparation } from "../compliant-contact/prepareLinearizePhysicalSeparation";
import { preparePhysicalGeometryContact } from "../physical-geometry/preparePhysicalGeometryContact";
import { preparePhysicalGeometryProjection } from "../physical-geometry/preparePhysicalGeometryProjection";
import { preparePhysicalGeometryShape } from "../physical-geometry/preparePhysicalGeometryShape";
import { preparePhysicalShapeSurfaceAnchor } from "../physical-shape-reads/preparePhysicalShapeSurfaceAnchor";
import { preparePhysicalSupportPoint } from "../physical-shape-reads/preparePhysicalSupportPoint";
import { inverse, rotateVector } from "../rotation/quaternion";
import { refusePhysicalSimulation } from "../physical-simulation/refusePhysicalSimulation";
import { add, scale, subtract } from "../vectors/vector3";
import type { ResolvePhysicalContactPose } from "./ResolvePhysicalContactPose";
import { shapePhysicalContactBindingRows } from "./shapePhysicalContactBindingRows";

/**
 * Compile contact and separation rows against resolved source and receiver
 * placements. Both exact and linearized reads use the same pair of poses.
 */
export function preparePhysicalContactBindingRows(
  input: IAutoMoviePhysicalContactBindingRows.IInput,
  resolve: ResolvePhysicalContactPose,
): IAutoMovieResult<IAutoMoviePhysicalContactBindingRows.IResult, IAutoMoviePhysicalSimulationError, null> {
  const rows: IAutoMoviePhysicalContactBindingRows.IResult = [];
  for (const [index, binding] of input.bindings.entries()) {
    const source: IAutoMoviePhysicalShape | undefined = shapePhysicalContactBindingRows(
      input.profiles[input.body],
      binding.source,
    );
    const receiverShape: IAutoMoviePhysicalShape | undefined = shapePhysicalContactBindingRows(
      input.profiles[binding.target.body],
      binding.target,
    );
    const own: boolean = binding.target.body === input.body;
    const sourcePose = resolve(input.body, binding.source.bone);
    const receiver = resolve(binding.target.body, binding.target.bone);
    if (
      source === undefined ||
      receiverShape === undefined ||
      input.initial[sourcePose.key ?? binding.source.bone] === undefined ||
      (receiver.key !== undefined
        ? input.initial[receiver.key] === undefined
        : input.actual[binding.target.body]?.[binding.target.bone] === undefined)
    )
      return refusePhysicalSimulation({
        kind: "relationship", path: `$input.bindings[${index}]`, value: binding,
        expected: "declared source and receiver colliders with world poses",
        reason: `Contact binding ${binding.id} lacks the declared geometry or its placement.`,
        fix: "Provide the exact source and receiver colliders and their world poses.",
        location: { subject: input.body },
      });
    const sourceCollider = {
      body: input.body,
      bone: binding.source.bone,
      shape: source,
    };
    const receiverCollider = {
      body: binding.target.body,
      bone: binding.target.bone,
      shape: receiverShape,
    };
    const sourceGeometry = preparePhysicalGeometryShape(
      input.geometry,
      sourceCollider,
    );
    const query = preparePhysicalGeometryContact(
      input.geometry,
      sourceGeometry,
      preparePhysicalGeometryShape(input.geometry, receiverCollider),
    );
    const bones: string[] = [
      ...(sourcePose.key === undefined ? [] : [sourcePose.key]),
      ...(receiver.key === undefined || receiver.key === sourcePose.key
        ? []
        : [receiver.key]),
    ];
    if (binding.kind === "separate") {
      const linearize = prepareLinearizePhysicalSeparation(
        input.geometry,
        sourceCollider,
        receiverCollider,
      );
      function contact(
        poses: IAutoMoviePoses,
      ): ReturnType<IAutoMoviePreparePhysicalGeometry.IQueries["contact"]> {
        return query(sourcePose.read(poses), receiver.read(poses), 0);
      }
      rows.push({
        id: binding.id,
        rows: {
          bones,
          rigidInvariant: own,
          measure: (poses: IAutoMoviePoses): number[] => [
            Math.min(0, contact(poses)?.separation ?? 0) * binding.weight,
          ],
          linearize: (
            poses: IAutoMoviePoses,
          ): ((probe: IAutoMoviePoses) => number[]) => {
            const first: IAutoMovieRigidTransform = sourcePose.read(poses);
            const second: IAutoMovieRigidTransform = receiver.read(poses);
            const model = linearize(first, second, query(first, second, 0));
            return (probe: IAutoMoviePoses): number[] => [
              model(sourcePose.read(probe), receiver.read(probe)) *
                binding.weight,
            ];
          },
        },
      });
      continue;
    }
    const pose: IAutoMovieRigidTransform = receiver.read(input.initial);
    const measured: ReturnType<
      IAutoMoviePreparePhysicalGeometry.IQueries["contact"]
    > = query(
      sourcePose.read(input.initial),
      receiver.read(input.initial),
      0,
      100,
    );
    if (!measured)
      return refusePhysicalSimulation({
        kind: "relationship",
        path: `$input.bindings[${index}]`,
        value: binding,
        expected: "source and receiver geometry within the contact query domain",
        reason: `Contact binding ${binding.id} has no geometric witness within 100 m.`,
        fix: "Place the source and receiver closer or remove this binding at the current target.",
        location: { subject: input.body },
      });
    const anchor: IAutoMoviePhysicalShapeSurfaceAnchor.IResult = binding
      .target.normal
      ? preparePhysicalShapeSurfaceAnchor(receiverShape)(pose, binding.target.normal)
      : {
          point: add(
            measured.point,
            scale(
              measured.normal,
              measured.separation / 2,
            ),
          ),
          normal: scale(measured.normal, -1),
        };
    const point: IAutoMovieVector3 = rotateVector(
      inverse(pose.rotation),
      subtract(anchor.point, pose.position),
    );
    const normal: IAutoMovieVector3 = rotateVector(
      inverse(pose.rotation),
      anchor.normal,
    );
    const project = preparePhysicalGeometryProjection(
      input.geometry,
      sourceGeometry,
    );
    const start: IAutoMovieVector3 = project(
      sourcePose.read(input.initial),
      anchor.point,
    );
    const endpointOf = preparePhysicalSupportPoint(point);
    function measure(poses: IAutoMoviePoses): number[] {
      const target: IAutoMovieRigidTransform = receiver.read(poses);
      const endpoint: IAutoMovieVector3 = subtract(
        endpointOf(target),
        scale(
          rotateVector(target.rotation, normal),
          binding.compression,
        ),
      );
      const goal: IAutoMovieVector3 = add(
        start,
        scale(
          subtract(endpoint, start),
          binding.weight,
        ),
      );
      const difference: IAutoMovieVector3 = subtract(
        project(sourcePose.read(poses), goal),
        goal,
      );
      return [difference.x, difference.y, difference.z];
    }
    rows.push({
      id: binding.id,
      rows: { bones, measure, linearize: (): typeof measure => measure },
    });
  }
  return { success: true, value: rows };
}
