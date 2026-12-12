import { nclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, it } from "vitest";
import type { AutoMovieEnginePhysicalProp } from "../../physics/AutoMovieEnginePhysicalProp";
import { preparePhysicalPropRoll } from "./preparePhysicalPropRoll";

describe("preparePhysicalPropRoll", () => {
  /**
   * Pins the contact impulse and the no-slip roll that follows it.
   *
   * Scenarios:
   * 1. A translating solid ball skids, rolls and stops at the calculated seconds.
   * 2. An axle-constrained wheel starts rolling immediately and keeps its lane.
   * 3. An incline splits gravity between rolling translation and rotation.
   * 4. A larger contact gap, departing speed, axle-aligned speed and inadequate
   *    rolling traction are refused.
   */
  it("follows skid, rolling and rest through the authored surface and axle conditions", (): void => {
    const gravity: number = 9.80665;
    const props: AutoMovieEnginePhysicalProp.IRoll = {
      radius: 0.25,
      gyration: 0.4,
      from: {
        position: { x: 0, y: 0.25, z: 0 },
        rotation: { x: 0, y: 0, z: 0, w: 1 },
      },
      velocity: { x: 2.4, y: 0, z: 0 },
      spin: { x: 0, y: 0, z: 0 },
      surface: {
        point: { x: 0, y: 0, z: 0 },
        normal: { x: 0, y: 7, z: 0 },
        friction: 0.3,
        resistance: 0.04,
      },
      start: 4,
      end: 20,
    };
    const result: ReturnType<typeof preparePhysicalPropRoll> =
      preparePhysicalPropRoll(props);
    assert(result.success);
    const plan: AutoMovieEnginePhysicalProp.IRollPlan = result.value;
    const initial: number = 2.4;
    const skidBrake: number = 0.3 * gravity;
    const spinUp: number = skidBrake / (0.4 * 0.25);
    const lockDelay: number = initial / (skidBrake + 0.25 * spinUp);
    const joined: number = initial - skidBrake * lockDelay;
    const rollingBrake: number = 0.04 * gravity / 1.4;
    assert(nclose(plan.rolling, 4 + lockDelay, 1e-10), "skid-to-roll second");
    assert(nclose(plan.rest, 4 + lockDelay + joined / rollingBrake, 1e-10), "rest second");
    assert.deepEqual(plan.instants.map((event): string => event.label), ["rolling", "rest"], "event labels");
    for (const delta of [1.3, 0.1, 2.4, lockDelay, 0.1]) {
      const sample: ReturnType<typeof plan.at> = plan.at(plan.start + delta);
      const rollingTime: number = delta - lockDelay;
      const expected: number =
        rollingTime < 0
          ? initial - skidBrake * delta
          : joined - rollingBrake * rollingTime;
      const contact: number = sample.velocity.x + 0.25 * sample.angularVelocity.z;
      assert(nclose(sample.velocity.x, expected, 1e-9), "centre speed");
      assert(nclose(
          contact,
          Math.max(0, initial - (skidBrake + 0.25 * spinUp) * delta),
          1e-9,
        ), "slip speed");
      assert(nclose(sample.transform.position.y, 0.25, 1e-9), "contact height");
      const angle: number = rollingTime < 0
        ? spinUp * delta ** 2 / 2
        : spinUp * lockDelay ** 2 / 2 + (joined - rollingBrake * rollingTime / 2) * rollingTime / 0.25;
      assert(nclose(sample.transform.rotation.z, -Math.sin(angle / 2), 1e-9), "material rotation");
    }
    const final: ReturnType<typeof plan.at> = plan.at(plan.rest + 1);
    assert(nclose(
        final.transform.position.x,
        (initial + joined) * lockDelay / 2 + joined ** 2 / (2 * rollingBrake),
        1e-9,
      ), "stopping distance");
    assert(nclose(final.angularVelocity.z, 0, 1e-9), "held final rate");

    const wheel: AutoMovieEnginePhysicalProp.IRoll = {
      ...props,
      axis: { x: 0, y: 0, z: 3 },
      spin: undefined,
      surface: { ...props.surface, resistance: 0 },
    };
    const wheeled: ReturnType<typeof preparePhysicalPropRoll> =
      preparePhysicalPropRoll(wheel);
    assert(wheeled.success);
    assert(wheeled.value.rolling === props.start, "wheel rolls at release");
    assert(nclose(wheeled.value.at(5).velocity.x, 2.4, 1e-9) &&
      nclose(wheeled.value.at(5).transform.position.z, 0, 1e-9) &&
      wheeled.value.rest === Infinity, "unresisted wheel keeps its speed and lane");

    const slope: AutoMovieEnginePhysicalProp.IRoll = {
      ...props,
      from: {
        ...props.from,
        position: { x: 0.15, y: 0.2, z: 0 },
      },
      velocity: { x: 0, y: 0, z: 0 },
      spin: undefined,
      surface: { ...props.surface, normal: { x: 3, y: 4, z: 0 } },
    };
    const incline: ReturnType<typeof preparePhysicalPropRoll> =
      preparePhysicalPropRoll(slope);
    assert(incline.success);
    const downhill: number = gravity * (0.6 - 0.04 * 0.8) / 1.4;
    const onSlope: ReturnType<typeof plan.at> = incline.value.at(4.7);
    assert(nclose(onSlope.acceleration.x, downhill * 0.8, 1e-9) &&
        nclose(onSlope.acceleration.y, -downhill * 0.6, 1e-9) &&
        nclose(onSlope.angularVelocity.z, -downhill * 0.7 / 0.25, 1e-9), "incline shares gravity between translation and rotation");
    const slippery: ReturnType<typeof preparePhysicalPropRoll> =
      preparePhysicalPropRoll({
        ...slope,
        surface: { ...slope.surface, friction: 0.24 },
      });
    assert(!slippery.success && "type" in slippery &&
        slippery.type === "surface" &&
        slippery.axis === "surface.friction", "rolling traction refusal");

    const gap: ReturnType<typeof preparePhysicalPropRoll> =
      preparePhysicalPropRoll({
        ...props,
        from: {
          ...props.from,
          position: { ...props.from.position, y: 0.25101 },
        },
      });
    assert(!gap.success && "type" in gap && gap.type === "apart" && gap.axis === "from", "contact gap refusal");
    const leaving: ReturnType<typeof preparePhysicalPropRoll> =
      preparePhysicalPropRoll({
        ...props,
        velocity: { ...props.velocity, y: 0.00101 / 16 },
      });
    assert(!leaving.success && "type" in leaving && leaving.type === "leaving" && leaving.axis === "velocity", "departing velocity refusal");
    const sideways: ReturnType<typeof preparePhysicalPropRoll> =
      preparePhysicalPropRoll({
        ...wheel,
        velocity: { ...props.velocity, z: 0.00101 / 16 },
      });
    assert(!sideways.success && "type" in sideways && sideways.type === "leaving" && sideways.axis === "velocity", "axle-aligned velocity refusal");
  });
});
