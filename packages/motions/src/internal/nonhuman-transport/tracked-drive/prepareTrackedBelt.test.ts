import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineMotionConveyor } from "@automovie/engine";
import type {
  IAutoMovieArticulatedRig,
  IAutoMovieJoint,
  IAutoMovieMotionConveyor,
  IAutoMovieTransform,
  IAutoMovieVector3,
  IAutoMovieVehicleTracked,
} from "@automovie/interface";

import type { ITrackedBelt } from "./ITrackedBelt";
import type { ITrackedLink } from "./ITrackedLink";
import { prepareTrackedBelt } from "./prepareTrackedBelt";
import { prepareTrackedShoe } from "./prepareTrackedShoe";

const IDENTITY = { x: 0, y: 0, z: 0, w: 1 };
const UNIT = { x: 1, y: 1, z: 1 };

function at(x: number, y: number, z: number): IAutoMovieTransform {
  return { translation: { x, y, z }, rotation: IDENTITY, scale: UNIT };
}

function slide(axis: IAutoMovieVector3): IAutoMovieJoint {
  return { type: "prismatic", axis, limit: { type: "range", min: -4, max: 4 } };
}

/**
 * A belt in the plane x = 1 around a 2 m by 1 m rectangle, 6 m long, running
 * forward on top, with `count` shoes. Each shoe hinges about X on a forward
 * slide over an upward slide, both at the chassis origin, so a shoe's chassis
 * rest frame is its own.
 */
function belt(count: number): {
  belt: IAutoMovieVehicleTracked.IBelt;
  links: Map<string, ITrackedLink<string>>;
  conveyor: IAutoMovieMotionConveyor.IPrepared;
} {
  const path: IAutoMovieVector3[] = [
    { x: 1, y: 1, z: -1 },
    { x: 1, y: 1, z: 1 },
    { x: 1, y: 0, z: 1 },
    { x: 1, y: 0, z: -1 },
  ];
  const prepared = AutoMovieEngineMotionConveyor.prepare({
    path,
    orientation: { type: "tangent", axis: { x: 1, y: 0, z: 0 } },
    travel: (displacement: number): number => displacement,
  });
  assert.ok(prepared.success);
  const conveyor: IAutoMovieMotionConveyor.IPrepared = prepared.value;
  const rests: readonly IAutoMovieTransform[] = conveyor.prepareStations(
    Array.from({ length: count }, (_, i: number): number => (6 * i) / count),
  )(0);
  const bones: IAutoMovieArticulatedRig.IBone[] = [
    { bone: "body", parent: null, rest: at(0, 0, 0), joint: { type: "fixed" } },
  ];
  const shoes: string[] = rests.map((rest: IAutoMovieTransform, i: number): string => {
    bones.push(
      { bone: `y${i}`, parent: "body", rest: at(0, 0, 0), joint: slide({ x: 0, y: 1, z: 0 }) },
      { bone: `z${i}`, parent: `y${i}`, rest: at(0, 0, 0), joint: slide({ x: 0, y: 0, z: 1 }) },
      { bone: `s${i}`, parent: `z${i}`, rest, joint: { type: "continuous", axis: { x: 1, y: 0, z: 0 } } },
    );
    return `s${i}`;
  });
  return {
    belt: { shoes, path },
    links: new Map(bones.map((bone) => [bone.bone, { bone, rest: bone.rest }])),
    conveyor,
  };
}

/** A conveyor that counts its per-station preparations and its station reads. */
function counting(conveyor: IAutoMovieMotionConveyor.IPrepared): {
  conveyor: IAutoMovieMotionConveyor.IPrepared;
  counts: { frames: number; batches: number; reads: number };
} {
  const counts = { frames: 0, batches: 0, reads: 0 };
  return {
    counts,
    conveyor: {
      length: conveyor.length,
      frame: (station: number) => {
        ++counts.frames;
        return conveyor.frame(station);
      },
      prepareStations: (stations: readonly number[]) => {
        ++counts.batches;
        const read = conveyor.prepareStations(stations);
        return (t: number): readonly IAutoMovieTransform[] => {
          ++counts.reads;
          return read(t);
        };
      },
    },
  };
}

function prepared(
  input: ReturnType<typeof belt>,
  conveyor: IAutoMovieMotionConveyor.IPrepared = input.conveyor,
): ITrackedBelt<string> {
  const result = prepareTrackedBelt({
    belt: input.belt,
    field: "vehicle.belts[0]",
    conveyor,
    links: input.links,
    driven: new Set<string>(),
  });
  assert.ok(!("success" in result), "success" in result ? result.errors.map(({ reason }) => reason).join("\n") : "");
  return result;
}

function written(band: ITrackedBelt<string>, displacement: number): Partial<Record<string, number>> {
  const travels: Partial<Record<string, number>> = {};
  band.write(displacement, travels);
  return travels;
}

function near(actual: number | undefined, expected: number): void {
  assert.ok(actual !== undefined && Math.abs(actual - expected) <= 1e-9, `${actual} vs ${expected}`);
}

describe("prepareTrackedBelt", () => {
  test("slides each shoe along the path and turns its hinge with the path's tangent", () => {
    const band = prepared(belt(2));
    // Shoe 0 rests at (1, 1, -1) heading +Z, shoe 1 at (1, 0, 1) heading -Z.
    for (const [displacement, z0, y0, h0, z1, y1, h1] of [
      [0.5, 0.5, 0, 0, -0.5, 0, 0],
      // 2.5 m on: shoe 0 halfway down the front (1, 0.5, 1) heading -Y; shoe 1
      // halfway up the rear (1, 0.5, -1) heading +Y.
      [2.5, 2, -0.5, 90, -2, 0.5, 90],
      // 0.5 m back: shoe 0 halfway up the rear, shoe 1 halfway down the front.
      [-0.5, 0, -0.5, -90, 0, 0.5, -90],
    ] as const) {
      const travels = written(band, displacement);
      near(travels.z0, z0);
      near(travels.y0, y0);
      near(travels.s0, h0);
      near(travels.z1, z1);
      near(travels.y1, y1);
      near(travels.s1, h1);
    }
  });

  test("returns every shoe to its rest travels after a whole loop either way", () => {
    const band = prepared(belt(3));
    const rest = written(band, 0);
    for (const loop of [6, -6, 12]) {
      const travels = written(band, loop);
      for (const [link, value] of Object.entries(rest)) near(travels[link], value!);
    }
  });

  test("reads the stations once per write and never prepares a station alone", () => {
    const input = belt(8);
    const { conveyor, counts } = counting(input.conveyor);
    const band = prepared(input, conveyor);
    // Preparation: one station reader, read once for the rest frames.
    assert.deepEqual(counts, { frames: 0, batches: 1, reads: 1 });
    const displacements: number[] = [0.25, 0.25, 5.9, -1.5, 3, 0.25, 12.5, -7];
    // Repeated, reversed and shuffled writes, interleaved with a second belt
    // whose reader stays separate.
    const other = counting(belt(5).conveyor);
    const second = prepared(belt(5), other.conveyor);
    for (const d of [...displacements, ...[...displacements].reverse()]) {
      band.write(d, {});
      second.write(-d, {});
    }
    assert.deepEqual(counts, {
      frames: 0,
      batches: 1,
      reads: 1 + 2 * displacements.length,
    });
    assert.deepEqual(other.counts, {
      frames: 0,
      batches: 1,
      reads: 1 + 2 * displacements.length,
    });
  });

  test("writes every shoe from its own station's frame bit for bit, at corners and the seam", () => {
    const input = belt(4);
    const band = prepared(input);
    // The old path: each shoe read its own station's frame.
    const driven: Set<string> = new Set();
    const shoes = input.belt.shoes.map((shoe: string, i: number) => {
      const station: number = (input.conveyor.length * i) / input.belt.shoes.length;
      const frame = input.conveyor.frame(station);
      const prepared = prepareTrackedShoe({
        shoe,
        field: "shoe",
        path: input.belt.path,
        origin: frame(0),
        links: input.links,
        driven,
      });
      assert.ok(!("success" in prepared));
      return { frame, prepared };
    });
    const corners: number[] = [0, 2, 3, 5, 6, -1, -3];
    const displacements: number[] = corners.flatMap((c: number): number[] => [
      c,
      nextDown(c),
      nextUp(c),
    ]);
    for (const d of [...displacements, 1 / 3, -0, 1e-300, 7.123456789]) {
      const expected: Partial<Record<string, number>> = {};
      for (const shoe of shoes) shoe.prepared.write(shoe.frame(d), expected);
      const actual = written(band, d);
      assert.deepEqual(Object.keys(actual), Object.keys(expected));
      for (const key of Object.keys(expected))
        assert.ok(Object.is(actual[key], expected[key]), `${key} at ${d}`);
    }
  });

  test("refuses at the first shoe that is not a hinge on two slides", () => {
    const input = belt(2);
    const result = prepareTrackedBelt({
      belt: { ...input.belt, shoes: [input.belt.shoes[0]!, "body"] },
      field: "vehicle.belts[1]",
      conveyor: input.conveyor,
      links: input.links,
      driven: new Set<string>(),
    });
    assert.ok("success" in result && !result.success);
    assert.equal(result.errors[0]?.path, "$input.vehicle.belts[1].shoes[1]");
  });
});

/** The adjacent binary64 value below. */
function nextDown(x: number): number {
  return -nextUp(-x);
}

/** The adjacent binary64 value above. */
function nextUp(x: number): number {
  if (x === 0) return Number.MIN_VALUE;
  const view = new DataView(new ArrayBuffer(8));
  view.setFloat64(0, x);
  const bits: bigint = view.getBigUint64(0);
  view.setBigUint64(0, x > 0 ? bits + 1n : bits - 1n);
  return view.getFloat64(0);
}
