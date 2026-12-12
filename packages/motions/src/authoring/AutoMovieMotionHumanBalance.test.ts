import type { IAutoMovieMotionHumanPhases } from "@automovie/interface";
import { requireMotionValue } from "../internal/test/motions/requireMotionValue";
import { readMotionFinding } from "../internal/test/motions/readMotionFinding";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { nclose, vclose } from "@automovie/config";
import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineGravity,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieMotionFrameTarget,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBalance,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPrepared,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieVector3,
} from "@automovie/interface";

import {
  AutoMovieMotionHumanAuthoring,
  AutoMovieMotionHumanBalance,
  AutoMovieMotionHumanBase,
  AutoMovieMotionHumanEvaluator,
  AutoMovieMotionHumanPhases,
  AutoMovieMotionHumanPosture,
} from "../index";
import { humanFixtureBody } from "../internal/test/motions/humanFixtureBody";
import {
  motionActionContext,
} from "../internal/test/motions/motionActionContext";

/** A zero closing ramp holds a static correction up to the support boundary. */
test("keeps the same planted balance correction through the final interval", async (): Promise<void> => {
  const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
  const standing: IAutoMovieMotionHumanPosture = motionActionContext(body, {}).entry.posture;
  const posture: IAutoMovieMotionHumanPosture = {
    ...standing,
    root: { ...standing.root, y: standing.root.y - 0.1, z: standing.root.z + 0.28 },
  };
  const owner: IAutoMovieMotionHumanActionContext = motionActionContext(body, {}, { posture });
  const phases: NonNullable<ReturnType<typeof AutoMovieMotionHumanPhases.sequenceResult<"hold">>["value"]> =
    requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(owner, {
      phases: [{ name: "hold", length: 1, fixed: true, event: false }],
    }));
  const motion: IAutoMovieMotionHumanPrepared = requireMotionValue(
    AutoMovieMotionHumanAuthoring.prepareResult(owner, {
      phases,
      base: AutoMovieMotionHumanBase.entered(owner, { phases }),
      parts: [AutoMovieMotionHumanBalance.keep(owner, {
        window: { start: 0, end: 1, weight: 1, by: "hips", ramp: { in: 0, out: 0 } },
      })],
    }),
  );
  const read: ReturnType<typeof AutoMovieMotionHumanEvaluator.prepareRead> =
    AutoMovieMotionHumanEvaluator.prepareRead(body, motion);
  const middle: number = read(0.5, [], undefined, posture).root.z;
  const late: number = read(0.99, [], undefined, posture).root.z;
  assert.ok(middle < posture.root.z - 0.01, "the planted stance requires a rearward correction");
  assert.ok(nclose(late, middle, 1e-9), `the correction changed from ${middle} to ${late}`);
});

/**
 * `AutoMovieMotionHumanBalance` reads a posture's support, centre and margin,
 * poises a family of postures over a point, keeps the centre over the support
 * and leans into a sustained force.
 *
 * On a trained m-average performer standing at the origin facing +Z in its
 * quiet entry posture, with phases `lead` 0.3 s, `on` 1.2 s and `off` 0.3 s:
 *
 * Scenarios:
 *
 * 1. `support` is a convex polygon (every turn has the same sign) that
 *    contains the point between the two ankles, and its corners lie within
 *    the 6 mm bearing band of the lowest corner.
 * 2. `centre`: omega is `sqrt(g / l)` with `l` the centre's height above the
 *    support's mean corner height, recomputed from `support`; the
 *    extrapolated centre is `x + v_h / omega` at the centre's height, the
 *    vertical velocity ignored; no velocity extrapolates to the centre itself.
 * 3. `measure` agrees with `support` and `centre`; the quiet stance's static
 *    margin is positive; the quiet centre stands behind the support's middle,
 *    so a backward velocity lowers the margin, and forward velocities of 0.5,
 *    1 and 3 m/s lower it in turn until the extrapolated centre leaves the
 *    support past the toes. A lateral shift admits small moves to both sides
 *    and refuses a centre beyond the stance.
 * 4. `poise` over a family that slides the pelvis across the feet returns a
 *    member whose centre lies within the documented 0.1 mm of the point along
 *    the axis; a point outside the family is
 *    refused with `base` (axis `posture`).
 * 5. `keep` on a balanced stance changes nothing (the centre is already over
 *    the support): the root equals the base's at every sample; a null
 *    declared window keeps nothing; a body entered with its centre far past
 *    its feet is refused with `base` (axis `by`), feasible from `-0.4` m.
 * 6. `leanInto` a horizontal force at hand height moves the root by the
 *    closed-form moment balance `W dz = -tau_x`, `W dx = tau_z` about the
 *    point between the ankles, at the window's middle; a carried weight at
 *    two hands moves it by the summed moments of `share W / 2` each; the
 *    root is the base's before the window.
 * 7. `leanInto` with `by: "trunk"` leaves the root and tips the spine and the
 *    chest each by half of `asin(|delta| / (0.678 · 0.626 · h))` (the head,
 *    arms and trunk's mass share and centre height, Winter 2009 Table 4.1):
 *    forward as the first angle for a forward moment, only the second angle
 *    for a lateral force, its sign flipped by the mirrored force.
 * 8. `leanInto` refuses a force whose lean exceeds 0.4 m by 1 µm with `base`
 *    (axis `force`) and accepts one 1 µm inside it.
 *
 * @evidence contracts/development/common.md#meaningful-documentation The scenarios name the support, the centre, the margin, the poise, the keep, the lean and their refusals.
 * @evidence contracts/development/testing.md#behavioral-verification Calls the Balance readers on postures and composes keep and leanInto over the entered base through the public act.
 * @evidence contracts/development/testing.md#independent-expectations Omega and the extrapolation are recomputed from the support, the lean is the static moment balance computed in the test, and the poise is checked through the public centre reader.
 */
describe("balance", () => {
  /** The shift range of `keep` and `leanInto`, metres (`HumanBalance.RANGE`, documented on both members). */
  const RANGE: number = 0.4;

  /** `poise`'s documented tolerance along its axis, metres. */
  const POISE_TOLERANCE: number = 1e-4;

  /**
   * A world frame at a point, unrotated.
   *
   * @param position The point, metres.
   * @returns The frame target.
   */
  function world(position: IAutoMovieVector3): IAutoMovieMotionFrameTarget {
    return {
      type: "world",
      transform: { position, rotation: { x: 0, y: 0, z: 0, w: 1 } },
    };
  }

  /**
   * Whether a point lies inside a convex polygon on the floor (x, z).
   *
   * @param hull The polygon's corners in order.
   * @param point The point.
   * @returns Whether every edge has the point on the same side.
   */
  function inside(hull: readonly IAutoMovieVector3[], point: IAutoMovieVector3): boolean {
    const sides: number[] = hull.map((a, i) => {
      const b: IAutoMovieVector3 = hull[(i + 1) % hull.length]!;
      return (b.x - a.x) * (point.z - a.z) - (b.z - a.z) * (point.x - a.x);
    });
    return sides.every((s) => s > 0) || sides.every((s) => s < 0);
  }

  test("`AutoMovieMotionHumanBalance` reads a posture's support, centre and margin, poises a family of postures over a point, keeps the centre over the support and leans into a sustained force", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const context: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
    );
    const posture: IAutoMovieMotionHumanPosture = context.entry.posture;
    const g: number = AutoMovieEngineGravity.STANDARD;
    const weight: number = body.massModel.mass * g;

    // 1: the support polygon.
    const hull: IAutoMovieVector3[] = AutoMovieMotionHumanBalance.prepareSupport(context)(
      {
        posture,
      },
    ).points;
    const turns: number[] = hull.map((a, i) => {
      const b: IAutoMovieVector3 = hull[(i + 1) % hull.length]!;
      const c: IAutoMovieVector3 = hull[(i + 2) % hull.length]!;
      return (b.x - a.x) * (c.z - b.z) - (b.z - a.z) * (c.x - b.x);
    });
    const ankles: IAutoMovieVector3 = AutoMovieEngineVector3.prepareLerp(context.entry.feet.left.ankle, context.entry.feet.right.ankle)(
      0.5,
    );
    const lowest: number = Math.min(...hull.map((p) => p.y));
    assert.ok(hull.length >= 3 &&
        (turns.every((t) => t > 0) || turns.every((t) => t < 0)), "the support is convex");
    assert.ok(inside(hull, ankles), "the support contains the point between the ankles");
    assert.ok(hull.every((p) => p.y - lowest <= 0.006 + 1e-12), "the support's corners lie in the bearing band");

    const centre = AutoMovieMotionHumanBalance.prepareCentre(context);
    // 2: the centre and its extrapolation.
    const still: IAutoMovieMotionHumanBalance.ICentred =
      centre({ posture });
    const floor: number = hull.reduce((s, p) => s + p.y, 0) / hull.length;
    const omega: number = Math.sqrt(g / (still.centre.y - floor));
    const velocity: IAutoMovieVector3 = { x: 0.2, y: -0.5, z: 0.6 };
    const moving: IAutoMovieMotionHumanBalance.ICentred =
      centre({ posture, velocity });
    assert.ok(nclose(still.omega, omega, 1e-12), "omega is the inverted pendulum's over the support");
    assert.ok(vclose(still.extrapolated, still.centre, 0), "no velocity extrapolates to the centre");
    assert.ok(vclose(
        moving.extrapolated,
        {
          x: still.centre.x + velocity.x / omega,
          y: still.centre.y,
          z: still.centre.z + velocity.z / omega,
        },
        1e-12,
      ), "the extrapolation adds the horizontal velocity over omega");

    const measure = AutoMovieMotionHumanBalance.prepareMeasure(context);
    // 3: the margin.
    const measured: IAutoMovieMotionHumanBalance.IMeasured =
      measure({ posture });
    const margin = (z: number): number =>
      measure({
        posture,
        velocity: { x: 0, y: 0, z },
      }).margin;
    // The quiet centre stands behind the support's middle, so its nearest
    // edge is the heels' and a backward velocity closes on it. Forward speeds
    // of 0.5, 1 and 3 m/s over omega (about 3.1 /s) carry the extrapolated
    // centre 0.16, 0.32 and 0.97 m ahead, past the middle toward the toes and
    // beyond them, so the margin falls with each and ends outside.
    assert.ok(JSON.stringify(measured.support.points) === JSON.stringify(hull) &&
        vclose(measured.centre, still.centre, 0) &&
        measured.omega === still.omega, "measure agrees with support and centre");
    assert.ok(measured.margin > 0, "a quiet stance has a positive margin");
    assert.ok(margin(-0.2) < measured.margin, "a backward velocity closes on the heels' edge");
    assert.ok(margin(0.5) > margin(1) && margin(1) > margin(3) && margin(3) < 0, "a faster forward velocity lowers the margin until it leaves the support");
    assert.deepEqual([
        requireMotionValue(AutoMovieMotionHumanBalance.lateralShift(context, 0.01)),
        requireMotionValue(AutoMovieMotionHumanBalance.lateralShift(context, -0.01)),
      ], [
        { toward: { type: "heading", azimuth: 90 }, shift: 0.01 },
        { toward: { type: "heading", azimuth: -90 }, shift: 0.01 },
      ], "opposite standing shifts keep their travel and mirror their heading");
    const outOfStance: ReturnType<typeof readMotionFinding> =
      readMotionFinding(AutoMovieMotionHumanBalance.lateralShift(context, 0.5));
    assert.deepEqual([outOfStance?.kind, outOfStance?.axis], ["parameter", "by"], "reject a lateral shift beyond the stance");

    // 4: poise.
    const sampled: Map<number, number> = new Map();
    const family = (share: number): IAutoMovieMotionHumanPosture => {
      sampled.set(share, (sampled.get(share) ?? 0) + 1);
      return {
        ...posture,
        root: { ...posture.root, x: posture.root.x + (share - 0.5) * 0.2 },
      };
    };
    const axis: IAutoMovieVector3 = { x: 1, y: 0, z: 0 };
    const over: IAutoMovieVector3 = {
      ...still.centre,
      x: still.centre.x + 0.02,
    };
    const poised: IAutoMovieMotionHumanBalance.IPoised =
      requireMotionValue(AutoMovieMotionHumanBalance.poise(context, { posture: family, over, axis }));
    const poisedCentre: IAutoMovieVector3 = centre({
      posture: poised.posture,
    }).centre;
    assert.ok(Math.abs(poisedCentre.x - over.x) <= POISE_TOLERANCE, "the poised member's centre lies over the point");
    assert.deepEqual(sampled.get(poised.share), 1, "the returned posture reuses its final trial");
    const unpoised: ReturnType<typeof readMotionFinding> = readMotionFinding(
        AutoMovieMotionHumanBalance.poise(context, {
          posture: family,
          over: { ...over, x: still.centre.x + 2 },
          axis,
        }),
    );
    assert.ok(unpoised?.kind === "base" && unpoised.axis === "posture", "a point outside the family is refused");

    // 5: keep.
    const phases: IAutoMovieMotionHumanPhases<"start" | "end" | "lead" | "on" | "off"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
      phases: [
        { name: "lead", length: 0.3, still: true, event: false },
        { name: "on", length: 1.2, still: true },
        { name: "off", length: 0.3, still: true },
      ],
    }));
    const on: number = phases.time("on");
    const off: number = phases.time("off");
    const middle: number = (on + off) / 2;
    type ReadPosture = (time: number) => IAutoMovieMotionHumanPosture;
    function act(owner: IAutoMovieMotionHumanActionContext, parts: IAutoMovieMotionHumanPreparedPart[]): ReadPosture {
      const motion: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(owner, {
        phases,
        base: AutoMovieMotionHumanBase.entered(owner, { phases }),
        parts,
      }));
      const read = AutoMovieMotionHumanEvaluator.prepareRead(body, motion);
      return (time) => read(time, [], undefined, owner.entry.posture);
    }
    const base: ReadPosture = act(context, []);
    const kept: ReadPosture = act(context, [
      requireMotionValue(AutoMovieMotionHumanBalance.keep(context, {
        phases,
        start: "on",
        end: "off",
      })),
    ]);
    let unchanged: boolean = true;
    for (let t: number = 0; t <= phases.end + 1e-12; t += 0.1)
      unchanged &&= vclose(kept(t).root, base(t).root, 1e-9);
    assert.ok(unchanged, "keeping a balanced stance changes nothing");
    assert.ok(requireMotionValue(AutoMovieMotionHumanBalance.keep(context, { window: null })).tracks.length === 0, "a null declared window writes no tracks");
    const toppled: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
      {
        posture: {
          ...posture,
          root: { ...posture.root, z: posture.root.z + 1.2 },
        },
      },
    );
    const declined: ReturnType<typeof AutoMovieMotionHumanBalance.keep> =
      AutoMovieMotionHumanBalance.keep(toppled, { phases, start: "on", end: "off" });
    const offSupport: ReturnType<typeof readMotionFinding> = readMotionFinding(declined);
    assert.equal(declined.value, null);
    assert.equal(offSupport.location?.filmTime, toppled.offset + on);
    assert.ok(offSupport?.kind === "base" &&
        offSupport.axis === "by" &&
        offSupport.feasible?.kind === "range" &&
        offSupport.feasible.minimum === -RANGE, "a centre far past the feet is refused on by");

    // 6: leanInto, closed-form moment balance about the ankles' midpoint.
    function leaning(force: IAutoMovieMotionHumanBalance.IForce): ReturnType<typeof AutoMovieMotionHumanBalance.leanInto> {
      return AutoMovieMotionHumanBalance.leanInto(context, {
        phases, force, start: "on", end: "off",
      });
    }
    function lean(force: IAutoMovieMotionHumanBalance.IForce): ReadPosture {
      return act(context, [requireMotionValue(leaning(force))]);
    }
    const display = AutoMovieMotionHumanPosture.prepareDisplay(body);
    const feet = body.poseResolution.prepareBones(["leftFoot", "rightFoot"]);
    const feetAt = (t: number) => {
      const placed = feet.map(display(base(t)));
      return AutoMovieEngineVector3.prepareLerp(
        placed[AutoMovieEngineBoneIndex.leftFoot]!.worldPosition,
        placed[AutoMovieEngineBoneIndex.rightFoot]!.worldPosition,
      )(0.5);
    };
    const hand: IAutoMovieVector3 = { x: 0, y: 1.0, z: 0.4 };
    const push: IAutoMovieVector3 = { x: 30, y: 0, z: -80 };
    const pushed: ReadPosture = lean({
      type: "force",
      newtons: push,
      at: world(hand),
    });
    const mid: IAutoMovieVector3 = feetAt(middle);
    const tau: IAutoMovieVector3 = AutoMovieEngineVector3.cross(
      AutoMovieEngineVector3.subtract(hand, mid),
      push,
    );
    assert.ok(vclose(
        pushed(middle).root,
        AutoMovieEngineVector3.add(base(middle).root, {
          x: tau.z / weight,
          y: 0,
          z: -tau.x / weight,
        }),
        1e-9,
      ), "a force at the hand leans the root by the moment balance");
    assert.ok(vclose(pushed(on / 2).root, base(on / 2).root, 0), "before the window the root is the base's");
    const hands: IAutoMovieVector3[] = [
      { x: 0.2, y: 0.9, z: 0.35 },
      { x: -0.2, y: 0.9, z: 0.35 },
    ];
    const share: number = 0.1;
    const carried: ReadPosture = lean({
      type: "weight",
      share,
      at: hands.map(world),
    });
    const each: IAutoMovieVector3 = { x: 0, y: -(share * weight) / 2, z: 0 };
    const moment: IAutoMovieVector3 = hands.reduce(
      (sum: IAutoMovieVector3, at: IAutoMovieVector3) =>
        AutoMovieEngineVector3.add(
          sum,
          AutoMovieEngineVector3.cross(
            AutoMovieEngineVector3.subtract(at, mid),
            each,
          ),
        ),
      { x: 0, y: 0, z: 0 },
    );
    assert.ok(vclose(
        carried(middle).root,
        AutoMovieEngineVector3.add(base(middle).root, {
          x: moment.z / weight,
          y: 0,
          z: -moment.x / weight,
        }),
        1e-9,
      ), "a carried weight leans the root by the summed moments");

    // 7: by trunk, the head, arms and trunk tip about the hips instead: the
    // HAT centre (0.678 of the mass, 0.626 of the hips-to-shoulders height up,
    // Winter 2009 Table 4.1) shifted by delta takes `asin(|delta| / (0.678 ·
    // 0.626 · h))`, half in the spine and half in the chest, forward as the
    // first angle and toward the body's right as the second.
    const trunkLean = (force: IAutoMovieMotionHumanBalance.IForce) =>
      act(context, [
        requireMotionValue(AutoMovieMotionHumanBalance.leanInto(context, {
          phases,
          force,
          start: "on",
          end: "off",
          by: "trunk",
        })),
      ]);
    const hat: number =
      0.678 * 0.626 * (body.measure.shoulderHeight - body.measure.hipHeight);
    const tipAngle = (shift: number): number =>
      (Math.asin(shift / hat) * 180) / Math.PI / 2;
    const ahead: IAutoMovieVector3 = { x: 0, y: 0, z: -80 };
    const tipped: ReadPosture = trunkLean({
      type: "force",
      newtons: ahead,
      at: world(hand),
    });
    const aheadTau: IAutoMovieVector3 = AutoMovieEngineVector3.cross(
      AutoMovieEngineVector3.subtract(hand, mid),
      ahead,
    );
    const plain: IAutoMovieMotionHumanPosture = base(middle);
    const leaned: IAutoMovieMotionHumanPosture = tipped(middle);
    const joint = (
      p: IAutoMovieMotionHumanPosture,
      name: "spine" | "chest",
      i: 0 | 1,
    ): number => p.joints[name]?.[i] ?? 0;
    assert.ok(vclose(leaned.root, plain.root, 0), "a trunk lean leaves the root");
    assert.ok((["spine", "chest"] as const).every(
        (name) =>
          nclose(
            joint(leaned, name, 0),
            joint(plain, name, 0) + tipAngle(-aheadTau.x / weight),
            1e-9,
          ) && nclose(joint(leaned, name, 1), joint(plain, name, 1), 1e-12),
      ), "a trunk lean into a forward moment flexes the spine and the chest by half the HAT angle each");
    const sideways = (x: number): IAutoMovieMotionHumanPosture =>
      trunkLean({
        type: "force",
        newtons: { x, y: 0, z: 0 },
        at: world({ x: mid.x, y: hand.y, z: mid.z }),
      })(middle);
    const toLeft: IAutoMovieMotionHumanPosture = sideways(60);
    const toRight: IAutoMovieMotionHumanPosture = sideways(-60);
    assert.ok((["spine", "chest"] as const).every(
        (name) =>
          nclose(joint(toLeft, name, 0), joint(plain, name, 0), 1e-12) &&
          joint(toLeft, name, 1) !== joint(plain, name, 1) &&
          nclose(
            joint(toLeft, name, 1) - joint(plain, name, 1),
            -(joint(toRight, name, 1) - joint(plain, name, 1)),
            1e-9,
          ),
      ), "a lateral force changes only the second angle, and its mirror flips it");

    // 8: the lean's range, 1 µm either side. A force -F z at height h above the
    // ankles gives |delta| = F h / W.
    const height: number = hand.y - feetAt(on).y;
    const forward = (length: number): IAutoMovieMotionHumanBalance.IForce => ({
      type: "force",
      newtons: { x: 0, y: 0, z: -(length * weight) / height },
      at: world({ x: feetAt(on).x, y: hand.y, z: feetAt(on).z }),
    });
    const tooFar: ReturnType<typeof readMotionFinding> = readMotionFinding(leaning(forward(RANGE + 1e-6)));
    assert.ok(tooFar.kind === "base" && tooFar.axis === "force", "a lean beyond the range is refused on force");
    assert.equal(tooFar.location?.filmTime, context.offset + on);
    assert.ok(leaning(forward(RANGE - 1e-6)).success, "a lean just inside the range is accepted");
  });
});
