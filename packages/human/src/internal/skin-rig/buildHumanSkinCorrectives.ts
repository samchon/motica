import type {
  AutoMovieHumanoidBone,
  AutoMovieSkinJoint,
  AutoMovieVector3Tuple,
  IAutoMovieMeshMorphTarget,
  IAutoMovieMorphTargetDriver,
} from "@automovie/interface";

import type { IHumanDerivedSkinRig } from "./IHumanDerivedSkinRig";

/**
 * Build compact, shape-scaled, bilaterally symmetric joint-driven corrective
 * morph targets in rest space, each in the sparse form over only the vertices
 * it moves.
 *
 * Deltas are evaluated purely from rest position and derived joint proportions
 * (never vertex index or specimen constants), so seam duplicates receive
 * identical displacements and every corrective scales automatically with body
 * size. One pass over the vertices evaluates every target's support, and each
 * target lists, in increasing index order, the vertices whose position delta
 * exceeds {@link SIGNIFICANT_SHIFT_METRES}.
 */
export function buildHumanSkinCorrectives(
  positions: readonly number[],
  rig: IHumanDerivedSkinRig,
  skin: {
    joints: readonly AutoMovieSkinJoint[];
    boneIndices: readonly number[];
    weights: readonly number[];
  },
): IAutoMovieMeshMorphTarget[] {
  const pos = (b: AutoMovieHumanoidBone): AutoMovieVector3Tuple =>
    rig.jointPositions.get(b)!;
  const vertCount: number = positions.length / 3;
  const rules: ICorrectiveRule[] = [];

  for (const side of ["left", "right"] as const) {
    // +Z is anatomical right (+1), -Z is anatomical left (-1).
    const latSign: 1 | -1 = side === "right" ? 1 : -1;
    const ua = pos(`${side}UpperArm` as AutoMovieHumanoidBone);
    const la = pos(`${side}LowerArm` as AutoMovieHumanoidBone);
    const ul = pos(`${side}UpperLeg` as AutoMovieHumanoidBone);
    const ll = pos(`${side}LowerLeg` as AutoMovieHumanoidBone);
    const humerusLen: number = Math.hypot(
      la[0] - ua[0],
      la[1] - ua[1],
      la[2] - ua[2],
    );
    const femurLen: number = Math.hypot(
      ll[0] - ul[0],
      ll[1] - ul[1],
      ll[2] - ul[2],
    );

    // 1. Shoulder abduction deltoid cap volume preservation (localized to acromion/deltoid).
    rules.push({
      name: `${side}_shoulder_abduction_corrective`,
      bumps: [
        {
          center: [
            ua[0],
            ua[1] + 0.11 * humerusLen,
            ua[2] + latSign * 0.15 * humerusLen,
          ],
          radius: 0.24 * humerusLen,
          dir: [0, -0.25, latSign * 0.97],
          amplitude: 0.014 * humerusLen,
        },
      ],
      driver: {
        bone: `${side}UpperArm` as AutoMovieHumanoidBone,
        axis: "abduction",
        curve: {
          points: [
            { source: 0, output: 0 },
            { source: 65, output: 0 },
            { source: 135, output: 1 },
            { source: 180, output: 1.15 },
          ],
        },
      },
    });

    // 1b. Weight-driven PSD overhead shoulder axilla lift corrective:
    // For every vertex in the trunk<->arm blend zone below the glenohumeral pivot
    // (across both the anterior pectoral fold and posterior latissimus/teres fold),
    // the DQS lateral bulge under overhead abduction is directly proportional to
    // `4 * w_arm * (1 - w_arm) * (ua.y - py)`. Lifting the blended axillary band
    // superiorly toward the humeral head shrinks its lever arm anatomically while
    // leaving pure trunk (w_arm = 0) and pure arm (w_arm = 1) at 0.000 mm delta.
    const armJointFlags: Uint8Array = new Uint8Array(skin.joints.length);
    for (let j: number = 0; j < skin.joints.length; ++j) {
      const jName: AutoMovieSkinJoint = skin.joints[j]!;
      if (
        jName === `${side}UpperArm` ||
        jName === `${side}UpperArmTwist` ||
        jName === `${side}LowerArm` ||
        jName === `${side}LowerArmTwist`
      )
        armJointFlags[j] = 1;
    }
    const minLat: number = 0.42 * Math.abs(ua[2]);
    const maxDrop: number = 0.56 * humerusLen;
    const taperStart: number = 0.36 * humerusLen;
    rules.push({
      name: `${side}_shoulder_overhead_axilla_corrective`,
      bumps: [],
      field: (v: number, out: number[]): boolean => {
        const py: number = positions[3 * v + 1]!;
        const pz: number = positions[3 * v + 2]!;
        if (latSign * pz < minLat) return false;
        const drop: number = ua[1] - py;
        if (drop <= 0 || drop >= maxDrop) return false;
        const off: number = 4 * v;
        let wArm: number = 0;
        for (let k: number = 0; k < 4; ++k) {
          if (armJointFlags[skin.boneIndices[off + k]!] === 1)
            wArm += skin.weights[off + k]!;
        }
        if (wArm <= 1e-4 || wArm >= 1 - 1e-4) return false;
        const blend: number = 4 * wArm * (1 - wArm);
        const dropGate: number =
          drop <= taperStart
            ? 1
            : compactBump((drop - taperStart) / (maxDrop - taperStart));
        const lift: number = drop * blend * dropGate;
        out[0] = 0;
        out[1] = 0.88 * lift;
        out[2] = -latSign * 0.24 * lift;
        return true;
      },
      driver: {
        bone: `${side}UpperArm` as AutoMovieHumanoidBone,
        axis: "abduction",
        curve: {
          points: [
            { source: 0, output: 0 },
            { source: 55, output: 0 },
            { source: 95, output: 0.28 },
            { source: 145, output: 1.0 },
            { source: 180, output: 1.15 },
          ],
        },
      },
    });

    // 2. Compound shoulder elevation x humeral twist corrective (multi-factor driver).
    rules.push({
      name: `${side}_shoulder_elevation_twist_corrective`,
      bumps: [
        {
          center: [
            ua[0] + 0.06 * humerusLen,
            ua[1] + 0.02 * humerusLen,
            ua[2] + latSign * 0.12 * humerusLen,
          ],
          radius: 0.2 * humerusLen,
          dir: [0.5, 0.25, latSign * 0.83],
          amplitude: 0.012 * humerusLen,
        },
      ],
      driver: {
        bone: `${side}UpperArm` as AutoMovieHumanoidBone,
        axis: "abduction",
        curve: {
          points: [
            { source: 0, output: 0 },
            { source: 60, output: 0 },
            { source: 120, output: 1 },
          ],
        },
        factors: [
          {
            bone: `${side}UpperArm` as AutoMovieHumanoidBone,
            axis: "twist",
            curve: {
              points: [
                { source: -90, output: 1 },
                { source: -25, output: 0 },
                { source: 25, output: 0 },
                { source: 90, output: 1 },
              ],
            },
          },
        ],
      },
    });

    // 3. Elbow deep-flexion olecranon volume corrective.
    rules.push({
      name: `${side}_elbow_flexion_corrective`,
      bumps: [
        {
          center: [
            la[0] - 0.07 * humerusLen,
            la[1],
            la[2] + latSign * 0.02 * humerusLen,
          ],
          radius: 0.18 * humerusLen,
          dir: [-0.95, 0.2, latSign * 0.24],
          amplitude: 0.014 * humerusLen,
        },
      ],
      driver: {
        bone: `${side}LowerArm` as AutoMovieHumanoidBone,
        axis: "flexion",
        curve: {
          points: [
            { source: 0, output: 0 },
            { source: 75, output: 0 },
            { source: 140, output: 1 },
          ],
        },
      },
    });

    // 4. Hip deep-flexion gluteal fullness corrective.
    rules.push({
      name: `${side}_hip_flexion_corrective`,
      bumps: [
        {
          center: [
            ul[0] - 0.15 * femurLen,
            ul[1] - 0.07 * femurLen,
            ul[2] + latSign * 0.04 * femurLen,
          ],
          radius: 0.26 * femurLen,
          dir: [-0.86, -0.44, latSign * 0.26],
          amplitude: 0.016 * femurLen,
        },
      ],
      driver: {
        bone: `${side}UpperLeg` as AutoMovieHumanoidBone,
        axis: "flexion",
        curve: {
          points: [
            { source: 0, output: 0 },
            { source: 65, output: 0 },
            { source: 125, output: 1 },
          ],
        },
      },
    });

    // 5. Knee deep-flexion patellar preservation + popliteal anti-pinch fullness.
    rules.push({
      name: `${side}_knee_flexion_corrective`,
      bumps: [
        {
          center: [ll[0] + 0.07 * femurLen, ll[1], ll[2]],
          radius: 0.17 * femurLen,
          dir: [0.96, 0.2, latSign * 0.14],
          amplitude: 0.013 * femurLen,
        },
        {
          center: [ll[0] - 0.055 * femurLen, ll[1] - 0.01 * femurLen, ll[2]],
          radius: 0.16 * femurLen,
          dir: [-0.92, -0.39, 0],
          amplitude: 0.011 * femurLen,
        },
      ],
      driver: {
        bone: `${side}LowerLeg` as AutoMovieHumanoidBone,
        axis: "flexion",
        curve: {
          points: [
            { source: 0, output: 0 },
            { source: 55, output: 0 },
            { source: 135, output: 1 },
          ],
        },
      },
    });
  }

  // One pass: each rule tests each vertex against its bumps' bounding boxes
  // or its own field, and appends the vertex when it moves.
  const indices: number[][] = rules.map((): number[] => []);
  const deltas: number[][] = rules.map((): number[] => []);
  const sum: number[] = [0, 0, 0];
  for (let v: number = 0; v < vertCount; ++v) {
    const px: number = positions[3 * v]!;
    const py: number = positions[3 * v + 1]!;
    const pz: number = positions[3 * v + 2]!;
    for (let t: number = 0; t < rules.length; ++t) {
      const rule: ICorrectiveRule = rules[t]!;
      let moved: boolean = false;
      if (rule.field !== undefined) moved = rule.field(v, sum);
      else {
        sum[0] = 0;
        sum[1] = 0;
        sum[2] = 0;
        for (const bump of rule.bumps) {
          const dx: number = px - bump.center[0];
          if (dx >= bump.radius || dx <= -bump.radius) continue;
          const dy: number = py - bump.center[1];
          if (dy >= bump.radius || dy <= -bump.radius) continue;
          const dz: number = pz - bump.center[2];
          if (dz >= bump.radius || dz <= -bump.radius) continue;
          const r: number =
            Math.hypot(dx, dy, dz) * (1 / Math.max(1e-6, bump.radius));
          if (r >= 1) continue;
          const w: number = compactBump(r) * bump.amplitude;
          sum[0] = sum[0]! + bump.dir[0] * w;
          sum[1] = sum[1]! + bump.dir[1] * w;
          sum[2] = sum[2]! + bump.dir[2] * w;
          moved = true;
        }
      }
      if (
        !moved ||
        Math.hypot(sum[0]!, sum[1]!, sum[2]!) <= SIGNIFICANT_SHIFT_METRES
      )
        continue;
      indices[t]!.push(v);
      deltas[t]!.push(sum[0]!, sum[1]!, sum[2]!);
    }
  }
  return rules.map(
    (rule: ICorrectiveRule, t: number): IAutoMovieMeshMorphTarget => ({
      name: rule.name,
      indices: indices[t]!,
      positions: deltas[t]!,
      normals: null,
      driver: rule.driver,
    }),
  );
}

/**
 * The smallest stored vertex shift: MPFB2 drops shifts below
 * `SIGNIFICANT_SHIFT_MINIMUM = 0.0001` HM08 units (decimetres) when it writes a
 * target (mpfb2 d9648f3, `src/mpfb/services/faceservice.py` L257), which is
 * 1e-5 m.
 */
const SIGNIFICANT_SHIFT_METRES: number = 1e-5;

interface ICorrectiveRule {
  name: string;
  bumps: ICorrectiveBump[];
  field?: (v: number, out: number[]) => boolean;
  driver: IAutoMovieMorphTargetDriver;
}

interface ICorrectiveBump {
  center: AutoMovieVector3Tuple;
  radius: number;
  dir: AutoMovieVector3Tuple;
  amplitude: number;
}

/** C2 compact bump: 1 at r = 0, smoothly 0 for r >= 1. */
function compactBump(r: number): number {
  if (r >= 1) return 0;
  const u: number = 1 - r;
  return u * u * u * (u * (u * 6 - 15) + 10);
}
