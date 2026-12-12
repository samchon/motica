import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineVector3 } from "@automovie/engine";
import type { IAutoMovieModelPart } from "@automovie/interface";

import { AutoMovieArchetypeHorse } from "../../animals/AutoMovieArchetypeHorse";
import { rigEquineArchetype } from "../quadruped-anatomy/rigEquineArchetype";
import { EQUINE_SURCINGLE_AHEAD } from "./EQUINE_SURCINGLE_AHEAD";
import { EQUINE_SURCINGLE_HANDLE } from "./EQUINE_SURCINGLE_HANDLE";
import { EQUINE_SURCINGLE_PAD } from "./EQUINE_SURCINGLE_PAD";
import { EQUINE_SURCINGLE_SEAT } from "./EQUINE_SURCINGLE_SEAT";
import { EQUINE_SURCINGLE_SPREAD } from "./EQUINE_SURCINGLE_SPREAD";
import { EQUINE_SURCINGLE_STRAP } from "./EQUINE_SURCINGLE_STRAP";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

describe("layEquineSurcingle", (): void => {
  const horse = requireArchetypeFixture(AutoMovieArchetypeHorse.create({ tack: "surcingle" }, 93));
  const rig = rigEquineArchetype(horse.dimensions);
  const z: number = rig.hitch.z + EQUINE_SURCINGLE_AHEAD;
  const top: number = rig.back + EQUINE_SURCINGLE_PAD.thick;
  function part(id: string): IAutoMovieModelPart {
    const found: IAutoMovieModelPart | undefined = horse.parts.find((each: IAutoMovieModelPart): boolean => each.id === id);
    assert.ok(found !== undefined, id);
    return found;
  }

  test("grips each handle from above, half the spread out on its own side, a handle's rise over the pad", (): void => {
    for (const [id, sign] of [
      ["leftHandle", 1],
      ["rightHandle", -1],
    ] satisfies ["leftHandle" | "rightHandle", number][]) {
      const handle = horse.affordance(id);
      assert.ok(AutoMovieEngineVector3.distance(handle.frame.translation, { x: (sign * EQUINE_SURCINGLE_SPREAD) / 2, y: top + EQUINE_SURCINGLE_HANDLE.rise, z }) <= 1e-9, id);
      assert.equal(handle.kind, "handle");
      assert.equal(handle.length, EQUINE_SURCINGLE_HANDLE.length);
    }
  });

  test("lays the pad behind the surcingle and the seat astride at its front", (): void => {
    const middle: number = z - 0.05 - EQUINE_SURCINGLE_PAD.length / 2;
    const pad = horse.affordance("pad");
    assert.ok(AutoMovieEngineVector3.distance(pad.frame.translation, { x: 0, y: top, z: middle }) <= 1e-9);
    assert.equal(pad.width, EQUINE_SURCINGLE_PAD.width);
    assert.equal(pad.depth, EQUINE_SURCINGLE_PAD.length);
    const seat = horse.affordance("seat");
    assert.ok(AutoMovieEngineVector3.distance(seat.frame.translation, { x: 0, y: top, z: z - 0.08 }) <= 1e-9);
    assert.equal(seat.depth, EQUINE_SURCINGLE_SEAT);
    assert.equal(seat.astride, true);
    // The seat lies no further forward than the pad's front edge.
    assert.ok(z - 0.08 <= middle + EQUINE_SURCINGLE_PAD.length / 2);
  });

  test("wraps a strap down each flank in the surcingle's own cross-section, mirrored", (): void => {
    for (let k = 1; k <= EQUINE_SURCINGLE_STRAP.segments; k++) {
      const left = part(`surcingle-left-${k}`).transform;
      const right = part(`surcingle-right-${k}`).transform;
      assert.ok(left !== null && right !== null);
      assert.ok(Math.abs(left.translation.z - z) <= 1e-9 && Math.abs(right.translation.z - z) <= 1e-9, `segment ${k}`);
      assert.ok(Math.abs(left.translation.x + right.translation.x) <= 1e-9 && Math.abs(left.translation.y - right.translation.y) <= 1e-9, `segment ${k}`);
      assert.ok(left.translation.x > 0, `segment ${k}`);
    }
    assert.ok(!horse.parts.some((each: IAutoMovieModelPart): boolean => each.id === `surcingle-left-${EQUINE_SURCINGLE_STRAP.segments + 1}`));
  });
});
