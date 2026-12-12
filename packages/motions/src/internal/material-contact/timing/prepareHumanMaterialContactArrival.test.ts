import { nclose } from "@automovie/config";
import assert from "node:assert/strict";
import { test } from "vitest";
import type { IAutoMovieMotionHumanContactWindow } from "@automovie/interface";

import { requireMotionValue } from "../../test/motions/requireMotionValue";
import { prepareHumanMaterialContactArrival } from "./prepareHumanMaterialContactArrival";

const arrival: ReturnType<typeof prepareHumanMaterialContactArrival> =
  prepareHumanMaterialContactArrival(2);

function material(clearance: number): ReturnType<Parameters<typeof arrival>[0]> {
  return { success: true, value: { clearance } as IAutoMovieMotionHumanContactWindow.IMaterial };
}

test("arrives where the clearance first closes, with the material read there", (): void => {
  const found: ReturnType<typeof arrival>["value"] =
    requireMotionValue(arrival((t: number): ReturnType<typeof material> => material(1 - t)));
  assert.ok(found !== undefined && found !== null && nclose(found.time, 1, 1e-5));
  assert.ok(found.material.clearance <= 0 && found.material.clearance >= -1e-4);
});

test("finds no arrival when touching from the start, never closing, or without material", (): void => {
  assert.equal(requireMotionValue(arrival((): ReturnType<typeof material> => material(-0.1))), undefined);
  assert.equal(requireMotionValue(arrival((): ReturnType<typeof material> => material(0.2))), undefined);
  assert.equal(requireMotionValue(arrival((): ReturnType<typeof material> => ({ success: true, value: undefined }))), undefined);
});
