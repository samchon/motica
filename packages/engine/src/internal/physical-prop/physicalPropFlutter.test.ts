import { nclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, it } from "vitest";
import type {
  IAutoMovieQuaternion,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { AutoMovieEnginePhysicalProp } from "../../physics/AutoMovieEnginePhysicalProp";
import { preparePhysicalPropFlutter } from "./preparePhysicalPropFlutter";

describe("preparePhysicalPropFlutter", () => {
  /**
   * @evidence contracts/development/common.md#meaningful-documentation Describes the updraft, spanwise motion and missing landing.
   * @evidence contracts/development/testing.md#behavioral-verification Reads retained flutter through the original solve window after its landing check fails.
   * @evidence contracts/development/testing.md#independent-expectations Pure spanwise velocity coasts at 0.2 metres per second. An updraft faster than the plate's still-air terminal descent prevents contact.
   */
  it("retains the solved movement when wind keeps the plate airborne", (): void => {
    const result: ReturnType<typeof preparePhysicalPropFlutter> = preparePhysicalPropFlutter({
      chord: 0.2, thickness: 0.002, density: 350,
      from: { position: { x: 0, y: 1.5, z: 0 }, rotation: { x: 0, y: 0, z: 0, w: 1 } },
      velocity: { x: 0, y: 0, z: 0.2 }, spin: 0, start: 6, ground: 0.3,
      wind: (): IAutoMovieVector3 => ({ x: 0, y: 5, z: 0 }),
    });
    if (result.success) assert.fail("An airborne plate reported a landing");
    assert.equal(result.errors[0]?.cause, "interval");
    assert.ok(nclose(result.value.at(7).transform.position.z, 0.2, 1e-12));
    assert.deepEqual(result.value.instants, []);
    const closing = result.value.at(result.value.end).transform;
    assert.deepEqual(result.value.at(result.value.end + 1).transform, closing);
    assert.deepEqual(result.errors[0]?.location, { filmTime: result.value.end, point: closing.position });
  });

  /**
   * Pins thin-plate descent, relative wind, and the landing event.
   *
   * Scenarios:
   * 1. A broadside plate follows the added-mass and quadratic drag solution.
   * 2. Launch with spin and observe the predicted rotational lift at release.
   * 3. A dense plate turns its broad face over before touching the ground.
   * 4. An initially intersecting plate or a nonhorizontal span is refused.
   *
   */
  it("computes broadside descent, release lift and landing and checks admission", (): void => {
    const props: AutoMovieEnginePhysicalProp.IFlutter = {
      chord: 0.2,
      thickness: 0.002,
      density: 350,
      from: {
        position: { x: 0, y: 1.5, z: 0 },
        rotation: { x: 0, y: 0, z: 0, w: 1 },
      },
      velocity: { x: 0.4, y: 0, z: 0.2 },
      spin: 0,
      start: 6,
      ground: 0.3,
      wind: (): IAutoMovieVector3 => ({ x: 0.4, y: 0, z: 0 }),
    };
    const result: ReturnType<typeof preparePhysicalPropFlutter> =
      preparePhysicalPropFlutter(props);
    if (!result.success) throw new Error(result.errors[0]!.fix);
    assert(result.value.type === "landed");
    const plan: AutoMovieEnginePhysicalProp.IFlutterPlan = result.value;
    const air: number = 1.225;
    const chord: number = 0.2;
    const mass: number = 350 * 0.002 * chord;
    const effectiveMass: number = mass + Math.PI * air * chord ** 2 / 4;
    const load: number = (350 - air) * 0.002 * chord * 9.80665;
    const drag: number = air * chord;
    const terminal: number = Math.sqrt(load / drag);
    const response: number = Math.sqrt(load * drag) / effectiveMass;
    const flight: number = Math.acosh(Math.exp(drag * 1.199 / effectiveMass)) / response;
    assert(plan.regime === "steady", "steady broadside pitch");
    assert(nclose(plan.landing, 6 + flight, 1e-5), "first crossing of plate thickness");
    assert(plan.instants.length === 1 &&
      plan.instants[0]?.label === "landing" && plan.instants[0]?.time === plan.landing, "landing instant");
    for (const elapsed of [0.41, 0.03, 0.2, 0, 0.41]) {
      const sample: ReturnType<typeof plan.at> = plan.at(6 + elapsed);
      const hyperbolic: number = Math.cosh(response * elapsed);
      const point: IAutoMovieVector3 = sample.transform.position;
      assert(nclose(point.y, 1.5 - effectiveMass / drag * Math.log(hyperbolic), 1e-5), "downward position");
      assert(nclose(sample.velocity.y, -terminal * Math.tanh(response * elapsed), 1e-5), "downward speed");
      assert(nclose(
          sample.acceleration.y,
          -load / effectiveMass / hyperbolic ** 2,
          1e-4,
        ), "downward acceleration");
      assert(nclose(point.x, 0.4 * elapsed, 1e-9) && nclose(point.z, 0.2 * elapsed, 1e-9), "coasting translation");
    }
    assert(nclose(plan.at(plan.landing + 1).transform.position.y, 0.301, 1e-9) &&
      nclose(plan.at(plan.landing).velocity.y, 0, 1e-9), "flat landing hold");

    const spinning: ReturnType<typeof preparePhysicalPropFlutter> =
      preparePhysicalPropFlutter({
        ...props,
        spin: 180,
        velocity: { x: 0.4, y: -0.5, z: 0 },
      });
    if (!spinning.success) throw new Error(spinning.errors[0]!.fix);
    const release: ReturnType<typeof plan.at> = spinning.value.at(6);
    const addedChord: number = Math.PI * air * 0.002 ** 2 / 4;
    const addedFace: number = effectiveMass - mass;
    const circulation: number = 1.1 * chord ** 2 * Math.PI / 2;
    const horizontal: number = ((addedFace - addedChord) * Math.PI - air * circulation) * -0.5 / (mass + addedChord);
    assert(nclose(release.acceleration.x, horizontal, 1e-8), "rotational lift and added-mass coupling");
    assert(nclose(release.angularVelocity.z, Math.PI, 1e-9), "release pitch rate");

    const tumbling: ReturnType<typeof preparePhysicalPropFlutter> =
      preparePhysicalPropFlutter({
        ...props,
        density: 19_300,
        thickness: 0.005,
        spin: 720,
      });
    if (!tumbling.success) throw new Error(tumbling.errors[0]!.fix);
    assert(tumbling.value.type === "landed");
    // Two turns per second invert the broad face near one quarter second.
    // A dense plate keeps turning through this point despite air resistance.
    const inversion: number = props.start + 0.27;
    const turned: ReturnType<typeof plan.at> = tumbling.value.at(inversion);
    const q: IAutoMovieQuaternion = turned.transform.rotation;
    assert(tumbling.value.landing > inversion &&
        turned.velocity.y < 0 &&
        turned.angularVelocity.z > 0 &&
        1 - 2 * (q.x ** 2 + q.z ** 2) < -0.9 &&
        tumbling.value.regime === "tumble", "the plate turns over while falling");

    const ground: ReturnType<typeof preparePhysicalPropFlutter> =
      preparePhysicalPropFlutter({ ...props, ground: 1.49901 });
    assert(!ground.success && ground.errors[0]!.cause === "ground" && ground.errors[0]!.axis === "ground", "cross section already intersects");
    const half: number = Math.PI / 360 * 0.51;
    const tilted: ReturnType<typeof preparePhysicalPropFlutter> =
      preparePhysicalPropFlutter({
        ...props,
        from: {
          ...props.from,
          rotation: { x: Math.sin(half), y: 0, z: 0, w: Math.cos(half) },
        },
      });
    assert(!tilted.success && tilted.errors[0]!.cause === "tilt" && tilted.errors[0]!.axis === "from.rotation", "span exceeds the angular threshold");
  });
});
