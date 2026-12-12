import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieMotionFixture,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { fixtureEntities } from "../../test/motions/fixtureEntities";
import { conveyor } from "./conveyor";

describe("conveyor", () => {
  test("carries a tread on the incline at the rated speed, level, with the band at speed 횞 (t ??epoch)", () => {
    const up = run(props());
    assert.ok(up.band !== null);
    const tread = up.band.tread(STATION);
    const a: IAutoMovieRigidTransform = tread(3);
    const b: IAutoMovieRigidTransform = tread(4);
    const along: number = b.position.z - a.position.z;
    const rise: number = b.position.y - a.position.y;
    assert.ok(Math.abs(Math.hypot(b.position.x - a.position.x, rise, along) - 0.5) < 1e-12);
    assert.ok(Math.abs(Math.atan2(rise, along) - (fixtureEntities.INCLINE * Math.PI) / 180) < 1e-12);
    assert.deepStrictEqual(b.rotation, { x: 0, y: 0, z: 0, w: 1 });
    assert.equal(up.plan.pose(5).travels.flight, 1.5);
  });

  test("moves each handrail point with the tread under it, offset across and raised above it", () => {
    const up = run(props());
    assert.ok(up.band !== null);
    const tread = up.band.tread(STATION);
    for (const rail of RAILS) {
      const prepared = up.band.rail(rail.name);
      assert.ok(prepared.success);
      const point = prepared.value(STATION);
      for (const t of [2, 3.3, 7]) {
        const under: IAutoMovieVector3 = tread(t).position;
        const on: IAutoMovieVector3 = point(t).position;
        assert.ok(Math.abs(on.x - under.x - rail.offset) < 1e-12, `${rail.name} at ${t}`);
        assert.ok(Math.abs(on.y - under.y - rail.height) < 1e-12, `${rail.name} at ${t}`);
        assert.ok(Math.abs(on.z - under.z) < 1e-12, `${rail.name} at ${t}`);
      }
    }
    const missing = up.band.rail("undeclared");
    assert.ok(!missing.success && missing.value === null);
    assert.deepEqual(missing.errors[0]?.feasible, { kind: "alternatives", values: RAILS.map(({ name }) => name) });
  });

  test("reverses the band running down and repeats a tread every pitch over speed", () => {
    assert.equal(run({ ...props(), direction: -1 }).plan.pose(5).travels.flight, -1.5);
    const cycle = run(props()).plan.cycles.find(({ name }) => name === "tread")!;
    assert.ok(Math.abs(cycle.period(4) - 0.4 / 0.5) < 1e-12);
  });

  test("refuses a speed or incline past EN 115-1's bound, offering the bound", () => {
    for (const [kind, incline, speed, axis, bound] of [
      ["escalator", 32, 0.6, "speed", 0.5],
      ["escalator", 36, 0.4, "incline", 35],
      ["walkway", 10, 0.8, "speed", 0.75],
      ["walkway", 13, 0.5, "incline", 12],
    ] as const) {
      const refused = conveyor({ ...props(), kind, incline, speed });
      assert.equal(refused.success, false, `${kind} ${incline}째 ${speed} m/s`);
      if (refused.success) continue;
      const issue = refused.errors[0];
      assert.ok(issue?.domain === "motion" && issue.feasible?.kind === "range");
      assert.equal(issue.path, `$input.${axis}`);
      assert.equal(issue.feasible.maximum, bound);
      assert.equal(refused.value.band, null);
      assert.deepEqual(refused.value.plan.pose(5).root, props().placement);
    }
  });
});

type Link = "frame" | "flight";

/** A station two metres up the incline. */
const STATION: number = fixtureEntities.FLAT + 2;
const RAILS: NonNullable<IAutoMovieMotionFixture.IConveyorProps<Link>["rails"]> = [
  { name: "left", offset: 0.6, height: 0.9 },
  { name: "right", offset: -0.6, height: 0.9 },
];

/** An escalator running up at 0.5 m/s from 2 s, treads 0.4 m apart. */
function props(): IAutoMovieMotionFixture.IConveyorProps<Link> {
  const { entity, path } = fixtureEntities.escalator();
  return {
    entity,
    placement: fixtureEntities.ORIGIN,
    kind: "escalator",
    path,
    band: "flight",
    incline: fixtureEntities.INCLINE,
    pitch: 0.4,
    speed: 0.5,
    direction: 1,
    epoch: 2,
    rails: RAILS,
  };
}

/** The admitted conveyor. */
function run(input: IAutoMovieMotionFixture.IConveyorProps<Link>): IAutoMovieMotionFixture.IConveyor<Link> {
  const result = conveyor(input);
  if (!result.success) assert.fail(result.errors.map(({ reason }) => reason).join("\n"));
  return result.value;
}
