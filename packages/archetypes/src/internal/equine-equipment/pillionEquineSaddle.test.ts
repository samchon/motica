import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineVector3 } from "@automovie/engine";
import type { IAutoMovieModelPart } from "@automovie/interface";

import { AutoMovieArchetypeHorse } from "../../animals/AutoMovieArchetypeHorse";
import { rigEquineArchetype } from "../quadruped-anatomy/rigEquineArchetype";
import { EQUINE_SADDLE_PILLION } from "./EQUINE_SADDLE_PILLION";
import { EQUINE_SADDLE_SADDLE_GAP } from "./EQUINE_SADDLE_SADDLE_GAP";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

describe("pillionEquineSaddle", (): void => {
  const horse = requireArchetypeFixture(AutoMovieArchetypeHorse.create({ tack: "double" }, 19));
  const rig = rigEquineArchetype(horse.dimensions);
  const seat: number | undefined = horse.dimensions.seatSize;

  test("seats the pillion on its pad, a gap behind the saddle's seat", (): void => {
    assert.ok(seat !== undefined);
    const front: number = rig.hitch.z - seat / 2 - EQUINE_SADDLE_SADDLE_GAP;
    const top: number = rig.back + EQUINE_SADDLE_PILLION.thick;
    assert.ok(AutoMovieEngineVector3.distance(horse.affordance("pillion").frame.translation, { x: 0, y: top, z: front }) <= 1e-9);
  });

  test("lays the pad under the seat, its whole depth behind the seat's front", (): void => {
    assert.ok(seat !== undefined);
    const pad: IAutoMovieModelPart | undefined = horse.parts.find((part: IAutoMovieModelPart): boolean => part.id === "pillionPad");
    assert.ok(pad !== undefined && pad.transform !== null);
    const front: number = rig.hitch.z - seat / 2 - EQUINE_SADDLE_SADDLE_GAP;
    const top: number = rig.back + EQUINE_SADDLE_PILLION.thick;
    assert.ok(
      AutoMovieEngineVector3.distance(pad.transform.translation, {
        x: 0,
        y: top - EQUINE_SADDLE_PILLION.thick / 2,
        z: front - EQUINE_SADDLE_PILLION.depth / 2,
      }) <= 1e-9,
    );
  });

  test("lays no pillion under a single saddle", (): void => {
    const single = requireArchetypeFixture(AutoMovieArchetypeHorse.create({ tack: "saddle" }, 19));
    assert.ok(!single.parts.some((part: IAutoMovieModelPart): boolean => part.id === "pillionPad"));
  });
});
