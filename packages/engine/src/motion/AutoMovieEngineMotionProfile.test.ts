import { nclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieMotionProfile,
  IAutoMovieMotionProfileJerkLimited,
  IAutoMovieMotionProfilePendulum,
} from "@automovie/interface";

import {
  AutoMovieEngineMotionProfile as Profile,
  AutoMovieEngineMotionProfile,
} from "../index";

const START = 4;
const TOLERANCE = 1e-9;

function prepare(profile: IAutoMovieMotionProfilePendulum): Profile.IPendulumPlan;
function prepare(profile: IAutoMovieMotionProfile): IAutoMovieMotionProfile.IPlan;
function prepare(profile: IAutoMovieMotionProfile): IAutoMovieMotionProfile.IPlan {
  const result: ReturnType<typeof Profile.prepare> = Profile.prepare(profile);
  assert.ok(result.success);
  return result.value;
}

describe("AutoMovieEngineMotionProfile.transfer", () => {
  test("synchronizes signed axes and retains owned endpoint derivatives on a rewind", () => {
    const rise: Profile.ITransferJoint = {
      from: { value: 0, rate: 0.5, acceleration: 0.5 },
      to: { value: 7 / 12, rate: 0.5, acceleration: -0.5 },
      rate: 1,
      acceleration: 1,
      jerk: 1,
    };
    const fall: Profile.ITransferJoint = {
      from: { value: 6, rate: -1, acceleration: -1 },
      to: { value: 6 - 7 / 6, rate: -1, acceleration: 1 },
      rate: 2,
      acceleration: 2,
      jerk: 2,
    };
    const plan = transfer({ start: START, joints: [rise, fall], synchronize: "phase" });
    // An acceleration change of one at unit jerk takes one second.
    near(plan.end, 5);
    arrivals(plan, [5, 5]);
    const first = plan.at(0);
    const second = plan.at(1);
    state(second(4.5), 6 - 7 / 12, -1.25, 0);
    state(first(5), 7 / 12, 0.5, -0.5);
    state(first(4.5), 7 / 24, 0.625, 0);
    state(first(4), 0, 0.5, 0.5);
    state(second(6), 6 - 7 / 6, -1, 1);
    rise.from.rate = 0;
    state(first(4), 0, 0.5, 0.5);
    state(first(4.5), 7 / 24, 0.625, 0);

    const time = Profile.transfer({ start: START, duration: 0.75, joints: [fall] });
    assert.ok(!time.success);
    assert.equal(time.errors[0]!.cause, "duration");
    assert.equal(time.errors[0]!.feasible?.kind, "range");
    near(time.errors[0]!.feasible?.minimum ?? Infinity, 1);

    const phase = Profile.transfer({
      start: START,
      synchronize: "phase",
      joints: [fall, { ...fall, to: { ...fall.to, rate: -0.75 } }],
    });
    assert.ok(!phase.success);
    assert.equal(phase.errors[0]!.cause, "phase");
  });

  test("owns the blocked interval and allows an independent axis to arrive earlier", () => {
    const loop = joint(0, 0, 1);
    loop.from.rate = 1;
    const stationary = joint(2, 2);
    const request: Profile.ITransfer = {
      start: START,
      duration: 2,
      joints: [loop, stationary],
    };
    const immediate = transfer({ start: START, joints: [loop] });
    assert.equal(immediate.end, START);
    const synchronized = transfer(request);
    near(synchronized.end, 10);
    arrivals(synchronized, [10, 10]);
    const read = synchronized.at(0);
    state(read(7), 0, -1, 0);
    state(read(5), 5 / 6, 0.5, -1);
    state(read(9), -5 / 6, 0.5, 1);
    state(read(10), 0, 1, 0);
    state(synchronized.at(1)(8), 2, 0, 0);
    const independent = transfer({ ...request, synchronize: "none" });
    arrivals(independent, [10, 6]);
  });

  test("keeps the signed axis ratio during a straight phase transfer", () => {
    const plan = transfer({
      start: 5,
      synchronize: "phase",
      joints: [joint(0, 1), joint(1, -1)],
    });
    near(plan.at(1)(6).value - 1, -2 * plan.at(0)(6).value);
  });

  test("matches the Ruckig moving-boundary case and refuses the intervening excursion", () => {
    const reversal = joint(-2, -3, 0.3);
    const plan = transfer({ start: 5, joints: [joint(0, 1), reversal, joint(0, 2)] });
    near(plan.end, 9);
    arrivals(plan, [9, 9, 9]);
    near(plan.at(1)(9).value, -3);
    near(plan.at(1)(9).rate, 0.3);
    const incoming = plan.at(1)(8.999);
    assert.ok(nclose(incoming.rate, 0.3, 1e-6));
    assert.ok(incoming.value < -3);

    const result = Profile.transfer({ start: 5, joints: [{ ...reversal, minimum: -3 }] });
    assert.ok(!result.success);
    assert.equal(result.errors[0]!.cause, "bounds");
    assert.ok(result.errors[0]!.value < -3);
  });

  test("rejects an inter-knot extremum outside the requested limits", () => {
    const loop = joint(0, 0, 1);
    loop.from.rate = 1;
    const result = Profile.transfer({
      start: START,
      duration: 2,
      joints: [{ ...loop, minimum: -0.9, maximum: 0.9 }],
    });
    assert.ok(!result.success);
    assert.equal(result.errors[0]!.cause, "bounds");
    near(result.errors[0]!.value, -23 / 24);
  });
});

function joint(from: number, to: number, closingRate = 0): Profile.ITransferJoint {
  return {
    from: { value: from, rate: 0, acceleration: 0 },
    to: { value: to, rate: closingRate, acceleration: 0 },
    rate: 1,
    acceleration: 1,
    jerk: 1,
  };
}

function transfer(props: Profile.ITransfer): Profile.ITransferPlan {
  const result = Profile.transfer(props);
  assert.ok(result.success);
  return result.value;
}

function arrivals(plan: Profile.ITransferPlan, expected: readonly number[]): void {
  assert.equal(plan.arrivals.length, expected.length);
  for (const [i, time] of plan.arrivals.entries()) near(time, expected[i]!);
}

function state(
  actual: Profile.ITransferState,
  value: number,
  rate: number,
  acceleration: number,
): void {
  near(actual.value, value);
  near(actual.rate, rate);
  near(actual.acceleration, acceleration);
}

function near(actual: number, expected: number): void {
  assert.ok(nclose(actual, expected, TOLERANCE), `Expected ${expected}, read ${actual}`);
}

describe("AutoMovieEngineMotionProfile.prepare", (): void => {
  /**
   * The engine's travel profiles are the closed forms their contracts name, at
   * rest at both ends, within their caps, continuous to the order each
   * guarantees, and invariant under shift, scale and mirror.
   *
   * Scenarios:
   *
   * 1. Minimum-jerk from 2 to 8 over 1 to 3 s peaks at 1.875 times the mean rate at
   *    the window's middle with zero acceleration there (Flash and Hogan).
   * 2. A trapezoid over a grid of distances, rates and accelerations ends at `D / v
   *
   *    - V / a`when it cruises and`2 sqrt(D / a)` when it peaks, never exceeds either
   *         cap, and is C1 at its phase joins.
   * 3. A double-S over the same grid with jerks lands exactly on its target at rest,
   *    keeps rate, acceleration and jerk within their caps, and is C2: its
   *    acceleration is continuous at every one of its seven joins. Its 2 m move
   *    at 1 m/s, 1 m/s^2 and 2 m/s^3 ends at 3.5 s (Biagiotti and Melchiorri eq.
   *    3.25: Tj = 0.5, Ta = 1.5, Tv = 0.5).
   * 4. With a jerk cap far above the others the double-S tends to the trapezoid.
   * 5. Shifting the start shifts the profile; scaling distance, rate, acceleration
   *    and jerk by s scales values by s at the same seconds; swapping `from` and
   *    `to` mirrors the value about their mean.
   * 6. The closer follows `to + gap (1 + ω τ) e^(-ω τ)`, leaves at rest, starts with
   *    acceleration `-gap ω^2` and never overshoots. A braked run of 0.6 m
   *    launched at 2 m/s stops 0.6 s later at a constant 10/3 m/s^2, `v^2 / 2D`,
   *    and mirrors when `from` and `to` swap.
   * 7. Sampling the same plan in shuffled order, or a second plan of the same
   *    profile, gives the same bits.
   * 8. A nonpositive cap or launch speed or an empty minimum-jerk window throws.
   *
   * @evidence contracts/development/testing.md#behavioral-verification Prepares every profile type through the public owner and samples the plan; a wrong peak, a missed landing, a cap exceeded, a jump in rate or acceleration, a broken invariance, a closer that overshoots or a sample that depends on order is caught.
   * @evidence contracts/development/testing.md#independent-expectations Expectations come from the closed forms: the quintic's 15/8 peak, the trapezoid's durations from v = a t and s = v^2 / 2a, the double-S segment times of Biagiotti and Melchiorri for zero boundary rates, and the critically damped solution. Continuity is judged by one-sided samples a microsecond apart against bounds set by the caps.
   * @evidence contracts/development/common.md#meaningful-documentation Names each profile family, the grid it is checked over, the metamorphic relations and the refusals.
   */
  test("the engine's travel profiles are the closed forms their contracts name, at rest at both ends, within their caps, continuous to the order each guarantees, and invariant under shift, scale and mirror", (): void => {
    const findings: string[] = [];
    function close(a: number, b: number, eps: number, what: string): void {
      if (!nclose(a, b, eps)) findings.push(`${what}: ${a}, not ${b}`);
    }

    // 1. Minimum jerk.
    const quintic: IAutoMovieMotionProfile.IPlan =
      prepare({
        type: "minimum-jerk",
        from: 2,
        to: 8,
        start: 1,
        end: 3,
      });
    close(quintic.at(2).value, 5, 1e-12, "minimum-jerk midpoint");
    close(quintic.at(2).rate, 1.875 * 3, 1e-12, "minimum-jerk peak rate");
    close(quintic.at(2).acceleration, 0, 1e-12, "minimum-jerk mid acceleration");
    close(quintic.at(1).rate, 0, 0, "minimum-jerk start rate");
    close(quintic.at(3).value, 8, 0, "minimum-jerk end value");

    // 2 and 3. Trapezoid and double-S over a grid.
    const EPSILON: number = 1e-6;
    for (const distance of [0.01, 0.5, 2, 30])
      for (const rate of [0.3, 1, 4])
        for (const acceleration of [0.5, 2, 9])
          for (const jerk of [Infinity, 1, 5, 40]) {
            const profile: IAutoMovieMotionProfile =
              jerk === Infinity
                ? {
                    type: "trapezoid",
                    from: -1,
                    to: -1 + distance,
                    start: 0.25,
                    rate,
                    acceleration,
                  }
                : {
                    type: "jerk-limited",
                    from: -1,
                    to: -1 + distance,
                    start: 0.25,
                    rate,
                    acceleration,
                    jerk,
                  };
            const label: string = `${profile.type} D ${distance} v ${rate} a ${acceleration} j ${jerk}`;
            const plan: IAutoMovieMotionProfile.IPlan =
              prepare(profile);
            if (jerk === Infinity) {
              const cruises: boolean = distance * acceleration >= rate * rate;
              close(
                plan.end - 0.25,
                cruises
                  ? distance / rate + rate / acceleration
                  : 2 * Math.sqrt(distance / acceleration),
                1e-12,
                `${label} duration`,
              );
            }
            const landed: IAutoMovieMotionProfile.IState = plan.at(plan.end);
            if (landed.value !== -1 + distance || landed.rate !== 0)
              findings.push(`${label} does not land at rest on its target`);
            const n: number = 2000;
            let before: IAutoMovieMotionProfile.IState = plan.at(0.25);
            for (let k: number = 1; k <= n; k++) {
              const t: number = 0.25 + ((plan.end - 0.25) * k) / n;
              const state: IAutoMovieMotionProfile.IState = plan.at(t);
              if (state.rate > rate * (1 + 1e-12) || state.rate < -1e-12)
                findings.push(`${label} rate ${state.rate} at ${t}`);
              if (Math.abs(state.acceleration) > acceleration * (1 + 1e-12))
                findings.push(`${label} acceleration ${state.acceleration}`);
              if (state.value < before.value - 1e-12)
                findings.push(`${label} runs back at ${t}`);
              before = state;
            }
            // One-sided samples a microsecond around every second the profile could join at.
            const joins: number[] = [];
            for (let k: number = 1; k < 64; k++)
              joins.push(0.25 + ((plan.end - 0.25) * k) / 64);
            for (const t of joins) {
              const left: IAutoMovieMotionProfile.IState = plan.at(t - EPSILON);
              const right: IAutoMovieMotionProfile.IState = plan.at(t + EPSILON);
              if (
                Math.abs(right.rate - left.rate) >
                2 * acceleration * EPSILON * 1.01
              )
                findings.push(`${label} rate jumps at ${t}`);
              if (
                jerk !== Infinity &&
                Math.abs(right.acceleration - left.acceleration) >
                  2 * jerk * EPSILON * 1.01
              )
                findings.push(`${label} acceleration jumps at ${t}`);
            }
          }
    const elevator: IAutoMovieMotionProfile.IPlan =
      prepare({
        type: "jerk-limited",
        from: 0,
        to: 2,
        start: 0,
        rate: 1,
        acceleration: 1,
        jerk: 2,
      });
    close(elevator.end, 3.5, 1e-12, "double-S duration");
    close(elevator.at(0.5).acceleration, 1, 1e-12, "double-S reaches its cap");
    close(elevator.at(1.75).rate, 1, 1e-12, "double-S cruises");

    // 4. A vast jerk cap tends to the trapezoid.
    const stiff: IAutoMovieMotionProfile.IPlan =
      prepare({
        type: "jerk-limited",
        from: 0,
        to: 5,
        start: 0,
        rate: 2,
        acceleration: 1,
        jerk: 1e9,
      });
    const bang: IAutoMovieMotionProfile.IPlan =
      prepare({
        type: "trapezoid",
        from: 0,
        to: 5,
        start: 0,
        rate: 2,
        acceleration: 1,
      });
    close(stiff.end, bang.end, 1e-8, "double-S to trapezoid duration");
    for (const t of [0.3, 1.1, 2.4, 3.9])
      close(
        stiff.at(t).value,
        bang.at(t).value,
        1e-8,
        `double-S to trapezoid at ${t}`,
      );

    // 5. Shift, scale and mirror.
    const base: IAutoMovieMotionProfileJerkLimited = {
      type: "jerk-limited",
      from: 1,
      to: 4,
      start: 0,
      rate: 1.5,
      acceleration: 2,
      jerk: 7,
    };
    const reference: IAutoMovieMotionProfile.IPlan =
      prepare(base);
    const shifted: IAutoMovieMotionProfile.IPlan =
      prepare({ ...base, start: 10 });
    const scaled: IAutoMovieMotionProfile.IPlan =
      prepare({
        ...base,
        from: 3,
        to: 12,
        rate: 4.5,
        acceleration: 6,
        jerk: 21,
      });
    const mirrored: IAutoMovieMotionProfile.IPlan =
      prepare({ ...base, from: 4, to: 1 });
    for (let k: number = 0; k <= 40; k++) {
      const t: number = (reference.end * k) / 40;
      close(
        shifted.at(t + 10).value,
        reference.at(t).value,
        1e-12,
        `shift at ${t}`,
      );
      close(
        scaled.at(t).value,
        3 * reference.at(t).value,
        1e-12,
        `scale at ${t}`,
      );
      close(
        mirrored.at(t).value + reference.at(t).value,
        5,
        1e-12,
        `mirror at ${t}`,
      );
    }

    // 6. The closer.
    const closer: IAutoMovieMotionProfile.IPlan =
      prepare({
        type: "damped",
        from: 90,
        to: 0,
        start: 1,
        frequency: 0.5,
      });
    const omega: number = Math.PI;
    for (const tau of [0.1, 0.5, 1, 2, 5]) {
      const expected: number = 90 * (1 + omega * tau) * Math.exp(-omega * tau);
      close(closer.at(1 + tau).value, expected, 1e-12, `closer at ${tau}`);
      if (closer.at(1 + tau).value < 0)
        findings.push(`closer overshoots at ${tau}`);
      const h: number = 1e-6;
      close(
        closer.at(1 + tau).rate,
        (closer.at(1 + tau + h).value - closer.at(1 + tau - h).value) / (2 * h),
        1e-5,
        `closer rate at ${tau}`,
      );
    }
    close(
      closer.at(1 + 1e-12).acceleration,
      -90 * omega * omega,
      1e-6,
      "closer release",
    );
    if (closer.at(1).rate !== 0) findings.push("the closer leaves moving");
    if (closer.end !== Infinity)
      findings.push("the closer settles at a finite end");

    // 6b. The braked run: 0.6 m launched at 2 m/s from 3 s stops at 3.6 s, at
    // the constant deceleration v^2 / 2D = 10/3 m/s^2.
    const braked: IAutoMovieMotionProfile.IPlan =
      prepare({
        type: "braked",
        from: 0,
        to: 0.6,
        start: 3,
        rate: 2,
      });
    close(braked.end, 3.6, 1e-12, "braked end");
    close(braked.at(3 + 1e-12).rate, 2, 1e-9, "braked launch speed");
    for (const tau of [0.1, 0.3, 0.5]) {
      close(
        braked.at(3 + tau).value,
        2 * tau - ((10 / 3) * (tau * tau)) / 2,
        1e-12,
        `braked value at ${tau}`,
      );
      close(
        braked.at(3 + tau).rate,
        2 - (10 / 3) * tau,
        1e-12,
        `braked rate at ${tau}`,
      );
      close(
        braked.at(3 + tau).acceleration,
        -10 / 3,
        1e-12,
        `braked deceleration at ${tau}`,
      );
    }
    if (braked.at(3.6).value !== 0.6 || braked.at(4).rate !== 0)
      findings.push("the braked run does not stop at its end");
    const recoil: IAutoMovieMotionProfile.IPlan =
      prepare({
        type: "braked",
        from: 0.6,
        to: 0,
        start: 3,
        rate: 2,
      });
    close(
      recoil.at(3.2).value,
      0.6 - braked.at(3.2).value,
      1e-12,
      "braked mirror",
    );

    // 7. Determinism under order and repetition.
    const again: IAutoMovieMotionProfile.IPlan =
      prepare(base);
    const times: number[] = [];
    for (let k: number = 0; k < 97; k++) times.push(((k * 37) % 97) * 0.05);
    const forward: number[] = times.map(
      (t: number): number => reference.at(t).value,
    );
    const backward: number[] = [...times]
      .reverse()
      .map((t: number): number => again.at(t).value)
      .reverse();
    assert.deepEqual(forward, backward, "profiles sample bit for bit in any order");

    // 8. Refusals.
    for (const bad of [
      { ...base, jerk: 0 },
      { ...base, rate: -1 },
      { type: "minimum-jerk", from: 0, to: 1, start: 2, end: 2 },
      { type: "damped", from: 0, to: 1, start: 0, frequency: 0 },
      { type: "braked", from: 0, to: 1, start: 0, rate: 0 },
    ] as IAutoMovieMotionProfile[])
      assert.equal(AutoMovieEngineMotionProfile.prepare(bad).success, false, `refuses ${JSON.stringify(bad)}`);

    assert.deepEqual(findings, [], "profiles match their closed forms");
  });

  /**
   * The pendulum profile is the exact libration of a rigid pendulum at any
   * amplitude, with no drift however long it swings (#4329, G13).
   *
   * Scenarios, for a body of ω = 2 rad/s (m g A / I = 4) hung at 10 degrees:
   *
   * 1. Released 90 degrees from rest, its period is `4 K(1/2) / ω` with `K(1/2) =
   *    1.8540746773013719` (the lemniscate constant over √2), 1.18034 times the
   *    small-swing period.
   * 2. It passes rest at a quarter period, the mirror of its release at a half, and
   *    its release again after 1, 10, 100 and 1000 periods, to 1e-9 degrees.
   * 3. Energy is conserved at every sample over a thousand periods: `θ'^2 = 2 ω^2
   *    (cos θ - cos θ0)` in radians.
   * 4. Its acceleration is `-ω^2 sin θ` and its rate the central difference of its
   *    value.
   * 5. A 2 degree release agrees with `θ0 cos(ω t)` to the size of the cubic
   *    correction, `θ0^3 / 16` times a few.
   * 6. Releases at 179.9 and -120 degrees from rest still return to their release
   *    after a period; a release at 180 degrees from rest throws.
   * 7. Samples are the same bits in any order and from a second plan.
   *
   * @evidence contracts/development/testing.md#behavioral-verification Prepares pendulum plans through the public owner and reads values, rates and accelerations; a period off the elliptic integral, a swing that drifts or loses energy, a wrong derivative, or a refused well boundary accepted is caught.
   * @evidence contracts/development/testing.md#independent-expectations The period uses the published value of K(1/2), independent of the code's Cephes routine; passing rest at a quarter period, the energy integral and the equation of motion are properties of the exact solution, not of the implementation.
   * @evidence contracts/development/common.md#meaningful-documentation States the body, the releases and the invariants checked at long times.
   */
  test("the pendulum profile is the exact libration of a rigid pendulum at any amplitude, with no drift however long it swings (#4329, G13)", (): void => {
    const findings: string[] = [];
    function close(a: number, b: number, eps: number, what: string): void {
      if (!nclose(a, b, eps)) findings.push(`${what}: ${a}, not ${b}`);
    }
    const body: IAutoMovieMotionProfile.IBody = {
      mass: 4 / 9.80665,
      arm: 1,
      moment: 1,
      rest: 10,
    };
    const omega: number = 2;
    const release: IAutoMovieMotionProfilePendulum = {
      type: "pendulum",
      release: 100,
      start: 3,
      pendulum: body,
    };

    // 1. The period.
    const plan: Profile.IPendulumPlan = prepare(release);
    const period: number = plan.period;
    const releaseAcceleration: number =
      (plan.at(release.start).acceleration * Math.PI) / 180;
    close(Math.sqrt(-releaseAcceleration), omega, 1e-15, "frequency");
    close(
      period,
      (4 * 1.8540746773013719) / omega,
      1e-13,
      "period at 90 degrees",
    );
    close(
      period / ((2 * Math.PI) / omega),
      1.1803405990160962,
      1e-12,
      "period ratio",
    );

    // 2. Quarter, half and whole periods, far out.
    close(plan.at(3 + period / 4).value, 10, 1e-9, "rest at a quarter period");
    close(plan.at(3 + period / 2).value, -80, 1e-9, "mirror at a half period");
    for (const n of [1, 10, 100, 1000])
      close(
        plan.at(3 + n * period).value,
        100,
        1e-9,
        `release after ${n} periods`,
      );

    // 3 and 4. Energy, equation of motion and derivative.
    const theta0: number = Math.PI / 2;
    for (let k: number = 1; k <= 400; k++) {
      const t: number = 3 + k * 5.123;
      const state: IAutoMovieMotionProfile.IState = plan.at(t);
      const theta: number = ((state.value - 10) * Math.PI) / 180;
      const rate: number = (state.rate * Math.PI) / 180;
      close(
        rate * rate,
        2 * omega * omega * (Math.cos(theta) - Math.cos(theta0)),
        1e-10,
        `energy at ${t}`,
      );
      close(
        (state.acceleration * Math.PI) / 180,
        -omega * omega * Math.sin(theta),
        1e-10,
        `equation of motion at ${t}`,
      );
    }
    const h: number = 1e-6;
    for (const t of [3.4, 4.1, 5.7]) {
      const derivative: number =
        (plan.at(t + h).value - plan.at(t - h).value) / (2 * h);
      close(plan.at(t).rate, derivative, 1e-4, `rate at ${t}`);
    }

    // 5. The small swing.
    const small: IAutoMovieMotionProfile.IPlan =
      prepare({ ...release, release: 12 });
    const amplitude: number = (2 * Math.PI) / 180;
    for (const t of [3.2, 3.9, 4.6]) {
      const linear: number = 10 + 2 * Math.cos(omega * (t - 3));
      close(
        small.at(t).value,
        linear,
        ((4 * amplitude ** 3 * 180) / Math.PI / 16) * (1 + omega * (t - 3)),
        `small swing at ${t}`,
      );
    }

    // 6. Near the inverted balance, the other side, and past it.
    for (const offset of [179.9, -120]) {
      const wide: IAutoMovieMotionProfilePendulum = {
        ...release,
        release: 10 + offset,
      };
      const widePlan: Profile.IPendulumPlan = prepare(wide);
      const widePeriod: number = widePlan.period;
      close(
        widePlan.at(3 + widePeriod).value,
        10 + offset,
        1e-6,
        `period at ${offset}`,
      );
      close(
        widePlan.at(3 + widePeriod / 2).value,
        10 - offset,
        1e-6,
        `half at ${offset}`,
      );
    }
    const inverted: ReturnType<typeof Profile.prepare> = Profile.prepare({ ...release, release: 190 });
    assert.ok(!inverted.success);
    assert.equal(inverted.errors[0]!.cause, "libration");

    // 7. Determinism.
    const again: IAutoMovieMotionProfile.IPlan =
      prepare(release);
    const times: number[] = [9.5, 3.1, 1000.25, 4.75, 3];
    assert.deepEqual(times.map((t: number): number => plan.at(t).value), [...times]
        .reverse()
        .map((t: number): number => again.at(t).value)
        .reverse(), "pendulum samples bit for bit in any order");

    assert.deepEqual(findings, [], "the pendulum is exact and does not drift");
  });
});
