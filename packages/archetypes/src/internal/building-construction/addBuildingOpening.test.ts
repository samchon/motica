import { nclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineTransform } from "@automovie/engine";
import type { IAutoMovieEnvironmentModule, IAutoMovieVector3 } from "@automovie/interface";

import type { AutoMovieArchetypeEnvironment } from "../../environments/AutoMovieArchetypeEnvironment";
import { addBuildingOpening } from "./addBuildingOpening";
import { assertBuildingRefusal } from "./assertBuildingRefusal";
import { buildingFrame } from "./buildingFrame";
import type { IBuildingAssembly } from "./IBuildingAssembly";
import type { IBuildingPlansLevel } from "./IBuildingPlansLevel";

const LEVEL: IBuildingPlansLevel = { id: "ground", elevation: 0, height: 2.8, rooms: [], openings: [] };
const WALL: string = "ground/wall/0,0:6,0";
const CONTEXT: IAutoMovieEnvironmentModule.IContext = {
  id: "house",
  seed: undefined,
  frame: AutoMovieEngineTransform.identity(),
  anchor: (name: string) => {
    throw new Error(`no anchor ${name}`);
  },
};

function assembly(): IBuildingAssembly {
  return {
    environment: {
      id: "house",
      version: 1,
      units: "meter",
      buildings: [],
      models: [],
      modelReferences: [],
      elements: [],
      spaces: [],
      surfaces: [],
      walkable: [],
      boundaries: [],
      openings: [],
      connectors: [],
    },
    anchors: {},
    props: [],
    clips: [],
  };
}

function near(actual: IAutoMovieVector3 | undefined, x: number, y: number, z: number): void {
  assert.ok(
    actual !== undefined && nclose(actual.x, x, 1e-12) && nclose(actual.y, y, 1e-12) && nclose(actual.z, z, 1e-12),
    `${JSON.stringify(actual)} != ${JSON.stringify({ x, y, z })}`,
  );
}

function open(target: IBuildingAssembly, opening: AutoMovieArchetypeEnvironment.IBuildingOpening, turn: boolean): ReturnType<typeof addBuildingOpening> {
  return addBuildingOpening(target, LEVEL, WALL, 6, 0.2, { opening, turn }, buildingFrame({ x: 0, y: 0, z: 0 }), CONTEXT);
}

const PASSAGE: AutoMovieArchetypeEnvironment.IBuildingPassageOpening = {
  id: "door",
  kind: "passage",
  between: { from: "hall", to: "study" },
  width: 0.9,
  height: 2,
  offset: 1,
};

describe("passage", (): void => {
  test("cuts the aperture at the offset from the wall centre with its clear-section anchors", (): void => {
    const target: IBuildingAssembly = assembly();
    assert.ok(open(target, PASSAGE, false).success);
    near(target.anchors["ground/door"]?.translation, 4, 0, 0);
    near(target.anchors["ground/door/clear/left"]?.translation, 3.55, 0, 0);
    near(target.anchors["ground/door/clear/right"]?.translation, 4.45, 0, 0);
    near(target.anchors["ground/door/clear/head"]?.translation, 4, 2, 0);
    const [record] = target.environment.openings;
    assert.equal(record?.id, "ground/door");
    assert.equal(record?.kind, "passage");
    assert.equal(record?.boundary, WALL);
    assert.equal(record?.fill, null);
    assert.equal(record?.operation, undefined);
    const xs: number[] = record?.profile?.outline.map((p): number => p.x) ?? [];
    assert.ok(nclose(Math.min(...xs), 3.55, 1e-12) && nclose(Math.max(...xs), 4.45, 1e-12), JSON.stringify(xs));
  });

  test("adds a threshold and passage connector from the first room", (): void => {
    const target: IBuildingAssembly = assembly();
    assert.ok(open(target, PASSAGE, false).success);
    assert.equal(target.environment.surfaces[0]?.surface.id, "house/ground/door/threshold");
    assert.equal(target.environment.connectors[0]?.from, "ground/hall");
    assert.equal(target.environment.connectors[0]?.to, "ground/study");
  });

  test("mirrors the offset and faces the other way on a turned wall", (): void => {
    const target: IBuildingAssembly = assembly();
    assert.ok(open(target, PASSAGE, true).success);
    near(target.anchors["ground/door"]?.translation, 2, 0, 0);
    near(target.anchors["ground/door/clear/left"]?.translation, 2.45, 0, 0);
  });
});

describe("window", (): void => {
  test("cuts at the sill with neither clear anchors nor threshold", (): void => {
    const target: IBuildingAssembly = assembly();
    assert.ok(open(target, { id: "view", kind: "window", between: { from: "hall", to: null }, width: 1, height: 1, sill: 0.9 }, false).success);
    near(target.anchors["ground/view"]?.translation, 3, 0.9, 0);
    assert.equal(target.anchors["ground/view/clear/left"], undefined);
    const ys: number[] = target.environment.openings[0]?.profile?.outline.map((p): number => p.y) ?? [];
    assert.deepEqual([Math.min(...ys), Math.max(...ys)], [0.9, 1.9]);
    assert.deepEqual(target.environment.surfaces, []);
    assert.deepEqual(target.environment.connectors, []);
  });
});

describe("door", (): void => {
  const DOOR: AutoMovieArchetypeEnvironment.IBuildingDoorOpening = { id: "door", kind: "door", between: { from: "hall", to: "study" } };

  test("places the fixed frame and the hinged leaf as elements and the leaf as a prop", (): void => {
    const target: IBuildingAssembly = assembly();
    assert.ok(open(target, DOOR, false).success);
    assert.deepEqual(
      target.environment.elements.map((element): [string, string, string | null] => [element.id, element.kind, element.space]),
      [
        ["ground/door/frame", "door frame", "ground/hall"],
        ["ground/door", "door leaf", "ground/hall"],
      ],
    );
    assert.deepEqual(
      target.props.map((prop): string => prop.node),
      ["house/ground/door"],
    );
    const operation = target.environment.openings[0]?.operation;
    assert.equal(operation?.state, "closed");
    assert.deepEqual(
      operation?.states.map((state): string => state.id),
      ["closed", "open"],
    );
  });

  test("keeps a door without a swing closed: no clip, threshold or connector", (): void => {
    const target: IBuildingAssembly = assembly();
    assert.ok(open(target, DOOR, false).success);
    assert.deepEqual(target.clips, []);
    assert.deepEqual(target.environment.surfaces, []);
    assert.deepEqual(target.environment.connectors, []);
  });

  test("opens the threshold when a swing of at least 90 degrees passes 90 degrees", (): void => {
    const target: IBuildingAssembly = assembly();
    assert.ok(open(target, { ...DOOR, swing: { from: 1, to: 3, degrees: 90 } }, false).success);
    assert.equal(target.clips.length, 1);
    const opensAt: number = 1 + (3 - 1) * (90 / 90);
    assert.equal(target.environment.surfaces[0]?.surface.availableStart, opensAt);
    assert.equal(target.environment.connectors[0]?.availableFrom, opensAt);
  });

  test("drives a narrower swing on screen but leaves the doorway closed", (): void => {
    const target: IBuildingAssembly = assembly();
    assert.ok(open(target, { ...DOOR, swing: { from: 1, to: 3, degrees: 60 } }, false).success);
    assert.equal(target.clips.length, 1);
    assert.deepEqual(target.environment.surfaces, []);
  });
});

test("refuses an opening into the wall's end joints or through the storey's clear height", (): void => {
  assertBuildingRefusal(open(assembly(), { ...PASSAGE, offset: 0, width: 5.85 }, false), /^opening "house\/ground\/door" does not fit/);
  assertBuildingRefusal(open(assembly(), { ...PASSAGE, offset: 2.6 }, false), /does not fit its wall's width/);
  assertBuildingRefusal(
    open(assembly(), { id: "view", kind: "window", between: { from: "hall", to: null }, width: 1, height: 1.9, sill: 0.9 }, false),
    /does not fit its wall's width, clear height or end joints/,
  );
});
