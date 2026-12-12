import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineVector3 } from "@automovie/engine";
import type { IAutoMovieModelPart } from "@automovie/interface";

import { AutoMovieArchetypeHorse } from "../../animals/AutoMovieArchetypeHorse";
import { EQUINE_SADDLE_WEIGHT } from "./EQUINE_SADDLE_WEIGHT";
import { ofEquineSaddleProp } from "./ofEquineSaddleProp";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

describe("ofEquineSaddleProp", (): void => {
  const saddled = requireArchetypeFixture(AutoMovieArchetypeHorse.create({ tack: "saddle" }, 109));
  const bare = requireArchetypeFixture(AutoMovieArchetypeHorse.create({ tack: "bare" }, 109));
  const prop = ofEquineSaddleProp(saddled, bare);
  const ids = (parts: readonly IAutoMovieModelPart[]): string[] => parts.map((part: IAutoMovieModelPart): string => part.id);

  test("keeps exactly the saddled horse's parts the bare horse lacks, less its flexible spans", (): void => {
    const kept: ReadonlySet<string> = new Set(ids(bare.parts));
    const spans: ReadonlySet<string> = new Set(saddled.spans.map((span): string => span.id));
    assert.deepEqual(
      ids(prop.parts),
      ids(saddled.parts).filter((id: string): boolean => !kept.has(id) && !spans.has(id)),
    );
    assert.ok(ids(prop.parts).includes("saddle"));
  });

  test("places each kept part where it sat on the horse", (): void => {
    for (const part of prop.parts) {
      const source: IAutoMovieModelPart | undefined = saddled.parts.find((each: IAutoMovieModelPart): boolean => each.id === part.id);
      assert.ok(source !== undefined && source.transform !== null && part.transform !== null, part.id);
      assert.ok(AutoMovieEngineVector3.distance(part.transform.translation, source.transform.translation) <= 1e-9, part.id);
    }
  });

  test("grips the tree's near top edge and seats on its own origin", (): void => {
    const tree: IAutoMovieModelPart | undefined = saddled.parts.find((part: IAutoMovieModelPart): boolean => part.id === "saddle");
    assert.ok(tree !== undefined && tree.transform !== null && tree.geometry.type === "primitive" && tree.geometry.shape.type === "box");
    const grip = prop.affordance("grip");
    // The tree is laid unrotated, so its near top edge is half its width out and half its height up.
    assert.ok(AutoMovieEngineVector3.distance(grip.frame.translation, AutoMovieEngineVector3.add(tree.transform.translation, { x: tree.geometry.shape.width / 2, y: tree.geometry.shape.height / 2, z: 0 })) <= 1e-9);
    assert.equal(grip.aperture, tree.geometry.shape.height);
    assert.ok(AutoMovieEngineVector3.distance(prop.affordance("seat").frame.translation, { x: 0, y: 0, z: 0 }) <= 1e-12);
  });

  test("weighs the saddle's read weight", (): void => {
    assert.equal(prop.properties.mass, EQUINE_SADDLE_WEIGHT);
  });

  test("refuses a horse without a saddle tree", (): void => {
    assert.throws((): unknown => ofEquineSaddleProp(requireArchetypeFixture(AutoMovieArchetypeHorse.create({ tack: "surcingle" }, 109)), bare), RangeError);
  });
});
