import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineFilmTolerance } from "@automovie/engine";
import type {
  IAutoMovieAffordance,
  IAutoMovieMotionHumanPropReader,
  IAutoMoviePhysicalShapeBox,
  IAutoMovieQuaternion,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { testAffordance } from "../../test/motions/testAffordance";
import { ORIGIN } from "../../reference-frames/ORIGIN";
import { flatButtonOpening } from "./flatButtonOpening";
import { readMotionFinding } from "../../test/motions/readMotionFinding";
import { requireMotionValue } from "../../test/motions/requireMotionValue";

const FILM: number = AutoMovieEngineFilmTolerance.RIGID;
const HALF: number = Math.SQRT1_2;
const STILL: IAutoMovieQuaternion = { x: 0, y: 0, z: 0, w: 1 };
// A 20 by 10 mm slot standing on its local origin, open along its +Z.
const SLOT: IAutoMovieAffordance = testAffordance(
  "opening",
  "aperture",
  { x: 0, y: 0, z: 0 },
  STILL,
  { width: 0.02, height: 0.01, materialPart: "placket" },
);
// A 6 by 4 by 2 mm button 5 mm up the slot and 5 mm behind its plane.
const BUTTON: IAutoMoviePhysicalShapeBox = {
  id: "button",
  kind: "box",
  material: "plastic",
  halfExtents: { x: 0.003, y: 0.002, z: 0.001 },
  transform: { position: { x: 0, y: 0.005, z: -0.005 }, rotation: STILL },
};
const THROUGH: IAutoMovieVector3 = { x: 0, y: 0, z: 0.01 };
const NONE: IAutoMovieVector3 = { x: 0, y: 0, z: 0 };

function reader(
  affordances: IAutoMovieAffordance[] = [SLOT],
): IAutoMovieMotionHumanPropReader {
  return {
    prop: { subject: "shirt", frame: ORIGIN, points: {}, affordances },
    frame: (): IAutoMovieRigidTransform => ORIGIN,
  };
}

function refused(run: () => Parameters<typeof readMotionFinding>[0]): void {
  const error: ReturnType<typeof readMotionFinding> = readMotionFinding(run());
  assert.equal(error.kind, "affordance");
  assert.equal(error.axis, "fastener.opening");
  assert.equal(error.value, "opening");
}

describe("flatButtonOpening", () => {
  test("passes a box that sweeps wholly through the slot", () => {
    requireMotionValue(flatButtonOpening(reader(), SLOT, BUTTON, NONE, THROUGH, "close"));
    // Opening runs the same stroke back from the far side.
    requireMotionValue(flatButtonOpening(
      reader(),
      SLOT,
      BUTTON,
      THROUGH,
      { x: 0, y: 0, z: -0.01 },
      "open",
    ));
    // A turned slot reads the stroke in its own frame: a quarter turn about
    // +Y carries its +Z, the stroke, onto world +X and its +X onto world -Z.
    const turned: IAutoMovieAffordance = {
      ...SLOT,
      frame: { ...SLOT.frame, rotation: { x: 0, y: HALF, z: 0, w: HALF } },
    };
    const behind: IAutoMoviePhysicalShapeBox = {
      ...BUTTON,
      transform: { position: { x: -0.005, y: 0.005, z: 0 }, rotation: STILL },
    };
    requireMotionValue(flatButtonOpening(reader([turned]), turned, behind, NONE, { x: 0.01, y: 0, z: 0 }, "close"));
    refused(() =>
      flatButtonOpening(reader([turned]), turned, behind, NONE, THROUGH, "close"),
    );
  });

  test("admits a side intrusion up to the film and refuses beyond it", () => {
    // The 3 mm half width intrudes 3 mm less the slot's half width.
    const slot = (width: number): IAutoMovieAffordance => ({ ...SLOT, width });
    const edge: number = 2 * (0.003 - FILM);
    requireMotionValue(flatButtonOpening(reader(), slot(edge + 1e-4), BUTTON, NONE, THROUGH, "close"));
    refused(() =>
      flatButtonOpening(reader(), slot(edge - 1e-4), BUTTON, NONE, THROUGH, "close"),
    );
    // The top at 7 mm against a short slot, and the bottom at 3 mm moved
    // 6 mm down below the slot's floor.
    refused(() =>
      flatButtonOpening(
        reader(),
        { ...SLOT, height: 0.007 - FILM - 1e-4 },
        BUTTON,
        NONE,
        THROUGH,
        "close",
      ),
    );
    refused(() =>
      flatButtonOpening(reader(), SLOT, BUTTON, { x: 0, y: -0.006, z: 0 }, THROUGH, "close"),
    );
  });

  test("refuses a stroke that ends or starts in the plane", () => {
    for (const [initial, delta, direction] of [
      // The far end leaves 1 mm of the box behind the plane.
      [NONE, { x: 0, y: 0, z: 0.005 }, "close"],
      // The start already puts 1 mm of the box through the plane.
      [{ x: 0, y: 0, z: 0.005 }, { x: 0, y: 0, z: 0.005 }, "close"],
      // Opening runs the closing stroke backwards.
      [NONE, THROUGH, "open"],
    ] as const)
      refused(() =>
        flatButtonOpening(reader(), SLOT, BUTTON, initial, delta, direction),
      );
  });

  test("refuses a slot that is not a stationary rectangle on its own material", () => {
    for (const opening of [
      { ...SLOT, kind: "circular-aperture" as const },
      { ...SLOT, width: undefined },
      { ...SLOT, height: 0 },
      { ...SLOT, materialPart: undefined },
      { ...SLOT, rides: "slider" },
      { ...SLOT, follows: { type: "ratio", id: "slider", ratio: 1 } },
    ] satisfies IAutoMovieAffordance[])
      refused(() =>
        flatButtonOpening(reader([opening]), opening, BUTTON, NONE, THROUGH, "close"),
      );
    // Another site moving the placket's material moves the slot with it.
    const tab: IAutoMovieAffordance = testAffordance("tab", "handle", NONE, STILL, {
      parts: ["placket"],
    });
    refused(() =>
      flatButtonOpening(reader([SLOT, tab]), SLOT, BUTTON, NONE, THROUGH, "close"),
    );
    requireMotionValue(flatButtonOpening(
      reader([SLOT, { ...tab, parts: ["cuff"] }]),
      SLOT,
      BUTTON,
      NONE,
      THROUGH,
      "close",
    ));
  });
});
