import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieModelPart } from "@automovie/interface";

import type { AutoMovieArchetypeEquine } from "../../animals/AutoMovieArchetypeEquine";
import { AutoMovieArchetypeHorse } from "../../animals/AutoMovieArchetypeHorse";
import { EQUINE_SADDLE_WEIGHT } from "./EQUINE_SADDLE_WEIGHT";
import { EQUINE_SIDE_SADDLE_WEIGHT } from "./EQUINE_SIDE_SADDLE_WEIGHT";
import { saddleEquinePack } from "./saddleEquinePack";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

describe("layEquineTack", (): void => {
  function horse(tack: AutoMovieArchetypeEquine.Tack) {
    return requireArchetypeFixture(AutoMovieArchetypeHorse.create({ tack }, 91));
  }
  function ids(model: ReturnType<typeof horse>): string[] {
    return model.affordances.map((affordance): string => affordance.id);
  }
  function drawn(model: ReturnType<typeof horse>, dimension: AutoMovieArchetypeEquine.Dimension): number {
    const value: number | undefined = model.dimensions[dimension];
    assert.ok(value !== undefined, dimension);
    return value;
  }
  function parts(model: ReturnType<typeof horse>): string[] {
    return model.parts.map((part: IAutoMovieModelPart): string => part.id);
  }

  test("adds the saddle's read weight under every riding saddle", (): void => {
    for (const tack of ["saddle", "both", "double", "trick"] satisfies AutoMovieArchetypeEquine.Tack[]) {
      const model = horse(tack);
      assert.ok(Math.abs(model.properties.mass - drawn(model, "mass") - EQUINE_SADDLE_WEIGHT) <= 1e-9, tack);
    }
  });

  test("adds the side saddle's own weight, and the rigged pack saddle's", (): void => {
    const side = horse("sidesaddle");
    assert.ok(Math.abs(side.properties.mass - drawn(side, "mass") - EQUINE_SIDE_SADDLE_WEIGHT) <= 1e-9);
    const pack = horse("pack");
    assert.ok(Math.abs(pack.properties.mass - drawn(pack, "mass") - saddleEquinePack(drawn(pack, "withersHeight")).rigged) <= 1e-9);
  });

  test("adds nothing for tack whose weight no maker states", (): void => {
    for (const tack of ["harness", "bareback", "surcingle", "bare"] satisfies AutoMovieArchetypeEquine.Tack[]) {
      const model = horse(tack);
      assert.ok(Math.abs(model.properties.mass - drawn(model, "mass")) <= 1e-9, tack);
    }
  });

  test("lays the lead with every mounted or packed tack, and none bare, in harness or under a surcingle", (): void => {
    for (const tack of ["saddle", "both", "double", "trick", "pack", "bareback", "sidesaddle"] satisfies AutoMovieArchetypeEquine.Tack[]) assert.ok(ids(horse(tack)).includes("lead"), tack);
    for (const tack of ["bare", "harness", "surcingle"] satisfies AutoMovieArchetypeEquine.Tack[]) assert.ok(!ids(horse(tack)).includes("lead"), tack);
  });

  test("lays the harness alone, under the saddle for a postilion, and nowhere else", (): void => {
    for (const tack of ["harness", "both"] satisfies AutoMovieArchetypeEquine.Tack[]) assert.ok(ids(horse(tack)).includes("hitch"), tack);
    for (const tack of ["saddle", "double", "trick", "pack", "bareback", "sidesaddle", "surcingle", "bare"] satisfies AutoMovieArchetypeEquine.Tack[]) assert.ok(!ids(horse(tack)).includes("hitch"), tack);
    // The postilion's horse carries every harness part as well as the saddle.
    const both: string[] = parts(horse("both"));
    for (const id of parts(horse("harness"))) assert.ok(both.includes(id), id);
  });

  test("lays nothing on a bare horse", (): void => {
    assert.deepEqual(ids(horse("bare")).filter((id: string): boolean => ["seat", "lead", "leftRein", "rightRein", "pillion"].includes(id)), []);
  });
});
