import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieArticulatedRig,
  IAutoMovieEntity,
  IAutoMovieJoint,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import {
  AutoMovieEngineEntity,
  AutoMovieEngineQuaternion,
  AutoMovieEngineRigidTransform,
  type IAutoMovieEngineMotionChainHinges,
  type IAutoMovieEngineMotionChainWaveSerpenoid,
  type IAutoMovieEngineMotionChainWaveTransverse,
} from "../../index";
import { chainHinges } from "./chainHinges";

describe("chainHinges", () => {
  /**
   * A serpenoid keeps its links' lengths, so the rigid chain lies on it: at
   * every read each hinge stands at the leading point of the wave's link
   * behind it, the last link's tail at the wave's tail, and the head where
   * it rests. Each travel stays within the range the binder published.
   */
  test("lays every hinge and the tail of a serpenoid on the wave", () => {
    const entity: IAutoMovieEntity<Link> = body();
    const result = chainHinges({ rig: entity.rig, hinges: HINGES, wave: SERPENOID });
    const bound = admitted(result);
    const shown = AutoMovieEngineEntity.prepare(entity);
    for (const t of [0, 0.13, 0.4, 0.77]) {
      const pose = bound.at(t);
      const links = shown.pose({ root: pose.root, links: {}, travels: pose.travels }).links;
      const frames: IAutoMovieRigidTransform[] = bound.wave.at(t);
      for (const [k, hinge] of HINGES.entries()) {
        near(links[hinge]!.position, onWave(frames[k + 1]!, 0), 1e-9, `${hinge} at ${t}`);
        const travel: number = pose.travels[hinge]!;
        assert.ok(travel >= bound.travels[k]!.minimum - 1e-9 && travel <= bound.travels[k]!.maximum + 1e-9, `${hinge} travel ${travel}`);
      }
      near(
        AutoMovieEngineRigidTransform.preparePoint(links.c!)({ x: TAIL, y: 0, z: 0 }),
        onWave(frames[3]!, TAIL),
        1e-9,
        `tail at ${t}`,
      );
      near(AutoMovieEngineRigidTransform.preparePoint(links.root!)(HEAD), HEAD, 1e-12, `head at ${t}`);
    }
  });

  /**
   * A hinge turned about the reversed normal takes the negated turn and the
   * negated range, and the chain lies where it lay.
   */
  test("negates the travel of a hinge whose axis points against the normal", () => {
    const entity: IAutoMovieEntity<Link> = body({ b: { type: "revolute", axis: { x: 0, y: -1, z: 0 }, limit: WIDE } });
    const flipped = admitted(chainHinges({ rig: entity.rig, hinges: HINGES, wave: SERPENOID }));
    const plain = admitted(chainHinges({ rig: body().rig, hinges: HINGES, wave: SERPENOID }));
    assert.deepStrictEqual(flipped.travels[1], {
      minimum: -plain.travels[1]!.maximum,
      maximum: -plain.travels[1]!.minimum,
    });
    const shown = AutoMovieEngineEntity.prepare(entity);
    const pose = flipped.at(0.4);
    assert.equal(pose.travels.b, -plain.at(0.4).travels.b!);
    const links = shown.pose({ root: pose.root, links: {}, travels: pose.travels }).links;
    const frames: IAutoMovieRigidTransform[] = flipped.wave.at(0.4);
    for (const [k, hinge] of HINGES.entries())
      near(links[hinge]!.position, onWave(frames[k + 1]!, 0), 1e-9, hinge);
  });

  /**
   * A transverse wave's chords stretch while the hinges keep their lengths, so
   * the chain takes its turns: each link points along the wave's link behind
   * its hinge, and the first hinge lies the head's link length behind the
   * head along the wave's first link.
   */
  test("turns every link of a transverse wave as the wave turns it", () => {
    const entity: IAutoMovieEntity<Link> = body();
    const bound = admitted(chainHinges({ rig: entity.rig, hinges: HINGES, wave: TRANSVERSE }));
    const shown = AutoMovieEngineEntity.prepare(entity);
    for (const t of [0.05, 0.31, 0.6]) {
      const pose = bound.at(t);
      const links = shown.pose({ root: pose.root, links: {}, travels: pose.travels }).links;
      const frames: IAutoMovieRigidTransform[] = bound.wave.at(t);
      for (const [k, hinge] of HINGES.entries())
        near(
          AutoMovieEngineQuaternion.rotateVector(links[hinge]!.rotation, { x: 1, y: 0, z: 0 }),
          AutoMovieEngineQuaternion.rotateVector(frames[k + 1]!.rotation, { x: 0, y: 0, z: -1 }),
          1e-9,
          `${hinge} along at ${t}`,
        );
      near(links.a!.position, onWave(frames[0]!, LINKS[0]!), 1e-9, `first hinge at ${t}`);
    }
  });

  /** Each input a hinge chain cannot play is refused with its kind and path. */
  test("refuses a chain that cannot play the wave, naming the input at fault", () => {
    const cases: readonly [IAutoMovieEngineMotionChainHinges<Link>, string, string][] = [
      [{ rig: body().rig, hinges: ["a", "b"], wave: SERPENOID }, "links", "hinges"],
      [{ rig: body().rig, hinges: ["a", "c", "b"], wave: SERPENOID }, "hinge", "hinges[1]"],
      [{ rig: body({ b: { type: "fixed" } }).rig, hinges: HINGES, wave: SERPENOID }, "hinge", "hinges[1]"],
      [{ rig: body({ c: { type: "revolute", axis: { x: 0, y: 0, z: 1 }, limit: WIDE } }).rig, hinges: HINGES, wave: SERPENOID }, "hinge", "hinges[2].axis"],
      [{ rig: body({ b: { type: "revolute", axis: { x: 0, y: 1, z: 0 }, limit: { type: "range", min: -5, max: 5 } } }).rig, hinges: HINGES, wave: SERPENOID }, "hinge", "hinges[1]"],
      [{ rig: body(undefined, { x: 0.25, y: 0, z: 0.01 }).rig, hinges: HINGES, wave: SERPENOID }, "hinge", "hinges[1]"],
      [{ rig: body(undefined, { x: 0.26, y: 0, z: 0 }).rig, hinges: HINGES, wave: SERPENOID }, "links", "wave.links[1]"],
      [{ rig: body().rig, hinges: HINGES, wave: { ...SERPENOID, wavelength: 0 } }, "wavelength", "wavelength"],
    ];
    for (const [props, type, axis] of cases) {
      const result = chainHinges(props);
      assert.equal(result.success, false, axis);
      if (result.success) continue;
      assert.equal(result.type, type, axis);
      assert.equal(result.axis, axis, type);
    }
    const narrow = chainHinges(cases[4]![0]);
    assert.ok(!narrow.success && narrow.feasible !== null && narrow.feasible.maximum === 5);
  });
});

type Link = "root" | "a" | "b" | "c";

/** The hinges, head to tail. */
const HINGES: readonly Link[] = ["a", "b", "c"];

/** The links, head to tail: the head's, the two between hinges and the tail's. */
const LINKS: readonly number[] = [0.3, 0.25, 0.25, 0.2];

/** The tail's link, metres. */
const TAIL: number = LINKS[3]!;

/** The head, 5 cm above the root's origin, where the chain's line starts. */
const HEAD: IAutoMovieVector3 = { x: 0, y: 0.05, z: 0 };

/**
 * A range wide enough for every wave here: the serpenoid's widest joint turns
 * about 63 degrees, its 30-degree winding swung by a phase lag near a half
 * turn plus its bias.
 */
const WIDE = { type: "range", min: -90, max: 90 } as const;

const SERPENOID: IAutoMovieEngineMotionChainWaveSerpenoid = {
  type: "serpenoid",
  links: LINKS,
  wavelength: 0.7,
  frequency: 1.2,
  winding: 30,
  bias: 0.4,
  plane: { x: 1, y: 0, z: 0 },
};

const TRANSVERSE: IAutoMovieEngineMotionChainWaveTransverse = {
  type: "transverse",
  links: LINKS,
  wavelength: 0.9,
  frequency: 2,
  plane: { x: 1, y: 0, z: 0 },
  amplitude: (distance: number): number => 0.12 * distance,
};

/**
 * A body on three hinges about their own `+Y`, each frame turned a quarter
 * about `+Y` so its `+X` runs back along the body, as an archetype hangs a
 * chain: the first 0.3 m behind the head, 5 cm up, and each next one 0.25 m
 * behind (`gap`, in the hinge ahead's frame), with any hinge's joint replaced.
 */
function body(
  joints: Partial<Record<Link, IAutoMovieJoint>> = {},
  gap: IAutoMovieVector3 = { x: 0.25, y: 0, z: 0 },
): IAutoMovieEntity<Link> {
  const unit = { x: 1, y: 1, z: 1 };
  const back = AutoMovieEngineQuaternion.prepareAxisAngle({ x: 0, y: 1, z: 0 })(90);
  const hinge: IAutoMovieJoint = { type: "revolute", axis: { x: 0, y: 1, z: 0 }, limit: WIDE };
  const bones: IAutoMovieArticulatedRig<Link>["bones"] = [
    { bone: "root", parent: null, rest: { translation: { x: 0, y: 0, z: 0 }, rotation: { x: 0, y: 0, z: 0, w: 1 }, scale: unit }, joint: { type: "fixed" } },
    { bone: "a", parent: "root", rest: { translation: { x: 0, y: 0.05, z: -0.3 }, rotation: back, scale: unit }, joint: joints.a ?? hinge },
    { bone: "b", parent: "a", rest: { translation: gap, rotation: { x: 0, y: 0, z: 0, w: 1 }, scale: unit }, joint: joints.b ?? hinge },
    { bone: "c", parent: "b", rest: { translation: { x: 0.25, y: 0, z: 0 }, rotation: { x: 0, y: 0, z: 0, w: 1 }, scale: unit }, joint: joints.c ?? hinge },
  ];
  return { id: "body", profile: null, rig: { id: "body", bones }, bodies: [], sites: [], slots: [], effectors: [] };
}

/** The admitted binding, or a failure naming the refusal. */
function admitted(
  result: ReturnType<typeof chainHinges<Link>>,
): IAutoMovieEngineMotionChainHinges.IPrepared<Link> {
  if (!result.success) throw new Error(`${result.type} ${result.axis}: ${result.fix}`);
  return result.value;
}

/** A point `behind` metres back along a wave link, in the root's frame. */
function onWave(frame: IAutoMovieRigidTransform, behind: number): IAutoMovieVector3 {
  const along: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(frame.rotation, { x: 0, y: 0, z: -behind });
  return {
    x: HEAD.x + frame.position.x + along.x,
    y: HEAD.y + frame.position.y + along.y,
    z: HEAD.z + frame.position.z + along.z,
  };
}

/** Assert two points agree within `tolerance` on every axis. */
function near(a: IAutoMovieVector3, b: IAutoMovieVector3, tolerance: number, label: string): void {
  for (const axis of ["x", "y", "z"] as const)
    assert.ok(Math.abs(a[axis] - b[axis]) <= tolerance, `${label}: ${axis} ${a[axis]} vs ${b[axis]}`);
}
