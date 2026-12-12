import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { nclose, qclose, vclose } from "@automovie/config";
import {
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieMotionContactFreedom,
  IAutoMovieMotionError,
  IAutoMovieMotionContactFreedomCylinder,
  IAutoMovieMotionContactFreedomHook,
  IAutoMovieMotionContactFreedomPath,
  IAutoMovieMotionContactFreedomSlab,
  IAutoMovieMotionContactFreedomSphere,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanPropReader,
  IAutoMovieQuaternion,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import {
  AutoMovieMotionHumanContactFreedom,
} from "../index";
import { IDENTITY } from "../internal/reference-frames/IDENTITY";
import { humanFixtureBody } from "../internal/test/motions/humanFixtureBody";
import {
  motionActionContext,
} from "../internal/test/motions/motionActionContext";
import { requireMotionValue } from "../internal/test/motions/requireMotionValue";
import { readMotionFinding } from "../internal/test/motions/readMotionFinding";

/**
 * A path freedom (`IAutoMovieMotionContactFreedomPath`) resolves at a second
 * into the cylinder it is then, in closed form.
 *
 * On a run 0.6 m long along world +X through (0, 1, 0.5):
 *
 * 1. A contact 0.1 m along the run, held by a hand turned a quarter turn about +Y,
 *    resolves to a cylinder whose axis is the run's direction in the hand's
 *    frame, `conj(hand) X` = +Z, sliding 0.4 m back and 0.2 m ahead.
 * 2. A contact outside either end has all its slide toward the other end.
 * 3. A moving run turns a quarter turn about +Z, and the slide then follows +Y.
 * 4. Other freedoms pass through. A path cannot be projected before resolution.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Names the axis, the slide, the clamp at the ends, the turned run and the context's pass-through.
 * @evidence contracts/development/testing.md#behavioral-verification Resolves fixed and moving path freedoms through the same public prepared reader.
 * @evidence contracts/development/testing.md#independent-expectations The slide is the contact's projection on the run against its half-length; a quarter turn about +Y takes +Z to +X, so its inverse takes +X to +Z.
 */
describe("freedom path", () => {
  test("A path freedom (`IAutoMovieMotionContactFreedomPath`) resolves at a second into the cylinder it is then, in closed form", async () => {
    const run: IAutoMovieRigidTransform = {
      position: { x: 0, y: 1, z: 0.5 },
      rotation: IDENTITY,
    };
    const aboutZ: (degrees: number) => IAutoMovieQuaternion =
      AutoMovieEngineQuaternion.prepareAxisAngle({ x: 0, y: 0, z: 1 });
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const context: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
      {
        props: [
          {
            subject: "run",
            points: {},
            frame: run,
            motion: (t: number): IAutoMovieRigidTransform => ({
              position: run.position,
              rotation: aboutZ(90 * t),
            }),
          },
        ],
      },
    );
    const path: IAutoMovieMotionContactFreedomPath = {
      type: "path",
      along: {
        type: "world",
        transform: run,
      },
      length: 0.6,
    };
    const quarter: IAutoMovieQuaternion =
      AutoMovieEngineQuaternion.prepareAxisAngle({ x: 0, y: 1, z: 0 })(90);
    const fixed: AutoMovieMotionHumanContactFreedom.Read =
      AutoMovieMotionHumanContactFreedom.prepareAt(context, path);
    const moving: AutoMovieMotionHumanContactFreedom.Read =
      AutoMovieMotionHumanContactFreedom.prepareAt(context, {
        ...path,
        along: { type: "root", entity: "run" },
      });

    // 1. A contact on the run.
    const on: IAutoMovieMotionContactFreedom | undefined = requireMotionValue(fixed(
      0.3,
      { x: 0.1, y: 1.02, z: 0.5 },
      quarter,
    ));
    assert.ok(on?.type === "cylinder" &&
        vclose(on.axis, { x: 0, y: 0, z: 1 }, 1e-9) &&
        on.slide !== undefined &&
        nclose(on.slide!.back, 0.4, 1e-12) &&
        nclose(on.slide!.ahead, 0.2, 1e-12), "a contact on the run rolls about the run and slides to its ends");

    // 2. Beyond the far end.
    for (const [x, back, ahead] of [
      [0.5, 0.6, 0],
      [-0.5, 0, 0.6],
    ] as const) {
      const beyond: IAutoMovieMotionContactFreedom | undefined = requireMotionValue(fixed(
        0,
        { x, y: 1, z: 0.5 },
        IDENTITY,
      ));
      assert.ok(beyond?.type === "cylinder" &&
          beyond.slide !== undefined &&
          nclose(beyond.slide.back, back, 1e-12) &&
          nclose(beyond.slide.ahead, ahead, 1e-12), `a contact beyond ${x} m along the run is held at its end`);
    }

    // 3. A turned run.
    const upright: IAutoMovieMotionContactFreedom | undefined = requireMotionValue(moving(
      1,
      { x: 0, y: 0.9, z: 0.5 },
      IDENTITY,
    ));
    const horizontal: IAutoMovieMotionContactFreedom | undefined = requireMotionValue(moving(
      0,
      { x: 0, y: 0.9, z: 0.5 },
      IDENTITY,
    ));
    assert.ok(upright?.type === "cylinder" &&
        vclose(upright.axis, { x: 0, y: 1, z: 0 }, 1e-9) &&
        upright.slide !== undefined &&
        nclose(upright.slide.back, 0.2, 1e-12) &&
        nclose(upright.slide.ahead, 0.4, 1e-12) &&
        horizontal?.type === "cylinder" &&
        vclose(horizontal.axis, { x: 1, y: 0, z: 0 }, 1e-9) &&
        horizontal.slide !== undefined &&
        nclose(horizontal.slide.back, 0.3, 1e-12) &&
        nclose(horizontal.slide.ahead, 0.3, 1e-12), "a run turned upright slides along +Y");

    // 4. Other freedoms and the resolution boundary.
    const slab: IAutoMovieMotionContactFreedom = {
      type: "slab",
      normal: { x: 0, y: 1, z: 0 },
    };
    assert.ok(requireMotionValue(AutoMovieMotionHumanContactFreedom.prepareAt(context, slab)(
        0.3,
        run.position,
        IDENTITY,
      )) === slab &&
        requireMotionValue(AutoMovieMotionHumanContactFreedom.prepareAt(context)(
          0.3,
          run.position,
          IDENTITY,
        )) === undefined, "a limb-frame slab and absent freedom pass through");
    const refusal: IAutoMovieMotionError = readMotionFinding(AutoMovieMotionHumanContactFreedom.preparePoint(
        run.position,
        IDENTITY,
        path,
      ));
    assert.ok(
        refusal.kind === "parameter" &&
        refusal.axis === "freedom.along" &&
        refusal.value === path.along, "preparing a projection refuses an unresolved run");
  });
});

/**
 * Resolve a named slab normal and spin preference in the limb's frame.
 *
 * Scenarios:
 *
 * 1. The world's up, held by a hand turned a quarter turn about +Z, is +X in the
 *    hand: the quarter turn takes +X to +Y, so its inverse takes +Y to +X.
 * 2. A prop turns a quarter turn about +X in one second. The same normal
 *    becomes the world's +Z, which the hand's turn about +Z leaves alone.
 * 3. The reader preserves the spin range and preference without another frame
 *    reference. Direct geometry requires frame resolution first.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Names the frame, direction, spin and unresolved refusal cases.
 * @evidence contracts/development/testing.md#behavioral-verification Samples the public prepared resolver with fixed and moving frames and reads the resulting turn axis.
 * @evidence contracts/development/testing.md#independent-expectations The inverse hand quarter turn carries world +Y to +X and keeps world +Z. The moving frame observes the authored film seconds exactly.
 */
describe("freedom slab of", () => {
  test("Resolve a named slab normal and spin preference in the limb's frame", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const reads: number[] = [];
    const aboutX: (degrees: number) => IAutoMovieQuaternion =
      AutoMovieEngineQuaternion.prepareAxisAngle({ x: 1, y: 0, z: 0 });
    const world: IAutoMovieRigidTransform = {
      position: { x: 1, y: 2, z: 3 },
      rotation: AutoMovieEngineQuaternion.identity(),
    };
    const fixture: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
      {
        offset: 2,
        props: [
          {
            subject: "plate",
            points: {},
            frame: world,
            motion(t: number): IAutoMovieRigidTransform {
              reads.push(t);
              return { ...world, rotation: aboutX(90 * (t - 2)) };
            },
          },
        ],
      },
    );
    let binds: number = 0;
    const context: IAutoMovieMotionHumanActionContext = {
      ...fixture,
      prop(subject: string): IAutoMovieMotionHumanPropReader {
        ++binds;
        return fixture.prop(subject);
      },
    };
    const hand: IAutoMovieQuaternion = AutoMovieEngineQuaternion.prepareAxisAngle(
      { x: 0, y: 0, z: 1 },
    )(90);
    const contact: IAutoMovieVector3 = { x: 0, y: 1, z: 0.4 };
    const slab: IAutoMovieMotionContactFreedomSlab = {
      type: "slab",
      normal: { x: 0, y: 1, z: 0 },
      turn: { from: -30, to: 45 },
      bias: 10,
    };
    const named: IAutoMovieMotionContactFreedomSlab = {
      ...slab,
      of: { type: "root", entity: "plate" },
    };
    const moving: AutoMovieMotionHumanContactFreedom.Read =
      AutoMovieMotionHumanContactFreedom.prepareAt(context, named);
    const atWorld: AutoMovieMotionHumanContactFreedom.Read =
      AutoMovieMotionHumanContactFreedom.prepareAt(context, {
        ...slab,
        of: { type: "world", transform: world },
      });
    const atTurnedWorld: AutoMovieMotionHumanContactFreedom.Read =
      AutoMovieMotionHumanContactFreedom.prepareAt(context, {
        ...slab,
        of: { type: "world", transform: { ...world, rotation: aboutX(90) } },
      });
    assert.deepEqual(reads, [], "preparation samples no moving frame");
    assertSlab("world", requireMotionValue(atWorld(0, contact, hand)), { x: 1, y: 0, z: 0 });
    assertSlab("turned world", requireMotionValue(atTurnedWorld(0, contact, hand)), {
      x: 0,
      y: 0,
      z: 1,
    });
    assertSlab("moving plate at local 1", requireMotionValue(moving(1, contact, hand)), {
      x: 0,
      y: 0,
      z: 1,
    });
    assertSlab("moving plate at local 0", requireMotionValue(moving(0, contact, hand)), {
      x: 1,
      y: 0,
      z: 0,
    });
    assert.deepEqual(reads, [3, 2], "one frame sample per read at film seconds");

    assert.deepEqual(binds, 1, "the shared frame reader binds the prop once");
    const refusal: IAutoMovieMotionError = readMotionFinding(AutoMovieMotionHumanContactFreedom.prepareRotation(named));
    assert.ok(
        refusal.kind === "parameter" &&
        refusal.axis === "freedom.of" &&
        refusal.value === named.of, "preparing a projection refuses an unresolved slab");

    function assertSlab(
      label: string,
      freedom: IAutoMovieMotionContactFreedom | undefined,
      normal: IAutoMovieVector3,
    ): void {
      assert.ok(freedom?.type === "slab" &&
          freedom.of === undefined &&
          vclose(freedom.normal, normal, 1e-9), `${label}: the named frame's normal is read in the hand`);
      const axis: AutoMovieMotionHumanContactFreedom.ITurnAxis | undefined =
        requireMotionValue(AutoMovieMotionHumanContactFreedom.turnAxis(freedom));
      assert.ok(axis !== undefined &&
          vclose(axis.axis, normal, 1e-9) &&
          axis.from === -30 &&
          axis.to === 45 &&
          axis.start === 10, `${label}: the fit reads the same normal, bounds and preference`);
    }
  });
});

/**
 * Projects rotation and contact points within the limb's authored freedom.
 *
 * Angles are read by cos of a quaternion dot, whose rounding near zero is
 * about 1e-6 degrees, so angle identities hold to 1e-5 degrees.
 *
 * Scenarios:
 *
 * 1. The defect class it closes, failing before: with no freedom, a hand that
 *    only twists about a round bar is read as turned by the whole twist; with a
 *    cylinder about that bar it is read as not turned at all.
 * 2. Swing–twist identity over a grid of asked rotations, free axes, swings
 *    across the axis and twists about it: for `hand = asked · swing · twist`
 *    the angle left between `held` and the hand is exactly the swing's.
 * 3. Minimality: over a grid of hands, `held` leaves no larger an angle than
 *    the asked rotation turned about the axis by any other twist on a fine
 *    grid (it is the minimising twist).
 * 4. A slab's bounded turn: a twist inside its bounds is absorbed, one past a
 *    bound leaves exactly the excess.
 * 5. A hook: free about its bar, its diagonal about the palm normal absorbed
 *    up to the bound and the excess left past it.
 * 6. A palm round a ball (`ISphere.round`): the hand swung about the ball's
 *    centre within the band is held exactly, the site's point carried with it
 *    on the sphere; past the band the point stops at the band's arc.
 * 7. A grip sliding on a bar (`ICylinder.slide`): the point follows the
 *    contact's place along the axis, clamped to the slide, and ignores its
 *    offset across the axis.
 * 8. A fixed or absent freedom holds the asked rotation and the site's point.
 * 9. `residual`, `axis` and `mirrored`: the residual directions are unit,
 *    square to each other and to every free axis; `axis` carries a slab's
 *    bounds; mirroring twice is the identity.
 * 10. Determinism: the same inputs give bitwise equal outputs.
 *
 * @evidence contracts/development/common.md#meaningful-documentation States each reader's contract and the identity, bound and mirror cases that pin it.
 * @evidence contracts/development/testing.md#behavioral-verification Builds hands from asked rotations by known swings and twists and reads the prepared public projections, mirror and fit axes.
 * @evidence contracts/development/testing.md#independent-expectations Each expectation is the closed form the hand was built from (the swing's angle, a bound's excess, a rotation about the ball's centre), not a second run of the code.
 */
describe("posture contact freedom", () => {
  type IMirrorFixture =
    | IAutoMovieMotionContactFreedomSphere
    | IAutoMovieMotionContactFreedomCylinder
    | IAutoMovieMotionContactFreedomSlab
    | IAutoMovieMotionContactFreedomHook;

  /** Compare the authored fields of the sphere, bar, slab and hook fixtures. */
  function sameFreedom(
    a: IMirrorFixture,
    b: IAutoMovieMotionContactFreedom,
  ): boolean {
    switch (a.type) {
      case "sphere":
        return (
          b.type === "sphere" &&
          vclose(a.normal, b.normal, 1e-12) &&
          (a.round === undefined
            ? b.round === undefined
            : b.round !== undefined &&
              nclose(a.round.band, b.round.band, 1e-12) &&
              nclose(a.round.radius, b.round.radius, 1e-12))
        );
      case "cylinder":
        return (
          b.type === "cylinder" &&
          vclose(a.axis, b.axis, 1e-12) &&
          (a.slide === undefined
            ? b.slide === undefined
            : b.slide !== undefined &&
              nclose(a.slide.back, b.slide.back, 1e-12) &&
              nclose(a.slide.ahead, b.slide.ahead, 1e-12))
        );
      case "slab":
        return (
          b.type === "slab" &&
          vclose(a.normal, b.normal, 1e-12) &&
          a.turn !== undefined &&
          b.turn !== undefined &&
          nclose(a.turn.from, b.turn.from, 1e-12) &&
          nclose(a.turn.to, b.turn.to, 1e-12) &&
          b.bias === undefined &&
          b.of === undefined
        );
      case "hook":
        return (
          b.type === "hook" &&
          vclose(a.axis, b.axis, 1e-12) &&
          vclose(a.across, b.across, 1e-12) &&
          nclose(a.diagonal, b.diagonal, 1e-12)
        );
    }
  }

  test("Projects rotation and contact points within the limb's authored freedom", () => {
    const Q: typeof AutoMovieEngineQuaternion = AutoMovieEngineQuaternion;
    const V: typeof AutoMovieEngineVector3 = AutoMovieEngineVector3;
    function turn(
      axis: IAutoMovieVector3,
      degrees: number,
    ): IAutoMovieQuaternion {
      return Q.prepareAxisAngle(V.normalize(axis))(degrees);
    }
    function angle(a: IAutoMovieQuaternion, b: IAutoMovieQuaternion): number {
      const dot: number = Math.abs(a.x * b.x + a.y * b.y + a.z * b.z + a.w * b.w);
      return (2 * Math.acos(Math.min(1, dot)) * 180) / Math.PI;
    }
    function across(u: IAutoMovieVector3): IAutoMovieVector3 {
      const helper: IAutoMovieVector3 =
        Math.abs(u.x) < 0.9 ? { x: 1, y: 0, z: 0 } : { x: 0, y: 1, z: 0 };
      return V.normalize(V.cross(u, helper));
    }
    const axes: IAutoMovieVector3[] = [
      { x: 1, y: 0, z: 0 },
      { x: 0, y: 1, z: 0 },
      { x: 0, y: 0, z: 1 },
      V.normalize({ x: 1, y: 2, z: -3 }),
      V.normalize({ x: -0.3, y: 0.1, z: 0.9 }),
    ];
    const askeds: IAutoMovieQuaternion[] = [
      Q.identity(),
      turn({ x: 0, y: 1, z: 0 }, 70),
      turn({ x: 1, y: -1, z: 0.5 }, 133),
    ];

    // 1. The defect class: a pure twist about the bar.
    const bar: IAutoMovieVector3 = V.normalize({ x: 0.2, y: 0.1, z: 1 });
    const rolled: IAutoMovieQuaternion = Q.multiply(askeds[1]!, turn(bar, 37));
    const holdAll: NonNullable<ReturnType<typeof AutoMovieMotionHumanContactFreedom.prepareRotation>["value"]> = requireMotionValue(AutoMovieMotionHumanContactFreedom.prepareRotation());
    const holdBar: NonNullable<ReturnType<typeof AutoMovieMotionHumanContactFreedom.prepareRotation>["value"]> = requireMotionValue(AutoMovieMotionHumanContactFreedom.prepareRotation({
      type: "cylinder",
      axis: bar,
    }));
    assert.ok(nclose(angle(holdAll(askeds[1]!, rolled), rolled), 37, 1e-7), "without a freedom, a pure twist about the bar reads as the whole twist");
    assert.ok(angle(holdBar(askeds[1]!, rolled), rolled) < 1e-6, "with a cylinder about the bar, the same twist reads as no turn");

    // 2. Swing–twist identity: the residual is exactly the swing.
    let identities: boolean = true;
    for (const u of axes) {
      const hold: NonNullable<ReturnType<typeof AutoMovieMotionHumanContactFreedom.prepareRotation>["value"]> = requireMotionValue(AutoMovieMotionHumanContactFreedom.prepareRotation({
        type: "cylinder",
        axis: u,
      }));
      const swingOf: (degrees: number) => IAutoMovieQuaternion =
        Q.prepareAxisAngle(across(u));
      const twistOf: (degrees: number) => IAutoMovieQuaternion =
        Q.prepareAxisAngle(u);
      for (const asked of askeds) {
        for (const swing of [0, 5, 30, 90, 150])
          for (const twist of [-170, -60, 0, 20, 179]) {
            const hand: IAutoMovieQuaternion = Q.multiply(
              Q.multiply(asked, swingOf(swing)),
              twistOf(twist),
            );
            const held: IAutoMovieQuaternion = hold(asked, hand);
            identities &&= nclose(angle(held, hand), swing, 1e-5);
          }
      }
    }
    assert.ok(identities, "the angle left after the free twist is exactly the swing's");

    // 3. Minimality over a fine twist grid.
    let minimal: boolean = true;
    for (const u of axes) {
      const hold: NonNullable<ReturnType<typeof AutoMovieMotionHumanContactFreedom.prepareRotation>["value"]> = requireMotionValue(AutoMovieMotionHumanContactFreedom.prepareRotation({
        type: "cylinder",
        axis: u,
      }));
      const twistOf: (degrees: number) => IAutoMovieQuaternion =
        Q.prepareAxisAngle(u);
      for (const asked of askeds)
        for (const h of axes) {
          const hand: IAutoMovieQuaternion = Q.multiply(asked, turn(h, 47));
          const left: number = angle(hold(asked, hand), hand);
          for (let t: number = -180; t <= 180; t += 0.5)
            minimal &&= left <= angle(Q.multiply(asked, twistOf(t)), hand) + 1e-5;
        }
    }
    assert.ok(minimal, "the held twist leaves the least angle");

    // 4. A slab's bounded turn.
    const face: IAutoMovieVector3 = { x: 0, y: 0, z: 1 };
    const slab: IAutoMovieMotionContactFreedomSlab = {
      type: "slab",
      normal: face,
      turn: { from: -20, to: 45 },
    };
    const holdSlab: NonNullable<ReturnType<typeof AutoMovieMotionHumanContactFreedom.prepareRotation>["value"]> = requireMotionValue(AutoMovieMotionHumanContactFreedom.prepareRotation(slab));
    let bounded: boolean = true;
    for (const asked of askeds)
      for (const t of [-90, -20, -5, 0, 30, 45, 60, 120]) {
        const hand: IAutoMovieQuaternion = Q.multiply(asked, turn(face, t));
        const excess: number = t < -20 ? -20 - t : t > 45 ? t - 45 : 0;
        bounded &&= nclose(angle(holdSlab(asked, hand), hand), excess, 1e-5);
      }
    assert.ok(bounded, "a slab absorbs a turn within its bounds and leaves the excess past them");

    // 5. A hook: free about the bar, its diagonal bounded about the palm normal.
    const palm: IAutoMovieVector3 = { x: 0, y: 1, z: 0 };
    const hook: IAutoMovieMotionContactFreedomHook = {
      type: "hook",
      axis: { x: 1, y: 0, z: 0 },
      across: palm,
      diagonal: 25,
    };
    const holdHook: NonNullable<ReturnType<typeof AutoMovieMotionHumanContactFreedom.prepareRotation>["value"]> = requireMotionValue(AutoMovieMotionHumanContactFreedom.prepareRotation(hook));
    let hooked: boolean = true;
    for (const asked of askeds)
      for (const twist of [-120, 0, 75])
        for (const diagonal of [-40, -25, 0, 10, 25, 33]) {
          const hand: IAutoMovieQuaternion = Q.multiply(
            Q.multiply(asked, turn({ x: 1, y: 0, z: 0 }, twist)),
            turn(palm, diagonal),
          );
          const excess: number = Math.max(0, Math.abs(diagonal) - 25);
          hooked &&= nclose(angle(holdHook(asked, hand), hand), excess, 1e-5);
        }
    assert.ok(hooked, "a hook frees its bar and bounds its diagonal about the palm normal");

    // 6. A palm round a ball.
    const normal: IAutoMovieVector3 = { x: 0, y: 0, z: 1 };
    const ball: IAutoMovieMotionContactFreedomSphere = {
      type: "sphere",
      normal,
      round: { radius: 0.12, band: 30 },
    };
    const holdBall: NonNullable<ReturnType<typeof AutoMovieMotionHumanContactFreedom.prepareRotation>["value"]> = requireMotionValue(AutoMovieMotionHumanContactFreedom.prepareRotation(ball));
    let round: boolean = true;
    let stopped: boolean = true;
    for (const asked of askeds) {
      const site: IAutoMovieVector3 = { x: 0.4, y: 1.1, z: -0.2 };
      const pointOnBall: NonNullable<ReturnType<typeof AutoMovieMotionHumanContactFreedom.preparePoint>["value"]> = requireMotionValue(AutoMovieMotionHumanContactFreedom.preparePoint(site, asked, ball));
      const centre: IAutoMovieVector3 = V.add(
        site,
        V.scale(Q.rotateVector(asked, normal), 0.12),
      );
      for (const u of axes)
        for (const beta of [0, 10, 29, 45, 80]) {
          // The hand swung rigidly about the ball's centre.
          const swing: IAutoMovieQuaternion = turn(u, beta);
          const hand: IAutoMovieQuaternion = Q.multiply(swing, asked);
          const carried: IAutoMovieVector3 = V.add(
            centre,
            Q.rotateVector(swing, V.subtract(site, centre)),
          );
          const point: IAutoMovieVector3 = pointOnBall(carried, hand);
          const off: IAutoMovieVector3 = V.subtract(point, centre);
          const arc: number =
            (Math.acos(
              Math.max(
                -1,
                Math.min(
                  1,
                  V.dot(V.normalize(off), V.normalize(V.subtract(site, centre))),
                ),
              ),
            ) *
              180) /
            Math.PI;
          // The normal's own turn about the centre is the swing's component
          // that moves it; within the band the point is carried exactly.
          const moved: number =
            (Math.acos(
              Math.max(
                -1,
                Math.min(
                  1,
                  V.dot(
                    Q.rotateVector(hand, normal),
                    Q.rotateVector(asked, normal),
                  ),
                ),
              ),
            ) *
              180) /
            Math.PI;
          stopped &&= nclose(V.length(off), 0.12, 1e-9);
          if (moved <= 30) {
            round &&= vclose(point, carried, 1e-9);
            round &&= angle(holdBall(asked, hand), hand) < 1e-5;
          } else stopped &&= nclose(arc, 30, 1e-6);
        }
    }
    assert.ok(round, "a hand swung round the ball within its band is held exactly with its point carried");
    assert.ok(stopped, "the point stays on the sphere and stops at the band's arc past it");

    // 7. A grip sliding on a bar.
    const slide: IAutoMovieMotionContactFreedomCylinder = {
      type: "cylinder",
      axis: { x: 1, y: 0, z: 0 },
      slide: { back: 0.05, ahead: 0.12 },
    };
    let slid: boolean = true;
    for (const asked of askeds) {
      const site: IAutoMovieVector3 = { x: -0.2, y: 0.9, z: 0.3 };
      const pointOnBar: NonNullable<ReturnType<typeof AutoMovieMotionHumanContactFreedom.preparePoint>["value"]> = requireMotionValue(AutoMovieMotionHumanContactFreedom.preparePoint(site, asked, slide));
      const along: IAutoMovieVector3 = Q.rotateVector(asked, {
        x: 1,
        y: 0,
        z: 0,
      });
      const sideways: IAutoMovieVector3 = across(along);
      for (const t of [-0.2, -0.05, -0.01, 0, 0.07, 0.12, 0.3]) {
        const pad: IAutoMovieVector3 = V.add(
          V.add(site, V.scale(along, t)),
          V.scale(sideways, 0.004),
        );
        slid &&= vclose(
          pointOnBar(pad, asked),
          V.add(site, V.scale(along, Math.min(0.12, Math.max(-0.05, t)))),
          1e-12,
        );
      }
    }
    assert.ok(slid, "a sliding grip's point follows the contact along the bar within its slide");

    // 8. Fixed and absent freedoms.
    const anyHand: IAutoMovieQuaternion = turn({ x: 1, y: 1, z: 1 }, 64);
    const anySite: IAutoMovieVector3 = { x: 1, y: 2, z: 3 };
    const holdFixed: NonNullable<ReturnType<typeof AutoMovieMotionHumanContactFreedom.prepareRotation>["value"]> = requireMotionValue(AutoMovieMotionHumanContactFreedom.prepareRotation({ type: "fixed" }));
    assert.ok(qclose(holdFixed(askeds[2]!, anyHand), askeds[2]!, 1e-12) &&
        qclose(holdAll(askeds[2]!, anyHand), askeds[2]!, 1e-12) &&
        vclose(
          requireMotionValue(AutoMovieMotionHumanContactFreedom.preparePoint(anySite, askeds[2]!, {
            type: "fixed",
          }))(V.add(anySite, { x: 0.1, y: 0, z: 0 }), anyHand),
          anySite,
          0,
        ) &&
        vclose(
          requireMotionValue(AutoMovieMotionHumanContactFreedom.preparePoint(anySite, askeds[2]!, {
            type: "cylinder",
            axis: bar,
          }))(V.add(anySite, bar), anyHand),
          anySite,
          0,
        ), "a fixed or absent freedom holds the asked rotation and the site");

    // 9. residual, axis and mirrored.
    const freedoms: IMirrorFixture[] = [
      { type: "cylinder", axis: bar },
      { type: "sphere", normal },
      slab,
      hook,
    ];
    let square: boolean = true;
    for (const f of freedoms) {
      const rows: readonly IAutoMovieVector3[] =
        requireMotionValue(AutoMovieMotionHumanContactFreedom.residualAxes(f))!;
      const free: IAutoMovieVector3[] =
        f.type === "hook"
          ? [f.axis, f.across]
          : [requireMotionValue(AutoMovieMotionHumanContactFreedom.turnAxis(f))!.axis];
      square &&= rows.length === 3 - free.length;
      for (const r of rows) {
        square &&= nclose(V.length(r), 1, 1e-12);
        for (const a of free) square &&= Math.abs(V.dot(r, a)) < 1e-12;
        for (const s of rows)
          if (s !== r) square &&= Math.abs(V.dot(r, s)) < 1e-12;
      }
    }
    assert.ok(square &&
        requireMotionValue(AutoMovieMotionHumanContactFreedom.residualAxes(undefined)) ===
          undefined &&
        requireMotionValue(AutoMovieMotionHumanContactFreedom.residualAxes({ type: "fixed" })) ===
          undefined &&
        requireMotionValue(AutoMovieMotionHumanContactFreedom.residualAxes(ball))!.length === 0, "residual directions are unit, square to each other and to every free axis");
    const slabAxis: AutoMovieMotionHumanContactFreedom.ITurnAxis =
      requireMotionValue(AutoMovieMotionHumanContactFreedom.turnAxis(slab))!;
    assert.ok(vclose(slabAxis.axis, face, 1e-12) &&
        slabAxis.start === undefined &&
        slabAxis.from === -20 &&
        slabAxis.to === 45 &&
        requireMotionValue(AutoMovieMotionHumanContactFreedom.turnAxis({
          type: "cylinder",
          axis: bar,
        }))!.from === -180 &&
        requireMotionValue(AutoMovieMotionHumanContactFreedom.turnAxis({ type: "fixed" })) ===
          undefined, "a slab's free axis carries its bounds, others turn the whole way");
    const mirror: ReturnType<
      typeof AutoMovieMotionHumanContactFreedom.prepareMirror
    > = AutoMovieMotionHumanContactFreedom.prepareMirror(
      ({ x, y, z }): IAutoMovieVector3 => ({ x: -x, y, z }),
    );
    assert.ok([...freedoms, ball, slide].every((f: IMirrorFixture): boolean =>
        sameFreedom(f, requireMotionValue(mirror(requireMotionValue(mirror(f))))),
      ), "mirroring a freedom twice is the identity");

    // 10. Determinism.
    const once: IAutoMovieQuaternion = holdHook(askeds[2]!, anyHand);
    holdHook(askeds[1]!, rolled);
    const twice: IAutoMovieQuaternion = holdHook(askeds[2]!, anyHand);
    assert.ok(Object.is(once.x, twice.x) &&
        Object.is(once.y, twice.y) &&
        Object.is(once.z, twice.z) &&
        Object.is(once.w, twice.w), "the same inputs give bitwise equal outputs");
  });
});
