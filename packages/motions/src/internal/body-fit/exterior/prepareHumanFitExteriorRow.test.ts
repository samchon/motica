import { nclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieMotionHumanBodyFitTypes,
  IAutoMovieMotionHumanQuadraticProgram,
  IAutoMoviePhysicalShape,
  IAutoMovieQuaternion,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { requireMotionValue } from "../../test/motions/requireMotionValue";
import type { HumanFitExteriorReader } from "./HumanFitExteriorReader";
import type { IHumanFitExteriorPair } from "./IHumanFitExteriorPair";
import { humanFitExteriorPrepare } from "./humanFitExteriorPrepare";
import { prepareHumanFitExteriorRow } from "./prepareHumanFitExteriorRow";

/** The two equal spheres' exactly representable radius, metres. */
const RADIUS: number = 1 / 8;
/** The positions' rounding through the rigid transforms, metres. */
const ROUNDOFF: number = 1e-12;
/** sco's constraint tolerance, metres: trajopt's 1e-4 m (0.1 mm in the fit's millimetre rows). */
const REQUIRED_CONTACT_PRECISION: number = 1e-4;
/** The midpoint of the accepted contact interval, millimetres. */
const HELD_GOAL_MM: number = (REQUIRED_CONTACT_PRECISION * 1000) / 2;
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
/** An ordinary obstacle of another subject, a quarter metre ahead. */
const ORDINARY = { ...surrounding({ x: 1 / 4, y: 0, z: 1 / 4 }).obstacles[0]!, subject: "other" };

describe("prepareHumanFitExteriorRow", () => {
  // One variable, millimetre rows.
  const row = prepareHumanFitExteriorRow({ index: [0], units: [1] }, [null], ["hips"], 1000);
  const linear: Parameters<typeof row>[0] = {
    price: 1,
    motions: [{ linear: { x: 1, y: 0, z: 0 }, angular: ZERO, moves: null }],
  };
  const angular: Parameters<typeof row>[0] = {
    price: 1,
    motions: [{ linear: ZERO, angular: { x: 0, y: 1, z: 0 }, moves: null }],
  };

  test("bounds an overlap from below by its depth, the slope -1 toward the obstacle", () => {
    const overlapping: IHumanFitExteriorPair = requireMotionValue(humanFitExteriorPrepare(surrounding({ x: 3 / 16, y: 0, z: 0 }).obstacles, 1 / 16)([
      { bone: "hips", shapes: [SPHERE] },
    ]))([{ bone: "hips", pose: frame(ZERO), shapes: [SPHERE] }])[0]!;
    const r: IAutoMovieMotionHumanQuadraticProgram.IRow = row(linear, overlapping);
    assert.ok(nclose(r.coef[0]!, -1000, ROUNDOFF));
    assert.ok(nclose(r.l, 62.5, ROUNDOFF));
  });

  test("holds a named contact's pair by one equality on the contact interval's midpoint", () => {
    const held: IHumanFitExteriorPair = requireMotionValue(humanFitExteriorPrepare([...FARTHER.obstacles, ...REMOTE.obstacles], 1 / 16, [GROUP])(
      OFFSET_PLACED,
    ))(OFFSET_PLACED)[0]!;
    const r: IAutoMovieMotionHumanQuadraticProgram.IRow = row(angular, held);
    // A turn about +Y moves the witness a quarter metre per radian.
    assert.ok(nclose(r.coef[0]!, -250, ROUNDOFF));
    assert.ok(nclose(r.l, -125 + HELD_GOAL_MM, ROUNDOFF));
    assert.equal(r.u, r.l);
  });

  test("aims only selected ordinary pairs inside nonpenetration", () => {
    const unmarked: IHumanFitExteriorPair = requireMotionValue(humanFitExteriorPrepare([ORDINARY], 1 / 16)(OFFSET_PLACED))(OFFSET_PLACED)[0]!;
    assert.equal(row(angular, unmarked).l, 0);
    const interior: IHumanFitExteriorPair[] = requireMotionValue(humanFitExteriorPrepare(
      [...surrounding({ x: 1 / 4, y: 0, z: -9 / 32 }).obstacles, ...REMOTE.obstacles, ORDINARY],
      1 / 16,
      [GROUP],
      { bones: REMOTE.bones, distance: REQUIRED_CONTACT_PRECISION },
    )(OFFSET_PLACED))(OFFSET_PLACED);
    const marked: IAutoMovieMotionHumanQuadraticProgram.IRow = row(angular, interior.find((pair) => pair.subject === "other")!);
    assert.ok(nclose(marked.l, 0.1, ROUNDOFF));
    assert.equal(marked.u, Infinity);
    const unchanged: IAutoMovieMotionHumanQuadraticProgram.IRow = row(angular, interior.find((pair) => pair.held === true)!);
    assert.ok(nclose(unchanged.l, -31.25 + HELD_GOAL_MM, ROUNDOFF));
    assert.equal(unchanged.u, unchanged.l);
  });
});
