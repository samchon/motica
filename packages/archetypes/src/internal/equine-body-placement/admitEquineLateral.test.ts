import { nclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieVector3 } from "@automovie/interface";

import type { AutoMovieArchetypeTrajectory } from "../../core/AutoMovieArchetypeTrajectory";
import type { AutoMovieArchetypeQuadruped } from "../../animals/AutoMovieArchetypeQuadruped";
import type { AutoMovieArchetypeQuadrupedBody } from "../../animals/AutoMovieArchetypeQuadrupedBody";
import { planArchetypeTrajectoryLegs } from "../trajectory/planArchetypeTrajectoryLegs";
import { assertArchetypeRefused } from "../test/archetypes/assertArchetypeRefused";
import type { EquineLateralTechnique } from "./EquineLateralTechnique";
import type { IEquineLateralWindow } from "./IEquineLateralWindow";
import { admitEquineLateral } from "./admitEquineLateral";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

type Hooves = Readonly<Record<AutoMovieArchetypeQuadrupedBody.Limb, IAutoMovieVector3>>;

const HOOVES: Hooves = {
  leftFore: { x: 0.15, y: 0, z: 1 },
  rightFore: { x: -0.15, y: 0, z: 1 },
  leftHind: { x: 0.16, y: 0, z: -1 },
  rightHind: { x: -0.16, y: 0, z: -1 },
};
const STRAIGHT: AutoMovieArchetypeQuadruped.IRideLeg = { kind: "straight", length: 12 };

function plan(leg: AutoMovieArchetypeQuadruped.IRideLeg): AutoMovieArchetypeTrajectory.IPlan {
  // An even 3 m/s, so each second covers 3 m.
  return requireArchetypeFixture(planArchetypeTrajectoryLegs("horse", { start: { x: 0, z: 0, heading: 0 }, legs: [leg], cruise: 3, startSpeed: 3, endSpeed: 3 }));
}

function admit(leg: AutoMovieArchetypeQuadruped.IRideLeg, technique: EquineLateralTechnique): IEquineLateralWindow {
  return requireArchetypeFixture(
    admitEquineLateral("horse", 0, leg, technique, plan(leg), HOOVES, HOOVES),
  );
}

describe("admitEquineLateral", (): void => {
  test("windows the figure over its leg's seconds", (): void => {
    const window: IEquineLateralWindow = admit(STRAIGHT, { kind: "leg-yield", toward: "right", angle: 20, blend: 1 });
    assert.equal(window.kind, "leg-yield");
    assert.ok(nclose(window.from, 0, 1e-9));
    assert.ok(nclose(window.to, 4, 1e-9));
    assert.equal(window.blend, 1);
    assert.equal(window.yaw, 20);
    assert.equal(admit(STRAIGHT, { kind: "half-pass", toward: "left", angle: 35, blend: 1 }).yaw, -35);
  });

  test("brings the inside fore onto the outside hind's line in shoulder-in", (): void => {
    const window: IEquineLateralWindow = admit(STRAIGHT, { kind: "shoulder-in", toward: "left", blend: 1 });
    assert.ok(nclose(window.yaw, (-Math.atan2(0.31, 2) * 180) / Math.PI, 1e-12));
  });

  test("turns the forehand about the inside hind in a pirouette", (): void => {
    const turn: AutoMovieArchetypeQuadruped.IRideLeg = { kind: "turn", radius: 1.1, angle: 180 };
    const window: IEquineLateralWindow = admit(turn, { kind: "pirouette", blend: 0.2 });
    assert.ok(nclose(window.yaw, 90 - (Math.atan2(0.16, -1) * 180) / Math.PI, 1e-12));
  });

  test("refuses a figure its leg cannot hold", (): void => {
    const refused = (leg: AutoMovieArchetypeQuadruped.IRideLeg, technique: EquineLateralTechnique): void =>
      assertArchetypeRefused(
        admitEquineLateral("horse", 0, leg, technique, plan(leg), HOOVES, HOOVES),
        { axis: "legs[0].equineFootwork" },
      );
    refused({ kind: "straight", length: 12, reverse: true }, { kind: "leg-yield", toward: "left", angle: 10, blend: 1 });
    refused({ kind: "straight", length: 12, rise: 0.5 }, { kind: "leg-yield", toward: "left", angle: 10, blend: 1 });
    refused(STRAIGHT, { kind: "leg-yield", toward: "left", angle: 10, blend: 2.1 });
    refused(STRAIGHT, { kind: "leg-yield", toward: "left", angle: 10, blend: 0 });
    refused(STRAIGHT, { kind: "half-pass", toward: "left", angle: 0, blend: 1 });
    refused(STRAIGHT, { kind: "half-pass", toward: "left", angle: 35.5, blend: 1 });
    refused(STRAIGHT, { kind: "pirouette", blend: 1 });
    refused({ kind: "turn", radius: 1.1, angle: 180 }, { kind: "shoulder-in", toward: "left", blend: 0.2 });
    // The pivot hoof lies 1.0127 m from the root and the hind track is 0.32 m wide.
    refused({ kind: "turn", radius: 0.9, angle: 180 }, { kind: "pirouette", blend: 0.2 });
    refused({ kind: "turn", radius: 1.4, angle: 180 }, { kind: "pirouette", blend: 0.2 });
  });
});
