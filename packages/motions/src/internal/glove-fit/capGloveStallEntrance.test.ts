import assert from "node:assert/strict";
import { test } from "vitest";
import type { IAutoMovieVector3 } from "@automovie/interface";

import { capGloveStallEntrance } from "./capGloveStallEntrance";

test("the stall cap fills the rectangular mouth opposite its directed cloth seam", () => {
  const seam: readonly number[] = [7, 2, 9, 4];
  const points: readonly IAutoMovieVector3[] = [
    { x: 0, y: 0, z: 1 },
    { x: 3, y: 0, z: 1 },
    { x: 3, y: 2, z: 1 },
    { x: 0, y: 2, z: 1 },
  ];
  const result: ReturnType<typeof capGloveStallEntrance> = capGloveStallEntrance(seam, points);
  assert.ok(result.success);
  const cap: number[] = result.value;
  assert.equal(cap.length, 6);
  let twiceArea: number = 0;
  const edges: [number, number][] = [];
  for (let i: number = 0; i < cap.length; i += 3) {
    const first: number = cap[i]!;
    const second: number = cap[i + 1]!;
    const third: number = cap[i + 2]!;
    const a: IAutoMovieVector3 = points[seam.indexOf(first)]!;
    const b: IAutoMovieVector3 = points[seam.indexOf(second)]!;
    const c: IAutoMovieVector3 = points[seam.indexOf(third)]!;
    const area: number = (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
    assert.ok(area < 0);
    twiceArea += area;
    edges.push([first, second], [second, third], [third, first]);
  }
  assert.equal(twiceArea, -12);
  for (const [i, from] of seam.entries()) {
    const to: number = seam[(i + 1) % seam.length]!;
    assert.ok(edges.some(([a, b]): boolean => a === to && b === from));
  }
});
