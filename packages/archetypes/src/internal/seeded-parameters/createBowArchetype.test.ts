import assert from "node:assert/strict";
import { AutoMovieEngineVector3 } from "@automovie/engine";
import type { IAutoMovieVector3 } from "@automovie/interface";
import { describe, test } from "vitest";

import { AutoMovieArchetypeBow } from "../../weapons/AutoMovieArchetypeBow";
import { assertArchetypeSurfaces } from "../test/archetypes/assertArchetypeSurfaces";
import { createBowArchetype } from "./createBowArchetype";
import { requireArchetypeFixture } from "./requireArchetypeFixture";
import { assertArchetypeRefused } from "../test/archetypes/assertArchetypeRefused";

/** Every read model of every hand-drawn kind; a crossbow's string follows its crank, which buildCrossbow turns. */
const BOWS: readonly AutoMovieArchetypeBow.IParams[] = AutoMovieArchetypeBow.KINDS.filter((kind) => kind !== "crossbow").flatMap((kind) =>
  // The pair comes from the kind's own table entry, which the variant types follow.
  Object.keys(AutoMovieArchetypeBow.MODELS[kind]).map((model) => ({ kind, model }) as AutoMovieArchetypeBow.IParams),
);

describe("createBowArchetype", (): void => {
  test("makes a longbow's limbs and grip of wood and leaves its string unstated", (): void => {
    // Wood on concrete rests at 0.61 to 0.88; no source gives a kinetic value.
    assertArchetypeSurfaces(requireArchetypeFixture(createBowArchetype({ kind: "longbow" }, 1)), { lowerLimb: "wood", upperLimb: "wood", grip: "wood", string: null }, [(0.61 + 0.88) / 2, undefined]);
  });

  test("bends the limbs with the drawn string: tips on their arcs about their hinges, halves joined at the nock, the nock on the arrow's line", (): void => {
    for (const params of BOWS) {
      const bow = requireArchetypeFixture(createBowArchetype(params));
      const label: string = `${params.kind} ${params.model}`;
      const stroke: number = bow.affordance("string").travel!;
      const braced: IAutoMovieVector3 = bow.affordance("nock").frame.translation;
      const halves = ["string-upper", "string-lower"] as const;
      // Each half's tip turns about its limb's hinge: the grip on a longbow, the riser's end on a recurve or horse bow.
      const hinge = { "string-upper": bow.affordance("upperLimb").frame.translation, "string-lower": bow.affordance("lowerLimb").frame.translation };
      const radius: Record<string, number> = Object.fromEntries(halves.map((half) => [
        half, AutoMovieEngineVector3.distance(requireArchetypeFixture(bow.span(half)).from, hinge[half]),
      ]));
      const length: Record<string, number> = Object.fromEntries(halves.map((half) => [
        half, AutoMovieEngineVector3.distance(requireArchetypeFixture(bow.span(half)).from, braced),
      ]));
      for (let k: number = 0; k <= 10; ++k) {
        const travel: number = (k / 10) * stroke;
        const drawn = requireArchetypeFixture(bow.articulate({ string: travel }));
        const nock: IAutoMovieVector3 = drawn.affordance("nock").frame.translation;
        for (const half of halves) {
          const line: NonNullable<ReturnType<typeof drawn.span>["value"]> = requireArchetypeFixture(drawn.span(half));
          const at: string = `${label} ${half} at ${travel} m`;
          assert.ok(Math.abs(AutoMovieEngineVector3.distance(line.from, hinge[half]) - radius[half]!) <= 1e-9, `${at}: tip leaves its arc`);
          assert.ok(AutoMovieEngineVector3.distance(line.to, nock) <= 1e-9, `${at}: leaves the nock`);
          // The inextensible string the limbs' table keeps, within the string's radius.
          assert.ok(Math.abs(AutoMovieEngineVector3.distance(line.from, line.to) - length[half]!) <= AutoMovieArchetypeBow.STRING, `${at}: stretched`);
        }
        assert.ok(Math.hypot(nock.x - braced.x, nock.y - braced.y) <= 1e-4, `${label} at ${travel} m: nock off the arrow's line`);
        assert.ok(Math.abs(nock.z - braced.z - travel) <= 1e-4, `${label} at ${travel} m: nock not back by the travel`);
      }
    }
  });

  test("refuses a limb named in a state, its leader being the string", (): void => {
    for (const params of BOWS)
      assertArchetypeRefused(requireArchetypeFixture(createBowArchetype(params)).articulate({ upperLimb: 10 }), {});
  });
});
