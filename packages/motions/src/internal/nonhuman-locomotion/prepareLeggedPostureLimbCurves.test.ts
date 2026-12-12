import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineMotionKeyCurve } from "@automovie/engine";
import type {
  IAutoMovieQuaternion,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { ILimbKey } from "./ILimbKey";
import type { IPostureLimb } from "./IPostureLimb";
import { prepareLeggedPostureLimbCurves } from "./prepareLeggedPostureLimbCurves";
import { validateLeggedPreparation } from "./validateLeggedPreparation";

type Link = "pelvis" | "femur" | "tibia" | "cannon";

const LINKS: readonly Link[] = ["femur", "tibia", "cannon"];
const CARRIER: IAutoMovieRigidTransform = {
  position: { x: 0.1, y: 1.2, z: -0.3 },
  rotation: { x: 0, y: 0, z: 0, w: 1 },
};
const BENT: IAutoMovieVector3 = { x: 0, y: 0, z: 1 };
// Keys, the seconds between them, both clamped ends, repeats and a shuffled order.
const SAMPLES: readonly number[] = [0.25, 2, -1, 1.25, 0.9, 3, 0.5, 1.7, 0.25, 0, 1.9999];

interface IClosed {
  guides: readonly IAutoMovieQuaternion[];
  tip: IAutoMovieVector3;
  rotation: IAutoMovieQuaternion;
  bend: IAutoMovieVector3 | undefined;
  weight: number | undefined;
  distal: IAutoMovieQuaternion | undefined;
}

describe("prepareLeggedPostureLimbCurves", () => {
  test("closes each sample on the values of independent key curves", () => {
    for (const [bent, distal] of [
      [true, true],
      [true, false],
      [false, true],
      [false, false],
    ] as const) {
      const keys: ILimbKey[] = limbKeys(distal);
      const { limb, closed } = recordingLimb(keys, bent);
      const reader = prepareLeggedPostureLimbCurves(limb);
      assert.ok(!("success" in reader));
      const expected = referenceClosure(keys, bent);
      for (const t of SAMPLES) {
        const pose: Partial<Record<Link, IAutoMovieQuaternion>> = {};
        reader.place(t, CARRIER, pose);
        const got: IClosed = closed.at(-1)!;
        assert.deepEqual(got, expected(t), `bend ${bent}, distal ${distal}, ${t} s`);
        assert.deepEqual(
          LINKS.map((link: Link) => pose[link]),
          got.guides,
        );
      }
    }
  });

  test("reads each key's second and interpolation once for every channel", () => {
    const reads = { time: 0, type: 0 };
    const keys: ILimbKey[] = limbKeys(true).map(
      ({ time, type, ...rest }: ILimbKey): ILimbKey => ({
        ...rest,
        get time(): number {
          ++reads.time;
          return time;
        },
        get type(): ILimbKey["type"] {
          ++reads.type;
          return type;
        },
      }),
    );
    const reader = prepareLeggedPostureLimbCurves(recordingLimb(keys, true).limb);
    assert.ok(!("success" in reader));
    assert.deepEqual(reads, { time: keys.length, type: keys.length });
    for (const t of SAMPLES) reader.place(t, CARRIER, {});
    assert.deepEqual(reads, { time: keys.length, type: keys.length });
  });

  test("refuses keys with the fix of the first channel that fails", () => {
    const zero: IAutoMovieQuaternion = { x: 0, y: 0, z: 0, w: 0 };
    const refuse = (keys: ILimbKey[]): unknown => {
      const result = prepareLeggedPostureLimbCurves(recordingLimb(keys, true).limb);
      assert.ok("success" in result && result.success === false);
      assert.deepEqual([result.axis, result.value], ["keys", "hind"]);
      return result.fix;
    };
    const keys: ILimbKey[] = limbKeys(true);
    assert.equal(
      refuse(keys.map((key: ILimbKey, i: number) => (i === 2 ? { ...key, time: 0.5 } : key))),
      "Give finite leg goals over strictly increasing seconds.",
    );
    assert.equal(refuse([]), "Give finite leg goals over strictly increasing seconds.");
    assert.equal(
      refuse(keys.map((key: ILimbKey, i: number) => (i === 1 ? { ...key, tip: { ...key.tip, rotation: zero } } : key))),
      "Give finite leg goals over strictly increasing seconds.",
    );
    assert.equal(
      refuse(keys.map((key: ILimbKey, i: number) => (i === 1 ? { ...key, distal: zero } : key))),
      "Give the hock compatible world attitudes.",
    );
    assert.equal(
      refuse(
        keys.map((key: ILimbKey, i: number) =>
          i === 1 ? { ...key, rotations: [key.rotations[0]!, zero, key.rotations[2]!] } : key,
        ),
      ),
      "Give the limb compatible quaternion keys.",
    );
  });

  test("carries independent channel findings through the public posture result", () => {
    const zero: IAutoMovieQuaternion = { x: 0, y: 0, z: 0, w: 0 };
    const keys = limbKeys(true).map((key, i) => i === 1
      ? { ...key, tip: { ...key.tip, rotation: zero }, distal: zero }
      : key);
    const prepared = prepareLeggedPostureLimbCurves(recordingLimb(keys, true).limb);
    assert.ok("success" in prepared && !prepared.success);
    assert.deepEqual(prepared.findings?.map(({ axis }) => axis), [
      "channels[1].values[1]",
      "channels[2].values[1]",
    ]);
    const result = validateLeggedPreparation(prepared, () => assert.fail(), "pose", "animal");
    assert.equal(result.success, false);
    assert.equal(result.value, null);
    assert.deepEqual(result.errors.map(({ reason }) => reason), prepared.findings?.map(({ reason }) => reason));
  });
});

/** Four keys over two seconds that mix passes and stops, seated in the middle. */
function limbKeys(distal: boolean): ILimbKey[] {
  return [0, 0.5, 1.25, 2].map(
    (time: number, i: number): ILimbKey => ({
      time,
      type: i === 1 ? "pass" : "stop",
      tip: {
        position: { x: 0.05 * i, y: 0.4 - 0.1 * i * i, z: 0.3 * Math.sin(i) },
        rotation: turn({ x: 1, y: 0, z: 0 }, 0.2 * i),
      },
      rotations: [
        turn({ x: 1, y: 0, z: 0 }, 0.3 + 0.1 * i),
        turn({ x: 0, y: 0, z: 1 }, -0.2 * i),
        turn({ x: 0.6, y: 0.8, z: 0 }, 0.15 * (3 - i)),
      ],
      distal: distal ? turn({ x: 0, y: 1, z: 0 }, 0.4 - 0.25 * i) : undefined,
      seated: i === 1 || i === 2,
    }),
  );
}

/** A rotation by `angle` radians about a unit `axis`. */
function turn(axis: IAutoMovieVector3, angle: number): IAutoMovieQuaternion {
  const s: number = Math.sin(angle / 2);
  return { x: axis.x * s, y: axis.y * s, z: axis.z * s, w: Math.cos(angle / 2) };
}

/** A limb whose closure and bend record what each sample hands them. */
function recordingLimb(
  keys: readonly ILimbKey[],
  bent: boolean,
): { limb: IPostureLimb<Link>; closed: IClosed[] } {
  const closed: IClosed[] = [];
  let weight: number | undefined;
  const limb: IPostureLimb<Link> = {
    id: "hind",
    parent: "pelvis",
    links: LINKS,
    keys,
    close: (_parent, guides, tip, rotation, guide) => {
      closed.push({
        guides: [...guides],
        tip,
        rotation,
        bend: guide?.bend,
        weight,
        distal: guide?.distal,
      });
      weight = undefined;
      return [...guides];
    },
    bend: bent
      ? (_carrier, w: number): IAutoMovieVector3 => {
          weight = w;
          return BENT;
        }
      : null,
  };
  return { limb, closed };
}

/** What the closure receives when every channel keeps its own key curve. */
function referenceClosure(
  keys: readonly ILimbKey[],
  bent: boolean,
): (t: number) => IClosed {
  const vector = AutoMovieEngineMotionKeyCurve.prepareVector(
    keys.map(({ time, type, tip }: ILimbKey) => ({ time, type, value: tip.position })),
  );
  const rotation = (pick: (key: ILimbKey) => IAutoMovieQuaternion) => {
    const curve = AutoMovieEngineMotionKeyCurve.prepareRotation(
      keys.map((key: ILimbKey) => ({ time: key.time, type: key.type, value: pick(key) })),
    );
    assert.ok(curve.success);
    return curve.value.at;
  };
  const weight = AutoMovieEngineMotionKeyCurve.prepare(
    keys.map(({ time, type, seated }: ILimbKey) => ({ time, type, value: seated ? 1 : 0 })),
  );
  assert.ok(vector.success && weight.success);
  const tip = rotation((key: ILimbKey) => key.tip.rotation);
  const guides = LINKS.map((_: Link, slot: number) => rotation((key: ILimbKey) => key.rotations[slot]!));
  const distal = keys[0]!.distal === undefined ? undefined : rotation((key: ILimbKey) => key.distal!);
  return (t: number): IClosed => ({
    guides: guides.map((at) => at(t)),
    tip: vector.value.at(t),
    rotation: tip(t),
    bend: bent ? BENT : undefined,
    weight: bent ? weight.value.at(t) : undefined,
    distal: bent ? distal?.(t) : undefined,
  });
}
