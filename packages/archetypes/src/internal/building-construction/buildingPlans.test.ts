import { nclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { AutoMovieArchetypeEnvironment } from "../../environments/AutoMovieArchetypeEnvironment";
import type { IAutoMovieArchetypeEnvironmentBuildingFootprint } from "../../environments/IAutoMovieArchetypeEnvironmentBuildingFootprint";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";
import { assertBuildingRefusal } from "./assertBuildingRefusal";
import { buildingPlans } from "./buildingPlans";
import type { IBuildingPlansPlanShape } from "./IBuildingPlansPlanShape";

const HALL: IAutoMovieArchetypeEnvironmentBuildingFootprint = { type: "rectangle", value: { x: 0, z: 0, width: 6, depth: 4 } };
const STUDY: IAutoMovieArchetypeEnvironmentBuildingFootprint = { type: "rectangle", value: { x: 6, z: 0, width: 3, depth: 4 } };

function plan(props: AutoMovieArchetypeEnvironment.IBuildingLevelPlanProps): IBuildingPlansPlanShape {
  const result = requireArchetypeFixture(buildingPlans(props));
  assert.equal(result.kind, "plan");
  if (result.kind !== "plan") throw new Error("not a level plan");
  return result;
}

describe("exterior", (): void => {
  test("keeps the facade footprint, height and default swatch", (): void => {
    const facade = requireArchetypeFixture(buildingPlans({ type: "exterior", footprint: HALL, height: 7 }));
    assert.equal(facade.kind, "facade");
    if (facade.kind !== "facade") return;
    assert.equal(facade.height, 7);
    assert.equal(facade.color, "#c1b7a5");
    assert.deepEqual(facade.region.bounds, [0, 0, 6, 4]);
  });

  test("refuses a nonpositive facade height", (): void => {
    assertBuildingRefusal(buildingPlans({ type: "exterior", footprint: HALL, height: 0 }), /^facade\.height must be positive$/);
  });
});

describe("levels", (): void => {
  test("stacks storeys above both slabs by default with standard wall and slab thickness", (): void => {
    const shape = plan({
      type: "levels",
      levels: [
        { id: "ground", rooms: { hall: HALL } },
        { id: "upper", height: 2.6, rooms: { hall: HALL } },
      ],
    });
    assert.equal(shape.wall, 0.15);
    assert.equal(shape.slab, 0.18);
    assert.deepEqual(
      shape.levels.map((level): [string, number, number] => [level.id, level.elevation, level.height]),
      [
        ["ground", 0, 2.8],
        ["upper", 2.8 + 2 * 0.18, 2.6],
      ],
    );
  });

  test("sets each room's walkable support half a wall inside its region", (): void => {
    const shape = plan({ type: "levels", wallThickness: 0.2, levels: [{ id: "ground", rooms: { hall: HALL } }] });
    const support = shape.levels[0]?.rooms[0]?.support.rings[0];
    assert.ok(support);
    const xs: number[] = support.map((p): number => p.x);
    const zs: number[] = support.map((p): number => p.y);
    assert.ok(nclose(Math.min(...xs), 0.1, 1e-12) && nclose(Math.max(...xs), 5.9, 1e-12));
    assert.ok(nclose(Math.min(...zs), 0.1, 1e-12) && nclose(Math.max(...zs), 3.9, 1e-12));
  });

  test("keeps the stair cut out of the upper room's walkable support", (): void => {
    const shape = plan({
      type: "levels",
      levels: [
        { id: "ground", rooms: { hall: HALL } },
        { id: "upper", rooms: { landing: HALL } },
      ],
      stairs: [
        {
          id: "main",
          from: { level: "ground", room: "hall" },
          to: { level: "upper", room: "landing" },
          run: { from: { x: 1, z: 2 }, to: { x: 5, z: 2 } },
          width: 1,
          steps: 18,
        },
      ],
    });
    assert.equal(shape.stairs.length, 1);
    assert.equal(shape.levels[1]?.rooms[0]?.support.rings.length, 2);
    assert.equal(shape.levels[0]?.rooms[0]?.support.rings.length, 1);
  });

  test("admits openings between rooms of the level and to the outdoors", (): void => {
    const shape = plan({
      type: "levels",
      levels: [
        {
          id: "ground",
          rooms: { hall: HALL, study: STUDY },
          openings: [
            { id: "door", kind: "passage", between: { from: "hall", to: "study" }, width: 0.9, height: 2 },
            { id: "front", kind: "window", between: { from: "hall", to: null }, edge: { from: { x: 0, z: 0 }, to: { x: 6, z: 0 } }, width: 1, height: 1, sill: 0.9 },
          ],
        },
      ],
    });
    assert.deepEqual(
      shape.levels[0]?.openings.map((opening): string => opening.id),
      ["door", "front"],
    );
  });
});

describe("refusals", (): void => {
  test("refuses an empty building, a repeated level and an empty level", (): void => {
    assertBuildingRefusal(buildingPlans({ type: "levels", levels: [] }), /^building\.levels is empty$/);
    assertBuildingRefusal(
      buildingPlans({
          type: "levels",
          levels: [
            { id: "a", rooms: { hall: HALL } },
            { id: "a", rooms: { hall: HALL } },
          ],
        }),
      /building\.levels repeats name "a"/,
    );
    assertBuildingRefusal(buildingPlans({ type: "levels", levels: [{ id: "a", rooms: {} }] }), /level "a"\.rooms is empty/);
  });

  test("refuses a storey that does not clear the one below and both slabs", (): void => {
    assertBuildingRefusal(
      buildingPlans({
          type: "levels",
          levels: [
            { id: "a", rooms: { hall: HALL } },
            { id: "b", elevation: 3, rooms: { hall: HALL } },
          ],
        }),
      /level "b"\.elevation must clear the previous storey and both slabs/,
    );
  });

  test("refuses overlapping rooms", (): void => {
    assertBuildingRefusal(
      buildingPlans({
          type: "levels",
          levels: [
            {
              id: "a",
              rooms: { hall: HALL, nook: { type: "rectangle", value: { x: 5, z: 1, width: 2, depth: 2 } } },
            },
          ],
        }),
      /level "a": rooms "hall" and "nook" have overlapping interiors/,
    );
  });

  test("refuses an opening with an invalid room pair or a name shared with a room", (): void => {
    for (const between of [
      { from: "hall", to: "hall" },
      { from: "attic", to: null },
      { from: "hall", to: "attic" },
    ])
      assertBuildingRefusal(
        buildingPlans({
            type: "levels",
            levels: [
              {
                id: "a",
                rooms: { hall: HALL, study: STUDY },
                openings: [{ id: "gap", kind: "passage", between, width: 0.9, height: 2 }],
              },
            ],
          }),
        /level "a"\.openings\.gap names an invalid room pair/,
      );
    assertBuildingRefusal(
      buildingPlans({
          type: "levels",
          levels: [
            {
              id: "a",
              rooms: { hall: HALL, study: STUDY },
              openings: [{ id: "hall", kind: "passage", between: { from: "hall", to: "study" }, width: 0.9, height: 2 }],
            },
          ],
        }),
      /level "a"\.openings repeats name "hall"/,
    );
  });

  test("refuses nonpositive wall or slab thickness", (): void => {
    assertBuildingRefusal(
      buildingPlans({ type: "levels", wallThickness: 0, levels: [{ id: "a", rooms: { hall: HALL } }] }),
      /^wallThickness must be positive$/,
    );
    assertBuildingRefusal(
      buildingPlans({ type: "levels", slabThickness: -0.1, levels: [{ id: "a", rooms: { hall: HALL } }] }),
      /^slabThickness must be positive$/,
    );
  });
});
