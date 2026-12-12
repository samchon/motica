import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { archetypeExtent } from "../test/archetypes/archetypeExtent";
import { createChessPieceArchetype } from "./createChessPieceArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

describe("createChessPieceArchetype", (): void => {
  test("stands each piece at FIDE's height on a base 40 to 50 percent of it", (): void => {
    for (const [kind, height] of [
      ["king", 0.095],
      ["queen", 0.085],
      ["bishop", 0.07],
      ["knight", 0.06],
      ["rook", 0.055],
      ["pawn", 0.05],
    ] satisfies ["king" | "queen" | "bishop" | "knight" | "rook" | "pawn", number][]) {
      const piece = requireArchetypeFixture(createChessPieceArchetype({ kind }));
      const y = archetypeExtent(piece, "y");
      assert.ok(Math.abs(y.low) <= 1e-12 && Math.abs(y.high - height) <= 1e-12, `${kind} height`);
      const base: number = archetypeExtent(piece, "x", ["base"]).size / height;
      assert.ok(base >= 0.4 && base <= 0.5, `${kind} base ${base}`);
      assert.ok(archetypeExtent(piece, "x").size <= archetypeExtent(piece, "x", ["base"]).size + 1e-12, "the base is the widest part");
    }
  });

  test("names the piece by its side, white by default, and pinches it below the head", (): void => {
    assert.equal(requireArchetypeFixture(createChessPieceArchetype({ kind: "rook" })).name, "white rook");
    const piece = requireArchetypeFixture(createChessPieceArchetype({ kind: "queen", side: "black" }));
    assert.equal(piece.name, "black queen");
    const grip: number = piece.affordance("grip").frame.translation.y;
    assert.ok(grip > archetypeExtent(piece, "y", ["body"]).low && grip < archetypeExtent(piece, "y", ["head"]).high);
  });
});
