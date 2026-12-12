import assert from "node:assert/strict";
import { describe, test } from "vitest";
import {
  AutoMovieEngineAir,
  AutoMovieEngineEntity,
  AutoMovieEngineQuaternion,
  AutoMovieEngineRigidTransform,
} from "@automovie/engine";
import type {
  IAutoMovieArticulatedRig,
  IAutoMovieEntity,
  IAutoMovieJoint,
  IAutoMovieMotionEntityPlan,
  IAutoMovieQuaternion,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
  IAutoMovieWind,
} from "@automovie/interface";

import type { AutoMovieMotionProp } from "../../entity/AutoMovieMotionProp";
import { prepareVegetationPose } from "./prepareVegetationPose";

describe("prepareVegetationPose", () => {
  test("turns a lone hinge to the cantilever slope of its steady drag, through the placed frame", () => {
    const scene: IScene = orchard();
    const branch: Hinge = { link: "low", branch: LOW };
    const plan: Plan = admitted(prepareVegetationPose(alone(scene, "high"), [branch]));
    const frames = display(plan);
    const anchor: IAutoMovieVector3 = { x: 4, y: 2.5, z: 2 };
    const turn: number = slope(LOW, 8);
    for (const t of [6, 3, 8, 2, 5]) {
      const shown: Frames = frames(t);
      near(shown.root.position, scene.placement.position, 0, `root at ${t}`);
      near(shown.low.position, anchor, 1e-9, `hinge at ${t}`);
      near(
        tip(shown.low, LOW.length),
        { x: anchor.x + LOW.length * Math.sin(turn), y: anchor.y + LOW.length * Math.cos(turn), z: anchor.z },
        1e-9,
        `tip at ${t}`,
      );
      assert.ok(Math.abs(plan.pose(t).travels.low! + (turn * 180) / Math.PI) < 1e-9);
    }
  });

  test("gives each sibling its own sheared load and signed turn under one fixed parent", () => {
    const scene: IScene = orchard(SHEAR);
    const plan: Plan = admitted(prepareVegetationPose(scene, BRANCHES));
    const shown: Frames = display(plan)(5);
    near(shown.trunk.position, { x: 3, y: 1.5, z: 2 }, 1e-9, "parent");
    for (const { hinge, anchor, vertical, depth, sign } of [
      { hinge: BRANCHES[0], anchor: { x: 4, y: 2.5, z: 2 }, vertical: 1, depth: 0, sign: -1 },
      { hinge: BRANCHES[1], anchor: { x: 2, y: 4.5, z: 0 }, vertical: Math.sqrt(3) / 2, depth: 0.5, sign: 1 },
    ]) {
      const { length } = hinge.branch;
      // Linear shear: 8 m/s at 4 m, read at the beam's midpoint height.
      const turn: number = slope(hinge.branch, 2 * (anchor.y + (length / 2) * vertical));
      const along: number = length * Math.cos(turn);
      near(shown[hinge.link].position, anchor, 1e-9, hinge.link);
      near(
        tip(shown[hinge.link], length),
        { x: anchor.x + length * Math.sin(turn), y: anchor.y + vertical * along, z: anchor.z + depth * along },
        1e-9,
        `${hinge.link} tip`,
      );
      assert.ok(Math.abs(plan.pose(5).travels[hinge.link]! - (sign * turn * 180) / Math.PI) < 1e-9);
    }
  });

  test("prepares one seeded gust field for every hinge and none while sampling", () => {
    const seed = { reads: 0 };
    const frames = display(admitted(prepareVegetationPose(orchard(SHEAR, gusts("orchard", seed)), BRANCHES)));
    assert.equal(seed.reads, 1);
    for (const t of [6.1, 3.2, 1, 9, 3.2, 6.1, 5]) frames(t);
    assert.equal(seed.reads, 1);
  });

  test("replays a seed in any read order, holds its ends and moves with another seed", () => {
    const forward = display(admitted(prepareVegetationPose(orchard(SHEAR, gusts("orchard")), BRANCHES)));
    const backward = display(admitted(prepareVegetationPose(orchard(SHEAR, gusts("orchard")), BRANCHES)));
    const other = display(admitted(prepareVegetationPose(orchard(SHEAR, gusts("field")), BRANCHES)));
    const late: Frames = forward(6.1);
    const early: Frames = forward(3.2);
    const backLate: Frames = backward(6.1);
    const backEarly: Frames = backward(3.2);
    for (const { link, branch } of BRANCHES) {
      const at = (frames: Frames): IAutoMovieVector3 => tip(frames[link], branch.length);
      assert.notDeepEqual(at(early), at(late), `${link} sways`);
      assert.deepStrictEqual(at(backLate), at(late), `${link} late replay`);
      assert.deepStrictEqual(at(backEarly), at(early), `${link} early replay`);
      assert.notDeepEqual(at(other(6.1)), at(late), `${link} other seed`);
      assert.deepStrictEqual(at(forward(1)), at(forward(3)), `${link} held start`);
      assert.deepStrictEqual(at(forward(9)), at(forward(7)), `${link} held end`);
    }
  });

  test("bends each sibling as the same hinge prepared alone", () => {
    const wind: IAutoMovieWind = gusts("orchard");
    const together = display(admitted(prepareVegetationPose(orchard(SHEAR, wind), BRANCHES)));
    for (const hinge of BRANCHES) {
      const other: Link = hinge.link === "low" ? "high" : "low";
      const single = display(admitted(prepareVegetationPose(alone(orchard(SHEAR, wind), other), [hinge])));
      for (const t of [6.1, 3.2, 1, 9])
        near(tip(together(t)[hinge.link], hinge.branch.length), tip(single(t)[hinge.link], hinge.branch.length), 1e-9, `${hinge.link} at ${t}`);
    }
  });

  test("refuses the input that fails, with its type and axis", () => {
    const scene: IScene = orchard(SHEAR);
    const lone: IScene = alone(scene, "high");
    const cases: readonly [IScene, readonly [Hinge] | readonly [Hinge, Hinge], string, string][] = [
      [scene, [BRANCHES[0], BRANCHES[0]], "duplicate", "branches[1].link"],
      [{ ...scene, entity: changeBone(scene.entity, "high", { parent: "low" }) }, BRANCHES, "non-sibling", "branches[1].link"],
      [{ ...scene, entity: changeBone(scene.entity, "high", { joint: { type: "fixed" } }) }, BRANCHES, "hinge", "branches[1].link"],
      [{ ...scene, entity: changeBone(scene.entity, "high", { joint: { type: "continuous", axis: { x: 0, y: 0, z: 1 } } }) }, BRANCHES, "hinge", "branches[1].link.axis"],
      [{ ...scene, entity: changeBone(scene.entity, "trunk", { joint: { type: "continuous", axis: { x: 1, y: 0, z: 0 } } }) }, BRANCHES, "hinge", "branches"],
      [scene, [BRANCHES[0], { ...BRANCHES[1], branch: { ...BRANCHES[1].branch, length: 0 } }], "branch", "branches[1].branch.length"],
      [{ ...scene, end: 2 }, BRANCHES, "clock", "end"],
      [{ ...lone, entity: changeBone(lone.entity, "low", { joint: NARROW }) }, [BRANCHES[0]], "hinge", "link"],
      [{ ...lone, entity: changeBone(lone.entity, "low", { joint: { type: "continuous", axis: { x: 0, y: 0, z: 1 } } }) }, [BRANCHES[0]], "hinge", "link.axis"],
      [{ ...lone, start: 9 }, [BRANCHES[0]], "clock", "end"],
    ];
    for (const [input, branches, type, axis] of cases) {
      const result = branches.length === 1
        ? prepareVegetationPose(input, branches)
        : prepareVegetationPose(input, branches);
      assert.equal(result.success, false, axis);
      if (result.success) continue;
      assert.equal(result.errors[0]!.cause, type, axis);
      assert.equal(result.errors[0]!.axis, axis, type);
    }
  });
});

type Link = "root" | "trunk" | "low" | "high";
type Hinge = AutoMovieMotionProp.IVegetationHinge<Link>;
type IScene = Omit<AutoMovieMotionProp.IVegetationPose<Link>, "link" | "branch">;
type Plan = IAutoMovieMotionEntityPlan<Link>;
type Frames = Readonly<Record<Link, IAutoMovieRigidTransform>>;

const SHEAR: IAutoMovieWind["shear"] = { height: 4, exponent: 1 };
const NARROW: IAutoMovieJoint = {
  type: "revolute",
  axis: { x: 0, y: 1, z: 0 },
  limit: { type: "range", min: -20, max: 20 },
};
const LOW: Hinge["branch"] = {
  length: 1.8,
  radius: 0.05,
  tip: 0.05,
  stiffness: 4e6,
  density: 600,
  leaves: 0,
  damping: 0.2,
};
const BRANCHES: readonly [Hinge, Hinge] = [
  { link: "low", branch: LOW },
  { link: "high", branch: { ...LOW, length: 2.4, stiffness: 6e6 } },
];

/**
 * A tree placed at (3, 1, 2), turned a quarter about +Y, whose fixed trunk
 * holds a low upright hinge 1 m up and 1 m out and a high hinge tilted 30
 * degrees, under an 8 m/s wind along +X from 3 s to 7 s. Each hinge frame
 * lays its branch along its +X, a quarter turn about +Z from upright, and
 * turns about its +Y or -Y, as a lowered archetype hinge does.
 */
function orchard(shear?: IAutoMovieWind["shear"], wind?: IAutoMovieWind): IScene {
  const fixed: IAutoMovieJoint = { type: "fixed" };
  const bones: IAutoMovieArticulatedRig<Link>["bones"] = [
    { bone: "root", parent: null, rest: rest(0, 0, 0), joint: fixed },
    { bone: "trunk", parent: "root", rest: rest(0, 0.5, 0), joint: fixed },
    {
      bone: "high",
      parent: "trunk",
      rest: rest(2, 3, -1, 30 + 90),
      joint: { type: "revolute", axis: { x: 0, y: -1, z: 0 }, limit: { type: "range", min: -90, max: 90 } },
    },
    { bone: "low", parent: "trunk", rest: rest(0, 1, 1, 90), joint: { type: "continuous", axis: { x: 0, y: 1, z: 0 } } },
  ];
  return {
    entity: { id: "orchard", profile: null, rig: { id: "orchard", bones }, bodies: [], sites: [], slots: [], effectors: [] },
    placement: { position: { x: 3, y: 1, z: 2 }, rotation: turn(90, { x: 0, y: 1, z: 0 }) },
    wind: wind ?? { mean: { x: 8, y: 0, z: 0 }, ...(shear === undefined ? {} : { shear }) },
    start: 3,
    end: 7,
  };
}

/** The scene with `other` fixed, leaving one hinge to bend. */
function alone(scene: IScene, other: Link): IScene {
  return { ...scene, entity: changeBone(scene.entity, other, { joint: { type: "fixed" } }) };
}

/** A sheared, gusty wind whose seed counts its reads. */
function gusts(seed: string, reads: { reads: number } = { reads: 0 }): IAutoMovieWind {
  return {
    mean: { x: 8, y: 0, z: 0 },
    shear: SHEAR,
    gusts: {
      intensity: 0.2,
      length: 4,
      get seed(): string {
        ++reads.reads;
        return seed;
      },
    },
  };
}

/** The tip slope of a cylindrical cantilever under uniform drag at `speed`. */
function slope(branch: Hinge["branch"], speed: number): number {
  const load: number = AutoMovieEngineAir.DENSITY * branch.radius * speed ** 2;
  const inertia: number = (Math.PI * branch.radius ** 4) / 4;
  return Math.atan((load * branch.length ** 3) / (6 * branch.stiffness * inertia));
}

/** A rotation of `degrees` about `axis`. */
function turn(degrees: number, axis: IAutoMovieVector3): IAutoMovieQuaternion {
  return AutoMovieEngineQuaternion.prepareAxisAngle(axis)(degrees);
}

/** A rest frame at a point, tilted about +Z. */
function rest(x: number, y: number, z: number, tilt: number = 0): IAutoMovieArticulatedRig.IBone<Link>["rest"] {
  return { translation: { x, y, z }, rotation: turn(tilt, { x: 0, y: 0, z: 1 }), scale: { x: 1, y: 1, z: 1 } };
}

/** The entity with one bone changed. */
function changeBone(
  entity: IAutoMovieEntity<Link>,
  link: Link,
  change: Partial<IAutoMovieArticulatedRig.IBone<Link>>,
): IAutoMovieEntity<Link> {
  return {
    ...entity,
    rig: { ...entity.rig, bones: entity.rig.bones.map((bone) => (bone.bone === link ? { ...bone, ...change } : bone)) },
  };
}

/** The plan of an admitted pose. */
function admitted(result: ReturnType<typeof prepareVegetationPose<Link>>): Plan {
  if (!result.success) throw new Error(`${result.errors[0]!.axis}: ${result.errors[0]!.fix}`);
  assert.ok(result.value !== null);
  return result.value;
}

/** The displayed link frames of a plan at a film second. */
function display(plan: Plan): (t: number) => Frames {
  const shown = AutoMovieEngineEntity.prepare(plan.entity);
  return (t: number): Frames => shown.pose(plan.pose(t)).links;
}

/** The world tip of a branch frame, along its +X. */
function tip(frame: IAutoMovieRigidTransform, length: number): IAutoMovieVector3 {
  return AutoMovieEngineRigidTransform.preparePoint(frame)({ x: length, y: 0, z: 0 });
}

/** Assert two points agree within `tolerance` on every axis. */
function near(a: IAutoMovieVector3, b: IAutoMovieVector3, tolerance: number, label: string): void {
  for (const axis of ["x", "y", "z"] as const)
    assert.ok(Math.abs(a[axis] - b[axis]) <= tolerance, `${label}: ${axis} ${a[axis]} vs ${b[axis]}`);
}
