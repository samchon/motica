import { qclose, vclose } from "@automovie/config";
import assert from "node:assert/strict";
import { AutoMovieEngineQuaternion, AutoMovieEngineVector3 } from "@automovie/engine";
import type { IAutoMovieAffordance } from "@automovie/interface";
import { describe, test } from "vitest";

import { createDinghyArchetype } from "./createDinghyArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

/** The roundoff of a prepared site against the fully posed dinghy. */
const ROUNDING: number = 128 * Number.EPSILON;

describe("createDinghyArchetype", (): void => {
  test("builds the fixed 3.64 by 1.42 m hull whatever the seed", (): void => {
    for (const seed of [undefined, 2]) {
      const dinghy = requireArchetypeFixture(createDinghyArchetype({}, seed));
      assert.equal(dinghy.dimensions.length, 3.64);
      assert.equal(dinghy.dimensions.beam, 1.42);
    }
  });

  test("hangs the rudder at the transom of the drawn length", (): void => {
    const rudder: IAutoMovieAffordance = requireArchetypeFixture(createDinghyArchetype()).affordance("rudder");
    assert.ok(Math.abs(rudder.frame.translation.z + 1.82) < 1e-12);
  });

  test("reads the rudder's tiller and extension from the prepared site as the fully posed dinghy places them", (): void => {
    const dinghy = requireArchetypeFixture(createDinghyArchetype());
    const read = dinghy.prepareArticulateSite();
    assert.ok(read !== undefined);
    const steering = { rudder: 22, extensionSwing: -15, extensionLift: 25 };
    const turned = requireArchetypeFixture(dinghy.articulate(steering));
    for (const id of ["extensionSwing", "tiller"] as const) {
      const prepared = read(id, steering)?.frame;
      const full = turned.affordance(id).frame;
      assert.ok(prepared !== undefined, id);
      assert.ok(vclose(prepared.translation, full.translation, ROUNDING), `${id} translation`);
      assert.ok(qclose(prepared.rotation, full.rotation, ROUNDING), `${id} rotation`);
      assert.ok(vclose(prepared.scale, full.scale, ROUNDING), `${id} scale`);
    }
  });

  test("leaves a moved sheet and the sheet grip to the full pose, the held tail along its block-to-hand line", (): void => {
    const dinghy = requireArchetypeFixture(createDinghyArchetype());
    const read = dinghy.prepareArticulateSite();
    assert.ok(read !== undefined);
    const steering = { rudder: 22, extensionSwing: -15, extensionLift: 25 };
    const sheet = { ...steering, boom: 31, sheetSwing: 18, sheetLift: 24 };
    assert.equal(read("extensionSwing", sheet), undefined);
    assert.equal(read("mainSheet", steering), undefined);
    const trimmed = requireArchetypeFixture(dinghy.articulate(sheet));
    const grip = trimmed.affordance("mainSheet").frame;
    const block = trimmed.affordance("sheetBlock").frame.translation;
    const axis = AutoMovieEngineQuaternion.rotateVector(grip.rotation, { x: 1, y: 0, z: 0 });
    const line = AutoMovieEngineVector3.normalize(AutoMovieEngineVector3.subtract(grip.translation, block));
    assert.ok(Math.abs(AutoMovieEngineVector3.dot(axis, line)) >= 1 - ROUNDING);
  });
});
