import {
  AutoMovieEngineKinematics,
  AutoMovieEngineQuaternion,
} from "@automovie/engine";
import type {
  AutoMovieHumanoidBone,
  AutoMovieSkinHelperBone,
  AutoMovieSkinJoint,
  AutoMovieVector3Tuple,
  IAutoMovieBone,
  IAutoMovieHelperBone,
  IAutoMovieHelperDriver,
  IAutoMovieHelperDriverPose,
  IAutoMovieHelperPose,
  IAutoMovieJointAxes,
  IAutoMovieQuaternion,
  IAutoMovieResolvedBone,
  IAutoMovieResolvedJointAngles,
  IAutoMovieRestFrame,
  IAutoMovieVector3,
} from "@automovie/interface";

import { segmentFrameToQuaternion } from "../skin-rig/segmentFrameToQuaternion";
import { HUMAN_BODY_DRIVERS_METAHUMAN } from "./HUMAN_BODY_DRIVERS_METAHUMAN";
import { HUMAN_BODY_HELPERS_METAHUMAN } from "./HUMAN_BODY_HELPERS_METAHUMAN";
import { HUMAN_BODY_WEIGHTS_METAHUMAN } from "./HUMAN_BODY_WEIGHTS_METAHUMAN";
import type { HumanBodySegmentName } from "./HumanBodySegmentName";
import type { IHumanBodyDriverLaw } from "./IHumanBodyDriverLaw";
import type { IHumanBodyHelperLaw } from "./IHumanBodyHelperLaw";
import type { IHumanBodyRig } from "./IHumanBodyRig";
import type { IHumanBodySegment } from "./IHumanBodySegment";
import type { IHumanBodyWeightLaw } from "./IHumanBodyWeightLaw";
import { castHumanSkinRay } from "./castHumanSkinRay";
import { deriveHumanBodySegments } from "./deriveHumanBodySegments";
import { isInsideHumanSkin } from "./isInsideHumanSkin";

const Q = AutoMovieEngineQuaternion;
const SIDES = ["left", "right"] as const;
const DEG: number = 180 / Math.PI;
// The six roll helpers a skin's weight evaluator still names; their weight
// joins their bone's family.
const ROLLED: ReadonlySet<string> = new Set(["UpperArm", "LowerArm", "UpperLeg"]);

/**
 * Derive a Human's body helper joints, their pose-space drivers and the share
 * of each segment's skin weight they carry, from MetaHuman's body rig laws
 * scaled by the Human's segments and skin.
 *
 * Each helper stands where its law places it on its segment
 * (`IHumanBodyHelperLaw`): the station scales with the segment's length and
 * the radial offset with the skin's distance from the axis along its ray, so
 * a corrective stands as deep under a thicker arm as under a thinner one. Its
 * rest axes keep their direction in segment terms, so a driver's turn and
 * scale in the helper's own axes carry over as they are.
 *
 * Each driver turns its examples' bone directions in segment terms into the
 * source bone's clinical angles through the Human's axes and rest frame, and
 * its slides into the helper parents' frames, scaled as the helpers are. Its
 * kernel is RigLogic's `exp(-d / r^2)`: the engine's `exponential` kernel with
 * a radius of `r^2` radians. The right side is the left side's mirror image:
 * places and slides reflect as points do and turns as axial vectors do.
 *
 * @param props The rest skeleton, its axes and rest frames, the rest skin and,
 *   for a synthetic body, the laws.
 */
export function deriveHumanBodyRig(props: {
  bones: readonly IAutoMovieBone[];
  restBones: readonly IAutoMovieResolvedBone[];
  jointAxes: Partial<Record<AutoMovieHumanoidBone, IAutoMovieJointAxes>>;
  restFrames: Partial<Record<AutoMovieHumanoidBone, IAutoMovieRestFrame>>;
  positions: ArrayLike<number>;
  indices: ArrayLike<number>;
  helpers?: readonly IHumanBodyHelperLaw[];
  drivers?: readonly IHumanBodyDriverLaw[];
  weights?: readonly IHumanBodyWeightLaw[];
}): IHumanBodyRig {
  const helperLaws: readonly IHumanBodyHelperLaw[] =
    props.helpers ?? HUMAN_BODY_HELPERS_METAHUMAN;
  const driverLaws: readonly IHumanBodyDriverLaw[] =
    props.drivers ?? HUMAN_BODY_DRIVERS_METAHUMAN;
  const weightLaws: readonly IHumanBodyWeightLaw[] =
    props.weights ?? HUMAN_BODY_WEIGHTS_METAHUMAN;
  const rest: Map<AutoMovieHumanoidBone, IAutoMovieResolvedBone> = new Map(
    props.restBones.map((b: IAutoMovieResolvedBone): [
      AutoMovieHumanoidBone,
      IAutoMovieResolvedBone,
    ] => [b.bone, b]),
  );
  const bones: Map<AutoMovieHumanoidBone, IAutoMovieBone> = new Map(
    props.bones.map((bone: IAutoMovieBone): [AutoMovieHumanoidBone, IAutoMovieBone] =>
      [bone.bone, bone],
    ),
  );
  const restOf = (bone: AutoMovieHumanoidBone): IAutoMovieResolvedBone => {
    const found: IAutoMovieResolvedBone | undefined = rest.get(bone);
    if (found === undefined)
      throw new Error(`deriveHumanBodyRig: the rest pose lacks "${bone}"`);
    return found;
  };
  const frames: Map<AutoMovieHumanoidBone, IFrame> = new Map();
  function frame(bone: AutoMovieHumanoidBone): IFrame {
    let value: IFrame | undefined = frames.get(bone);
    if (value === undefined) {
      value = frameOf(restOf(bone));
      frames.set(bone, value);
    }
    return value;
  }
  function inverseOf(value: IFrame): IAutoMovieQuaternion {
    return (value.inverse ??= Q.inverse(value.rotation));
  }
  function jointOf(bone: AutoMovieHumanoidBone): AutoMovieVector3Tuple {
    return frame(bone).position;
  }
  const decomposeHelper = AutoMovieEngineKinematics.prepareDecomposeJointRotation();

  const helpers: IAutoMovieHelperBone[] = [];
  const drivers: IAutoMovieHelperDriver[] = [];
  const segments = {} as IHumanBodyRig["segments"];
  for (const side of SIDES) {
    const segs: Record<HumanBodySegmentName, IHumanBodySegment> =
      deriveHumanBodySegments(jointOf, side);
    segments[side] = segs;
    const names: Map<string, AutoMovieSkinHelperBone> = new Map();
    function name(suffix: string): AutoMovieSkinHelperBone {
      let value: AutoMovieSkinHelperBone | undefined = names.get(suffix);
      if (value === undefined) {
        value = `${side}${suffix}` as AutoMovieSkinHelperBone;
        names.set(suffix, value);
      }
      return value;
    }

    // Helpers, parents first.
    const placed: Map<string, IPlacedHelper> = new Map();
    const stations: Map<IHumanBodySegment, Map<number, AutoMovieVector3Tuple>> =
      new Map();
    for (const law of helperLaws) {
      const seg: IHumanBodySegment = segs[law.segment];
      const station: number = law.station * seg.reference;
      let position: AutoMovieVector3Tuple;
      let radial: number = 0;
      if (law.depth > 0) {
        const foot: AutoMovieVector3Tuple =
          insideStation(seg, station, props.positions, props.indices) ??
          fail(`deriveHumanBodyRig: ${name(law.name)}'s ${law.segment} joint lies outside the skin`);
        const angle: number = law.angle / DEG;
        const ray: AutoMovieVector3Tuple = unit(
          add(scale(seg.anterior, Math.cos(angle)), scale(seg.outward, Math.sin(angle))),
        );
        const hit: number = castHumanSkinRay(props.positions, props.indices, foot, ray);
        if (!Number.isFinite(hit))
          throw new Error(
            `deriveHumanBodyRig: ${name(law.name)}'s ray from the ${law.segment} axis meets no skin`,
          );
        radial = law.depth * hit;
        position = add(foot, scale(ray, radial));
      } else {
        let points: Map<number, AutoMovieVector3Tuple> | undefined = stations.get(seg);
        if (points === undefined) {
          points = new Map();
          stations.set(seg, points);
        }
        const point: AutoMovieVector3Tuple | undefined = points.get(station);
        position = point ?? along(seg, station);
        if (point === undefined) points.set(station, position);
      }
      const x: AutoMovieVector3Tuple = unit(fromSegment(seg, law.axes.slice(0, 3)));
      const y0: AutoMovieVector3Tuple = fromSegment(seg, law.axes.slice(3, 6));
      const y: AutoMovieVector3Tuple = unit(sub(y0, scale(x, dot(x, y0))));
      const rotation: IAutoMovieQuaternion = segmentFrameToQuaternion([
        x,
        y,
        cross(x, y),
      ]);
      const parent: AutoMovieSkinJoint =
        law.parent === "bone"
          ? seg.bone
          : law.parent === "boneParent"
            ? (bones.get(seg.bone)?.parent ??
              fail(`deriveHumanBodyRig: ${seg.bone} has no parent`))
            : name(law.parent);
      const parentFrame: IFrame =
        placed.get(parent) ?? frame(parent as AutoMovieHumanoidBone);
      const inverse: IAutoMovieQuaternion = inverseOf(parentFrame);
      const local: IAutoMovieVector3 = Q.rotateVector(
        inverse,
        vector(sub(position, parentFrame.position)),
      );
      const helper: IAutoMovieHelperBone = {
        bone: name(law.name),
        parent,
        rest: {
          translation: local,
          rotation: Q.normalize(Q.multiply(inverse, rotation)),
          scale: { x: 1, y: 1, z: 1 },
        },
        constraint: {
          flexion: { min: -180, max: 180 },
          abduction: { min: -180, max: 180 },
          twist: { min: -180, max: 180 },
        },
        ...(law.twistSwing === null
          ? {}
          : {
              twistSwing: {
                source: seg.bone,
                twist: law.twistSwing.twist,
                swing: law.twistSwing.swing,
              },
            }),
      };
      helpers.push(helper);
      placed.set(helper.bone, { position, rotation, radial, law, parent: parentFrame, helper });
    }

    // Drivers.
    const total: Map<string, { min: number[]; max: number[] }> = new Map();
    for (const law of driverLaws) {
      const reach: Map<string, { min: number[]; max: number[] }> = new Map();
      const seg: IHumanBodySegment = segs[law.segment];
      const source: AutoMovieHumanoidBone = seg.bone;
      const driver: IFrame = frame(source);
      const inverse: IAutoMovieQuaternion = inverseOf(driver);
      const decompose = AutoMovieEngineKinematics.prepareDecomposeJointRotation(
        bones.get(source)?.axes ?? props.jointAxes[source],
        props.restFrames[source],
      );
      const poses: IAutoMovieHelperDriverPose[] = law.poses.map(
        (pose: IHumanBodyDriverLaw.IPose): IAutoMovieHelperDriverPose => {
          const target: AutoMovieVector3Tuple = unit(fromSegment(seg, pose.direction));
          const local: IAutoMovieQuaternion = Q.normalize(
            Q.multiply(Q.multiply(inverse, fromTo(seg.along, target)), driver.rotation),
          );
          const angles: IAutoMovieResolvedJointAngles = decompose(local);
          return {
            name: side === "left" ? pose.metahuman : pose.metahuman.replace("_l_", "_r_"),
            flexion: angles.flexion,
            abduction: angles.abduction,
            twist: angles.twist,
            helpers: pose.helpers.map(
              (out: IHumanBodyDriverLaw.IHelper): IAutoMovieHelperPose => {
                const bone: AutoMovieSkinHelperBone = name(out.helper);
                const helper: IPlacedHelper =
                  placed.get(bone) ??
                  fail(`deriveHumanBodyRig: ${law.name} moves an undeclared helper ${out.helper}`);
                const across: number = helper.law.depth > 0 ? helper.radial : seg.length;
                const slideWorld: AutoMovieVector3Tuple = fromSegment(seg, [
                  out.slide[0] * seg.length,
                  out.slide[1] * across,
                  out.slide[2] * across,
                ]);
                const translation: IAutoMovieVector3 = Q.rotateVector(
                  inverseOf(helper.parent),
                  vector(slideWorld),
                );
                const bound = reach.get(bone) ?? { min: [0, 0, 0], max: [0, 0, 0] };
                [translation.x, translation.y, translation.z].forEach((v: number, k: number): void => {
                  bound.min[k] = Math.min(bound.min[k]!, v);
                  bound.max[k] = Math.max(bound.max[k]!, v);
                });
                reach.set(bone, bound);
                // A turn is an axial vector: the mirror reverses it.
                const turnWorld: AutoMovieVector3Tuple = scale(
                  fromSegment(seg, out.turn),
                  side === "left" ? 1 : -1,
                );
                const turnLocal: IAutoMovieVector3 = Q.rotateVector(
                  inverseOf(helper),
                  vector(turnWorld),
                );
                const degrees: number = Math.hypot(turnLocal.x, turnLocal.y, turnLocal.z);
                const turned: IAutoMovieResolvedJointAngles =
                  degrees > 0
                    ? decomposeHelper(Q.prepareAxisAngle(turnLocal)(degrees))
                    : { flexion: 0, abduction: 0, twist: 0 };
                return {
                  bone,
                  flexion: turned.flexion,
                  abduction: turned.abduction,
                  twist: turned.twist,
                  translation,
                  scale: { x: 1 + out.scale[0], y: 1 + out.scale[1], z: 1 + out.scale[2] },
                };
              },
            ),
          };
        },
      );
      for (const [bone, bound] of reach) {
        const sum = total.get(bone) ?? { min: [0, 0, 0], max: [0, 0, 0] };
        for (let k: number = 0; k < 3; ++k) {
          sum.min[k] = sum.min[k]! + bound.min[k]!;
          sum.max[k] = sum.max[k]! + bound.max[k]!;
        }
        total.set(bone, sum);
      }
      const r: number = law.radius / DEG;
      drivers.push({
        name: `${side}${law.name}`,
        source,
        distance: "swing",
        kernel: "exponential",
        radius: r * r * DEG,
        normalize: true,
        threshold: 0.001,
        poses,
      });
    }
    // The driven slides stay within the examples' reach: each driver's weights
    // are clamped to [0, 1] and sum to one, so its mix does too, and the
    // drivers' mixes add.
    for (const [bone, bound] of total) {
      const helper: IAutoMovieHelperBone = placed.get(bone)!.helper;
      helper.slide = {
        min: { x: bound.min[0]!, y: bound.min[1]!, z: bound.min[2]! },
        max: { x: bound.max[0]!, y: bound.max[1]!, z: bound.max[2]! },
      };
    }
  }

  // Weight shares.
  const families: IPreparedFamily[] = [];
  for (const law of weightLaws) {
    const profiles: IProfile[] = law.members.map(
      (member: IHumanBodyWeightLaw.IMember): IProfile => ({
        member,
        denominator: 2 * member.width * member.width,
        angle: member.concentration === 0 ? 0 : member.angle / DEG,
      }),
    );
    if (law.mirrored)
      families.push(prepareFamily(law, profiles, segments, "left"));
    else
      for (const side of SIDES)
        families.push(prepareFamily(law, profiles, segments, side));
  }
  return {
    helpers,
    drivers,
    segments,
    share(point: readonly [number, number, number], weights: Map<AutoMovieSkinJoint, number>): void {
      for (const family of families) family.share(point, weights);
    },
  };
}

interface IFrame {
  inverse?: IAutoMovieQuaternion;
  position: AutoMovieVector3Tuple;
  rotation: IAutoMovieQuaternion;
}

interface IPlacedHelper extends IFrame {
  helper: IAutoMovieHelperBone;
  radial: number;
  law: IHumanBodyHelperLaw;
  parent: IFrame;
}

interface IProfile {
  member: IHumanBodyWeightLaw.IMember;
  denominator: number;
  angle: number;
}

interface IPreparedFamily {
  share(point: readonly [number, number, number], weights: Map<AutoMovieSkinJoint, number>): void;
}

/**
 * The share of a family's weight each member takes at a point: the softmax of
 * the members' Gaussian-times-von-Mises scores (`IHumanBodyWeightLaw`).
 */
function prepareFamily(
  law: IHumanBodyWeightLaw,
  profiles: readonly IProfile[],
  segments: IHumanBodyRig["segments"],
  side: "left" | "right",
): IPreparedFamily {
  const bones: AutoMovieSkinJoint[] =
    law.family === "UpperChest"
      ? ["upperChest"]
      : [
          `${side}${law.family}` as AutoMovieSkinJoint,
          ...(ROLLED.has(law.family) ? [`${side}${law.family}Twist` as AutoMovieSkinJoint] : []),
        ];
  interface ISection {
    segment: IHumanBodySegment;
    angular: boolean;
    station: number;
    angle: number;
  }
  interface IScored extends IProfile {
    joint: AutoMovieSkinJoint;
    section: ISection;
  }
  const sections: Map<IHumanBodySegment, ISection> = new Map();
  const scored: IScored[] = [];
  for (const { member, denominator, angle } of profiles) {
    for (const s of member.member === "bone" || !law.mirrored ? [side] : SIDES) {
      const segment: IHumanBodySegment = segments[s][law.segment];
      let section: ISection | undefined = sections.get(segment);
      if (section === undefined) {
        section = { segment, angular: false, station: 0, angle: 0 };
        sections.set(segment, section);
      }
      if (member.concentration !== 0) section.angular = true;
      const joint: AutoMovieSkinJoint = member.member === "bone"
        ? bones[0]!
        : `${s}${member.member}` as AutoMovieSkinJoint;
      scored.push({ joint, member, section, denominator, angle });
    }
  }
  // All members on one side read the same station and polar angle.
  const coordinates: ISection[] = Array.from(sections.values());
  const scores: Float64Array = new Float64Array(scored.length);
  return {
    share(point: readonly [number, number, number], weights: Map<AutoMovieSkinJoint, number>): void {
      let total: number = 0;
      for (const bone of bones) {
        total += weights.get(bone) ?? 0;
        weights.delete(bone);
      }
      if (total <= 0) return;
      for (const section of coordinates) {
        const segment: IHumanBodySegment = section.segment;
        const d: AutoMovieVector3Tuple = sub(point as AutoMovieVector3Tuple, segment.origin);
        section.station = dot(d, segment.along) / segment.reference;
        if (section.angular)
          section.angle = Math.atan2(dot(d, segment.outward), dot(d, segment.anterior));
      }
      let best: number = -Infinity;
      scored.forEach((x: IScored, k: number): void => {
        const m: IHumanBodyWeightLaw.IMember = x.member;
        const distance: number = x.section.station - m.station;
        const angular: number = m.concentration === 0
          ? 0
          : m.concentration * (Math.cos(x.section.angle - x.angle) - 1);
        const z: number = m.bias - (distance * distance) / x.denominator + angular;
        scores[k] = z;
        if (z > best) best = z;
      });
      let sum: number = 0;
      for (let k: number = 0; k < scores.length; ++k) {
        scores[k] = Math.exp(scores[k]! - best);
        sum += scores[k]!;
      }
      scored.forEach((x: IScored, k: number): void => {
        weights.set(x.joint, (weights.get(x.joint) ?? 0) + (total * scores[k]!) / sum);
      });
    },
  };
}

/** The point at distance `s` along a segment's axis from its joint. */
function along(seg: IHumanBodySegment, s: number): AutoMovieVector3Tuple {
  return [
    seg.origin[0] + seg.along[0] * s,
    seg.origin[1] + seg.along[1] * s,
    seg.origin[2] + seg.along[2] * s,
  ];
}

/**
 * Where a helper's ray starts: the axis point at its station, drawn toward
 * the segment's joint until it lies inside the skin, or null when even the
 * joint lies outside.
 *
 * Basis: Own. MetaHuman measures each helper from the axis point at its
 * station, and every such point lies inside MetaHuman's skin (a parity test
 * along three directions, one archetype at one Human's proportions), so the
 * law reproduces MetaHuman's places. A station beyond the segment's span can
 * leave a leaner body's skin: on F1, 0.28 of the foot's length behind the
 * ankle along the foot's axis lies behind the Achilles tendon. The joint
 * itself lies inside every body, so the drawn point always exists; it is
 * searched in 64 equal steps of the station's distance.
 */
function insideStation(
  seg: IHumanBodySegment,
  s: number,
  positions: ArrayLike<number>,
  indices: ArrayLike<number>,
): AutoMovieVector3Tuple | null {
  for (let k: number = 0; k <= INSIDE_STEPS; ++k) {
    const point: AutoMovieVector3Tuple = along(seg, (s * (INSIDE_STEPS - k)) / INSIDE_STEPS);
    if (isInsideHumanSkin(positions, indices, point)) return point;
  }
  return null;
}

const INSIDE_STEPS: number = 64;

function frameOf(bone: IAutoMovieResolvedBone): IFrame {
  return {
    position: [bone.worldPosition.x, bone.worldPosition.y, bone.worldPosition.z],
    rotation: bone.worldRotation,
  };
}

/** The shortest rotation taking unit `a` to unit `b`. */
function fromTo(a: AutoMovieVector3Tuple, b: AutoMovieVector3Tuple): IAutoMovieQuaternion {
  const c: AutoMovieVector3Tuple = cross(a, b);
  const w: number = 1 + dot(a, b);
  if (w < 1e-12) {
    // Opposite: a half turn about any axis square to a.
    const side: AutoMovieVector3Tuple = Math.abs(a[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0];
    const axis: AutoMovieVector3Tuple = unit(cross(a, side));
    return { x: axis[0], y: axis[1], z: axis[2], w: 0 };
  }
  return Q.normalize({ x: c[0], y: c[1], z: c[2], w });
}

function fromSegment(seg: IHumanBodySegment, c: readonly number[]): AutoMovieVector3Tuple {
  return [
    seg.along[0] * c[0]! + seg.anterior[0] * c[1]! + seg.outward[0] * c[2]!,
    seg.along[1] * c[0]! + seg.anterior[1] * c[1]! + seg.outward[1] * c[2]!,
    seg.along[2] * c[0]! + seg.anterior[2] * c[1]! + seg.outward[2] * c[2]!,
  ];
}

function vector(a: AutoMovieVector3Tuple): IAutoMovieVector3 {
  return { x: a[0], y: a[1], z: a[2] };
}

function add(a: AutoMovieVector3Tuple, b: AutoMovieVector3Tuple): AutoMovieVector3Tuple {
  return [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
}

function sub(a: AutoMovieVector3Tuple, b: AutoMovieVector3Tuple): AutoMovieVector3Tuple {
  return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
}

function scale(a: AutoMovieVector3Tuple, s: number): AutoMovieVector3Tuple {
  return [a[0] * s, a[1] * s, a[2] * s];
}

function dot(a: AutoMovieVector3Tuple, b: AutoMovieVector3Tuple): number {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

function cross(a: AutoMovieVector3Tuple, b: AutoMovieVector3Tuple): AutoMovieVector3Tuple {
  return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
}

function unit(a: AutoMovieVector3Tuple): AutoMovieVector3Tuple {
  const n: number = Math.hypot(a[0], a[1], a[2]);
  return [a[0] / n, a[1] / n, a[2] / n];
}

function fail(message: string): never {
  throw new Error(message);
}
