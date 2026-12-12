import assert from "node:assert/strict";
import { test } from "vitest";
import {
  AutoMovieEngineFilmTolerance,
  AutoMovieEnginePhysics,
} from "@automovie/engine";
import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanPreparedCurve,
  IAutoMoviePhysicalShape,
  IAutoMovieRigidTransform,
} from "@automovie/interface";

import { requireMotionValue } from "../test/motions/requireMotionValue";
import { indexGroupContactPairs } from "./indexGroupContactPairs";
import { prepareGroupContactPhases } from "./prepareGroupContactPhases";
import { prepareGroupContactShapeRanges } from "./prepareGroupContactShapeRanges";
import { readGroupContactMargin } from "./readGroupContactMargin";
import { prepareHumanGroupTranslation } from "./prepareHumanGroupTranslation";
import { prepareHumanGroupTravel } from "./prepareHumanGroupTravel";

test("indexes opposite endpoint orders in the same cast pair", () => {
  const links = [
    { a: { subject: "z" }, b: { subject: "a" } },
    { a: { subject: "m" }, b: { subject: "z" } },
    { a: { subject: "a" }, b: { subject: "z" } },
  ];
  const pairs = indexGroupContactPairs(["m", "z", "a"], links);
  assert.deepEqual(pairs[0]!.get(1), [links[1]]);
  assert.equal(pairs[0]!.has(2), false);
  assert.deepEqual(pairs[1]!.get(2), [links[0], links[2]]);
});

test("hands contact windows over at their boundary in declaration order", () => {
  const windows = [
    { index: 0, start: 1, end: 3 },
    { index: 1, start: 0, end: 2 },
    { index: 2, start: 2, end: 4 },
  ];
  const active = prepareGroupContactPhases(windows);
  assert.deepEqual(active(0, 1), [windows[1]]);
  const shared = active(1, 1.5);
  assert.deepEqual(shared, [windows[0], windows[1]]);
  assert.equal(active(1.5, 2), shared);
  assert.deepEqual(active(2, 3), [windows[0], windows[2]]);
  assert.deepEqual(active(3, 4), [windows[2]]);
  assert.deepEqual(active(4, 5), []);
});

test("keeps the nearest gap and reports the first penetrating sphere", () => {
  const axis: string = "groupContacts[0]";
  const source: IGroupPose = groupPose([sphere("left", 0)]);
  const spaced: IGroupPose = groupPose(
    Array.from({ length: 8 }, (_, index) => sphere(`right-${index}`, index + 2)),
  );
  const touching: IGroupPose = groupPose([sphere("touching", 1)]);
  const skin: number = AutoMovieEngineFilmTolerance.SELF;
  assert.equal(
    requireMotionValue(readGroupContactMargin(axis, "a", source, "b", spaced, [], undefined, 0)).distance,
    1 + skin,
  );
  assert.equal(
    requireMotionValue(readGroupContactMargin(axis, "a", source, "b", touching, [], undefined, 0)).distance,
    skin,
  );
  const result: ReturnType<typeof readGroupContactMargin> = readGroupContactMargin(
    axis,
    "a",
    source,
    "b",
    groupPose([sphere("first", 0.75), sphere("deeper", 0.25)]),
    [],
    undefined,
    0.5,
  );
  assert.equal(result.success, false);
  assert.equal(result.value, null);
  assert.equal(result.errors.length, 1);
  const error: IAutoMovieMotionError | undefined = result.errors[0];
  assert.ok(error);
  assert.equal(error.axis, axis);
  assert.equal(error.performer, "a");
  assert.deepEqual(error.location, {
    subject: "a",
    filmTime: 0.5,
    point: { x: 0, y: 0, z: 0 },
  });
  assert.deepEqual(error.value, {
    first: {
      subject: "a",
      bone: "hips",
      shape: "left",
      position: { x: 0, y: 0, z: 0 },
    },
    second: { subject: "b", bone: "hips", shape: "first" },
    time: 0.5,
    distance: -0.25,
  });
});

test("bounds relative translation without counting shared velocity", () => {
  const linear = (x: number): IAutoMovieMotionHumanPreparedCurve => ({
    times: [1, 3],
    width: 3,
    degree: 1,
    coefficients: [x, 2, 0, 0, 0, 0],
  });
  const left = prepareHumanGroupTranslation(linear(4), 2);
  const movingWith = prepareHumanGroupTranslation(linear(11), 2);
  const held = prepareHumanGroupTranslation(undefined, 2);
  const window = { start: 2, end: 3 };

  assert.deepEqual(left.offset(1.5), { x: -1, y: 0, z: 0 });
  assert.deepEqual(left.offset(4), { x: 2, y: 0, z: 0 });
  assert.deepEqual(left.offset(0), { x: -2, y: 0, z: 0 });

  const shared = prepareHumanGroupTravel(left, movingWith, window);
  assert.equal(shared?.travel(2, 2.5), 0);
  const againstHeld = prepareHumanGroupTravel(left, held, window);
  const travel: number | undefined = againstHeld?.travel(2, 2.5);
  // At two metres per second over half a second, the bound allows rounding up.
  assert.ok(travel !== undefined && 1 <= travel && travel < 1 + 1e-12);
});

test("skips distant partner shape ranges once a closer bounds gap is certified", () => {
  const axis: string = "groupContacts[0]";
  const source: IGroupPose = groupPose([sphere("left", 0)]);
  let farBoundsReads: number = 0;
  const nearChunk: IGroupShape[] = [
    sphere("near", 1.5),
    sphere("near-1", 5),
    sphere("near-2", 6),
    sphere("near-3", 7),
  ];
  const farChunk: IGroupShape[] = Array.from({ length: 12 }, (_, index) => {
    const item: IGroupShape = sphere(`far-${index}`, 10 + index);
    const bounds = item.bounds;
    return {
      ...item,
      get bounds() {
        ++farBoundsReads;
        return bounds;
      },
    };
  });
  const partnerShapes: readonly IGroupShape[] = [...nearChunk, ...farChunk];
  const ranges = prepareGroupContactShapeRanges(partnerShapes);
  farBoundsReads = 0;
  const partner: IGroupPose = {
    root: nearChunk[0]!.pose.position,
    shapes: partnerShapes,
    site() {
      throw new Error("This group pair has no declared contact sites");
    },
    ranges: () => ranges,
  };
  const margin = readGroupContactMargin(
    axis,
    "a",
    source,
    "b",
    partner,
    [],
    undefined,
    0,
  );
  assert.equal(requireMotionValue(margin).distance, 0.5 + AutoMovieEngineFilmTolerance.SELF);
  // All 12 far shapes sit in later 4-shape ranges whose union gap exceeds the
  // certified margin from chunk 0, so their individual bounds are never read.
  assert.equal(farBoundsReads, 0);
});

type IGroupPose = Parameters<typeof readGroupContactMargin>[2];
type IGroupShape = IGroupPose["shapes"][number];

function sphere(id: string, x: number): IGroupShape {
  const transform: IAutoMovieRigidTransform = {
    position: { x: 0, y: 0, z: 0 },
    rotation: { x: 0, y: 0, z: 0, w: 1 },
  };
  const shape: IAutoMoviePhysicalShape = {
    kind: "sphere",
    id,
    material: "skin",
    radius: 0.5,
    transform,
  };
  const pose: IAutoMovieRigidTransform = {
    ...transform,
    position: { x, y: 0, z: 0 },
  };
  const bounds = AutoMovieEnginePhysics.preparePhysicalShapeBounds(shape);
  return { bone: "hips", pose, query: { shape, bounds }, bounds: bounds(pose) };
}

function groupPose(shapes: readonly IGroupShape[]): IGroupPose {
  return {
    root: shapes[0]!.pose.position,
    shapes,
    site() {
      throw new Error("This group pair has no declared contact sites");
    },
    ranges: () => prepareGroupContactShapeRanges(shapes),
  };
}
