import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineBoneIndex } from "@automovie/engine";

import type { Angles } from "./Angles";
import type { IBoundContact } from "./IBoundContact";
import { keepHeldAngles } from "./keepHeldAngles";

const contact: IBoundContact = {
  axis: "keys[1].digits[0]",
  digit: { name: "index", goal: "leftIndex", bones: ["leftIndexProximal", "leftIndexIntermediate", "leftIndexDistal"] },
  authored: { type: "contact", digit: "indexTip", target: { type: "root" } },
  frame: { position: { x: 0, y: 0, z: 0 }, rotation: { x: 0, y: 0, z: 0, w: 1 } },
  outward: { x: 0, y: 1, z: 0 },
};

function keyed(proximal: number, ring: number = 0): Angles {
  const angles: Angles = [];
  angles[AutoMovieEngineBoneIndex.leftIndexProximal] = { x: proximal, y: 0, z: 0 };
  angles[AutoMovieEngineBoneIndex.leftRingProximal] = { x: ring, y: 0, z: 0 };
  return angles;
}

describe("keepHeldAngles", () => {
  test("accepts a hold whose digit keeps its angles, whatever other digits do", () => {
    assert.ok(keepHeldAngles([contact], keyed(40, 0), keyed(40, 60), 1).success);
    // An absent angle reads as rest on either side.
    assert.ok(keepHeldAngles([contact], [], keyed(0), 1).success);
    assert.ok(keepHeldAngles([], keyed(0), keyed(90), 1).success);
  });

  test("refuses a held digit that moves before releasing, on the contact's axis", () => {
    const refusal: ReturnType<typeof keepHeldAngles> = keepHeldAngles([contact], keyed(40), keyed(41), 1);
    assert.ok(!refusal.success);
    assert.equal(refusal.errors[0]?.kind, "reach");
    assert.equal(refusal.errors[0]?.path, "keys[1].digits[0]");
    assert.equal(refusal.errors[0]?.value, "indexTip");
    assert.equal(refusal.errors[0]?.location?.filmTime, 1);
  });
});
