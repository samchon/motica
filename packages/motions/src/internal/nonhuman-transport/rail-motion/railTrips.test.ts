import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineMotionPath } from "@automovie/engine";
import type { IAutoMovieEntity, IAutoMovieRigidTransform, IAutoMovieVector3 } from "@automovie/interface";


import type { AutoMovieMotionRail } from "../../../entity/AutoMovieMotionRail";
import { cableCar } from "./cableCar";
import { train } from "./train";
import { tram } from "./tram";

/** A rigid car body with no articulated links. */
function car(id: string): IAutoMovieEntity<"body"> {
  return {
    id,
    profile: null,
    rig: {
      id,
      bones: [
        {
          bone: "body",
          parent: null,
          rest: {
            translation: { x: 0, y: 0, z: 0 },
            rotation: { x: 0, y: 0, z: 0, w: 1 },
            scale: { x: 1, y: 1, z: 1 },
          },
          joint: { type: "fixed" },
        },
      ],
    },
    bodies: [],
    sites: [],
    slots: [],
    effectors: [],
  };
}

/** A track through the points, failing the test when the path refuses. */
function track(points: IAutoMovieVector3[], closed?: boolean): AutoMovieEngineMotionPath.IPrepared {
  const path = AutoMovieEngineMotionPath.prepare({ points, join: "straight", ...(closed ? { closed } : {}) });
  assert.ok(path.success);
  return path.value;
}

/** A model origin 1 m behind its track frame. */
const BEHIND: IAutoMovieRigidTransform = {
  position: { x: 0, y: 0, z: -1 },
  rotation: { x: 0, y: 0, z: 0, w: 1 },
};

/** A 12 m straight track along +z. */
const LINE = track([
  { x: 0, y: 0, z: 0 },
  { x: 0, y: 0, z: 12 },
]);

/** A run from 4 m to 10 m starting at 2 s. */
const RUN: AutoMovieMotionRail.ITrip["run"] = { start: 2, from: 4, to: 10, rate: 6, acceleration: 3, jerk: 6 };

/** A 2 m lead car 0.5 m ahead of a 1.5 m tail car. */
const CARS: AutoMovieMotionRail.ICar<"body">[] = [
  { entity: car("head"), length: 2, gap: 0.5, mount: BEHIND },
  { entity: car("tail"), length: 1.5 },
];

/** Whether two points agree within 1 nm. */
function near(actual: IAutoMovieVector3, expected: IAutoMovieVector3): boolean {
  return Math.hypot(actual.x - expected.x, actual.y - expected.y, actual.z - expected.z) <= 1e-9;
}

describe("train", () => {
  test("lays the cars in order behind the head and holds them at both stops", () => {
    const consist = train({ path: LINE, run: RUN, cars: CARS });
    assert.ok(consist.success);
    const { value } = consist;
    assert.deepEqual(value.entities.map(({ id }) => id), ["head", "tail"]);
    assert.deepEqual(value.instants, [
      { name: "depart", time: 2 },
      { name: "arrive", time: value.end },
    ]);
    // Each car's frame is at its front: the tail's 2.5 m behind the head.
    // The lead car's model sits 1 m behind its frame.
    for (const [t, lead, tail] of [
      [value.end + 1, 9, 7.5],
      [1, 3, 1.5],
      [2, 3, 1.5],
      [value.end, 9, 7.5],
    ] as const) {
      const [a, b] = value.at(t);
      assert.ok(near(a!.root.position, { x: 0, y: 0, z: lead }));
      assert.ok(near(b!.root.position, { x: 0, y: 0, z: tail }));
    }
  });

  test("refuses a departure that leaves the tail off the open track", () => {
    const short = train({ path: LINE, run: { ...RUN, from: 3.99 }, cars: CARS });
    assert.ok(!short.success);
    assert.equal(short.errors[0]?.cause, "head");
    assert.equal(short.errors[0]?.axis, "run.from");
    // The consist occupies its two lengths and the gap between them.
    assert.ok(Math.abs((short.errors[0]?.feasible?.minimum ?? 0) - 4) <= 1e-9);
    assert.ok(Math.abs((short.errors[0]?.feasible?.maximum ?? 0) - 12) <= 1e-9);
  });

  test("runs across a closed track's seam to the same point a lap on", () => {
    // A 4 m square: the tail's front 2.5 m behind a head at 0.5 m, and again
    // a full 16 m lap later, lies 2 m along the closing edge.
    const square = track(
      [
        { x: 0, y: 0, z: 0 },
        { x: 0, y: 0, z: 4 },
        { x: 4, y: 0, z: 4 },
        { x: 4, y: 0, z: 0 },
      ],
      true,
    );
    const loop = train({ path: square, run: { ...RUN, from: 0.5, to: 16.5 }, cars: CARS });
    assert.ok(loop.success);
    for (const t of [loop.value.end, 2]) assert.ok(near(loop.value.at(t)[1]!.root.position, { x: 2, y: 0, z: 0 }));
  });
});

describe("tram", () => {
  test("runs its one car back between the stops with the station cues", () => {
    const back = tram({ path: LINE, run: { ...RUN, from: 10, to: 4 }, car: CARS[0]! });
    assert.ok(back.success);
    const { value } = back;
    assert.equal(value.entity.id, "head");
    assert.deepEqual(value.instants, [
      { name: "depart", time: 2 },
      { name: "arrive", time: value.end },
    ]);
    assert.ok(Math.abs(value.pose(1).root.position.z - 9) <= 1e-9);
    assert.ok(Math.abs(value.pose(value.end + 1).root.position.z - 3) <= 1e-9);
  });
});

describe("cableCar", () => {
  /** A 5 m cable rising 3 m over 4 m. */
  const cable = track([
    { x: 0, y: 0, z: 0 },
    { x: 0, y: 3, z: 4 },
  ]);

  test("carries its mount up the incline to the anchor", () => {
    const cabin = cableCar({
      entity: car("cabin"),
      path: cable,
      run: { ...RUN, from: 0, to: 5 },
      mount: { position: { x: 0.5, y: 0, z: 0 }, rotation: { x: 0, y: 0, z: 0, w: 1 } },
    });
    assert.ok(cabin.success);
    assert.deepEqual(cabin.value.instants[1], { name: "arrive", time: cabin.value.end });
    assert.ok(near(cabin.value.pose(0).root.position, { x: 0.5, y: 0, z: 0 }));
    assert.ok(near(cabin.value.pose(cabin.value.end + 1).root.position, { x: 0.5, y: 3, z: 4 }));
  });

  test("refuses a run past the anchor", () => {
    const overrun = cableCar({ entity: car("cabin"), path: cable, run: { ...RUN, from: 0, to: 5.01 } });
    assert.ok(!overrun.success);
    assert.equal(overrun.errors[0]?.axis, "run.to");
    assert.ok(Math.abs((overrun.errors[0]?.feasible?.maximum ?? 0) - 5) <= 1e-9);
  });
});
