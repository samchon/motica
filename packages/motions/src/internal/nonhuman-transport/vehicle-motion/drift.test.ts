import { nclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { vehicleEntities } from "../../test/motions/vehicleEntities";
import { drift as vehicleDrift } from "./drift";
import { skid as vehicleSkid } from "./skid";
import { handbrakeTurn as vehicleHandbrakeTurn } from "./handbrakeTurn";
import { drive as vehicleDrive } from "./drive";

/** Assert deep equality, naming the check. */
function equals<T>(title: string, actual: T, expected: T): void {
  assert.deepEqual(actual, expected, title);
}

/**
 * Read the chassis yaw, countersteer and rear wheel lock on a straight course.
 */
describe("entity vehicle slides", () => {
  test("read the chassis yaw, countersteer and rear wheel lock on a straight course", () => {
    const trajectory = vehicleEntities.plan({
      start: { x: 0, z: 0, heading: 0 },
      legs: [{ kind: "straight", length: 20 }],
      cruise: 2,
      startSpeed: 2,
      endSpeed: 2,
    });
    const props = {
      ...vehicleEntities.car(),
      trajectory,
      slide: {
        from: 4,
        to: 12,
        angle: 10,
        ramp: 2,
        friction: 1,
        peak: 15,
        front: 1,
      },
    };
    const drift = vehicleDrift(props);
    const skid = vehicleSkid(props);
    const turn = vehicleHandbrakeTurn(props);
    if (!drift.success || !skid.success || !turn.success)
      throw new Error("slide refused");
    const at = trajectory.when(8);
    const ordinary = vehicleDrive(props);
    const aligned = vehicleDrift({
      ...props,
      slide: { ...props.slide, angle: 0 },
    });
    if (!ordinary.success || !aligned.success)
      throw new Error("aligned drive refused");
    equals(
      "zero slip pose",
      aligned.value.pose(at),
      ordinary.value.pose(at),
    );
    equals(
      "zero slip rate",
      aligned.value.rate(at),
      ordinary.value.rate(at),
    );
    const frame = turn.value.pose(at);
    equals(
      "chassis yaw",
      nclose(frame.root.rotation.y, Math.sin(Math.PI / 36), 1e-10),
      true,
    );
    equals(
      "countersteer",
      nclose(frame.travels.column!, -10 * props.vehicle.ratio, 1e-9),
      true,
    );
    for (const result of [skid, turn]) {
      const entry = result.value.pose(trajectory.when(4)).travels.rearRightSpin!;
      const exit = result.value.pose(trajectory.when(12)).travels.rearRightSpin!;
      equals(
        "locked over interval",
        nclose(entry, exit, 1e-8),
        true,
      );
      equals(
        "rolling again",
        result.value.pose(trajectory.when(14)).travels.rearRightSpin! > exit,
        true,
      );
    }
    equals(
      "drift rolls",
      drift.value.pose(at).travels.rearRightSpin! > frame.travels.rearRightSpin!,
      true,
    );
    equals("straight skid", skid.value.pose(at).travels.column, 0);
    equals("replay", turn.value.pose(at), frame);
  });
});
