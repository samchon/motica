import type {
  IAutoMovieConstraintError,
  IAutoMovieMotionGeometry,
  IAutoMoviePhysicalHullFaces,
  IAutoMovieRigidTransform,
  IAutoMovieResult,
} from "@automovie/interface";

import {
  readPhysicalShapeHull,
} from "../convex-hull/physical-hull/readPhysicalShapeHull";

export function admitMotionGeometry(
  geometry: IAutoMovieMotionGeometry,
): IAutoMovieResult<null, IAutoMovieConstraintError> {
  /*
   * Admit geometry and observed frames without borrowing the native mass/tree
   * contract. Every collider still has a solid shape, material, local frame and
   * known joint carriers.
   */
  function name(value: string): boolean {
    return value.trim().length > 0;
  }
  function positive(value: number): boolean {
    return value > 0;
  }
  function nonnegative(value: number): boolean {
    return value >= 0;
  }
  function transform(value: IAutoMovieRigidTransform): boolean {
    return (
      Math.abs(
        Math.hypot(
          value.rotation.x,
          value.rotation.y,
          value.rotation.z,
          value.rotation.w,
        ) - 1,
      ) <= 1e-6
    );
  }
  if (!geometry.segments.length)
    return invalid("segments", geometry.segments.length, "a nonempty set of carriers", "Invalid motion geometry population");
  for (const [index, material] of geometry.materials.entries()) {
    if (
      !name(material.id) ||
      geometry.materials
        .slice(0, index)
        .some((earlier): boolean => earlier.id === material.id) ||
      !nonnegative(material.compliance) ||
      (material.maximumCompression !== undefined &&
        !positive(material.maximumCompression)) ||
      (material.compliance > 0 && !positive(material.maximumCompression!))
    )
      return invalid(`materials[${index}]`, material, "a unique material with admitted compression", "Invalid motion geometry material");

  }
  const bones: string[] = [];
  for (const [index, segment] of geometry.segments.entries()) {
    if (
      !name(segment.bone) ||
      bones.includes(segment.bone) ||
      !segment.shapes.length
    )
      return invalid(`segments[${index}]`, segment.bone, "a named carrier with rigid shapes", "Invalid motion geometry carrier");
    bones.push(segment.bone);
    for (const [at, shape] of segment.shapes.entries()) {
      const field: string = `segments[${index}].shapes[${at}]`;
      const material:
        | IAutoMovieMotionGeometry["materials"][number]
        | undefined = geometry.materials.find(
          (candidate): boolean => candidate.id === shape.material,
        );
      if (
        !name(shape.id) ||
        segment.shapes
          .slice(0, at)
          .some((earlier): boolean => earlier.id === shape.id) ||
        !material ||
        !transform(shape.transform)
      )
        return invalid(field, shape, "a named shape, reference and rigid frame", "Invalid motion geometry shape reference or frame");

      let radius: number;
      if (shape.kind === "box") {
        if (
          ![
            shape.halfExtents.x,
            shape.halfExtents.y,
            shape.halfExtents.z,
          ].every(positive)
        )
          return invalid(`${field}.halfExtents`, shape.halfExtents, "positive half extents", "Invalid motion geometry box");
        radius = Math.min(
          shape.halfExtents.x,
          shape.halfExtents.y,
          shape.halfExtents.z,
        );
      } else if (shape.kind === "sphere" || shape.kind === "capsule") {
        if (
          !positive(shape.radius) ||
          (shape.kind === "capsule" && !nonnegative(shape.halfLength))
        )
          return invalid(field, shape, "a positive radius and nonnegative length", "Invalid motion geometry round shape");
        radius = shape.radius;
      } else {
        if (shape.points.length < 4)
          return invalid(`${field}.points`, shape.points, "four or more convex points enclosing volume", "Invalid motion geometry hull");
        const hull: IAutoMoviePhysicalHullFaces.IHull =
          readPhysicalShapeHull(shape);
        // Convex by contract: the points span a volume and none lies inside.
        if (hull.faces.length < 4 || hull.buried > hull.tolerance)
          return invalid(`${field}.points`, shape.points, "a volume with all vertices on its hull", "Invalid motion geometry hull");
        radius = hull.depth;
      }
      if (material.compliance > 0 && material.maximumCompression! >= radius)
        return invalid(field, material.maximumCompression, "compression smaller than the shape radius", "Invalid motion geometry rigid core");
    }
  }
  for (const [index, joint] of geometry.joints.entries()) {
    if (
      !name(joint.id) ||
      geometry.joints
        .slice(0, index)
        .some((earlier): boolean => earlier.id === joint.id) ||
      !bones.includes(joint.parent) ||
      !bones.includes(joint.child) ||
      joint.parent === joint.child ||
      !transform(joint.parentFrame) ||
      !transform(joint.childFrame)
    )
      return invalid(`joints[${index}]`, joint, "distinct known carriers and rigid joint frames", "Invalid motion geometry joint carrier or frame");
    for (const [at, axis] of joint.axes.entries()) {
      if (
        joint.axes
          .slice(0, at)
          .some((earlier): boolean => earlier.axis === axis.axis) ||
        axis.minimum < -Math.PI ||
        axis.maximum > Math.PI ||
        axis.minimum > axis.maximum
      )
        return invalid(`joints[${index}].axes[${at}]`, axis, "a unique axis within its ordered angle range", "Invalid motion geometry joint axis");
    }
  }
  for (const [index, witness] of (geometry.witnesses ?? []).entries()) {
    if (!name(witness) || bones.includes(witness))
      return invalid(`witnesses[${index}]`, witness, "a unique witness name", "Invalid motion geometry witness");
    bones.push(witness);
  }
  return { success: true, value: null };

  function invalid(path: string, value: unknown, expected: string, reason: string): IAutoMovieResult.IFailure<null, IAutoMovieConstraintError> {
    return {
      success: false,
      value: null,
      errors: [{ domain: "constraint", kind: "physics", severity: "error", path: `$input.${path}`, value, expected, reason, fix: `Supply ${expected}.` }],
    };
  }
}
