import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { archetypeBandSweep } from "../test/archetypes/archetypeBandSweep";
import { archetypeExtent } from "../test/archetypes/archetypeExtent";
import { createGolfClubArchetype } from "./createGolfClubArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";
import { assertArchetypeRefused } from "../test/archetypes/assertArchetypeRefused";

const INCH: number = 0.0254;
/** The read lengths, metres: PING G440 MAX driver 45.5 to 46 in, G440 7-iron 37 in, PING putters 33 to 35 in. */
const LENGTH = { driver: [45.5 * INCH, 46 * INCH], iron: [37 * INCH, 37 * INCH], putter: [33 * INCH, 35 * INCH] } satisfies Record<string, [number, number]>;
/** The R&A Equipment Rules' greatest club length (2.1c) and wood head heel to toe (2.4b(i)), metres. */
const RULE_LENGTH: number = 48 * INCH;
const WOOD_HEAD: number = 5 * INCH;
const KINDS = ["driver", "iron", "putter"] satisfies ("driver" | "iron" | "putter")[];

describe("createGolfClubArchetype", (): void => {
  test("draws each club's length across its maker's band, from the sole to the grip's top", (): void => {
    assert.deepEqual(
      archetypeBandSweep(
        KINDS.map((kind) => ({
          name: `${kind} length`,
          minimum: LENGTH[kind][0],
          maximum: LENGTH[kind][1],
          source: "PING standard lengths",
          measure: (s: number): number => archetypeExtent(requireArchetypeFixture(createGolfClubArchetype({ kind }, s)), "y").size,
        })),
      ),
      [],
    );
  });

  test("keeps every club inside the rules' 48 in and the driver's head inside 5 in heel to toe", (): void => {
    for (let seed: number = 0; seed < 50; ++seed)
      for (const kind of KINDS) {
        const club = requireArchetypeFixture(createGolfClubArchetype({ kind }, seed));
        assert(archetypeExtent(club, "y").size <= RULE_LENGTH);
        if (kind === "driver") assert(archetypeExtent(club, "x", ["head"]).size <= WOOD_HEAD + 1e-12);
      }
  });

  test("soles the head on the ground, the shaft rising from its heel into the grip", (): void => {
    const club = requireArchetypeFixture(createGolfClubArchetype({ kind: "iron" }, 2));
    const head = archetypeExtent(club, "y", ["head"]);
    const shaft = archetypeExtent(club, "y", ["shaft"]);
    const grip = archetypeExtent(club, "y", ["grip"]);
    assert.equal(head.low, 0);
    assert(Math.abs(shaft.low - head.high) <= 1e-12);
    assert(Math.abs(grip.low - shaft.high) <= 1e-12);
    assert.equal(archetypeExtent(club, "x", ["head"]).low, 0, "the heel at the shaft's line");
  });

  test("grips the club two-handed over the whole grip, at its middle, across its diameter", (): void => {
    const club = requireArchetypeFixture(createGolfClubArchetype({ kind: "driver" }, 2));
    const grip = archetypeExtent(club, "y", ["grip"]);
    const handle = club.affordance("grip");
    assert(Math.abs(handle.frame.translation.y - (grip.low + grip.high) / 2) <= 1e-12);
    assert(handle.length !== undefined && Math.abs(handle.length - grip.size) <= 1e-12);
    assert(handle.aperture !== undefined && Math.abs(handle.aperture - archetypeExtent(club, "x", ["grip"]).size) <= 1e-12);
    assert.equal(handle.grip, "two-hand");
    const primary = club.affordance("primaryGrip");
    const support = club.affordance("supportGrip");
    assert(Math.abs(primary.frame.translation.y - grip.low - grip.size / 4) <= 1e-12);
    assert(Math.abs(support.frame.translation.y + grip.size / 4 - grip.high) <= 1e-12);
    assert.equal(primary.length, handle.length! / 2);
    assert.equal(support.length, handle.length! / 2);
    assert.equal(primary.aperture, handle.aperture);
    assert.equal(support.aperture, handle.aperture);
  });

  test("faces the head's front at its middle, as wide as the head", (): void => {
    const club = requireArchetypeFixture(createGolfClubArchetype({ kind: "putter" }, 2));
    const face = club.affordance("face");
    const x = archetypeExtent(club, "x", ["head"]);
    assert(Math.abs(face.frame.translation.z - archetypeExtent(club, "z", ["head"]).high) <= 1e-12);
    assert(Math.abs(face.frame.translation.x - (x.low + x.high) / 2) <= 1e-12);
    assert(face.width !== undefined && Math.abs(face.width - x.size) <= 1e-12);
  });

  test("draws the mass inside its band and refuses a driver longer than its maker's", (): void => {
    for (let seed: number = 0; seed < 40; ++seed) {
      const mass: number = requireArchetypeFixture(createGolfClubArchetype({ kind: "putter" }, seed)).body.mass;
      assert(mass >= 0.5 && mass <= 0.52);
    }
    assertArchetypeRefused(createGolfClubArchetype({ kind: "driver", length: 47 * INCH }, 1));
  });
});
