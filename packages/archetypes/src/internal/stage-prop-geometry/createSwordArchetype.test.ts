import assert from "node:assert/strict";
import { test } from "vitest";
import { AutoMovieEngineVector3 } from "@automovie/engine";
import { createSwordArchetype } from "./createSwordArchetype";
import { AutoMovieArchetypeSword } from "../../weapons/AutoMovieArchetypeSword";
import { archetypeBandSweep } from "../test/archetypes/archetypeBandSweep";
import { archetypeExtent } from "../test/archetypes/archetypeExtent";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

const KINDS: readonly AutoMovieArchetypeSword.Kind[] = ["longsword", "armingSword", "sabre", "katana", "rapier", "dagger", "knife"];

test("balances every sword at its cited point above the guard", (): void => {
  for (const kind of KINDS)
    for (const seed of [0, 1]) {
      const sword = requireArchetypeFixture(createSwordArchetype({ kind }, seed));
      const balance: number | undefined = sword.dimensions.balance;
      const centre = sword.body.centerOfMass;
      assert.ok(balance !== undefined && centre !== null);
      assert.ok(Math.abs(centre.y - balance) <= 1e-9, `${kind} ${seed}`);
    }
});

test("ends the point a blade length from the guard, curved or straight", (): void => {
  for (const kind of KINDS) {
    const sword = requireArchetypeFixture(createSwordArchetype({ kind }, 2));
    const length: number | undefined = sword.dimensions.bladeLength;
    assert.ok(length !== undefined);
    assert.ok(Math.abs(AutoMovieEngineVector3.length(sword.affordance("point").frame.translation) - length) <= 1e-12, kind);
  }
  assert.ok(requireArchetypeFixture(createSwordArchetype({ kind: "sabre" }, 2)).affordance("point").frame.translation.z < 0);
  assert.equal(requireArchetypeFixture(createSwordArchetype({ kind: "longsword" }, 2)).affordance("point").frame.translation.z, 0);
});

test("ends the pommel at the hilt's length below the guard", (): void => {
  for (const kind of KINDS) {
    const sword = requireArchetypeFixture(createSwordArchetype({ kind }, 3));
    const hilt: number | undefined = sword.dimensions.hiltLength;
    const pommel = sword.parts.find((part): boolean => part.id === "pommel");
    if (pommel?.geometry.type !== "primitive" || pommel.geometry.shape.type !== "sphere" || pommel.transform === null) assert.fail(kind);
    assert.ok(hilt !== undefined);
    assert.ok(Math.abs(pommel.transform.translation.y - pommel.geometry.shape.radius + hilt) <= 1e-15, kind);
  }
});

test("gives a false edge to double-edged blades, a reverse grip to dagger and knife, and both hands to longsword and katana", (): void => {
  const double: readonly AutoMovieArchetypeSword.Kind[] = ["longsword", "armingSword", "rapier", "dagger"];
  for (const kind of KINDS) {
    const sword = requireArchetypeFixture(createSwordArchetype({ kind }, 4));
    const ids: string[] = sword.affordances.map((affordance): string => affordance.id);
    assert.equal(ids.includes("falseEdge"), double.includes(kind), kind);
    assert.equal(ids.includes("reverseGrip"), kind === "dagger" || kind === "knife", kind);
    assert.equal(sword.affordance("grip").grip, kind === "longsword" || kind === "katana" ? "two-hand" : "power", kind);
  }
});

/** Albion Swords' published figures for two longswords and two single-hand swords. */
const ALBION: string = "Albion Swords: Crecy, Regent, Knight, Poitiers";

/** The parts of a blade, from the guard out, and of a hilt. */
const BLADE: string[] = [1, 2, 3, 4, 5, 6].map((k: number): string => `blade-${k}`);
const HILT: string[] = ["guard", "grip", "pommel"];

test("keeps every sword inside its cited dimensions over 200 seeds", (): void => {
  const row = (name: string, minimum: number, maximum: number, source: string, measure: (seed: number) => number): archetypeBandSweep.IRow => ({
    name,
    minimum,
    maximum,
    source,
    measure,
    tolerance: 1e-6,
  });
  const sword = (kind: AutoMovieArchetypeSword.Kind, seed: number) => requireArchetypeFixture(createSwordArchetype({ kind }, seed));
  assert.deepEqual(
    archetypeBandSweep([
      row("longsword length", 1.137, 1.22, ALBION, (s) => archetypeExtent(sword("longsword", s), "y").size),
      row("longsword mass", 1.39, 1.59, ALBION, (s) => sword("longsword", s).body.mass),
      row("longsword balance", 0.1016, 0.13, ALBION, (s) => sword("longsword", s).properties.centerOfMass.y),
      row("arming sword blade", 0.7779, 0.8, ALBION, (s) => archetypeExtent(sword("armingSword", s), "y", BLADE).size),
      row("arming sword hilt", 0.168, 0.1698, ALBION, (s) => archetypeExtent(sword("armingSword", s), "y", HILT).size),
      row("arming sword mass", 1.19, 1.2, ALBION, (s) => sword("armingSword", s).body.mass),
      row("arming sword balance", 0.0857, 0.1143, ALBION, (s) => sword("armingSword", s).properties.centerOfMass.y),
      row("knife length", 0.3016, 0.3016, "Ka-Bar, 11 7/8 in", (s) => archetypeExtent(sword("knife", s), "y").size),
      row("knife mass", 0.32, 0.32, "Ka-Bar, 0.7 lb", (s) => sword("knife", s).body.mass),
      row("sabre blade", 0.83, 0.84, "Pattern 1796 light cavalry sabre", (s) => {
        const at = sword("sabre", s).affordance("point").frame.translation;
        return Math.hypot(at.y, at.z);
      }),
    ]),
    [],
  );
});

test("puts the centre of mass on the blade's axis with a positive moment about the grip beyond the balance's point mass", (): void => {
  for (const kind of AutoMovieArchetypeSword.KINDS)
    for (const seed of [undefined, 3, 8]) {
      const sword = requireArchetypeFixture(createSwordArchetype({ kind }, seed));
      const balance: number = sword.dimensions.balance!;
      const centre = sword.properties.centerOfMass;
      assert.ok(Math.abs(centre.y - balance) <= 1e-6 && Math.abs(centre.x) <= 1e-9, `${kind}@${seed} centre`);
      const grip = sword.affordance("grip").frame.translation;
      assert.ok(requireArchetypeFixture(sword.moment(grip, { x: 1, y: 0, z: 0 })) > sword.body.mass * (balance - grip.y) ** 2, `${kind}@${seed} moment`);
    }
});

test("edges a curved blade on the outside of its curve", (): void => {
  for (const kind of ["sabre", "katana"] as const) {
    const sword = requireArchetypeFixture(createSwordArchetype({ kind }));
    const point: number = sword.affordance("point").frame.translation.z;
    const edge = sword.placed("edge", { translation: { x: 0, y: 0, z: 0 }, rotation: { x: 0, y: 0, z: 0, w: 1 }, scale: { x: 1, y: 1, z: 1 } }).translation;
    assert.ok(point < 0 && edge.z > point / 2, `${kind}: point ${point}, edge ${edge.z}`);
  }
});

test("turns a reverse grip end for end, and a longsword refuses one naming the ids it has", (): void => {
  for (const kind of ["dagger", "knife"] as const) {
    const sword = requireArchetypeFixture(createSwordArchetype({ kind }));
    const middle: number = sword.affordance("grip").frame.translation.y;
    assert.ok(sword.site("grip", 1).translation.y > middle, `${kind} grip`);
    assert.ok(sword.site("reverseGrip", 1).translation.y < middle, `${kind} reverse grip`);
  }
  assert.throws(
    () => requireArchetypeFixture(createSwordArchetype({ kind: "longsword" })).affordance("reverseGrip"),
    /reverseGrip/,
  );
});
