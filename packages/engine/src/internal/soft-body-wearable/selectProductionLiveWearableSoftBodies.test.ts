import assert from "node:assert/strict";
import { test } from "vitest";
import type { IAutoMovieSoftBodyDomain } from "@automovie/interface";

import { selectProductionLiveWearableSoftBodies } from "./selectProductionLiveWearableSoftBodies";

type Domain = Pick<IAutoMovieSoftBodyDomain, "id" | "anchors" | "colliders">;

const moving = (id: string): Domain => ({
  id,
  anchors: [
    {
      id: "hand",
      particle: 0,
      position: null,
      binding: { kind: "node", node: "door", offset: { x: 0, y: 0, z: 0 } },
    },
  ],
  colliders: [],
});
const still = (id: string): Domain => ({ id, anchors: [], colliders: [] });

test("places the shot's selected domains in the production order", () => {
  const cape: Domain = moving("cape");
  const scarf: Domain = moving("scarf");
  assert.deepEqual(
    selectProductionLiveWearableSoftBodies(
      [scarf, still("rug"), cape],
      ["veil", "cape", "scarf"],
    ),
    [
      { domain: cape, subjectIndex: 1, maxSubjects: 3 },
      { domain: scarf, subjectIndex: 2, maxSubjects: 3 },
    ],
  );
});

test("refuses an unselected moving domain or a selected static one", () => {
  assert.throws(
    () => selectProductionLiveWearableSoftBodies([moving("cape")], []),
    {
      message:
        'Live wearable soft body "cape" declares a moving boundary but the live wearable soft-body selection does not select it.',
    },
  );
  assert.throws(
    () => selectProductionLiveWearableSoftBodies([still("rug")], ["rug"]),
    {
      message:
        'Live wearable soft body "rug" is selected for a live solve but declares no moving boundary.',
    },
  );
});

test("refuses repeated domain ids", () => {
  assert.throws(
    () => selectProductionLiveWearableSoftBodies([still("rug"), still("rug")], []),
    { message: "Compiled soft-body domain ids must be unique." },
  );
});
