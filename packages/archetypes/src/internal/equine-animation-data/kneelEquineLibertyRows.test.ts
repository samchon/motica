import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineQuaternion, AutoMovieEngineVector3 } from "@automovie/engine";
import type { IAutoMovieVector3 } from "@automovie/interface";

import { AutoMovieArchetypeHorse } from "../../animals/AutoMovieArchetypeHorse";
import type { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import { prepareEquineBodyPose } from "../equine-body-placement/prepareEquineBodyPose";
import { EQUINE_LIBERTY_CONSTANTS_KNEEL_FOLD } from "./EQUINE_LIBERTY_CONSTANTS_KNEEL_FOLD";
import { kneelEquineLibertyRows } from "./kneelEquineLibertyRows";
import { segmentsEquineLibertyRows } from "./segmentsEquineLibertyRows";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

describe("kneelEquineLibertyRows", (): void => {
  const horse = requireArchetypeFixture(AutoMovieArchetypeHorse.create({ tack: "bare" }, 33));
  const body = requireArchetypeFixture(prepareEquineBodyPose(horse));
  const forward: IAutoMovieVector3 = { x: 0, y: 0, z: 1 };
  const [upper, forearm, cannon, pastern] = segmentsEquineLibertyRows(body.chains.leftFore);
  const rest = body.chains.leftFore[0];
  const height: number = 0.05;

  /** The trunk lowered so the shoulder stands `rise` above the elbow. */
  function lowered(rise: number): AutoMovieArchetypeFrame.IMotion {
    const shoulder: number = rest?.y ?? Number.NaN;
    return {
      rotation: AutoMovieEngineQuaternion.identity(),
      translation: { x: 0, y: height + (forearm ?? Number.NaN) + rise - shoulder, z: 0 },
    };
  }

  test("stands the forearm upright on the carpus, the upper bar reaching the shoulder", (): void => {
    assert.ok(upper !== undefined && forearm !== undefined && cannon !== undefined && pastern !== undefined && rest !== undefined);
    const trunk = lowered(0.6 * upper);
    const shoulder: IAutoMovieVector3 = AutoMovieEngineVector3.add(rest, trunk.translation);
    const knelt = kneelEquineLibertyRows(body, trunk, "leftFore", forward, height, -1);
    assert.equal(knelt.kind, "placed");
    assert.equal(knelt.fold, EQUINE_LIBERTY_CONSTANTS_KNEEL_FOLD);
    assert.deepEqual(knelt.direction, AutoMovieEngineVector3.scale(forward, -1));
    // The cannon and pastern lie back along the floor from the carpus.
    const carpus: IAutoMovieVector3 = AutoMovieEngineVector3.addScaled(knelt.anchor, forward, cannon + pastern);
    assert.ok(Math.abs(knelt.anchor.y - height) <= 1e-12);
    assert.ok(Math.abs(carpus.x - shoulder.x) <= 1e-12);
    // A 3-4-5 triangle: the shoulder 0.6 of the upper bar over the elbow, 0.8 of it ahead.
    assert.ok(Math.abs(shoulder.z - carpus.z - 0.8 * upper) <= 1e-9);
    const elbow: IAutoMovieVector3 = { ...carpus, y: height + forearm };
    assert.ok(Math.abs(AutoMovieEngineVector3.distance(elbow, shoulder) - upper) <= 1e-9);
  });

  test("lays the limb forward with a positive along, mirrored about the shoulder", (): void => {
    assert.ok(upper !== undefined && rest !== undefined);
    const trunk = lowered(0.6 * upper);
    const z: number = rest.z + trunk.translation.z;
    const back = kneelEquineLibertyRows(body, trunk, "leftFore", forward, height, -1);
    const ahead = kneelEquineLibertyRows(body, trunk, "leftFore", forward, height, 1);
    assert.ok(Math.abs(ahead.anchor.z - z - (z - back.anchor.z)) <= 1e-9);
    assert.deepEqual(ahead.direction, forward);
  });

  test("puts the carpus straight under the shoulder when the upper bar cannot reach back", (): void => {
    assert.ok(upper !== undefined && cannon !== undefined && pastern !== undefined && rest !== undefined);
    const trunk = lowered(2 * upper);
    const knelt = kneelEquineLibertyRows(body, trunk, "leftFore", forward, height, -1);
    assert.ok(Math.abs(knelt.anchor.z - (rest.z - cannon - pastern)) <= 1e-9);
  });

  test("reads the shoulder through the trunk's motion", (): void => {
    assert.ok(upper !== undefined);
    const trunk = lowered(0.6 * upper);
    const moved = { ...trunk, translation: AutoMovieEngineVector3.add(trunk.translation, { x: 0.5, y: 0, z: 2 }) };
    const at = kneelEquineLibertyRows(body, trunk, "leftFore", forward, height, -1);
    const shifted = kneelEquineLibertyRows(body, moved, "leftFore", forward, height, -1);
    assert.ok(AutoMovieEngineVector3.distance(shifted.anchor, AutoMovieEngineVector3.add(at.anchor, { x: 0.5, y: 0, z: 2 })) <= 1e-9);
  });
});
