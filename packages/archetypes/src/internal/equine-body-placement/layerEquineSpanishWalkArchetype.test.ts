import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { qclose, vclose } from "@automovie/config";
import { AutoMovieEngineVector3 } from "@automovie/engine";
import type { IAutoMovieModelPart, IAutoMovieTransform } from "@automovie/interface";

import type { AutoMovieArchetypeEquine } from "../../animals/AutoMovieArchetypeEquine";
import { AutoMovieArchetypeHorse } from "../../animals/AutoMovieArchetypeHorse";
import { AutoMovieArchetypeRide } from "../../core/AutoMovieArchetypeRide";
import { AutoMovieArchetypeTrajectory } from "../../core/AutoMovieArchetypeTrajectory";
import { AutoMovieArchetypeQuadrupedBody } from "../../animals/AutoMovieArchetypeQuadrupedBody";
import { rideQuadruped } from "../quadruped-placement/rideQuadruped";
import { layerEquineSpanishWalkArchetype } from "./layerEquineSpanishWalkArchetype";
import { startEquineBar } from "./startEquineBar";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";
import { readArchetypeOperation } from "../seeded-parameters/readArchetypeOperation";

describe("layerEquineSpanishWalkArchetype", (): void => {
  const horse = requireArchetypeFixture(AutoMovieArchetypeHorse.create({ tack: "saddle" }, 79));
  const ride = requireArchetypeFixture(rideQuadruped(horse, {
    start: { x: 0, z: 0, heading: 0 },
    startSpeed: 0,
    cruise: 1.5,
    endSpeed: 0,
    acceleration: 1,
    deceleration: 1,
    startFromStanding: true,
    legs: [{ kind: "straight", length: 8 }],
  }));
  const spanish = layerEquineSpanishWalkArchetype(ride);
  const fores: ReadonlySet<string> = new Set<string>([...AutoMovieArchetypeQuadrupedBody.BONES.leftFore, ...AutoMovieArchetypeQuadrupedBody.BONES.rightFore]);
  const times: number[] = Array.from({ length: 41 }, (_, k: number): number => (k * ride.duration) / 40);

  test("keeps the base walk's plan, duration and instants", (): void => {
    assert.equal(spanish.plan, ride.plan);
    assert.equal(spanish.duration, ride.duration);
    assert.equal(spanish.instants, ride.instants);
  });

  test("moves only the fore limbs, each about its own shoulder", (): void => {
    let lifted: number = 0;
    for (const t of times) {
      const base = ride.at(t);
      const layered = spanish.at(t);
      assert.deepEqual(layered.placement, base.placement, `t = ${t}`);
      for (const [index, part] of base.archetype.parts.entries()) {
        const after: IAutoMovieModelPart | undefined = layered.archetype.parts[index];
        assert.ok(after !== undefined && after.id === part.id);
        if (!fores.has(part.id)) {
          assert.deepEqual(after.transform, part.transform, `${part.id} at ${t}`);
          continue;
        }
        if (JSON.stringify(after.transform) !== JSON.stringify(part.transform)) ++lifted;
      }
      for (const limb of ["leftFore", "rightFore"] satisfies ("leftFore" | "rightFore")[]) {
        const first: string = AutoMovieArchetypeQuadrupedBody.BONES[limb][0];
        const before = base.archetype.parts.find((part: IAutoMovieModelPart): boolean => part.id === first);
        const shown = layered.archetype.parts.find((part: IAutoMovieModelPart): boolean => part.id === first);
        assert.ok(before !== undefined && shown !== undefined);
        assert.ok(AutoMovieEngineVector3.distance(startEquineBar(shown), startEquineBar(before)) <= 1e-9, `${limb} at ${t}`);
      }
    }
    // A walk swings each fore several times over 8 m.
    assert.ok(lifted > 0);
  });

  test("keeps every contact, the fore limbs carrying none", (): void => {
    for (const t of [0, ride.duration / 3, ride.duration / 2]) assert.deepEqual(spanish.frame("seat", t), ride.frame("seat", t), `t = ${t}`);
  });
});

describe("layerEquineSpanishWalkArchetype work", (): void => {
  // Both forefeet land at 0 s and 1 s on a 1 m line; the base pose lifts the body 0.5 m.
  const horse = requireArchetypeFixture(AutoMovieArchetypeHorse.create({ tack: "bare", tempo: 0 }, 43));
  const visits: number[] = [];
  const base: AutoMovieArchetypeRide.IRide<AutoMovieArchetypeEquine.Affordance, AutoMovieArchetypeEquine.Dimension> = readArchetypeOperation(AutoMovieArchetypeRide.along(
    horse,
    readArchetypeOperation(AutoMovieArchetypeTrajectory.timed("horse", [
      { time: 0, x: 0, z: 0 },
      { time: 1, x: 0, z: 1 },
    ])),
    (state: AutoMovieArchetypeTrajectory.IState, t: number) => {
      visits.push(t);
      return { archetype: horse, placement: { ...state.placement, translation: { ...state.placement.translation, y: state.placement.translation.y + 0.5 } } };
    },
    [
      { time: 0, label: "leftForeOn" },
      { time: 0, label: "rightForeOn" },
      { time: 1, label: "leftForeOn" },
      { time: 1, label: "rightForeOn" },
    ],
  ));
  const spanish = layerEquineSpanishWalkArchetype(base);
  const prepared: number[] = visits.splice(0);
  const pastern = (ride: typeof base, time: number): IAutoMovieTransform =>
    ride.at(time).archetype.parts.find((part: IAutoMovieModelPart): boolean => part.id === "leftForePastern")!.transform!;
  const same = (a: IAutoMovieTransform, b: IAutoMovieTransform): boolean => vclose(a.translation, b.translation, 1e-12) && qclose(a.rotation, b.rotation, 1e-12);

  test("reads each landing shared by both forefeet once while preparing", (): void => {
    assert.deepEqual(prepared, [0, 1]);
  });

  test("visits only the read second per swing and repeats the raised leg after a reverse seek", (): void => {
    const seconds: readonly number[] = [0.75, 0.25, 0.75, 0.25];
    const swings: IAutoMovieTransform[] = seconds.map((time: number): IAutoMovieTransform => pastern(spanish, time));
    assert.deepEqual(visits.splice(0), seconds);
    assert.ok(!qclose(swings[0]!.rotation, pastern(base, 0).rotation, 1e-6), "the leg rises between landings");
    assert.ok(same(swings[0]!, swings[2]!) && same(swings[1]!, swings[3]!));
  });

  test("keeps the base pose at both landings", (): void => {
    const rest: IAutoMovieTransform = pastern(base, 0);
    assert.ok(same(pastern(spanish, 0), rest) && same(pastern(spanish, 1), rest));
  });
});
