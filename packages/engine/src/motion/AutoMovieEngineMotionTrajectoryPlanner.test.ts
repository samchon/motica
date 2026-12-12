import { nclose, vclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieMotionTrajectory,
  IAutoMovieQuaternion,
  IAutoMovieVector3,
} from "@automovie/interface";

import {
  AutoMovieEngineMotionTrajectoryPlanner,
  AutoMovieEngineQuaternion,
} from "../index";

/* Plan a trajectory, failing the case on refusal. */
function plan(
  trajectory: IAutoMovieMotionTrajectory.ITrajectory,
): IAutoMovieMotionTrajectory.IPlan {
  const result: IAutoMovieMotionTrajectory.IResult =
    AutoMovieEngineMotionTrajectoryPlanner.plan(trajectory);
  if (!result.success)
    throw new Error(`the trajectory is refused: ${result.errors[0]!.path}: ${result.errors[0]!.reason}`);
  return result.value;
}

describe("AutoMovieEngineMotionTrajectoryPlanner.plan", (): void => {
  test("collects independent authored trajectory constraints", (): void => {
    const result = AutoMovieEngineMotionTrajectoryPlanner.plan({
      start: { x: 0, z: 0, heading: 0 },
      legs: [{ kind: "turn", radius: -1, angle: 0 }],
      cruise: 0,
      acceleration: -1,
    });
    assert.ok(!result.success);
    assert.deepEqual(result.errors.map(({ path }) => path), [
      "$input.trajectory.cruise",
      "$input.trajectory.acceleration",
      "$input.trajectory.legs[0]",
      "$input.trajectory.legs[0].angle",
    ]);
  });

  /**
   * The engine trajectory lays clothoids exactly, keeps curvature continuous where a
   * transition asks, and publishes the jumps that remain (#4329, K6 and G12).
   *
   * Scenarios:
   *
   * 1. Failing before G12: a 10 m straight into a 90 degree left turn of radius 8 m
   *    steps from 0 to 1/8 1/m at the join, and the plan publishes that step.
   * 2. With a 4 m transition the same trajectory has no step; one-sided samples 1 mm
   *    apart around every second differ in curvature by no more than the
   *    easement's rate over 2 mm; `|dκ/ds|` stays within `(1/8) / 4`; the legs
   *    keep their lengths and the trajectory its 90 degree heading change.
   * 3. A clothoid from straight to 1/10 1/m over 20 m ends where the Fresnel
   *    integrals put it, `A (S(L/A), C(L/A))` with `A = sqrt(π R L)`, summed by
   *    their power series, facing `L / 2R` radians round.
   * 4. Translating the start translates every placement, and mirroring every turn
   *    mirrors X about the start line.
   * 5. Knots strictly increase from the start to the end; states read in shuffled
   *    order give the same bits.
   * 6. A transition longer than a leg can give is refused with the longest that
   *    fits; a timed trajectory reports the knots where its cubic pieces meet with
   *    different curvature.
   *
   * @evidence contracts/development/testing.md#behavioral-verification Plans trajectories through the public owner and samples their states; a curvature jump left by a transition, a step not published, a clothoid misplaced, a heading or length changed by easing, a broken symmetry or an order-dependent read is caught.
   * @evidence contracts/development/testing.md#independent-expectations The clothoid's end is computed from the Fresnel power series (DLMF 7.6.4 and 7.6.6), independent of the code's quadrature; the step size, the easement rate and the preserved heading follow from the trajectory's numbers by hand.
   * @evidence contracts/development/common.md#meaningful-documentation Names each trajectory, the failing-before case for G12 and the invariants checked after easing.
   */
  test("the engine trajectory lays clothoids exactly, keeps curvature continuous where a transition asks, and publishes the jumps that remain (#4329, K6 and G12)", (): void => {
    const findings: string[] = [];
    function close(a: number, b: number, eps: number, what: string): void {
      if (!nclose(a, b, eps)) findings.push(`${what}: ${a}, not ${b}`);
    }
    function plan(
      trajectory: IAutoMovieMotionTrajectory.ITrajectory,
    ): IAutoMovieMotionTrajectory.IPlan {
      const result: IAutoMovieMotionTrajectory.IResult =
        AutoMovieEngineMotionTrajectoryPlanner.plan(trajectory);
      if (!result.success) throw new Error(`${result.errors[0]!.path}: ${result.errors[0]!.reason}`);
      return result.value;
    }
    function heading(state: IAutoMovieMotionTrajectory.IState): number {
      const q: IAutoMovieQuaternion = state.placement.rotation;
      return (2 * Math.atan2(q.y, q.w) * 180) / Math.PI;
    }
    const trajectory: IAutoMovieMotionTrajectory.ITrajectory = {
      start: { x: 0, z: 0, heading: 0 },
      legs: [
        { kind: "straight", length: 10 },
        { kind: "turn", radius: 8, angle: 90 },
        { kind: "straight", length: 10 },
      ],
      cruise: 3,
      acceleration: 1,
      deceleration: 1,
    };

    // 1. The step G12 names.
    const stepped: IAutoMovieMotionTrajectory.IPlan = plan(trajectory);
    if (stepped.steps.length !== 2)
      findings.push(`${stepped.steps.length} steps, not 2`);
    else {
      close(stepped.steps[0]!.before, 0, 0, "step before");
      close(stepped.steps[0]!.after, 1 / 8, 0, "step after");
      close(stepped.steps[0]!.distance, 10, 0, "step distance");
    }
    const join: number = stepped.when(10);
    close(
      stepped.at(join + 1e-6).curvature - stepped.at(join - 1e-6).curvature,
      1 / 8,
      0,
      "an uneased join steps the curvature",
    );

    // 2. The transition.
    const eased: IAutoMovieMotionTrajectory.IPlan = plan({
      ...trajectory,
      transition: 4,
    });
    if (eased.steps.length !== 0) findings.push("an eased trajectory still steps");
    close(eased.length, stepped.length, 1e-12, "easing keeps the length");
    for (const [k, span] of eased.legSpans.entries())
      close(
        span.span,
        stepped.legSpans[k]!.span,
        1e-12,
        `leg ${k} keeps its length`,
      );
    close(
      heading(eased.at(eased.end)),
      heading(stepped.at(stepped.end)),
      1e-9,
      "easing keeps the heading change",
    );
    const bound: number = 1 / 8 / 4;
    for (let k: number = 1; k < 400; k++) {
      const t: number = (eased.end * k) / 400;
      const left: IAutoMovieMotionTrajectory.IState = eased.at(t - 1e-3 / 3);
      const right: IAutoMovieMotionTrajectory.IState = eased.at(t + 1e-3 / 3);
      const travelled: number = right.distance - left.distance;
      if (
        Math.abs(right.curvature - left.curvature) >
        bound * travelled * 1.001 + 1e-15
      )
        findings.push(`curvature jumps at ${t} s`);
      if (Math.abs(eased.at(t).curvatureRate) > bound * (1 + 1e-12))
        findings.push(`curvature turns too fast at ${t} s`);
    }
    if (eased.easements.length !== 4)
      findings.push(`${eased.easements.length} easements, not 4`);

    // 3. A clothoid against the Fresnel series.
    const R: number = 10;
    const L: number = 20;
    const spiral: IAutoMovieMotionTrajectory.IPlan = plan({
      start: { x: 0, z: 0, heading: 0 },
      legs: [{ kind: "clothoid", length: L, curvature: 1 / R }],
      cruise: 2,
      startSpeed: 2,
      endSpeed: 2,
    });
    const A: number = Math.sqrt(Math.PI * R * L);
    function fresnel(t: number): { C: number; S: number } {
      let C: number = 0;
      let S: number = 0;
      let factorial: number = 1;
      for (let n: number = 0; n < 30; n++) {
        // (π/2)^m t^(2m+1) / (m! (2m+1)), alternating in pairs, m = 2n for C and 2n + 1 for S.
        const m: number = 2 * n;
        factorial *= n === 0 ? 1 : (m - 1) * m;
        C +=
          ((-1) ** n * (Math.PI / 2) ** m * t ** (2 * m + 1)) /
          (factorial * (2 * m + 1));
        S +=
          ((-1) ** n * (Math.PI / 2) ** (m + 1) * t ** (2 * m + 3)) /
          (factorial * (m + 1) * (2 * m + 3));
      }
      return { C, S };
    }
    const { C, S }: { C: number; S: number } = fresnel(L / A);
    const end: IAutoMovieMotionTrajectory.IState = spiral.at(spiral.end);
    close(end.placement.translation.x, A * S, 1e-12, "clothoid end X");
    close(end.placement.translation.z, A * C, 1e-12, "clothoid end Z");
    close(
      heading(end),
      ((L / (2 * R)) * 180) / Math.PI,
      1e-10,
      "clothoid end heading",
    );
    close(end.curvature, 1 / R, 1e-15, "clothoid end curvature");
    close(
      spiral.at(spiral.end / 2).curvatureRate,
      1 / (R * L),
      1e-15,
      "clothoid rate",
    );

    // 4. Translation and mirror.
    const moved: IAutoMovieMotionTrajectory.IPlan = plan({
      ...trajectory,
      transition: 4,
      start: { x: 5, z: -3, heading: 0 },
    });
    const mirror: IAutoMovieMotionTrajectory.IPlan = plan({
      ...trajectory,
      transition: 4,
      legs: [
        { kind: "straight", length: 10 },
        { kind: "turn", radius: 8, angle: -90 },
        { kind: "straight", length: 10 },
      ],
    });
    for (let k: number = 0; k <= 30; k++) {
      const t: number = (eased.end * k) / 30;
      const a: IAutoMovieVector3 = eased.at(t).placement.translation;
      const b: IAutoMovieVector3 = moved.at(t).placement.translation;
      const c: IAutoMovieVector3 = mirror.at(t).placement.translation;
      close(b.x - a.x, 5, 1e-12, `translated X at ${t}`);
      close(b.z - a.z, -3, 1e-12, `translated Z at ${t}`);
      close(c.x, -a.x, 1e-12, `mirrored X at ${t}`);
      close(c.z, a.z, 1e-12, `mirrored Z at ${t}`);
      close(
        mirror.at(t).curvature,
        -eased.at(t).curvature,
        0,
        `mirrored curvature at ${t}`,
      );
    }

    // 5. Knots and determinism.
    for (const p of [stepped, eased, spiral]) {
      if (p.knots[0] !== 0 || p.knots[p.knots.length - 1] !== p.end)
        findings.push("knots do not span the trajectory");
      for (let k: number = 1; k < p.knots.length; k++)
        if (!(p.knots[k]! > p.knots[k - 1]!))
          findings.push("knots do not increase");
    }
    const times: number[] = [7.7, 0.4, 12.9, 3.3, 9.1];
    assert.deepEqual(
      times.map((t: number): IAutoMovieMotionTrajectory.IState => eased.at(t)),
      [...times]
        .reverse()
        .map((t: number): IAutoMovieMotionTrajectory.IState => eased.at(t))
        .reverse(),
      "trajectory states read bit for bit in any order",
    );

    // 6. Refusal and timed steps.
    const refused: IAutoMovieMotionTrajectory.IResult =
      AutoMovieEngineMotionTrajectoryPlanner.plan({
        ...trajectory,
        legs: [
          { kind: "straight", length: 1 },
          { kind: "turn", radius: 8, angle: 90 },
        ],
        transition: 4,
      });
    if (refused.success || refused.errors[0]!.path !== "$input.trajectory.transition")
      findings.push("a transition longer than a leg was planned");
    else
      close(refused.errors[0]!.feasible!.maximum!, 2, 0, "the longest transition that fits");
    const timed: IAutoMovieMotionTrajectory.IResult =
      AutoMovieEngineMotionTrajectoryPlanner.timed([
        { time: 0, x: 0, z: 0 },
        { time: 1, x: 0, z: 2 },
        { time: 2, x: 2, z: 3 },
        { time: 3, x: 5, z: 3 },
      ]);
    if (!timed.success) findings.push("the timed trajectory was refused");
    else {
      if (timed.value.steps.length === 0)
        findings.push("a timed trajectory hides its knot steps");
      for (const step of timed.value.steps)
        if (step.before === step.after)
          findings.push(`a step at ${step.time} s does not step`);
    }

    assert.deepEqual(
      findings,
      [],
      "trajectories lay and ease as their contract states",
    );
  });

  /**
   * A trajectory's jerk cap ramps every change of acceleration over the window its
   * greatest step asks, by averaging the trapezoid profile over that window, so
   * acceleration is continuous and every distance kept.
   *
   * Scenarios, for a 40 m trajectory from rest with acceleration 2, braking 3, cruise
   * 6 m/s and a jerk cap of 6 m/s³, so the window is `τ = 3 / 6` s:
   *
   * 1. Over the first window the acceleration rises linearly, `2 (t − t0) / τ`, with
   *    the state's jerk `2 / τ`, and afterwards holds at 2 with no jerk until the
   *    next step; the uncapped trajectory reports no jerk.
   * 2. Acceleration never jumps: across every millisecond it changes by at most the
   *    cap's `6 × 0.001` m/s², and the jerk read by central differences of the
   *    speed stays within the cap.
   * 3. The entity sets off at the trajectory's start, covers the same 40 m and comes to
   *    rest `τ` after the trapezoid would; the `stop` instant is there and the
   *    plan publishes no constant-acceleration profile.
   * 4. A turn's start instant is the second the averaged motion reaches the turn.
   * 5. A start or end in motion, a non-positive cap and a pause shorter than the
   *    window are refused at their fields.
   * 6. Without a cap the plan is the trapezoid's.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Names the trajectory, the cap and window and the six behaviours: the first ramp, continuity under the cap, start, distance and arrival, a mapped instant, the refusals and the uncapped default.
   * @evidence contracts/development/testing.md#behavioral-verification Plans real trajectories through `AutoMovieEngineMotionTrajectoryPlanner.plan` and reads only their states, instants and refusals.
   * @evidence contracts/development/testing.md#independent-expectations The ramp `2 (t − t0) / τ`, the window `3 / 6` s, the arrival `τ` late and the jerk bound come from the filter's closed form; a stepped acceleration, a lost distance or an early arrival fails them.
   */
  test("a trajectory's jerk cap ramps every change of acceleration over the window its greatest step asks, by averaging the trapezoid profile over that window, so acceleration is continuous and every distance kept", (): void => {
    const base: IAutoMovieMotionTrajectory.ITrajectory = {
      start: { x: 0, z: 0, heading: 0 },
      legs: [
        { kind: "straight", length: 15 },
        { kind: "turn", radius: 20, angle: 40 },
        { kind: "straight", length: 40 - 15 - (20 * 40 * Math.PI) / 180 },
      ],
      cruise: 6,
      acceleration: 2,
      deceleration: 3,
      time: 1,
      transition: 4,
    };
    const trapezoid: IAutoMovieMotionTrajectory.IPlan = plan(base);
    const capped: IAutoMovieMotionTrajectory.IPlan = plan({ ...base, jerk: 6 });
    const tau: number = 3 / 6;
    const t0: number = 1;

    // 1. The first ramp.
    for (const share of [0.25, 0.5, 0.75]) {
      assert.ok(
        nclose(capped.at(t0 + share * tau).acceleration, 2 * share, 1e-9),
        `ramp at ${share}`,
      );
      assert.ok(
        nclose(capped.at(t0 + share * tau).jerk, 2 / tau, 1e-9),
        `jerk on the ramp at ${share}`,
      );
    }
    assert.ok(
      nclose(capped.at(t0 + 1.5 * tau).acceleration, 2, 1e-9) &&
        capped.at(t0 + 1.5 * tau).jerk === 0,
      "holds after the ramp",
    );
    assert.ok(
      trapezoid.at(t0 + 0.25 * tau).jerk === 0,
      "no jerk without a cap",
    );

    // 2. Continuity and the cap.
    const dt: number = 1e-3;
    let jump: number = 0;
    let jerk: number = 0;
    for (let t: number = t0 - 0.1; t <= capped.end + 0.1; t += dt) {
      jump = Math.max(
        jump,
        Math.abs(capped.at(t + dt).acceleration - capped.at(t).acceleration),
      );
      const h: number = 1e-4;
      jerk = Math.max(
        jerk,
        Math.abs(
          (capped.at(t + h).speed -
            2 * capped.at(t).speed +
            capped.at(t - h).speed) /
            (h * h),
        ),
      );
    }
    assert.ok(jump <= 6 * dt * (1 + 1e-6), "acceleration never jumps");
    assert.ok(jerk <= 6 * (1 + 1e-3), `jerk within the cap (${jerk})`);

    // 3. Start, distance, end.
    assert.equal(capped.at(t0).distance, 0, "sets off at the start");
    assert.ok(
      nclose(capped.at(capped.end).distance, trapezoid.length, 1e-9),
      "keeps the distance",
    );
    assert.ok(
      nclose(capped.end, trapezoid.end + tau, 1e-12) &&
        capped.at(capped.end).speed === 0,
      "comes to rest a window later",
    );
    const stop: IAutoMovieMotionTrajectory.IPlanInstant = capped.instants.find(
      (instant: IAutoMovieMotionTrajectory.IPlanInstant): boolean =>
        instant.label === "stop",
    )!;
    assert.ok(nclose(stop.time, capped.end, 1e-6), "the stop instant");
    assert.equal(capped.profile, null, "no trapezoid profile");

    // 4. The turn's start.
    const turn: IAutoMovieMotionTrajectory.IPlanInstant = capped.instants.find(
      (instant: IAutoMovieMotionTrajectory.IPlanInstant): boolean =>
        instant.label === "turn2Start",
    )!;
    const turnFrom: number = trapezoid.at(
      trapezoid.instants.find(
        (instant: IAutoMovieMotionTrajectory.IPlanInstant): boolean =>
          instant.label === "turn2Start",
      )!.time,
    ).distance;
    assert.ok(
      nclose(capped.at(turn.time).distance, turnFrom, 1e-6),
      "the turn starts where the averaged motion reaches it",
    );

    // 5. Refusals.
    for (const [name, trajectory, axis] of [
      [
        "moving start",
        { ...base, jerk: 6, startSpeed: 1 },
        "trajectory.startSpeed",
      ],
      ["moving end", { ...base, jerk: 6, endSpeed: 1 }, "trajectory.endSpeed"],
      ["zero cap", { ...base, jerk: 0 }, "trajectory.jerk"],
      [
        "short pause",
        {
          ...base,
          legs: [
            { kind: "straight", length: 15, pause: 0.2 },
            { kind: "straight", length: 15 },
          ],
          speeds: [0, 0],
          jerk: 6,
        },
        "trajectory.legs[0].pause",
      ],
    ] as const) {
      const result: IAutoMovieMotionTrajectory.IResult =
        AutoMovieEngineMotionTrajectoryPlanner.plan(
          trajectory as IAutoMovieMotionTrajectory.ITrajectory,
        );
      assert.ok(!result.success && result.errors[0]!.path === `$input.${axis}`, `${name} is refused`);
    }

    // 6. Without a cap.
    assert.ok(
      trapezoid.profile !== null && trapezoid.at(t0 + 0.1).acceleration === 2,
      "the trapezoid has its own profile",
    );
  });
});

describe("AutoMovieEngineMotionTrajectoryPlanner.timed", (): void => {
  /**
   * A timed trajectory's state carries the curvature's second rate along the path and
   * the jerk along it, read from its cubic path in closed form.
   *
   * Scenarios, for a timed trajectory bending left through four samples:
   *
   * 1. Inside each interval, `curvatureSecond` equals the change of `curvatureRate`
   *    per metre of distance across a few microseconds.
   * 2. There, `jerk` equals the change of `acceleration` per second across the same
   *    microseconds.
   * 3. Before the trajectory begins and after it ends, the jerk is 0.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Names the timed trajectory, the two derivatives and the rest outside it.
   * @evidence contracts/development/testing.md#behavioral-verification Plans a real timed trajectory through `AutoMovieEngineMotionTrajectoryPlanner.timed` and reads only its states.
   * @evidence contracts/development/testing.md#independent-expectations Each closed form is held to the central difference of the quantity it differentiates, read from the same plan's published states; a wrong sign, a missing term or a per-second rate read as per-metre fails them.
   */
  test("a timed trajectory's state carries the curvature's second rate along the path and the jerk along it, read from its cubic path in closed form", (): void => {
    const result: IAutoMovieMotionTrajectory.IResult =
      AutoMovieEngineMotionTrajectoryPlanner.timed([
        { time: 0, x: 0, z: 0 },
        { time: 2, x: 0.5, z: 4 },
        { time: 4, x: 2.5, z: 7.5 },
        { time: 6, x: 6, z: 9.5 },
      ]);
    if (!result.success) throw new Error(result.errors[0]!.reason);
    const plan: IAutoMovieMotionTrajectory.IPlan = result.value;
    // A central difference over ±h errs by h² / 6 times the third derivative,
    // 1e-10 / 6 · M for M of order one on this smooth cubic, and rounding adds
    // about 2 ε |f| / (2h), 1e-11 for f of order one; the bound of 1e-7
    // relative clears both by three decades, while a missing term or a wrong
    // sign misses it by order one. (The cubic's jerk vector is constant per
    // interval, but the jerk along the path is the speed's second rate, which
    // is not, so the difference is the oracle.)
    const h: number = 1e-5;
    for (const seconds of [0.7, 1.3, 2.6, 3.4, 4.5, 5.2]) {
      const before: IAutoMovieMotionTrajectory.IState = plan.at(seconds - h);
      const now: IAutoMovieMotionTrajectory.IState = plan.at(seconds);
      const after: IAutoMovieMotionTrajectory.IState = plan.at(seconds + h);
      const second: number =
        (after.curvatureRate - before.curvatureRate) /
        (after.distance - before.distance);
      assert.ok(
        nclose(now.curvatureSecond, second, 1e-7 * Math.max(1, Math.abs(second))),
        `curvature second rate at ${seconds}`,
      );
      const jerk: number = (after.acceleration - before.acceleration) / (2 * h);
      assert.ok(
        nclose(now.jerk, jerk, 1e-7 * Math.max(1, Math.abs(jerk))),
        `jerk at ${seconds}`,
      );
    }
    assert.equal(plan.at(-1).jerk, 0, "no jerk before the trajectory");
    assert.equal(plan.at(7).jerk, 0, "no jerk after the trajectory");
  });
});

describe("AutoMovieEngineMotionTrajectoryPlanner.plan", (): void => {
  /* Plan a trajectory, failing the case on a refusal. */
  function plan(
    trajectory: IAutoMovieMotionTrajectory.ITrajectory,
  ): IAutoMovieMotionTrajectory.IPlan {
    const result: IAutoMovieMotionTrajectory.IResult =
      AutoMovieEngineMotionTrajectoryPlanner.plan(trajectory);
    if (!result.success)
      throw new Error(`the trajectory is refused: ${result.errors[0]!.path}: ${result.errors[0]!.reason}`);
    return result.value;
  }

  /* Forty intervals over the plan's window. */
  function sample(trajectory: IAutoMovieMotionTrajectory.IPlan): number[] {
    const from: number = trajectory.knots[0]!;
    return Array.from(
      { length: 41 },
      (_: unknown, i: number): number =>
        from + ((trajectory.end - from) * i) / 40,
    );
  }

  /* A state's heading, degrees, positive toward `+X`. */
  function heading(state: IAutoMovieMotionTrajectory.IState): number {
    const forward: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
      state.placement.rotation,
      { x: 0, y: 0, z: 1 },
    );
    return (Math.atan2(forward.x, forward.z) * 180) / Math.PI;
  }

  /**
   * `AutoMovieEngineMotionTrajectoryPlanner` eases a trajectory's curvature joins on a Bloss
   * transition when asked: curvature on `3t² − 2t³` of the easement's share, so
   * its rate is continuous and 0 at both ends, with the clothoid kept as the
   * default.
   *
   * Scenarios, for a 20 m straight, a 90 degree left turn of radius `R` = 15 m
   * and a 20 m straight, cruised at 5 m/s with an 8 m transition:
   *
   * 1. Leaving `easement` out plans the same states, bit for bit, as `easement:
   *    "clothoid"`.
   * 2. Through the Bloss easement into the turn, the curvature at the share `t` is
   *    `(3t² − 2t³) / R`, its rate along the path `6t(1 − t) / (R T)` and that
   *    rate's own rate `6(1 − 2t) / (R T²)`; the heading turned is `T (t³ − t⁴ /
   *    2) / R` radians, `T` the transition.
   * 3. The curvature rate is continuous: 0 at each easement's outer ends, where the
   *    straight and the turn have none, and equal on both sides of the join in
   *    the easement's middle; the published easement rate is its greatest, `1.5 /
   *    (R T)`.
   * 4. The trajectory turns the same total heading as with clothoids, and ends at the
   *    same heading, so every leg keeps its length and heading change.
   * 5. An explicit Bloss clothoid leg runs from the curvature before it to its own
   *    on the same cubic, its rate 0 at both ends.
   * 6. Two plans of one trajectory read the same states, bit for bit, in any order.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Names the trajectory, the Bloss shape and the six behaviours it pins: default, closed forms, rate continuity, total turn, an explicit leg and determinism.
   * @evidence contracts/development/testing.md#behavioral-verification Plans real trajectories through `AutoMovieEngineMotionTrajectoryPlanner.plan` and reads their states; no internal row or shape is touched.
   * @evidence contracts/development/testing.md#independent-expectations Curvature, rate and heading come from Bloss's cubic and its integral computed here, the rate's greatest value from `6t(1 − t)` at the middle, and the total turn from the clothoid trajectory; a linear easement or a reset heading fails them.
   */
  test("eases curvature joins on a Bloss transition when asked", (): void => {
    const R: number = 15;
    const T: number = 8;
    const base: IAutoMovieMotionTrajectory.ITrajectory = {
      start: { x: 0, z: 0, heading: 0 },
      legs: [
        { kind: "straight", length: 20 },
        { kind: "turn", radius: R, angle: 90 },
        { kind: "straight", length: 20 },
      ],
      cruise: 5,
      acceleration: 2,
      deceleration: 2,
      transition: T,
    };
    const clothoid: IAutoMovieMotionTrajectory.IPlan = plan(base);
    const named: IAutoMovieMotionTrajectory.IPlan = plan({
      ...base,
      easement: "clothoid",
    });
    const bloss: IAutoMovieMotionTrajectory.IPlan = plan({
      ...base,
      easement: "bloss",
    });

    // 1. The default.
    for (const seconds of sample(clothoid))
      assert.deepEqual(
        JSON.stringify(named.at(seconds)),
        JSON.stringify(clothoid.at(seconds)),
        `clothoid default at ${seconds}`,
      );

    // 2. Inside the easement into the turn: it begins T / 2 before the join at
    // 20 m and the path is level, so ground equals path distance.
    const entry: number = 20 - T / 2;
    const entering: number = heading(bloss.at(bloss.when(entry)));
    for (const t of [0.1, 0.3, 0.5, 0.7, 0.9]) {
      const state: IAutoMovieMotionTrajectory.IState = bloss.at(
        bloss.when(entry + t * T),
      );
      assert.ok(
        nclose(state.curvature, (t * t * (3 - 2 * t)) / R, 1e-9),
        `curvature at ${t}`,
      );
      assert.ok(
        nclose(state.curvatureRate, (6 * t * (1 - t)) / (R * T), 1e-9),
        `curvature rate at ${t}`,
      );
      assert.ok(
        nclose(state.curvatureSecond, (6 * (1 - 2 * t)) / (R * T * T), 1e-9),
        `curvature second rate at ${t}`,
      );
      assert.ok(
        nclose(
          heading(state) - entering,
          ((T * t * t * t * (1 - t / 2)) / R) * (180 / Math.PI),
          1e-7,
        ),
        `heading turned at ${t}`,
      );
    }

    // 3. Continuity of the rate.
    const h: number = 1e-6;
    for (const [name, distance, expected] of [
      ["entry", entry, 0],
      ["middle", 20, 1.5 / (R * T)],
      ["exit", 20 + (R * Math.PI) / 2 - T / 2, 0],
    ] as const) {
      const before: number = bloss.at(bloss.when(distance - h)).curvatureRate;
      const after: number = bloss.at(bloss.when(distance + h)).curvatureRate;
      assert.ok(
        nclose(before, after, 1e-5) && nclose(after, expected, 1e-5),
        `rate continuous at the ${name}`,
      );
    }
    assert.ok(
      bloss.easements.every(
        (easement: IAutoMovieMotionTrajectory.IEasement): boolean =>
          nclose(Math.abs(easement.curvatureRate), 1.5 / (R * T), 1e-9),
      ),
      "the published easement rate is its greatest",
    );

    // 4. The total turn.
    assert.ok(
      nclose(
        heading(bloss.at(bloss.end)),
        heading(clothoid.at(clothoid.end)),
        1e-9,
      ) && nclose(bloss.length, clothoid.length, 1e-9),
      "the same total heading as with clothoids",
    );

    // 5. An explicit Bloss leg.
    const leg: IAutoMovieMotionTrajectory.IPlan = plan({
      start: { x: 0, z: 0, heading: 0 },
      legs: [
        { kind: "straight", length: 5 },
        { kind: "clothoid", length: 10, curvature: 0.1, easement: "bloss" },
        { kind: "turn", radius: 10, angle: 30 },
      ],
      cruise: 3,
      acceleration: 1,
      deceleration: 1,
    });
    for (const [t, expected, rate] of [
      [0, 0, 0],
      [0.5, 0.05, 0.015],
      [1, 0.1, 0],
    ] as const) {
      const distance: number =
        5 + 10 * t + (t === 0 ? 1e-9 : t === 1 ? -1e-9 : 0);
      const state: IAutoMovieMotionTrajectory.IState = leg.at(leg.when(distance));
      assert.ok(
        nclose(state.curvature, expected, 1e-8) &&
          nclose(state.curvatureRate, rate, 1e-8),
        `explicit Bloss leg at ${t}`,
      );
    }

    // 6. Determinism.
    const again: IAutoMovieMotionTrajectory.IPlan = plan({
      ...base,
      easement: "bloss",
    });
    const seconds: number[] = sample(bloss);
    const first: string[] = seconds.map((s: number): string =>
      JSON.stringify(bloss.at(s)),
    );
    for (const i of [...seconds.keys()].reverse())
      assert.deepEqual(
        JSON.stringify(again.at(seconds[i]!)),
        first[i],
        `bitwise at ${seconds[i]}`,
      );
  });
});

describe("AutoMovieEngineMotionTrajectoryPlanner.plan", (): void => {
  /** Projection, square root and trigonometry at this fixture's metre scale. */
  const PATH_ROUNDING: number = 128 * Number.EPSILON;


  /* A trajectory's plan, failing the test on a defect. */
  function planned(
    trajectory: IAutoMovieMotionTrajectory.ITrajectory,
  ): IAutoMovieMotionTrajectory.IPlan {
    const result: IAutoMovieMotionTrajectory.IResult =
      AutoMovieEngineMotionTrajectoryPlanner.plan(trajectory);
    if (result.success === false)
      throw new Error(`${result.errors[0]!.path}: ${result.errors[0]!.reason}`);
    return result.value;
  }

  /* The horizontal direction a state faces, the placement's +Z on the floor. */
  function facing(state: IAutoMovieMotionTrajectory.IState): IAutoMovieVector3 {
    const forward: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
      state.placement.rotation,
      { x: 0, y: 0, z: 1 },
    );
    const length: number = Math.hypot(forward.x, forward.z);
    return { x: forward.x / length, y: 0, z: forward.z / length };
  }

  /**
   * `AutoMovieEngineMotionTrajectoryPlanner.plan` measures a graded leg along its path and
   * drives a reverse turn along its travel direction.
   *
   * Every trajectory here runs at a constant 1 m/s from its start (start, cruise and
   * end speeds equal), so a distance along the path is reached at that many
   * seconds and the placement there is read without a speed profile's rounding.
   *
   * Scenarios:
   *
   * 1. A 4 m straight rising 3 m, a reversed right quarter turn of radius 2 and a 1
   *    m straight lay 5 + π + 1 m of path, the turn's span starting at 5 m; half
   *    way up the slope the root is 2 m on and 1.5 m up. The reverse arc ends
   *    two metres west and south of its entry, with its facing due north.
   * 2. A near-vertical grade whose slope squared overflows still has its
   *    representable length, and half of it projects exactly.
   * 3. Large and subnormal grades keep both projections and the descent's sign.
   * 4. A second leg whose station overflows or rounds onto the first's is refused on
   *    `trajectory.legs[1]`.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Describes a graded leg, a reverse turn, scaled projection and distinct finite station boundaries, all through the public trajectory owner.
   * @evidence contracts/development/testing.md#behavioral-verification Plans and samples actual trajectories over ordinary, very steep, large and subnormal inputs; both total overflow and a next station that rounds onto the previous one are refused on `trajectory.legs[1]`.
   * @evidence contracts/development/testing.md#independent-expectations A 3-4-5 grade takes five metres and a quarter circle of radius two takes pi metres. Similar triangles give the intermediate projections and keep the authored signs even where intermediate products leave binary64.
   */
  test("measures a graded leg and drives a reverse turn along its travel", (): void => {
    const trajectory: IAutoMovieMotionTrajectory.ITrajectory = {
      start: { x: 1, z: 2, heading: 90 },
      cruise: 1,
      startSpeed: 1,
      endSpeed: 1,
      legs: [
        { kind: "straight", length: 4, rise: 3 },
        { kind: "turn", radius: 2, angle: -90, reverse: true },
        { kind: "straight", length: 1 },
      ],
    };
    const laid: IAutoMovieMotionTrajectory.IPlan = planned(trajectory);
    assert.ok(
      nclose(laid.length, 6 + Math.PI, PATH_ROUNDING) &&
        nclose(laid.legSpans[1]!.from, 5, PATH_ROUNDING) &&
        nclose(laid.legSpans[2]!.from, 5 + Math.PI, PATH_ROUNDING),
      "a 3–4 grade adds five metres of path before a quarter circle",
    );
    const halfway: IAutoMovieMotionTrajectory.IState = laid.at(2.5);
    assert.ok(
      vclose(
          halfway.placement.translation,
          { x: 3, y: 1.5, z: 2 },
          PATH_ROUNDING,
        ) &&
          vclose(facing(halfway), { x: 1, y: 0, z: 0 }, PATH_ROUNDING) &&
          nclose(laid.when(2.5), 2.5, PATH_ROUNDING),
      "half way uphill covers two metres east and rises one and a half metres",
    );
    const exit: IAutoMovieMotionTrajectory.IState = laid.at(5 + Math.PI);
    assert.ok(
      vclose(exit.placement.translation, { x: 3, y: 3, z: 0 }, PATH_ROUNDING) &&
        vclose(facing(exit), { x: 0, y: 0, z: 1 }, PATH_ROUNDING) &&
        nclose(laid.when(5 + Math.PI), 5 + Math.PI, PATH_ROUNDING),
      "the reverse arc backs west and south while facing turns from east to north",
    );

    function grade(run: number, rise: number): IAutoMovieMotionTrajectory.IPlan {
      return planned({
        ...trajectory,
        start: { x: 0, z: 0, heading: 0 },
        legs: [{ kind: "straight", length: run, rise }],
      });
    }
    function along(
      plan: IAutoMovieMotionTrajectory.IPlan,
      distance: number,
    ): IAutoMovieVector3 {
      return plan.at(plan.when(distance)).placement.translation;
    }
    const nearVertical: IAutoMovieMotionTrajectory.IPlan = grade(
      2 ** -300,
      2 ** 300,
    );
    assert.deepEqual(
      nearVertical.length,
      2 ** 300,
      "a steep grade can have representable length even when its slope squared overflows",
    );
    const projected: IAutoMovieVector3 = along(nearVertical, 2 ** 299);
    assert.deepEqual(
      [projected.y, projected.z],
      [2 ** 299, 2 ** -301],
      "half the steep leg",
    );

    const large: number = 2 ** 600;
    const middle: IAutoMovieVector3 = along(
      grade(3 * large, -4 * large),
      2.5 * large,
    );
    assert.ok(
      nclose(middle.y / large, -2, PATH_ROUNDING) &&
        nclose(middle.z / large, 1.5, PATH_ROUNDING),
      "large products retain both projections and the descending sign",
    );
    const tiny: number = Number.MIN_VALUE;
    const subnormal: IAutoMovieVector3 = along(
      grade(3 * tiny, 4 * tiny),
      2 * tiny,
    );
    assert.deepEqual(
      [subnormal.y, subnormal.z],
      [2 * tiny, tiny],
      "tiny products recover the two rounded subnormal projections",
    );

    for (const secondLength of [1, 2 ** 1023]) {
      const result: IAutoMovieMotionTrajectory.IResult =
        AutoMovieEngineMotionTrajectoryPlanner.plan({
          ...trajectory,
          start: { x: 0, z: 0, heading: 0 },
          legs: [
            { kind: "straight", length: 2 ** 1023 },
            { kind: "straight", length: secondLength },
          ],
        });
      assert.equal(
        result.success ? undefined : result.errors[0]!.path,
        "$input.trajectory.legs[1]",
        "each leg needs a distinct finite station",
      );
    }
  });
});

describe("AutoMovieEngineMotionTrajectoryPlanner.timed", (): void => {
  /**
   * `AutoMovieEngineMotionTrajectoryPlanner.timed` never runs back along a sample interval:
   * its cubic Hermite path's knot tangents are limited to Fritsch and Carlson's
   * monotone region (2α + β ≤ 3, α + 2β ≤ 3), so each interval's position stays
   * between its two samples, even leaving a hold toward a fast next sample.
   *
   * Scenarios, on samples along +X at 0 m (0 s), 1 m (1 s), a hold at 1 m until 2 s, a fast
   * 3 m in 0.2 s, and 1 m more in a second:
   *
   * 1. The path passes through every sample at its second.
   * 2. Sampled every millisecond, x never decreases and every interval stays between
   *    its samples: the cubic leaving the hold does not dip behind 1 m, and the
   *    last interval, whose end tangent the fast interval before it tips
   *    backward, does not overshoot 5 m before settling back onto it.
   * 3. Just after the hold the entity faces +X, the way it then moves, so the hold's
   *    facing is the motion's.
   * 4. A repeated or decreasing sample time reports the offending sample's
   *    `time` field before reading geometry.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Names the monotone region, the sample passes, the no-dip property and the facing after a hold.
   * @evidence contracts/development/testing.md#behavioral-verification Plans a timed trajectory through the public owner and samples its states densely.
   * @evidence contracts/development/testing.md#independent-expectations A path monotone between collinear samples ordered along +X has non-decreasing x and faces +X wherever it moves.
   */
  test("never runs back along a sample interval", (): void => {
    const samples: IAutoMovieMotionTrajectory.ISample[] = [
      { time: 0, x: 0, z: 0 },
      { time: 1, x: 1, z: 0 },
      { time: 2, x: 1, z: 0 },
      { time: 2.2, x: 4, z: 0 },
      { time: 3.2, x: 5, z: 0 },
    ];
    const result: IAutoMovieMotionTrajectory.IResult =
      AutoMovieEngineMotionTrajectoryPlanner.timed(samples);
    if (result.success === false)
      throw new Error(`${result.errors[0]!.path}: ${result.errors[0]!.reason}`);
    const plan: IAutoMovieMotionTrajectory.IPlan = result.value;
    function x(seconds: number): number {
      return plan.at(seconds).placement.translation.x;
    }

    assert.ok(
      samples.every(
        (sample: IAutoMovieMotionTrajectory.ISample): boolean =>
          Math.abs(x(sample.time) - sample.x) <= 1e-12,
      ),
      "the path passes through every sample at its second",
    );

    let first: string | null = null;
    let previous: number = x(0);
    for (let k: number = 1; k <= 3200; ++k) {
      const seconds: number = k / 1000;
      const now: number = x(seconds);
      const interval: number = samples.findIndex(
        (sample: IAutoMovieMotionTrajectory.ISample): boolean =>
          sample.time >= seconds,
      );
      const low: number = samples[Math.max(0, interval - 1)]!.x;
      const high: number = samples[interval]!.x;
      if (
        first === null &&
        (now < previous - 1e-12 || now < low - 1e-12 || now > high + 1e-12)
      )
        first = `${seconds} s: x ${now} after ${previous}, interval [${low}, ${high}]`;
      previous = now;
    }
    assert.ok(
      first === null,
      `x never decreases and every interval stays between its samples (${first ?? "none"})`,
    );

    const forward: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
      plan.at(2.01).placement.rotation,
      { x: 0, y: 0, z: 1 },
    );
    assert.ok(
      forward.x > 0.999 && Math.abs(forward.z) < 0.05,
      "the entity faces +X as it leaves the hold",
    );

    let geometryReads: number = 0;
    for (const seconds of [1, 0]) {
      const invalid: IAutoMovieMotionTrajectory.IResult =
        AutoMovieEngineMotionTrajectoryPlanner.timed([
          {
            time: 1,
            get x(): number {
              ++geometryReads;
              return 0;
            },
            z: 0,
          },
          { time: seconds, x: 1, z: 0 },
        ]);
      assert.equal(
        invalid.success ? undefined : invalid.errors[0]!.path,
        "$input.samples[1].time",
        `a sample at ${seconds} cannot follow a sample at 1`,
      );
    }
    assert.equal(geometryReads, 0, "invalid times preclude reading geometry");
  });
});
