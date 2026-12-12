import assert from "node:assert/strict";
import { test } from "vitest";
import { canonicalDrawingEnvironment } from "../test/engine/canonicalDrawingEnvironment";

import type { IOccurrence } from "./IOccurrence";
import { spaceOccurrences } from "./spaceOccurrences";

void test("sizes each boxed space by its wider plan side and its height", (): void => {
  const result: ReturnType<typeof spaceOccurrences> = spaceOccurrences(canonicalDrawingEnvironment());
  assert.ok(result.success);
  assert.deepEqual(
    result.value.map(({ id, width, height, basis }: IOccurrence) => ({ id, width, height, basis })),
    [
      { id: "site", width: null, height: null, basis: "unmeasured" },
      { id: "hall", width: 10, height: 3, basis: "profile" },
      { id: "roof-deck", width: 10, height: 0.5, basis: "profile" },
    ],
  );
});

void test("places a space in its building with its parent, box and connectors", (): void => {
  const result: ReturnType<typeof spaceOccurrences> = spaceOccurrences(canonicalDrawingEnvironment());
  assert.ok(result.success);
  const hall: IOccurrence = result.value[1]!;
  const place = hall.place as Extract<IOccurrence["place"], { kind: "space" }>;
  assert.equal(place.kind, "space");
  assert.equal(place.building, "unit-a");
  assert.equal(place.parent, "site");
  assert.deepEqual(place.declared, { min: { x: 0, y: 0, z: 0 }, max: { x: 10, y: 3, z: 6 } });
  assert.deepEqual(place.connectors, ["roof-stair", "service-ramp"]);
  assert.equal(place.omittedContents, 0);
});
