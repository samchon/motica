import { vclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineFilmTolerance, AutoMovieEnginePhysics } from "@automovie/engine";
import type { IAutoMovieQuaternion, IAutoMovieTransform } from "@automovie/interface";

import { AutoMovieArchetypeHorse } from "../../animals/AutoMovieArchetypeHorse";
import { AutoMovieArchetypeQuadruped } from "../../animals/AutoMovieArchetypeQuadruped";
import { speciesQuadrupedArchetype } from "../quadruped-anatomy/speciesQuadrupedArchetype";
import { ofQuadrupedGaitArchetype } from "../quadruped-gait/ofQuadrupedGaitArchetype";
import { planArchetypeTrajectoryTimed } from "../trajectory/planArchetypeTrajectoryTimed";
import { rideQuadruped } from "./rideQuadruped";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

function sameRotation(a: IAutoMovieQuaternion, b: IAutoMovieQuaternion): boolean {
  return Math.abs(a.x - b.x) <= 1e-12 && Math.abs(a.y - b.y) <= 1e-12 && Math.abs(a.z - b.z) <= 1e-12 && Math.abs(a.w - b.w) <= 1e-12;
}

describe("rideQuadruped", (): void => {
  const horse = requireArchetypeFixture(AutoMovieArchetypeHorse.create({}, 1));

  test("returns the source carriage finding before reading the malformed rig", (): void => {
    const absent = "rightHindCannon";
    const incomplete = horse.reposed(horse.parts.filter((part) => part.id !== absent));
    const route = requireArchetypeFixture(planArchetypeTrajectoryTimed("horse", [
      { time: 0, x: 0, z: 0 }, { time: 3, x: 0, z: 6 },
    ]));
    const refused = AutoMovieArchetypeQuadruped.ride(incomplete, route, "walk");
    assert.ok(!refused.success);
    assert.equal(refused.value, null);
    assert.deepEqual(refused.errors.map(({ path, value }) => [path, value]), [["$input.animal.parts", absent]]);
  });

  test("reads the same at a second however its seconds are read", (): void => {
    // A 3.6 m/s trot down a 6 s timed trajectory: placement, seat and stirrups, and every posed part.
    const ride = requireArchetypeFixture(rideQuadruped(
      horse,
      requireArchetypeFixture(planArchetypeTrajectoryTimed("horse", [
        { time: 0, x: 0, z: 0 },
        { time: 6, x: 0, z: 21.6 },
      ])),
      "trot",
    ));
    const contacts = ["seat", "leftStirrup", "rightStirrup"] as const;
    const seconds: number[] = Array.from({ length: 19 }, (_: unknown, i: number): number => i / 3);
    function reading(at: number, modelFirst: boolean): IAutoMovieTransform[] {
      const model: IAutoMovieTransform[] = [];
      const parts = (): void => {
        for (const part of ride.at(at).archetype.parts)
          if (part.transform !== null) model.push(part.transform);
      };
      if (modelFirst) parts();
      const frames: IAutoMovieTransform[] = [ride.at(at).placement, ...contacts.map((id) => ride.frame(id, at))];
      if (!modelFirst) parts();
      return [...frames, ...model];
    }
    const first: IAutoMovieTransform[][] = seconds.map((at: number): IAutoMovieTransform[] => reading(at, false));
    // Reversed, then a fixed shuffle with each second twice (7 is coprime to 19), the model read first.
    const orders: [number[], boolean][] = [
      [seconds.map((_: number, i: number): number => seconds.length - 1 - i), false],
      [[...seconds, ...seconds].map((_: number, i: number): number => (i * 7) % seconds.length), true],
    ];
    for (const [order, modelFirst] of orders)
      for (const k of order) {
        const at: number | undefined = seconds[k];
        const expected: IAutoMovieTransform[] | undefined = first[k];
        assert.ok(at !== undefined && expected !== undefined);
        const again: IAutoMovieTransform[] = reading(at, modelFirst);
        assert.equal(again.length, expected.length);
        again.forEach((frame: IAutoMovieTransform, j: number): void => {
          const was: IAutoMovieTransform | undefined = expected[j];
          assert.ok(was !== undefined);
          assert.ok(vclose(frame.translation, was.translation, 1e-12) && sameRotation(frame.rotation, was.rotation), `${at} s, frame ${j}`);
        });
      }
  });

  test("swings a cantering hind to its gait's lift mid-swing, and never throws the leading hind up", (): void => {
    // A left-lead canter at 6 m/s for 6 s; each hind pastern's lowest point at 240 Hz.
    const species = speciesQuadrupedArchetype(horse);
    const withers: number = horse.dimensions.withersHeight ?? Number.NaN;
    const lift: number = ofQuadrupedGaitArchetype(species, "canter").lift.hind * withers;
    const ride = requireArchetypeFixture(rideQuadruped(
      horse,
      requireArchetypeFixture(planArchetypeTrajectoryTimed("horse", [
        { time: 0, x: 0, z: 0 },
        { time: 6, x: 0, z: 36 },
      ])),
      "canter",
    ));
    const heights: Record<"leftHindPastern" | "rightHindPastern", { seconds: number; y: number }[]> = {
      leftHindPastern: [],
      rightHindPastern: [],
    };
    for (let i: number = 0; i <= 6 * 240; ++i) {
      const seconds: number = i / 240;
      const at = ride.at(seconds);
      const articulation: typeof at.articulation = at.articulation;
      assert.ok(articulation !== undefined);
      const posed: typeof at.archetype = requireArchetypeFixture(articulation);
      const placement = { position: at.placement.translation, rotation: at.placement.rotation };
      for (const shape of posed.shapes())
        if (shape.id === "leftHindPastern" || shape.id === "rightHindPastern")
          heights[shape.id].push({ seconds, y: AutoMovieEnginePhysics.preparePhysicalShapeBounds(shape)(placement).min.y });
    }
    // The swings: runs above the stance's ground by more than a planted foot's slip, the last cut by the take's end.
    function apexes(rows: readonly { seconds: number; y: number }[]): { height: number; share: number }[] {
      const ground: number = Math.min(...rows.map((row): number => row.y));
      const found: { height: number; share: number }[] = [];
      let start: number = -1;
      rows.forEach((row, k: number): void => {
        const up: boolean = row.y > ground + AutoMovieEngineFilmTolerance.SLIP;
        if (up && start < 0) start = k;
        if (!up && start > 0) {
          const run = rows.slice(start, k);
          const apex = run.reduce((best, each) => (each.y > best.y ? each : best));
          const from = rows[start];
          assert.ok(from !== undefined);
          found.push({ height: apex.y - ground, share: (apex.seconds - from.seconds) / (row.seconds - from.seconds) });
        }
        if (!up) start = -1;
      });
      return found.slice(0, -1);
    }
    const trailing = apexes(heights.rightHindPastern);
    const leading = apexes(heights.leftHindPastern);
    assert.ok(trailing.length >= 4 && leading.length >= 4, `${trailing.length} and ${leading.length} swings`);
    for (const swing of trailing) {
      assert.ok(swing.share >= 0.4 && swing.share <= 0.6, `trailing apex at ${swing.share}`);
      assert.ok(Math.abs(swing.height - lift) <= AutoMovieEngineFilmTolerance.SLIP, `trailing apex ${swing.height} m`);
    }
    const highest: number = Math.max(...trailing.map((swing): number => swing.height));
    for (const swing of leading) assert.ok(swing.height <= highest + lift / 5, `leading apex ${swing.height} m`);
  });

  test("refuses the backward rein-back as a forward gait, on the ride's gait or on the leg that names it", (): void => {
    const trajectory = {
      start: { x: 0, z: 0, heading: 0 },
      cruise: 0.6,
      startSpeed: 0,
      endSpeed: 0,
      acceleration: 0.5,
      deceleration: 0.5,
      startFromStanding: true,
      legs: [{ kind: "straight", length: 4 }],
    } satisfies AutoMovieArchetypeQuadruped.IRideTrajectory;
    const full = rideQuadruped(horse, trajectory, "reinBack");
    assert.ok(!full.success);
    assert.equal(full.value, null);
    assert.equal(full.errors[0]?.axis, "gait");
    const leg = rideQuadruped(horse, { ...trajectory, legs: [{ kind: "straight", length: 4, gait: "reinBack" }] });
    assert.ok(!leg.success);
    assert.equal(leg.value, null);
    assert.equal(leg.errors[0]?.axis, "legs[0].gait");
  });
});
