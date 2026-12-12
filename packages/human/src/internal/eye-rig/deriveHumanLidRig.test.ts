import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { nclose } from "@automovie/config";
import { AutoMovieEngineKinematics, AutoMovieEngineSkinning } from "@automovie/engine";
import type {
  AutoMovieQuaternionTuple,
  AutoMovieSkinHelperBone,
  AutoMovieSkinJoint,
  AutoMovieVector3Tuple,
  IAutoMovieConstructionRealization,
  IAutoMovieBone,
  IAutoMovieExpressionJoint,
  IAutoMovieHelperBone,
  IAutoMovieHelperPose,
  IAutoMovieJointPose,
  IAutoMovieMeshMorphTarget,
  IAutoMoviePose,
  IAutoMovieQuaternion,
  IAutoMovieResolvedBone,
  IAutoMovieSkeleton,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { IHumanRigidMotion } from "../face-units/IHumanRigidMotion";
import type { IHumanDerivedSkinRig } from "../skin-rig/IHumanDerivedSkinRig";
import { deriveHumanJawRig } from "../skin-rig/deriveHumanJawRig";
import { deriveHumanSkinSkeleton } from "../skin-rig/deriveHumanSkinSkeleton";
import { prepareHumanSkinTargetShape } from "../skin-rig/prepareHumanSkinTargetShape";
import { createHumanSkinTubeFace } from "../test/skin-rig/createHumanSkinTubeFace";
import { createHumanSkinTubeFrames } from "../test/skin-rig/createHumanSkinTubeFrames";
import { HUMAN_LID_LAW } from "./HUMAN_LID_LAW";
import type { IHumanLidPoint } from "./IHumanLidPoint";
import type { IHumanLidRig } from "./IHumanLidRig";
import type { IHumanLidSample } from "./IHumanLidSample";
import type { IHumanLidShift } from "./IHumanLidShift";
import { blendHumanSkinMotions } from "./blendHumanSkinMotions";
import { closeHumanLidMargins } from "./closeHumanLidMargins";
import { deriveHumanLidMargins } from "./deriveHumanLidMargins";
import { deriveHumanLidRig } from "./deriveHumanLidRig";
import { extendHumanLidShares } from "./extendHumanLidShares";
import { prepareHumanLidChords } from "./prepareHumanLidChords";
import { prepareHumanLidSurface } from "./prepareHumanLidSurface";
import { prepareHumanLidTargets } from "./prepareHumanLidTargets";
import { projectHumanLidMargins } from "./projectHumanLidMargins";
import { weighHumanLids } from "./weighHumanLids";

/** A synthetic globe radius, metres. */
const RADIUS: number = 0.012;

/** The synthetic fissure's margins, degrees above the gaze axis. */
const UPPER: number = 12;
const LOWER: number = -25;

/**
 * Two spherical globes on the tube skeleton's eyes and a lid sheet over each
 * at 0.2 mm, open between the margins, each lid's share falling from 0.9 at
 * its margin to none 45 to 58 degrees away.
 */
function syntheticLids(): {
  rig: IHumanDerivedSkinRig;
  restBones: readonly IAutoMovieResolvedBone[];
  lids: IHumanLidRig;
  input: Parameters<typeof deriveHumanLidRig>[0];
  positions: number[];
} {
  const frames = createHumanSkinTubeFrames();
  const rig: IHumanDerivedSkinRig = deriveHumanSkinSkeleton(
    frames,
    deriveHumanJawRig(frames.get("eye")!.origin, createHumanSkinTubeFace().mouth),
    "lids",
  );
  const restBones = AutoMovieEngineKinematics.prepareResolvePose(
    rig.skeleton,
    rig.jointAxes,
    rig.restFrames,
  )({ skeleton: "lids", root: null, joints: [] });
  const globe: number[] = [];
  for (let i: number = 0; i <= 36; ++i)
    for (let j: number = 0; j < 36; ++j) {
      const a: number = (i * Math.PI) / 36;
      const b: number = (j * 2 * Math.PI) / 36;
      globe.push(
        RADIUS * Math.cos(a),
        RADIUS * Math.sin(a) * Math.cos(b),
        RADIUS * Math.sin(a) * Math.sin(b),
      );
    }
  const positions: number[] = [];
  const upper: number[] = [];
  const lower: number[] = [];
  const eyes = (["leftEye", "rightEye"] as const).map((bone) => {
    const centre = rig.jointPositions.get(bone)!;
    for (let phi: number = -70; phi <= 70; phi += 1)
      for (let theta: number = -30; theta <= 30; theta += 2) {
        if (phi > LOWER && phi < UPPER) continue;
        const p: number = (phi * Math.PI) / 180;
        const t: number = (theta * Math.PI) / 180;
        const r: number = RADIUS + 0.0002;
        positions.push(
          centre[0] + r * Math.cos(p) * Math.cos(t),
          centre[1] + r * Math.sin(p),
          centre[2] + r * Math.cos(p) * Math.sin(t),
        );
        upper.push(phi >= UPPER ? 0.9 * (1 - (phi - UPPER) / 58) : 0);
        lower.push(phi <= LOWER ? 0.9 * (1 - (LOWER - phi) / 45) : 0);
      }
    return {
      bone,
      rest: rig.skeleton.bones.find((b: IAutoMovieBone): boolean => b.bone === bone)!.rest,
      centre,
      globe,
    };
  });
  const input: Parameters<typeof deriveHumanLidRig>[0] = {
    positions,
    upper: Float64Array.from(upper),
    lower: Float64Array.from(lower),
    eyes,
    head: restBones.find((b: IAutoMovieResolvedBone): boolean => b.bone === "head")!
      .worldRotation,
  };
  const lids: IHumanLidRig | null = deriveHumanLidRig(input);
  assert.ok(lids !== null, "the synthetic lids rest on their globes");
  return { rig, restBones, lids, input, positions };
}

describe("deriveHumanLidRig", (): void => {
  /** Project the free second vertex while the first and third stay pinned. */
  function projectTriangle(
    rest: readonly AutoMovieVector3Tuple[],
    free: AutoMovieVector3Tuple = rest[1]!,
  ): ReadonlyMap<number, IHumanLidSample> {
    const points: Map<number, IHumanLidPoint> = new Map();
    const samples: Map<number, IHumanLidSample> = new Map();
    rest.forEach((p: AutoMovieVector3Tuple, v: number): void => {
      const gap: number = Math.hypot(...p) - RADIUS;
      points.set(v, {
        rest: p, latitude: Math.atan2(p[2], Math.hypot(p[0], p[1])),
        elevation: Math.atan2(p[1], p[0]), gap,
        spread: 0, turn: 0, roll: 0, lift: 0,
      });
      const point: AutoMovieVector3Tuple = v === 1 ? [...free] : [...p];
      samples.set(v, {
        point, posed: [...point], gap, upper: 0, lower: 0, conform: 1,
      });
    });
    function radius(): number {
      return RADIUS;
    }
    const project: ReturnType<typeof prepareHumanLidChords> =
      prepareHumanLidChords(points, [0, 1, 2], new Map([[0, 0], [2, 0]]), radius);
    project(samples, radius);
    return samples;
  }

  /**
   * A stationary chord's nearest point can lie anywhere on the closed interval.
   *
   * @evidence contracts/development/common.md#meaningful-documentation The
   * radial edge is closest at its pinned end. The oblique edge is closest
   * between that end and the midpoint. Neither needs a correction.
   * @evidence contracts/development/testing.md#behavioral-verification Bind
   * and project the lining with the same spherical surface on both calls.
   * @evidence contracts/development/testing.md#independent-expectations The
   * whole triangle lies in the half-space x > RADIUS. A rest sample stays
   * fixed even if the edge midpoint has more clearance than the pin.
   */
  test.each([0, 0.18])("a clear resting lining stays fixed at angle %s", (angle: number): void => {
    const r: number = 1.01 * RADIUS;
    const length: number = 1.02 * RADIUS;
    const rest: AutoMovieVector3Tuple[] = [
      [r, 0, 0], [length * Math.cos(angle), length * Math.sin(angle), 0], [r, 0, r],
    ];
    const samples: ReadonlyMap<number, IHumanLidSample> = projectTriangle(rest);
    for (const [v, sample] of samples)
      assert.deepEqual(sample.point, rest[v]);
  });

  /**
   * A lining triangle has one movable corner and a fixed posterior edge.
   *
   * @evidence contracts/development/common.md#meaningful-documentation The two
   * near corners start on a short safe arc. The third lies directly above the first.
   * @evidence contracts/development/testing.md#behavioral-verification Turn the
   * free endpoint through 18 or 90 degrees and project the actual triangle.
   * @evidence contracts/development/testing.md#independent-expectations The
   * fixed edge holds. Its vertical direction means the nearest point on the
   * triangle to the origin is on the opposite horizontal chord.
   */
  test.each([false, true])("the lining clears the sphere with one free endpoint, unequal radii %s", (unequal: boolean): void => {
    const r: number = unequal ? RADIUS * 1.002 : RADIUS + 0.00003;
    // The second chord clears the sphere at rest by 0.02% of the radius.
    const angle: number = unequal ? 2 * Math.acos(1.0002 / 1.002) : 0.04;
    const turn: number = unequal ? Math.PI / 10 : Math.PI / 2;
    const length: number = unequal ? RADIUS * 1.02 : r;
    const rest: AutoMovieVector3Tuple[] = [
      [r, 0, 0], [r * Math.cos(angle), r * Math.sin(angle), 0], [r, 0, 3 * r],
    ];
    const samples: ReadonlyMap<number, IHumanLidSample> = projectTriangle(rest, [
      length * Math.cos(turn), length * Math.sin(turn), 0,
    ]);
    // The bound is the same picometre resolution as the depth projection.
    for (const v of [0, 2])
      for (let axis: number = 0; axis < 3; ++axis)
        assert.ok(nclose(samples.get(v)!.point[axis]!, rest[v]![axis]!, 1e-12));
    const [x, y, z]: AutoMovieVector3Tuple = samples.get(1)!.point;
    const midpoint: number = Math.hypot(r + x, y, z) / 2;
    assert.ok(midpoint >= RADIUS, `the midpoint entered the sphere by ${RADIUS - midpoint} m`);
    // The perpendicular from the origin lands on the segment or its nearest endpoint.
    const area: number = r * Math.hypot(y, z);
    const distance: number = x >= r ? r : area / Math.hypot(x - r, y, z);
    assert.ok(distance >= RADIUS, `the chord entered the sphere by ${RADIUS - distance} m`);
  });

  /**
   * Check the first lining edge behind a closing margin on a spherical eye.
   *
   * @evidence contracts/development/common.md#meaningful-documentation The posterior
   * edge moves to the equator while the lining starts outside the globe.
   * @evidence contracts/development/testing.md#behavioral-verification Bind the
   * pocket on its triangle mesh and project the posed aperture.
   * @evidence contracts/development/testing.md#independent-expectations The distance
   * to the sphere centre must reach the globe radius on the entire segment.
   * Equal radial clearance at both ends makes its midpoint the closest point.
   */
  test("closing the aperture carries the orbital lining without driving an edge through the globe", (): void => {
    const { lids }: ReturnType<typeof syntheticLids> = syntheticLids();
    const gap: number = 0.00003;
    const a: number = 0.3;
    const end: number = 0.8;
    const points: AutoMovieVector3Tuple[] = [];
    function add(angle: number, lateral: number = 0): void {
      const x: number = Math.sqrt((RADIUS + gap) ** 2 - lateral ** 2);
      points.push([x * Math.cos(angle), x * Math.sin(angle), lateral]);
    }
    add(0, -end * RADIUS);
    add(a);
    add(0, end * RADIUS);
    add(-a);
    add(a + 0.04);
    add(a + 0.08);
    const side: IHumanLidRig.ISide = {
      ...lids.sides[0]!,
      centre: [0, 0, 0],
      equator: RADIUS,
      margins: [[0, 1, 2], [0, 3, 2]],
      vertices: points.map((_: AutoMovieVector3Tuple, i: number): number => i),
      gaps: new Float64Array(points.length).fill(gap),
    };
    const rig: IHumanLidRig = {
      ...lids,
      sides: [side],
      upper: new Float64Array([0, 1, 0, 0, 0, 0]),
      lower: new Float64Array([0, 0, 0, 1, 0, 0]),
      influence: new Map(),
    };
    const weights: number[] = points.flatMap((): number[] => [1, 0, 0, 0]);
    weighHumanLids(
      rig, ["head", side.upper, side.lower],
      new Array<number>(weights.length).fill(0), weights,
      {
        positions: points.flat(),
        indices: [0, 1, 4, 1, 2, 4, 0, 4, 5, 2, 5, 4],
        coordinates: new Array<number>(3 * points.length).fill(0),
        owners: ["eye.pocket"],
      },
      Int32Array.from(side.vertices),
    );
    const samples: Map<number, IHumanLidSample> = new Map();
    points.forEach((p: AutoMovieVector3Tuple, i: number): void => {
      const point: AutoMovieVector3Tuple = i === 1 || i === 3 ? [RADIUS + gap, 0, 0] : [...p];
      samples.set(i, {
        point, posed: [...point], gap, upper: rig.upper[i]!, lower: rig.lower[i]!, conform: 1,
      });
    });
    projectHumanLidMargins(side, 0.1, 0.1, samples, (): number => RADIUS, 1, 0, new Map());
    const edge: AutoMovieVector3Tuple = samples.get(1)!.point;
    const next: AutoMovieVector3Tuple = samples.get(4)!.point;
    assert.ok(next[1] > edge[1], "the lining folded over the closed upper edge");
    for (const point of [edge, next]) {
      const clearance: number = Math.hypot(...point) - RADIUS;
      assert.ok(clearance >= 0, "the vertex entered the globe");
      // Only roundoff and the picometre depth solve affect this synthetic sphere.
      assert.ok(nclose(clearance, gap, 1e-11));
    }
    const distance: number = Math.hypot(...edge.map(
      (x: number, i: number): number => (x + next[i]!) / 2,
    ));
    assert.ok(distance >= RADIUS, `the chord entered the globe by ${RADIUS - distance} m`);
  });

  /**
   * Common pitch must preserve the lateral order of a spherical aperture.
   *
   * @evidence contracts/development/common.md#meaningful-documentation
   * The canthi sit at different fractions of the globe's radius. A twist
   * fixes both corners without bending one side across the adjacent skin.
   * @evidence contracts/development/testing.md#behavioral-verification
   * Project a triangulated aperture and read the posed directions.
   * @evidence contracts/development/testing.md#independent-expectations
   * Rotation about the lateral axis leaves z unchanged. Zero slopes and
   * reflection symmetry of cubic Hermite interpolation give half the
   * angle halfway between the centre and either endpoint.
   */
  test("common pitch preserves lateral coordinates up to both canthi", (): void => {
    const { lids }: ReturnType<typeof syntheticLids> = syntheticLids();
    const gap: number = 0.0002;
    const r: number = RADIUS + gap;
    const points: AutoMovieVector3Tuple[] = [
      [0.8 * r, 0, -0.6 * r],
      [0.8 * r, 0.6 * r, 0],
      [0.6 * r, 0, 0.8 * r],
      [0.8 * r, -0.6 * r, 0],
      [Math.sqrt(0.91) * r, 0, -0.3 * r],
      [Math.sqrt(0.84) * r, 0, 0.4 * r],
    ];
    const vertices: number[] = points.map((_: AutoMovieVector3Tuple, v: number): number => v);
    const side: IHumanLidRig.ISide = {
      ...lids.sides[0]!,
      centre: [0, 0, 0],
      radius: (): number => RADIUS,
      equator: RADIUS,
      margins: [[0, 1, 2], [0, 3, 2]],
      vertices,
      gaps: new Float64Array(points.length).fill(gap),
    };
    const surface: IHumanLidRig.ISide["surface"] = prepareHumanLidSurface(
      side,
      {
        positions: points.flat(), indices: [0, 1, 2, 0, 2, 3],
        coordinates: new Array<number>(3 * points.length).fill(0),
        owners: ["eye.pocket"],
      },
      new Map(),
      Int32Array.from(vertices),
    );
    assert.ok(surface);
    const samples: Map<number, IHumanLidSample> = new Map();
    points.forEach((p: AutoMovieVector3Tuple, v: number): void => {
      samples.set(v, {
        point: [...p], posed: [...p], gap, upper: 0, lower: 0, conform: 1,
      });
    });
    const pitch: number = Math.PI / 6;
    surface.project(samples, side.radius, 0, pitch, new Map());
    const fractions: number[] = [0, 1, 0, 1, 0.5, 0.5];
    for (const v of vertices) {
      const [x, y, z]: AutoMovieVector3Tuple = points[v]!;
      const [px, py, pz]: AutoMovieVector3Tuple = samples.get(v)!.point;
      // Closed-form rotations on a sphere incur only rounding error.
      assert.ok(nclose(pz, z, 1e-12), `lateral drift at ${v} by ${pz - z} m`);
      assert.ok(nclose(Math.atan2(py, px), Math.atan2(y, x) - pitch * fractions[v]!, 1e-12));
    }
  });

  /**
   * Continue the anterior motion over the entire orbital support.
   *
   * @evidence contracts/development/common.md#meaningful-documentation The
   * outer skin vertex lies beyond the one-third-radius conformity band.
   * @evidence contracts/development/testing.md#behavioral-verification Project
   * a posed eye with a moving rim or a moving facial boundary.
   * @evidence contracts/development/testing.md#independent-expectations The
   * free corner of an isosceles right triangle has equal cotangent weights
   * to both anchors. A 2-degree turn from 179 to -179 degrees puts the
   * midpoint at 180 degrees while the rim case gives half the pitch.
   */
  test.each([false, true])("the outer orbital skin takes the angular mean, rear chart %s", (rear: boolean): void => {
    const { lids }: ReturnType<typeof syntheticLids> = syntheticLids();
    const r: number = RADIUS + 0.0002;
    const x: number = RADIUS + 0.006;
    const offset: number = 0.004;
    const angle: number = rear ? 179 * Math.PI / 180 : 0;
    const cosine: number = Math.cos(angle);
    const sine: number = Math.sin(angle);
    function place(distance: number, lateral: number): AutoMovieVector3Tuple {
      return [distance * cosine, distance * sine, lateral];
    }
    const vertices: number[] = rear ? [0, 1, 2, 3, 5] : [0, 1, 2, 3, 4, 5];
    const points: AutoMovieVector3Tuple[] = [
      [0.8 * r, 0, -0.6 * r], [0.8 * r, 0.6 * r, 0],
      [0.8 * r, 0, 0.6 * r], [0.8 * r, -0.6 * r, 0],
      place(x - offset, 0), place(x, offset), place(x + offset, 0),
    ];
    const gaps: Float64Array = Float64Array.from(
      points, (p: AutoMovieVector3Tuple): number => Math.hypot(...p) - RADIUS,
    );
    const side: IHumanLidRig.ISide = {
      ...lids.sides[0]!,
      centre: [0, 0, 0],
      radius: (): number => RADIUS,
      equator: RADIUS,
      margins: [[0, 1, 2], [0, 3, 2]],
      vertices,
      gaps: Float64Array.from(vertices, (v: number): number => gaps[v]!),
    };
    const binding: IHumanLidRig.ISide["surface"] = prepareHumanLidSurface(
      side,
      {
        positions: points.flat(), indices: [4, 5, 6],
        coordinates: points.flatMap((_: AutoMovieVector3Tuple, i: number): number[] =>
          [i < 4 ? 0 : 1, 0, 0],
        ),
        owners: ["eye.pocket", "trunk"],
      },
      rear ? new Map() : new Map([[4, 1]]),
      Int32Array.from([0, 1, 2, 3, 4, 5, 6]),
    );
    assert.ok(binding);
    const samples: Map<number, IHumanLidSample> = new Map();
    points.forEach((p: AutoMovieVector3Tuple, i: number): void => {
      samples.set(i, {
        point: [...p], posed: [...p], gap: gaps[i]!,
        upper: 0, lower: 0, conform: 0,
      });
    });
    const pitch: number = rear ? 0 : Math.PI / 6;
    binding.project(samples, side.radius, 0, pitch, new Map<number, IHumanLidShift>([
      [6, { position: [0, -2 * points[6]![1], 0], normal: [0, 0, 0] }],
    ]));
    const [px, py, pz]: AutoMovieVector3Tuple = samples.get(5)!.point;
    // One unknown makes the harmonic solve exact up to floating-point rounding.
    assert.ok(nclose(px, rear ? -x : x * Math.cos(pitch / 2), 1e-12));
    assert.ok(nclose(py, -x * Math.sin(pitch / 2), 1e-12));
    assert.ok(nclose(pz, offset, 1e-12));
  });

  /**
   * A triangle across the driven rim has one directly displaced corner.
   *
   * @evidence contracts/development/common.md#meaningful-documentation The
   * rim follows the upper helper. The other corners follow the still head.
   * @evidence contracts/development/testing.md#behavioral-verification Raise
   * a blink and its direct target together, then skin all three positions.
   * @evidence contracts/development/testing.md#independent-expectations At
   * the fixed corner, the sum of the normal deltas must give the unit
   * cross product of the two posed edges without any further rotation.
   */
  test("the eyelid corrective shades the combined face and helper motion", (): void => {
    const { rig, restBones, lids }: ReturnType<typeof syntheticLids> = syntheticLids();
    const side: IHumanLidRig.ISide = lids.sides[0]!;
    const [cx, cy, cz]: typeof side.centre = side.centre;
    const x: number = cx + RADIUS + 0.0002;
    const positions: number[] = [x, cy, cz, x, cy, cz + 0.003, x, cy + 0.003, cz];
    const normals: number[] = [-1, 0, 0, -1, 0, 0, -1, 0, 0];
    const indices: number[] = [0, 1, 2];
    const skeleton: IAutoMovieSkeleton = { ...rig.skeleton, helpers: lids.helpers };
    const resolve: ReturnType<typeof AutoMovieEngineKinematics.prepareResolvePose> =
      AutoMovieEngineKinematics.prepareResolvePose(skeleton, rig.jointAxes, rig.restFrames);
    const follow: ReturnType<typeof AutoMovieEngineKinematics.prepareResolveHelperFollow> =
      AutoMovieEngineKinematics.prepareResolveHelperFollow(skeleton, rig.jointAxes, rig.restFrames);
    const palette: AutoMovieSkinJoint[] = ["head", side.upper, side.lower];
    const boneIndices: number[] = [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
    const weights: number[] = [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0];
    const name: string = side.eye === "leftEye" ? "eyeBlinkLeft" : "eyeBlinkRight";
    const targets: IAutoMovieMeshMorphTarget[] = prepareHumanLidTargets({
      rig: {
        ...lids,
        sides: [{ ...side, vertices: [0], gaps: new Float64Array([0.0002]) }],
      },
      positions, palette, boneIndices, weights, method: "dual-quaternion",
      head: restBones.find((b: IAutoMovieResolvedBone): boolean => b.bone === "head")!,
      eyes: restBones, resolve, follow, skeleton,
      carried: [{ name, indices: [1], positions: [0.002, 0, 0], normals: null }],
      shape: prepareHumanSkinTargetShape({ positions, normals, indices }),
    });
    const pose: IAutoMoviePose = follow(
      AutoMovieEngineKinematics.prepareAddJointMotions(skeleton, lids.expressionJoints)(
        { skeleton: skeleton.id, root: null, joints: [] },
        lids.expressionJoints.map((row: IAutoMovieExpressionJoint): number =>
          row.channel === name ? 1 : 0,
        ),
      ),
    );
    const active: (number | undefined)[] =
      AutoMovieEngineSkinning.prepareMorphTargetWeights(targets)(pose);
    const channel: number = targets.findIndex((t: IAutoMovieMeshMorphTarget): boolean => t.name === name);
    assert.ok(channel >= 0);
    active[channel] = 1;
    const p: Float64Array = AutoMovieEngineSkinning.prepareSkinMeshInto(
      {
        positions, indices, normals, targets, uvs: null,
        skin: { joints: palette, boneIndices, weights, method: "dual-quaternion" },
      },
      restBones, lids.helpers, rig.jointAxes,
    )(resolve(pose), new Float64Array(9), active, pose.helpers);
    const a: number = p[3]! - p[0]!;
    const b: number = p[4]! - p[1]!;
    const c: number = p[5]! - p[2]!;
    const d: number = p[6]! - p[0]!;
    const e: number = p[7]! - p[1]!;
    const f: number = p[8]! - p[2]!;
    const cross: AutoMovieVector3Tuple = [b * f - c * e, c * d - a * f, a * e - b * d];
    const length: number = Math.hypot(...cross);
    const normal: number[] = normals.slice(6);
    targets.forEach((target: IAutoMovieMeshMorphTarget, i: number): void => {
      const row: number = target.indices!.indexOf(2);
      if (row < 0) return;
      for (let axis: number = 0; axis < 3; ++axis)
        normal[axis]! += (active[i] ?? 0) * target.normals![3 * row + axis]!;
    });
    // A single incident face leaves only floating-point accumulation error.
    for (let axis: number = 0; axis < 3; ++axis)
      assert.ok(nclose(normal[axis]!, cross[axis]! / length, 1e-10));
  });

  test("the outer face carries a lid share continuously from its strip to the head", (): void => {
    const { lids } = syntheticLids();
    const side: IHumanLidRig.ISide = lids.sides[0]!;
    // The strip ends at a row of corners owned by the host skin at zero.
    // The last row lies outside the lid binding. The uneven inner rows
    // at one and three mm must retain a linear field over four mm.
    const positions: number[] = [];
    const coordinates: number[] = [];
    const indices: number[] = [];
    const heights: number[] = [-1, 0, 1, 3, 4];
    for (const [row, y] of heights.entries())
      for (let col: number = 0; col < 3; ++col) {
        positions.push(RADIUS, y / 1000, col / 1000);
        coordinates.push(row === 0 ? 1 : 0, y, col);
        if (row === heights.length - 1 || col === 2) continue;
        const v: number = row * 3 + col;
        indices.push(v, v + 1, v + 4, v, v + 4, v + 3);
      }
    const mesh: IAutoMovieConstructionRealization.IMesh = {
      positions, indices, coordinates, owners: ["trunk", "eyelid.eye.pocket"],
    };
    const count: number = positions.length / 3;
    const upper: Float64Array = new Float64Array(count);
    upper.fill(1, 0, 6);
    upper.set([0.84, 0.27, 0], 6);
    const rig: IHumanLidRig = {
      ...lids,
      ...deriveHumanLidMargins(mesh),
      sides: [{ ...side, gaps: new Float64Array(count - 3).fill(RADIUS), vertices: Array.from({ length: count - 3 }, (_: unknown, i: number): number => i) }],
      upper,
      lower: new Float64Array(count),
    };
    const weights: number[] = new Array<number>(4 * count).fill(0);
    const bones: number[] = new Array<number>(4 * count).fill(0);
    for (let v: number = 0; v < count; ++v) weights[4 * v] = 1;
    weighHumanLids(
      rig, ["head", side.upper, side.lower], bones, weights,
      mesh,
      Int32Array.from({ length: count }, (_: unknown, i: number): number => i),
    );
    for (let v: number = 0; v < count; ++v) {
      const expected: number = Math.min(1, 1 - heights[Math.floor(v / 3)]! / 4);
      assert.ok(nclose(upper[v]!, expected, 1e-9), `v${v} takes ${upper[v]} instead of ${expected}`);
      assert.ok(nclose(rig.influence.get(v) ?? 0, expected, 1e-9));
      const offset: number = 4 * v;
      let actual: number = 0;
      for (let i: number = offset; i < offset + 4; ++i)
        if (bones[i] === 1) actual += weights[i]!;
      assert.ok(nclose(actual, expected, 1e-9));
    }
  });

  test("the smoothing boundary preserves contact samples and their welded copies", (): void => {
    const { lids } = syntheticLids();
    const side: IHumanLidRig.ISide = lids.sides[0]!;
    // The second point belongs to the globe-side margin despite being
    // stored on the outer skin chart. The duplicate owns the fixed seam.
    const upper: Float64Array = new Float64Array([0, 0.2, 0, 0, 1]);
    const rig: IHumanLidRig = {
      ...lids,
      sides: [{
        ...side, vertices: [0, 1, 2, 4],
        gaps: new Float64Array([RADIUS, side.marginGap, RADIUS, RADIUS]),
      }],
      upper, lower: new Float64Array(5), influence: new Map([[4, 1]]),
    };
    extendHumanLidShares(rig, {
      positions: [0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 1, 0, 0, 0, 0],
      indices: [0, 1, 2, 0, 2, 3],
      coordinates: [0, 0, 0, 0, 0, 1, 0, 1, 1, 0, 1, 0, 1, 0, 0],
      owners: ["trunk", "eyelid.eye.pocket"],
    }, new Int32Array([0, 1, 2, 3, 0]));
    assert.equal(upper[0], upper[4]);
    assert.equal(upper[1], 0.2);
    assert.ok(nclose(upper[2]!, 0.1, 1e-9));
  });

  test("an extra sample keeps its arc fraction on an uneven posterior edge", (): void => {
    const samples: Map<number, IHumanLidSample> = new Map();
    // Two straight projected edges, the upper split a tenth of the way
    // from the canthus to the centre. All points lie in one depth plane.
    for (const [y, z] of [[0, -0.003], [0.0002, -0.0027], [0.002, 0], [0, 0.003], [-0.002, 0]] as const)
      samples.set(samples.size, {
        point: [RADIUS, y, z],
        posed: [RADIUS, y, z],
        gap: Math.hypot(RADIUS, y, z) - RADIUS,
        upper: Number(y > 0),
        lower: Number(y < 0),
        conform: 1,
      });
    const seam: Map<number, [number, number]> = closeHumanLidMargins(
      [[0, 1, 2, 3], [0, 4, 3]],
      samples,
    );
    assert.ok(nclose(seam.get(1)![1], -0.0027, 1e-12), `moved to ${seam.get(1)![1]}`);
    assert.deepEqual(seam.get(2), seam.get(4));
  });

  test("the posterior boundary follows both arches of the pocket and excludes the shelf", (): void => {
    const { margins } = deriveHumanLidMargins({
      owners: ["eye.pocket", "eyelid.eye.pocket"],
      positions: [
        0, 0, 0.01, 0, 0.003, 0.02, 0, 0.003, 0.03, 0, 0, 0.04,
        0, -0.005, 0.025, 0.001, 0, 0.025,
      ],
      coordinates: [0, 0, 0, 0, 0, 1, 0, 0, 2, 0, 0, 3, 0, 0, 4, 1, 0, 0],
      indices: [0, 1, 5, 5, 1, 2, 2, 5, 3, 3, 4, 5, 4, 0, 5],
    });
    assert.deepEqual(margins.get(1), [[0, 1, 2, 3], [0, 4, 3]]);
    assert.equal(margins.has(-1), false);
  });

  test("a full blink closes the posterior edge behind the margin shelf", (): void => {
    const { lids } = syntheticLids();
    const side = {
      ...lids.sides[0]!,
      margins: [[0, 1, 2, 3], [0, 4, 3]] as const,
    };
    const samples: Map<number, IHumanLidSample> = new Map();
    function add(y: number, z: number, gap: number, upper: number, lower: number): void {
      const x: number = Math.sqrt((RADIUS + gap) ** 2 - y * y - z * z);
      samples.set(samples.size, {
        point: [x, y, z], posed: [x, y, z], gap, upper, lower, conform: 1,
      });
    }
    // A denser upper edge between two canthi and a shelf already touching
    // in front of both posterior edges at the middle of the aperture.
    add(0, -0.002, 0.00003, 0, 0);
    add(0.0003, -0.001, 0.00003, 0.5, 0);
    add(0.0006, 0, 0.00003, 1, 0);
    add(0, 0.002, 0.00003, 0, 0);
    add(-0.0006, 0, 0.00003, 0, 1);
    add(0, 0, 0.0008, 1, 0);
    add(0, 0, 0.0008, 0, 1);
    projectHumanLidMargins(side, 0.1, 0.1, samples, (): number => RADIUS, 1, 0, new Map());
    for (const [v, sample] of samples) {
      assert.ok(Math.abs(sample.point[1]) < 1e-9, `posterior gap at vertex ${v}`);
      assert.ok(nclose(Math.hypot(...sample.point), RADIUS + sample.gap, 1e-9));
    }
  });

  test("a missing lid binding leaves the skin without a lid rig", (): void => {
    const { input } = syntheticLids();
    const unbound: Float64Array = new Float64Array(input.upper.length);
    for (const shares of [
      { upper: unbound },
      { lower: unbound },
      { upper: unbound, lower: unbound },
    ])
      assert.equal(deriveHumanLidRig({ ...input, ...shares }), null);
  });

  test("a missing upper or lower binding leaves the other eye's complete rig intact", (): void => {
    const { input, lids } = syntheticLids();
    for (const missing of lids.sides) {
      const other: IHumanLidRig.ISide = lids.sides.find(
        (side: IHumanLidRig.ISide): boolean => side.eye !== missing.eye,
      )!;
      for (const band of ["upper", "lower"] as const) {
        const weights: Float64Array = input[band].slice();
        for (const v of missing.vertices) weights[v] = 0;
        const single: IHumanLidRig | null = deriveHumanLidRig({ ...input, [band]: weights });
        assert.ok(single !== null, `lost ${other.eye} without ${missing.eye}'s ${band} lid`);
        assert.deepEqual(
          single.helpers.map((helper: IAutoMovieHelperBone): AutoMovieSkinHelperBone => helper.bone),
          [other.upper, other.lower],
        );
        for (const v of other.vertices) {
          assert.ok(nclose(single.upper[v]!, lids.upper[v]!, 1e-12));
          assert.ok(nclose(single.lower[v]!, lids.lower[v]!, 1e-12));
        }
      }
    }
  });

  test("a full blink and squint slide the lid origins by the measured millimetres on a reference-size globe", (): void => {
    const { rig, restBones, lids } = syntheticLids();
    const skeleton: IAutoMovieSkeleton = {
      ...rig.skeleton,
      helpers: [...(rig.skeleton.helpers ?? []), ...lids.helpers],
    };
    const add: ReturnType<typeof AutoMovieEngineKinematics.prepareAddJointMotions> =
      AutoMovieEngineKinematics.prepareAddJointMotions(skeleton, lids.expressionJoints);
    const locals: ReturnType<typeof AutoMovieEngineSkinning.prepareHelperLocals> =
      AutoMovieEngineSkinning.prepareHelperLocals(lids.helpers);
    const head: IAutoMovieResolvedBone = restBones.find(
      (b: IAutoMovieResolvedBone): boolean => b.bone === "head",
    )!;
    for (const side of lids.sides) {
      const left: boolean = side.eye === "leftEye";
      for (const [channel, bone, row] of [
        ["eyeBlink", side.upper, HUMAN_LID_LAW.channels.blink.upper],
        ["eyeSquint", side.lower, HUMAN_LID_LAW.channels.squint.lower],
      ] as const) {
        const name: string = channel + (left ? "Left" : "Right");
        const pose: IAutoMoviePose = add(
          { skeleton: skeleton.id, root: null, joints: [] },
          lids.expressionJoints.map(
            (binding: IAutoMovieExpressionJoint): number => Number(binding.channel === name),
          ),
        );
        const index: number = lids.helpers.findIndex(
          (helper: IAutoMovieHelperBone): boolean => helper.bone === bone,
        );
        const p: IAutoMovieVector3 = world(head, locals(pose)[index]!).position;
        // A 24 mm globe needs no rescaling. Allow 1 nm of transform roundoff.
        const slide: IAutoMovieVector3 = row.slide!;
        const dx: number = 1000 * (p.x - side.centre[0]);
        const dy: number = 1000 * (p.y - side.centre[1]);
        const dz: number = 1000 * (p.z - side.centre[2]);
        assert.ok(nclose(dx, slide.x, 1e-6), `${name} moves ${dx} mm forward, expected ${slide.x}`);
        assert.ok(nclose(dy, slide.y, 1e-6));
        assert.ok(nclose(dz, left ? slide.z : -slide.z, 1e-6));
      }
    }
  });

  test("each lid helper turns about its globe centre, keeping every point's distance to it", (): void => {
    const { restBones, lids, positions } = syntheticLids();
    const head: IAutoMovieResolvedBone = restBones.find(
      (b: IAutoMovieResolvedBone): boolean => b.bone === "head",
    )!;
    const locals: ReturnType<typeof AutoMovieEngineSkinning.prepareHelperLocals> =
      AutoMovieEngineSkinning.prepareHelperLocals(lids.helpers);
    const angles: readonly number[] = [-30, -7, 0, 11, 25];
    for (const side of lids.sides)
      for (const bone of [side.upper, side.lower]) {
        const index: number = lids.helpers.findIndex((h) => h.bone === bone);
        const rest = world(head, locals({})[index]!);
        for (const flexion of angles)
          for (const abduction of angles)
            for (const twist of angles) {
              const pose: IAutoMovieHelperPose = { bone, flexion, abduction, twist };
              const posed = world(head, locals({ helpers: [pose] })[index]!);
              const turn: IAutoMovieQuaternion = multiply(posed.rotation, conjugate(rest.rotation));
              for (const v of side.vertices.filter((_, n: number): boolean => n % 97 === 0)) {
                const p: IAutoMovieVector3 = {
                  x: positions[3 * v]! - rest.position.x,
                  y: positions[3 * v + 1]! - rest.position.y,
                  z: positions[3 * v + 2]! - rest.position.z,
                };
                const q: IAutoMovieVector3 = rotate(turn, p);
                const moved: IAutoMovieVector3 = {
                  x: posed.position.x + q.x - side.centre[0],
                  y: posed.position.y + q.y - side.centre[1],
                  z: posed.position.z + q.z - side.centre[2],
                };
                const before: number = Math.hypot(
                  positions[3 * v]! - side.centre[0],
                  positions[3 * v + 1]! - side.centre[1],
                  positions[3 * v + 2]! - side.centre[2],
                );
                assert.ok(
                  Math.abs(Math.hypot(moved.x, moved.y, moved.z) - before) < 1e-12,
                  `${bone} at ${flexion}/${abduction}/${twist} moves vertex ${v} off its sphere`,
                );
              }
            }
      }
  });

  test("the contact is the fissure over the pupil and the margins over it take whole shares", (): void => {
    const { lids, positions } = syntheticLids();
    for (const side of lids.sides) {
      assert.ok(
        Math.abs(side.contact - (UPPER - LOWER)) < 0.1,
        `${side.eye} contact ${side.contact}, fissure ${UPPER - LOWER}`,
      );
      for (const v of side.vertices) {
        const dz: number = positions[3 * v + 2]! - side.centre[2];
        const dy: number = positions[3 * v + 1]! - side.centre[1];
        const dx: number = positions[3 * v]! - side.centre[0];
        if (Math.abs(dz) > 1e-9) continue;
        const phi: number = Math.round((Math.atan2(dy, dx) * 180) / Math.PI);
        if (phi === UPPER) assert.ok(Math.abs(lids.upper[v]! - 1) < 1e-2, `upper margin ${lids.upper[v]}`);
        if (phi === LOWER) assert.ok(Math.abs(lids.lower[v]! - 1) < 1e-2, `lower margin ${lids.lower[v]}`);
      }
    }
  });

  test("both lids follow the measured upward, downward, inward and outward shares", (): void => {
    const { rig, lids } = syntheticLids();
    const follow: ReturnType<typeof AutoMovieEngineKinematics.prepareResolveHelperFollow> =
      AutoMovieEngineKinematics.prepareResolveHelperFollow(
        { ...rig.skeleton, helpers: lids.helpers },
        rig.jointAxes,
        rig.restFrames,
      );
    for (const side of lids.sides) {
      const mirror: number = side.eye === "leftEye" ? 1 : -1;
      // A ten-degree turn stays clear of the stops and isolates each sign
      // of the source axes. Horizontal turns mirror across the face.
      for (const [flexion, twist, upper, lower] of [
        [10, 0, 9.77, 5.78],
        [-10, 0, -7.31, -3.29],
        [0, 10, -0.18, 0.34],
        [0, -10, -0.5, 0.03],
      ] as const) {
        const pose: IAutoMoviePose = follow({
          skeleton: rig.skeleton.id,
          root: null,
          joints: [{ bone: side.eye, flexion, abduction: null, twist: mirror * twist }],
        });
        for (const [bone, expected] of [[side.upper, upper], [side.lower, lower]] as const) {
          const helper: IAutoMovieHelperPose | undefined = pose.helpers?.find(
            (h: IAutoMovieHelperPose): boolean => h.bone === bone,
          );
          // Only floating-point roundoff separates the product from its decimal.
          assert.ok(nclose(helper?.flexion ?? 0, expected, 1e-12), bone);
        }
      }
    }
  });

  /**
   * Exercise the band with and without a posterior edge beyond its reach.
   *
   * @evidence contracts/development/common.md#meaningful-documentation The
   * remote canthi are outside the radial band and have no helper weights.
   * @evidence contracts/development/testing.md#behavioral-verification Run
   * every blink key through binding, target preparation and skinning.
   * @evidence contracts/development/testing.md#independent-expectations Every
   * vertex stays outside the globe, and the posterior band keeps the 0.05 mm
   * clearance budget of #5091.
   */
  test.each(["none", "points", "triangles"])("both eyes keep blink clearance with remote canthi on %s", (remote: string): void => {
    const { rig, restBones, lids, positions }: ReturnType<typeof syntheticLids> = syntheticLids();
    const indices: number[] = [];
    if (remote !== "none")
      for (const side of lids.sides) {
        // The port boundary can include a canthus beyond the conforming
        // band. Both margin paths still meet there at closure.
        const [x, y, z]: typeof side.centre = side.centre;
        const start: number = positions.length / 3;
        positions.push(x + RADIUS, y, z - RADIUS, x + RADIUS, y, z + RADIUS);
        const upper: number = side.vertices.find((v: number): boolean =>
          lids.upper[v]! > 0.99 && positions[3 * v + 2] === z,
        )!;
        const lower: number = side.vertices.find((v: number): boolean =>
          lids.lower[v]! > 0.99 && positions[3 * v + 2] === z,
        )!;
        assert.ok(Number.isInteger(upper) && Number.isInteger(lower));
        side.margins = [[start, upper, start + 1], [start, lower, start + 1]];
        if (remote === "triangles") {
          // Each canthus, the centre margin and its lateral neighbour
          // form a triangle of the lining on the synthetic sphere.
          indices.push(start, upper, upper - 1, start + 1, lower, lower + 1);
          const gap: number = Math.SQRT2 * RADIUS - side.radius(RADIUS, 0, RADIUS);
          side.vertices.push(start, start + 1);
          side.gaps = Float64Array.from([...side.gaps, gap, gap]);
          lids.upper = Float64Array.from([...lids.upper, 0, 0]);
          lids.lower = Float64Array.from([...lids.lower, 0, 0]);
        }
      }
    const skeleton: IAutoMovieSkeleton = { ...rig.skeleton, helpers: lids.helpers };
    const resolve: ReturnType<typeof AutoMovieEngineKinematics.prepareResolvePose> =
      AutoMovieEngineKinematics.prepareResolvePose(skeleton, rig.jointAxes, rig.restFrames);
    const follow: ReturnType<typeof AutoMovieEngineKinematics.prepareResolveHelperFollow> =
      AutoMovieEngineKinematics.prepareResolveHelperFollow(skeleton, rig.jointAxes, rig.restFrames);
    const add: ReturnType<typeof AutoMovieEngineKinematics.prepareAddJointMotions> =
      AutoMovieEngineKinematics.prepareAddJointMotions(skeleton, lids.expressionJoints);
    const palette: AutoMovieSkinJoint[] = [
      "head",
      ...lids.helpers.map((h: IAutoMovieHelperBone): AutoMovieSkinJoint => h.bone),
    ];
    const count: number = positions.length / 3;
    const coordinates: number[] = new Array<number>(positions.length).fill(0);
    for (const v of indices) coordinates[3 * v] = 1;
    const boneIndices: number[] = new Array<number>(4 * count).fill(0);
    const weights: number[] = new Array<number>(4 * count).fill(0);
    for (let v: number = 0; v < count; ++v) weights[4 * v] = 1;
    weighHumanLids(
      lids, palette, boneIndices, weights,
      { positions, indices, coordinates, owners: ["head", "eye.pocket"] },
      Int32Array.from({ length: count }, (_: unknown, i: number): number => i),
    );
    const targets: IAutoMovieMeshMorphTarget[] = prepareHumanLidTargets({
      rig: lids,
      positions,
      palette,
      boneIndices,
      weights,
      method: "dual-quaternion",
      head: restBones.find((b: IAutoMovieResolvedBone): boolean => b.bone === "head")!,
      eyes: restBones,
      resolve,
      follow,
      skeleton,
      carried: [],
      // Store sparse shifts directly. These checks read positions only.
      shape: (
        shift: Float64Array,
        moved: readonly number[],
      ): ReturnType<ReturnType<typeof prepareHumanSkinTargetShape>> => ({
        indices: [...moved],
        positions: moved.flatMap((v: number): number[] => [
          shift[3 * v]!, shift[3 * v + 1]!, shift[3 * v + 2]!,
        ]),
        normals: new Array<number>(3 * moved.length).fill(0),
      }),
    });
    const skin: ReturnType<typeof AutoMovieEngineSkinning.prepareSkinMeshInto> =
      AutoMovieEngineSkinning.prepareSkinMeshInto(
        {
          positions, indices: null, normals: null, uvs: null, targets,
          skin: { joints: palette, boneIndices, weights, method: "dual-quaternion" },
        },
        restBones,
        lids.helpers,
        rig.jointAxes,
      );
    const read: ReturnType<typeof AutoMovieEngineSkinning.prepareMorphTargetWeights> =
      AutoMovieEngineSkinning.prepareMorphTargetWeights(targets);
    const posed: Float64Array = new Float64Array(positions.length);
    for (const blink of [0, 0.25, 0.5, 0.75, 1]) {
      const pose: IAutoMoviePose = follow(add(
        { skeleton: skeleton.id, root: null, joints: [] },
        lids.expressionJoints.map((binding: IAutoMovieExpressionJoint): number =>
          binding.channel.startsWith("eyeBlink") ? blink : 0,
        ),
      ));
      skin(resolve(pose), posed, read(pose), pose.helpers);
      for (const side of lids.sides) {
        let drift: number = 0;
        side.vertices.forEach((v: number, n: number): void => {
          const x: number = posed[3 * v]! - side.centre[0];
          const y: number = posed[3 * v + 1]! - side.centre[1];
          const z: number = posed[3 * v + 2]! - side.centre[2];
          const gap: number = Math.hypot(x, y, z) - side.radius(x, y, z);
          assert.ok(gap >= 0, `${side.eye} enters the globe at blink ${blink}, vertex ${v}`);
          if (lids.upper[v]! + lids.lower[v]! > 0.5)
            drift = Math.max(drift, Math.abs(gap - side.gaps[n]!));
        });
        // The posterior band is allowed 0.05 mm of drift.
        assert.ok(drift <= 0.00005, `${side.eye} at blink ${blink} drifts ${drift * 1000} mm`);
      }
    }
  });

  test("the lids close to the contact and stop there for any sum of channels and gaze", (): void => {
    const { rig, lids } = syntheticLids();
    const skeleton: IAutoMovieSkeleton = {
      ...rig.skeleton,
      helpers: [...(rig.skeleton.helpers ?? []), ...lids.helpers],
    };
    const add: ReturnType<typeof AutoMovieEngineKinematics.prepareAddJointMotions> =
      AutoMovieEngineKinematics.prepareAddJointMotions(skeleton, lids.expressionJoints);
    const follow = AutoMovieEngineKinematics.prepareResolveHelperFollow(
      skeleton,
      rig.jointAxes,
      rig.restFrames,
    );
    const levels: readonly number[] = [0, 0.5, 1];
    for (const side of lids.sides)
      for (const gaze of [-25, 0, 20, 35])
        for (const blink of levels)
          for (const squint of levels)
            for (const wide of levels) {
              const weight = (channel: string): number =>
                channel.startsWith("eyeBlink")
                  ? blink
                  : channel.startsWith("eyeSquint")
                    ? squint
                    : wide;
              const joints: IAutoMovieJointPose[] = [
                { bone: side.eye, flexion: gaze, abduction: null, twist: 0 },
              ];
              const pose: IAutoMoviePose = follow(
                add(
                  { skeleton: skeleton.id, root: null, joints },
                  lids.expressionJoints.map((row: IAutoMovieExpressionJoint): number => weight(row.channel)),
                ),
              );
              const angle = (bone: AutoMovieSkinHelperBone): number =>
                (pose.helpers ?? []).filter((h) => h.bone === bone).at(-1)?.flexion ?? 0;
              const closing: number = angle(side.upper) - angle(side.lower);
              assert.ok(
                closing <= side.contact + 1e-9,
                `${side.eye} closes ${closing} past ${side.contact} at gaze ${gaze}, blink ${blink}, squint ${squint}, wide ${wide}`,
              );
              if (gaze === 0 && blink === 1 && squint === 0 && wide === 0)
                assert.ok(
                  Math.abs(closing - side.contact) < 1e-9,
                  `${side.eye} blink closes ${closing}, contact ${side.contact}`,
                );
            }
  });
});

describe("blendHumanSkinMotions", (): void => {
  test("solve undoes the blend's linear part", (): void => {
    const motions: IHumanRigidMotion[] = [
      { rotation: normalize([0.1, -0.3, 0.2, 0.9]), translation: [0.01, -0.02, 0.005] },
      { rotation: normalize([-0.2, 0.05, 0.4, 0.8]), translation: [-0.004, 0.003, 0.02] },
    ];
    const point: number[] = [0.03, 1.6, -0.04];
    const shift: number[] = [0.002, -0.001, 0.0035];
    for (const method of ["linear", "dual-quaternion"] as const)
      for (const weights of [
        [0.3, 0.2],
        [0.9, 0.1],
        [0, 0.6],
      ]) {
        const blend = blendHumanSkinMotions(motions, weights, method);
        const back: number[] = [0, 0, 0];
        blend.solve(shift, back);
        const a: number[] = [0, 0, 0];
        const b: number[] = [0, 0, 0];
        blend.apply(point, a);
        blend.apply(
          point.map((c: number, k: number): number => c + back[k]!),
          b,
        );
        for (let k: number = 0; k < 3; ++k)
          assert.ok(Math.abs(b[k]! - a[k]! - shift[k]!) < 1e-12, `${method} ${weights}`);
      }
  });
});

/** A helper's world frame under a head at rest. */
function world(
  head: IAutoMovieResolvedBone,
  local: { translation: IAutoMovieVector3; rotation: IAutoMovieQuaternion },
): { position: IAutoMovieVector3; rotation: IAutoMovieQuaternion } {
  const offset: IAutoMovieVector3 = rotate(head.worldRotation, local.translation);
  return {
    position: {
      x: head.worldPosition.x + offset.x,
      y: head.worldPosition.y + offset.y,
      z: head.worldPosition.z + offset.z,
    },
    rotation: multiply(head.worldRotation, local.rotation),
  };
}

function rotate(q: IAutoMovieQuaternion, p: IAutoMovieVector3): IAutoMovieVector3 {
  const tx: number = 2 * (q.y * p.z - q.z * p.y);
  const ty: number = 2 * (q.z * p.x - q.x * p.z);
  const tz: number = 2 * (q.x * p.y - q.y * p.x);
  return {
    x: p.x + q.w * tx + (q.y * tz - q.z * ty),
    y: p.y + q.w * ty + (q.z * tx - q.x * tz),
    z: p.z + q.w * tz + (q.x * ty - q.y * tx),
  };
}

function multiply(a: IAutoMovieQuaternion, b: IAutoMovieQuaternion): IAutoMovieQuaternion {
  return {
    x: a.w * b.x + a.x * b.w + a.y * b.z - a.z * b.y,
    y: a.w * b.y - a.x * b.z + a.y * b.w + a.z * b.x,
    z: a.w * b.z + a.x * b.y - a.y * b.x + a.z * b.w,
    w: a.w * b.w - a.x * b.x - a.y * b.y - a.z * b.z,
  };
}

function conjugate(q: IAutoMovieQuaternion): IAutoMovieQuaternion {
  return { x: -q.x, y: -q.y, z: -q.z, w: q.w };
}

function normalize(q: AutoMovieQuaternionTuple): AutoMovieQuaternionTuple {
  const length: number = Math.hypot(...q);
  return [q[0] / length, q[1] / length, q[2] / length, q[3] / length];
}
