import { requireMotionValue } from "../../test/motions/requireMotionValue";
import assert from "node:assert/strict";
import { test } from "vitest";
import {
  AutoMovieEnginePhysics,
  AutoMovieEngineQuaternion,
} from "@automovie/engine";
import type {
  IAutoMovieMotionHumanProp,
  IAutoMovieMotionHumanPropReader,
} from "@automovie/interface";

import { humanFixtureBody } from "../../test/motions/humanFixtureBody";
import { motionActionContext } from "../../test/motions/motionActionContext";
import type { IHumanMaterialContactFace } from "../geometry/IHumanMaterialContactFace";
import type { IHumanMaterialContactSite } from "../geometry/IHumanMaterialContactSite";
import { prepareHumanMaterialContactStill } from "./prepareHumanMaterialContactStill";

const identity = AutoMovieEngineQuaternion.identity();
const outline = [
  { x: -0.5, y: 0, z: -0.5 },
  { x: 0.5, y: 0, z: -0.5 },
  { x: 0.5, y: 0, z: 0.5 },
  { x: -0.5, y: 0, z: 0.5 },
] as const;
const face = (t: number): IHumanMaterialContactFace => ({
  frame: { position: { x: t, y: 0, z: 0 }, rotation: identity },
  outline,
});
const site: IHumanMaterialContactSite = {
  support: { kind: "ground" },
  prepareContact: () =>
    AutoMovieEnginePhysics.preparePhysicalShapeFaceContact(
      { position: { x: 0, y: 0, z: 0 }, rotation: identity },
      outline,
    ),
  at: (t: number): ReturnType<IHumanMaterialContactSite["at"]> => ({ success: true, value: face(t) }),
};
const table: IAutoMovieMotionHumanProp = {
  subject: "table",
  frame: { position: { x: 0, y: 0, z: 0 }, rotation: identity },
  points: {},
};

test("keeps the moving site when the prop does not rest through the end", async () => {
  const base = motionActionContext(
    await humanFixtureBody("m-average"),
    {},
    { props: [table] },
  ).prop("table");
  const moving: IAutoMovieMotionHumanPropReader = {
    ...base,
    restsThrough: () => false,
  };
  assert.equal(prepareHumanMaterialContactStill(moving, site)(1, 2), site);
  assert.equal(prepareHumanMaterialContactStill(base, site)(1, 2), site);
});

test("holds the opening face through the end on a resting prop, and follows the site after it", async () => {
  const base = motionActionContext(
    await humanFixtureBody("m-average"),
    {},
    { props: [table] },
  ).prop("table");
  const reader: IAutoMovieMotionHumanPropReader = {
    ...base,
    restsThrough: () => true,
  };
  const still = prepareHumanMaterialContactStill(reader, site)(1, 2);
  assert.deepEqual(requireMotionValue(still.at(1.5)), face(1));
  assert.deepEqual(requireMotionValue(still.at(2)), face(1));
  assert.deepEqual(requireMotionValue(still.at(3)), face(3));
  const opening = face(0.5);
  assert.equal(
    requireMotionValue(prepareHumanMaterialContactStill(reader, site)(1, 2, opening).at(1.9)),
    opening,
  );
});
