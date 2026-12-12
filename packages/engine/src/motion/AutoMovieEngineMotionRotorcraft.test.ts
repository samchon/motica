import { nclose, qclose, vclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieMotionFrameSample,
  IAutoMovieVector3,
} from "@automovie/interface";

import {
  AutoMovieEngineMotionRotorcraft,
  AutoMovieEngineMotionRotorcraft as Rotorcraft,
} from "../index";

const ZERO: IAutoMovieVector3 = { x: 0, y: 0, z: 0 };

const EPSILON: number = 1e-10;

const GRAVITY: number = 9.80665;

const ARMS: readonly Pick<Rotorcraft.IRotor, "position" | "spin">[] = [
  { position: { x: 1, y: 0, z: 0 }, spin: "clockwise" },
  { position: { x: 0, y: 0, z: 1 }, spin: "counterclockwise" },
  { position: { x: -1, y: 0, z: 0 }, spin: "clockwise" },
  { position: { x: 0, y: 0, z: -1 }, spin: "counterclockwise" },
];

const ROTORS: readonly Rotorcraft.IRotor[] = ARMS.map(
  (arm: Pick<Rotorcraft.IRotor, "position" | "spin">): Rotorcraft.IRotor => ({
    ...arm,
    thrust: GRAVITY,
    moment: 1,
    speed: 3,
  }),
);

/**
 * Pins changing bank, angular momentum and a rotor limit inside a cubic arc.
 *
 * Scenarios:
 *
 * 1. A horizontal acceleration of 6 + 6t banks the thrust into +X.
 * 2. The pair on X supplies the analytically required torque about body Z.
 * 3. Both ends fit under a speed cap that the positive X rotor exceeds inside.
 */
function checkBankAndThrust(): void {
  const props: Rotorcraft.IProps = {
    mass: 4,
    inertia: { x: 1, y: 2, z: 88 },
    tilt: 65,
    rotors: ROTORS,
    waypoints: [
      { time: 0, position: ZERO, velocity: ZERO },
      { time: 1, position: { ...ZERO, x: 4 }, velocity: { ...ZERO, x: 9 } },
    ],
  };
  const result: ReturnType<typeof Rotorcraft.prepare> = Rotorcraft.prepare(
    props,
  );
  if (!result.success) throw new Error(result.errors[0]!.fix);
  const plan: Rotorcraft.IPlan = result.value;
  const expected = (t: number, arm: number): number => {
    const a: number = 6 + 6 * t;
    const lift: number = Math.hypot(GRAVITY, a);
    const imbalance: number = (props.inertia.z * 36 * a) / lift ** 4;
    return Math.sqrt(lift / GRAVITY + arm * imbalance);
  };
  for (const t of [0.75, 0, 0.25, 1, 0.25]) {
    const frame: IAutoMovieMotionFrameSample = plan.at(t);
    const a: number = 6 + 6 * t;
    const pitch: number = -Math.atan(a / GRAVITY);
    assert.ok(vclose(frame.transform.position, { ...ZERO, x: 3 * t ** 2 + t ** 3 }, 1e-12) &&
        vclose(frame.angularVelocity, { ...ZERO, z: -6 * GRAVITY / (GRAVITY ** 2 + a ** 2) }, 1e-12) &&
        qclose(frame.transform.rotation, { ...ZERO, z: Math.sin(pitch / 2), w: Math.cos(pitch / 2) }, 1e-12) &&
        plan.rotors(t).every((speed: number, i: number): boolean =>
          nclose(speed, expected(t, [1, 0, -1, 0][i]!), 1e-10),
        ), `changing body axes and allocation at ${t} s`);
  }
  const cap: number = 1.507;
  const capped: ReturnType<typeof Rotorcraft.prepare> = Rotorcraft.prepare({
    ...props,
    rotors: [{ ...ROTORS[0]!, speed: cap }, ...ROTORS.slice(1)],
  });
  const steep: ReturnType<typeof Rotorcraft.prepare> = Rotorcraft.prepare({
    ...props,
    tilt: 50,
  });
  assert.ok(expected(0, 1) < cap &&
      expected(1, 1) < cap &&
      expected(0.25, 1) > cap &&
      !capped.success &&
      capped.errors[0]!.cause === "thrust" &&
      capped.errors[0]!.axis === "rotors[0].speed" &&
      (capped.errors[0]!.feasible?.minimum ?? 0) > cap &&
      !steep.success &&
      steep.errors[0]!.cause === "tilt", "the admitted endpoints do not hide an internal rotor overspeed");
  const turns: number[] = plan.turns(0.6);
  assert.ok(turns[0]! < turns[2]! &&
      turns[2]! < 0 &&
      turns[1]! > 0 &&
      nclose(turns[1]!, turns[3]!, 1e-10) &&
      nclose(plan.turns(0.6)[0]!, turns[0]!, 1e-10), "differential rotor speed accumulates in signed blade travel");
}

describe("AutoMovieEngineMotionRotorcraft.prepare", (): void => {
  /**
   * Pins stationary hover equilibrium, clocks, and admission through the engine SDK.
   *
   * Scenarios:
   *
   * 1. Four alternating rotors support 4 kg with 9.80665 N each. With
   *    9.80665 N/(rad/s)² each spins at 1 rad/s, with signed blade turns.
   * 2. The body stays level facing +X, and waypoint instants are at 0 and 2 s.
   * 3. Reversed reads and edits to returned records leave the plan unchanged.
   * 4. Inadequate rotor speed, unbalanced geometry, motion and invalid timing refuse.
   *
   * @evidence contracts/development/testing.md#behavioral-verification Calls the public rotorcraft entry and its frame, rotor speed and turn readers.
   * @evidence contracts/development/testing.md#independent-expectations Uses matched steady hover forces, unit conversion and the exact level heading quaternion.
   */
  test("pins stationary hover equilibrium, clocks, and admission through the engine SDK", (): void => {
    const position: IAutoMovieVector3 = { x: 2, y: 3, z: 4 };
    const zero: IAutoMovieVector3 = { x: 0, y: 0, z: 0 };
    const rotor: Omit<
      AutoMovieEngineMotionRotorcraft.IRotor,
      "position" | "spin"
    > = {
      thrust: 9.80665,
      moment: 1,
      speed: 1,
    };
    const props: AutoMovieEngineMotionRotorcraft.IProps = {
      waypoints: [
        { time: 0, position, velocity: zero, heading: 90 },
        { time: 2, position, heading: 450 },
      ],
      mass: 4,
      inertia: { x: 1, y: 2, z: 3 },
      tilt: 30,
      rotors: [
        { ...rotor, position: { x: 1, y: 0, z: 0 }, spin: "clockwise" },
        { ...rotor, position: { x: 0, y: 0, z: 1 }, spin: "counterclockwise" },
        { ...rotor, position: { x: -1, y: 0, z: 0 }, spin: "clockwise" },
        { ...rotor, position: { x: 0, y: 0, z: -1 }, spin: "counterclockwise" },
      ],
    };
    const result: ReturnType<typeof AutoMovieEngineMotionRotorcraft.prepare> =
      AutoMovieEngineMotionRotorcraft.prepare(props);
    if (!result.success) throw new Error(result.errors[0]!.fix);
    const plan: AutoMovieEngineMotionRotorcraft.IPlan = result.value;
    const turns: number[] = plan.turns(1);
    const speeds: number[] = plan.rotors(1);
    assert.ok(speeds.length === 4 &&
        speeds.every((speed: number): boolean => nclose(speed, 1, 1e-12)) &&
        nclose(turns[0]!, -57.29577951308232, 1e-10) &&
        nclose(turns[1]!, 57.29577951308232, 1e-10) &&
        nclose(turns[2]!, -57.29577951308232, 1e-10) &&
        nclose(turns[3]!, 57.29577951308232, 1e-10), "matched rotors carry the weight and turn in the input order");

    plan.at(1).transform.position.y = -1;
    plan.rotors(1)[0] = 12;
    const frame: IAutoMovieMotionFrameSample = plan.at(0.25);
    assert.ok(plan.start === 0 &&
        plan.end === 2 &&
        plan.tilt === 0 &&
        plan.instants.length === 2 &&
        plan.instants[0]?.time === 0 &&
        plan.instants[0]?.label === "waypoint1" &&
        plan.instants[1]?.time === 2 &&
        plan.instants[1]?.label === "waypoint2" &&
        vclose(frame.transform.position, position, 1e-12) &&
        qclose(
          frame.transform.rotation,
          { x: 0, y: Math.SQRT1_2, z: 0, w: Math.SQRT1_2 },
          1e-12,
        ) &&
        vclose(frame.velocity, zero, 1e-12) &&
        vclose(frame.angularVelocity, zero, 1e-12) &&
        vclose(frame.acceleration, zero, 1e-12) &&
        nclose(plan.rotors(0.25)[0]!, 1, 1e-12), "the local clock and body frame are repeatable");
    assert.ok(plan.turns(-1)[0] === 0 &&
        nclose(plan.turns(4)[0]!, -114.59155902616465, 1e-10) &&
        plan.rotors(-1)[0] === 0 &&
        plan.rotors(4)[0] === 0 &&
        nclose(plan.rotors(2)[0]!, 1, 1e-12), "the blade turns clamp and rotor speed is zero outside the run");

    const accelerated: AutoMovieEngineMotionRotorcraft.IProps = {
      ...props,
      rotors: props.rotors.map((r) => ({ ...r, speed: 2 })),
      waypoints: [
        { time: 0, position: zero, velocity: zero },
        {
          time: 2,
          position: { x: 8, y: 0, z: 0 },
          velocity: { x: 8, y: 0, z: 0 },
        },
      ],
    };
    const flight = AutoMovieEngineMotionRotorcraft.prepare(accelerated);
    if (!flight.success) throw new Error(flight.errors[0]!.fix);
    const bank = Math.atan(4 / 9.80665);
    const sample = flight.value.at(1);
    assert.ok(nclose(flight.value.tilt, bank * 180 / Math.PI, 1e-10) &&
        qclose(sample.transform.rotation, { x: 0, y: 0, z: -Math.sin(bank / 2), w: Math.cos(bank / 2) }, 1e-12) &&
        vclose(sample.transform.position, { x: 2, y: 0, z: 0 }, 1e-12) &&
        vclose(sample.velocity, { x: 4, y: 0, z: 0 }, 1e-12) &&
        nclose(flight.value.rotors(1)[0]!, Math.sqrt(1 / Math.cos(bank)), 1e-12), "four metres per second squared banks the thrust axis toward +X");
    const steep = AutoMovieEngineMotionRotorcraft.prepare({
      ...accelerated,
      tilt: 10,
    });
    assert.ok(!steep.success && steep.errors[0]!.cause === "tilt", "the required bank exceeds ten degrees");

    const limited: ReturnType<typeof AutoMovieEngineMotionRotorcraft.prepare> =
      AutoMovieEngineMotionRotorcraft.prepare({
        ...props,
        rotors: [
          ...props.rotors.slice(0, 3),
          { ...props.rotors[3]!, speed: 0.5 },
        ],
      });
    assert.ok(!limited.success &&
        limited.errors[0]!.cause === "thrust" &&
        limited.errors[0]!.axis === "rotors[3].speed" &&
        nclose(limited.errors[0]!.feasible?.minimum ?? 0, 1, 1e-12) &&
        limited.errors[0]!.feasible?.unit === "rad/s", "the reported range starts at the minimum rotor speed");

    const offset: ReturnType<typeof AutoMovieEngineMotionRotorcraft.prepare> =
      AutoMovieEngineMotionRotorcraft.prepare({
        ...props,
        rotors: [
          ...props.rotors.slice(0, 3),
          { ...props.rotors[3]!, spin: "clockwise" },
        ],
      });
    assert.ok(!offset.success && offset.errors[0]!.cause === "rotors", "a rotor arrangement with unbalanced yaw refuses");
    const moving: ReturnType<typeof AutoMovieEngineMotionRotorcraft.prepare> =
      AutoMovieEngineMotionRotorcraft.prepare({
        ...props,
        waypoints: [
          props.waypoints[0]!,
          { time: 2, position: { ...position, z: 5 } },
        ],
      });
    const repeated: ReturnType<typeof AutoMovieEngineMotionRotorcraft.prepare> =
      AutoMovieEngineMotionRotorcraft.prepare({
        ...props,
        waypoints: [props.waypoints[0]!, { time: 0, position }],
      });
    assert.ok(!moving.success &&
        moving.errors[0]!.axis === "waypoints[1].position" &&
        !repeated.success &&
        repeated.errors[0]!.axis === "waypoints[1].time", "moving hover waypoints or duplicate times refuse");
  });

  /**
   * Pins the rotorcraft preview's body trajectory, cues and signed blade travel.
   *
   * Scenarios:
   *
   * 1. An entry on the ground-relative flare marker returns a height refusal.
   * 2. Authored cues produce a continuous descent, easing pitch and an exact touchdown.
   * 3. Changing blade speed accumulates signed travel through each cue on the same clock.
   * 4. Unordered times, a negative blade speed, a climbing arc and excessive arrival sink refuse.
   */
  test("pins the rotorcraft preview's body trajectory, cues and signed blade travel", (): void => {
    const props: Rotorcraft.IAutorotation = {
      position: { x: 0, y: 11, z: 2 },
      velocity: { x: 2, y: -1, z: 0 },
      time: 1,
      ground: 6,
      heading: 90,
      pitch: 0,
      speed: 3,
      spin: "clockwise",
      flare: 2,
      sink: 1,
      keys: [
        {
          time: 3,
          position: { x: 4, y: 8, z: 2 },
          velocity: { x: 2, y: -2, z: 0 },
          pitch: -20,
          speed: 5,
        },
        {
          time: 4,
          position: { x: 5.5, y: 6.5, z: 2 },
          velocity: { x: 1, y: -1, z: 0 },
          pitch: -8,
          speed: 7,
        },
        {
          time: 5,
          position: { x: 6, y: 6, z: 2 },
          velocity: { x: 0, y: -0.25, z: 0 },
          pitch: 0,
          speed: 1,
        },
      ],
    };
    const [flare, cushion, touchdown] = props.keys;
    const onMarker = Rotorcraft.autorotate({
      ...props,
      position: { ...props.position, y: 8 },
    });
    assert.ok(!onMarker.success &&
        onMarker.errors[0]!.cause === "height" &&
        onMarker.errors[0]!.axis === "position.y" &&
        onMarker.errors[0]!.value === 8 &&
        onMarker.errors[0]?.feasible === null &&
        onMarker.errors[0]?.fix === "Place the entry above the shot's ground and flare marker.", "entry exactly at the flare marker preserves the height refusal");
    const result = Rotorcraft.autorotate(props);
    if (!result.success) throw new Error(result.errors[0]!.fix);
    const plan: Rotorcraft.IPlan = result.value;
    const cues: [string, number][] = [
      ["entry", 1],
      ["flare", 3],
      ["cushion", 4],
      ["touchdown", 5],
    ];
    assert.ok(
      plan.instants.length === cues.length &&
        plan.instants.every(
          ({ label, time }, k: number): boolean =>
            label === cues[k]![0] && nclose(time, cues[k]![1], 1e-9),
        ),
      "cue seconds on the enclosing flight clock",
    );
    assert.ok(plan.start === 1 &&
        plan.end === 5 &&
        plan.tilt === 20 &&
        vclose(plan.at(1).transform.position, props.position, EPSILON) &&
        vclose(plan.at(1).velocity, props.velocity, EPSILON), "entry shows its supplied position and velocity at the offset start");
    const midFlare: IAutoMovieMotionFrameSample = plan.at(3.5);
    const sin: number = Math.sin((-7 * Math.PI) / 180) * Math.SQRT1_2;
    const cos: number = Math.cos((-7 * Math.PI) / 180) * Math.SQRT1_2;
    assert.ok(vclose(midFlare.transform.position, { x: 4.875, y: 7.125, z: 2 }, EPSILON) &&
        vclose(midFlare.velocity, { x: 1.5, y: -1.5, z: 0 }, EPSILON) &&
        vclose(midFlare.acceleration, { x: -1, y: 1, z: 0 }, EPSILON) &&
        vclose(midFlare.angularVelocity, { ...ZERO, z: -Math.PI / 8 }, EPSILON) &&
        qclose(midFlare.transform.rotation, { x: sin, y: cos, z: -sin, w: cos }, EPSILON), "the flare follows the authored cubic and pitches in world space");
    const midCushion: IAutoMovieMotionFrameSample = plan.at(4.5);
    const arrival: IAutoMovieMotionFrameSample = plan.at(5);
    assert.ok(vclose(midCushion.transform.position, { x: 5.875, y: 6.15625, z: 2 }, EPSILON) &&
        vclose(midCushion.velocity, { x: 0.5, y: -0.4375, z: 0 }, EPSILON) &&
        vclose(midCushion.acceleration, { x: -1, y: 0.75, z: 0 }, EPSILON) &&
        vclose(arrival.transform.position, touchdown.position, EPSILON) &&
        vclose(arrival.velocity, touchdown.velocity, EPSILON) &&
        vclose(plan.at(0).velocity, ZERO, EPSILON) &&
        vclose(plan.at(6).transform.position, touchdown.position, EPSILON) &&
        vclose(plan.at(6).velocity, ZERO, EPSILON) &&
        vclose(plan.at(6).acceleration, ZERO, EPSILON), "the cushion decreases sink and reaches ground with the incoming rate");

    midFlare.transform.position.y = -100;
    plan.rotors(3.5)[0] = -100;
    plan.turns(3.5)[0] = 100;
    assert.ok(nclose(plan.at(3.5).transform.position.y, 7.125, EPSILON), "editing a returned body sample leaves its next read intact");
    for (const [t, speed, radians] of [
      [6, 0, 18],
      [3.5, 6, 10.75],
      [1, 3, 0],
      [4, 7, 14],
      [3, 5, 8],
      [5, 1, 18],
      [0, 0, 0],
      [4.5, 4, 16.75],
      [3.5, 6, 10.75],
    ] as const) {
      const rotors: number[] = plan.rotors(t);
      const turns: number[] = plan.turns(t);
      assert.ok(rotors.length === 1 &&
          turns.length === 1 &&
          nclose(rotors[0]!, speed, EPSILON) &&
          nclose(turns[0]!, (-radians * 180) / Math.PI, EPSILON), `one clockwise blade integrates the keyed speed at ${t} s`);
    }

    const badClock = Rotorcraft.autorotate({
      ...props,
      keys: [flare, { ...cushion, time: flare.time }, touchdown],
    });
    const badBlade = Rotorcraft.autorotate({
      ...props,
      keys: [flare, { ...cushion, speed: -7 }, touchdown],
    });
    const badArc = Rotorcraft.autorotate({
      ...props,
      keys: [
        flare,
        { ...cushion, velocity: { ...cushion.velocity, y: -7 } },
        touchdown,
      ],
    });
    const badSink = Rotorcraft.autorotate({
      ...props,
      keys: [flare, cushion, { ...touchdown, velocity: { ...ZERO, y: -1.25 } }],
    });
    assert.ok(!badClock.success &&
        badClock.errors[0]!.cause === "waypoints" &&
        badClock.errors[0]!.axis === "keys[1].time" &&
        !badBlade.success &&
        badBlade.errors[0]!.cause === "rotors" &&
        badBlade.errors[0]!.axis === "keys[1].speed" &&
        !badArc.success &&
        badArc.errors[0]!.cause === "waypoints" &&
        badArc.errors[0]!.axis === "keys[1].velocity.y" &&
        !badSink.success &&
        badSink.errors[0]!.cause === "sink" &&
        badSink.errors[0]!.axis === "keys[2].velocity.y" &&
        badSink.errors[0]!.feasible?.minimum === -1, "clock, blade, descent and arrival bounds refuse at their authored inputs");
  });

  /**
   * Pins the body and blades of a cubic ascent with a fixed thrust axis.
   *
   * Scenarios:
   *
   * 1. At time t, y = gt³/6, speed squared is 1 + t, and the body stays level.
   * 2. Shuffled reads and edits to returned samples preserve the analytic turns.
   * 3. A rotor cap just below the endpoint speed or an off-arc waypoint refuses.
   */
  test("pins the body and blades of a cubic ascent with a fixed thrust axis", (): void => {
    checkBankAndThrust();
    const props: Rotorcraft.IProps = {
      mass: 4,
      inertia: { x: 1, y: 2, z: 3 },
      tilt: 20,
      rotors: ROTORS,
      waypoints: [
        { time: 0, position: ZERO, velocity: ZERO },
        { time: 1, position: { x: 0, y: GRAVITY / 6, z: 0 } },
        {
          time: 2,
          position: { x: 0, y: 4 * GRAVITY / 3, z: 0 },
          velocity: { x: 0, y: 2 * GRAVITY, z: 0 },
        },
      ],
    };
    const result: ReturnType<typeof Rotorcraft.prepare> = Rotorcraft.prepare(
      props,
    );
    if (!result.success) throw new Error(result.errors[0]!.fix);
    const plan: Rotorcraft.IPlan = result.value;
    plan.at(1).transform.position.y = -100;
    plan.rotors(1)[0] = -100;
    plan.turns(1)[0] = -100;
    for (const t of [1.75, 0, 2, 0.25, 1, 0.25]) {
      const frame: IAutoMovieMotionFrameSample = plan.at(t);
      const turns: number = (120 / Math.PI) * ((1 + t) ** 1.5 - 1);
      assert.ok(vclose(frame.transform.position, { ...ZERO, y: (GRAVITY * t ** 3) / 6 }, 1e-12) &&
          vclose(frame.velocity, { ...ZERO, y: (GRAVITY * t ** 2) / 2 }, 1e-12) &&
          vclose(frame.acceleration, { ...ZERO, y: GRAVITY * t }, 1e-12) &&
          vclose(frame.angularVelocity, ZERO, 1e-12) &&
          qclose(frame.transform.rotation, { ...ZERO, w: 1 }, 1e-12) &&
          plan.rotors(t).every((speed: number): boolean => nclose(speed, Math.sqrt(1 + t), 1e-12)) &&
          plan.turns(t).every((turn: number, i: number): boolean =>
            nclose(turn, i % 2 === 0 ? -turns : turns, 1e-10),
          ), `cubic ascent and unwrapped blade travel at ${t} s`);
    }
    assert.ok(plan.tilt === 0 &&
        plan.instants[1]?.label === "waypoint2" &&
        plan.instants[1]?.time === 1 &&
        vclose(plan.at(3).transform.position, props.waypoints[2]!.position, 1e-12) &&
        vclose(plan.at(3).velocity, ZERO, 1e-12) &&
        vclose(plan.at(3).acceleration, ZERO, 1e-12) &&
        plan.rotors(3).every((speed: number): boolean => speed === 0) &&
        nclose(plan.turns(3)[1]!, plan.turns(2)[1]!, 1e-12), "the marked waypoint and held endpoint use the local clock");

    const capped: ReturnType<typeof Rotorcraft.prepare> = Rotorcraft.prepare({
      ...props,
      rotors: ROTORS.map((rotor: Rotorcraft.IRotor): Rotorcraft.IRotor =>
        ({ ...rotor, speed: 1.73 }),
      ),
    });
    const offArc: ReturnType<typeof Rotorcraft.prepare> = Rotorcraft.prepare({
      ...props,
      waypoints: [
        props.waypoints[0]!,
        { time: 1, position: { ...ZERO, y: GRAVITY / 6 + 0.01 } },
        props.waypoints[2]!,
      ],
    });
    assert.ok(!capped.success &&
        capped.errors[0]!.cause === "thrust" &&
        capped.errors[0]!.axis === "rotors[0].speed" &&
        nclose(capped.errors[0]!.feasible?.minimum ?? 0, Math.sqrt(3), 1e-12) &&
        !offArc.success &&
        offArc.errors[0]!.cause === "waypoints" &&
        offArc.errors[0]!.axis === "waypoints[1].position", "the end-speed limit and the interior path constraint refuse independently");
  });
});
