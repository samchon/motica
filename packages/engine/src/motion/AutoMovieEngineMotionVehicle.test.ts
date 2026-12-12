import { nclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieMotionVehicle } from "@automovie/interface";

import { AutoMovieEngineMotionVehicle } from "../index";

/*
 * The steer angles of an admitted curve.
 */
function steered(
  props: IAutoMovieMotionVehicle.IAckermann,
): IAutoMovieMotionVehicle.ISteer {
  const result = AutoMovieEngineMotionVehicle.prepareAckermann(props)({
    curvature: props.curvature,
    ...(props.reverse === undefined ? {} : { reverse: props.reverse }),
  });
  if (result.success === false) throw new Error(result.errors[0]!.reason);
  return result.value;
}

/*
 * The hitch angle, degrees.
 */
function tow(props: IAutoMovieMotionVehicle.ITow): number {
  const { distance, ...fixed } = props;
  return AutoMovieEngineMotionVehicle.prepareTow(fixed)(distance);
}

describe("AutoMovieEngineMotionVehicle.prepareAckermann", (): void => {
  /**
   * `AutoMovieEngineMotionVehicle.ackermann`, `rate`, `lean` and `fork` give a
   * vehicle's steering, wheel path rates and two-wheeler lean in closed form.
   *
   * Scenarios:
   *
   * 1. Ackermann angles at a 5 m radius on a 2.7 m wheelbase and a 1.6 m track, with
   *    the trajectory point on the rear axle and then half a wheelbase ahead of it,
   *    match `atan(L / (R ∓ w/2))` worked from the rear axle's radius `sqrt(ρ² −
   *    rear²)`, and the outer and inner wheels keep the Ackermann identity `cot
   *    δ_out − cot δ_in = w / L` over a curvature grid.
   * 2. A straight gives exact zeros and an infinite radius; a curve whose radius
   *    squared overflows binary64 steers by `L κ` to 1e-12 relative; a mirrored
   *    curve swaps and negates the wheels; reversing negates them; scaling every
   *    length by `c` and the curvature by `1 / c` keeps every angle; repeated
   *    calls agree bitwise.
   * 3. A trajectory radius shorter than the trajectory point's distance to the rear axle is
   *    refused.
   * 4. Wheel path rates are the wheels' distances to the turn centre over the trajectory
   *    point's, 1 for the trajectory point itself and on a straight, and mirror with
   *    the wheel and the curve.
   * 5. Lean at 10 m/s on a 20 m radius is `atan(v² / gR)` = 27.0°, negated on a
   *    mirrored turn, unchanged at the same `v² κ` (Froude scaling), and
   *    increased by `asin(t sin φ₀ / (h − t))` for a tyre of crown `t`.
   * 6. Fork steer is `atan(L κ cos φ / cos ε)`, the bicycle model's `atan(L κ)` with
   *    no caster and no lean.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Names each steering, rate, lean and fork closed form, the refusal and the mirror, reverse, scale and determinism properties checked.
   * @evidence contracts/development/testing.md#behavioral-verification Calls the four owner functions directly on literal geometry, curvature grids and their mirrored, reversed and scaled variants.
   * @evidence contracts/development/testing.md#independent-expectations Expectations are worked from the turn-centre geometry with `1 / κ` radii, the Ackermann cotangent identity, the 27.0° lean A4 gives for 10 m/s on 20 m, and the cited tyre and fork relations, each to 1e-12 degrees or tighter than any plausible defect.
   */
  test("`AutoMovieEngineMotionVehicle.ackermann`, `rate`, `lean` and `fork` give a vehicle's steering, wheel path rates and two-wheeler lean in closed form", (): void => {
    const DEG: number = 180 / Math.PI;
    const wheelbase: number = 2.7;
    const track: number = 1.6;

    // 1. Hand-worked angles at a 5 m trajectory radius.
    for (const rear of [0, wheelbase / 2]) {
      const radius: number = Math.sqrt(25 - rear * rear);
      const steer: IAutoMovieMotionVehicle.ISteer = steered({
        wheelbase,
        track,
        rear,
        curvature: 0.2,
      });
      assert.ok(nclose(
          steer.left,
          Math.atan(wheelbase / (radius - track / 2)) * DEG,
          1e-12,
        ), `left (inner) wheel with the trajectory point ${rear} m ahead`);
      assert.ok(nclose(
          steer.right,
          Math.atan(wheelbase / (radius + track / 2)) * DEG,
          1e-12,
        ), `right (outer) wheel with the trajectory point ${rear} m ahead`);
      assert.ok(nclose(steer.mean, Math.atan(wheelbase / radius) * DEG, 1e-12), `bicycle-model wheel with the trajectory point ${rear} m ahead`);
      assert.ok(nclose(steer.radius, radius, 1e-12), `rear axle radius with the trajectory point ${rear} m ahead`);
    }
    for (const curvature of [0.01, 0.05, 0.1, 0.2, 0.3]) {
      const steer: IAutoMovieMotionVehicle.ISteer = steered({
        wheelbase,
        track,
        rear: wheelbase / 2,
        curvature,
      });
      assert.ok(nclose(
          1 / Math.tan(steer.right / DEG) - 1 / Math.tan(steer.left / DEG),
          track / wheelbase,
          1e-12,
        ), `Ackermann identity at curvature ${curvature}`);

      // 2. Mirror, reverse, scale and determinism.
      const mirrored: IAutoMovieMotionVehicle.ISteer = steered({
        wheelbase,
        track,
        rear: wheelbase / 2,
        curvature: -curvature,
      });
      assert.ok(mirrored.left === -steer.right &&
          mirrored.right === -steer.left &&
          mirrored.mean === -steer.mean, `mirrored curve at ${curvature}`);
      const reversed: IAutoMovieMotionVehicle.ISteer = steered({
        wheelbase,
        track,
        rear: wheelbase / 2,
        curvature,
        reverse: true,
      });
      assert.ok(reversed.left === mirrored.left && reversed.right === mirrored.right, `reversed curve at ${curvature}`);
      const scaled: IAutoMovieMotionVehicle.ISteer = steered({
        wheelbase: wheelbase * 3,
        track: track * 3,
        rear: wheelbase * 1.5,
        curvature: curvature / 3,
      });
      assert.ok(nclose(scaled.left, steer.left, 1e-12) &&
          nclose(scaled.right, steer.right, 1e-12) &&
          nclose(scaled.radius, steer.radius * 3, 1e-9), `scaled vehicle at ${curvature}`);
      const again: IAutoMovieMotionVehicle.ISteer = steered({
        wheelbase,
        track,
        rear: wheelbase / 2,
        curvature,
      });
      assert.ok(JSON.stringify(again) === JSON.stringify(steer), `bitwise repeat at ${curvature}`);
    }
    const straight: IAutoMovieMotionVehicle.ISteer = steered({
      wheelbase,
      track,
      rear: wheelbase / 2,
      curvature: 0,
    });
    assert.ok(straight.left === 0 &&
        straight.right === 0 &&
        straight.mean === 0 &&
        straight.radius === Infinity, "a straight steers nothing");
    // A curve so gentle that its radius squared overflows binary64 still steers
    // by its small-angle limit, the bicycle model's `L κ` radians, with a finite
    // radius `1 / κ`.
    const gentle: number = 1e-200;
    const faint: IAutoMovieMotionVehicle.ISteer = steered({
      wheelbase,
      track,
      rear: wheelbase / 2,
      curvature: gentle,
    });
    // Relative to the expected value, since every angle is near 1e-198 degrees.
    const limit: number = wheelbase * gentle * DEG;
    assert.ok((1 / gentle) ** 2 === Infinity &&
        nclose(faint.mean / limit, 1, 1e-12) &&
        nclose(faint.left / limit, 1, 1e-12) &&
        nclose(faint.right / limit, 1, 1e-12) &&
        nclose(faint.radius * gentle, 1, 1e-12), "a curve whose radius squared overflows keeps its digits");

    // 3. A radius shorter than the rear offset.
    assert.ok(AutoMovieEngineMotionVehicle.prepareAckermann({
        wheelbase,
        track,
        rear: 1.35,
      })({ curvature: 1 / 1.3 }).success === false, "a trajectory radius below the rear offset is refused");

    // 4. Wheel path rates against turn-centre distances.
    const rear: number = 1.35;
    const radius: number = Math.sqrt(25 - rear * rear);
    for (const [name, x, z, distance] of [
      ["inner rear", 0.8, -rear, radius - 0.8],
      ["outer rear", -0.8, -rear, radius + 0.8],
      ["inner front", 0.8, rear, Math.hypot(radius - 0.8, wheelbase)],
      ["outer front", -0.8, rear, Math.hypot(radius + 0.8, wheelbase)],
      ["trajectory point", 0, 0, 5],
    ] as const) {
      const rate = AutoMovieEngineMotionVehicle.prepareRate({
        rear,
        position: { x, y: 0.3, z },
      });
      const ratio: number = rate(0.2);
      assert.ok(nclose(ratio, distance / 5, 1e-12), `${name} wheel rate`);
      assert.ok(AutoMovieEngineMotionVehicle.prepareRate({
          rear,
          position: { x: -x, y: 0.3, z },
        })(-0.2) === ratio, `${name} wheel rate mirrored`);
      assert.ok(rate(0) === 1, `${name} wheel rate on a straight`);
    }

    // 5. Lean.
    const lean = AutoMovieEngineMotionVehicle.prepareLean(undefined);
    const ideal: number = lean({
      speed: 10,
      curvature: 1 / 20,
    });
    assert.ok(nclose(ideal, Math.atan(100 / (20 * 9.80665)) * DEG, 1e-12) &&
        nclose(ideal, 27.0, 0.05), "lean at 10 m/s on 20 m");
    assert.ok(lean({ speed: 10, curvature: -1 / 20 }) === -ideal, "lean on a mirrored turn");
    assert.ok(nclose(lean({ speed: 20, curvature: 1 / 80 }), ideal, 1e-12), "lean at the same v² κ");
    const tyred: number = AutoMovieEngineMotionVehicle.prepareLean({
      crown: 0.06,
      height: 0.6,
    })({ speed: 10, curvature: 1 / 20 });
    assert.ok(nclose(
        tyred,
        ideal + Math.asin((0.06 * Math.sin(ideal / DEG)) / 0.54) * DEG,
        1e-12,
      ) && tyred > ideal, "lean with a tyre crown");

    // 6. Fork steer.
    assert.ok(nclose(
        AutoMovieEngineMotionVehicle.prepareFork({ wheelbase: 1.4, caster: 25 })({
          curvature: 0.05,
          lean: 30,
        }),
        Math.atan((1.4 * 0.05 * Math.cos(30 / DEG)) / Math.cos(25 / DEG)) * DEG,
        1e-12,
      ), "fork steer with caster and lean");
    assert.ok(nclose(
        AutoMovieEngineMotionVehicle.prepareFork({ wheelbase: 1.4, caster: 0 })({
          curvature: 0.05,
        }),
        Math.atan(1.4 * 0.05) * DEG,
        1e-12,
      ), "fork steer reduces to the bicycle model");
  });
});

describe("AutoMovieEngineMotionVehicle.prepareTow", (): void => {
  /**
   * `AutoMovieEngineMotionVehicle.tow` gives a towed axle's hitch angle after its
   * hitch travels a straight or an arc, as the exact solution of the tractrix
   * equation `dγ/ds = κ − sin γ / d`.
   *
   * Scenarios:
   *
   * 1. On a straight the angle follows the classic tractrix
   *    `tan(γ/2) = tan(γ₀/2) e^(−s/d)`, forward and backing up; a long reverse
   *    runs to the 180° jackknife without overflow.
   * 2. On an arc with `κ d < 1` an axle started at `asin(κ d)` stays there, and
   *    any start settles there, the angle at which the axle runs on the steady
   *    radius `sqrt(R² − d²)`.
   * 3. On every case of `κ d` (below, at and above 1, both signs) a central
   *    difference of the closed form satisfies the differential equation, and
   *    the angle advances with no jump across ±180°.
   * 4. Travelling `s₁` then `s₂` equals travelling `s₁ + s₂` (the flow
   *    property); a mirrored curve and start give the negated angle; scaling the
   *    drawbar and distance by `c` and the curvature by `1 / c` keeps the angle;
   *    repeated calls agree bitwise.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Names the straight tractrix, the steady arc, the three curvature regimes, continuity through ±180°, and the flow, mirror, scale and determinism properties.
   * @evidence contracts/development/testing.md#behavioral-verification Calls `tow` directly on literal drawbars, curvatures, starts and distances, and on chained, mirrored and scaled variants.
   * @evidence contracts/development/testing.md#independent-expectations The straight case is the textbook tractrix, the steady angle is `asin(κ d)` from the drawbar tangent to the axle's circle, and every regime is checked against the governing equation by a central difference of step 1e-4 m, whose truncation error is far below the 1e-6 bound.
   */
  test("`AutoMovieEngineMotionVehicle.tow` gives a towed axle's hitch angle after its hitch travels a straight or an arc, as the exact solution of the tractrix equation `dγ/ds = κ − sin γ / d`", (): void => {
    const DEG: number = 180 / Math.PI;

    // 1. The straight tractrix.
    for (const [start, distance] of [
      [60, 3],
      [10, -3],
      [-40, 7.5],
    ] as const)
      assert.ok(nclose(
          tow({ drawbar: 2, angle: start, curvature: 0, distance }),
          2 * Math.atan(Math.tan(start / DEG / 2) * Math.exp(-distance / 2)) * DEG,
          1e-12,
        ), `straight tractrix from ${start}° over ${distance} m`);
    const jackknife: number = tow({
      drawbar: 2,
      angle: 10,
      curvature: 0,
      distance: -2000,
    });
    assert.ok(nclose(jackknife, 180, 1e-9), "a long reverse jackknifes to 180°");

    // 2. The steady arc.
    const steady: number = Math.asin(0.2) * DEG;
    assert.ok(nclose(
        tow({ drawbar: 2, angle: steady, curvature: 0.1, distance: 37 }),
        steady,
        1e-12,
      ), "an axle at the steady angle stays");
    for (const start of [-120, -30, 0, 45, 150])
      assert.ok(nclose(
          tow({ drawbar: 2, angle: start, curvature: 0.1, distance: 200 }),
          steady,
          1e-9,
        ), `an axle started at ${start}° settles on the steady angle`);

    // 3. The governing equation and continuity in every regime.
    const h: number = 1e-4;
    for (const curvature of [0.1, -0.3, 0.5, -0.5, 0.75, -1.2])
      for (const start of [-150, -20, 0, 35, 170]) {
        const read = AutoMovieEngineMotionVehicle.prepareTow({
          drawbar: 2,
          angle: start,
          curvature,
        });
        let previous: number = start;
        for (let k: number = 1; k <= 120; ++k) {
          const s: number = k * 0.25;
          const at: number = read(s) / DEG;
          const rate: number = (read(s + h) - read(s - h)) / DEG / (2 * h);
          if (Math.abs(rate - (curvature - Math.sin(at) / 2)) > 1e-6)
            assert.ok(false, `equation at κ ${curvature}, start ${start}°, s ${s} m`);
          if (Math.abs(at * DEG - previous) > 60)
            assert.ok(false, `continuity at κ ${curvature}, start ${start}°, s ${s} m`);
          previous = at * DEG;
        }
      }

    // 4. Flow, mirror, scale and determinism.
    for (const curvature of [0.1, 0.5, 0.9])
      for (const start of [-80, 25, 120]) {
        const read = AutoMovieEngineMotionVehicle.prepareTow({
          drawbar: 2,
          angle: start,
          curvature,
        });
        const whole: number = read(5.5);
        const first: number = read(2);
        assert.ok(nclose(
            tow({ drawbar: 2, angle: first, curvature, distance: 3.5 }),
            whole,
            1e-9,
          ), `flow property at κ ${curvature} from ${start}°`);
        assert.ok(nclose(
            tow({
              drawbar: 2,
              angle: -start,
              curvature: -curvature,
              distance: 5.5,
            }),
            -whole,
            1e-12,
          ), `mirror at κ ${curvature} from ${start}°`);
        assert.ok(nclose(
            tow({
              drawbar: 6,
              angle: start,
              curvature: curvature / 3,
              distance: 16.5,
            }),
            whole,
            1e-9,
          ), `scale at κ ${curvature} from ${start}°`);
        assert.ok(tow({ drawbar: 2, angle: start, curvature, distance: 5.5 }) === whole, `bitwise repeat at κ ${curvature} from ${start}°`);
      }
  });
});

describe("AutoMovieEngineMotionVehicle.prepareTracked", (): void => {
  /**
   * `AutoMovieEngineMotionVehicle.prepareTracked` gives each belt the speed of the
   * ground under it, `v ∓ ω track / 2`, scaled by `1 / (1 − slip)`.
   *
   * Scenarios:
   *
   * 1. Straight ahead at 4 m/s both belts run at 4 m/s, and in reverse at −4 m/s.
   * 2. On a 10 m left bend at 5 m/s with a 2 m track the left belt runs at 4.5 m/s
   *    and the right at 5.5 m/s, their mean the speed and their difference over
   *    the track the yaw rate `v κ`; a right bend swaps them.
   * 3. Turning in place at 30 °/s with a 2 m track the belts run at ∓π/6 m/s,
   *    opposite, and `yaw` is not read while the hull moves.
   * 4. A slip of 0.2 runs both belts 1.25 times faster than the ground they lay.
   *
   * @evidence contracts/development/testing.md#behavioral-verification Reads belt speeds through the public owner on a straight, both bends, a turn in place and a slipping run; a wrong side, sign, track factor or slip scale is caught.
   * @evidence contracts/development/testing.md#independent-expectations Each expectation is worked by hand from the rigid hull's yaw rate and the belts' offsets.
   * @evidence contracts/development/common.md#meaningful-documentation Names the curves, speeds and slip checked.
   */
  test("`AutoMovieEngineMotionVehicle.prepareTracked` gives each belt the speed of the ground under it, `v ∓ ω track / 2`, scaled by `1 / (1 − slip)`", (): void => {
    const findings: string[] = [];
    const read = AutoMovieEngineMotionVehicle.prepareTracked({ track: 2 });
    const readWithSlip = AutoMovieEngineMotionVehicle.prepareTracked({
      track: 2,
      slip: 0.2,
    });
    function belts(
      got: AutoMovieEngineMotionVehicle.IBelts,
      left: number,
      right: number,
      what: string,
    ): void {
      if (!nclose(got.left, left, 1e-12) || !nclose(got.right, right, 1e-12))
        findings.push(`${what}: ${got.left}, ${got.right}, not ${left}, ${right}`);
    }

    // 1. Straight.
    belts(read({ curvature: 0, speed: 4 }), 4, 4, "straight");
    belts(read({ curvature: 0, speed: -4 }), -4, -4, "reverse");

    // 2. Bends.
    belts(read({ curvature: 0.1, speed: 5 }), 4.5, 5.5, "left bend");
    belts(read({ curvature: -0.1, speed: 5 }), 5.5, 4.5, "right bend");

    // 3. In place.
    belts(
      read({ curvature: 0, speed: 0, yaw: 30 }),
      -Math.PI / 6,
      Math.PI / 6,
      "in place",
    );
    belts(
      read({ curvature: 0.1, speed: 5, yaw: 90 }),
      4.5,
      5.5,
      "yaw unread while moving",
    );

    // 4. Slip.
    belts(
      readWithSlip({ curvature: 0.1, speed: 5 }),
      4.5 * 1.25,
      5.5 * 1.25,
      "slip",
    );

    assert.deepEqual(findings, [], "tracked findings");
  });
});
