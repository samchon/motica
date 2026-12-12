import type { IAutoMovieResult } from "@automovie/interface";

import assert from "node:assert/strict";
import { test } from "vitest";
import type { AutoMovieArchetypeShield } from "../../weapons/AutoMovieArchetypeShield";
import { AutoMovieArchetypeUnits } from "../../core/AutoMovieArchetypeUnits";
import { archetypeBandSweep } from "../test/archetypes/archetypeBandSweep";
import { archetypeExtent } from "../test/archetypes/archetypeExtent";
import { createShieldArchetype } from "./createShieldArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

const KINDS: readonly AutoMovieArchetypeShield.Kind[] = ["buckler", "round", "strapped"];

type Shield = Extract<ReturnType<typeof createShieldArchetype>, IAutoMovieResult.ISuccess<unknown>>["value"];

function rounded(shield: Shield, id: string) {
  const part = shield.parts.find((candidate): boolean => candidate.id === id);
  if (part?.geometry.type !== "primitive" || part.geometry.shape.type === "box" || part.geometry.shape.type === "plane" || part.transform === null) assert.fail(id);
  return { radius: part.geometry.shape.radius, height: part.geometry.shape.type === "sphere" ? 0 : part.geometry.shape.height, at: part.transform.translation };
}

test("sets the grip bar against the board's back and the boss on its face", (): void => {
  for (const kind of KINDS) {
    const shield: Shield = requireArchetypeFixture(createShieldArchetype({ kind }, 1));
    const board = rounded(shield, "board");
    const grip = rounded(shield, "grip");
    const back: number = board.at.z - board.height / 2;
    assert.ok(Math.abs(grip.at.z + grip.radius - back) <= 1e-15, kind);
    assert.ok(Math.abs(rounded(shield, "boss").at.z - (board.at.z + board.height / 2)) <= 1e-15, kind);
    assert.ok(Math.abs(shield.affordance("boss").frame.translation.z - (board.at.z + board.height / 2 + rounded(shield, "boss").radius)) <= 1e-15, kind);
    assert.deepEqual(shield.affordance("rim").frame.translation, { x: 0, y: board.radius, z: 0 });
    assert.equal(board.radius * 2, shield.dimensions.diameter);
  }
});

test("centres the fist on a buckler or round shield and moves it 45% out on the strapped shield", (): void => {
  for (const kind of ["buckler", "round"] satisfies ("buckler" | "round")[]) assert.equal(requireArchetypeFixture(createShieldArchetype({ kind }, 2)).affordance("grip").frame.translation.x, 0, kind);
  const strapped: Shield = requireArchetypeFixture(createShieldArchetype({ kind: "strapped" }, 2));
  assert.ok(Math.abs(strapped.affordance("grip").frame.translation.x - 0.45 * rounded(strapped, "board").radius) <= 1e-15);
});

test("hangs the forearm strap from the strapped board's back through its two loops", (): void => {
  const shield: Shield = requireArchetypeFixture(createShieldArchetype({ kind: "strapped" }, 3));
  const board = rounded(shield, "board");
  const back: number = board.at.z - board.height / 2;
  const strap = rounded(shield, "forearm-strap");
  const low = rounded(shield, "strap-low");
  assert.ok(Math.abs(low.at.z - (back + strap.at.z) / 2) <= 1e-15);
  assert.ok(Math.abs(strap.at.x + 0.38 * board.radius) <= 1e-15);
  assert.ok(Math.abs(shield.affordance("forearm").frame.translation.z - (strap.at.z + strap.radius)) <= 1e-15);
  for (const kind of ["buckler", "round"] satisfies ("buckler" | "round")[]) assert.equal(requireArchetypeFixture(createShieldArchetype({ kind }, 3)).parts.some((part): boolean => part.id === "forearm-strap"), false, kind);
});

test("slings the shield from behind its backmost grip or strap", (): void => {
  for (const kind of KINDS) {
    const shield: Shield = requireArchetypeFixture(createShieldArchetype({ kind }, 4));
    const slung: number = shield.affordance("slung").frame.translation.z;
    const grip = rounded(shield, "grip");
    assert.ok(slung <= grip.at.z - grip.radius + 1e-15, kind);
    if (kind === "strapped") {
      const strap = rounded(shield, "forearm-strap");
      assert.ok(slung <= strap.at.z - strap.radius + 1e-15);
    }
  }
});

test("draws a buckler and a round shield inside their cited diameters and weights over 200 seeds", (): void => {
  const { INCH, OUNCE, POUND } = AutoMovieArchetypeUnits;
  const board = (kind: "buckler" | "round") => (seed: number): number => archetypeExtent(requireArchetypeFixture(createShieldArchetype({ kind }, seed)), "y", ["board"]).size;
  assert.deepEqual(
    archetypeBandSweep([
      { name: "buckler diameter", minimum: 17.5 * INCH, maximum: 20.75 * INCH, source: "Wallace Collection A315, A316", measure: board("buckler"), tolerance: 1e-6 },
      {
        name: "buckler mass",
        minimum: 3 * POUND + 7 * OUNCE,
        maximum: 3 * POUND + 13 * OUNCE,
        source: "Wallace Collection A315, A316",
        measure: (seed: number): number => requireArchetypeFixture(createShieldArchetype({ kind: "buckler" }, seed)).body.mass,
        tolerance: 1e-6,
      },
      { name: "round shield diameter", minimum: 0.75, maximum: 0.9, source: "Viking Age round shields", measure: board("round"), tolerance: 1e-6 },
    ]),
    [],
  );
});
