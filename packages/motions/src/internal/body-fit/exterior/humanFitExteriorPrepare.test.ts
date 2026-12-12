import { nclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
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
import { humanFitExteriorPrepare } from "./humanFitExteriorPrepare";

/** The two equal spheres' exactly representable radius, metres. */
const RADIUS: number = 1 / 8;
/** The positions' rounding through the rigid transforms, metres. */
const ROUNDOFF: number = 1e-12;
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

describe("humanFitExteriorPrepare", () => {
  // Two spheres 3/16 m apart overlap by 1/16 m.
  const bound: ReturnType<ReturnType<typeof humanFitExteriorPrepare>> = humanFitExteriorPrepare(surrounding({ x: 3 / 16, y: 0, z: 0 }).obstacles, 1 / 16)([
    { bone: "hips", shapes: [SPHERE] },
  ]);
  function at(x: number): IHumanFitExteriorPair[] {
    return requireMotionValue(bound)([{ bone: "hips", pose: frame({ x, y: 0, z: 0 }), shapes: [SPHERE] }]);
  }

  test("reads the signed gap of the two-sphere geometry with its witness on the moving surface", () => {
    const overlapping: IHumanFitExteriorPair = at(0)[0]!;
    assert.ok(nclose(overlapping.contact.distance, -1 / 16, ROUNDOFF));
    assert.ok(nclose(overlapping.contact.pointA.x, RADIUS, ROUNDOFF));
  });

  test("prunes pairs beyond the influence and keeps an exact tangency, leaving earlier readings alone", () => {
    const overlapping: IHumanFitExteriorPair = at(0)[0]!;
    assert.equal(at(-1).length, 0);
    assert.equal(at(-1 / 16)[0]?.contact.distance, 0);
    assert.equal(overlapping.contact.distance, -1 / 16);
  });

  test("gives a named group its least actual pair, beyond the influence too", () => {
    const gaps: IHumanFitExteriorPair[] = requireMotionValue(humanFitExteriorPrepare([...FARTHER.obstacles, ...REMOTE.obstacles], 1 / 16, [GROUP])(
      OFFSET_PLACED,
    ))(OFFSET_PLACED);
    assert.equal(gaps.length, 1);
    assert.equal(gaps[0]!.held, true);
    assert.equal(gaps[0]!.contact.distance, 1 / 8);
  });

  test("selects each overlapping bone group's own least gap", () => {
    const placement: Parameters<HumanFitExteriorReader>[0] = [
      ...OFFSET_PLACED,
      { bone: "leftFoot", pose: frame({ x: 0, y: 0, z: -1 / 8 }), shapes: [OFFSET] },
      { bone: "head", pose: frame({ x: 0, y: 1, z: 0 }), shapes: [OFFSET] },
    ];
    const pairs: IHumanFitExteriorPair[] = requireMotionValue(humanFitExteriorPrepare(REMOTE.obstacles, 1 / 16, [
      GROUP,
      { ...GROUP, bone: ["hips", "leftFoot"] },
      { ...GROUP, bone: ["leftFoot", "hips"] },
      { ...GROUP, bone: ["hips", "head"] },
    ])(placement))(placement);
    assert.equal(pairs.length, 2);
    assert.ok(pairs.some((pair) => pair.bone === "hips" && pair.held === true && pair.contact.distance === 1 / 8));
    assert.ok(pairs.some((pair) => pair.bone === "leftFoot" && pair.held === true && pair.contact.distance === 0));
  });

  test("reports missing scene and body shapes while retaining an independent held pair", (): void => {
    const bound: ReturnType<ReturnType<typeof humanFitExteriorPrepare>> =
      humanFitExteriorPrepare(REMOTE.obstacles, 1 / 16, [
        { ...GROUP, subject: "other" },
        GROUP,
        { ...GROUP, bone: "leftFoot" },
      ])(OFFSET_PLACED);
    assert.ok(!bound.success);
    assert.equal(bound.errors.length, 2);
    assert.equal(bound.errors[0]!.reason, "Exterior contact part other.sphere has no collider");
    assert.equal(bound.errors[1]!.reason, "Exterior contact bone leftFoot has no posed collider");
    assert.equal(bound.errors[1]!.path, "exterior.contacts[2].bone");
    const held: IHumanFitExteriorPair[] = bound.value(OFFSET_PLACED);
    assert.equal(held.length, 1);
    assert.equal(held[0]!.held, true);
    assert.equal(held[0]!.contact.distance, 1 / 8);
    const missing: ReturnType<ReturnType<typeof humanFitExteriorPrepare>> =
      humanFitExteriorPrepare([...FARTHER.obstacles, ...REMOTE.obstacles], 1 / 16, [GROUP])([]);
    assert.ok(!missing.success);
    assert.equal(missing.errors[0]!.reason, "Exterior contact bone hips has no posed collider");
    assert.deepEqual(missing.value([]), []);
  });
});
