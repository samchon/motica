import { nclose } from "@automovie/config";
import assert from "node:assert/strict";
import { test } from "vitest";
import type { IAutoMovieProfilePoint } from "@automovie/interface";

import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";
import { assertBuildingRefusal } from "./assertBuildingRefusal";
import { buildingWalkable } from "./buildingWalkable";

const ANCHOR: IAutoMovieProfilePoint = { x: 0.5, y: 0.5 };

test("insets a concave room's wall lines to meet at its inner corner, holding an opening and a valid anchor", (): void => {
  const room: IAutoMovieProfilePoint[] = [
    { x: 0, y: 0 },
    { x: 4, y: 0 },
    { x: 4, y: 2 },
    { x: 2, y: 2 },
    { x: 2, y: 4 },
    { x: 0, y: 4 },
  ];
  const opening: IAutoMovieProfilePoint[] = [
    { x: 0.8, y: 0.8 },
    { x: 0.8, y: 1.2 },
    { x: 1.2, y: 1.2 },
    { x: 1.2, y: 0.8 },
  ];
  const floor = requireArchetypeFixture(buildingWalkable([room], [room, opening], ANCHOR, 0.25, "test"));
  ring(floor.rings[0], [
    { x: 0.25, y: 0.25 },
    { x: 3.75, y: 0.25 },
    { x: 3.75, y: 1.75 },
    { x: 1.75, y: 1.75 },
    { x: 1.75, y: 3.75 },
    { x: 0.25, y: 3.75 },
  ]);
  ring(floor.rings[1], opening);
  assert.ok(nclose(floor.anchor.x, ANCHOR.x, 1e-12) && nclose(floor.anchor.y, ANCHOR.y, 1e-12));
});

test("refuses a setback that collapses a narrow room's walls", (): void => {
  const narrow: IAutoMovieProfilePoint[] = [
    { x: 0, y: 0 },
    { x: 1, y: 0 },
    { x: 1, y: 3 },
    { x: 0, y: 3 },
  ];
  assertBuildingRefusal(buildingWalkable([narrow], [narrow], ANCHOR, 0.6, "test"), /has a collapsed wall setback/);
});

function ring(actual: readonly IAutoMovieProfilePoint[] | undefined, expected: readonly IAutoMovieProfilePoint[]): void {
  assert.ok(actual);
  assert.equal(actual.length, expected.length);
  expected.forEach((want: IAutoMovieProfilePoint, i: number): void => {
    const point: IAutoMovieProfilePoint | undefined = actual[i];
    assert.ok(point && nclose(point.x, want.x, 1e-12) && nclose(point.y, want.y, 1e-12), `${i}: ${JSON.stringify(point)}`);
  });
}
