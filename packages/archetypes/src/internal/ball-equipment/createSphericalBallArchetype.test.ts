import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { archetypeBandSweep } from "../test/archetypes/archetypeBandSweep";
import { archetypeExtent } from "../test/archetypes/archetypeExtent";
import { createSphericalBallArchetype } from "./createSphericalBallArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

function near(actual: number, expected: number, label: string): void {
  assert(Math.abs(actual - expected) <= 1e-12, `${label}: ${actual}, ${expected} expected`);
}

describe("createSphericalBallArchetype", (): void => {
  test("draws a ball's circumference across its rule, a football by default", (): void => {
    assert.deepEqual(
      archetypeBandSweep([
        { name: "football circumference", minimum: 0.68, maximum: 0.7, source: "IFAB Law 2", measure: (s: number): number => Math.PI * archetypeExtent(requireArchetypeFixture(createSphericalBallArchetype({}, s)), "x").size },
        { name: "basketball circumference", minimum: 0.75, maximum: 0.77, source: "FIBA", measure: (s: number): number => Math.PI * archetypeExtent(requireArchetypeFixture(createSphericalBallArchetype({ kind: "basketball" }, s)), "x").size },
      ]),
      [],
    );
  });

  test("rests on the ground and keeps its contacts on the ball", (): void => {
    const ball = requireArchetypeFixture(createSphericalBallArchetype({ kind: "tennis", diameter: 0.067 }, 1));
    near(archetypeExtent(ball, "y").low, 0, "on the ground");
    assert.deepEqual(ball.affordance("top").frame.translation, { x: 0, y: 0.067, z: 0 });
  });

  test("returns each ball at the square root of its rule's rebound over its drop", (): void => {
    // FIBA 2.4: dropped 1.8 m, 1.035 to 1.085 m back; ITF Appendix I: 254 cm, 135 to 147 cm back;
    // FIFA: 2 m, 1.35 to 1.65 m back; ITTF T3: 305 mm, 240 to 265 mm back.
    for (const [kind, rebound, drop] of [["basketball", 1.06, 1.8], ["tennis", 1.41, 2.54], ["football", 1.5, 2], ["tableTennis", 0.2525, 0.305]] satisfies ["basketball" | "tennis" | "football" | "tableTennis", number, number][]) {
      const restitution: number | undefined = requireArchetypeFixture(createSphericalBallArchetype({ kind }, 1)).body.restitution;
      assert(restitution !== undefined, `${kind} restitution`);
      near(restitution, Math.sqrt(rebound / drop), kind);
    }
  });

  test("rings for hard balls and stays soft for inflated or felt ones", (): void => {
    for (const kind of ["pool", "bowling", "golf", "tableTennis", "fieldHockey"] satisfies ("pool" | "bowling" | "golf" | "tableTennis" | "fieldHockey")[]) assert.equal(requireArchetypeFixture(createSphericalBallArchetype({ kind }, 1)).acoustic, "plastic", kind);
    for (const kind of ["football", "basketball", "tennis", "cricket"] satisfies ("football" | "basketball" | "tennis" | "cricket")[]) assert.equal(requireArchetypeFixture(createSphericalBallArchetype({ kind }, 1)).acoustic, "soft", kind);
  });

  /**
   * Baseball ground contact data belongs to the authored surface pairing.
   *
   * @evidence contracts/development/common.md#meaningful-documentation The fixture states the chosen independent normal and rolling ratios.
   * @evidence contracts/development/testing.md#behavioral-verification The public ball preserves both supplied contact coefficients.
   * @evidence contracts/development/testing.md#independent-expectations Omitting the staged pair on a baseball leaves its rebound unspecified.
   */
  test("carries authored restitution and rolling for a staged grounder", () => {
    const baseball = requireArchetypeFixture(createSphericalBallArchetype({ kind: "baseball", restitution: 0.4, rolling: 0.03 }));
    assert.equal(baseball.body.restitution, 0.4);
    assert.equal(baseball.body.contact?.rolling, 0.03);
    assert.equal(requireArchetypeFixture(createSphericalBallArchetype({ kind: "baseball" })).body.restitution, undefined);
    const refused = createSphericalBallArchetype({
      kind: "baseball",
      rolling: -0.03,
      restitution: 1.5,
      diameter: 0,
    });
    assert.equal(refused.success, false);
    assert.deepEqual(refused.errors.map((error) => error.path).sort(), [
      "$input.diameter",
      "$input.restitution",
      "$input.rolling",
    ]);
  });
});
