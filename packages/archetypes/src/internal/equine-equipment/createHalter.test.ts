import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineVector3 } from "@automovie/engine";
import type { IAutoMovieModelPart } from "@automovie/interface";

import { EQUINE_HALTER_NOSEBAND } from "./EQUINE_HALTER_NOSEBAND";
import { EQUINE_HALTER_STRAP } from "./EQUINE_HALTER_STRAP";
import { createHalter } from "./createHalter";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

describe("createHalter", (): void => {
  const head = { length: 0.6, radius: 0.1 };
  const halter = requireArchetypeFixture(createHalter(head));
  const at = (id: string) => {
    const part: IAutoMovieModelPart | undefined = halter.parts.find((each: IAutoMovieModelPart): boolean => each.id === id);
    assert.ok(part !== undefined && part.transform !== null, id);
    return part.transform.translation;
  };
  // The strap's centre line runs half its thickness off the head.
  const a: number = head.radius + EQUINE_HALTER_STRAP.thickness / 2;

  test("rings the crown at the seat and the nose at its share of the head's length", (): void => {
    const nose: number = EQUINE_HALTER_NOSEBAND * head.length;
    assert.ok(AutoMovieEngineVector3.distance(at("crown-ventral"), { x: 0, y: 0, z: a }) <= 1e-12);
    assert.ok(AutoMovieEngineVector3.distance(at("crown-dorsal"), { x: 0, y: 0, z: -a }) <= 1e-12);
    assert.ok(AutoMovieEngineVector3.distance(at("crown-left"), { x: a, y: 0, z: 0 }) <= 1e-12);
    assert.ok(AutoMovieEngineVector3.distance(at("noseband-right"), { x: -a, y: nose, z: 0 }) <= 1e-12);
    assert.ok(AutoMovieEngineVector3.distance(at("cheek-left"), { x: a, y: nose / 2, z: 0 }) <= 1e-12);
  });

  test("holds its grip on top of the crown and its seat at the origin", (): void => {
    assert.ok(
      AutoMovieEngineVector3.distance(halter.affordance("grip").frame.translation, { x: 0, y: 0, z: -a - EQUINE_HALTER_STRAP.thickness / 2 }) <= 1e-12,
    );
    assert.ok(AutoMovieEngineVector3.distance(halter.affordance("seat").frame.translation, { x: 0, y: 0, z: 0 }) <= 1e-12);
  });

  test("refuses a head without positive length and radius", (): void => {
    const result = createHalter({ length: 0, radius: 0 });
    assert.equal(result.success, false);
    assert.equal(result.value, null);
    assert.deepEqual(result.errors.map(({ path }) => path), ["$input.head.length", "$input.head.radius"]);
  });
});
