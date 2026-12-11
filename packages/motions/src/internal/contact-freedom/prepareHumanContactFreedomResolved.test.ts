import { vclose } from "@automovie/config";
import assert from "node:assert/strict";
import { test } from "vitest";
import { AutoMovieEngineQuaternion } from "@automovie/engine";
import type {
  IAutoMovieMotionContactFreedomCylinder,
  IAutoMovieMotionContactFreedom,
  IAutoMovieQuaternion,
  IAutoMovieRigidTransform,
} from "@automovie/interface";

import { requireMotionValue } from "../test/motions/requireMotionValue";
import type { IHumanFrameReader } from "../reference-frames/IHumanFrameReader";
import { prepareHumanContactFreedomResolved } from "./prepareHumanContactFreedomResolved";

const IDENTITY: IAutoMovieQuaternion = AutoMovieEngineQuaternion.identity();
// A 2 m run centred at (1, 0, 0) along world +Z, where a quarter turn about
// -Y carries the run's +X.
const RUN: IAutoMovieRigidTransform = {
  position: { x: 1, y: 0, z: 0 },
  rotation: AutoMovieEngineQuaternion.prepareAxisAngle({ x: 0, y: -1, z: 0 })(90),
};

test("leaves the contact's projection on the run its slide to each end", (): void => {
  const resolve: ReturnType<typeof prepareHumanContactFreedomResolved> = prepareHumanContactFreedomResolved(2, RUN);
  const cylinder: IAutoMovieMotionContactFreedomCylinder = requireMotionValue(resolve(0, { x: 1.3, y: 0.4, z: 0.25 }, IDENTITY));
  assert.equal(cylinder.type, "cylinder");
  assert.ok(Math.abs(cylinder.slide!.back - 1.25) < 1e-12);
  assert.ok(Math.abs(cylinder.slide!.ahead - 0.75) < 1e-12);
});

test("clamps a contact past either end of the run to that end", (): void => {
  const resolve: ReturnType<typeof prepareHumanContactFreedomResolved> = prepareHumanContactFreedomResolved(2, RUN);
  const beyond: IAutoMovieMotionContactFreedom.ISlide = requireMotionValue(resolve(0, { x: 1, y: 0, z: 3 }, IDENTITY)).slide!;
  assert.ok(Math.abs(beyond.back - 2) < 1e-12 && Math.abs(beyond.ahead) < 1e-12);
  const behind: IAutoMovieMotionContactFreedom.ISlide = requireMotionValue(resolve(0, { x: 1, y: 0, z: -3 }, IDENTITY)).slide!;
  assert.ok(Math.abs(behind.back) < 1e-12 && Math.abs(behind.ahead - 2) < 1e-12);
});

test("states the run's direction in the hand's frame as the axis the hand rolls about", (): void => {
  const resolve: ReturnType<typeof prepareHumanContactFreedomResolved> = prepareHumanContactFreedomResolved(2, RUN);
  assert.ok(vclose(requireMotionValue(resolve(0, RUN.position, IDENTITY)).axis, { x: 0, y: 0, z: 1 }, 1e-12));
  // A hand turned a quarter about +X sees world +Z as its own +Y.
  const hand: IAutoMovieQuaternion = AutoMovieEngineQuaternion.prepareAxisAngle({ x: 1, y: 0, z: 0 })(90);
  assert.ok(vclose(requireMotionValue(resolve(0, RUN.position, hand)).axis, { x: 0, y: 1, z: 0 }, 1e-12));
});

test("reads a moving run's frame at the asked second", (): void => {
  const resolve: ReturnType<typeof prepareHumanContactFreedomResolved> = prepareHumanContactFreedomResolved(2, (t: number): ReturnType<IHumanFrameReader["at"]> => ({
    success: true,
    value: { position: { x: 0, y: 0, z: t }, rotation: RUN.rotation },
  }));
  // At t = 0.5 the run's centre is at z = 0.5, so a contact at z = 0 lies
  // half a metre behind it.
  const slide: IAutoMovieMotionContactFreedom.ISlide = requireMotionValue(resolve(0.5, { x: 0, y: 0, z: 0 }, IDENTITY)).slide!;
  assert.ok(Math.abs(slide.back - 0.5) < 1e-12 && Math.abs(slide.ahead - 1.5) < 1e-12);
});
