import assert from "node:assert/strict";
import type { IAutoMovieCastMember, IAutoMovieForgedCast, IAutoMovieForgeEntry, IAutoMovieModel } from "@automovie/interface";
import { describe, test } from "vitest";
import { createModel } from "../test/engine/createModel";
import { admitForgedCastEntries } from "./admitForgedCastEntries";

describe("admitForgedCastEntries", (): void => {
  /**
   * Join stand-in models by the declared cast node, preserving their identity.
   *
   * Scenarios:
   *
   * 1. An imported model requires no stand-in. A generated stand-in named
   *    `__proto__` is an ordinary own entry in the returned dictionary.
   * 2. A missing stand-in names its cast member in the findings.
   * 3. Unknown and imported nodes refuse entries. Duplicate stand-ins, a wrong model
   *    id, the wrong origin and missing skeleton report their own paths. Model
   *    validation also locates a missing material inside the forged model.
   *
   * @evidence contracts/development/common.md#meaningful-documentation The scenarios name the cast-to-model join, an ordinary own key spelled __proto__, and the distinct indexed model and cast failures.
   * @evidence contracts/development/testing.md#behavioral-verification The test admits prepared cast records and stand-ins and checks actual model lookup, ownership and emitted findings for missing, duplicate, foreign and invalid inputs.
   * @evidence contracts/development/testing.md#independent-expectations The fixture's imported node is already backed by a model, while the generated node requires the supplied stand-in. Directly comparing the declared IDs and source paths establishes which input each invalid record must name.
   */
  test("Join stand-in models by the declared cast node, preserving their identity", (): void => {
    const actor: IAutoMovieCastMember = {
      node: "__proto__",
      character: "Lead",
      modelRef: null,
    };
    const guest: IAutoMovieCastMember = {
      node: "guest",
      character: "Guest",
      modelRef: "imported-guest",
    };
    const model: IAutoMovieModel = { ...createModel(), id: actor.node };
    const entry: IAutoMovieForgeEntry = { node: actor.node, model };
    const valid: IAutoMovieForgedCast = admitForgedCastEntries(
      [actor, guest],
      [entry],
    );
    if (!valid.success) throw new Error(JSON.stringify(valid.errors));
    assert.deepEqual(Object.getOwnPropertyNames(valid.value), [actor.node], "the forged node is emitted as an own key");
    assert.ok(valid.value[actor.node] === model, "the dictionary reads the admitted model at the literal key");

    const missing: IAutoMovieForgedCast = admitForgedCastEntries(
      [actor, guest],
      [],
    );
    if (missing.success) throw new Error("missing stand-in was accepted");
    assert.deepEqual(missing.errors.map(({ path, value }) => [path, value]), [["$input.entries", actor.node]], "only the cast member without an import is missing");

    const refused: IAutoMovieForgedCast = admitForgedCastEntries(
      [actor, guest, actor],
      [
        { node: "unknown", model },
        { node: guest.node, model: { ...model, id: guest.node } },
        {
          node: actor.node,
          model: { ...model, id: "other", origin: "imported" },
        },
        {
          node: actor.node,
          model: {
            ...model,
            skeleton: null,
            parts: [{ ...model.parts[0]!, material: "missing" }],
          },
        },
      ],
    );
    if (refused.success) throw new Error("contradictory entries were accepted");
    const paths: string[] = refused.errors.map(({ path }) => path);
    for (const path of [
      "$script.cast[2].node",
      "$input.entries[0].node",
      "$input.entries[1].node",
      "$input.entries[2].model.id",
      "$input.entries[2].model.origin",
      "$input.entries[3].node",
      "$input.entries[3].model.skeleton",
      "$input.entries[3].model.parts[0].material",
    ])
      assert.ok(paths.includes(path), `locate ${path}`);
  });
});
