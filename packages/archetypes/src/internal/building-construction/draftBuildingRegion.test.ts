import { nclose } from "@automovie/config";
import assert from "node:assert/strict";
import { test } from "vitest";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";
import { assertBuildingRefusal } from "./assertBuildingRefusal";
import { draftBuildingRegion } from "./draftBuildingRegion";

test("drafts a rectangle with its bounds, area and center anchor", (): void => {
  const region = requireArchetypeFixture(draftBuildingRegion({ type: "rectangle", value: { x: 1, z: 2, width: 4, depth: 3 } }, "room"));
  assert.deepEqual(region.bounds, [1, 2, 5, 5]);
  assert.deepEqual(region.anchor, { x: 3, y: 3.5 });
  assert.ok(nclose(region.region.area, 12, 1e-12));
  assert.equal(region.rings.length, 1);
  assert.equal(region.rings[0]?.length, 4);
});

test("refuses a rectangle without positive size at its path", (): void => {
  assertBuildingRefusal(
    draftBuildingRegion({ type: "rectangle", value: { x: 0, z: 0, width: 0, depth: 3 } }, "room"),
    /^room\.width must be positive$/,
  );
  assertBuildingRefusal(
    draftBuildingRegion({ type: "rectangle", value: { x: 0, z: 0, width: 2, depth: -1 } }, "room"),
    /^room\.depth must be positive$/,
  );
});

test("drafts a holed polygon with outer ring first and an anchor in its interior", (): void => {
  const region = requireArchetypeFixture(draftBuildingRegion(
    {
      type: "polygon",
      value: {
        vertices: [
          { x: 0, z: 0 },
          { x: 6, z: 0 },
          { x: 6, z: 6 },
          { x: 0, z: 6 },
        ],
        holes: [
          [
            { x: 2, z: 2 },
            { x: 4, z: 2 },
            { x: 4, z: 4 },
            { x: 2, z: 4 },
          ],
        ],
      },
    },
    "court",
  ));
  assert.deepEqual(region.bounds, [0, 0, 6, 6]);
  assert.equal(region.rings.length, 2);
  assert.ok(nclose(region.region.area, 36 - 4, 1e-12));
  const { x, y } = region.anchor;
  assert.ok(x > 0 && x < 6 && y > 0 && y < 6, JSON.stringify(region.anchor));
  assert.ok(!(x >= 2 && x <= 4 && y >= 2 && y <= 4), JSON.stringify(region.anchor));
});

test("prefixes a triangulation refusal with the footprint path", (): void => {
  const refusal = draftBuildingRegion(
        {
          type: "polygon",
          value: {
            vertices: [
              { x: 0, z: 0 },
              { x: 1, z: 0 },
            ],
          },
        },
        "yard",
      );
  assert.ok(!refusal.success);
  assert.equal(refusal.value, null);
  assert.match(
    `${refusal.errors[0]!.path}: ${refusal.errors[0]!.reason}`, /yard/,
  );
});
