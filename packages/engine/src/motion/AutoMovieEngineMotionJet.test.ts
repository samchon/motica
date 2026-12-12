import { nclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineMotionJet as Jet } from "../index";

const bell: Jet.IProps = {
  radius: 0.1,
  depth: 0.08,
  opening: 0.03,
  mass: 1,
  period: 2,
  contraction: 0.4,
  refill: 0.5,
  closing: 0.3,
  drag: 1,
  origin: { x: 0, y: 0, z: 0 },
  direction: { x: 0, y: 0, z: 1 },
  start: 0,
  count: 2,
};

describe("AutoMovieEngineMotionJet.prepare", () => {
  test("identifies invalid bell geometry and overlapping pulse shares", () => {
    const cases = [
      [{ ...bell, radius: 0 }, "size", "radius"],
      [{ ...bell, refill: 0.61 }, "shares", "refill"],
    ] as const;
    for (const [props, type, axis] of cases) {
      const result = Jet.prepare(props);
      assert.ok(!result.success);
      assert.equal(result.value, null);
      assert.equal(result.errors[0]!.cause, type);
      assert.equal(result.errors[0]!.axis, axis);
      assert.equal(result.errors[0]!.path, `$input.${axis}`);
    }
  });

  test("settles into the same inlet speed and travel each pulse", () => {
    const { period, plan, power } = preparePulse();
    // Unit terminal speed, tanh(power) = 1/2 and one second of glide give
    // this positive solution of the periodic momentum balance.
    const inlet = (Math.sqrt(13) - 1) / 6;
    const outlet = (inlet + 0.5) / (1 + 0.5 * inlet);
    const poweredDistance = Math.log(Math.cosh(power) + inlet * Math.sinh(power));
    const glideDistance = Math.log1p(outlet);
    const stride = poweredDistance + glideDistance;
    assert.ok(nclose(plan.stride, stride, 1e-10));
    assert.ok(nclose(plan.at(period).velocity.x, inlet));
    assert.ok(nclose(plan.at(power + 0.5).velocity.x, 2 / Math.sqrt(13)));
    assert.ok(nclose(plan.at(4).transform.position.x, 2 + 2 * stride));
    assert.equal(plan.at(-1).velocity.x, 0);
    assert.equal(plan.at(4).velocity.x, 0);
  });

  test("contracts and refills in cue order before the next pulse", () => {
    const { plan, power } = preparePulse();
    assert.ok(nclose(plan.closing(power), 1));
    assert.ok(nclose(plan.closing(power + 0.5), 0));
    assert.deepEqual(
      plan.instants.map((instant) => instant.label),
      ["contract0", "refill0", "coast0", "contract1", "refill1", "coast1"],
    );
  });
});

interface IPreparedPulse {
  period: number;
  plan: Jet.IPlan;
  power: number;
}

function preparePulse(): IPreparedPulse {
  const power = Math.log(3) / 2;
  const period = 1 + power;
  const built = Jet.prepare({
    ...bell,
    radius: 1,
    depth: 2 * power,
    opening: 1,
    mass: Math.PI,
    density: 1,
    closing: 0.5,
    period,
    contraction: power / period,
    refill: 0.5 / period,
    origin: { x: 2, y: 0, z: 0 },
    direction: { x: 3, y: 0, z: 0 },
  });
  assert.ok(built.success);
  return { period, plan: built.value, power };
}
