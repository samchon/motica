import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { nclose } from "@automovie/config";
import { AutoMovieEngineKinematics, AutoMovieEngineSkinning } from "@automovie/engine";
import type {
  AutoMovieQuaternionTuple,
  AutoMovieSkinHelperBone,
  AutoMovieSkinJoint,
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
import type { prepareHumanSkinTargetShape } from "../skin-rig/prepareHumanSkinTargetShape";
import { createHumanSkinTubeFace } from "../test/skin-rig/createHumanSkinTubeFace";
import { createHumanSkinTubeFrames } from "../test/skin-rig/createHumanSkinTubeFrames";
import { HUMAN_LID_LAW } from "./HUMAN_LID_LAW";
import type { IHumanLidRig } from "./IHumanLidRig";
import type { IHumanLidSample } from "./IHumanLidSample";
import { blendHumanSkinMotions } from "./blendHumanSkinMotions";
import { closeHumanLidMargins } from "./closeHumanLidMargins";
import { deriveHumanLidMargins } from "./deriveHumanLidMargins";
import { deriveHumanLidRig } from "./deriveHumanLidRig";
import { extendHumanLidShares } from "./extendHumanLidShares";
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
    projectHumanLidMargins(side, 0.1, 0.1, samples, (): number => RADIUS, true);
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

  test.each([false, true])("both eyes keep blink clearance with a remote canthus %s", (remote: boolean): void => {
    const { rig, restBones, lids, positions } = syntheticLids();
    if (remote)
      for (const side of lids.sides) {
        // The port boundary can include a canthus beyond the conforming
        // band. Both margin paths still meet there at closure.
        const [x, y, z] = side.centre;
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
    const boneIndices: number[] = new Array<number>(4 * count).fill(0);
    const weights: number[] = new Array<number>(4 * count).fill(0);
    for (let v: number = 0; v < count; ++v) weights[4 * v] = 1;
    weighHumanLids(
      lids, palette, boneIndices, weights,
      { positions, indices: [], coordinates: [], owners: [] },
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
      // The fixture is a point cloud. Store its sparse shifts without a normal fan.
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
