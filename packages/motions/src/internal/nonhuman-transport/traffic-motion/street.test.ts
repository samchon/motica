import { nclose, vclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineMotionTrajectoryPlanner, type AutoMovieEngineMotionTraffic } from "@automovie/engine";
import type { IAutoMovieMotionTrajectory } from "@automovie/interface";

import type { AutoMovieMotionTraffic } from "../../../entity/AutoMovieMotionTraffic";
import { street } from "./street";

/** A lane drawn from second 30 to 40, 50 m along +Z at x = 3. */
const ROUTE: IAutoMovieMotionTrajectory.IResult = AutoMovieEngineMotionTrajectoryPlanner.timed([
  { time: 30, x: 3, z: 20 },
  { time: 40, x: 3, z: 70 },
]);

const LEADER: AutoMovieEngineMotionTraffic.IVehicle = {
  id: "leader",
  lane: "main",
  distance: 12,
  speed: 0,
  length: 4,
  width: 2,
  start: 8,
};

const FOLLOWER: AutoMovieEngineMotionTraffic.IVehicle = { ...LEADER, id: "follower", distance: 5, start: 8.25 };

/** The street, follower listed first, with a light at the leader's line that turns green at 9 s. */
function props(): AutoMovieMotionTraffic.IStreet {
  assert.ok(ROUTE.success);
  return {
    lanes: [{ id: "main", trajectory: ROUTE.value, width: 3.5, limit: 10 }],
    vehicles: [FOLLOWER, LEADER],
    start: 8,
    end: 10,
    step: 0.25,
    signals: [{ lane: "main", distance: 12, light: (t: number) => (t < 9 ? "red" : "green") }],
  };
}

describe("street", () => {
  const result: AutoMovieMotionTraffic.IResult = street(props());
  assert.ok(result.success);
  const [following, leading] = result.value;

  test("keeps the vehicles in input order, whatever their entry", () => {
    assert.deepEqual(
      result.value.map((drive) => drive.id),
      ["follower", "leader"],
    );
  });

  test("places a vehicle on the lane's path by its distance, on its own clock, not the lane's", () => {
    assert.ok(nclose(following!.start, 8.25, 1e-9));
    assert.equal(following!.lane(8.25), "main");
    // 5 m along a lane that starts at z = 20.
    assert.ok(vclose(following!.at(8.25).transform.position, { x: 3, y: 0, z: 25 }, 1e-9));
    assert.ok(nclose(leading!.start, 8, 1e-9) && nclose(leading!.end, 10, 1e-9));
  });

  test("publishes go at the green cue for the vehicle waiting at the line", () => {
    assert.ok(leading!.events.some((event) => event.type === "go" && nclose(event.time, 9, 1e-9)));
  });

  test("refuses an unconnected entry lane on the vehicle", () => {
    const refused: AutoMovieMotionTraffic.IResult = street({ ...props(), vehicles: [{ ...LEADER, lane: "unconnected" }] });
    assert.ok(!refused.success);
    assert.equal(refused.errors[0]!.cause, "lanes");
    assert.equal(refused.errors[0]!.axis, "vehicles[0].lane");
  });
});
