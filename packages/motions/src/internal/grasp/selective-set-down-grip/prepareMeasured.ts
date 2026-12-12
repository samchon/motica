import {
  AutoMovieEnginePhysics,
  AutoMovieEngineQuaternion,
  AutoMovieEngineRigidTransform,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  AutoMovieHumanoidBone,
  IAutoMovieGeometryError,
  IAutoMoviePhysicalShape,
  IAutoMoviePhysicalShapeBox,
  IAutoMovieRigidTransform,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import type {
  IHumanColliderPlacementPlaced,
} from "../../collider-placement/IHumanColliderPlacementPlaced";
import {
  prepareAlignHumanHandSurface,
} from "../../hand-kinematics/prepareAlignHumanHandSurface";
import { prepareHumanGripBones } from "../../pickup/prepareHumanGripBones";
import type { IHumanGripPressed } from "../IHumanGripPressed";
import type {
  ISelectiveSetDownGripMeasure,
} from "../ISelectiveSetDownGripMeasure";
import { SELECTIVE_SET_DOWN_CONTACT } from "../SELECTIVE_SET_DOWN_CONTACT";
import { X } from "./X";
import { Y } from "./Y";
import { Z } from "./Z";
import { gap } from "./gap";

/**
 * Prepare the grip's contacts (`prepareSelectiveSetDownGripMeasure`)
 * over a hand's placed colliders.
 */
export function prepareMeasured(
  side: AutoMovieHumanSide,
): (
  parts: readonly IHumanColliderPlacementPlaced[],
) => ISelectiveSetDownGripMeasure {
  const gripBones: ReturnType<typeof prepareHumanGripBones> =
    prepareHumanGripBones(side);
  const thumb: readonly AutoMovieHumanoidBone[] = gripBones("Thumb");
  const index: readonly AutoMovieHumanoidBone[] = gripBones("Index");
  const ring: readonly AutoMovieHumanoidBone[] = gripBones("Ring");
  return (
    parts: readonly IHumanColliderPlacementPlaced[],
  ): ISelectiveSetDownGripMeasure => {
    return {
      selected(
        shape: IAutoMoviePhysicalShapeBox,
        frame: IAutoMovieRigidTransform,
        axis: IAutoMovieVector3 = X,
      ): ReturnType<ISelectiveSetDownGripMeasure["selected"]> {
        const negative: IAutoMovieVector3 = AutoMovieEngineVector3.scale(axis, -1);
        const first: ReturnType<typeof pair> = pair(thumb, index);
        if (!first.success || first.value) return first;
        const second: ReturnType<typeof pair> = pair(index, thumb);
        return first.warnings === undefined ? second
          : { ...second, warnings: [...first.warnings, ...(second.warnings ?? [])] };

        function pair(
          positive: readonly AutoMovieHumanoidBone[],
          opposed: readonly AutoMovieHumanoidBone[],
        ): ReturnType<typeof hasFace> {
          const one: ReturnType<typeof hasFace> = hasFace(parts, positive, shape, frame, axis);
          if (!one.success || !one.value) return one;
          const other: ReturnType<typeof hasFace> = hasFace(parts, opposed, shape, frame, negative);
          return one.warnings === undefined ? other
            : { ...other, warnings: [...one.warnings, ...(other.warnings ?? [])] };
        }
      },
      pinchGaps(
        shape: IAutoMoviePhysicalShapeBox,
        frame: IAutoMovieRigidTransform,
        axis: IAutoMovieVector3,
      ): ReturnType<ISelectiveSetDownGripMeasure["pinchGaps"]> {
        const positive: ReturnType<typeof prepareGripFace> = prepareGripFace(shape, frame, axis);
        const negative: ReturnType<typeof prepareGripFace> = prepareGripFace(
          shape,
          frame,
          AutoMovieEngineVector3.scale(axis, -1),
        );
        const warnings: readonly IAutoMovieGeometryError[] = [...(positive.warnings ?? []), ...(negative.warnings ?? [])];
        if (!positive.success || !negative.success)
          return {
            success: false, value: null,
            errors: [...(positive.success ? [] : positive.errors), ...(negative.success ? [] : negative.errors)],
            ...(warnings.length === 0 ? {} : { warnings }),
          };
        const faces: readonly [typeof positive.value, typeof negative.value] = [positive.value, negative.value];
        function gaps(digit: readonly AutoMovieHumanoidBone[]): string {
          return faces.map((face): string => {
            let distance: number = Infinity;
            for (const part of parts)
              if (digit.includes(part.bone))
                for (const segment of part.shapes)
                  if (segment.kind === "capsule")
                    distance = Math.min(
                      distance,
                      face(segment)(part.pose)?.clearance ?? Infinity,
                    );
            return distance === Infinity
              ? "outside face"
              : `${(1000 * distance).toFixed(3)} mm`;
          }).join(" / ");
        }
        const value: string = `thumb ${gaps(thumb)}, index ${gaps(index)} (positive / negative face)`;
        return warnings.length === 0 ? { success: true, value } : { success: true, value, warnings };
      },
      retained(
        shape: IAutoMoviePhysicalShapeBox,
        frame: IAutoMovieRigidTransform,
        axis: IAutoMovieVector3 = X,
      ): ReturnType<ISelectiveSetDownGripMeasure["retained"]> {
        const palm: IHumanColliderPlacementPlaced | undefined = parts.find(
          (p): boolean => p.bone === `${side}Hand`,
        );
        return palm !== undefined && gap(palm, frame, shape) <= SELECTIVE_SET_DOWN_CONTACT
          ? hasFace(parts, ring, shape, frame, axis)
          : { success: true, value: false };
      },
      clear: (
        shape: IAutoMoviePhysicalShape,
        frame: IAutoMovieRigidTransform,
        pressed?: IHumanGripPressed,
      ): boolean =>
        parts.every(
          (part): boolean =>
            gap(part, frame, shape) +
              (pressed?.bones.includes(part.bone) === true ? pressed.by : 0) >=
            -ROUNDING,
        ),
      clearanceFailure: (shape, frame, pressed): string | undefined => {
        let margin: number = -ROUNDING;
        let failure: string | undefined;
        for (const part of parts) {
          const depth: number = pressed.bones.includes(part.bone)
            ? pressed.by
            : 0;
          for (const collider of part.shapes) {
            const distance: number =
              AutoMovieEnginePhysics.preparePhysicalShapePairDistance(
                collider,
                shape,
              )(part.pose, frame);
            const remaining: number = distance + depth;
            if (remaining >= margin) continue;
            margin = remaining;
            failure =
              `${part.bone} (${collider.id ?? collider.kind}) has ${(1000 * distance).toFixed(3)} mm signed gap to ${shape.id ?? shape.kind}` +
              ` with ${(1000 * depth).toFixed(3)} mm allowed penetration`;
          }
        }
        return failure;
      },
    };
  };
}

const ROUNDING: number = 1e-7;

function hasFace(
  parts: readonly IHumanColliderPlacementPlaced[],
  digit: readonly AutoMovieHumanoidBone[],
  shape: IAutoMoviePhysicalShapeBox,
  frame: IAutoMovieRigidTransform,
  axis: IAutoMovieVector3,
): IAutoMovieResult<boolean, IAutoMovieGeometryError, null> {
  const box: IAutoMovieRigidTransform =
    AutoMovieEngineRigidTransform.prepareCompose(frame)(shape.transform);
  const outward: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
    box.rotation,
    axis,
  );
  let face: ReturnType<typeof prepareGripFace> | undefined;
  for (const part of parts) {
    if (!digit.includes(part.bone)) continue;
    for (const segment of part.shapes) {
      if (segment.kind !== "capsule") continue;
      const capsule: IAutoMovieRigidTransform =
        AutoMovieEngineRigidTransform.prepareCompose(part.pose)(segment.transform);
      const span: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
        capsule.rotation,
        { x: 0, y: segment.halfLength, z: 0 },
      );
      const nearest: ReturnType<
        ReturnType<typeof AutoMovieEnginePhysics.preparePhysicalShapeNearest>
      > = AutoMovieEnginePhysics.preparePhysicalShapeNearest(shape, [
        segment.radius,
        segment.radius,
      ])(
        frame,
        AutoMovieEngineVector3.subtract(capsule.position, span),
        AutoMovieEngineVector3.add(capsule.position, span),
      );
      if (nearest.distance > SELECTIVE_SET_DOWN_CONTACT || nearest.distance < -ROUNDING)
        continue;
      if (AutoMovieEngineVector3.dot(nearest.normal, outward) > 1 - 1e-6)
        return {
          success: true, value: true,
          ...(face?.warnings === undefined ? {} : { warnings: face.warnings }),
        };
      // The global nearest feature can be an adjacent face or edge. A
      // pad can still bear on the stipulated finite face within the gap.
      face ??= prepareGripFace(shape, frame, axis);
      if (!face.success) return face;
      const onFace: ReturnType<ReturnType<typeof face.value>> = face.value(segment)(part.pose);
      if (
        onFace !== undefined &&
        onFace.clearance >= -ROUNDING &&
        onFace.clearance <= SELECTIVE_SET_DOWN_CONTACT
      ) return { ...face, value: true };
    }
  }
  return { success: true, value: false, ...(face?.warnings === undefined ? {} : { warnings: face.warnings }) };
}

/** Bind the finite material face, with face-local Y directed out of the box. */
function prepareGripFace(
  shape: IAutoMoviePhysicalShapeBox,
  frame: IAutoMovieRigidTransform,
  axis: IAutoMovieVector3,
): ReturnType<typeof AutoMovieEnginePhysics.preparePhysicalShapeFaceContact> {
  const forward: IAutoMovieVector3 = Math.abs(axis.x) > 0.5 ? Z : X;
  const across: IAutoMovieVector3 = AutoMovieEngineVector3.cross(axis, forward);
  function extent(direction: IAutoMovieVector3): number {
    return (
      Math.abs(direction.x) * shape.halfExtents.x +
      Math.abs(direction.y) * shape.halfExtents.y +
      Math.abs(direction.z) * shape.halfExtents.z
    );
  }
  const x: number = extent(across);
  const z: number = extent(forward);
  const box: IAutoMovieRigidTransform =
    AutoMovieEngineRigidTransform.prepareCompose(frame)(shape.transform);
  const pose: IAutoMovieRigidTransform =
    AutoMovieEngineRigidTransform.prepareCompose(box)({
      position: AutoMovieEngineVector3.scale(axis, extent(axis)),
      rotation: prepareAlignHumanHandSurface({ normal: Y, forward: Z })({
        normal: axis,
        forward,
      }),
    });
  return AutoMovieEnginePhysics.preparePhysicalShapeFaceContact(pose, [
    { x: -x, y: 0, z: -z },
    { x, y: 0, z: -z },
    { x, y: 0, z },
    { x: -x, y: 0, z },
  ]);
}
