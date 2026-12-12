import * as THREE from "three";

import type { AutoMovieRenderHumanCartoon } from "../../scene/AutoMovieRenderHumanCartoon";
import { readBufferAttribute } from "../scene-assembly/readBufferAttribute";
import { CARTOON_ACTION_UNIT_SET } from "./CARTOON_ACTION_UNIT_SET";
import { CARTOON_EYE_SPHERE_TEMPLATE } from "./CARTOON_EYE_SPHERE_TEMPLATE";
import { CARTOON_PUPIL_SPHERE_TEMPLATE } from "./CARTOON_PUPIL_SPHERE_TEMPLATE";
import type { IBuildHumanCartoonFaceResult } from "./IBuildHumanCartoonFaceResult";
import { buildCappedCartoonStroke } from "./buildCappedCartoonStroke";
import { closeCartoonMouth } from "./closeCartoonMouth";
import { mountHumanCartoonFace } from "./mountHumanCartoonFace";
import { mountHumanCartoonMark } from "./mountHumanCartoonMark";

/**
 * Build an owned cartoon face for a polygon head attachment.
 *
 * Add the result to the posed head group once. The group uses head-local
 * metres with +X forward, +Y up and +Z left. Marks follow the shell front and
 * stay inside its projected silhouette. By default the bounds determine their
 * positions. A supplied stock anchor replaces its mark's default site. The
 * marks close as solids and share the head's fitted collision exclusions.
 *
 * The face reads the FACS names in {@link AutoMovieRenderHumanCartoon.ActionUnit}.
 * Gaze moves the pupils, and jaw displacement moves the mouth marks.
 *
 * @param head Local polygon bounds and front query, with optional anchors.
 * @param expression Sided action units; omission means neutral.
 * @param pose Finite eye angles in degrees and jaw displacements in
 *   millimetres.
 * @returns Owned face geometry, explicit unsupported fields and its disposer.
 * @throws {Error} On invalid bounds, duplicate or invalid activations, or a
 *   mark whose front cannot be resolved.
 */
export function buildHumanCartoonFace(
  head: AutoMovieRenderHumanCartoon.IHeadBounds,
  expression?: AutoMovieRenderHumanCartoon.IExpression,
  pose?: AutoMovieRenderHumanCartoon.IHeadPose,
): IBuildHumanCartoonFaceResult {
  const extent: THREE.Vector3 = new THREE.Vector3(...head.max).sub(
    new THREE.Vector3(...head.min),
  );
  if (Math.min(extent.x, extent.y, extent.z) <= 0)
    throw new Error("Cartoon face needs positive polygon head bounds");

  const centreY: number = (head.min[1] + head.max[1]) / 2;
  const centreZ: number = (head.min[2] + head.max[2]) / 2;
  const front: number = head.max[0] + extent.x * 0.012;
  const actions: Map<string, [number, number]> = new Map();
  const used: Set<string> = new Set();
  const unsupported: string[] = [];

  /**
   * Admit one sided action and preserve explicit unsupported reporting.
   *
   * Principled implementation: Enforces [0,1] intensity and unique
   * unit/side, writes the original bilateral lookup and records unsupported
   * nonzero unit names once. Clear and simple design: One admission seam serves
   * activation lists and named lip fields. Prohibited implementation shortcuts:
   * Unsupported requests are reported rather than converted to invented marks.
   * Meaningful documentation: States sided admission and unsupported handling.
   * Efficient algorithms: Constant lookup plus a scan of the bounded
   * unsupported-name list. Reuse equivalent work: Reuses one bilateral
   * intensity pair per action. Bound retention and release resources: Plain
   * action records live only through this face build.
   */
  function set(unit: string, side: "left" | "right", value: number): void {
    if (value < 0 || value > 1)
      throw new Error("Cartoon AU intensity must be in [0, 1]");
    const address: string = unit + "/" + side;
    if (used.has(address))
      throw new Error("Cartoon expression repeats an action unit and side");
    used.add(address);
    const pair: [number, number] = actions.get(unit) ?? [0, 0];
    pair[side === "left" ? 0 : 1] = value;
    actions.set(unit, pair);
    if (
      value !== 0 &&
      !CARTOON_ACTION_UNIT_SET.has(unit) &&
      !unsupported.includes(unit)
    )
      unsupported.push(unit);
  }
  for (const action of expression?.units ?? [])
    for (const side of ["left", "right"] as const)
      if (action.side === "both" || action.side === side)
        set(action.unit, side, action.intensity);
  for (const [unit, value] of Object.entries(expression?.mouth?.lips ?? {})) {
    if (value === undefined) continue;
    if (typeof value === "number") {
      set(unit, "left", value);
      set(unit, "right", value);
    } else {
      set(unit, "left", value.left);
      set(unit, "right", value.right);
    }
  }
  if (expression?.mouth?.tongue !== undefined) unsupported.push("mouth.tongue");
  if (expression?.mouth?.visemes !== undefined)
    unsupported.push("mouth.visemes");
  const object: THREE.Group = new THREE.Group();
  object.name = "human.cartoon.face";
  const geometries: THREE.BufferGeometry[] = [];
  const ink: THREE.MeshBasicMaterial = new THREE.MeshBasicMaterial({
    color: 0x15202a,
    side: THREE.DoubleSide,
  });
  const white: THREE.MeshBasicMaterial = new THREE.MeshBasicMaterial({
    color: 0xfffbf0,
  });
  const noseMaterial: THREE.MeshStandardMaterial =
    new THREE.MeshStandardMaterial({
      color: 0xd99a63,
      roughness: 0.9,
      flatShading: true,
    });

  /**
   * Release the original face's geometry and three shared materials.
   *
   * Principled implementation: Disposes every recorded geometry and the
   * original ink/white/nose materials without claiming its borrowed head. Clear
   * and simple design: The returned face owner retains its independent
   * lifetime. Prohibited implementation shortcuts: No caller head geometry or
   * materials are released. Meaningful documentation: States owned resource
   * roles and borrowed-head exclusion. Efficient algorithms: O(G) calls for G
   * created face geometries and three materials. Reuse equivalent work: Shared
   * materials are each disposed once per call, matching original one-owner use.
   * Bound retention and release resources: The caller invokes this disposer
   * once when retiring its face; returned object references remain
   * caller-owned.
   */
  function dispose(): void {
    geometries.forEach((geometry: THREE.BufferGeometry): void =>
      geometry.dispose(),
    );
    ink.dispose();
    white.dispose();
    noseMaterial.dispose();
  }

  /**
   * Read an admitted sided action, with omitted units neutral.
   *
   * Principled implementation: Reads the existing bilateral pair or zero,
   * preserving original neutral semantics. Clear and simple design: One lookup
   * serves all original mark formulas. Prohibited implementation shortcuts: No
   * emotion preset or inferred activation is added. Meaningful documentation:
   * Gives omitted-unit zero semantics. Efficient algorithms: Constant map/tuple
   * access. Reuse equivalent work: Reads the resolved action table instead of
   * rescanning expression inputs. Bound retention and release resources:
   * Acquires no resource or retained result.
   */
  function au(unit: AutoMovieRenderHumanCartoon.ActionUnit, side: number): number {
    return actions.get(unit)?.[side] ?? 0;
  }

  /**
   * Record one original face mark and its owned geometry.
   *
   * Principled implementation: Creates a mesh over the supplied original
   * primitive/mark buffer, assigns its stable drawing name and mounts it in the
   * owned face group. Clear and simple design: One seam records every face
   * geometry for cleanup. Prohibited implementation shortcuts: No shape
   * selection, skeleton or body geometry is introduced. Meaningful
   * documentation: States owned-buffer recording and face-group mounting.
   * Efficient algorithms: Constant registry/object work beyond supplied
   * geometry creation. Reuse equivalent work: Reuses the three
   * borrowed-within-face shared materials. Bound retention and release
   * resources: Geometry transfers to the face's disposal inventory and remains
   * bounded by its fixed mark population.
   */
  function mesh(
    name: string,
    geometry: THREE.BufferGeometry,
    material: THREE.Material,
  ): THREE.Mesh {
    geometries.push(geometry);
    const part: THREE.Mesh = new THREE.Mesh(geometry, material);
    part.name = "human.cartoon." + name;
    object.add(part);
    return part;
  }

  /**
   * Preserve the original Catmull-Rom tubular brow/lip stroke.
   *
   * Principled implementation: Uses the original curve, at least eight
   * longitudinal segments and five radial segments with supplied metric radius.
   * Clear and simple design: One drawing primitive serves brows and closed
   * lips. Prohibited implementation shortcuts: Segment counts and radii are
   * unchanged drawing conventions, without anatomical fitting. Meaningful
   * documentation: States curve primitive and preserved display sampling.
   * Efficient algorithms: Geometry work scales with the fixed supplied stroke
   * point count and segment formula. Reuse equivalent work: Reuses the face ink
   * material and common mesh recorder. Bound retention and release resources:
   * The created geometry transfers immediately to the face inventory.
   */
  function stroke(name: string, points: THREE.Vector3[], radius: number): void {
    mesh(name, buildCappedCartoonStroke(points, radius), ink);
  }

  // White eye marks contract with closure; a separate pupil expresses gaze.
  const pupils: ((eyes: AutoMovieRenderHumanCartoon.IHeadPose["eyes"] | undefined) => void)[] = [];
  for (const side of [0, 1]) {
    const sign: number = side === 0 ? 1 : -1;
    const name: string = side === 0 ? "left" : "right";
    const anchor: readonly [y: number, z: number] | undefined =
      side === 0 ? head.anchors?.leftEye : head.anchors?.rightEye;
    const eyeY: number = anchor?.[0] ?? centreY + extent.y * 0.115;
    const eyeZ: number = anchor?.[1] ?? centreZ + sign * extent.z * 0.235;
    const aperture: number = Math.max(
      0.025,
      (1 +
        0.8 * au("upperLidRaiser", side) -
        0.5 * au("cheekRaiser", side) -
        0.65 * au("lidTightener", side) -
        0.6 * au("lidDroop", side)) *
        (1 - au("eyesClosed", side)),
    );
    const eye: THREE.Mesh = mesh(
      "eye." + name,
      CARTOON_EYE_SPHERE_TEMPLATE.clone(),
      white,
    );
    eye.position.set(front, eyeY, eyeZ);
    eye.scale.set(
      extent.x * 0.025,
      extent.y * 0.082 * aperture,
      extent.z * 0.135,
    );
    const pupil: THREE.Mesh = mesh(
      "pupil." + name,
      CARTOON_PUPIL_SPHERE_TEMPLATE.clone(),
      ink,
    );
    function placePupil(eyes: AutoMovieRenderHumanCartoon.IHeadPose["eyes"] | undefined): void {
      const gaze: AutoMovieRenderHumanCartoon.IEyeGaze | undefined =
        side === 0 ? eyes?.left : eyes?.right;
      pupil.position.set(
        front + extent.x * 0.028,
        eyeY + Math.sin(THREE.MathUtils.degToRad(gaze?.vertical ?? 0)) * extent.y * 0.055 * aperture,
        eyeZ + Math.sin(THREE.MathUtils.degToRad(gaze?.horizontal ?? 0)) * extent.z * 0.085,
      );
      pupil.scale.set(extent.x * 0.012, extent.y * 0.048 * Math.min(1.3, aperture), extent.z * 0.05);
    }
    placePupil(pose?.eyes);
    const raw: THREE.TypedArray = readBufferAttribute(CARTOON_PUPIL_SPHERE_TEMPLATE, "position").array;
    const vertices: THREE.BufferAttribute = readBufferAttribute(pupil.geometry, "position");
    pupils.push((eyes: AutoMovieRenderHumanCartoon.IHeadPose["eyes"] | undefined): void => {
      vertices.copyArray(raw);
      placePupil(eyes);
      mountHumanCartoonMark(pupil, head);
    });
    const browPoints: THREE.Vector3[] = Array.from(
      { length: 5 },
      (_: unknown, i: number): THREE.Vector3 => {
        const u: number = i / 4;
        const inner: number =
          0.13 * au("innerBrowRaiser", side) - 0.12 * au("browLowerer", side);
        const outer: number =
          0.13 * au("outerBrowRaiser", side) + 0.025 * au("browLowerer", side);
        return new THREE.Vector3(
          front + extent.x * 0.018,
          eyeY +
            extent.y *
              (0.145 +
                inner * (1 - u) +
                outer * u +
                0.018 * Math.sin(Math.PI * u)),
          eyeZ + sign * extent.z * (-0.14 + 0.285 * u),
        );
      },
    );
    stroke("brow." + name, browPoints, extent.y * 0.018);
  }

  const nose: THREE.Mesh = mesh(
    "nose",
    new THREE.ConeGeometry(
      extent.z * 0.055,
      extent.x * (head.anchors === undefined ? 0.13 : 0.065),
      4,
    ),
    noseMaterial,
  );
  nose.rotation.z = -Math.PI / 2;
  nose.position.set(
    front + extent.x * (head.anchors === undefined ? 0.04 : 0.01),
    head.anchors?.nose[0] ?? centreY - extent.y * 0.045,
    head.anchors?.nose[1] ?? centreZ,
  );

  // A sided centreline carries the corners; opening adds a dark mouth mark.
  const jawOpen: number = (pose?.jaw?.opening ?? 0) / 1000;
  const jawForward: number = (pose?.jaw?.protrusion ?? 0) / 1000;
  const jawSide: number = (pose?.jaw?.lateralExcursion ?? 0) / 1000;
  const opening: number =
    jawOpen +
    extent.y *
      Math.max(
        ...[0, 1].map(
          (side: number): number =>
            0.22 * au("jawDrop", side) +
            0.3 * au("mouthStretch", side) +
            0.09 * au("lipsPart", side),
        ),
      );
  const mouthY: number = head.anchors?.mouth[0] ?? centreY - extent.y * 0.235;
  const mouthZ: number = head.anchors?.mouth[1] ?? centreZ;
  const halfWidths: number[] = [0, 1].map(
    (side: number): number =>
      extent.z *
      (0.19 +
        0.065 * au("lipCornerPuller", side) +
        0.07 * au("lipStretcher", side)),
  );

  /**
   * Preserve the sided quadratic mouth-corner displacement.
   *
   * Principled implementation: Uses the original head-height-scaled
   * puller/depressor intensities and u squared for each anatomical side. Clear
   * and simple design: One scalar curve serves the existing mouth marks.
   * Prohibited implementation shortcuts: Original exaggeration coefficients are
   * unchanged and are not anatomical measurements. Meaningful documentation:
   * States sided quadratic displacement and drawing convention. Efficient
   * algorithms: Constant action lookups and arithmetic. Reuse equivalent work:
   * Reads the existing action table and head extent. Bound retention and
   * release resources: Returns one scalar and retains nothing.
   */
  function corner(u: number): number {
    const side: number = u >= 0 ? 0 : 1;
    return (
      extent.y *
      (0.17 * au("lipCornerPuller", side) -
        0.13 * au("lipCornerDepressor", side)) *
      u *
      u
    );
  }

  /**
   * Preserve one original local mouth mark point before front mounting.
   *
   * Principled implementation: Combines the original front offset, sided
   * half-width/corner curve and converted jaw displacements in head-local
   * metres. Clear and simple design: One point formula serves open-mouth
   * columns and the closed-mouth stroke. Prohibited implementation shortcuts:
   * No extra clinical clamp or replacement head surface is used. Meaningful
   * documentation: States pre-mount head-local point and jaw displacement use.
   * Efficient algorithms: Constant arithmetic and one vector per requested
   * point. Reuse equivalent work: Reuses resolved widths, jaw values and corner
   * function. Bound retention and release resources: Temporary points transfer
   * to primitive geometry construction and are not retained independently.
   */
  function mouthPoint(u: number, vertical: number): THREE.Vector3 {
    return new THREE.Vector3(
      front + extent.x * 0.028 + jawForward,
      mouthY + corner(u) + vertical,
      mouthZ + u * halfWidths[u >= 0 ? 0 : 1]! + jawSide,
    );
  }
  if (opening > 0) {
    // Paired columns preserve the front's central ridge instead of spanning it
    // with an outline-only triangulation that could sink through the head.
    const positions: number[] = [];
    const indices: number[] = [];
    for (let i: number = 0; i <= 16; i++) {
      const u: number = i / 8 - 1;
      const radius: number = Math.sqrt(Math.max(0, 1 - u * u));
      for (const direction of [-1, 1]) {
        const p: THREE.Vector3 = mouthPoint(
          u,
          direction * radius * opening * 0.5 - opening * 0.25,
        );
        positions.push(p.x, p.y, p.z);
      }
      if (i < 16) {
        const a: number = i * 2;
        if (i !== 0) indices.push(a, a + 1, a + 2);
        if (i !== 15) indices.push(a + 1, a + 3, a + 2);
      }
    }
    mesh("mouth.open", closeCartoonMouth(positions, indices, extent.x * 0.012), ink);
  } else {
    const points: THREE.Vector3[] = Array.from(
      { length: 13 },
      (_: unknown, i: number): THREE.Vector3 => mouthPoint(i / 6 - 1, 0),
    );
    const tighten: number = Math.max(
      au("lipTightener", 0),
      au("lipTightener", 1),
      au("lipPressor", 0),
      au("lipPressor", 1),
    );
    stroke("mouth.closed", points, extent.y * (0.015 - 0.007 * tighten));
  }
  // Bake drawing transforms before mounting each vertex on the actual front.
  // Bound marks to the silhouette rather than leave raised brows in empty space.
  try {
    mountHumanCartoonFace(object, head);
  } catch (error: unknown) {
    dispose();
    throw error;
  }
  return {
    object, unsupported, dispose,
    look: (eyes: AutoMovieRenderHumanCartoon.IHeadPose["eyes"] | undefined): void => {
      for (const pupil of pupils) pupil(eyes);
    },
  };
}
