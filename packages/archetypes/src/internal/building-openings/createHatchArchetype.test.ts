import assert from "node:assert/strict";
import { test } from "vitest";
import { AutoMovieArchetypeUnits } from "../../core/AutoMovieArchetypeUnits";
import { createHatchArchetype } from "./createHatchArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

const IN: number = AutoMovieArchetypeUnits.INCH;
const HATCH = requireArchetypeFixture(createHatchArchetype({}, 3));

function box(id: string): { minX: number; maxX: number; minY: number; maxY: number; minZ: number; maxZ: number } {
  const part = HATCH.parts.find((candidate) => candidate.id === id);
  assert.ok(part?.transform && part.geometry.type === "primitive" && part.geometry.shape.type === "box", id);
  const { x, y, z } = part.transform.translation;
  const { width, height, depth } = part.geometry.shape;
  return { minX: x - width / 2, maxX: x + width / 2, minY: y - height / 2, maxY: y + height / 2, minZ: z - depth / 2, maxZ: z + depth / 2 };
}
const close = (a: number, b: number, what: string): void => assert.ok(Math.abs(a - b) <= 1e-12, `${what}: ${a} is not ${b}`);

test("leaves a 30 by 36 in clear opening between its four curbs", (): void => {
  // Bilco type S: a 30 x 36 in opening on a 12 in curb.
  close(box("curb-left").minX - box("curb-right").maxX, 30 * IN, "clear length");
  close(box("curb-ladder").minZ - box("curb-hinge").maxZ, 36 * IN, "clear width");
  for (const id of ["curb-left", "curb-right", "curb-ladder", "curb-hinge"]) {
    close(box(id).minY, 0, `${id} foot`);
    close(box(id).maxY, 12 * IN, `${id} top`);
  }
});

test("rests the cover on the curbs' tops, covering their outer faces", (): void => {
  const cover = box("cover");
  close(cover.minY, 12 * IN, "cover bottom");
  close(cover.minX, box("curb-right").minX, "cover right");
  close(cover.maxX, box("curb-left").maxX, "cover left");
  close(cover.minZ, box("curb-hinge").minZ, "cover hinge side");
  close(cover.maxZ, box("curb-ladder").maxZ, "cover ladder side");
});

test("hinges the cover on the hinge curb's outer top edge, and pushes and passes through the clear opening", (): void => {
  const hinge = HATCH.affordance("hinge");
  close(hinge.frame.translation.y, 12 * IN, "hinge height");
  close(hinge.frame.translation.z, box("curb-hinge").minZ, "hinge at the outer face");
  assert.deepEqual(hinge.parts, ["cover"]);
  const push = HATCH.affordance("push");
  assert.equal(push.rides, "hinge");
  close(push.width ?? NaN, 30 * IN, "push length");
  close(push.depth ?? NaN, 36 * IN, "push width");
  const opening = HATCH.affordance("opening");
  close(opening.width ?? NaN, 30 * IN, "opening length");
  close(opening.height ?? NaN, 36 * IN, "opening width");
  close(opening.frame.translation.z, box("curb-ladder").minZ, "opening at the ladder curb");
});
