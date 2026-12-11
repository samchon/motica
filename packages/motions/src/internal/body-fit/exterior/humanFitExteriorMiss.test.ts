import { nclose } from "@automovie/config";
import assert from "node:assert/strict";
import { test } from "vitest";
import type {
  IAutoMovieMotionHumanBodyFitTypes,
  IAutoMoviePhysicalShape,
  IAutoMovieQuaternion,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { requireMotionValue } from "../../test/motions/requireMotionValue";
import type { HumanFitExteriorReader } from "./HumanFitExteriorReader";
import type { IHumanFitExteriorPair } from "./IHumanFitExteriorPair";
import { humanFitExteriorMiss } from "./humanFitExteriorMiss";
import { humanFitExteriorPrepare } from "./humanFitExteriorPrepare";

/** The two equal spheres' exactly representable radius, metres. */
const RADIUS: number = 1 / 8;
/** The positions' rounding through the rigid transforms, metres. */
const ROUNDOFF: number = 1e-12;
/** sco's constraint tolerance, metres: trajopt's 1e-4 m (0.1 mm in the fit's millimetre rows). */
const REQUIRED_CONTACT_PRECISION: number = 1e-4;
const ZERO: IAutoMovieVector3 = { x: 0, y: 0, z: 0 };
const IDENTITY: IAutoMovieQuaternion = { x: 0, y: 0, z: 0, w: 1 };
/** An equal-radius sphere, whose signed distance is known in closed form. */
const SPHERE: IAutoMoviePhysicalShape = {
  id: "sphere",
  material: "solid",
  kind: "sphere",
  radius: RADIUS,
  transform: { position: ZERO, rotation: IDENTITY },
};
const frame = (position: IAutoMovieVector3): IAutoMovieRigidTransform => ({ position, rotation: IDENTITY });
/** One fixed sphere, as the exterior fit contract supplies it. */
const surrounding = (position: IAutoMovieVector3): IAutoMovieMotionHumanBodyFitTypes.IExterior => ({
  bones: ["hips"],
  obstacles: [{ subject: "fixture", part: "sphere", pose: frame(position), shapes: [SPHERE] }],
});
const GROUP: IAutoMovieMotionHumanBodyFitTypes.IExteriorContact = { bone: "hips", subject: "fixture", part: "sphere" };
/** The sphere offset a quarter metre along the bone's X. */
const OFFSET: IAutoMoviePhysicalShape = { ...SPHERE, transform: frame({ x: 1 / 4, y: 0, z: 0 }) };
const OFFSET_PLACED: Parameters<HumanFitExteriorReader>[0] = [{ bone: "hips", pose: frame(ZERO), shapes: [OFFSET] }];
/** The held group's sphere 3/8 m behind and a farther one at 1/2 m. */
const REMOTE: IAutoMovieMotionHumanBodyFitTypes.IExterior = surrounding({ x: 1 / 4, y: 0, z: -3 / 8 });
const FARTHER: IAutoMovieMotionHumanBodyFitTypes.IExterior = surrounding({ x: 1 / 4, y: 0, z: -1 / 2 });

test("measures a held pair's miss from the middle of the contact interval", () => {
  const held: IHumanFitExteriorPair = requireMotionValue(humanFitExteriorPrepare([...FARTHER.obstacles, ...REMOTE.obstacles], 1 / 16, [GROUP])(
    OFFSET_PLACED,
  ))(OFFSET_PLACED)[0]!;
  assert.ok(nclose(humanFitExteriorMiss(held), 1 / 8 - REQUIRED_CONTACT_PRECISION / 2, ROUNDOFF));
});
