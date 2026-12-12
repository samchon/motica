import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { archetypeBandSweep } from "../test/archetypes/archetypeBandSweep";
import { archetypeExtent } from "../test/archetypes/archetypeExtent";
import { createBoxingGloveArchetype } from "./createBoxingGloveArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

/** The avoirdupois ounce, kilograms. */
const OUNCE: number = 0.028349523125;
/** IBA Technical and Competition Rules, Appendix 11: the glove 20 cm long, 14 to 16 cm high, the cuff 8 to 10 cm. */
const IBA = { length: 0.2, height: [0.14, 0.16], cuff: [0.08, 0.1] } satisfies Record<string, number | [number, number]>;

function near(actual: number, expected: number, label: string): void {
  assert(Math.abs(actual - expected) <= 1e-12, `${label}: ${actual}, ${expected} expected`);
}

describe("createBoxingGloveArchetype", (): void => {
  test("draws the fist's height and the cuff across the IBA's bands at the rule's 20 cm length", (): void => {
    assert.deepEqual(
      archetypeBandSweep([
        { name: "glove height", minimum: IBA.height[0], maximum: IBA.height[1], source: "IBA Appendix 11", measure: (s: number): number => archetypeExtent(requireArchetypeFixture(createBoxingGloveArchetype({}, s)), "y", ["fist"]).size },
        { name: "cuff", minimum: IBA.cuff[0], maximum: IBA.cuff[1], source: "IBA Appendix 11", measure: (s: number): number => archetypeExtent(requireArchetypeFixture(createBoxingGloveArchetype({}, s)), "z", ["cuff"]).size },
      ]),
      [],
    );
    near(archetypeExtent(requireArchetypeFixture(createBoxingGloveArchetype({}, 3)), "z", ["fist"]).size, IBA.length, "fist length");
  });

  test("weighs the glove at its named ounces", (): void => {
    for (const [weight, ounces] of [["8oz", 8], ["10oz", 10], ["12oz", 12]] satisfies ["8oz" | "10oz" | "12oz", number][]) {
      const glove = requireArchetypeFixture(createBoxingGloveArchetype({ weight }, 1));
      near(glove.body.mass, ounces * OUNCE, weight);
      assert.equal(glove.name, `boxing glove ${weight}`);
    }
  });

  test("lies on its palm, the fist forward of the origin and a narrower cuff behind it", (): void => {
    const glove = requireArchetypeFixture(createBoxingGloveArchetype({ height: 0.15, width: 0.13, cuff: 0.09 }, 2));
    near(archetypeExtent(glove, "y").low, 0, "on the floor");
    near(archetypeExtent(glove, "z", ["fist"]).low, 0, "fist from the origin");
    near(archetypeExtent(glove, "z", ["cuff"]).high, 0, "cuff up to the fist");
    near(archetypeExtent(glove, "z", ["cuff"]).low, -0.09, "cuff back along -Z");
    near(archetypeExtent(glove, "x", ["cuff"]).size, 0.75 * 0.13, "cuff three quarters as wide");
    near(archetypeExtent(glove, "y", ["cuff"]).size, 0.75 * 0.15, "cuff three quarters as high");
  });

  test("strikes with the face at the fist's front and takes the hand in at its middle", (): void => {
    const glove = requireArchetypeFixture(createBoxingGloveArchetype({ height: 0.15, width: 0.13 }, 4));
    const face = glove.affordance("face");
    assert.deepEqual(face.frame.translation, { x: 0, y: 0.075, z: IBA.length });
    assert.equal(face.width, 0.13);
    assert.equal(face.depth, 0.15);
    assert.deepEqual(glove.affordance("wear").frame.translation, { x: 0, y: 0.075, z: IBA.length / 2 });
  });
});
