import assert from "node:assert/strict";
import { test } from "vitest";
import type { IAutoMoviePlanarPoint } from "@automovie/interface";


import { triangulatePolygon } from "./triangulatePolygon";

const area = (polygon: readonly IAutoMoviePlanarPoint[], [a, b, c]: [number, number, number]): number => {
  const p: IAutoMoviePlanarPoint = polygon[a]!;
  const q: IAutoMoviePlanarPoint = polygon[b]!;
  const r: IAutoMoviePlanarPoint = polygon[c]!;
  return ((q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x)) / 2;
};
const ARROW: IAutoMoviePlanarPoint[] = [
  { x: 0, y: 0 },
  { x: 4, y: 0 },
  { x: 4, y: 4 },
  { x: 2, y: 1 },
  { x: 0, y: 4 },
];

void test("cuts a concave polygon into counter-clockwise triangles covering its area", (): void => {
  const result = triangulatePolygon(ARROW);
  assert.ok(result.success);
  const triangles = result.value;
  assert.equal(triangles.length, 3);
  assert.ok(triangles.every((t: [number, number, number]): boolean => area(ARROW, t) > 0));
  assert.equal(triangles.reduce((sum: number, t: [number, number, number]): number => sum + area(ARROW, t), 0), 10);
});

void test("walks a clockwise polygon counter-clockwise", (): void => {
  const clockwise: IAutoMoviePlanarPoint[] = [...ARROW].reverse();
  const result = triangulatePolygon(clockwise);
  assert.ok(result.success);
  const triangles = result.value;
  assert.ok(triangles.every((t: [number, number, number]): boolean => area(clockwise, t) > 0));
  assert.equal(triangles.reduce((sum: number, t: [number, number, number]): number => sum + area(clockwise, t), 0), 10);
});

void test("refuses fewer than three corners and a self-crossing ring", (): void => {
  const short = triangulatePolygon([{ x: 0, y: 0 }, { x: 1, y: 0 }]);
  assert.ok(!short.success);
  assert.equal(short.value, null);
  assert.match(
    short.errors[0]!.reason,
    /a polygon needs at least 3 corners to triangulate, but had 2/,
  );
  const crossing = triangulatePolygon([
      { x: 0, y: 0 },
      { x: 2, y: 2 },
      { x: 2, y: 0 },
      { x: 0, y: 2 },
    ]);
  assert.ok(!crossing.success);
  assert.equal(crossing.value, null);
  assert.match(crossing.errors[0]!.reason, /crosses itself/);
});
