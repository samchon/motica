import { qclose, vclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  AutoMovieHumanoidBone,
  IAutoMovieBone,
  IAutoMoviePose,
  IAutoMovieResolvedBones,
  IAutoMovieSkeleton,
  IAutoMovieSkeletonPoseResolution,
  IAutoMovieTransform,
} from "@automovie/interface";

import { BONE_INDEX } from "../../skeleton-bones/BONE_INDEX";
import type { IPreparedSkeletonRig } from "./IPreparedSkeletonRig";
import { indexSkeletonTopology } from "./indexSkeletonTopology";
import { preparePoseTuples } from "./preparePoseTuples";
import { prepareSkeletonRig } from "./prepareSkeletonRig";

const IDENTITY = { x: 0, y: 0, z: 0, w: 1 };
const { hips, spine, head, leftHand, jaw } = BONE_INDEX;

function transform(x = 0, y = 0, z = 0): IAutoMovieTransform {
  return {
    translation: { x, y, z },
    rotation: { ...IDENTITY },
    scale: { x: 1, y: 1, z: 1 },
  };
}

function link(
  bone: AutoMovieHumanoidBone,
  parent: AutoMovieHumanoidBone | null,
  rest: IAutoMovieTransform,
): IAutoMovieBone {
  return { bone, parent, rest, constraint: null };
}

// hips(0,1,0) → spine(+0,1,0) → head(+2,0,0); hips → leftHand(-3,0,0); a
// self-parented jaw no root reaches.
function skeleton(): IAutoMovieSkeleton {
  return {
    id: "tuple-reader",
    bones: [
      link("head", "spine", transform(2)),
      link("hips", null, transform(0, 1)),
      link("leftHand", "hips", transform(-3)),
      link("spine", "hips", transform(0, 1)),
      link("jaw", "jaw", transform(0, 0, 1)),
    ],
  };
}

function rigOf(
  body: IAutoMovieSkeleton,
  restFrames?: Parameters<typeof prepareSkeletonRig>[2],
): IPreparedSkeletonRig {
  return prepareSkeletonRig(
    body,
    undefined,
    restFrames,
    indexSkeletonTopology(body),
  );
}

// Count every field read of the prepared rig, its joints and its tables.
function counted(rig: IPreparedSkeletonRig): {
  rig: IPreparedSkeletonRig;
  reads: () => number;
} {
  let reads: number = 0;
  function watch<T extends object>(target: T): T {
    return new Proxy(target, {
      get(object: T, key: string | symbol): unknown {
        ++reads;
        const value: unknown = Reflect.get(object, key);
        return typeof value === "object" &&
          value !== null &&
          !ArrayBuffer.isView(value)
          ? watch(value as object)
          : value;
      },
    });
  }
  return { rig: watch(rig), reads: () => reads };
}

// Exercise malformed external coordinates at the arithmetic boundary.
function refusedCoordinate(refusal: Error): number {
  return {
    [Symbol.toPrimitive](): never {
      throw refusal;
    },
  } as unknown as number;
}

describe("preparePoseTuples", () => {
  test("projects deduplicated endpoints by bone index under the supplied root", () => {
    const body: IAutoMovieSkeleton = skeleton();
    const prepare = preparePoseTuples(rigOf(body), [
      "head",
      "leftHand",
      "head",
      "jaw",
    ]);
    const bones = prepare({ spine: [null, null, 90] })({
      skeleton: body.id,
      root: transform(7, -2, 4),
    });

    assert.deepEqual(Object.keys(bones), [String(head), String(leftHand)]);
    assert.equal(bones.length, leftHand + 1);
    assert.equal(bones[hips], undefined);
    assert.equal(bones[spine], undefined);
    assert.equal(bones[jaw], undefined);
    // Twist 90° about +Y turns the head offset (2,0,0) to (0,0,-2).
    assert.ok(vclose(bones[head]!.worldPosition, { x: 7, y: 0, z: 2 }, 1e-12));
    assert.ok(
      vclose(bones[leftHand]!.worldPosition, { x: 4, y: -1, z: 4 }, 1e-12),
    );
  });

  test("reads clinical flexion, abduction and twist in tuple order", () => {
    const body: IAutoMovieSkeleton = skeleton();
    const prepare = preparePoseTuples(rigOf(body), ["spine"]);
    const quarter = Math.SQRT1_2;
    const examples = [
      { tuple: [90, null, null], rotation: { x: quarter, y: 0, z: 0, w: quarter } },
      { tuple: [null, 90, null], rotation: { x: 0, y: 0, z: quarter, w: quarter } },
      { tuple: [null, null, 90], rotation: { x: 0, y: quarter, z: 0, w: quarter } },
    ] as const;

    for (const { tuple, rotation } of examples) {
      const bones = prepare({ spine: tuple })({ skeleton: body.id, root: null });
      assert.ok(qclose(bones[spine]!.localRotation, rotation, 1e-12));
    }
  });

  test("reads no rig field after preparation, in any order of tuples and roots", () => {
    const body: IAutoMovieSkeleton = skeleton();
    const { rig, reads } = counted(rigOf(body));
    const prepare = preparePoseTuples(rig, ["head", "leftHand"]);
    const prepared: number = reads();
    const tuples: IAutoMovieSkeletonPoseResolution.IJoints[] = [
      { spine: [null, null, 90] },
      { leftHand: [10, 20, 30], spine: [5, null, null], head: [1, 2, 3] },
      {},
      { jaw: [45, 0, 0], hips: [0, 0, 180] },
    ];
    const roots = [transform(1), transform(0, 2), null, transform(-3, 0, 1)];
    const forward: IAutoMovieResolvedBones[] = tuples.map((tuple, index) =>
      prepare(tuple)({ skeleton: body.id, root: roots[index]! }),
    );
    const reversed: IAutoMovieResolvedBones[] = tuples
      .map((tuple, index) => ({ tuple, index }))
      .reverse()
      .map(({ tuple, index }) =>
        prepare(tuple)({ skeleton: body.id, root: roots[index]! }),
      )
      .reverse();

    assert.equal(reads() - prepared, 0);
    assert.deepEqual(reversed, forward);
  });

  test("delivers a demanded joint's refusal at root read time and never converts a pruned joint", () => {
    const body: IAutoMovieSkeleton = skeleton();
    const prepare = preparePoseTuples(
      rigOf(body, {
        leftHand: { flexion: { sign: 1, neutral: 8 } },
        spine: { flexion: { sign: 1, neutral: 12 } },
      }),
      ["head"],
    );
    const prunedRefusal = new TypeError("Malformed hand coordinate");
    const neededRefusal = new TypeError("Malformed spine coordinate");
    const hand = [refusedCoordinate(prunedRefusal), null, null] as const;
    const trunk = [refusedCoordinate(neededRefusal), null, null] as const;
    let rootReads = 0;
    const at: Omit<IAutoMoviePose, "joints"> = {
      skeleton: body.id,
      get root(): IAutoMovieTransform {
        ++rootReads;
        return transform(3);
      },
    };

    const prunedFirst = prepare({ leftHand: hand, spine: trunk });
    const neededFirst = prepare({ spine: trunk, leftHand: hand });
    assert.throws(() => prunedFirst(at), (error) => error === neededRefusal);
    assert.throws(() => neededFirst(at), (error) => error === neededRefusal);
    assert.equal(rootReads, 0);

    const good = prepare({ spine: [null, null, 90] })(at);
    assert.ok(vclose(good[head]!.worldPosition, { x: 3, y: 2, z: -2 }, 1e-12));
    assert.equal(rootReads, 1);
  });

  test("captures tuple values and gives each root query independent records", () => {
    const body: IAutoMovieSkeleton = skeleton();
    const angles: [null, null, number] = [null, null, 90];
    const prepared: ReturnType<typeof preparePoseTuples> = preparePoseTuples(
      rigOf(body),
      ["head"],
    );
    const read: ReturnType<typeof prepared> = prepared({ spine: angles });
    angles[2] = -90;

    const first = read({ skeleton: body.id, root: transform(3) });
    const firstHead = first[head]!;
    assert.ok(vclose(firstHead.worldPosition, { x: 3, y: 2, z: -2 }, 1e-12));
    firstHead.worldPosition.x = 99;
    firstHead.worldRotation.w = 99;
    firstHead.localRotation.w = 99;

    const second = read({ skeleton: body.id, root: transform(-4) });
    const secondHead = second[head]!;
    assert.notEqual(secondHead, firstHead);
    assert.notEqual(secondHead.worldPosition, firstHead.worldPosition);
    assert.ok(vclose(secondHead.worldPosition, { x: -4, y: 2, z: -2 }, 1e-12));
    assert.ok(qclose(secondHead.localRotation, IDENTITY, 1e-12));
    assert.ok(
      qclose(
        secondHead.worldRotation,
        { x: 0, y: Math.SQRT1_2, z: 0, w: Math.SQRT1_2 },
        1e-12,
      ),
    );
  });
});
