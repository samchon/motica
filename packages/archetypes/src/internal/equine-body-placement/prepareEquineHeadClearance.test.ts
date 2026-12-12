import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieModelPart, IAutoMovieQuaternion, IAutoMovieVector3 } from "@automovie/interface";

import { prepareEquineHeadClearance } from "./prepareEquineHeadClearance";

const UPRIGHT: IAutoMovieQuaternion = { x: 0, y: 0, z: 0, w: 1 };
/** A quarter turn about +Z lays a bar's +Y along -X. */
const ACROSS: IAutoMovieQuaternion = { x: 0, y: 0, z: Math.SQRT1_2, w: Math.SQRT1_2 };
const FORELIMB: readonly string[] = [
  "leftForeHumerus",
  "leftForeRadius",
  "leftForeCannon",
  "leftForePastern",
  "rightForeHumerus",
  "rightForeRadius",
  "rightForeCannon",
  "rightForePastern",
];

function bar(id: string, radius: number, height: number, translation: IAutoMovieVector3, rotation: IAutoMovieQuaternion): IAutoMovieModelPart {
  return {
    id,
    name: null,
    geometry: { type: "primitive", shape: { type: "capsule", radius, height } },
    material: null,
    attachedBone: null,
    transform: { translation, rotation, scale: { x: 1, y: 1, z: 1 } },
  };
}

/** An upright neck from y 1 to 1.6 and head from 1.6 to 2.1, every forelimb bar a metre aside but the cannon placed at a height. */
function horse(cannon: number | null): IAutoMovieModelPart[] {
  return [
    bar("neck", 0.12, 0.6, { x: 0, y: 1.3, z: 0 }, UPRIGHT),
    bar("head", 0.1, 0.5, { x: 0, y: 1.85, z: 0 }, UPRIGHT),
    ...FORELIMB.map((id: string): IAutoMovieModelPart =>
      id === "leftForeCannon" && cannon !== null
        ? bar(id, 0.04, 1, { x: 0, y: cannon, z: 0 }, ACROSS)
        : bar(id, 0.04, 0.3, { x: id.startsWith("left") ? 1 : -1, y: 0.5, z: 0 }, UPRIGHT),
    ),
  ];
}

const FAR: IAutoMovieVector3 = { x: 0, y: 3, z: 0 };

describe("prepareEquineHeadClearance", (): void => {
  const check = prepareEquineHeadClearance({ archetype: "horse", parts: horse(null) });

  test("admits a reach clear of the forelimbs", (): void => {
    assert.deepEqual(check({ parts: horse(null) }, FAR), []);
  });

  test("refuses a head passing through a forelimb bar that does not bear the target", (): void => {
    const [error] = check({ parts: horse(1.9) }, FAR);
    assert.ok(error !== undefined && error.domain === "archetype");
    assert.match(error.reason, /^the head reaches the target only through the leftForeCannon/);
  });

  test("admits the forelimb bar that bears the target", (): void => {
    assert.deepEqual(check({ parts: horse(1.9) }, { x: 0.3, y: 1.9, z: 0 }), []);
  });

  test("checks the neck against the forelimb bars the head cleared", (): void => {
    const [error] = check({ parts: horse(1.2) }, FAR);
    assert.ok(error !== undefined && error.domain === "archetype");
    assert.match(error.reason, /^the neck reaches the target only through the leftForeCannon/);
  });
});
