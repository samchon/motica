import assert from "node:assert/strict";
import { test } from "vitest";
import {
  AutoMovieEngineMotionAudit,
  AutoMovieEngineDefaultHumanoidRom,
  AutoMovieEngineDefaultJointAxes,
  AutoMovieEngineHumanoidJointAxes,
  AutoMovieEngineHumanoidRestFrame,
  AutoMovieEngineKinematics,
  AutoMovieEnginePhysics,
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieClinicalAxis,
  AutoMovieHumanoidBone,
  IAutoMovieHumanCanonicalBody,
  IAutoMovieHumanCanonicalSolids,
  IAutoMovieJointConstraint,
  IAutoMovieJointPose,
  IAutoMovieMeasurePhysicalJointLimits,
  IAutoMovieMotionAudit,
  IAutoMoviePhysicalFrame,
  IAutoMoviePhysicalJoint,
  IAutoMoviePhysicalJointAxis,
  IAutoMoviePhysicalProfile,
  IAutoMoviePhysicalSegment,
  IAutoMoviePhysicalSegmentState,
  IAutoMovieQuaternion,
  IAutoMovieVector3,
} from "@automovie/interface";

import { M_AVERAGE } from "../../test/people/M_AVERAGE";

import { humanCanonicalBodyPrepare } from "../canonical-body/humanCanonicalBodyPrepare";
import { humanCanonicalSolidsBuild } from "../canonical-solids/humanCanonicalSolidsBuild";

const body: IAutoMovieHumanCanonicalBody.IBody = humanCanonicalBodyPrepare(
  M_AVERAGE.params,
  { id: "m-average", mass: M_AVERAGE.mass },
);
const profile: IAutoMoviePhysicalProfile = body.profile;

/** The published joints in the solids builder's own input shape. */
const joints: Map<string, IAutoMovieHumanCanonicalSolids.IJoint> = new Map(
  body.joints.map(
    (
      joint: IAutoMovieHumanCanonicalBody.IJoint,
    ): [string, IAutoMovieHumanCanonicalSolids.IJoint] => [
      joint.bone,
      {
        parent: joint.parent,
        carrier: joint.carrier,
        position: vector(joint.position),
        tip: joint.tip === null ? null : vector(joint.tip),
        radius: joint.radius,
        ...(joint.heel === undefined ? {} : { heel: vector(joint.heel) }),
      },
    ],
  ),
);

/** Dempster shares of Winter Table 4.1, with de Leva's (1996) head share. */
const GROUPS: readonly IGroup[] = [
  { share: 0.142, bones: ["hips"] },
  { share: 0.139, bones: ["spine"] },
  { share: 0.216, bones: ["chest"] },
  { share: 0.081 - 0.0694, bones: ["neck"] },
  { share: 0.0694, bones: ["head"] },
  ...(["left", "right"] as const).flatMap((side: string): IGroup[] => [
    { share: 0.028, bones: [`${side}UpperArm`] },
    { share: 0.016, bones: [`${side}LowerArm`] },
    {
      share: 0.006,
      bones: [
        `${side}Hand`,
        ...digits().flat().map((name: string): string => `${side}${name}`),
      ],
    },
    { share: 0.1, bones: [`${side}UpperLeg`] },
    { share: 0.0465, bones: [`${side}LowerLeg`] },
    { share: 0.0145, bones: [`${side}Foot`, `${side}Toes`] },
  ]),
];

test("spreads each Dempster group's share of the measured mass over its bones", () => {
  const defects: string[] = [];
  const grouped: Set<string> = new Set(
    GROUPS.flatMap((group: IGroup): string[] => group.bones),
  );
  for (const group of GROUPS) {
    const total: number = group.bones.reduce(
      (sum: number, bone: string): number => sum + segment(bone).mass,
      0,
    );
    if (!close(total, group.share * M_AVERAGE.mass))
      defects.push(`${group.bones[0]} group ${total} kg, share ${group.share}`);
  }
  for (const s of profile.segments)
    if (!grouped.has(s.bone)) defects.push(`${s.bone} belongs to no share`);
  assert.deepEqual(defects, []);
  assert(close(profile.mass, M_AVERAGE.mass));
});

test("puts the centre of mass on the share- and volume-weighted centroid of the drawn parts", () => {
  const parts: Map<string, IPart[]> = rebuild();
  let moment: IAutoMovieVector3 = AutoMovieEngineVector3.create();
  for (const group of GROUPS) {
    const members: IPart[] = group.bones.flatMap(
      (bone: string): IPart[] => parts.get(bone) ?? [],
    );
    const volume: number = members.reduce(
      (sum: number, part: IPart): number => sum + part.volume,
      0,
    );
    for (const part of members)
      moment = AutoMovieEngineVector3.addScaled(
        moment,
        part.centroid,
        (group.share * M_AVERAGE.mass * part.volume) / volume,
      );
  }
  const centre: IAutoMovieVector3 = AutoMovieEngineVector3.scale(
    moment,
    1 / M_AVERAGE.mass,
  );
  const error: number = AutoMovieEngineVector3.distance(
    centre,
    profile.centerOfMass,
  );
  assert(error <= 1e-9, `the centre is ${error} m off the rebuilt centroid`);
});

test("carries each drawn solid once as a hull and each phalanx as a capsule at its girth", () => {
  const parts: Map<string, IPart[]> = rebuild();
  const defects: string[] = [];
  const used: Set<string> = new Set();
  for (const s of profile.segments) {
    const expected: IPart[] = parts.get(s.bone) ?? [];
    if (expected.length !== s.shapes.length)
      defects.push(
        `${s.bone} has ${s.shapes.length} colliders, sources ${expected.length}`,
      );
    for (const shape of s.shapes) {
      const place: IPlace = placed(s, shape.transform);
      if (shape.kind === "hull") {
        const source: IAutoMovieHumanCanonicalSolids.ISolid | undefined =
          expected.find(
            (part: IPart): boolean => part.solid?.id === shape.id,
          )?.solid;
        if (source === undefined) {
          defects.push(`${s.bone}/${shape.id} has no drawn solid`);
          continue;
        }
        used.add(source.id);
        let gap: number =
          source.points.length === shape.points.length ? 0 : Infinity;
        shape.points.forEach((point: IAutoMovieVector3, i: number): void => {
          const drawn: IAutoMovieVector3 | undefined = source.points[i];
          gap = Math.max(
            gap,
            drawn === undefined
              ? Infinity
              : AutoMovieEngineVector3.distance(
                  world(place, point),
                  AutoMovieEngineVector3.add(source.centre, drawn),
                ),
          );
        });
        if (gap > 1e-9)
          defects.push(`${s.bone}/${shape.id} leaves its solid by ${gap} m`);
      } else if (shape.kind === "capsule") {
        const capsule: ICapsule | undefined = expected.find(
          (part: IPart): boolean => part.capsule !== undefined,
        )?.capsule;
        if (capsule === undefined) {
          defects.push(`${s.bone} capsule has no phalanx source`);
          continue;
        }
        const [proximal, distal] = capsuleEnds(place, shape.halfLength, capsule);
        const gap: number = Math.max(
          AutoMovieEngineVector3.distance(proximal, capsule.from),
          AutoMovieEngineVector3.distance(distal, capsule.to),
          Math.abs(shape.radius - capsule.radius),
        );
        if (gap > 1e-9)
          defects.push(`${s.bone} capsule leaves its phalanx by ${gap} m`);
        if (
          capsule.tip &&
          !close(
            AutoMovieEngineVector3.distance(proximal, distal) + shape.radius,
            AutoMovieEngineVector3.distance(capsule.from, capsule.reach),
          )
        )
          defects.push(`${s.bone} capsule cap misses its fingertip`);
      } else defects.push(`${s.bone}/${shape.id} is a ${shape.kind}`);
    }
  }
  for (const sources of parts.values())
    for (const part of sources)
      if (part.solid !== undefined && !used.has(part.solid.id))
        defects.push(`drawn solid ${part.solid.id} collides nowhere`);
  assert.deepEqual(defects, []);
});

test("holds each displayed clinical range end on its native joint limit", () => {
  const radian: number = Math.PI / 180;
  const beyond: number = 2;
  const defects: string[] = [];
  let posed: number = 0;
  for (const joint of profile.joints) {
    const bone: AutoMovieHumanoidBone = joint.child as AutoMovieHumanoidBone;
    const rom: IAutoMovieJointConstraint | undefined =
      AutoMovieEngineDefaultHumanoidRom[bone];
    if (rom === undefined) continue;
    const displayed = AutoMovieEngineKinematics.prepareJointRomOvershoot(
      bone,
      rom,
    );
    const measure = AutoMovieEnginePhysics.prepareMeasurePhysicalJointLimits(
      joint,
    );
    const rotate = AutoMovieEngineKinematics.prepareJointToQuaternion(
      AutoMovieEngineHumanoidJointAxes[bone] ?? AutoMovieEngineDefaultJointAxes,
      AutoMovieEngineHumanoidRestFrame[bone],
    );
    const pose = (
      clinical: AutoMovieClinicalAxis,
      degrees: number,
    ): IAutoMovieMeasurePhysicalJointLimits.IResult => {
      ++posed;
      return measure(REST, {
        position: REST.position,
        rotation: rotate(angles(bone, clinical, degrees)),
      });
    };
    const gate: IAutoMovieJointConstraint["swingTwist"] = rom.swingTwist;
    if (joint.range !== undefined && gate !== undefined && gate !== null) {
      // A swing-twist gate holds its twist ends with no swing; every clinical
      // end, at it and beyond it, reads natively what the displayed gate reads.
      for (const [end, outward] of [
        [gate.twist.min, -1],
        [gate.twist.max, 1],
      ] as const) {
        const at: IAutoMovieMeasurePhysicalJointLimits.IResult = pose(
          "twist",
          end,
        );
        const twist: number = on(at, "y").violation;
        const swing: number = on(at, "x").angle;
        if (twist > 1e-9)
          defects.push(`${bone} gate twist ${end} exceeds by ${twist / radian}`);
        if (Math.abs(swing) > 1e-9)
          defects.push(`${bone} gate twist ${end} leaks ${swing / radian}`);
        if (Math.abs(end) + beyond >= 180) continue;
        const past: number = on(
          pose("twist", end + outward * beyond),
          "y",
        ).violation;
        if (!close(past, beyond * radian))
          defects.push(`${bone} gate twist past ${end} reads ${past / radian}`);
      }
      for (const clinical of CLINICAL) {
        const range = rom[clinical];
        if (range === null || range === undefined) continue;
        for (const value of [
          range.min,
          range.max,
          range.min - beyond,
          range.max + beyond,
        ]) {
          if (Math.abs(value) >= 180) continue;
          const native: number = pose(clinical, value).reduce(
            (sum: number, c): number => sum + c.violation,
            0,
          );
          const gated: number =
            displayed(angles(bone, clinical, value)) * radian;
          if (!close(native, gated))
            defects.push(
              `${bone}.${clinical} ${value} reads ${native / radian} natively, ${gated / radian} displayed`,
            );
        }
      }
      continue;
    }
    for (const clinical of CLINICAL) {
      const range = rom[clinical];
      if (range === null || range === undefined) continue;
      const axis: IAutoMoviePhysicalJointAxis | undefined = joint.axes.find(
        (candidate: IAutoMoviePhysicalJointAxis): boolean =>
          candidate.channel === `${bone}.${clinical}`,
      );
      if (axis === undefined) {
        defects.push(`${bone}.${clinical} has no physical axis`);
        continue;
      }
      for (const [end, outward] of [
        [range.min, -1],
        [range.max, 1],
      ] as const) {
        const at: IAutoMovieMeasurePhysicalJointLimits.IResult = pose(
          clinical,
          end,
        );
        const own: number = on(at, axis.axis).violation;
        if (own > 1e-9)
          defects.push(`${bone}.${clinical} ${end} exceeds by ${own / radian}`);
        for (const other of at)
          if (other.axis !== axis.axis && Math.abs(other.angle) > 1e-9)
            defects.push(
              `${bone}.${clinical} ${end} leaks ${other.angle / radian} onto ${other.axis}`,
            );
        if (Math.abs(end) + beyond >= 180) continue;
        const excess: number = on(
          pose(clinical, end + outward * beyond),
          axis.axis,
        ).violation;
        if (!close(excess, beyond * radian))
          defects.push(
            `${bone}.${clinical} past ${end} reads ${excess / radian}`,
          );
      }
    }
  }
  assert(posed > 0, "the range table reaches the native joints");
  assert.deepEqual(defects, []);
});

test("lets the motion audit find a floor above the lowest collider, not the bone origins", async () => {
  const lowest: number = lowestCollider();
  const millimetre: number = 0.001;
  const origins: number = Math.min(
    ...profile.segments.map(
      (s: IAutoMoviePhysicalSegment): number => s.neutral.position.y,
    ),
  );
  assert(origins > lowest + millimetre, "bone origins stand above both floors");
  const raised: IAutoMovieMotionAudit.IFinding[] = await audit(
    lowest + millimetre,
  );
  const deepest: number = Math.max(
    0,
    ...raised.map((f: IAutoMovieMotionAudit.IFinding): number => f.actual),
  );
  assert(
    Math.abs(deepest - millimetre) <= 1e-6,
    `the raised floor reads ${deepest} m`,
  );
  assert.deepEqual(await audit(lowest - millimetre), []);
});

test("drives each hip with its measured abduction and rotation strength per kilogram", () => {
  // McNabb et al. 2024, PLoS ONE 19(8):e0308956, Table 5: toward the range
  // maximum, then toward its minimum.
  const measured: Record<string, readonly [number, number]> = {
    abduction: [1.29, 1.08],
    twist: [0.66, 0.72],
  };
  for (const side of ["left", "right"] as const) {
    const joint: IAutoMoviePhysicalJoint | undefined = profile.joints.find(
      (candidate: IAutoMoviePhysicalJoint): boolean =>
        candidate.child === `${side}UpperLeg`,
    );
    assert(joint !== undefined, `no ${side} hip`);
    for (const [channel, [toMaximum, toMinimum]] of Object.entries(measured)) {
      const axis: IAutoMoviePhysicalJointAxis | undefined = joint.axes.find(
        (candidate: IAutoMoviePhysicalJointAxis): boolean =>
          candidate.channel === `${side}UpperLeg.${channel}`,
      );
      assert(axis !== undefined, `${side} hip has no ${channel} axis`);
      const up: number = axis.maximumTorque;
      const down: number = axis.reverseTorque ?? axis.maximumTorque;
      const [toward, away] =
        (axis.coordinateSign ?? 1) > 0 ? [up, down] : [down, up];
      assert(Math.abs(toward - toMaximum * profile.mass) < 1e-6);
      assert(Math.abs(away - toMinimum * profile.mass) < 1e-6);
    }
    // No axis keeps the placeholder of 50 N m per kilogram of leg it carries.
    const carried: Set<string> = new Set([joint.child]);
    for (const next of profile.joints)
      if (carried.has(next.parent)) carried.add(next.child);
    const leg: number = profile.segments
      .filter((s: IAutoMoviePhysicalSegment): boolean => carried.has(s.bone))
      .reduce((sum: number, s: IAutoMoviePhysicalSegment): number => sum + s.mass, 0);
    for (const axis of joint.axes) {
      assert(Math.abs(axis.maximumTorque - 50 * leg) >= 1, axis.channel);
      assert(Math.abs((axis.reverseTorque ?? 0) - 50 * leg) >= 1, axis.channel);
    }
  }
});

/** One provider mass share and the rig bones it spreads over. */
interface IGroup {
  share: number;
  bones: string[];
}

/** One phalanx capsule rebuilt from its joint and its child or fingertip. */
interface ICapsule {
  from: IAutoMovieVector3;
  to: IAutoMovieVector3;
  radius: number;
  reach: IAutoMovieVector3;
  tip: boolean;
}

/** One rebuilt collider source with its uniform-solid volume and centroid. */
interface IPart {
  volume: number;
  centroid: IAutoMovieVector3;
  solid?: IAutoMovieHumanCanonicalSolids.ISolid;
  capsule?: ICapsule;
}

/** A collider's world placement. */
interface IPlace {
  origin: IAutoMovieVector3;
  rotation: IAutoMovieQuaternion;
}

/** The clinical axes the range table may bound. */
const CLINICAL = ["flexion", "abduction", "twist"] as const;

/** A parent frame at the origin with identity rotation. */
const REST: { position: IAutoMovieVector3; rotation: IAutoMovieQuaternion } = {
  position: { x: 0, y: 0, z: 0 },
  rotation: { x: 0, y: 0, z: 0, w: 1 },
};

/** The thumb and finger phalanx chains of one hand, by rig name. */
function digits(): readonly (readonly string[])[] {
  return [
    ["ThumbMetacarpal", "ThumbProximal", "ThumbDistal"],
    ...["Index", "Middle", "Ring", "Little"].map((d: string): string[] => [
      `${d}Proximal`,
      `${d}Intermediate`,
      `${d}Distal`,
    ]),
  ];
}

/**
 * Rebuild every collider source from the drawn solids and the published
 * joints, with closed-form capsule volume and centroid.
 */
function rebuild(): Map<string, IPart[]> {
  const parts: Map<string, IPart[]> = new Map();
  const put = (bone: string, part: IPart): void => {
    parts.set(bone, [...(parts.get(bone) ?? []), part]);
  };
  for (const solid of humanCanonicalSolidsBuild(joints))
    put(solid.carrier, { volume: solid.volume, centroid: solid.centre, solid });
  for (const side of ["left", "right"] as const)
    for (const chain of digits())
      chain.forEach((name: string, index: number): void => {
        const bone: string = `${side}${name}`;
        const joint: IAutoMovieHumanCanonicalSolids.IJoint = joints.get(bone)!;
        const next: string | undefined = chain[index + 1];
        const tip: boolean = next === undefined && joint.tip !== null;
        const end: IAutoMovieVector3 =
          next === undefined
            ? (joint.tip ?? joint.position)
            : joints.get(`${side}${next}`)!.position;
        const span: number = AutoMovieEngineVector3.distance(joint.position, end);
        const to: IAutoMovieVector3 = tip
          ? AutoMovieEngineVector3.prepareLerp(joint.position, end)(
              (span - Math.min(joint.radius, span)) / span,
            )
          : end;
        const length: number = AutoMovieEngineVector3.distance(joint.position, to);
        put(bone, {
          volume:
            Math.PI * joint.radius ** 2 * length +
            (4 / 3) * Math.PI * joint.radius ** 3,
          centroid: AutoMovieEngineVector3.prepareLerp(joint.position, to)(0.5),
          capsule: { from: joint.position, to, radius: joint.radius, reach: end, tip },
        });
      });
  return parts;
}

/** The lowest world point of every hull and capsule collider. */
function lowestCollider(): number {
  let lowest: number = Infinity;
  for (const s of profile.segments)
    for (const shape of s.shapes) {
      const place: IPlace = placed(s, shape.transform);
      if (shape.kind === "hull")
        for (const point of shape.points)
          lowest = Math.min(lowest, world(place, point).y);
      else if (shape.kind === "capsule") {
        const axis: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
          place.rotation,
          { x: 0, y: shape.halfLength, z: 0 },
        );
        lowest = Math.min(
          lowest,
          place.origin.y - Math.abs(axis.y) - shape.radius,
        );
      }
    }
  return lowest;
}

/** Floor findings of the motion audit on the resting profile. */
async function audit(floor: number): Promise<IAutoMovieMotionAudit.IFinding[]> {
  const frame: IAutoMoviePhysicalFrame = {
    time: 0,
    bodies: {
      [profile.id]: Object.fromEntries(
        profile.segments.map(
          (s: IAutoMoviePhysicalSegment): [string, IAutoMoviePhysicalSegmentState] => [
            s.bone,
            {
              position: s.neutral.position,
              rotation: s.neutral.rotation,
              velocity: { x: 0, y: 0, z: 0 },
              angularVelocity: { x: 0, y: 0, z: 0 },
            },
          ],
        ),
      ),
    },
  };
  const result: Awaited<ReturnType<typeof AutoMovieEngineMotionAudit.run>> = await AutoMovieEngineMotionAudit.run({
    bodies: [
      {
        id: profile.id,
        profile,
        speeds: {},
        supports: [],
        floorTolerance: 0,
        overlapTolerance: 0,
        jointTolerance: Math.PI,
      },
    ],
    start: 0,
    end: 0,
    rate: 1,
    floor,
    sample: (): IAutoMoviePhysicalFrame => frame,
    allowed: (): boolean => false,
  });
  assert.ok(result.success);
  return result.value.findings.filter(
    (finding: IAutoMovieMotionAudit.IFinding): boolean => finding.kind === "floor",
  );
}

/** The world placement of a collider carried by its resting segment. */
function placed(
  s: IAutoMoviePhysicalSegment,
  transform: { position: IAutoMovieVector3; rotation: IAutoMovieQuaternion },
): IPlace {
  return {
    origin: AutoMovieEngineVector3.add(
      s.neutral.position,
      AutoMovieEngineQuaternion.rotateVector(
        s.neutral.rotation,
        transform.position,
      ),
    ),
    rotation: AutoMovieEngineQuaternion.multiply(
      s.neutral.rotation,
      transform.rotation,
    ),
  };
}

/** A collider-local point in the world. */
function world(place: IPlace, point: IAutoMovieVector3): IAutoMovieVector3 {
  return AutoMovieEngineVector3.add(
    place.origin,
    AutoMovieEngineQuaternion.rotateVector(place.rotation, point),
  );
}

/** A capsule's segment ends, the one nearer its phalanx joint first. */
function capsuleEnds(
  place: IPlace,
  halfLength: number,
  capsule: ICapsule,
): [IAutoMovieVector3, IAutoMovieVector3] {
  const axis: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
    place.rotation,
    { x: 0, y: halfLength, z: 0 },
  );
  const a: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(place.origin, axis);
  const b: IAutoMovieVector3 = AutoMovieEngineVector3.add(place.origin, axis);
  return AutoMovieEngineVector3.distance(a, capsule.from) <=
    AutoMovieEngineVector3.distance(b, capsule.from)
    ? [a, b]
    : [b, a];
}

/** The profile segment of one bone. */
function segment(bone: string): IAutoMoviePhysicalSegment {
  const found: IAutoMoviePhysicalSegment | undefined = profile.segments.find(
    (candidate: IAutoMoviePhysicalSegment): boolean => candidate.bone === bone,
  );
  if (found === undefined) throw new Error(`No profile segment ${bone}`);
  return found;
}

/** One native axis reading of a limit measurement. */
function on(
  result: IAutoMovieMeasurePhysicalJointLimits.IResult,
  axis: string,
): IAutoMovieMeasurePhysicalJointLimits.IResult[number] {
  return result.find(
    (c: IAutoMovieMeasurePhysicalJointLimits.IResult[number]): boolean =>
      c.axis === axis,
  )!;
}

/** A joint's clinical angles with one axis set and the others at rest. */
function angles(
  bone: AutoMovieHumanoidBone,
  clinical: AutoMovieClinicalAxis,
  degrees: number,
): IAutoMovieJointPose {
  return { bone, flexion: null, abduction: null, twist: null, [clinical]: degrees };
}

function vector(tuple: readonly [number, number, number]): IAutoMovieVector3 {
  return AutoMovieEngineVector3.create(tuple[0], tuple[1], tuple[2]);
}

/** Relative closeness at the source's 1e-9 scale. */
function close(a: number, b: number): boolean {
  return Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(a), Math.abs(b));
}
