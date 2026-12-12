import { nclose } from "@automovie/config";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";
import assert from "node:assert/strict";
import { test } from "vitest";
import { AutoMovieEngineQuaternion, AutoMovieEngineVector3 } from "@automovie/engine";
import type { IAutoMovieEnvironmentModule, IAutoMovieTransform } from "@automovie/interface";

import { assembleBuilding } from "./assembleBuilding";
import { buildingFrame } from "./buildingFrame";
import { buildingPlans as prepareBuildingPlans } from "./buildingPlans";
import type { IBuildingPlansPlan } from "./IBuildingPlansPlan";

function buildingPlans(props: Parameters<typeof prepareBuildingPlans>[0]): IBuildingPlansPlan {
  return requireArchetypeFixture(prepareBuildingPlans(props));
}

function context(frame: IAutoMovieTransform): IAutoMovieEnvironmentModule.IContext {
  return {
    id: "house",
    seed: 3,
    frame,
    anchor: (name: string) => {
      throw new Error(`no anchor ${name}`);
    },
  };
}

const PLACED: IAutoMovieTransform = buildingFrame(
  { x: 10, y: 0, z: -5 },
  AutoMovieEngineQuaternion.prepareAxisAngle(AutoMovieEngineVector3.create(0, 1, 0))(90),
);

test("stages a facade as one element under the placed building root", (): void => {
  const contribution = requireArchetypeFixture(assembleBuilding(
    buildingPlans({ type: "exterior", footprint: { type: "rectangle", value: { x: 0, z: 0, width: 6, depth: 4 } }, height: 7 }),
    context(PLACED),
  ));
  const [built] = contribution.builtEnvironments ?? [];
  assert.ok(built);
  assert.deepEqual(
    built.elements.map((element): [string, string, string | null] => [element.id, element.kind, element.parent]),
    [
      ["structure", "building", null],
      ["facade", "facade", "structure"],
    ],
  );
  assert.deepEqual(built.elements[0]?.transform, PLACED);
  assert.deepEqual(built.elements[1]?.transform.translation, { x: 0, y: 3.5, z: 0 });
  assert.deepEqual(Object.keys(contribution.anchors ?? {}), []);
  assert.equal(contribution.props, undefined);
  assert.equal(contribution.objectMotions, undefined);
});

test("assembles rooms, walls, joints, openings and a stair with their anchors", (): void => {
  const contribution = requireArchetypeFixture(assembleBuilding(
    buildingPlans({
      type: "levels",
      levels: [
        {
          id: "ground",
          rooms: {
            hall: { type: "rectangle", value: { x: 0, z: 0, width: 6, depth: 4 } },
            study: { type: "rectangle", value: { x: 6, z: 0, width: 3, depth: 4 } },
          },
          openings: [{ id: "door", kind: "passage", between: { from: "hall", to: "study" }, width: 0.9, height: 2 }],
        },
        { id: "upper", rooms: { landing: { type: "rectangle", value: { x: 0, z: 0, width: 6, depth: 4 } } } },
      ],
      stairs: [
        {
          id: "main",
          from: { level: "ground", room: "hall" },
          to: { level: "upper", room: "landing" },
          run: { from: { x: 1, z: 2 }, to: { x: 5, z: 2 } },
          width: 1,
          steps: 16,
        },
      ],
    }),
    context(PLACED),
  ));
  const [built] = contribution.builtEnvironments ?? [];
  assert.ok(built);
  const count = (kind: string): number => built.elements.filter((element): boolean => element.kind === kind).length;
  assert.equal(count("wall"), 7 + 4);
  assert.equal(count("wall joint"), 6 + 4);
  assert.equal(count("floor"), 3);
  assert.equal(count("ceiling"), 3);
  assert.equal(count("stair"), 16);
  assert.deepEqual(
    built.spaces.map((space): string => space.id),
    ["structure", "ground/hall", "ground/study", "upper/landing"],
  );
  assert.deepEqual(
    built.connectors.map((connector): string => connector.id),
    ["ground/door", "stairs/main"],
  );
  const anchors = contribution.anchors ?? {};
  for (const name of ["ground/hall", "ground/study", "upper/landing", "ground/door", "ground/door/clear/head", "stairs/main/from", "stairs/main/to"])
    assert.ok(anchors[name], name);
  // Building-local (5, 3.16, 2) turns a quarter about +Y to (2, 3.16, -5), then shifts by (10, 0, -5).
  const top = anchors["stairs/main/to"]?.translation;
  assert.ok(top && nclose(top.x, 12, 1e-12) && nclose(top.y, 2.8 + 2 * 0.18, 1e-12) && nclose(top.z, -10, 1e-12), JSON.stringify(top));
});

test("adds the door leaves as props and their swings as object motions", (): void => {
  const contribution = requireArchetypeFixture(assembleBuilding(
    buildingPlans({
      type: "levels",
      levels: [
        {
          id: "ground",
          rooms: {
            hall: { type: "rectangle", value: { x: 0, z: 0, width: 6, depth: 4 } },
            study: { type: "rectangle", value: { x: 6, z: 0, width: 3, depth: 4 } },
          },
          openings: [{ id: "door", kind: "door", between: { from: "hall", to: "study" }, swing: { from: 0, to: 1, degrees: 90 } }],
        },
      ],
    }),
    context(PLACED),
  ));
  assert.deepEqual(
    contribution.props?.map((prop): string => prop.node),
    ["house/ground/door"],
  );
  assert.equal(contribution.objectMotions?.length, 1);
});
