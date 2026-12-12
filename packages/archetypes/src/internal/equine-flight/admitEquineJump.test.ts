import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { AutoMovieArchetypeQuadrupedFooting } from "../../animals/AutoMovieArchetypeQuadrupedFooting";
import type { AutoMovieArchetypeTrajectory } from "../../core/AutoMovieArchetypeTrajectory";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";
import { archetypeTrajectoryPlan } from "../test/archetypes/archetypeTrajectoryPlan";
import { assertArchetypeRefused } from "../test/archetypes/assertArchetypeRefused";
import type { IEquineJumpBaulk } from "./IEquineJumpBaulk";
import type { IEquineJumpJump } from "./IEquineJumpJump";
import { admitEquineJump } from "./admitEquineJump";

/** A 20 m straight leg along +Z ridden at 5 m/s from the origin. */
const PLAN: AutoMovieArchetypeTrajectory.IPlan = {
  ...archetypeTrajectoryPlan(
    (seconds: number) => ({ x: 0, y: 0, z: 5 * seconds }),
    () => 0,
    4,
    5,
  ),
  legSpans: [{ from: 0, span: 20, fastest: 5 }],
};

function pole(z: number, y: number, radius: number = 0.05): AutoMovieArchetypeQuadrupedFooting.IPole {
  return {
    id: `pole-${z}`,
    from: { x: -1, y, z },
    to: { x: 1, y, z },
    radius,
  };
}

describe("admitEquineJump", (): void => {
  const straight: AutoMovieArchetypeTrajectory.IStraight = { kind: "straight", length: 20 };
  const authoredLeg = { axis: "legs[0].equineFootwork" };

  test("admits a rail with the leg's span and the authored clearance", (): void => {
    const request = requireArchetypeFixture(admitEquineJump(
      "Horse",
      0,
      straight,
      { kind: "jump", clearance: 0.1 },
      PLAN,
      { planes: [], poles: [pole(8, 0.95)] },
    ));
    assert.ok(request !== undefined);
    assert.equal(request.start, 0);
    assert.equal(request.end, 20);
    assert.equal(request.clearance, 0.1);
    const [rail] = request.obstacles;
    assert.equal(request.obstacles.length, 1);
    assert.ok(rail !== undefined && Math.abs(rail.top - 1) < 1e-12);
  });

  test("refuses a leg that is not a level forward straight", (): void => {
    const jump: IEquineJumpJump = { kind: "jump", clearance: 0.1 };
    const footing = { planes: [], poles: [pole(8, 0.95)] };
    assertArchetypeRefused(admitEquineJump("Horse", 0, { kind: "turn", radius: 5, angle: 90 }, jump, PLAN, footing), authoredLeg);
    assertArchetypeRefused(admitEquineJump("Horse", 0, { ...straight, reverse: true }, jump, PLAN, footing), authoredLeg);
    assertArchetypeRefused(admitEquineJump("Horse", 0, { ...straight, rise: 1 }, jump, PLAN, footing), authoredLeg);
  });

  test("refuses a negative clearance and a jump with nothing across the leg", (): void => {
    assertArchetypeRefused(admitEquineJump("Horse", 0, straight, { kind: "jump", clearance: -0.01 }, PLAN, { planes: [], poles: [pole(8, 0.95)] }), authoredLeg);
    assertArchetypeRefused(admitEquineJump("Horse", 0, straight, { kind: "jump", clearance: 0 }, PLAN, undefined), authoredLeg);
  });

  test("refuses a rail over 1.70 m and a spread over 2.00 m, and admits them at the limits", (): void => {
    const jump: IEquineJumpJump = { kind: "jump", clearance: 0 };
    // The top is the pole's highest end plus its radius: 1.65 + 0.05 = 1.70.
    assert.equal(admitEquineJump("Horse", 0, straight, jump, PLAN, { planes: [], poles: [pole(8, 1.65)] }).success, true);
    assertArchetypeRefused(admitEquineJump("Horse", 0, straight, jump, PLAN, { planes: [], poles: [pole(8, 1.66)] }), authoredLeg);
    // Two rails 1.875 m apart centre to centre span 1.875 + 2 × 0.0625 = 2.0 m.
    assert.equal(admitEquineJump("Horse", 0, straight, jump, PLAN, { planes: [], poles: [pole(8, 1, 0.0625), pole(9.875, 1, 0.0625)] }).success, true);
    assertArchetypeRefused(admitEquineJump("Horse", 0, straight, jump, PLAN, { planes: [], poles: [pole(8, 1, 0.0625), pole(10, 1, 0.0625)] }), authoredLeg);
  });

  test("refuses a ditch wider than 4.00 m", (): void => {
    const jump: IEquineJumpJump = { kind: "jump", clearance: 0 };
    function ditch(width: number): AutoMovieArchetypeQuadrupedFooting.IScene {
      const flat = { x: 0, z: 0 };
      return {
        planes: [
          { id: "near", origin: { x: 0, y: 0, z: 0 }, x: [-5, 5], z: [-5, 6], slope: flat },
          { id: "far", origin: { x: 0, y: 0, z: 0 }, x: [-5, 5], z: [6 + width, 40], slope: flat },
        ],
      };
    }
    assert.equal(admitEquineJump("Horse", 0, straight, jump, PLAN, ditch(4)).success, true);
    assertArchetypeRefused(admitEquineJump("Horse", 0, straight, jump, PLAN, ditch(4.5)), authoredLeg);
  });

  test("admits a baulk only when the leg halts and pauses", (): void => {
    const halting: AutoMovieArchetypeTrajectory.IPlan = {
      ...PLAN,
      at: (seconds: number): AutoMovieArchetypeTrajectory.IState => ({
        ...PLAN.at(seconds),
        speed: seconds >= 4 ? 0 : 5,
      }),
    };
    const baulk: IEquineJumpBaulk = { kind: "baulk" };
    assert.equal(requireArchetypeFixture(admitEquineJump("Horse", 0, { ...straight, pause: 1 }, baulk, halting, undefined)), undefined);
    assertArchetypeRefused(admitEquineJump("Horse", 0, straight, baulk, halting, undefined), authoredLeg);
    assertArchetypeRefused(admitEquineJump("Horse", 0, { ...straight, pause: 1 }, baulk, PLAN, undefined), authoredLeg);
  });
});
