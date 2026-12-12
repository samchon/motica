import { AutoMovieEngineKinematics, AutoMovieEngineSkinning } from "@automovie/engine";
import type {
  AutoMovieSkinJoint,
  AutoMovieVector3Tuple,
  IAutoMovieDrivenCurve,
  IAutoMovieDrivenCurvePoint,
  IAutoMovieExpressionJoint,
  IAutoMovieHelperBone,
  IAutoMovieHelperPose,
  IAutoMovieJointPose,
  IAutoMovieMeshMorphTarget,
  IAutoMovieMorphTargetDriver,
  IAutoMoviePose,
  IAutoMovieQuaternion,
  IAutoMovieResolvedBone,
  IAutoMovieTransform,
} from "@automovie/interface";

import type { IHumanRigidMotion } from "../face-units/IHumanRigidMotion";
import { HUMAN_EYE_TURN } from "./HUMAN_EYE_TURN";
import { HUMAN_LID_OUTER } from "./HUMAN_LID_OUTER";
import type { IHumanLidSample } from "./IHumanLidSample";
import type { IHumanLidShift } from "./IHumanLidShift";
import type { IHumanLidTargetInput } from "./IHumanLidTargetInput";
import { blendHumanSkinMotions } from "./blendHumanSkinMotions";
import { projectHumanLidMargins } from "./projectHumanLidMargins";

/**
 * The lids' and the gaze's skin targets: what the lid helpers' turn about the
 * globe leaves of the lids' motion, and what the lid channels and the gaze
 * move on the face beyond the lids.
 *
 * A lid vertex turned about the globe centre keeps its distance from it, but
 * the globe is no sphere: the cornea bulges past the sclera and the sulcus at
 * the limbus dips below it, so a lid turned over the cornea would enter it
 * and one turned off it would lift. The lids rest on the globe at a
 * clearance, and they keep it as they move: a vertex within the lid's
 * thickness of the globe moves along its ray from the centre to the globe's
 * surface there plus its own rest clearance, fully within `INNER` globe radii
 * and fading to its turned place at `HUMAN_LID_OUTER`, where the brow and the cheek
 * stand off the globe. The gaze turns the globe under the lids, so the
 * surface is read in the turned eye's frame.
 *
 * Pose space deformation keys that move (Lewis, Cordner and Fong 2000):
 * sample blink, wide and squint at their own weights, with both lids
 * placed together. Sample each gaze axis by sign, then the closed lid
 * with a lowered gaze and with a squint. Each key stores the residual
 * shift by the inverse of the skinning's linear part at its key, and a
 * piecewise-linear driver of the helper's or the eye's angle raises it from
 * zero at the neighbouring keys to one at its own, the last key holding.
 *
 * MakeHuman's lid and gaze targets carried from HM08 move the lid band as
 * translations that cut through the globe, by up to 4.2 mm at the blink on
 * the specimen, and cross the margins, which the closed lid showed bunched.
 * The lids' motion is the helpers' and these keys' instead, and the carried
 * targets keep only the face beyond the lids: a vertex keeps its carried
 * shift outside the bound port. The point-cloud fallback fades that shift
 * by the complement of the lid influence and conformity. A lid channel's
 * target keeps the channel's name; a gaze target's face goes into the eye's
 * keys, scaled by the key's share of the full turn, the model turning the eye
 * by gaze rather than the target.
 *
 * @param input The lids' rig, the rest skin and its weights, the skin's
 *   blend, the head's and eyes' rest, the skeleton's pose resolver and
 *   helpers' follow, the carried targets and the target storer.
 * @returns The lid channels' face targets and the lid and gaze correctives.
 */
export function prepareHumanLidTargets(
  input: IHumanLidTargetInput,
): IAutoMovieMeshMorphTarget[] {
  const { rig, positions } = input;
  const vertexCount: number = positions.length / 3;
  const helpers: readonly IAutoMovieHelperBone[] = rig.helpers;
  const add: ReturnType<typeof AutoMovieEngineKinematics.prepareAddJointMotions> =
    AutoMovieEngineKinematics.prepareAddJointMotions(input.skeleton, rig.expressionJoints);
  const locals: ReturnType<typeof AutoMovieEngineSkinning.prepareHelperLocals> =
    AutoMovieEngineSkinning.prepareHelperLocals(helpers);
  const slotOf: Map<AutoMovieSkinJoint, number> = new Map(
    input.palette.map((j: AutoMovieSkinJoint, i: number): [AutoMovieSkinJoint, number] => [j, i]),
  );
  const targets: IAutoMovieMeshMorphTarget[] = [];
  const shift: Float64Array = new Float64Array(3 * vertexCount);
  const still: ReturnType<typeof blendHumanSkinMotions> =
    blendHumanSkinMotions([], [], input.method);

  for (const side of rig.sides) {
    const [cx, cy, cz] = side.centre;
    const equator: number = side.equator;
    const eyeRest: IAutoMovieResolvedBone = input.eyes.find(
      (b: IAutoMovieResolvedBone): boolean => b.bone === side.eye,
    )!;
    const upperSlot: number = slotOf.get(side.upper)!;
    const lowerSlot: number = slotOf.get(side.lower)!;
    const suffix: string = side.eye === "leftEye" ? "Left" : "Right";

    // Read the final four skin influences once on the lid rig's support.
    // Only a vertex in the deforming band needs its clearance at every key.
    const near: Map<number, [number, number]> = new Map();
    const face: Map<number, number> = new Map();
    const shares: Map<number, [number, number]> = new Map();
    let peakUpper: number = 0;
    let peakLower: number = 0;
    side.vertices.forEach((v: number, i: number): void => {
      const gap: number = side.gaps[i]!;
      const conform: number = 1 - smoothstep(INNER * equator, HUMAN_LID_OUTER * equator, gap);
      if (conform > 0 || side.surface?.vertices.has(v)) near.set(v, [gap, conform]);
      const pair: [number, number] = [0, 0];
      for (let s: number = 4 * v; s < 4 * v + 4; ++s) {
        const b: number = input.boneIndices[s]!;
        if (b === upperSlot) pair[0] += input.weights[s]!;
        else if (b === lowerSlot) pair[1] += input.weights[s]!;
      }
      if (pair[0] + pair[1] > 0) shares.set(v, pair);
      peakUpper = Math.max(peakUpper, pair[0]);
      peakLower = Math.max(peakLower, pair[1]);
      face.set(v, side.surface?.vertices.has(v)
        ? 0
        : (1 - (rig.influence.get(v) ?? 0)) * (1 - conform));
    });
    // Keep the carried target sparse. Outside this eye's band every vertex
    // on its half of the face takes the entire displacement.
    function carried(name: string): Map<number, AutoMovieVector3Tuple> {
      const target: IAutoMovieMeshMorphTarget | undefined = input.carried.find(
        (t: IAutoMovieMeshMorphTarget): boolean => t.name === name,
      );
      const field: Map<number, AutoMovieVector3Tuple> = new Map();
      if (target === undefined) return field;
      for (let row: number = 0; row < target.positions.length / 3; ++row) {
        const v: number = target.indices?.[row] ?? row;
        if (Math.sign(positions[3 * v + 2]!) !== Math.sign(cz)) continue;
        const w: number = face.get(v) ?? 1;
        if (w === 0) continue;
        const x: number = w * target.positions[3 * row]!;
        const y: number = w * target.positions[3 * row + 1]!;
        const z: number = w * target.positions[3 * row + 2]!;
        if (x !== 0 || y !== 0 || z !== 0) field.set(v, [x, y, z]);
      }
      return field;
    }

    const upperThreshold: number = side.marginShare * peakUpper;
    const lowerThreshold: number = side.marginShare * peakLower;
    const upperIndex: number = helpers.findIndex(
      (helper: IAutoMovieHelperBone): boolean => helper.bone === side.upper,
    );
    const lowerIndex: number = helpers.findIndex(
      (helper: IAutoMovieHelperBone): boolean => helper.bone === side.lower,
    );
    const driven: IAutoMovieMeshMorphTarget[] = [];
    const read: ReturnType<typeof AutoMovieEngineSkinning.prepareMorphTargetWeights>[] = [];
    const expressions: Map<string, IAutoMovieMeshMorphTarget> = new Map();
    function accumulate(
      active: Map<number, IHumanLidShift>,
      target: IAutoMovieMeshMorphTarget,
      weight: number,
    ): void {
      if (weight === 0) return;
      target.indices!.forEach((v: number, row: number): void => {
        const sum: IHumanLidShift = active.get(v) ?? {
          position: [0, 0, 0], normal: [0, 0, 0],
        };
        for (let a: number = 0; a < 3; ++a) {
          sum.position[a]! += weight * target.positions[3 * row + a]!;
          sum.normal[a]! += weight * target.normals![3 * row + a]!;
        }
        active.set(v, sum);
      });
    }
    function store(
      name: string,
      placed: IAutoMoviePose,
      driver: IAutoMovieMorphTargetDriver,
      faceShift: ReadonlyMap<number, AutoMovieVector3Tuple> | null = null,
      faceScale: number = 0,
      channels: readonly string[] = [],
      level: number = 1,
    ): void {
      const eyePosed: IAutoMovieResolvedBone = input.resolve(placed).find(
        (b: IAutoMovieResolvedBone): boolean => b.bone === side.eye,
      )!;
      const inverse: IAutoMovieQuaternion = multiply(
        eyeRest.worldRotation,
        conjugate(eyePosed.worldRotation),
      );
      const local: number[] = [0, 0, 0];
      function radius(x: number, y: number, z: number): number {
        rotate(inverse, [x, y, z], local);
        return side.radius(local[0]!, local[1]!, local[2]!);
      }
      const posedLocals: ReturnType<typeof locals> = locals(placed);
      const motions: IHumanRigidMotion[] = [upperIndex, lowerIndex].map(
        (i: number): IHumanRigidMotion => motionOf(input.head, eyeRest, posedLocals[i]!),
      );
      const blends: Map<number, ReturnType<typeof blendHumanSkinMotions>> = new Map();
      // The shape's normal fan can read unshifted neighbours. The only
      // nonidentity maps anywhere in that fan belong to weighted vertices.
      for (const [v, pair] of shares)
        blends.set(v, blendHumanSkinMotions(motions, pair, input.method));
      function blendAt(v: number): ReturnType<typeof blendHumanSkinMotions> {
        return blends.get(v) ?? still;
      }

      // For each pose-space example subtract the targets already active at
      // that example, including both lid helpers for gaze and combinations.
      const prior: Map<number, IHumanLidShift> = new Map();
      driven.forEach((target: IAutoMovieMeshMorphTarget, i: number): void => {
        accumulate(prior, target, read[i]!(placed)[0]!);
      });
      // Named facial targets are independent of the driven residual. Their
      // displacement sets the exterior boundary and their normal already
      // contributes to every fan with a directly displaced corner.
      const direct: Map<number, IHumanLidShift> = new Map();
      for (const channel of channels) {
        const target: IAutoMovieMeshMorphTarget | undefined = expressions.get(channel);
        if (target !== undefined) accumulate(direct, target, level);
      }

      // The stop uses every point on both paths, including a canthus
      // beyond the radial band and without a surviving helper influence.
      const upperAngle: number = angle(placed, side.upper);
      const lowerAngle: number = angle(placed, side.lower);
      const closing: number = upperAngle - lowerAngle;
      // The joint stop's signed sum can differ by roundoff in degrees.
      const closed: boolean = closing >= side.contact - 1e-10;
      const candidates: Set<number> = new Set(near.keys());
      if (closed && side.surface === undefined && side.margins !== undefined)
        for (const arc of side.margins)
          for (const v of arc) candidates.add(v);
      if (faceShift !== null)
        for (const v of faceShift.keys()) candidates.add(v);
      const samples: Map<number, IHumanLidSample> = new Map();
      const rest: number[] = [0, 0, 0];
      const posed: number[] = [0, 0, 0];
      for (const v of candidates) {
        for (let a: number = 0; a < 3; ++a) rest[a] = positions[3 * v + a]!;
        blendAt(v).apply(rest, posed);
        const point: AutoMovieVector3Tuple = [posed[0]! - cx, posed[1]! - cy, posed[2]! - cz];
        const [gap, c] = near.get(v) ?? [Infinity, 0];
        if (c > 0 && !side.surface?.vertices.has(v)) {
          const r: number = Math.hypot(...point);
          const scale: number = 1 + c * (radius(...point) + gap - r) / r;
          for (let a: number = 0; a < 3; ++a) point[a]! *= scale;
        }
        const delta: AutoMovieVector3Tuple | undefined = faceShift?.get(v);
        if (delta !== undefined)
          for (let a: number = 0; a < 3; ++a) point[a]! += faceScale * delta[a]!;
        const [upper, lower] = shares.get(v) ?? [0, 0];
        samples.set(v, {
          point, upper, lower, gap, conform: c,
          posed: [posed[0]!, posed[1]!, posed[2]!],
        });
      }
      projectHumanLidMargins(
        side, upperThreshold, lowerThreshold, samples, radius,
        closed ? 1 : closing / side.contact, (upperAngle + lowerAngle) * Math.PI / 360,
        direct,
      );

      const moved: number[] = [];
      const back: number[] = [0, 0, 0];
      for (const [v, sample] of samples) {
        const [x, y, z] = sample.point;
        const [px, py, pz] = sample.posed;
        blendAt(v).solve([cx + x - px, cy + y - py, cz + z - pz], back);
        const raised: AutoMovieVector3Tuple | undefined = prior.get(v)?.position;
        if (raised !== undefined)
          for (let a: number = 0; a < 3; ++a) back[a]! -= raised[a]!;
        // Keep the projected contact of the lining to a nanometre. The
        // carried face outside the band uses MPFB2's sparse cutoff.
        if (Math.hypot(...back) <= (sample.conform === 1 ? 1e-9 : SIGNIFICANT_SHIFT)) continue;
        for (let a: number = 0; a < 3; ++a) shift[3 * v + a] = back[a]!;
        moved.push(v);
      }
      if (moved.length === 0) return;
      moved.sort((a: number, b: number): number => a - b);
      const stored: ReturnType<typeof input.shape> = input.shape(shift, moved, {
        at: (v: number, out: number[]): void => {
          const raised: AutoMovieVector3Tuple | undefined = prior.get(v)?.position;
          const face: AutoMovieVector3Tuple | undefined = direct.get(v)?.position;
          for (let a: number = 0; a < 3; ++a)
            rest[a] = positions[3 * v + a]! + shift[3 * v + a]! +
              (raised?.[a] ?? 0) + (face?.[a] ?? 0);
          blendAt(v).apply(rest, out);
        },
        back: (v: number, normal: readonly number[], out: number[]): void =>
          blendAt(v).solve(normal, out),
      });
      stored.indices.forEach((v: number, row: number): void => {
        const raised: AutoMovieVector3Tuple | undefined = prior.get(v)?.normal;
        const face: AutoMovieVector3Tuple | undefined = direct.get(v)?.normal;
        for (let a: number = 0; a < 3; ++a)
          stored.normals[3 * row + a]! -= (raised?.[a] ?? 0) + (face?.[a] ?? 0);
      });
      const target: IAutoMovieMeshMorphTarget = { name, ...stored, driver };
      for (const v of moved) shift.fill(0, 3 * v, 3 * v + 3);
      targets.push(target);
      driven.push(target);
      read.push(AutoMovieEngineSkinning.prepareMorphTargetWeights([target]));
    }


    // The lid channels keep the face beyond the lids, at rest.
    for (const channel of ["eyeBlink", "eyeWide", "eyeSquint"]) {
      const name: string = `${channel}${suffix}`;
      const field: Map<number, AutoMovieVector3Tuple> = carried(name);
      const moved: number[] = [];
      for (const [v, [sx, sy, sz]] of field) {
        if (Math.hypot(sx, sy, sz) <= SIGNIFICANT_SHIFT) continue;
        shift[3 * v] = sx;
        shift[3 * v + 1] = sy;
        shift[3 * v + 2] = sz;
        moved.push(v);
      }
      if (moved.length !== 0) {
        const target: IAutoMovieMeshMorphTarget = { name, ...input.shape(shift, moved) };
        expressions.set(name, target);
        targets.push(target);
      }
      for (const v of moved) shift.fill(0, 3 * v, 3 * v + 3);
    }

    // Each expression key uses both lid rows at the actual channel
    // weight. A lower lid closing in a blink has no squint translation.
    function poseAt(
      channels: readonly string[],
      scale: number,
      joints: IAutoMovieJointPose[] = [],
    ): IAutoMoviePose {
      return input.follow(add(
        { skeleton: input.skeleton.id, root: null, joints },
        rig.expressionJoints.map((row: IAutoMovieExpressionJoint): number =>
          channels.includes(row.channel) ? scale : 0,
        ),
      ));
    }
    const blink: string = `eyeBlink${suffix}`;
    const squint: string = `eyeSquint${suffix}`;
    const blinkPose: IAutoMoviePose = poseAt([blink], 1);
    const squintPose: IAutoMoviePose = poseAt([squint], 1);
    const blinkLower: number = angle(blinkPose, side.lower);
    for (const [channel, bone, levels, start] of [
      [blink, side.upper, BLINK_KEYS, 0],
      [`eyeWide${suffix}`, side.upper, EYE_KEYS, 0],
      [squint, side.lower, EYE_KEYS, blinkLower],
    ] as const) {
      const poses: IAutoMoviePose[] = levels.map((level: number): IAutoMoviePose =>
        level === 1 && channel === blink
          ? blinkPose
          : level === 1 && channel === squint
            ? squintPose
            : poseAt([channel], level),
      );
      const angles: number[] = poses.map((pose: IAutoMoviePose): number => angle(pose, bone));
      poses.forEach((pose: IAutoMoviePose, n: number): void => {
        store(`${bone}_${angles[n]! > 0 ? "plus" : "minus"}_${n + 1}`, pose, {
          bone,
          axis: "flexion",
          curve: hat(angles, n, start),
        }, null, 0, [channel], levels[n]!);
      });
    }

    // Half and full gaze keys, reading the helper clamp and all earlier
    // correctives from the same placed pose as playback.
    const left: boolean = side.eye === "leftEye";
    const down: IAutoMovieJointPose = {
      bone: side.eye, flexion: HUMAN_EYE_TURN.down, abduction: null, twist: 0,
    };
    const downPose: IAutoMoviePose = poseAt([], 0, [down]);
    const downField: Map<number, AutoMovieVector3Tuple> = carried(`eyeLookDown${suffix}`);
    for (const [axis, full, name] of [
      ["flexion", HUMAN_EYE_TURN.down, "Down"],
      ["flexion", -HUMAN_EYE_TURN.up, "Up"],
      ["twist", left ? HUMAN_EYE_TURN.outer : -HUMAN_EYE_TURN.outer, "Out"],
      ["twist", left ? -HUMAN_EYE_TURN.inner : HUMAN_EYE_TURN.inner, "In"],
    ] as const) {
      const field: Map<number, AutoMovieVector3Tuple> =
        name === "Down" ? downField : carried(`eyeLook${name}${suffix}`);
      const angles: number[] = EYE_KEYS.map((k: number): number => full * k);
      angles.forEach((turn: number, n: number): void => {
        const placed: IAutoMoviePose = name === "Down" && turn === full
          ? downPose
          : poseAt([], 0, [{
              bone: side.eye, flexion: axis === "flexion" ? turn : 0,
              abduction: null, twist: axis === "twist" ? turn : 0,
            }]);
        store(
          `${side.eye}_${axis}_${full > 0 ? "plus" : "minus"}_${n + 1}`,
          placed,
          { bone: side.eye, axis, curve: hat(angles, n) },
          field,
          EYE_KEYS[n]!,
        );
      });
    }

    // At a paired stop, summing the isolated keys would rotate the
    // lining off the cornea. Product drivers activate the joint residual
    // only beyond the motion of each channel in isolation.
    const downBlink: IAutoMoviePose = poseAt([blink], 1, [down]);
    store(
      `${side.eye}_downBlink`,
      downBlink,
      {
        bone: side.eye, axis: "flexion", curve: hat([HUMAN_EYE_TURN.down], 0),
        factors: [{
          bone: side.upper,
          axis: "flexion",
          curve: hat([angle(downBlink, side.upper)], 0, angle(downPose, side.upper)),
        }],
      },
      downField,
      1,
      [blink],
    );
    const tight: IAutoMoviePose = poseAt([blink, squint], 1);
    store(`${side.upper}_squintBlink`, tight, {
      bone: side.upper,
      axis: "flexion",
      curve: hat([angle(tight, side.upper)], 0, angle(squintPose, side.upper)),
      factors: [{
        bone: side.lower,
        axis: "flexion",
        curve: hat([angle(tight, side.lower)], 0, blinkLower),
      }],
    }, null, 0, [blink, squint]);
  }
  return targets;
}

/** The final flexion of a helper after follow and the closure stop. */
function angle(pose: IAutoMoviePose, bone: AutoMovieSkinJoint): number {
  const poses: readonly IAutoMovieHelperPose[] = pose.helpers ?? [];
  for (let i: number = poses.length - 1; i >= 0; --i)
    if (poses[i]!.bone === bone) return poses[i]!.flexion ?? 0;
  return 0;
}


/** A key's driver: zero at its neighbours, one at it, the last key holding. */
function hat(angles: readonly number[], n: number, start: number = 0): IAutoMovieDrivenCurve {
  const before: number = n === 0 ? start : angles[n - 1]!;
  const points: IAutoMovieDrivenCurvePoint[] = [
    { source: before, output: 0 },
    { source: angles[n]!, output: 1 },
    ...(n + 1 < angles.length ? [{ source: angles[n + 1]!, output: 0 }] : []),
  ];
  points.sort(
    (a: IAutoMovieDrivenCurvePoint, b: IAutoMovieDrivenCurvePoint): number => a.source - b.source,
  );
  return { points };
}


/** A helper's world motion from its rest local frame to a posed one under a still head. */
function motionOf(
  head: IAutoMovieResolvedBone,
  rest: IAutoMovieResolvedBone,
  posed: IAutoMovieTransform,
): IHumanRigidMotion {
  function place(local: IAutoMovieTransform): AutoMovieVector3Tuple {
    const offset: AutoMovieVector3Tuple = [0, 0, 0];
    rotate(head.worldRotation, [local.translation.x, local.translation.y, local.translation.z], offset);
    return [
      head.worldPosition.x + offset[0],
      head.worldPosition.y + offset[1],
      head.worldPosition.z + offset[2],
    ];
  }
  const from: AutoMovieVector3Tuple = [rest.worldPosition.x, rest.worldPosition.y, rest.worldPosition.z];
  const to: AutoMovieVector3Tuple = place(posed);
  const turn: IAutoMovieQuaternion = multiply(
    multiply(head.worldRotation, posed.rotation),
    conjugate(rest.worldRotation),
  );
  const turned: number[] = [0, 0, 0];
  rotate(turn, from, turned);
  return {
    rotation: [turn.x, turn.y, turn.z, turn.w],
    translation: [
      to[0] - turned[0]!,
      to[1] - turned[1]!,
      to[2] - turned[2]!,
    ],
  };
}

/** Turn a vector by a unit quaternion into `out`. */
function rotate(q: IAutoMovieQuaternion, p: readonly number[], out: number[]): void {
  const tx: number = 2 * (q.y * p[2]! - q.z * p[1]!);
  const ty: number = 2 * (q.z * p[0]! - q.x * p[2]!);
  const tz: number = 2 * (q.x * p[1]! - q.y * p[0]!);
  out[0] = p[0]! + q.w * tx + (q.y * tz - q.z * ty);
  out[1] = p[1]! + q.w * ty + (q.z * tx - q.x * tz);
  out[2] = p[2]! + q.w * tz + (q.x * ty - q.y * tx);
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

/** Hermite smoothstep from `a` to `b`. */
function smoothstep(a: number, b: number, x: number): number {
  const t: number = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

/** Own: equal steps of the blink control from the open eye to full contact. */
const BLINK_KEYS: readonly number[] = [0.25, 0.5, 0.75, 1];

/** Own: the gaze keys, fractions of the full turn. */
const EYE_KEYS: readonly number[] = [0.5, 1];

/**
 * Own: the lid's thickness over the globe, in globe radii, within which a
 * vertex keeps its clearance off the globe fully (2.5 mm on an adult globe),
 * and beyond which none (5 mm), where the brow and cheek stand off.
 */
const INNER: number = 1 / 6;

/**
 * MPFB2 drops shifts below `SIGNIFICANT_SHIFT_MINIMUM`, 0.0001 HM08 units,
 * 1e-5 m (mpfb2 d9648f3, `src/mpfb/services/faceservice.py`).
 */
const SIGNIFICANT_SHIFT: number = 1e-5;
