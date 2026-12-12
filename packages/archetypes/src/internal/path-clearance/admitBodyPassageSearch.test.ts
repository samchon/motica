import assert from "node:assert/strict";
import { test } from "vitest";
import type { IAutoMovieVector3 } from "@automovie/interface";

import type { AutoMovieArchetypePassage } from "../../core/AutoMovieArchetypePassage";
import { admitBodyPassageSearch } from "./admitBodyPassageSearch";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

const at = (x: number, y: number, z: number): IAutoMovieVector3 => ({ x, y, z });
interface IBodyOverride {
  id?: string;
  margin?: number;
  radius?: number;
}

interface IBodyRefusal {
  body: AutoMovieArchetypePassage.IObstacle;
  axis: string;
}

const body = (outline: IAutoMovieVector3[], extra: IBodyOverride = {}): AutoMovieArchetypePassage.IObstacle => ({
  id: extra.id ?? "cart",
  margin: extra.margin ?? 0.1,
  footprint: { outline, radius: extra.radius ?? 0.05 },
});

test("hulls the outline on the floor, dropping inner points, and keeps radius and margin", (): void => {
  const names = new Set<string>();
  const hull = requireArchetypeFixture(admitBodyPassageSearch("passage", "subject", body([at(0, 1, 0), at(2, 0, 0), at(1, 3, 1), at(2, 0, 2), at(0, 0, 2)]), names));
  assert.equal(hull.points.length, 4);
  assert.ok(hull.points.every((point) => point.y === 0));
  assert.equal(hull.points.some((point) => point.x === 1 && point.z === 1), false);
  assert.deepEqual([hull.radius, hull.margin], [0.05, 0.1]);
  assert.deepEqual([...names], ["cart"]);
});

test("refuses an empty or repeated name, a negative margin or radius and an empty outline", (): void => {
  const square = [at(0, 0, 0), at(1, 0, 0), at(1, 0, 1)];
  const cases: IBodyRefusal[] = [
    { body: body(square, { id: "" }), axis: "subject.id" },
    { body: body(square, { id: "taken" }), axis: "subject.id" },
    { body: body(square, { margin: -0.01 }), axis: "subject.margin" },
    { body: body(square, { radius: -0.01 }), axis: "subject.footprint.radius" },
    { body: body([]), axis: "subject.footprint.outline" },
  ];
  for (const { body: candidate, axis } of cases) {
    const result = admitBodyPassageSearch("passage", "subject", candidate, new Set(["taken"]));
    assert.equal(result.success, false, axis);
    const [error] = result.errors;
    assert.equal(error?.domain, "archetype");
    assert.equal(error?.archetype, "passage");
    assert.equal(error?.axis, axis);
  }
});
