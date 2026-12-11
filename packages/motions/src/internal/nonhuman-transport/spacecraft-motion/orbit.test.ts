import { nclose, qclose, vclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieEntity, IAutoMovieMotionEntityPlan, IAutoMovieRigidTransform } from "@automovie/interface";
import type { AutoMovieMotionSpacecraft } from "../../../entity/AutoMovieMotionSpacecraft";
import { orbit as spacecraftOrbit } from "./orbit";
import { dock as spacecraftDock } from "./dock";
import { orbitFromState as spacecraftOrbitFromState } from "./orbitFromState";
import { land as spacecraftLand } from "./land";
import { slew as spacecraftSlew } from "./slew";
import { launch as spacecraftLaunch } from "./launch";

/** Assert a condition, naming the check. */
function predicate(title: string, condition: boolean): void {
  assert.ok(condition, title);
}

/** Assert deep equality, naming the check. */
function equals<T>(title: string, actual: T, expected: T): void {
  assert.deepEqual(actual, expected, title);
}

/**
 * Check spacecraft flight-clock cues and the displayed craft at those cues.
 *
 * Scenarios:
 *
 * 1. Orbit and docking preserve apsis cues, port contact and endpoint holds.
 * 2. Circular and unbound entry states, powered descent and attitude slews preserve their cues and refusals.
 * 3. A launch binds the stage clock, pad hold and moving cutoff to the craft.
 *
 * @evidence contracts/development/common.md#meaningful-documentation The cases name each coast, dock, descent and turn boundary.
 * @evidence contracts/development/testing.md#behavioral-verification The public spacecraft plans supply the sampled poses, cues and refusal paths.
 * @evidence contracts/development/testing.md#independent-expectations Apsis timing, the authored docking corridor and the commanded burn and slew windows anchor the expectations.
 */
describe("entity spacecraft plans", () => {
  const CHASER: IAutoMovieEntity<"hull"> = {
    id: "chaser",
    profile: null,
    rig: {
      id: "chaser-rig",
      bones: [
        {
          bone: "hull",
          parent: null,
          joint: { type: "fixed" },
          rest: {
            translation: { x: 0, y: 0, z: 0 },
            rotation: { x: 0, y: 0, z: 0, w: 1 },
            scale: { x: 1, y: 1, z: 1 },
          },
        },
      ],
    },
    bodies: [],
    sites: [],
    slots: [],
    effectors: [],
  };

  test("check spacecraft flight-clock cues and the displayed craft at those cues", () => {
    checkOrbitAndDock();
    checkEntryAndLanding();
    checkLaunch();
  });


  /**
   * Bind orbit and docking cues to the displayed craft on the film clock.
   *
   * Scenarios:
   *
   * 1. An ellipse starting at periapsis publishes its next apoapsis half a
   *    period later.
   * 2. The dock keeps the target-local port and the authored corridor and
   *    contact seconds. Repeated reads and the post-contact hold preserve pose.
   * 3. An inadmissible orbit and a zero-duration corridor keep their refusals.
   */
  function checkOrbitAndDock(): void {
    const orbit: AutoMovieMotionSpacecraft.IOrbit<"hull"> = {
      entity: CHASER,
      course: {
        epoch: 6,
        mu: 1000,
        elements: {
          semiMajor: 10,
          eccentricity: 0.2,
          inclination: 0,
          node: 0,
          periapsis: 0,
          anomaly: 0,
        },
      },
    };
    const dock: AutoMovieMotionSpacecraft.IDock<"hull"> = {
      entity: CHASER,
      course: {
        rate: Math.PI / 4,
        start: 10,
        corridorTime: 12,
        end: 14,
        from: {
          position: { x: 4, y: 0, z: 2 },
          velocity: { x: 0, y: 0, z: 0 },
        },
        port: { x: 0, y: 0, z: 0 },
        axis: { x: 0, y: 0, z: 1 },
        corridor: 2,
        contact: 1,
      },
    };
    const orbital: IAutoMovieMotionEntityPlan<"hull"> = admitted(
      spacecraftOrbit(orbit),
    );
    equals(
      "orbit cues",
      orbital.instants.map(({ name }): string => name),
      ["periapsis1", "apoapsis1"],
    );
    predicate(
      "epoch and the next apsis retain their film seconds",
      orbital.entity === CHASER &&
        nclose(orbital.start, 6) &&
        nclose(orbital.instants[0]!.time, 6) &&
        nclose(orbital.instants[1]!.time, 6 + Math.PI),
    );

    const docking: IAutoMovieMotionEntityPlan<"hull"> = admitted(
      spacecraftDock(dock),
    );
    equals(
      "dock cues",
      docking.instants.map(({ name }): string => name),
      ["corridor", "contact"],
    );
    predicate(
      "dock uses the same film clock for pose and contact",
      docking.entity === CHASER &&
        nclose(docking.start, 10) &&
        nclose(docking.instants[0]!.time, 12) &&
        nclose(docking.instants[1]!.time, 14) &&
        nclose(docking.end, 14) &&
        vclose(docking.pose(14).root.position, dock.course.port) &&
        vclose(docking.pose(15).root.position, dock.course.port),
    );
    const middle: ReturnType<typeof docking.pose> = docking.pose(13);
    docking.pose(11);
    predicate(
      "the displayed pose and rate bind the same reordered read",
      vclose(docking.pose(13).root.position, middle.root.position) &&
        vclose(docking.rate(13)!.transform.position, middle.root.position),
    );

    const badOrbit: AutoMovieMotionSpacecraft.IResult<"hull"> =
      spacecraftOrbit({
        ...orbit,
        course: {
          ...orbit.course,
          elements: { ...orbit.course.elements, semiMajor: -10 },
        },
      });
    const badDock: AutoMovieMotionSpacecraft.IResult<"hull"> =
      spacecraftDock({
        ...dock,
        course: { ...dock.course, end: 12 },
      });
    predicate(
      "orbit refusal follows the elements",
      !badOrbit.success && badOrbit.errors[0]?.axis === "elements.semiMajor",
    );
    predicate(
      "dock refusal follows the corridor clock",
      !badDock.success && badDock.errors[0]?.cause === "time" && badDock.errors[0].axis === "end",
    );
  }

  /**
   * Bind spacecraft entry states and a powered landing to film-clock cues.
   *
   * Scenarios:
   * 1. Circular and unbound coasts keep the entry state and publish their
   *    respective apsis cues. Exact escape speed preserves the refusal.
   * 2. A descent keeps its pad, burn window and endpoint holds. Touchdown at
   *    ignition preserves the burn clock's refusal.
   * 3. A fixed-position attitude slew publishes both ends of its turn and
   *    holds the authored attitudes outside that window.
   */
  function checkEntryAndLanding(): void {
    const entry: AutoMovieMotionSpacecraft.IStateOrbit<"hull"> = {
      entity: CHASER,
      epoch: 8,
      mu: 1000,
      state: {
        position: { x: 0, y: 0, z: 10 },
        velocity: { x: 10, y: 0, z: 0 },
      },
    };
    const coasts: readonly (readonly [number, readonly string[]])[] = [
      [10, ["periapsis1", "apoapsis1"]],
      [20, ["periapsis1"]],
    ];
    for (const [speed, cues] of coasts) {
      const state: typeof entry.state = {
        ...entry.state,
        velocity: { x: speed, y: 0, z: 0 },
      };
      const coast: IAutoMovieMotionEntityPlan<"hull"> = admitted(
        spacecraftOrbitFromState({ ...entry, state }),
      );
      equals<readonly string[]>(
        `apsis cues at entry speed ${speed}`,
        coast.instants.map(({ name }): string => name),
        cues,
      );
      coast.pose(entry.epoch + 1);
      predicate(
        "the displayed craft and rate keep the entry state on its film second",
        coast.entity === CHASER &&
          nclose(coast.start, entry.epoch) &&
          vclose(coast.pose(entry.epoch).root.position, state.position) &&
          vclose(coast.rate(entry.epoch)!.velocity, state.velocity),
      );
    }
    const escape: AutoMovieMotionSpacecraft.IResult<"hull"> =
      spacecraftOrbitFromState({
        ...entry,
        state: {
          ...entry.state,
          velocity: { x: Math.sqrt(200), y: 0, z: 0 },
        },
      });
    predicate(
      "exact escape speed preserves the parabolic conversion refusal",
      !escape.success && escape.errors[0]?.cause === "parabolic" && escape.errors[0].axis === "velocity",
    );

    const landing: AutoMovieMotionSpacecraft.ILanding<"hull"> = {
      entity: CHASER,
      course: {
        start: 10,
        touchdown: 12,
        from: {
          position: { x: 5, y: 10, z: 1 },
          velocity: { x: -3, y: -12, z: 0 },
        },
        pad: { x: 3, y: 2, z: 1 },
        sink: 0,
        minimum: 10,
        maximum: 23,
        tilt: 10,
        gravity: 10,
      },
    };
    const descent: IAutoMovieMotionEntityPlan<"hull"> = admitted(
      spacecraftLand(landing),
    );
    equals(
      "descent cues",
      descent.instants.map(({ name }): string => name),
      ["ignition", "touchdown"],
    );
    predicate(
      "touchdown and the endpoint pose use the same film clock",
      descent.entity === CHASER &&
        nclose(descent.start, 10) &&
        nclose(descent.end, 12) &&
        nclose(descent.instants[0]!.time, 10) &&
        nclose(descent.instants[1]!.time, 12) &&
        vclose(descent.pose(13).root.position, landing.course.pad) &&
        vclose(descent.pose(9).root.position, landing.course.from.position) &&
        vclose(descent.pose(12).root.position, landing.course.pad),
    );
    const noBurn: AutoMovieMotionSpacecraft.IResult<"hull"> =
      spacecraftLand({
        ...landing,
        course: { ...landing.course, touchdown: landing.course.start },
      });
    predicate(
      "touchdown at ignition preserves the time refusal",
      !noBurn.success && noBurn.errors[0]?.cause === "time" && noBurn.errors[0].axis === "touchdown",
    );

    const turn: AutoMovieMotionSpacecraft.ISlew<"hull"> = {
      entity: CHASER,
      position: { x: 2, y: 3, z: 4 },
      turn: {
        start: 26,
        from: { x: 0, y: 0, z: 0, w: 1 },
        to: { x: 0, y: Math.SQRT1_2, z: 0, w: Math.SQRT1_2 },
        rate: 60,
        acceleration: 120,
        jerk: 240,
      },
    };
    const slew: IAutoMovieMotionEntityPlan<"hull"> =
      admitted(spacecraftSlew(turn));
    equals(
      "slew cues",
      slew.instants.map(({ name }): string => name),
      ["slewStart", "slewEnd"],
    );
    const final: IAutoMovieRigidTransform = slew.pose(slew.end + 1).root;
    const initial: IAutoMovieRigidTransform = slew.pose(25).root;
    predicate(
      "the attitude changes at the fixed world position over the published window",
      slew.entity === CHASER &&
        nclose(slew.start, 26) &&
        nclose(slew.instants[0]!.time, 26) &&
        slew.end > slew.start &&
        nclose(slew.instants[1]!.time, slew.end) &&
        vclose(initial.position, turn.position) &&
        vclose(final.position, turn.position) &&
        qclose(initial.rotation, turn.turn.from) &&
        qclose(final.rotation, turn.turn.to) &&
        qclose(slew.pose(slew.end).root.rotation, final.rotation),
    );
  }

  /** Check a two-stage launch on a nonzero film epoch. */
  function checkLaunch(): void {
    const gravity: number = 9.80665;
    const launch: AutoMovieMotionSpacecraft.ILaunch<"hull"> = {
      entity: CHASER,
      course: {
        pad: { x: 4, y: 2, z: -3 },
        start: 17,
        stages: [
          { dry: 4, propellant: 8, thrust: 40 * gravity, impulse: 4 },
          { dry: 5, propellant: 3, thrust: 20 * gravity, impulse: 10 },
        ],
        payload: 4,
        coast: 0.5,
        heading: 90,
        pitchTime: 0.6,
        pitch: 2,
      },
    };
    const plan: IAutoMovieMotionEntityPlan<"hull"> = admitted(
      spacecraftLaunch(launch),
    );
    const cues: readonly IAutoMovieMotionEntityPlan.IInstant[] = [
      { name: "ignition", time: 17 },
      { name: "pitch", time: 17.6 },
      { name: "burnout1", time: 17.8 },
      { name: "separation1", time: 18.3 },
      { name: "burnout2", time: 19.8 },
      { name: "separation2", time: 19.8 },
    ];
    equals(
      "ascent keeps the ordered film cues, including the final pair at cutoff",
      plan.instants.map(({ name }): string => name),
      cues.map(({ name }): string => name),
    );
    const cutoff: IAutoMovieRigidTransform = plan.pose(plan.end).root;
    const before: IAutoMovieRigidTransform = plan.pose(16).root;
    predicate(
      "the rig holds at the pad and preserves the moving cutoff on reordered reads",
      plan.entity === CHASER &&
        nclose(plan.start, 17) &&
        nclose(plan.end, 19.8) &&
        cues.every(
          ({ time }, index): boolean => nclose(plan.instants[index]!.time, time),
        ) &&
        vclose(before.position, launch.course.pad) &&
        vclose(plan.pose(17).root.position, launch.course.pad) &&
        cutoff.position.y > launch.course.pad.y &&
        plan.rate(plan.end)!.velocity.y > 0 &&
        vclose(plan.pose(21).root.position, cutoff.position) &&
        qclose(plan.pose(21).root.rotation, cutoff.rotation) &&
        vclose(plan.rate(21)!.velocity, { x: 0, y: 0, z: 0 }),
    );

    const noCoast: AutoMovieMotionSpacecraft.IResult<"hull"> =
      spacecraftLaunch({
        ...launch,
        course: { ...launch.course, coast: -0.1 },
      });
    predicate(
      "negative interstage coast keeps the time refusal and the actual pad pose",
      !noCoast.success && noCoast.errors[0]?.cause === "time" && noCoast.errors[0].axis === "coast" &&
        noCoast.errors[0].location?.filmTime === launch.course.start &&
        vclose(noCoast.errors[0].location.point!, launch.course.pad) &&
        noCoast.value !== null && vclose(noCoast.value.pose(21).root.position, launch.course.pad),
    );
  }

  function admitted(
    result: AutoMovieMotionSpacecraft.IResult<"hull"> | ReturnType<typeof spacecraftSlew<"hull">>,
  ): IAutoMovieMotionEntityPlan<"hull"> {
    if (!result.success) throw new Error(result.errors[0]?.fix);
    assert.ok(result.value !== null);
    return result.value;
  }
});
