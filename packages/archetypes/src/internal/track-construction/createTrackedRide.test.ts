import assert from "node:assert/strict";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";
import { test } from "vitest";
import type {
  IAutoMovieEnvironmentModule,
  IAutoMovieError,
  IAutoMovieModel,
  IAutoMovieTrackedRide,
  IAutoMovieTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { coasterCarEnvironmentRideArchetype } from "./coasterCarEnvironmentRideArchetype";
import { createTrackedPath } from "./createTrackedPath";
import { createTrackedRide } from "./createTrackedRide";

const IDENTITY: IAutoMovieTransform = { translation: { x: 0, y: 0, z: 0 }, rotation: { x: 0, y: 0, z: 0, w: 1 }, scale: { x: 1, y: 1, z: 1 } };

/** The ride's occurrence at a frame; it looks up no other item. */
function context(frame: IAutoMovieTransform): IAutoMovieEnvironmentModule.IContext {
  return {
    id: "ride",
    seed: undefined,
    frame,
    anchor: (name: string) => {
      throw new Error(`no anchor ${name}`);
    },
  };
}

/** A straight 10 m track along +Z: a 2 s dwell at the start, then the run in 4 s. */
function ride(overrides: Partial<IAutoMovieTrackedRide> = {}): IAutoMovieTrackedRide {
  return {
    path: requireArchetypeFixture(createTrackedPath({ points: [{ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 10 }] })),
    car: coasterCarEnvironmentRideArchetype("car"),
    boarding: "boarding",
    schedule: [
      { time: 0, distance: 0 },
      { time: 2, distance: 0 },
      { time: 6, distance: 10 },
    ],
    stops: { start: 0 },
    ...overrides,
  };
}

function near(actual: IAutoMovieVector3 | undefined, expected: IAutoMovieVector3): void {
  assert.ok(actual !== undefined && Math.hypot(actual.x - expected.x, actual.y - expected.y, actual.z - expected.z) <= 1e-12, JSON.stringify(actual));
}

test("a station with no representable key refuses the clock before publishing a clip", (): void => {
  const route: IAutoMovieTrackedRide = ride();
  const result: IAutoMovieEnvironmentModule.IResult = createTrackedRide({
    ...route,
    path: { ...route.path, stations: [0, 5, 10] },
    schedule: [
      { time: 0, distance: 0 },
      { time: Number.MIN_VALUE, distance: 0 },
      { time: 2 * Number.MIN_VALUE, distance: 10 },
    ],
  })(context(IDENTITY));
  assert.ok(!result.success);
  assert.equal(result.value, null);
  assert.equal(result.errors[0]?.path, "$input.schedule[2].time");
  assert.equal(result.errors[0]?.value, 2 * Number.MIN_VALUE);
});

test("scopes the car and track under the occurrence and starts the car at the first mark", (): void => {
  const contribution = requireArchetypeFixture(createTrackedRide(ride())(context({ ...IDENTITY, translation: { x: 3, y: 0, z: 0 } })));
  assert.deepEqual(contribution.models?.map(({ id }) => id), ["ride/track", "ride/carrier"]);
  near(contribution.set?.find(({ node }) => node === "ride/carrier")?.position, { x: 3, y: 0, z: 0 });
  assert.deepEqual(contribution.props?.map(({ node }) => node), ["ride/carrier"]);
  assert.deepEqual(contribution.objectMotions?.map(({ id }) => id), ["ride/carrier/travel"]);
});

test("anchors each stop at its boarding threshold and walks one platform beside it", (): void => {
  const car: IAutoMovieModel = coasterCarEnvironmentRideArchetype("car");
  const boarding = car.affordances?.find(({ id }) => id === "boarding");
  assert.ok(boarding !== undefined);
  const contribution = requireArchetypeFixture(createTrackedRide(ride())(context(IDENTITY)));
  near(contribution.anchors?.["stops/start"]?.translation, boarding.frame.translation);
  near(contribution.anchors?.["carrier/boarding"]?.translation, boarding.frame.translation);
  const space = contribution.spaces?.[0];
  assert.ok(space !== undefined);
  assert.deepEqual(space.walkable, ["ride/stops/start"]);
  assert.deepEqual(space.surfaces.map(({ id }) => id), ["ride/stops/start"]);
});

test("shares one platform between a closed loop's start and end stops", (): void => {
  const loop = requireArchetypeFixture(createTrackedPath({ points: [{ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 10 }, { x: 10, y: 0, z: 10 }, { x: 10, y: 0, z: 0 }], closed: true }));
  const contribution = requireArchetypeFixture(createTrackedRide(
    ride({
      path: loop,
      schedule: [
        { time: 0, distance: 0 },
        { time: 2, distance: 0 },
        { time: 10, distance: loop.length },
        { time: 12, distance: loop.length },
      ],
      stops: { start: 0, finish: loop.length },
    }),
  )(context(IDENTITY)));
  assert.deepEqual(contribution.spaces?.[0]?.walkable, ["ride/stops/start"]);
  assert.deepEqual(contribution.anchors?.["stops/finish"], contribution.anchors?.["stops/start"]);
});

test("reports the car and track defects even when several schedule keys are unusable", (): void => {
  const base: IAutoMovieTrackedRide = ride();
  const result: IAutoMovieEnvironmentModule.IResult = createTrackedRide({
    ...base, gauge: 0.05, boarding: "absent",
    car: { ...base.car, origin: "imported", affordances: [] },
    schedule: [
      { time: 0, distance: 0 },
      { time: 0, distance: 0 },
      { time: 2, distance: 11 },
    ],
    stops: { "bad/name": 0 },
  })(context(IDENTITY));
  assert.ok(!result.success);
  assert.equal(result.value, null);
  assert.deepEqual(result.errors.map((issue: IAutoMovieError): string => issue.path), [
    "$input.gauge", "$input.schedule[1].time", "$input.schedule[2].distance",
    "$input.stops", "$input.car", "$input.boarding", "$input.car.affordances",
  ]);
});

test("refuses malformed gauge, timing and stops before placing anything", (): void => {
  for (const [overrides, message] of [
    [{ gauge: 0.1 }, /gauge must be wider than the 0\.1 m rail/],
    [{ schedule: [{ time: 1, distance: 0 }, { time: 2, distance: 0 }] }, /at least two time marks, starting at zero/],
    [{ schedule: [{ time: 0, distance: 0 }, { time: 0, distance: 0 }] }, /schedule\[1\] time must increase/],
    [{ schedule: [{ time: 0, distance: 0 }, { time: 1, distance: 0 }, { time: 2, distance: 11 }] }, /schedule\[2\] distance falls outside the path/],
    [{ stops: {} }, /needs a named boarding stop/],
    [{ stops: { "a/b": 0 } }, /stop "a\/b" must be one nonblank path segment/],
    [{ stops: { middle: 5 } }, /stop "middle" needs a scheduled dwell at 5 m/],
  ] satisfies [Partial<IAutoMovieTrackedRide>, RegExp][])
    assert.match(reason(createTrackedRide(ride(overrides))(context(IDENTITY))), message);
});

test("refuses a car that is not a rigid generated model with a side boarding surface and a rider contact", (): void => {
  const car: IAutoMovieModel = coasterCarEnvironmentRideArchetype("car");
  assert.match(reason(createTrackedRide(ride({ car: { ...car, origin: "imported" } }))(context(IDENTITY))), /must be a generated rigid model/);
  assert.match(reason(createTrackedRide(ride({ boarding: "seat" }))(context(IDENTITY))), /boarding "seat" must be a dimensioned surface on a car side/);
  const riderless: IAutoMovieModel = {
    ...car,
    affordances: (car.affordances ?? []).filter(({ kind }) => kind !== "seat" && kind !== "handle" && kind !== "bar"),
  };
  assert.match(reason(createTrackedRide(ride({ car: riderless }))(context(IDENTITY))), /needs a named seat, handle or bar/);
});

function reason(result: IAutoMovieEnvironmentModule.IResult): string {
  assert.ok(!result.success);
  assert.equal(result.value, null);
  return result.errors[0]!.reason;
}
