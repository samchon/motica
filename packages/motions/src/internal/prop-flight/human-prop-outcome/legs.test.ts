import {
  AutoMovieEngineAir,
  AutoMovieEnginePhysicalProjectile,
} from "@automovie/engine";
import type {
  IAutoMovieMotionHumanProp,
  IAutoMovieMotionHumanPropOutcome,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";
import assert from "node:assert/strict";
import { describe, test } from "vitest";

import { legs } from "./legs";
import { prepareDecide } from "./prepareDecide";
import { readMotionFinding } from "../../test/motions/readMotionFinding";
import { requireMotionValue } from "../../test/motions/requireMotionValue";

describe("legs", () => {
  test("re-enters every whole second under gravity and reads each midpoint in closed form", () => {
    // From unit upward speed under constant gravity g, the midpoint of each
    // one-second leg lies at 0.5 + g/8 with speed 1 + g/2.
    for (const [g, count] of [
      [0, 1],
      [-2, 3],
    ] as const) {
      let queries: number = 0;
      const out: IAutoMovieMotionHumanPropOutcome.ILeg[] = continueFlight({
        ...BASE,
        projectile: { ...BASE.projectile, gravity: { ...ZERO, y: g } },
        meet: (projectile, start, leave, departing) => {
          ++queries;
          assert.equal(leave, undefined);
          assert.equal(departing, PLANE.id);
          const hit = AutoMovieEnginePhysicalProjectile.firstContact(
            projectile,
            [PLANE],
            { start: 0, end: BASE.horizon - start },
            { radius: 0, thickness: Number.MAX_VALUE, departing },
          );
          return hit === null ? null : { ...meeting(hit.time), hit };
        },
      });
      assert.equal(out.length, count);
      assert.equal(queries, count);
      assert.equal(out.at(-1)!.end, Infinity);
      out.forEach((leg, i): void => assert.equal(leg.start, i));
      for (const leg of out) {
        const state = leg.at(leg.start + 0.5);
        close(state.position, { ...ZERO, y: 0.5 + g / 8 });
        close(state.velocity, { ...ZERO, y: 1 + g / 2 });
      }
    }
  });

  test("settles only when a rebound under inward gravity rises strictly less than the radius", () => {
    // Inward acceleration 5 and radius 0.1: speed 1 puts the apex exactly at
    // the radius, v^2 / (2 * 5) = 0.1, which still leaves.
    for (const [g, speed, normal, settles] of [
      [-5, 1 - Number.EPSILON / 2, 1, true],
      [-5, 1, 1, false],
      [-5, 1 + Number.EPSILON, 1, false],
      [-5, 0.1, -1, false],
      [0, 0.1, 1, false],
    ] as const) {
      const out: IAutoMovieMotionHumanPropOutcome.ILeg[] = continueFlight({
        ...BASE,
        meeting: meeting(0, { ...ZERO, y: normal }),
        projectile: {
          origin: ZERO,
          velocity: { ...ZERO, y: -speed * normal },
          gravity: { ...ZERO, y: g },
        },
      });
      assert.equal(out.length, settles ? 0 : 1);
      if (!settles)
        close(out[0]!.at(0.5).position, {
          ...ZERO,
          y: (speed * normal) / 2 + g / 8,
        });
    }
  });

  test("does not attach a ball to a wall through tangential gravity", () => {
    const out: IAutoMovieMotionHumanPropOutcome.ILeg[] = continueFlight({
      ...BASE,
      meeting: meeting(0, { ...ZERO, x: 1 }),
      projectile: {
        origin: ZERO,
        velocity: { ...ZERO, x: -0.1 },
        gravity: { ...ZERO, y: -5 },
      },
    });
    assert.equal(out.length, 1);
    close(out[0]!.at(0.5).position, { x: 0.05, y: -0.625, z: 0 });
  });

  test("ends a leg at its later contact's absolute second", () => {
    let sweeps: number = 0;
    const out: IAutoMovieMotionHumanPropOutcome.ILeg[] = continueFlight({
      ...BASE,
      meeting: meeting(0.25),
      meet: () => (++sweeps === 1 ? meeting(0.5, { ...ZERO, y: -1 }) : null),
    });
    assert.deepEqual(
      out.map((leg) => [leg.start, leg.end]),
      [
        [0.25, 0.75],
        [0.75, Infinity],
      ],
    );
  });

  test("refuses a negative horizon or first contact", () => {
    assert.equal(readMotionFinding(legs({ ...BASE, horizon: -1 })).axis, "horizon");
    assert.equal(readMotionFinding(legs({ ...BASE, meeting: meeting(-1) })).axis, "contact.time");
  });

  test("refuses a later contact that does not advance past the contact resolution, sweeping once", () => {
    for (const next of [0, -1, Number.MIN_VALUE]) {
      let calls: number = 0;
      assert.equal(
        readMotionFinding(legs({
            ...BASE,
            meeting: meeting(0.25),
            meet: () => {
              ++calls;
              return meeting(next);
            },
          })).axis,
        "contact.time",
      );
      assert.equal(calls, 1);
    }
  });

  test("gives a contact at the horizon no outgoing leg", () => {
    assert.deepEqual(continueFlight({ ...BASE, meeting: meeting(BASE.horizon) }), []);
  });

  test("retains the placed leg when the following contact refuses", () => {
    let sweeps: number = 0;
    const continued: ReturnType<typeof legs> = legs({
      ...BASE,
      meeting: meeting(0.25),
      meet: () => ++sweeps === 1 ? meeting(0.5, { ...ZERO, y: -1 }) : meeting(0),
    });
    assert.equal(readMotionFinding(continued).axis, "contact.time");
    assert.deepEqual(continued.value.map(
      (leg: IAutoMovieMotionHumanPropOutcome.ILeg): readonly [number, number] => [leg.start, leg.end],
    ), [[0.25, 0.75]]);
  });
});

const ZERO: IAutoMovieVector3 = { x: 0, y: 0, z: 0 };
const UP: IAutoMovieVector3 = { x: 0, y: 1, z: 0 };
const FRAME: IAutoMovieRigidTransform = {
  position: ZERO,
  rotation: { x: 0, y: 0, z: 0, w: 1 },
};
const PROP: IAutoMovieMotionHumanProp = {
  subject: "ball",
  frame: FRAME,
  points: {},
  body: { mass: 1, centerOfMass: null, friction: 0, restitution: 1 },
  shapes: [
    {
      id: "ball",
      kind: "sphere",
      radius: 0.1,
      material: "elastic",
      transform: FRAME,
    },
  ],
};
const PLANE = AutoMovieEnginePhysicalProjectile.planeCollider(
  "floor",
  ZERO,
  UP,
);
const BASE: Parameters<typeof legs>[0] = {
  prop: PROP,
  horizon: 2.25,
  meeting: meeting(0),
  firstOutcome: requireMotionValue(prepareDecide(PROP)({ kind: "ground" })),
  projectile: { origin: ZERO, velocity: { ...ZERO, y: -1 }, gravity: ZERO },
  meet: () => null,
  settle: (m, p, _base, outcome) => ({
    struck: m.struck,
    point: m.hit.point,
    normal: m.hit.normal!,
    velocity: AutoMovieEngineAir.prepareProjectile(p)(m.hit.time).velocity,
    offset: FRAME,
    outcome: outcome?.kind ?? "stick",
  }),
};

function meeting(
  time: number,
  normal: IAutoMovieVector3 = UP,
): IAutoMovieMotionHumanPropOutcome.IMeeting {
  return {
    collider: PLANE.id,
    struck: { kind: "ground" },
    hit: { time, point: ZERO, normal },
  };
}

function close(actual: IAutoMovieVector3, expected: IAutoMovieVector3): void {
  for (const axis of ["x", "y", "z"] as const)
    assert.ok(
      Math.abs(actual[axis] - expected[axis]) <= 1e-9,
      `${axis}: ${actual[axis]} vs ${expected[axis]}`,
    );
}

function continueFlight(props: Parameters<typeof legs>[0]): IAutoMovieMotionHumanPropOutcome.ILeg[] {
  return requireMotionValue(legs(props));
}
