import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieModelPart } from "@automovie/interface";

import { AutoMovieArchetypeDog } from "../../animals/AutoMovieArchetypeDog";
import type { AutoMovieArchetypeEquineExpressionCue } from "../../animals/AutoMovieArchetypeEquineExpressionCue";
import { AutoMovieArchetypeHorse } from "../../animals/AutoMovieArchetypeHorse";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import { AutoMovieArchetypeRide } from "../../core/AutoMovieArchetypeRide";
import { layerEquineExpressionArchetype } from "./layerEquineExpressionArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";
import { readArchetypeOperation } from "../seeded-parameters/readArchetypeOperation";
import { assertArchetypeRefused } from "../test/archetypes/assertArchetypeRefused";

describe("layerEquineExpressionArchetype", (): void => {
  const horse = requireArchetypeFixture(AutoMovieArchetypeHorse.create({ tack: "saddle" }, 85));
  const ride = readArchetypeOperation(AutoMovieArchetypeRide.along(horse, {
    start: { x: 0, z: 0, heading: 0 },
    startSpeed: 0,
    cruise: 1,
    endSpeed: 0,
    acceleration: 1,
    deceleration: 1,
    legs: [{ kind: "straight", length: 6 }],
  }));
  /** The part ids whose transform differs between two models. */
  function differing(left: readonly IAutoMovieModelPart[], right: readonly IAutoMovieModelPart[]): string[] {
    return left.filter((part: IAutoMovieModelPart, index: number): boolean => JSON.stringify(part.transform) !== JSON.stringify(right[index]?.transform)).map((part: IAutoMovieModelPart): string => part.id);
  }

  test("refuses an animal without an equid's head", (): void => {
    const dog = requireArchetypeFixture(AutoMovieArchetypeDog.create({ mass: 22, cohort: "pet", tempo: 0 }));
    const walk = readArchetypeOperation(AutoMovieArchetypeRide.along(dog, {
      start: { x: 0, z: 0, heading: 0 },
      startSpeed: 0,
      cruise: 1,
      endSpeed: 0,
      acceleration: 1,
      deceleration: 1,
      legs: [{ kind: "straight", length: 2 }],
    }));
    assertArchetypeRefused(layerEquineExpressionArchetype(dog, walk, []), { axis: "animal" });
  });

  test("with no cues, passes the ride through", (): void => {
    const layered = requireArchetypeFixture(layerEquineExpressionArchetype(horse, ride, []));
    assert.equal(layered.plan, ride.plan);
    assert.equal(layered.duration, ride.duration);
    assert.deepEqual(layered.instants, ride.instants);
    assert.deepEqual(layered.marks, []);
    for (const t of [0, ride.duration / 2, ride.duration]) assert.deepEqual(layered.at(t), ride.at(t), `t = ${t}`);
  });

  test("lays a mark per call and twitch, in time order among the ride's instants", (): void => {
    const cues: AutoMovieArchetypeEquineExpressionCue.Cue[] = [
      { kind: "vocalize", call: "neigh", at: 3 },
      { kind: "twitch", region: "flank", at: 2 },
      { kind: "vocalize", call: "snort", at: 1 },
    ];
    const layered = requireArchetypeFixture(layerEquineExpressionArchetype(horse, ride, cues));
    assert.deepEqual(layered.marks, [
      { call: "snort", time: 1, label: "vocal:snort" },
      { call: "neigh", time: 3, label: "vocal:neigh" },
    ]);
    for (const label of ["vocal:snort", "vocal:neigh", "twitch:flank"]) assert.ok(layered.instants.some((instant): boolean => instant.label === label), label);
    for (const instant of ride.instants) assert.ok(layered.instants.some((each): boolean => each.time === instant.time && each.label === instant.label), instant.label);
    assert.equal(layered.instants.length, ride.instants.length + 3);
    for (let k = 1; k < layered.instants.length; ++k) assert.ok((layered.instants[k]?.time ?? 0) >= (layered.instants[k - 1]?.time ?? 0));
    // Instant marks pose nothing.
    assert.deepEqual(layered.at(2), ride.at(2));
  });

  test("opens the jaw inside its window only, keeping the placement and the head", (): void => {
    const layered = requireArchetypeFixture(layerEquineExpressionArchetype(horse, ride, [{ kind: "jaw", action: "open", from: 1, to: 3, ease: 0.5 }]));
    for (const t of [0.5, 1, 3, 4]) assert.deepEqual(layered.at(t), ride.at(t), `t = ${t}`);
    const base = ride.at(2);
    const held = layered.at(2);
    assert.deepEqual(held.placement, base.placement);
    const changed: string[] = differing(held.archetype.parts, base.archetype.parts);
    assert.ok(changed.includes("jaw"));
    for (const id of changed) assert.ok(id === "jaw" || id === "lip", id);
  });

  test("raises the tail inside its window without moving the head", (): void => {
    const layered = requireArchetypeFixture(layerEquineExpressionArchetype(horse, ride, [{ kind: "tail", carriage: "raised", from: 1, to: 3, ease: 0.5 }]));
    const changed: string[] = differing(layered.at(2).archetype.parts, ride.at(2).archetype.parts);
    assert.ok(changed.includes("tail"));
    for (const id of ["neck", "head", "jaw"]) assert.ok(!changed.includes(id), id);
  });

  test("turns the neck and head to an attended point inside the window, and back to the ride after it", (): void => {
    const layered = requireArchetypeFixture(layerEquineExpressionArchetype(horse, ride, [{ kind: "attend", target: { kind: "point", point: { x: 3, y: 1.5, z: 4 } }, from: 1, to: 3, ease: 0.5 }]));
    const changed: string[] = differing(layered.at(2).archetype.parts, ride.at(2).archetype.parts);
    assert.ok(changed.includes("neck") || changed.includes("head"));
    assert.deepEqual(layered.at(2).placement, ride.at(2).placement);
    assert.deepEqual(layered.at(4), ride.at(4));
  });

  test("composes a contact's frame with the layered placement", (): void => {
    const layered = requireArchetypeFixture(layerEquineExpressionArchetype(horse, ride, [{ kind: "jaw", action: "chew", from: 1, to: 3, ease: 0.5 }]));
    const sample = layered.at(2);
    assert.deepEqual(layered.frame("seat", 2), AutoMovieArchetypeFrame.compose(sample.placement, sample.archetype.affordance("seat").frame));
  });

  test("keeps independent expression when a tracked muzzle reach cannot make contact", (): void => {
    const layered = requireArchetypeFixture(layerEquineExpressionArchetype(horse, ride, [
      { kind: "reach", act: "sniff", target: { kind: "track", at: () => ({ x: 0, y: 1.5, z: 100 }) }, gap: 0.2, from: 1, to: 3, ease: 0.5 },
      { kind: "jaw", action: "open", from: 1, to: 3, ease: 0.5 },
    ]));
    const sample = layered.at(2);
    assert.ok(sample.articulation !== undefined);
    assertArchetypeRefused(sample.articulation, { axis: "target", location: { filmTime: 2 } });
    assert.ok(differing(sample.archetype.parts, ride.at(2).archetype.parts).includes("jaw"));
    assert.deepEqual(layered.instants, ride.instants);
  });
});
