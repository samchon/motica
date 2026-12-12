import assert from "node:assert/strict";
import { describe, test } from "vitest";
import {
  AutoMovieArchetypeArticulation,
  AutoMovieArchetypeBasketballHoop,
  AutoMovieArchetypeFrame,
  AutoMovieArchetypeGuitar,
  AutoMovieArchetypeUprightPiano,
} from "@automovie/archetypes";
import { nclose, vclose } from "@automovie/config";
import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineFilmTolerance,
  AutoMovieEngineMath,
  AutoMovieEnginePhysics,
  AutoMovieEngineQuaternion,
  AutoMovieEngineRigidTransform,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import { AutoMovieHumanCanonicalBody } from "@automovie/human";
import type {
  AutoMovieGripKind,
  AutoMovieHumanoidBone,
  AutoMovieHumanSide,
  IAutoMovieAffordance,
  IAutoMovieHumanCanonicalBody,
  IAutoMovieMotionError,
  IAutoMovieMotionEvent,
  IAutoMovieMotionFrameSample,
  IAutoMovieMotionFrameTarget,
  IAutoMovieMotionFrameTargetSite,
  IAutoMovieMotionFrameTargetWorld,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanDefault,
  IAutoMovieMotionHumanFoot,
  IAutoMovieMotionHumanGrip,
  IAutoMovieMotionHumanHand,
  IAutoMovieMotionHumanHandVoiceKeys,
  IAutoMovieMotionHumanPhases,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPrepared,
  IAutoMovieMotionHumanPreparedCurve,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionHumanProp,
  IAutoMovieMotionHumanPropReader,
  IAutoMovieMotionHumanSeated,
  IAutoMoviePhysicalShape,
  IAutoMoviePhysicalShapeBox,
  IAutoMoviePose,
  IAutoMovieQuaternion,
  IAutoMovieResolvedBone,
  IAutoMovieResolvedBones,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import {
  AutoMovieMotionHumanAuthoring,
  AutoMovieMotionHumanBase,
  AutoMovieMotionHumanBody,
  AutoMovieMotionHumanChain,
  AutoMovieMotionHumanDressing,
  AutoMovieMotionHumanEvaluator,
  AutoMovieMotionHumanFoot,
  AutoMovieMotionHumanGrip,
  AutoMovieMotionHumanHand,
  AutoMovieMotionHumanHandFrame,
  AutoMovieMotionHumanObject,
  AutoMovieMotionHumanPerformance,
  AutoMovieMotionHumanPhases,
  AutoMovieMotionHumanPosture,
} from "../index";
import { readHumanObjectArticulation } from "../internal/object-articulation/readHumanObjectArticulation";
import {
  spans as humanFingeringSpans,
} from "../internal/piano-playing/human-fingering/spans";
import { IDENTITY } from "../internal/reference-frames/IDENTITY";
import { ORIGIN } from "../internal/reference-frames/ORIGIN";
import { ZERO } from "../internal/reference-frames/ZERO";
import { motionHumanBody } from "../internal/test/human/motionHumanBody";
import {
  instrumentGuitarVoiceFixture,
} from "../internal/test/motions/authoring/instrumentGuitarVoiceFixture";
import {
  instrumentVoiceTimingFixture,
} from "../internal/test/motions/authoring/instrumentVoiceTimingFixture";
import {
  prepareGuitarChordGap,
} from "../internal/test/motions/authoring/prepareGuitarChordGap";
import {
  typingWitness,
} from "../internal/test/motions/authoring/typingWitness";
import { requireMotionValue } from "../internal/test/motions/requireMotionValue";
import { readMotionFinding } from "../internal/test/motions/readMotionFinding";
import { requireArchetypeFixture } from "../internal/test/requireArchetypeFixture";
import { humanFixtureBody } from "../internal/test/motions/humanFixtureBody";
import {
  motionActionContext,
} from "../internal/test/motions/motionActionContext";
import { preparedMotion } from "../internal/test/motions/preparedMotion";
import { testAffordance } from "../internal/test/motions/testAffordance";
import {
  MOTION_HUMAN_PEOPLE,
} from "../internal/test/people/MOTION_HUMAN_PEOPLE";

function checkedRefusal(result: Parameters<typeof readMotionFinding>[0]): readonly [string, string] {
  const finding: ReturnType<typeof readMotionFinding> = readMotionFinding(result);
  return [finding.kind, finding.axis];
}

/**
 * Close a hook grip at the contact second on the action clock.
 *
 * Scenarios:
 *
 * 1. A box that reaches the wrist at film contact retains the blocked
 *    index's 12 degree entry angle. The unobstructed hook reaches 45 degrees.
 * 2. The grip's events and defaults describe its closing and opening window.
 * 3. The digit blends from the entered base at 12 degrees and returns to it
 *    after release, passing through 28.5 degrees halfway along each ramp.
 * 4. A prop with no solid refuses on the target when preparing the part.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Names each configured angle, the two clocks, the track window and the refusal.
 * @evidence contracts/development/testing.md#behavioral-verification Calls public close, prepare and the evaluator with an isolated entry posture and a moving prop.
 * @evidence contracts/development/testing.md#independent-expectations The box encloses the posed wrist and digits at the authored film second, so the index cannot begin curling. The index closes first in a hook and reaches its upper limit in the clear case. Each minimum-jerk ramp passes halfway between that limit and the entered base.
 */
describe("hand close", () => {
  /** Read one clinical flexion angle from the evaluated posture. */
  function expectIndex(
    name: string,
    posture: IAutoMovieMotionHumanPosture,
    degrees: number,
  ): void {
    const angle: number | undefined = posture.joints.rightIndexProximal?.[0];
    assert.ok(angle !== undefined && nclose(angle, degrees, 1e-6), name);
  }

  test("Close a hook grip at the contact second on the action clock", async () => {
    const entryFlexion: number = 12;
    const limit: number = 45;
    const halfway: number = (entryFlexion + limit) / 2;
    const body: IAutoMovieMotionHumanBody = AutoMovieMotionHumanBody.narrow(
      await humanFixtureBody("m-average"),
      {
        rightIndexProximal: {
          flexion: { minimum: 0, maximum: limit },
          abduction: { minimum: 0, maximum: 0 },
          twist: { minimum: 0, maximum: 0 },
        },
      },
    );
    const posture: IAutoMovieMotionHumanPosture = {
      root: { x: 0, y: 0, z: 0 },
      yaw: 0,
      pitch: 0,
      roll: 0,
      joints: { rightIndexProximal: [entryFlexion, 0, 0] },
      limbs: {},
    };
    const beneath: IAutoMovieMotionHumanPosture = {
      ...posture,
      joints: { rightIndexProximal: [0, 0, 0] },
    };
    const offset: number = 4;
    const contact: number = 0.6;
    const hold: number = 0.5;
    const releaseDuration: number = 0.4;
    const release: number = contact + hold;
    const actionEnd: number = release + releaseDuration;
    const filmContact: number = offset + contact;
    const entry: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
      { offset, posture },
    );
    const phases: IAutoMovieMotionHumanPhases = requireMotionValue(AutoMovieMotionHumanPhases.of(
      entry,
      { approach: contact, hold, release: releaseDuration },
    ));
    const wrist: IAutoMovieVector3 =
      body.poseResolution.resolveMap(entry.entry.pose)[
        AutoMovieEngineBoneIndex.rightHand
      ]!.worldPosition;
    const identity: IAutoMovieQuaternion = { x: 0, y: 0, z: 0, w: 1 };
    const far: IAutoMovieRigidTransform = {
      position: { x: 10, y: wrist.y, z: wrist.z },
      rotation: identity,
    };
    const box: IAutoMovieMotionHumanProp = {
      subject: "box",
      frame: far,
      points: {
        face: {
          point: { x: 0.25, y: 0, z: 0 },
          normal: { x: 1, y: 0, z: 0 },
        },
      },
      shapes: [
        {
          id: "solid",
          kind: "box",
          material: "wood",
          halfExtents: { x: 0.25, y: 0.25, z: 0.25 },
          transform: { position: { x: 0, y: 0, z: 0 }, rotation: identity },
        },
      ],
    };

    /** Bind the isolated action's prop and compose its prepared digit tracks. */
    function prepare(prop: IAutoMovieMotionHumanProp): ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> {
      const context: IAutoMovieMotionHumanActionContext = motionActionContext(
        body,
        {},
        { offset, posture, props: [prop] },
      );
      return AutoMovieMotionHumanAuthoring.prepareResult(context, {
        phases,
        base: AutoMovieMotionHumanBase.entered(context, { phases }),
        parts: [
          AutoMovieMotionHumanHand.close(context, {
            phases,
            side: "right",
            grip: "hook",
            target: { type: "site", entity: "box", site: "face" },
            start: "contact",
            end: "release",
          }),
        ],
      });
    }

    const blocked: IAutoMovieMotionHumanPrepared = requireMotionValue(prepare({
      ...box,
      motion: (t: number): IAutoMovieRigidTransform => ({
        rotation: identity,
        position: { ...wrist, x: wrist.x + 8 * (t - filmContact) },
      }),
    }));
    const clear: IAutoMovieMotionHumanPrepared = requireMotionValue(prepare(box));
    const readBlocked: ReturnType<typeof AutoMovieMotionHumanEvaluator.prepareRead> =
      AutoMovieMotionHumanEvaluator.prepareRead(body, blocked);
    const readClear: ReturnType<typeof AutoMovieMotionHumanEvaluator.prepareRead> =
      AutoMovieMotionHumanEvaluator.prepareRead(body, clear);
    expectIndex(
      "box at film contact",
      readBlocked(contact, [], ["rightHand"], beneath),
      entryFlexion,
    );
    expectIndex(
      "unobstructed index reaches its limit",
      readClear(contact, [], ["rightHand"], beneath),
      limit,
    );

    const closure: number = 0.15;
    const opening: number = 0.2;
    const start: number = contact - closure;
    const end: number = release + opening;
    assert.ok(clear.tracks.some(
        (track) =>
          track.type === "joint" &&
          track.bone === "rightIndexProximal" &&
          nclose(track.start, start, 1e-9) &&
          nclose(track.end, end, 1e-9),
      ), "index track closes and opens over the configured window");
    assert.deepEqual(clear.defaults.map((use) => use.key), ["grip.closure", "grip.open"], "closure and opening defaults are recorded");
    const gripEvents: readonly IAutoMovieMotionEvent[] = clear.events.filter(
      (event) => event.name === "gripClosed" || event.name === "gripOpen",
    );
    assert.deepEqual(gripEvents.map((event) => event.name), ["gripClosed", "gripOpen"], "one event for each grip transition");
    assert.ok(nclose(gripEvents[0]!.time, contact, 1e-9) &&
        nclose(gripEvents[1]!.time, release, 1e-9), "grip events occur at the authored action seconds");
    expectIndex(
      "before closure",
      readClear(0, [], ["rightHand"], beneath),
      entryFlexion,
    );
    expectIndex(
      "halfway through closure",
      readClear(start + closure / 2, [], ["rightHand"], beneath),
      halfway,
    );
    expectIndex(
      "held at release",
      readClear(release, [], ["rightHand"], beneath),
      limit,
    );
    expectIndex(
      "halfway through opening",
      readClear(release + opening / 2, [], ["rightHand"], beneath),
      halfway,
    );
    expectIndex(
      "after opening",
      readClear((end + actionEnd) / 2, [], ["rightHand"], beneath),
      entryFlexion,
    );

    assert.deepEqual(checkedRefusal(prepare({ ...box, shapes: [] })), ["affordance", "target"], "a prop with no solid refuses on the target");
  });
});

/**
 * Keep adjacent digits clear when a prepared grip closes.
 *
 * Scenarios:
 *
 * 1. Both hands of two stored bodies close four grip kinds on a 30 mm box
 *    at the open index tip and a power grip on 24, 32 and 40 mm palm bars.
 * 2. Cross-digit collider distances stay nonnegative within one micrometre.
 * 3. Independently prepared grips on the 32 mm bar agree in angle.
 */
describe("hand closed", () => {
  const POSTURE: IAutoMovieMotionHumanPosture = {
    root: ZERO,
    yaw: 0,
    pitch: 0,
    roll: 0,
    joints: {},
    limbs: {},
  };

  const GRIPS: readonly AutoMovieGripKind[] = [
    "power",
    "lateral",
    "hook",
    "precision",
  ];

  const CLOSE_TIME: number = 0.6;

  const DIGIT: RegExp = /^(left|right)(Thumb|Index|Middle|Ring|Little)/;

  /** Prepare the action's closing tracks on a rigid target and read over rest. */
  function prepareGrip(
    body: IAutoMovieMotionHumanBody,
    side: AutoMovieHumanSide,
    grip: AutoMovieGripKind,
    target: IAutoMovieMotionHumanProp,
  ): (t: number) => IAutoMovieMotionHumanPosture {
    const context: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
      { posture: POSTURE, props: [target] },
    );
    const phases: IAutoMovieMotionHumanPhases = requireMotionValue(AutoMovieMotionHumanPhases.of(
      context,
      { approach: { type: "at", time: CLOSE_TIME }, hold: 0.5, release: 0.4 },
    ));
    const motion: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(
      context,
      {
        phases,
        base: AutoMovieMotionHumanBase.entered(context, { phases }),
        parts: [
          requireMotionValue(AutoMovieMotionHumanHand.close(context, {
            phases,
            side,
            grip,
            target: { type: "site", entity: target.subject, site: "face" },
            start: "contact",
            end: "release",
          })),
        ],
      },
    ));
    const read = AutoMovieMotionHumanEvaluator.prepareRead(body, motion);
    return (t: number): IAutoMovieMotionHumanPosture =>
      read(t, [], undefined, POSTURE);
  }

  /** Bind one test solid at its world frame. */
  function solid(
    position: IAutoMovieVector3,
    rotation: IAutoMovieQuaternion,
    shape: IAutoMoviePhysicalShape,
  ): IAutoMovieMotionHumanProp {
    return {
      subject: "solid",
      frame: { position, rotation },
      points: {},
      shapes: [shape],
    };
  }

  /** Bind the neutral collider frames and every cross-digit shape pair. */
  function prepareClearance(
    body: IAutoMovieMotionHumanBody,
    side: AutoMovieHumanSide,
  ): (bones: IAutoMovieResolvedBones) => number {
    const segments = body.colliders.segments.flatMap((segment) => {
      const match: RegExpExecArray | null = DIGIT.exec(segment.bone);
      if (match?.[1] !== side) return [];
      const index: number = AutoMovieEngineBoneIndex[segment.bone as AutoMovieHumanoidBone];
      return [
        {
          digit: match[2],
          shapes: segment.shapes,
          frame: (bones: IAutoMovieResolvedBones): IAutoMovieRigidTransform => {
            const bone = bones[index]!;
            return {
              position: AutoMovieEngineVector3.add(
                bone.worldPosition,
                AutoMovieEngineQuaternion.rotateVector(
                  bone.worldRotation,
                  segment.offset,
                ),
              ),
              rotation: AutoMovieEngineQuaternion.multiply(
                bone.worldRotation,
                segment.rotation,
              ),
            };
          },
        },
      ];
    });
    const pairs = segments.flatMap((a, i) =>
      segments.slice(i + 1).flatMap((b, j) =>
        a.digit === b.digit
          ? []
          : a.shapes.flatMap((shapeA) =>
              b.shapes.map((shapeB) => ({
                a: i,
                b: i + 1 + j,
                distance: AutoMovieEnginePhysics.preparePhysicalShapePairDistance(
                  shapeA,
                  shapeB,
                ),
              })),
            ),
      ),
    );
    assert.ok(pairs.length > 0, `${side} has cross-digit collider pairs`);
    return (bones: IAutoMovieResolvedBones): number => {
      const frames = segments.map((segment) => segment.frame(bones));
      return pairs.reduce(
        (minimum, pair) =>
          Math.min(minimum, pair.distance(frames[pair.a]!, frames[pair.b]!)),
        Infinity,
      );
    };
  }

  test("Keep adjacent digits clear when a prepared grip closes", async () => {
    const barTurn: IAutoMovieQuaternion =
      AutoMovieEngineQuaternion.prepareAxisAngle({ x: 1, y: 0, z: 0 })(90);
    for (const name of ["m-average", "f-small"] as const) {
      const body: IAutoMovieMotionHumanBody = await humanFixtureBody(name);
      const display = AutoMovieMotionHumanPosture.prepareDisplay(body);
      const pose = display(POSTURE);
      for (const side of ["left", "right"] as const) {
        const clearance = prepareClearance(body, side);
        const digits: readonly AutoMovieHumanoidBone[] = body.colliders.bones.filter(
          (bone) => DIGIT.exec(bone)?.[1] === side,
        );
        const tip = AutoMovieMotionHumanHandFrame.prepareOfPose(
          body, side, "indexTip",
        )(pose);
        const palm = AutoMovieMotionHumanHandFrame.prepareOfPose(
          body, side, "palm", "flat",
        )(pose);
        const box: IAutoMovieMotionHumanProp = solid(tip.point, IDENTITY, {
          id: "box",
          kind: "box",
          material: "wood",
          halfExtents: { x: 0.015, y: 0.015, z: 0.015 },
          transform: { position: ZERO, rotation: IDENTITY },
        });
        for (const grip of GRIPS) {
          const read = prepareGrip(body, side, grip, box);
          const closed: IAutoMovieMotionHumanPosture = read(CLOSE_TIME);
          assert.ok(clearance(body.colliderBones.map(display(closed))) >= -1e-6, `${name} ${side} ${grip} box clearance`);
        }
        for (const radius of [0.012, 0.016, 0.02]) {
          const bar: IAutoMovieMotionHumanProp = solid(
            AutoMovieEngineVector3.addScaled(palm.point, palm.normal, radius),
            barTurn,
            {
              id: "bar",
              kind: "capsule",
              material: "steel",
              radius,
              halfLength: 0.1,
              transform: { position: ZERO, rotation: IDENTITY },
            },
          );
          const read = prepareGrip(body, side, "power", bar);
          const closed: IAutoMovieMotionHumanPosture = read(CLOSE_TIME);
          assert.ok(clearance(body.colliderBones.map(display(closed))) >= -1e-6, `${name} ${side} ${radius * 2000} mm bar clearance`);
          if (radius === 0.016) {
            const replay = prepareGrip(body, side, "power", bar);
            const source: IAutoMovieMotionHumanPosture = read(0);
            const again: IAutoMovieMotionHumanPosture = replay(CLOSE_TIME);
            assert.ok(digits.some((bone) =>
                closed.joints[bone]?.some(
                  (angle, axis) => !nclose(angle, source.joints[bone]?.[axis] ?? 0, 1e-6),
                ),
              ), `${name} ${side} closure moves a digit from its source angles`);
            assert.ok(digits.every((bone) => {
                const angles = closed.joints[bone];
                const repeated = again.joints[bone];
                return angles === undefined
                  ? repeated === undefined
                  : repeated !== undefined &&
                      angles.every((angle, axis) =>
                        nclose(angle, repeated[axis]!, 1e-9),
                      );
              }), `${name} ${side} repeated closure angles`);
          }
        }
      }
    }
  });
});

/**
 * A hook grip wraps a thin round bar: the hoop's rim, the canonical hang.
 *
 * Scenarios, on the body sweep and an athlete, with a stock basketball hoop
 * whose rim metal is about 18 mm across:
 *
 * 1. `AutoMovieMotionHumanGrip.prepareAt` reads without a refusal when either
 *    hand hooks `rim`, `rimLeft` or `rimRight`.
 * 2. Every closing digit ends on or outside the bar: each gap is at least 0.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Names the bar, the grip kind, both hands and bodies and the gap identity.
 * @evidence contracts/development/testing.md#behavioral-verification Resolves the public grip owner on a stock archetype's affordances.
 * @evidence contracts/development/testing.md#independent-expectations The bar is thinner than the hand's span and the solid's boundary sets the lower gap bound at zero.
 */
describe("hand closed hook bar", () => {
  /*
   * A basketball player's build: a 1.93 m man at 11 % body fat, every other
   * body measure the survey's default for that stature and sex, as a
   * production casts one; the head is the average man's.
   */
  function athlete(): IAutoMovieMotionHumanBody {
    const prepared: IAutoMovieHumanCanonicalBody.IBody =
      AutoMovieHumanCanonicalBody.prepare(
        {
          body: { anatomy: { sex: "male", stature: 1930, bodyFatPercentage: 11 } },
          head: MOTION_HUMAN_PEOPLE["m-average"].params.head,
        },
        { mass: 92, id: "athlete" },
      );
    return AutoMovieMotionHumanBody.create(
      prepared.skeleton,
      prepared.profile,
      prepared.anthropometry,
    );
  }

  test("A hook grip wraps a thin round bar: the hoop's rim, the canonical hang", () => {
    const hoop: IAutoMovieMotionHumanProp = AutoMovieMotionHumanObject.prop(
      "hoop",
      requireArchetypeFixture(AutoMovieArchetypeBasketballHoop.create()),
      { at: { x: 0, y: 0, z: 0.9 }, yaw: 180 },
    );
    const bodies: (readonly [string, IAutoMovieMotionHumanBody])[] = [
      ...motionHumanBody.SWEEP.map(
        (name: motionHumanBody.Name): readonly [string, IAutoMovieMotionHumanBody] =>
          [name, motionHumanBody(name)],
      ),
      ["athlete", athlete()],
    ];
    for (const [name, body] of bodies) {
      const context: IAutoMovieMotionHumanActionContext = motionActionContext(
        body,
        {},
        { props: [hoop] },
      );
      for (const site of ["rim", "rimLeft", "rimRight"] as const)
        for (const side of ["left", "right"] as const) {
          const read: NonNullable<ReturnType<typeof AutoMovieMotionHumanGrip.prepareAt>["value"]> = requireMotionValue(AutoMovieMotionHumanGrip.prepareAt(context, {
            target: { type: "site", entity: "hoop", site },
            side,
            grip: "hook",
          }));
          const held: IAutoMovieMotionHumanGrip.IHeld = requireMotionValue(read(0));
          const gaps: (number | undefined)[] = Object.values(held.closure.gaps);
          assert.ok(gaps.some((gap) => gap !== undefined) &&
              gaps.every((gap) => (gap ?? 0) >= 0), `${name} ${side} hand on ${site}: every closing digit ends on or outside the bar`);
        }
    }
  });
});

/**
 * A digit pad follows a held hinge in the wrist frame with one timed drive.
 *
 * Scenarios:
 *
 * 1. The lever moves to 40 degrees, holds, and returns to rest. The digit goal
 *    claims only the holding hand and is independent of sample order.
 * 2. A site that rides no joint is refused as an affordance error.
 */
describe("hand drive held", () => {
  test("A digit pad follows a held hinge in the wrist frame with one timed drive", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const standing = motionActionContext(body, {}).entry.posture;
    const posture: IAutoMovieMotionHumanPosture = {
      ...standing,
      limbs: {},
      joints: {
        ...standing.joints,
        rightIndexProximal: [15, 0, 0],
        rightIndexIntermediate: [30, 0, 0],
        rightIndexDistal: [20, 0, 0],
      },
    };
    const display = AutoMovieMotionHumanPosture.prepareDisplay(body);
    const pose = display(posture);
    const bones: IAutoMovieResolvedBones = body.poseResolution.resolveMap(pose);
    const wrist = bones[AutoMovieEngineBoneIndex.rightHand]!;
    const proximal = bones[AutoMovieEngineBoneIndex.rightIndexProximal]!;
    const local = AutoMovieEngineRigidTransform.prepareLocalPoint({
      position: wrist.worldPosition,
      rotation: wrist.worldRotation,
    });
    const pad = AutoMovieMotionHumanHandFrame.prepareOfPose(
      body,
      "right",
      "indexPad",
    );
    const initial: IAutoMovieVector3 = pad(pose).point;
    // Put the lever's hinge on the index finger's proximal flexion axis.
    const axis: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
      proximal.worldRotation,
      { x: 0, y: 0, z: 1 },
    );
    const hinge = AutoMovieEngineMath.rotationBetween(
      { x: 0, y: 1, z: 0 },
      AutoMovieEngineQuaternion.rotateVector(
        AutoMovieEngineQuaternion.inverse(wrist.worldRotation),
        axis,
      ),
    );
    const prop: IAutoMovieMotionHumanProp = {
      subject: "tool",
      frame: {
        position: { x: 0, y: 0, z: 0 },
        rotation: AutoMovieEngineQuaternion.identity(),
      },
      points: {},
      affordances: [
        testAffordance("joint", "hinge", local(proximal.worldPosition), hinge, {
          travel: 40,
        }),
        testAffordance("lever", "button", local(initial), undefined, {
          rides: "joint",
        }),
        testAffordance("body", "handle", { x: 0, y: 0, z: 0 }),
      ],
    };
    const context: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
      {
        posture,
        props: [prop],
        holds: { right: "tool" },
        carried: { right: prop.frame },
      },
    );
    const phases: IAutoMovieMotionHumanPhases<string> =
      requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
        phases: [
          { name: "squeeze", length: 0.2, fixed: true },
          { name: "held", length: 0.5, fixed: true },
          { name: "release", length: 0.2, fixed: true },
        ],
      }));
    function drive(site: string): ReturnType<typeof AutoMovieMotionHumanHand.driveHeld> {
      return AutoMovieMotionHumanHand.driveHeld(context, {
        phases,
        prop: "tool",
        side: "right",
        by: { digit: "index", site },
        start: "start",
        time: "held",
        holdEnd: "release",
        end: "end",
      });
    }
    const part: IAutoMovieMotionHumanPreparedPart = requireMotionValue(drive("lever"));
    const [actuation] = part.drives;
    if (actuation === undefined) throw new Error("The held lever has no drive");
    const { times, degree, coefficients } = actuation.travel;
    assert.ok(part.drives.length === 1 && actuation.prop === prop.subject &&
        actuation.articulation === "joint" && actuation.travel.width === 1 &&
        times.length === 4 &&
        [[0, 0, 0], [0, 0.1, 20], [1, 0.5, 40], [2, 0.8, 20], [2, 0.9, 0]]
          .every(([segment, time, value]) => {
            const dt: number = time! - times[segment!]!;
            const first: number = segment! * (degree + 1);
            const travel: number = coefficients.slice(first, first + degree + 1)
              .reduce((sum, coefficient, power) => sum + coefficient * dt ** power, 0);
            return nclose(travel, value!, 1e-9);
          }), "the drive follows the lever window");
    assert.deepEqual(part.tracks.map((track) =>
      track.type === "joint" ? track.bone : track.type,
    ), [
      "rightIndexProximal", "rightIndexIntermediate", "rightIndexDistal",
    ], "writes only the index digit");
    const read = AutoMovieMotionHumanEvaluator.prepareRead(
      body,
      requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
        phases,
        base: preparedMotion.part(),
        parts: [part],
      })),
    );
    const at = (t: number): IAutoMovieVector3 =>
      pad(display(read(t, [], undefined, posture))).point;
    const turn = AutoMovieEngineQuaternion.prepareAxisAngle(axis);
    const expected: IAutoMovieVector3 = AutoMovieEngineVector3.add(
      proximal.worldPosition,
      AutoMovieEngineQuaternion.rotateVector(
        turn(40),
        AutoMovieEngineVector3.subtract(initial, proximal.worldPosition),
      ),
    );
    const closed: IAutoMovieVector3 = at(0.5);
    const contact: number = AutoMovieEngineFilmTolerance.SITE;
    assert.ok(vclose(at(0), initial, contact) && vclose(closed, expected, contact) &&
        AutoMovieEngineVector3.distance(closed, initial) > contact &&
        vclose(at(0.9 - 1e-6), initial, contact) &&
        vclose(at(0.5), closed, 1e-12), "the displayed pad follows the held lever and returns");
    assert.deepEqual(readMotionFinding(drive("body")).axis, "by.site", "a site that rides nothing refuses");
  });
});

/** Exercise the fixed zipper and button preparations. */
describe("hand fasten", () => {
  const X: IAutoMovieVector3 = { x: 1, y: 0, z: 0 };

  const UP: IAutoMovieVector3 = { x: 0, y: 1, z: 0 };

  const APPROACH: number = 1;

  const DONE: number = 2;

  const RETURNED: number = 3;

  const STROKE: number = 0.026;

  const WIDTH: number = 0.008;

  const FIXTURE: string = "fastener";

  /**
   * An oriented flat button passes through a fixed placket on its named faces.
   *
   * Scenarios:
   * 1. Both pads follow their own face of the box across the aperture.
   * 2. The box's side edges intrude by 1.75 mm at passage, and reversal
   *    withdraws the same material on the same stroke.
   * 3. Narrowing the slot by 1 mm refuses the 2.25 mm intrusion.
   *
   * @evidence contracts/development/common.md#meaningful-documentation State the faces, direction and boundary that the case checks.
   * @evidence contracts/development/testing.md#behavioral-verification Call Hand.fasten then read its drives, posed button and displayed pads through public entries.
   * @evidence contracts/development/testing.md#independent-expectations Use the box's authored half extents, the known slot width and closed-form stroke shares to derive the expectations.
   */
  async function checkFlatPlacket(): Promise<void> {
    const fixture: IFastenFixture = await fastenFixture();
    const axis: IAutoMovieVector3 = fixture.axis;
    const rotation: IAutoMovieResolvedBone["worldRotation"] = AutoMovieEngineMath.rotationBetween(
      UP,
      axis,
    );
    const through: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
      rotation,
      { x: 0, y: 0, z: 1 },
    );
    const available: number = AutoMovieEngineVector3.dot(
      AutoMovieEngineVector3.subtract(fixture.wrist.worldPosition, fixture.centre),
      axis,
    );
    const centre: IAutoMovieVector3 = shifted(
      fixture.centre,
      axis,
      Math.min(0, available - WIDTH),
    );
    const halfExtents: IAutoMovieVector3 = { x: 0.011, y: WIDTH / 2, z: 0.008 };
    const box: IAutoMoviePhysicalShapeBox = {
      id: "hardware",
      kind: "box",
      halfExtents,
      material: "button",
      transform: { position: centre, rotation },
    };
    const thumb: IAutoMovieAffordance = {
      ...site("face", "surface", shifted(centre, axis, halfExtents.y), axis, "slider"),
      materialPart: box.id,
    };
    const index: IAutoMovieAffordance = {
      ...site("reverse-face", "surface", shifted(centre, axis, -halfExtents.y), AutoMovieEngineVector3.scale(axis, -1), "slider"),
      materialPart: box.id,
    };
    const midplane: IAutoMovieVector3 = shifted(centre, through, STROKE / 2);
    const opening: IAutoMovieAffordance = {
      id: "slot",
      kind: "aperture",
      extent: null,
      materialPart: "placket",
      width: 2 * (halfExtents.x - 0.00175),
      height: 0.014,
      frame: {
        translation: shifted(midplane, axis, -0.007),
        rotation,
        scale: { x: 1, y: 1, z: 1 },
      },
    };
    const context: IAutoMovieMotionHumanActionContext = withFixture(
      fixture,
      [thumb, index, opening],
      0,
      [box],
      through,
    );
    const request: IAutoMovieMotionHumanHand.IFasten<Instant> = {
      ...fixture.request,
      fastener: {
        type: "button",
        button: target(thumb.id),
        opposite: target(index.id),
        opening: target(opening.id),
      },
    };
    const part: IAutoMovieMotionHumanPreparedPart = requireMotionValue(AutoMovieMotionHumanHand.fasten(
      context,
      request,
    ));
    const reverse: IAutoMovieMotionHumanPreparedPart = requireMotionValue(AutoMovieMotionHumanHand.fasten(
      withFixture(fixture, [thumb, index, opening], STROKE, [box], through),
      { ...request, direction: "open" },
    ));
    assert.deepEqual(part.contacts.map(({ support }) =>
        support.kind === "prop" ? support.point : undefined,
      ), [thumb.id, index.id], "contacts keep the distinct material site ids");
    const read: (t: number) => IAutoMoviePose = displayed(context, part);
    const thumbPad = AutoMovieMotionHumanHandFrame.prepareOfPose(
      context.body,
      "right",
      "thumbPad",
    );
    const indexPad = AutoMovieMotionHumanHandFrame.prepareOfPose(
      context.body,
      "right",
      "indexPad",
    );
    const material: IAutoMovieMotionHumanProp = context.prop(FIXTURE).prop;
    const slotPoint = AutoMovieEngineRigidTransform.prepareLocalPoint({
      position: opening.frame.translation,
      rotation,
    });
    for (const [time, share] of [
      [2, 1],
      [1.25, 53 / 512],
      [1.5, 0.5],
      [1, 0],
      [1.5, 0.5],
    ] as const) {
      const travel: number = driveAt(part.drives[0]!.travel, time);
      assert.ok(nclose(travel, STROKE * share, 1e-10) &&
          nclose(driveAt(reverse.drives[0]!.travel, time), STROKE * (1 - share), 1e-10), `both directions replay the stroke at ${time} s`);
      const shown: IAutoMoviePose = read(time);
      for (const [face, pad] of [
        [thumb, thumbPad],
        [index, indexPad],
      ] as const) {
        const moved: IAutoMovieVector3 = shifted(
          face.frame.translation,
          through,
          STROKE * share,
        );
        assert.ok(AutoMovieEngineVector3.distance(moved, pad(shown).point) <= AutoMovieEngineFilmTolerance.SITE, `the pad meets ${face.id} at ${time} s`);
      }
      const posed: IAutoMovieMotionHumanProp.ArticulationResult =
        readHumanObjectArticulation(material, { slider: travel });
      assert.ok(posed.success);
      const place: ReturnType<typeof AutoMovieEngineRigidTransform.preparePoint> = AutoMovieEngineRigidTransform.preparePoint(
        posed.value.shapes![0]!.transform,
      );
      for (const sign of [-1, 1] as const) {
        const edge: IAutoMovieVector3 = slotPoint(
          place({ x: sign * halfExtents.x, y: 0, z: 0 }),
        );
        assert.ok(nclose(edge.z, STROKE * (share - 0.5), 1e-10) &&
            nclose(sign * edge.x - opening.width! / 2, 0.00175, 1e-10) &&
            (time !== APPROACH && time !== DONE || Math.abs(edge.z) > halfExtents.z), `the ${sign} material edge passes the slot at ${time} s`);
      }
    }
    assert.deepEqual(refusal(
        AutoMovieMotionHumanHand.fasten(
          withFixture(
            fixture,
            [
              thumb,
              index,
              {
                ...opening,
                width: opening.width! - 0.001,
              },
            ],
            0,
            [box],
            through,
          ),
          request,
        ),
      ), ["affordance", "fastener.opening"], "a slot 1 mm narrower refuses the adjacent material penetration");
  }

  /**
   * A zipper's two pads stay on its opposed faces while the slider moves.
   *
   * Scenarios:
   *
   * 1. A partly drawn slider advances to an absolute travel at the prescribed
   *    speed profile. The displayed pads meet both moving faces.
   * 2. Out-of-order reads keep the same pad positions and final drive.
   * 3. Co-facing sites, travel just past the stop and coinciding phases refuse.
   */
  async function checkZipper(): Promise<void> {
    const fixture: IFastenFixture = await fastenFixture();
    const base: number = 0.01;
    const thumb: IAutoMovieAffordance = site(
      "thumb",
      "surface",
      shifted(fixture.centre, fixture.axis, WIDTH / 2),
      fixture.axis,
      "slider",
    );
    const index: IAutoMovieAffordance = site(
      "index",
      "surface",
      shifted(fixture.centre, fixture.axis, -WIDTH / 2),
      AutoMovieEngineVector3.scale(fixture.axis, -1),
      "slider",
    );
    const context: IAutoMovieMotionHumanActionContext = withFixture(
      fixture,
      [thumb, index],
      base,
    );
    const fastener: IAutoMovieMotionHumanHand.IFastener = {
      type: "zip",
      pull: [target("thumb"), target("index")],
      articulation: "slider",
      travel: STROKE,
    };
    const request: IAutoMovieMotionHumanHand.IFasten<Instant> = {
      ...fixture.request,
      fastener,
      direction: "open",
    };
    const part: IAutoMovieMotionHumanPreparedPart = requireMotionValue(AutoMovieMotionHumanHand.fasten(
      context,
      request,
    ));
    const read: (t: number) => IAutoMoviePose = displayed(context, part);
    const thumbPad = AutoMovieMotionHumanHandFrame.prepareOfPose(
      context.body,
      "right",
      "thumbPad",
    );
    const indexPad = AutoMovieMotionHumanHandFrame.prepareOfPose(
      context.body,
      "right",
      "indexPad",
    );
    const drive: IAutoMovieMotionHumanPreparedCurve = part.drives[0]!.travel;
    assert.ok(part.contacts.length === 2 &&
        part.contacts.every((contact) =>
          nclose(contact.start, 1 / 3) && nclose(contact.end, 2 / 3) &&
          contact.support.kind === "prop" && contact.support.carries === false,
        ), "two contacts share exactly the worked interval");
    assert.deepEqual(part.drives[0]!.articulation, "slider", "the drive belongs to the slider");
    assert.ok(part.events.length === 2 && part.events[0]!.name === "pinched" &&
        nclose(part.events[0]!.time, APPROACH) && part.events[1]!.name === "fastened" &&
        nclose(part.events[1]!.time, DONE), "pinched and fastened use the authored instants");
    const quarter: IAutoMovieVector3 = thumbPad(read(1.25)).point;
    for (const [time, share] of [
      [2, 1],
      [1.25, 53 / 512],
      [1, 0],
      [1.75, 459 / 512],
      [1.25, 53 / 512],
    ] as const) {
      const expected: number = base + (STROKE - base) * share;
      const shown: IAutoMoviePose = read(time);
      assert.ok(nclose(driveAt(drive, time), expected, 1e-10), `the degree-five stroke advances the slider at ${time} s`);
      for (const [pad, face, sign] of [
        [thumbPad, thumb, 1],
        [indexPad, index, -1],
      ] as const) {
        const surface: IAutoMovieMotionHumanHand.IFrame = pad(shown);
        const point: IAutoMovieVector3 = shifted(
          face.frame.translation,
          X,
          expected,
        );
        assert.ok(AutoMovieEngineVector3.distance(surface.point, point) <= AutoMovieEngineFilmTolerance.SITE &&
            AutoMovieEngineVector3.dot(surface.normal, fixture.axis) * sign < -0.98, `the ${face.id} pad meets its face at ${time} s`);
      }
    }
    assert.ok(vclose(thumbPad(read(1.25)).point, quarter), "the quarter-second pad position replays");
    assert.ok(nclose(driveAt(drive, RETURNED), STROKE), "the released slider stays at its end");
    const skewed: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
      AutoMovieEngineQuaternion.prepareAxisAngle(across(fixture.axis))(9),
      AutoMovieEngineVector3.scale(fixture.axis, -1),
    );
    const slanted: IAutoMovieAffordance = site(
      "index",
      "surface",
      index.frame.translation,
      skewed,
      "slider",
    );
    assert.deepEqual(refusal(
        AutoMovieMotionHumanHand.fasten(
          withFixture(fixture, [thumb, slanted], base),
          request,
        ),
      ), ["affordance", "fastener.pull"], "a 9 degree tilt fails the 0.99 opposing projection");
    assert.deepEqual(refusal(
        AutoMovieMotionHumanHand.fasten(context, {
          ...request,
          fastener: { ...fastener, travel: STROKE + 0.0001 },
        }),
      ), ["parameter", "fastener.travel"], "a travel just beyond the upper stop refuses");
    assert.deepEqual(refusal(
        AutoMovieMotionHumanHand.fasten(context, { ...request, time: "start" }),
      ), ["parameter", "at"], "the stroke must begin after the approach");
  }

  /**
   * A button's swept sphere crosses the aperture within the film bound.
   *
   * Scenarios:
   *
   * 1. The sphere goes from wholly behind to wholly in front of the aperture.
   *    At its midplane the worst overlap is 1.75 mm.
   * 2. The reversed drive returns the sphere through the same hole.
   * 3. A 2.25 mm overlap and a working face facing away from the hand refuse.
   */
  async function checkButton(): Promise<void> {
    const fixture: IFastenFixture = await fastenFixture();
    const axis: IAutoMovieVector3 = fixture.axis;
    const sliderAxis: IAutoMovieVector3 = across(axis);
    const available: number = AutoMovieEngineVector3.dot(
      AutoMovieEngineVector3.subtract(fixture.wrist.worldPosition, fixture.centre),
      axis,
    );
    const centreAtRest: IAutoMovieVector3 = shifted(
      fixture.centre,
      axis,
      Math.min(0, available - WIDTH),
    );
    const face: IAutoMovieAffordance = site(
      "face",
      "surface",
      shifted(centreAtRest, axis, WIDTH / 2),
      axis,
      "slider",
    );
    const opening: IAutoMovieAffordance = {
      ...site("opening", "circular-aperture", shifted(centreAtRest, sliderAxis, STROKE / 2), sliderAxis),
      radius: WIDTH / 2 - 0.00175,
    };
    const sphere: IAutoMoviePhysicalShape = {
      id: "hardware",
      kind: "sphere",
      radius: WIDTH / 2,
      material: "button",
      transform: {
        position: centreAtRest,
        rotation: AutoMovieEngineQuaternion.identity(),
      },
    };
    const context: IAutoMovieMotionHumanActionContext = withFixture(
      fixture,
      [face, opening],
      0,
      [sphere],
      sliderAxis,
    );
    const request: IAutoMovieMotionHumanHand.IFasten<Instant> = {
      ...fixture.request,
      fastener: {
        type: "button",
        button: target("face"),
        opening: target("opening"),
      },
    };
    const close: IAutoMovieMotionHumanPreparedCurve = requireMotionValue(AutoMovieMotionHumanHand.fasten(
      context,
      request,
    )).drives[0]!.travel;
    const openContext: IAutoMovieMotionHumanActionContext = withFixture(
      fixture,
      [face, opening],
      STROKE,
      [sphere],
      sliderAxis,
    );
    const open: IAutoMovieMotionHumanPreparedCurve = requireMotionValue(AutoMovieMotionHumanHand.fasten(
      openContext,
      { ...request, direction: "open" },
    )).drives[0]!.travel;
    const material: IAutoMovieMotionHumanProp = context.prop(FIXTURE).prop;
    for (const [time, share] of [
      [2, 1],
      [1.5, 0.5],
      [1, 0],
      [1.25, 53 / 512],
      [1.5, 0.5],
    ] as const) {
      const posed: IAutoMovieMotionHumanProp.ArticulationResult =
        readHumanObjectArticulation(material, { slider: driveAt(close, time) });
      assert.ok(posed.success);
      const centre: IAutoMovieVector3 = posed.value.shapes![0]!.transform.position;
      const plane: number = AutoMovieEngineVector3.dot(
        AutoMovieEngineVector3.subtract(centre, opening.frame.translation),
        sliderAxis,
      );
      assert.ok(nclose(plane, STROKE * (share - 0.5), 1e-10) &&
          nclose(driveAt(open, time), STROKE * (1 - share), 1e-10), `the material centre is on its independent quintic at ${time} s`);
      const section: number = Math.sqrt(
        Math.max(0, (WIDTH / 2) ** 2 - plane ** 2),
      );
      assert.ok(section - opening.radius! <= AutoMovieEngineFilmTolerance.RIGID, `the sphere clears the aperture at ${time} s`);
    }
    assert.deepEqual(refusal(
        AutoMovieMotionHumanHand.fasten(
          withFixture(
            fixture,
            [face, { ...opening, radius: opening.radius! - 0.0005 }],
            0,
            [sphere],
            sliderAxis,
          ),
          request,
        ),
      ), ["affordance", "fastener.opening"], "a further half millimetre of overlap refuses");
    const reversed: IAutoMovieVector3 = AutoMovieEngineVector3.scale(axis, -1);
    const away: IAutoMovieAffordance = site(
      "face",
      "surface",
      shifted(centreAtRest, reversed, WIDTH / 2),
      reversed,
      "slider",
    );
    assert.deepEqual(refusal(
        AutoMovieMotionHumanHand.fasten(
          withFixture(fixture, [away, opening], 0, [sphere], sliderAxis),
          request,
        ),
      ), ["affordance", "fastener.button"], "an outward face on the far side of the button refuses");
  }

  type Instant = "start" | "approach" | "pinch" | "release" | "end";

  interface IFastenFixture {
    context: IAutoMovieMotionHumanActionContext;
    request: Omit<IAutoMovieMotionHumanHand.IFasten<Instant>, "fastener">;
    centre: IAutoMovieVector3;
    axis: IAutoMovieVector3;
    wrist: IAutoMovieResolvedBone;
  }

  /** Stage the target near the pads of a bent arm's authored entry pose. */
  async function fastenFixture(): Promise<IFastenFixture> {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const posture: IAutoMovieMotionHumanPosture = {
      root: ZERO,
      yaw: 0,
      pitch: 0,
      roll: 0,
      limbs: {},
      joints: {
        rightUpperArm: [35, 22, 0],
        rightLowerArm: [75, 0, 0],
        rightIndexProximal: [60, 0, 0],
        rightIndexIntermediate: [70, 0, 0],
        rightIndexDistal: [30, 0, 0],
        rightThumbProximal: [30, 0, 0],
        rightThumbDistal: [25, 0, 0],
      },
    };
    const context: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
      { posture, offset: 4 },
    );
    const thumb: IAutoMovieMotionHumanHand.IFrame = AutoMovieMotionHumanHandFrame.prepareOfPose(body, "right", "thumbPad")(
      context.entry.pose,
    );
    const index: IAutoMovieMotionHumanHand.IFrame = AutoMovieMotionHumanHandFrame.prepareOfPose(body, "right", "indexPad")(
      context.entry.pose,
    );
    const phases: IAutoMovieMotionHumanPhases<Instant> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(
      context,
      {
        phases: [
          { name: "approach", length: APPROACH, fixed: true },
          { name: "pinch", length: DONE - APPROACH, fixed: true },
          { name: "release", length: RETURNED - DONE, fixed: true },
        ],
      },
    ));
    return {
      context,
      request: {
        phases,
        side: "right",
        start: "start",
        time: "pinch",
        holdEnd: "release",
        end: "end",
      },
      centre: shifted(
        index.point,
        AutoMovieEngineVector3.subtract(thumb.point, index.point),
        0.5,
      ),
      axis: AutoMovieEngineVector3.normalize(index.normal),
      wrist: body.poseResolution.prepareBones(["rightHand"]).map(context.entry.pose)[AutoMovieEngineBoneIndex.rightHand]!,
    };
  }

  /** A fixed prop whose material moves along model X with the slider. */
  function withFixture(
    fixture: IFastenFixture,
    sites: readonly IAutoMovieAffordance[],
    rest: number,
    shapes: readonly IAutoMoviePhysicalShape[] = [],
    axis: IAutoMovieVector3 = X,
  ): IAutoMovieMotionHumanActionContext {
    const restSlider: IAutoMovieAffordance = site("slider", "slider", ZERO, UP);
    const slider: IAutoMovieAffordance = {
      ...restSlider,
      frame: {
        ...restSlider.frame,
        rotation: AutoMovieEngineMath.rotationBetween(X, axis),
      },
      parts: ["hardware"],
      travel: STROKE,
    };
    const affordances: readonly IAutoMovieAffordance[] = [slider, ...sites];
    const prop: IAutoMovieMotionHumanProp = {
      subject: FIXTURE,
      frame: { position: ZERO, rotation: AutoMovieEngineQuaternion.identity() },
      points: {},
      fixed: true,
      affordances,
      shapes,
      articulate: (state: Readonly<Record<string, number>>): IAutoMovieMotionHumanProp.IPosed => ({
        affordances: affordances.map(
          (affordance: IAutoMovieAffordance): IAutoMovieAffordance =>
            affordance.rides === "slider"
              ? {
                  ...affordance,
                  frame: {
                    ...affordance.frame,
                    translation: shifted(
                      affordance.frame.translation,
                      axis,
                      state.slider ?? 0,
                    ),
                  },
                }
              : affordance,
        ),
        shapes: shapes.map(
          (shape: IAutoMoviePhysicalShape): IAutoMoviePhysicalShape => ({
            ...shape,
            transform: {
              ...shape.transform,
              position: shifted(shape.transform.position, axis, state.slider ?? 0),
            },
          }),
        ),
      }),
    };
    return {
      ...fixture.context,
      prop: () => ({
        prop,
        frame: () => prop.frame,
        state: () => ({ slider: rest }),
      }),
    };
  }

  /** Evaluate the drive's public scalar polynomial independently of the evaluator. */
  function driveAt(curve: IAutoMovieMotionHumanPreparedCurve, time: number): number {
    const seconds: number = Math.max(
      0,
      Math.min(time - curve.times[0]!, curve.times[1]! - curve.times[0]!),
    );
    return curve.coefficients.reduce(
      (sum: number, value: number, degree: number): number => sum + value * seconds ** degree,
      0,
    );
  }

  /** Evaluate the part on the same displayed entry used to place the test prop. */
  function displayed(context: IAutoMovieMotionHumanActionContext, part: IAutoMovieMotionHumanPreparedPart): (t: number) => IAutoMoviePose {
    const read: ReturnType<typeof AutoMovieMotionHumanEvaluator.prepareRead> =
      AutoMovieMotionHumanEvaluator.prepareRead(context.body, {
        ...part,
        end: RETURNED,
        interrupts: {},
      });
    const display: ReturnType<typeof AutoMovieMotionHumanPosture.prepareDisplay> =
      AutoMovieMotionHumanPosture.prepareDisplay(
        context.body,
        context.entry.pose,
      );
    return (t: number): IAutoMoviePose => display(
      read(t, [], undefined, context.entry.posture),
    );
  }

  function site(
    id: string, kind: IAutoMovieAffordance["kind"], translation: IAutoMovieVector3, normal: IAutoMovieVector3, rides?: string,
  ): IAutoMovieAffordance {
    return {
      id,
      kind,
      extent: null,
      frame: {
        translation,
        rotation: AutoMovieEngineMath.rotationBetween(UP, normal),
        scale: { x: 1, y: 1, z: 1 },
      },
      ...(rides === undefined ? {} : { rides }),
    };
  }

  function shifted(point: IAutoMovieVector3, axis: IAutoMovieVector3, distance: number): IAutoMovieVector3 {
    return AutoMovieEngineVector3.addScaled(point, axis, distance);
  }

  function across(axis: IAutoMovieVector3): IAutoMovieVector3 {
    return AutoMovieEngineQuaternion.rotateVector(
      AutoMovieEngineMath.rotationBetween(UP, axis),
      X,
    );
  }

  function target(site: string): IAutoMovieMotionFrameTargetSite {
    return { type: "site", entity: FIXTURE, site };
  }

  function refusal(result: Parameters<typeof readMotionFinding>[0]): readonly [string, string] {
    const { kind, axis } = readMotionFinding(result);
    return [kind, axis];
  }

  test("Exercise the fixed zipper and button preparations", async () => {
    await checkZipper();
    await checkButton();
    await checkFlatPlacket();
  });
});

/**
 * A hinge turns both faces and the button collider during a slider stroke.
 *
 * Scenarios:
 * 1. Closing and opening advance two independent coordinates on one clock,
 *    reaching and holding the exact stops without exceeding either range.
 * 2. Both pads stay on their moving material faces at shuffled instants.
 * 3. The ends and centre clear a smaller slot whose edge is crossed earlier.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Names the two coordinates, pad contact and interior aperture violation.
 * @evidence contracts/development/testing.md#behavioral-verification Places Hand.fasten in a performance and reads its held articulation states, displayed pads and driven material sites.
 * @evidence contracts/development/testing.md#independent-expectations The quintic shares and the local face line give independent travel and clearance expectations.
 */
describe("hand fasten turning button", () => {
  function site(id: string, kind: IAutoMovieAffordance["kind"], translation: IAutoMovieVector3, rotation: IAutoMovieRigidTransform["rotation"]): IAutoMovieAffordance {
    return {
      id,
      kind,
      extent: null,
      frame: { translation, rotation, scale: SCALE },
    };
  }

  function target(site: string): IAutoMovieMotionFrameTargetSite {
    return { type: "site", entity: SUBJECT, site };
  }

  const SUBJECT: string = "turning-button";

  const ANGLE: number = 18;

  const STROKE: number = 0.026;

  const UP: IAutoMovieVector3 = { x: 0, y: 1, z: 0 };

  const X: IAutoMovieVector3 = { x: 1, y: 0, z: 0 };

  const SCALE: IAutoMovieVector3 = { x: 1, y: 1, z: 1 };

  test("A hinge turns both faces and the button collider during a slider stroke", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const entry = motionActionContext(
      body,
      {},
      {
        offset: 4,
        posture: {
          root: ZERO,
          yaw: 0,
          pitch: 0,
          roll: 0,
          limbs: {},
          joints: {
            rightUpperArm: [35, 22, 0],
            rightLowerArm: [75, 0, 0],
            rightIndexProximal: [60, 0, 0],
            rightIndexIntermediate: [70, 0, 0],
            rightIndexDistal: [30, 0, 0],
            rightThumbProximal: [30, 0, 0],
            rightThumbDistal: [25, 0, 0],
          },
        },
      },
    );
    const thumbPad = AutoMovieMotionHumanHandFrame.prepareOfPose(
      body,
      "right",
      "thumbPad",
    );
    const indexPad = AutoMovieMotionHumanHandFrame.prepareOfPose(
      body,
      "right",
      "indexPad",
    );
    const thumb: IAutoMovieVector3 = thumbPad(entry.entry.pose).point;
    const index: IAutoMovieMotionHumanHand.IFrame = indexPad(entry.entry.pose);
    const middle: IAutoMovieVector3 = AutoMovieEngineVector3.prepareLerp(thumb, index.point)(
      0.5,
    );
    const normal: IAutoMovieVector3 = AutoMovieEngineVector3.normalize(
      index.normal,
    );
    const rotation = AutoMovieEngineMath.rotationBetween(UP, normal);
    const through: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
      rotation,
      { x: 0, y: 0, z: 1 },
    );
    const wrist = body.poseResolution.prepareBones(["rightHand"]).map(
      entry.entry.pose,
    )[AutoMovieEngineBoneIndex.rightHand]!;
    const room: number = AutoMovieEngineVector3.dot(
      AutoMovieEngineVector3.subtract(wrist.worldPosition, middle),
      normal,
    );
    const centre: IAutoMovieVector3 = AutoMovieEngineVector3.addScaled(
      middle,
      normal,
      Math.min(0, room - 0.01),
    );
    const box: IAutoMoviePhysicalShapeBox = {
      id: "box",
      kind: "box",
      material: "button",
      halfExtents: { x: 0.011, y: 0.004, z: 0.008 },
      transform: { position: centre, rotation },
    };
    const phases: IAutoMovieMotionHumanPhases<"start" | "end" | "approach" | "pinch" | "release"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(entry, {
      phases: [
        { name: "approach", length: 1, fixed: true },
        { name: "pinch", length: 1, fixed: true },
        { name: "release", length: 1, fixed: true },
      ],
    }));
    const request = {
      phases,
      side: "right",
      start: "start",
      time: "pinch",
      holdEnd: "release",
      end: "end",
      fastener: {
        type: "button",
        button: target("thumb"),
        opposite: target("index"),
        opening: target("opening"),
        turn: { hinge: "turn", open: -ANGLE, closed: ANGLE },
      },
    } as const;

    function fixture(height: number, opened: boolean): IAutoMovieMotionHumanActionContext {
      const across: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
        rotation,
        X,
      );
      const slider: IAutoMovieAffordance = {
        ...site("slide", "slider", centre, AutoMovieEngineMath.rotationBetween(X, through)),
        travel: STROKE,
      };
      const turn: IAutoMovieAffordance = {
        ...site("turn", "hinge", centre, AutoMovieEngineMath.rotationBetween(UP, across)),
        travel: ANGLE,
        reverse: ANGLE,
        rides: slider.id,
        parts: [box.id],
      };
      const first: IAutoMovieAffordance = {
        ...site("thumb", "surface", AutoMovieEngineVector3.addScaled(centre, normal, box.halfExtents.y), rotation),
        rides: turn.id,
        materialPart: box.id,
      };
      const other: IAutoMovieAffordance = {
        ...site("index", "surface", AutoMovieEngineVector3.addScaled(centre, normal, -box.halfExtents.y),
          AutoMovieEngineMath.rotationBetween(UP, AutoMovieEngineVector3.scale(normal, -1))),
        rides: turn.id, materialPart: box.id,
      };
      const opening: IAutoMovieAffordance = {
        ...site("opening", "aperture", AutoMovieEngineVector3.addScaled(
          AutoMovieEngineVector3.addScaled(centre, through, STROKE / 2), normal, -height / 2,
        ), rotation),
        width: 0.024, height, materialPart: "placket",
      };
      const affordances: readonly IAutoMovieAffordance[] = [
        slider,
        turn,
        first,
        other,
        opening,
      ];
      const project = AutoMovieArchetypeArticulation.prepare(SUBJECT, {
        parts: [],
        affordances: [...affordances],
      });
      const prop: IAutoMovieMotionHumanProp = {
        subject: SUBJECT,
        frame: ORIGIN,
        points: {},
        fixed: true,
        affordances,
        shapes: [box],
        articulate: (state): IAutoMovieMotionHumanProp.IPosed => {
          const posed = requireArchetypeFixture(project(new Map(Object.entries(state))));
          const moved = AutoMovieArchetypeFrame.move(posed.motion(turn), {
            ...box.transform,
            translation: centre,
            scale: SCALE,
          });
          return {
            affordances: affordances.map(
              (face): IAutoMovieAffordance => ({
                ...face,
                frame: posed.frame(face.id)!,
              }),
            ),
            shapes: [
              {
                ...box,
                transform: {
                  position: moved.translation,
                  rotation: moved.rotation,
                },
              },
            ],
          };
        },
      };
      return {
        ...entry,
        prop: () => ({
          prop,
          frame: () => ORIGIN,
          state: () =>
            opened ? { slide: 0, turn: -ANGLE } : { slide: STROKE, turn: ANGLE },
        }),
      };
    }

    const context: IAutoMovieMotionHumanActionContext = fixture(0.014, true);
    const close: IAutoMovieMotionHumanPreparedPart = requireMotionValue(AutoMovieMotionHumanHand.fasten(
      context,
      request,
    ));
    const closed: IAutoMovieMotionHumanActionContext = fixture(0.014, false);
    const open: IAutoMovieMotionHumanPreparedPart = requireMotionValue(AutoMovieMotionHumanHand.fasten(
      closed,
      { ...request, direction: "open" },
    ));
    assert.deepEqual(
      close.drives.map(({ articulation }) => articulation),
      ["slide", "turn"],
    );
    assert.deepEqual(
      close.inputs.map(({ target: site }) => site),
      [target("thumb")],
    );
    function place(
      context: IAutoMovieMotionHumanActionContext,
      part: IAutoMovieMotionHumanPreparedPart,
    ): AutoMovieMotionHumanPerformance {
      const motion: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(
        context,
        {
          phases,
          base: AutoMovieMotionHumanBase.entered(context, { phases }),
          parts: [part],
        },
      ));
      return new AutoMovieMotionHumanPerformance({
        seed: "turning button",
        performers: [{
          subject: "wearer", body, at: ZERO, yaw: 0,
          proficiency: { type: "level", level: "trained" },
        }],
        props: [context.prop(SUBJECT).prop],
        composition: AutoMovieMotionHumanChain.subject("wearer").play({
          name: "fasten", params: {}, reads: [SUBJECT], template: () => motion,
        }).node,
      });
    }
    const closing: AutoMovieMotionHumanPerformance = place(context, close);
    const opening: AutoMovieMotionHumanPerformance = place(closed, open);
    const closeState: (time: number) => Record<string, number> = closing.state(
      SUBJECT,
    );
    const openState: (time: number) => Record<string, number> = opening.state(
      SUBJECT,
    );
    const material: IAutoMovieMotionHumanProp = context.prop(SUBJECT).prop;
    const thumbFace: ReturnType<AutoMovieMotionHumanPerformance["site"]> = closing.site(
      SUBJECT,
      "thumb",
    );
    const indexFace: ReturnType<AutoMovieMotionHumanPerformance["site"]> = closing.site(
      SUBJECT,
      "index",
    );
    const pose: (time: number) => IAutoMoviePose = closing.pose("wearer");
    for (const [time, share] of [
      [2, 1],
      [1.25, 53 / 512],
      [1.5, 0.5],
      [1, 0],
      [1.75, 459 / 512],
      [2 - Number.EPSILON, 1],
      [2.25, 1],
      [1.25, 53 / 512],
    ] as const) {
      const shownTravel: Record<string, number> = closeState(time);
      const { slide: travel, turn: angle } = shownTravel;
      const { slide: reversed, turn: turned } = openState(time);
      assert.ok(
        travel! >= 0 && travel! <= STROKE && Math.abs(angle!) <= ANGLE,
        `closing left its articulation range at ${time}s: ${travel}m, ${angle}°`,
      );
      assert.ok(
        reversed! >= 0 && reversed! <= STROKE && Math.abs(turned!) <= ANGLE,
        `opening left its articulation range at ${time}s: ${reversed}m, ${turned}°`,
      );
      if (time === 1 || time >= 2) {
        assert.equal(travel, STROKE * share);
        assert.equal(angle, ANGLE * (2 * share - 1));
        assert.ok(
          reversed === STROKE * (1 - share),
          `opening slider stop at ${time}s: ${reversed}`,
        );
        assert.equal(turned, ANGLE * (1 - 2 * share));
      } else {
        assert.ok(nclose(travel!, STROKE * share, 1e-10));
        assert.ok(nclose(angle!, ANGLE * (2 * share - 1), 1e-10));
        assert.ok(nclose(reversed!, STROKE * (1 - share), 1e-10));
        assert.ok(nclose(turned!, ANGLE * (1 - 2 * share), 1e-10));
      }
      const posed: IAutoMovieMotionHumanProp.ArticulationResult =
        readHumanObjectArticulation(material, shownTravel);
      assert.ok(posed.success);
      if (time <= 2) {
        const shown: IAutoMoviePose = pose(time);
        assert.ok(
          vclose(
            thumbPad(shown).point,
            requireMotionValue(thumbFace(time)).position,
            AutoMovieEngineFilmTolerance.SITE,
          ),
        );
        assert.ok(
          vclose(
            indexPad(shown).point,
            requireMotionValue(indexFace(time)).position,
            AutoMovieEngineFilmTolerance.SITE,
          ),
        );
      }
      const expected: IAutoMovieVector3 = AutoMovieEngineVector3.addScaled(
        centre,
        through,
        STROKE * share,
      );
      assert.ok(vclose(posed.value.shapes![0]!.transform.position, expected, 1e-9));
    }

    // At share 1/4 the box centre is 6.5 mm behind the plane. On its top
    // face, sawed through the plane at that instant, y = h cos(a) - z sin(a).
    const angle: number = -ANGLE * Math.PI / 360;
    const z: number = (STROKE / 4 - box.halfExtents.y * Math.sin(angle)) / Math.cos(angle);
    const y: number = box.halfExtents.y * Math.cos(angle) - z * Math.sin(angle);
    assert.ok(
      Math.abs(z) < box.halfExtents.z && y - 0.003 > AutoMovieEngineFilmTolerance.RIGID,
    );
    assert.ok(box.halfExtents.y - 0.003 < AutoMovieEngineFilmTolerance.RIGID);
    const refusal = readMotionFinding(
      AutoMovieMotionHumanHand.fasten(fixture(0.006, true), request),
    );
    assert.equal(refusal.kind, "affordance");
    assert.equal(refusal.axis, "fastener.opening");
  });
});

/**
 * `AutoMovieMotionHumanHand.fingering` chooses the least-difficulty fingering
 * of Parncutt et al. (1997) for a piano line.
 *
 * Scenarios:
 *
 * 1. The span rules reproduce the paper's Table 2, cell for cell, on a sample
 *    of its finger pairs and intervals, and leave an interval past MaxPrac
 *    unplayable.
 * 2. The right hand's ascending C major scale from C4 is fingered
 *    1-2-3-1-2-3-4-5, the standard fingering the model is built to predict.
 * 3. The left hand on a line mirrored about D4 (the keyboard's axis of
 *    symmetry, which keeps each key's colour) takes the right hand's
 *    fingers.
 * 4. A single white note takes the thumb, the smallest finger of equal
 *    difficulty.
 * 5. A note with no pitch refuses on its `pitch`; a 30-semitone leap refuses
 *    on `notes` at its first note.
 * 6. A QWERTY sample takes touch typing's fingers: each home-row
 *    key its own finger at rest, `t`, `b` and `g` the left index, `y`, `n`
 *    and `m` the right index, `6` the right index above `y`, `q` and `z` the
 *    left little finger, the space bar the right thumb; every assignment
 *    names its hand and its finger's home key. "the quick brown fox" returns
 *    ordered assignments for both hands. An upper-case key refuses on its
 *    indexed `key`.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Names the table identity, the scale, the mirror, the single note, the touch-typing map and the three refusals.
 * @evidence contracts/development/testing.md#behavioral-verification Calls the public owner and the solver's span rules on stated pitches and keys.
 * @evidence contracts/development/testing.md#independent-expectations Table 2's cells are the paper's printed sums of the Stretch, Small-Span and Large-Span rules; the C major scale's 1-2-3-1-2-3-4-5 is the textbook right-hand fingering; the keyboard's black and white pattern is symmetric about D, so a mirrored line is the same line for the other hand; the typed fingers are the touch-typing chart's columns, written out by hand per key.
 */
describe("hand fingering", () => {
  /* The refusal's structured feedback to the author. */
  function refusal(
    result: ReturnType<typeof AutoMovieMotionHumanHand.fingering>,
  ): Pick<
    IAutoMovieMotionError,
    "kind" | "axis" | "value" | "feasible" | "reason" | "fix"
  > {
    assert.equal(result.success, false);
    assert.equal(result.value, null);
    const refused: IAutoMovieMotionError = readMotionFinding(result);
    const { kind, axis, value, feasible, reason, fix } = refused;
    return { kind, axis, value, feasible, reason, fix };
  }

  const TIPS: readonly IAutoMovieMotionHumanHand.DigitSurface[] = [
    "thumbTip",
    "indexTip",
    "middleTip",
    "ringTip",
    "littleTip",
  ];

  test("`AutoMovieMotionHumanHand.fingering` chooses the least-difficulty fingering of Parncutt et al", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const context: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
    );
    // Table 2: [first finger, second finger, interval, printed difficulty].
    const cells: readonly (readonly [number, number, number, number])[] = [
      [1, 2, -5, 10],
      [1, 2, 1, 0],
      [1, 2, 9, 6],
      [1, 3, -4, 11],
      [1, 3, 1, 2],
      [1, 4, -3, 12],
      [1, 5, 15, 9],
      [1, 5, 1, 6],
      [2, 3, 3, 2],
      [2, 4, 7, 10],
      [2, 4, 1, 4],
      [2, 5, 2, 6],
      [2, 5, 10, 12],
      [3, 4, 4, 8],
      [3, 5, 7, 10],
      [4, 5, 5, 10],
    ];
    for (const [f, g, interval, points] of cells)
      assert.deepEqual(humanFingeringSpans(f, g, interval), points, `Table 2: ${f}-${g} over ${interval} semitones`);
    assert.ok(humanFingeringSpans(1, 2, 11) === Infinity &&
        humanFingeringSpans(3, 4, 5) === Infinity, "an interval past MaxPrac is unplayable");

    function piano(
      side: "left" | "right",
      pitches: readonly number[],
    ): ReturnType<typeof AutoMovieMotionHumanHand.fingering> {
      return AutoMovieMotionHumanHand.fingering(context, {
        type: "piano",
        side,
        notes: pitches.map(
          (pitch: number, i: number): IAutoMovieMotionHumanHand.INote => ({
            target: { type: "world", transform: ORIGIN },
            time: i * 0.25,
            pitch,
          }),
        ),
      });
    }
    function fingers(side: "left" | "right", pitches: readonly number[]): number[] {
      return requireMotionValue(piano(side, pitches)).map(
        (a: IAutoMovieMotionHumanHand.IAssignment): number =>
          TIPS.indexOf(a.digit) + 1,
      );
    }
    const scale: readonly number[] = [60, 62, 64, 65, 67, 69, 71, 72];
    assert.deepEqual(fingers("right", scale), [1, 2, 3, 1, 2, 3, 4, 5], "the right hand's C major scale");
    const line: readonly number[] = [60, 64, 62, 67, 65, 69, 70, 72, 67];
    assert.deepEqual(fingers(
        "left",
        line.map((p: number): number => 2 * 62 - p),
      ), fingers("right", line), "the left hand on the mirrored line takes the right hand's fingers");
    assert.deepEqual(fingers("right", [60]), [1], "a single white note takes the thumb");

    assert.deepEqual(refusal(
          AutoMovieMotionHumanHand.fingering(context, {
            type: "piano",
            side: "right",
            notes: [
              {
                target: { type: "world", transform: ORIGIN },
                time: 0,
                pitch: 60,
              },
              { target: { type: "world", transform: ORIGIN }, time: 0.25 },
            ],
          }),
      ), {
        kind: "parameter",
        axis: "notes[1].pitch",
        value: 1,
        feasible: null,
        reason:
          "a fingering is chosen from the notes' pitches, and this note has none",
        fix: "give every note its MIDI pitch",
      }, "a note with no pitch refuses on its pitch");
    assert.deepEqual(refusal(piano("right", [60, 62, 92])), {
        kind: "parameter",
        axis: "notes",
        value: 1,
        feasible: null,
        reason:
          "no two fingers of one hand span the leap from note 1 to note 2 without moving the hand",
        fix: "split the passage at the leap and finger each part with its own call",
      }, "a 30-semitone leap refuses on the notes");

    function typed(
      text: string,
    ): ReturnType<typeof AutoMovieMotionHumanHand.fingering> {
      return AutoMovieMotionHumanHand.fingering(context, {
        type: "typing",
        keystrokes: [...text].map(
          (key: string): IAutoMovieMotionHumanHand.IKeystroke => ({
            key,
            time: "type",
          }),
        ),
      });
    }
    // The chart, by hand: [key, side, digit, home].
    const chart: readonly (readonly [
      string,
      "left" | "right",
      IAutoMovieMotionHumanHand.DigitSurface,
      string,
    ])[] = [
      ["a", "left", "littleTip", "a"],
      ["s", "left", "ringTip", "s"],
      ["d", "left", "middleTip", "d"],
      ["f", "left", "indexTip", "f"],
      ["j", "right", "indexTip", "j"],
      ["k", "right", "middleTip", "k"],
      ["l", "right", "ringTip", "l"],
      [";", "right", "littleTip", ";"],
      ["t", "left", "indexTip", "f"],
      ["g", "left", "indexTip", "f"],
      ["b", "left", "indexTip", "f"],
      ["y", "right", "indexTip", "j"],
      ["n", "right", "indexTip", "j"],
      ["m", "right", "indexTip", "j"],
      ["6", "right", "indexTip", "j"],
      ["q", "left", "littleTip", "a"],
      ["z", "left", "littleTip", "a"],
      ["p", "right", "littleTip", ";"],
      ["'", "right", "littleTip", ";"],
      [",", "right", "middleTip", "k"],
      [" ", "right", "thumbTip", " "],
    ];
    const keys: string = chart.map(([key]): string => key).join("");
    assert.deepEqual(requireMotionValue(typed(keys)).map(
        (a: IAutoMovieMotionHumanHand.IAssignment) =>
          [a.note, a.side, a.digit, a.home] as const,
      ), chart.map(
        ([, side, digit, home], note: number) =>
          [note, side, digit, home] as const,
      ), "every key takes touch typing's hand, finger and home");
    const sentence: readonly IAutoMovieMotionHumanHand.IAssignment[] = requireMotionValue(typed(
      "the quick brown fox",
    ));
    assert.deepEqual(sentence.map((a: IAutoMovieMotionHumanHand.IAssignment): number => a.note), Array.from({ length: 19 }, (_: unknown, i: number): number => i), "a sentence is fingered key by key, in order");
    assert.ok(sentence.some(
        (a: IAutoMovieMotionHumanHand.IAssignment): boolean => a.side === "left",
      ) &&
        sentence.some(
          (a: IAutoMovieMotionHumanHand.IAssignment): boolean =>
            a.side === "right",
        ), "typing uses both hands");
    assert.deepEqual(refusal(typed("aB")), {
        kind: "parameter",
        axis: "keystrokes[1].key",
        value: "B",
        feasible: null,
        reason:
          "the key is not one lower-case character printed on a US QWERTY key, nor the space bar",
        fix: 'name the unshifted key, one lower-case character, or " " for the space bar',
      }, "an upper-case key refuses on its key");
  });
});

/**
 * Check the instrument score, fingering and displayed hand contacts.
 *
 * Scenarios:
 * 1. Score measurement assigns notes to hands, digits, strings and frets.
 * 2. Piano playback matches the fingertip, key drive and contact to the score clock.
 * 3. Site fingering keeps each hand's assignments and rejects an unavailable digit.
 * 4. Harp and guitar contacts follow their open and fretted string positions.
 * 5. A chord reaches two separate targets while keeping the digits clear.
 */
describe("hand instrument", () => {
  type Instant = "start" | "approach" | "beat" | "lift" | "back" | "end";

  /**
   * Measure the pitches, assignment constraints and score duration.
   *
   * Scenarios:
   *
   * 1. A simultaneous pair of keys retains the authored hand and pad, and an
   *    overlapping note receives its own digit.
   * 2. An open-string score binds the MIDI site. Shared guitar pitches select
   *    distinct strings, including fret zero with no stopping digit.
   * 3. A missing site, an unavailable simultaneous digit and a pitch outside
   *    the fretted tuning return typed failures.
   *
   */
  async function checkScoreMeasurement(): Promise<void> {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const context: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
      {
        posture: REST,
        props: [
          instrument([
            site("key60", ZERO, "button"),
            site("key64", ZERO, "button"),
            site("string69", ZERO, "bar"),
            site("bass", ZERO, "bar"),
            site("treble", ZERO, "bar"),
          ]),
        ],
      },
    );
    const keys = { type: "keys", prop: "instrument", travel: TRAVEL } as const;
    const notes: readonly IAutoMovieMotionHumanHand.IVoiceNote[] = [
      {
        pitch: 60,
        time: 0.125,
        duration: 0.375,
        side: "right",
        digit: "indexPad",
      },
      { pitch: 64, time: 0.125, duration: 0.625, side: "right" },
    ];
    const measured = AutoMovieMotionHumanHand.measureVoice(context, {
      instrument: keys,
      notes,
    });
    assert.ok(measured.success && measured.value !== null && nclose(measured.value.duration, 0.625) &&
      measured.value.notes[0]!.side === "right" && measured.value.notes[0]!.digit === "indexPad" &&
      measured.value.notes[0]!.site === "key60" && measured.value.notes[1]!.site === "key64" &&
      measured.value.notes[1]!.side === "right" && !measured.value.notes[1]!.digit!.startsWith("index"), "two sustained notes bind distinct right digits and retain the pad");
    const harp = AutoMovieMotionHumanHand.measureVoice(context, {
      instrument: { type: "strings", prop: "instrument" },
      sides: ["left"],
      notes: [{ pitch: 69, time: 0, duration: 0.75 }],
    });
    assert.ok(harp.success && harp.value !== null && harp.value.notes[0]!.site === "string69" && harp.value.notes[0]!.side === "left" &&
      harp.value.notes[0]!.digit !== undefined && harp.value.notes[0]!.fret === undefined, "an open string uses its MIDI label and an available digit");
    const fretted: IAutoMovieMotionHumanHand.IVoiceInstrument = {
      type: "fretted",
      prop: "instrument",
      sound: "none",
      frets: 12,
      strings: [
        { site: "bass", pitch: 40 },
        { site: "treble", pitch: 45 },
      ],
    };
    const shape = AutoMovieMotionHumanHand.measureVoice(context, {
      instrument: fretted,
      notes: [
        { pitch: 42, time: 0, duration: 0.5, digit: "middleTip" },
        { pitch: 45, time: 0, duration: 0.5 },
      ],
    });
    assert.ok(shape.success && shape.value !== null && shape.value.notes[0]!.site === "bass" && shape.value.notes[0]!.fret === 2 &&
      shape.value.notes[0]!.digit === "middleTip" && shape.value.notes[1]!.site === "treble" &&
      shape.value.notes[1]!.fret === 0 && shape.value.notes[1]!.digit === undefined, "the stopped note is two semitones above the bass and the treble stays open");
    assert.deepEqual(failure(
        AutoMovieMotionHumanHand.measureVoice(context, {
          instrument: keys,
          notes: [{ ...notes[0]!, pitch: 61 }],
        }),
      ), ["affordance", "instrument.prop"], "an absent key reports its MIDI site");
    assert.deepEqual(failure(
        AutoMovieMotionHumanHand.measureVoice(context, {
          instrument: keys,
          notes: [notes[0]!, { ...notes[1]!, digit: "indexTip" }],
        }),
      ), ["reach", "notes[1]"], "a tip and pad of the occupied digit cannot overlap");
    assert.deepEqual(failure(
        AutoMovieMotionHumanHand.measureVoice(context, {
          instrument: fretted,
          notes: [{ ...notes[0]!, pitch: 39, side: "left" }],
        }),
      ), ["parameter", "notes[0].pitch"], "a pitch below all open strings is outside the tuning");
    const mixed = AutoMovieMotionHumanHand.measureVoice(context, {
      instrument: keys,
      notes: [
        { pitch: 60, time: 0, duration: -0.1 },
        { pitch: 128, time: 0.5, duration: 0.25 },
      ],
    });
    assert.ok(!mixed.success);
    assert.deepEqual(mixed.errors.map(({ path, location }) => [path, location?.filmTime]), [
      ["notes[0].duration", context.offset],
      ["notes[1].pitch", context.offset + 0.5],
    ]);
  }

  /**
   * Play a piano key and read the displayed fingertip through the evaluator.
   *
   * Scenarios:
   *
   * 1. A four-millimetre key is depressed at the authored beat and the
   *    fingertip stays there through its fixed hold. The drive and contact
   *    publish on the same score clock and replay out of order.
   * 2. A score whose note release exceeds the return instant refuses.
   *
   */
  async function checkKeyPlayback(): Promise<void> {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const top: IAutoMovieVector3 = { x: -0.24, y: 1.02, z: 0.34 };
    const context: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
      {
        posture: REST,
        props: [instrument([site("key60", top, "button")])],
      },
    );
    const phases: IAutoMovieMotionHumanPhases<Instant> = clock(context);
    const request = {
      phases,
      start: "start",
      time: "beat",
      end: "back",
      instrument: { type: "keys", prop: "instrument", travel: TRAVEL },
      notes: [
        { pitch: 60, time: 0, duration: 0.5, side: "right", digit: "indexTip" },
      ],
    } as const;
    const part: IAutoMovieMotionHumanPreparedPart = requireMotionValue(AutoMovieMotionHumanHand.voice(
      context,
      request,
    ));
    const at: number = phases.time("beat");
    const release: number = at + 0.5;
    const sample: (time: number) => IAutoMoviePose = displayed(
      context,
      phases,
      part,
    );
    const tip = AutoMovieMotionHumanHandFrame.prepareOfPose(
      body,
      "right",
      "indexTip",
    );
    const down: IAutoMovieVector3 = { ...top, y: top.y - TRAVEL };
    const approach: number = (phases.time("start") + at) / 2;
    assert.ok(AutoMovieEngineVector3.distance(
        tip(sample(approach)).point,
        { ...top, y: top.y + 0.015 },
      ) <= CONTACT_BOUND, "the displayed tip uses one hover offset at the approach key");
    for (const time of [release, at, at + 0.25, at]) {
      assert.ok(AutoMovieEngineVector3.distance(tip(sample(time)).point, down) <= CONTACT_BOUND, `the displayed tip is on the down key at ${time}`);
    }
    assert.ok(part.events.length === 1 && part.events[0]!.name === "note1" &&
      nclose(part.events[0]!.time, at) && part.contacts.length === 1 &&
      nclose(part.contacts[0]!.start, at / phases.end) &&
      nclose(part.contacts[0]!.end, release / phases.end) &&
      part.drives.length === 1 && part.drives[0]!.articulation === "key60", "the attack, hold and key drive share the score");
    assert.deepEqual(checkedRefusal(
        AutoMovieMotionHumanHand.voice(context, {
          ...request,
          notes: [{ ...request.notes[0], duration: 4 }],
        }),
      ), ["parameter", "time"], "the release cannot overrun the return");
  }

  /**
   * Assign digits independently on each hand's site sequence.
   *
   * Scenarios:
   *
   * 1. Repeated coincident sites cost zero wrist travel with a repeated digit.
   *    A fixed contact pins that digit for its hand, and identical free paths
   *    use the smallest finger.
   * 2. A separate authored hand and pad retain their original input slot.
   * 3. Empty sequences and repeated calls give stable results. A fixed digit
   *    missing from the rig is refused.
   */
  async function checkSiteFingering(): Promise<void> {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const position: IAutoMovieVector3 = { x: -0.16, y: 1.02, z: 0.34 };
    const context: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
      {
        posture: REST,
        offset: 3,
        props: [
          instrument([
            site("one", position, "button"),
            site("two", position, "button"),
          ]),
        ],
      },
    );
    const one = { type: "site", entity: "instrument", site: "one" } as const;
    const two = { type: "site", entity: "instrument", site: "two" } as const;
    const free = { target: one };
    const contacts: readonly IAutoMovieMotionHumanHand.ISiteContact[] = [
      free,
      { target: two, side: "left", digit: "ringPad" },
      { target: two, digit: "indexTip" },
      free,
    ];
    const request = { type: "sites", contacts } as const;
    const expected: readonly IAutoMovieMotionHumanHand.IAssignment[] = [
      { note: 0, side: "right", digit: "indexTip" },
      { note: 1, side: "left", digit: "ringPad" },
      { note: 2, side: "right", digit: "indexTip" },
      { note: 3, side: "right", digit: "indexTip" },
    ];
    assert.deepEqual(requireMotionValue(AutoMovieMotionHumanHand.fingering(context, request)), expected, "the fixed right index minimizes total wrist travel");
    assert.deepEqual(requireMotionValue(AutoMovieMotionHumanHand.fingering(context, request)), expected, "the right and left contacts replay in their input order");
    assert.deepEqual(requireMotionValue(AutoMovieMotionHumanHand.fingering(context, {
        type: "sites",
        side: "left",
        contacts: [free, { target: two }],
      })), [
        { note: 0, side: "left", digit: "thumbTip" },
        { note: 1, side: "left", digit: "thumbTip" },
      ], "both coincident free presses take the left thumb");
    assert.deepEqual(requireMotionValue(AutoMovieMotionHumanHand.fingering(context, { type: "sites", contacts: [] })), [], "no contacts produce no assignments");
    const missing: IAutoMovieMotionHumanBody = {
      ...body,
      topology: {
        ...body.topology,
        reachableBones: body.topology.reachableBones.filter(
          (bone) => bone !== "rightIndexProximal",
        ),
      },
    };
    const result: ReturnType<typeof AutoMovieMotionHumanHand.fingering> =
      AutoMovieMotionHumanHand.fingering({ ...context, body: missing }, request);
    assert.equal(result.success, false);
    assert.equal(result.value, null);
    const error: IAutoMovieMotionError = readMotionFinding(result);
    assert.deepEqual([error.kind, error.axis], ["parameter", "digit"], "an unavailable authored digit refuses");
  }

  /**
   * Play the string variants and read their contact positions.
   *
   * Scenarios:
   *
   * 1. A harp pluck touches its named open string on the beat.
   * 2. A stopped string takes its contact halfway between the frets calculated
   *    from its open length. An open guitar string uses the other hand when
   *    plucked or strummed.
   *
   */
  async function checkStringContacts(): Promise<void> {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const right: IAutoMovieVector3 = { x: -0.24, y: 1.02, z: 0.34 };
    const left: IAutoMovieVector3 = { ...right, x: -right.x };
    const length: number = 0.64;
    const fromNut: number = length * (
      (1 - 1 / 2 ** (1 / 12)) + (1 - 1 / 2 ** (2 / 12))
    ) / 2;
    const context: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
      {
        posture: REST,
        props: [
          instrument([
            site("string69", right, "bar"),
            site(
              "stopped",
              { ...right, x: right.x + length / 2 - fromNut },
              "bar",
            ),
            site("open", { ...left, x: left.x - length / 4 }, "bar"),
          ]),
        ],
      },
    );
    const phases: IAutoMovieMotionHumanPhases<Instant> = clock(context);
    const base = { phases, start: "start", time: "beat", end: "back" } as const;
    const at: number = phases.time("beat");
    const notes: readonly IAutoMovieMotionHumanHand.IVoiceNote[] = [
      { pitch: 69, time: 0, duration: 0.5, side: "right", digit: "indexTip" },
    ];
    const open: IAutoMovieMotionHumanPreparedPart = requireMotionValue(AutoMovieMotionHumanHand.voice(
      context,
      {
        ...base,
        instrument: { type: "strings", prop: "instrument" },
        notes,
      },
    ));
    const rightTip = AutoMovieMotionHumanHandFrame.prepareOfPose(
      body,
      "right",
      "indexTip",
    );
    assert.ok(AutoMovieEngineVector3.distance(rightTip(displayed(context, phases, open)(at)).point, right) <= CONTACT_BOUND &&
      open.contacts.length === 1 && open.contacts[0]!.start === open.contacts[0]!.end, "the plucking tip touches the harp string on the beat");
    const fret: IAutoMovieMotionHumanPreparedPart = requireMotionValue(AutoMovieMotionHumanHand.voice(
      context,
      {
        ...base,
        instrument: {
          type: "fretted",
          prop: "instrument",
          frets: 12,
          stop: "right",
          sound: "none",
          strings: [{ site: "stopped", pitch: 40 }],
        },
        notes: [{ ...notes[0]!, pitch: 42 }],
      },
    ));
    assert.ok(AutoMovieEngineVector3.distance(
        rightTip(displayed(context, phases, fret)(at)).point,
        { ...right, y: right.y - 0.002 },
      ) <= CONTACT_BOUND && fret.contacts[0]!.region === "indexTipRight", "the stopping tip reaches the second fret at string depression");
    const leftTip = AutoMovieMotionHumanHandFrame.prepareOfPose(
      body,
      "left",
      "indexTip",
    );
    for (const sound of ["pluck", "strum"] as const) {
      const part: IAutoMovieMotionHumanPreparedPart = requireMotionValue(AutoMovieMotionHumanHand.voice(
        context,
        {
          ...base,
          instrument: {
            type: "fretted",
            prop: "instrument",
            frets: 12,
            stop: "right",
            sound,
            strings: [{ site: "open", pitch: 40 }],
          },
          notes: [{ pitch: 40, time: 0, duration: 0.5 }],
        },
      ));
      assert.ok(AutoMovieEngineVector3.distance(leftTip(displayed(context, phases, part)(at)).point, left) <= CONTACT_BOUND &&
        part.contacts.length === 1 && part.contacts[0]!.region === "indexTipLeft", `the opposite hand's index reaches the open string for ${sound}`);
    }
  }

  /**
   * Press two authored chord targets and observe their displayed separation.
   *
   * Scenarios:
   *
   * 1. Two tips press along their distinct surface normals and remain apart
   *    from the top through the shared down and lift keys. Their placed
   *    phalanx capsules remain clear at those keys and between them.
   * 2. Reusing a physical digit and moving a target beyond finger reach refuse.
   *
   */
  async function checkChordClearance(): Promise<void> {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const context: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
      { posture: REST },
    );
    const phases: IAutoMovieMotionHumanPhases<Instant> = clock(context);
    const first = AutoMovieMotionHumanHandFrame.prepareOfPose(
      body,
      "left",
      "indexTip",
    );
    const second = AutoMovieMotionHumanHandFrame.prepareOfPose(
      body,
      "left",
      "middleTip",
    );
    const top = [first(context.entry.pose), second(context.entry.pose)] as const;
    const travel: number = 0.0005;
    const keys: readonly IAutoMovieMotionHumanHand.IChordKey[] = top.map(
      (frame: IAutoMovieMotionHumanHand.IFrame, index: number): IAutoMovieMotionHumanHand.IChordKey => ({
        digit: index === 0 ? "indexTip" : "middleTip",
        target: {
          type: "world",
          transform: {
            position: frame.point,
            rotation: AutoMovieEngineMath.rotationBetween(
              UP,
              AutoMovieEngineVector3.scale(frame.normal, -1),
            ),
          },
        },
        travel,
      }),
    );
    const request = {
      phases,
      side: "left",
      start: "start",
      time: "beat",
      holdEnd: "lift",
      end: "back",
      keys,
    } as const;
    const part: IAutoMovieMotionHumanPreparedPart = requireMotionValue(AutoMovieMotionHumanHand.chord(
      context,
      request,
    ));
    const sample: (time: number) => IAutoMoviePose = displayed(
      context,
      phases,
      part,
    );
    const at: number = phases.time("beat");
    const lift: number = phases.time("lift");
    const restSpread: number = AutoMovieEngineVector3.distance(
      top[0].point,
      top[1].point,
    );
    const clear: (pose: IAutoMoviePose) => boolean = prepareChordClearance(body);
    for (const [time, depth] of [
      [lift, 1],
      [0, 0],
      [at, 1],
      [at / 2, 0.5],
      [at, 1],
    ] as const) {
      const shown: IAutoMoviePose = sample(time);
      const tips: readonly IAutoMovieVector3[] = [
        first(shown).point,
        second(shown).point,
      ];
      assert.ok(tips.every((tip: IAutoMovieVector3, i: number): boolean =>
          AutoMovieEngineVector3.distance(tip, AutoMovieEngineVector3.addScaled(top[i]!.point, top[i]!.normal, travel * depth)) <= CONTACT_BOUND,
        ) && AutoMovieEngineVector3.distance(tips[0]!, tips[1]!) >= restSpread - 2 * travel - 2 * CONTACT_BOUND &&
        clear(shown), `the fingertips follow their distinct targets at ${time}`);
    }
    assert.deepEqual(checkedRefusal(
        AutoMovieMotionHumanHand.chord(context, {
          ...request,
          keys: [keys[0]!, { ...keys[1]!, digit: "indexPad" }],
        }),
      ), ["parameter", "keys[1].digit"], "the same finger cannot press twice");
    assert.deepEqual(checkedRefusal(
        AutoMovieMotionHumanHand.chord(context, {
          ...request,
          keys: [
            keys[0]!,
            {
              ...keys[1]!,
              target: {
                type: "world",
                transform: { ...WORLD, position: { x: 10, y: 2, z: 0 } },
              },
            },
          ],
        }),
      ), ["reach", "keys[1].target"], "a chord cannot publish an unreachable target");
  }

  /** Compare placed capsule axes independently of the command's clearance certification. */
  function prepareChordClearance(body: IAutoMovieMotionHumanBody): (pose: IAutoMoviePose) => boolean {
    const parts: ICapsule[] = [];
    for (const segment of body.colliders.segments) {
      const digit: string | undefined = /^left(Index|Middle)/.exec(
        segment.bone,
      )?.[1];
      if (digit === undefined) continue;
      const owner = AutoMovieEngineRigidTransform.prepareCompose({
        position: segment.offset,
        rotation: segment.rotation,
      });
      for (const shape of segment.shapes) {
        if (shape.kind !== "capsule") continue;
        const frame = AutoMovieEngineRigidTransform.preparePoint(
          owner(shape.transform),
        );
        parts.push({
          digit,
          bone: segment.bone as AutoMovieHumanoidBone,
          radius: shape.radius,
          first: frame({ x: 0, y: -shape.halfLength, z: 0 }),
          last: frame({ x: 0, y: shape.halfLength, z: 0 }),
        });
      }
    }
    assert.ok(parts.some((part: ICapsule): boolean => part.digit === "Index") &&
      parts.some((part: ICapsule): boolean => part.digit === "Middle"), "both played digits have physical capsule geometry");
    const fk = body.poseResolution.prepareBones(
      parts.map((part: ICapsule): AutoMovieHumanoidBone => part.bone),
    );
    return (pose: IAutoMoviePose): boolean => {
      const bones = fk.map(pose);
      const placed: ICapsule[] = parts.map((part: ICapsule): ICapsule => {
        const bone: IAutoMovieResolvedBone = bones[AutoMovieEngineBoneIndex[part.bone]]!;
        const frame: IAutoMovieRigidTransform = {
          position: bone.worldPosition,
          rotation: bone.worldRotation,
        };
        const point = AutoMovieEngineRigidTransform.preparePoint(frame);
        return { ...part, first: point(part.first), last: point(part.last) };
      });
      return placed.every((a: ICapsule, index: number): boolean =>
        placed.slice(index + 1).every((b: ICapsule): boolean =>
          a.digit === b.digit ||
          AutoMovieEngineMath.segmentSegmentDistance(a.first, a.last, b.first, b.last) >= a.radius + b.radius - 1e-6,
        ),
      );
    };
  }

  interface ICapsule {
    digit: string;
    bone: AutoMovieHumanoidBone;
    radius: number;
    first: IAutoMovieVector3;
    last: IAutoMovieVector3;
  }

  function displayed(
    context: IAutoMovieMotionHumanActionContext,
    phases: IAutoMovieMotionHumanPhases<Instant>,
    part: IAutoMovieMotionHumanPreparedPart,
  ): (time: number) => IAutoMoviePose {
    const motion: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
      phases,
      base: AutoMovieMotionHumanBase.entered(context, { phases }),
      parts: [part],
    }));
    const sample = AutoMovieMotionHumanEvaluator.prepareRead(
      context.body,
      motion,
    );
    const show = AutoMovieMotionHumanPosture.prepareDisplay(
      context.body,
      context.entry.pose,
    );
    const inputs: readonly IAutoMovieMotionFrameSample[] = part.inputs.map(
      (): IAutoMovieMotionFrameSample => ({
        transform: WORLD,
        velocity: ZERO,
        angularVelocity: ZERO,
        acceleration: ZERO,
      }),
    );
    return (time: number): IAutoMoviePose => show(
      sample(time, inputs, undefined, context.entry.posture),
    );
  }

  function clock(context: IAutoMovieMotionHumanActionContext): IAutoMovieMotionHumanPhases<Instant> {
    return requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
      phases: [
        { name: "approach", length: 1, fixed: true },
        { name: "beat", length: 0.5, fixed: true },
        { name: "lift", length: 0.5, fixed: true },
        { name: "back", length: 0.5, fixed: true },
      ],
    }));
  }

  function site(id: string, translation: IAutoMovieVector3, kind: "button" | "bar"): IAutoMovieAffordance {
    return {
      id,
      kind,
      frame: {
        translation,
        rotation: WORLD.rotation,
        scale: { x: 1, y: 1, z: 1 },
      },
      extent: null,
      ...(kind === "button" ? { travel: TRAVEL } : { length: 0.64 }),
    };
  }

  function instrument(affordances: readonly IAutoMovieAffordance[]): IAutoMovieMotionHumanProp {
    return {
      subject: "instrument",
      frame: WORLD,
      points: {},
      affordances,
      shapes: [],
      fixed: true,
    };
  }

  function failure(result: ReturnType<typeof AutoMovieMotionHumanHand.measureVoice>): readonly string[] {
    return result.success ? [] : [result.errors[0]!.kind, result.errors[0]!.axis];
  }

  const UP: IAutoMovieVector3 = { x: 0, y: 1, z: 0 };

  const WORLD = {
    position: ZERO,
    rotation: AutoMovieEngineQuaternion.identity(),
  };

  const TRAVEL: number = 0.004;

  const CONTACT_BOUND: number = 0.001;

  const REST: IAutoMovieMotionHumanPosture = {
    root: ZERO,
    yaw: 0,
    pitch: 0,
    roll: 0,
    limbs: {},
    joints: {
      leftUpperArm: [35, 22, 0],
      leftLowerArm: [75, 0, 0],
      rightUpperArm: [35, 22, 0],
      rightLowerArm: [75, 0, 0],
    },
  };

  test("Check the instrument score, fingering and displayed hand contacts", async () => {
    await checkScoreMeasurement();
    await checkKeyPlayback();
    await checkSiteFingering();
    await checkStringContacts();
    await checkChordClearance();
  });
});

/**
 * `AutoMovieMotionHumanHand.press` lowers a fingertip by the key's travel on a
 * minimum-jerk depth, holds it, and lets it back up.
 *
 * Scenarios, on an m-average performer over a reach's phases (approach 0.6 s, hold 0.5
 * s, release 0.4 s), a key 4 mm deep staged at the resting index tip,
 * pressed by the right index tip from `start` to
 * `contact`:
 *
 * 1. The part writes only the index digit from `start` to the
 *    tip's return, with `pressed` and `lifted` events, and with `until`
 *    absent the `press.hold` default reported and the lift starting that long
 *    after `contact`.
 * 2. The index tip's goal faces against the key's +Y; it rests on the key's
 *    top at `start`, is the travel below it at `contact` and through the
 *    hold, half the travel below midway down, and back on the top at the end.
 * 3. A fully-down instant not after the start refuses on `at`; a travel that
 *    is not positive refuses on `travel`.
 * 4. With `drive`, a prop's button 3 mm deep pressed at its site is driven
 *    over the press's window: its rest travel (0) at `start` and back at the
 *    tip's return, its declared travel at `contact`. A drive on a world frame
 *    refuses on `target`; a drive of an articulation the prop lacks refuses
 *    on `drive`.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Names the part's shape, the depth trajectory, the hold default and the refusals.
 * @evidence contracts/development/testing.md#behavioral-verification Builds press parts through the owner on a stored body and runs their primitive.
 * @evidence contracts/development/testing.md#independent-expectations The minimum-jerk depth is 0 at its start, 1/2 at its midpoint and 1 at its end, so the tip lies 0, half the travel and the whole travel below the key's top there; the hold is the cited 116.25 ms keypress duration.
 */
describe("hand press", () => {
  /* The button's declared travel, metres. */
  const DECLARED: number = 0.003;

  /* The cited keypress duration, seconds (Dhakal et al. 2018, table 3). */
  const HOLD: number = 0.11625;

  /* Rounding, metres or seconds. */
  const EPSILON: number = 1e-9;

  test("`AutoMovieMotionHumanHand.press` lowers a fingertip by the key's travel on a minimum-jerk depth, holds it, and lets it back up", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const standing: IAutoMovieMotionHumanPosture = motionActionContext(body, {})
      .entry.posture;
    const posture: IAutoMovieMotionHumanPosture = {
      ...standing,
      limbs: {},
      joints: {
        ...standing.joints,
        rightIndexProximal: [30, 0, 0],
        rightIndexIntermediate: [60, 0, 0],
        rightIndexDistal: [40, 0, 0],
      },
    };
    const context: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
      { posture },
    );
    const phases: IAutoMovieMotionHumanPhases = requireMotionValue(AutoMovieMotionHumanPhases.of(
      context,
      { approach: 0.6, hold: 0.5, release: 0.4 },
    ));
    const travel: number = 0.004;
    const tip = AutoMovieMotionHumanHandFrame.prepareOfPose(
      body,
      "right",
      "indexTip",
    );
    const top: IAutoMovieMotionHumanHand.IFrame = tip(context.entry.pose);
    const proximal: IAutoMovieResolvedBone = body.poseResolution.resolveMap(
      context.entry.pose,
    )[AutoMovieEngineBoneIndex.rightIndexProximal]!;
    const axis: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
      proximal.worldRotation,
      { x: 0, y: 0, z: 1 },
    );
    const arm: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(
      top.point,
      proximal.worldPosition,
    );
    const tangent: IAutoMovieVector3 = AutoMovieEngineVector3.cross(axis, arm);
    const radius: number = AutoMovieEngineVector3.length(tangent);
    const sign: number = AutoMovieEngineVector3.dot(tangent, top.normal) < 0
      ? -1
      : 1;
    const bend: number = sign * (360 / Math.PI) * Math.asin(travel / (2 * radius));
    // The key's straight travel is a chord between two reachable fingertip poses.
    const pressed: IAutoMovieVector3 = AutoMovieEngineVector3.add(
      proximal.worldPosition,
      AutoMovieEngineQuaternion.rotateVector(
        AutoMovieEngineQuaternion.prepareAxisAngle(axis)(bend),
        arm,
      ),
    );
    const normal: IAutoMovieVector3 = AutoMovieEngineVector3.normalize(
      AutoMovieEngineVector3.subtract(top.point, pressed),
    );
    const target: IAutoMovieMotionFrameTargetWorld = {
      type: "world",
      transform: {
        position: top.point,
        rotation: AutoMovieEngineMath.rotationBetween(
          { x: 0, y: 1, z: 0 },
          normal,
        ),
      },
    };
    const request: IAutoMovieMotionHumanHand.IPress = {
      phases,
      side: "right",
      digit: "indexTip",
      target,
      travel,
      start: "start",
      time: "contact",
    };
    const part: IAutoMovieMotionHumanPreparedPart =
      requireMotionValue(AutoMovieMotionHumanHand.press(context, request));
    const start: number = phases.time("start");
    const down: number = phases.time("contact");
    const lifts: number = down + HOLD;
    const up: number = lifts + (down - start);
    assert.ok(part.tracks.length === 3 &&
        part.tracks.every((track) => track.type === "joint" &&
          track.bone.startsWith("rightIndex") &&
          nclose(track.start, start, EPSILON) && nclose(track.end, up, EPSILON)) &&
        JSON.stringify(
          part.events.map((e: IAutoMovieMotionEvent): string => e.name),
        ) === JSON.stringify(["pressed", "lifted"]) &&
        nclose(part.events[0]!.time, down, EPSILON) &&
        nclose(part.events[1]!.time, lifts, EPSILON) &&
        JSON.stringify(
          part.defaults.map(
            (use: IAutoMovieMotionHumanDefault.IUse): string => use.key,
          ),
        ) === JSON.stringify(["press.hold"]), "the index tracks share the press clock with the hold default");

    const read = AutoMovieMotionHumanEvaluator.prepareRead(
      body,
      requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
        phases,
        base: preparedMotion.part(),
        parts: [part],
      })),
    );
    const display = AutoMovieMotionHumanPosture.prepareDisplay(body);
    function below(seconds: number, depth: number): boolean {
      const shown: IAutoMovieMotionHumanHand.IFrame = tip(
        display(read(seconds, [], undefined, posture)),
      );
      return (
        AutoMovieEngineVector3.dot(shown.normal, normal) < 0 &&
        vclose(shown.point, AutoMovieEngineVector3.addScaled(top.point, normal, -depth), 0.001)
      );
    }
    assert.ok(below(start, 0), "on the key's top at the start");
    assert.ok(below((start + down) / 2, travel / 2), "half the travel below midway down");
    assert.ok(below(down, travel), "fully down at `at`");
    assert.ok(below((down + lifts) / 2, travel), "held down until the lift");
    assert.ok(below(up - 1e-6, 0), "back on the key's top at the end");

    assert.deepEqual(checkedRefusal(
        AutoMovieMotionHumanHand.press(context, {
          ...request,
          start: "contact",
          time: "start",
        }),
      ), ["parameter", "at"], "a fully-down instant not after the start refuses on `at`");
    assert.deepEqual(checkedRefusal(
        AutoMovieMotionHumanHand.press(context, {
          ...request,
          travel: 0,
        }),
      ), ["parameter", "travel"], "a travel that is not positive refuses on `travel`");

    // A prop's button pressed by the same tip drives the button's articulation.
    const remote: IAutoMovieMotionHumanProp = {
      subject: "remote",
      frame: target.transform,
      points: {},
      shapes: [],
      affordances: [
        {
          id: "button",
          kind: "button",
          frame: {
            translation: { x: 0, y: 0, z: 0 },
            rotation: { x: 0, y: 0, z: 0, w: 1 },
            scale: { x: 1, y: 1, z: 1 },
          },
          extent: null,
          travel: DECLARED,
        },
      ],
    };
    const holding: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
      { posture, props: [remote] },
    );
    const pressing = (
      surface: IAutoMovieMotionFrameTarget,
      drive: string,
    ): ReturnType<typeof AutoMovieMotionHumanHand.press> =>
      AutoMovieMotionHumanHand.press(holding, {
        ...request,
        target: surface,
        drive,
      });
    const button: IAutoMovieMotionFrameTarget = {
      type: "site",
      entity: "remote",
      site: "button",
    };
    const driving: IAutoMovieMotionHumanPreparedPart = requireMotionValue(pressing(button, "button"));
    const [driven] = driving.drives;
    if (driven === undefined) throw new Error("The pressed button has no drive");
    const { times, degree, coefficients } = driven.travel;
    const endValue: number = coefficients.slice(2 * (degree + 1))
      .reduce((sum, coefficient, order) => sum + coefficient * (up - lifts) ** order, 0);
    assert.ok(driving.drives.length === 1 &&
        driven.prop === "remote" &&
        driven.articulation === "button" &&
        driven.travel.width === 1 && times.length === 4 &&
        nclose(times[0]!, start, EPSILON) && nclose(times[1]!, down, EPSILON) &&
        nclose(times[2]!, lifts, EPSILON) && nclose(times[3]!, up, EPSILON) &&
        nclose(coefficients[0]!, 0, EPSILON) &&
        nclose(coefficients[degree + 1]!, DECLARED, EPSILON) &&
        nclose(endValue, 0, EPSILON), "the button driven over the press, rest at its ends and its travel when down");
    assert.deepEqual(checkedRefusal(pressing(target, "button")), ["parameter", "target"], "a drive on a target that is not a prop's site refuses on `target`");
    assert.deepEqual(checkedRefusal(pressing(button, "lever")), ["affordance", "drive"], "a drive of an articulation the prop lacks refuses on `drive`");
  });
});

/**
 * A separating zipper seats its pin before drawing and docks before release.
 *
 * Scenarios:
 * 1. At a nonzero film offset, both directions keep the inactive slider
 *    still, move the commanded slider through its stop curve and keep the
 *    two displayed pads on the moving or seated faces.
 * 2. A too-narrow mouth or a closing stroke with the slider away from its
 *    open stop refuses before reaching.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Names the two slider orders, the displayed contacts and the guide and state refusals.
 * @evidence contracts/development/testing.md#behavioral-verification Uses the public dressing action and resolves the displayed pads while reading both drive curves independently.
 * @evidence contracts/development/testing.md#independent-expectations YKK's one-way order fixes the two stops. The midpoint of the stop curve gives half travel and the box's diagonal fixes the circular mouth limit.
 */
describe("hand separating zip", () => {
  const X: IAutoMovieVector3 = { x: 1, y: 0, z: 0 };

  const UP: IAutoMovieVector3 = { x: 0, y: 1, z: 0 };

  const STROKE: number = 0.026;

  const WIDTH: number = 0.008;

  const FIXTURE: string = "fastener";

  const shifted: typeof AutoMovieEngineVector3.addScaled = AutoMovieEngineVector3.addScaled;

  interface IPinch {
    center: IAutoMovieVector3;
    axis: IAutoMovieVector3;
  }

  function pinch(context: IAutoMovieMotionHumanActionContext, side: AutoMovieHumanSide): IPinch {
    const { body, entry }: IAutoMovieMotionHumanActionContext = context;
    const thumb: IAutoMovieMotionHumanHand.IFrame = AutoMovieMotionHumanHandFrame.prepareOfPose(body, side, "thumbPad")(
      entry.pose,
    );
    const index: IAutoMovieMotionHumanHand.IFrame = AutoMovieMotionHumanHandFrame.prepareOfPose(body, side, "indexPad")(
      entry.pose,
    );
    return {
      center: AutoMovieEngineVector3.prepareLerp(thumb.point, index.point)(0.5),
      axis: AutoMovieEngineVector3.normalize(index.normal),
    };
  }

  function pinchSites({ center, axis }: IPinch, slider: string): readonly IAutoMovieAffordance[] {
    return [
      site(
        `${slider}Thumb`,
        "surface",
        shifted(center, axis, WIDTH / 2),
        axis,
        slider,
      ),
      site(
        `${slider}Index`,
        "surface",
        shifted(center, axis, -WIDTH / 2),
        AutoMovieEngineVector3.scale(axis, -1),
        slider,
      ),
    ];
  }

  function slide(id: string, axis: IAutoMovieVector3, travel: number, part: string): IAutoMovieAffordance {
    const base: IAutoMovieAffordance = site(
      id,
      "slider",
      { x: 0, y: 0, z: 0 },
      UP,
    );
    return {
      ...base,
      frame: {
        ...base.frame,
        rotation: AutoMovieEngineMath.rotationBetween(X, axis),
      },
      travel,
      parts: [part],
    };
  }

  function box(id: string, position: IAutoMovieVector3, halfExtents: IAutoMovieVector3): IAutoMoviePhysicalShapeBox {
    return {
      id,
      kind: "box",
      material: "metal",
      halfExtents,
      transform: { position, rotation: AutoMovieEngineQuaternion.identity() },
    };
  }

  function site(
    id: string,
    kind: IAutoMovieAffordance["kind"],
    translation: IAutoMovieVector3,
    normal: IAutoMovieVector3,
    rides?: string,
  ): IAutoMovieAffordance {
    return {
      id,
      kind,
      extent: null,
      frame: {
        translation,
        rotation: AutoMovieEngineMath.rotationBetween(UP, normal),
        scale: { x: 1, y: 1, z: 1 },
      },
      ...(rides === undefined ? {} : { rides }),
    };
  }

  function target(site: string): IAutoMovieMotionFrameTargetSite {
    return { type: "site", entity: FIXTURE, site };
  }

  function driveAt(curve: IAutoMovieMotionHumanPreparedCurve, time: number): number {
    const seconds: number =
      Math.max(0, Math.min(time, curve.times[1]!) - curve.times[0]!);
    return curve.coefficients.reduce(
      (sum: number, value: number, degree: number): number => sum + value * seconds ** degree,
      0,
    );
  }

  function refusal(result: Parameters<typeof readMotionFinding>[0]): readonly [string, string] {
    const { kind, axis } = readMotionFinding(result);
    return [kind, axis];
  }

  test("A separating zipper seats its pin before drawing and docks before release", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const posture: IAutoMovieMotionHumanPosture = {
      root: ZERO,
      yaw: 0,
      pitch: 0,
      roll: 0,
      limbs: {},
      joints: {
        rightUpperArm: [35, 22, 0],
        rightLowerArm: [75, 0, 0],
        rightIndexProximal: [60, 0, 0],
        rightIndexIntermediate: [70, 0, 0],
        rightIndexDistal: [30, 0, 0],
        rightThumbProximal: [30, 0, 0],
        rightThumbDistal: [25, 0, 0],
        leftUpperArm: [35, 22, 0],
        leftLowerArm: [75, 0, 0],
        leftIndexProximal: [60, 0, 0],
        leftIndexIntermediate: [70, 0, 0],
        leftIndexDistal: [30, 0, 0],
        leftThumbProximal: [30, 0, 0],
        leftThumbDistal: [25, 0, 0],
      },
    };
    const entry = motionActionContext(body, {}, { posture, offset: 4 });
    const pinAt: IPinch = pinch(entry, "left");
    const pullAt: IPinch = pinch(entry, "right");
    const mouth: IAutoMovieVector3 = shifted(pinAt.center, X, -0.009);
    const pinTravel: number = 0.012;
    const inward: IAutoMovieVector3 = { x: -1, y: 0, z: 0 };
    const pinBox: IAutoMoviePhysicalShapeBox = box("pinBody", pinAt.center, {
      x: 0.006,
      y: 0.004,
      z: 0.004,
    });
    const trackBox: IAutoMoviePhysicalShapeBox = box("pullBody", pullAt.center, {
      x: 0.004,
      y: 0.004,
      z: 0.004,
    });
    const faces: readonly IAutoMovieAffordance[] = [
      ...pinchSites(pinAt, "pin"),
      ...pinchSites(pullAt, "pull"),
    ];
    const sliders: readonly IAutoMovieAffordance[] = [
      slide("pin", inward, pinTravel, pinBox.id),
      slide("pull", X, STROKE, trackBox.id),
    ];

    function context(
      direction: "close" | "open",
      radius: number,
      state: Readonly<Record<string, number>>,
    ): IAutoMovieMotionHumanActionContext<AutoMovieMotionHumanDressing.ISeparatingZip> {
      const affordances: readonly IAutoMovieAffordance[] = [
        ...sliders,
        ...faces,
        { ...site("mouth", "circular-aperture", mouth, X), radius },
        site("seat", "socket", shifted(mouth, X, -0.009), X),
        site("dock", "socket", mouth, X, "pull"),
      ];
      const shapes: readonly IAutoMoviePhysicalShapeBox[] = [pinBox, trackBox];
      const prop: IAutoMovieMotionHumanProp = {
        subject: FIXTURE,
        frame: {
          position: { x: 0, y: 0, z: 0 },
          rotation: AutoMovieEngineQuaternion.identity(),
        },
        points: {},
        fixed: true,
        affordances,
        shapes,
        articulate: (drives): IAutoMovieMotionHumanProp.IPosed => ({
          affordances: affordances.map((affordance): IAutoMovieAffordance => {
            if (affordance.rides === undefined) return affordance;
            const axis: IAutoMovieVector3 = affordance.rides === "pin"
              ? inward
              : X;
            const travel: number = drives[affordance.rides] ?? 0;
            return {
              ...affordance,
              frame: {
                ...affordance.frame,
                translation: shifted(affordance.frame.translation, axis, travel),
              },
            };
          }),
          shapes: shapes.map((shape): IAutoMoviePhysicalShapeBox => {
            const pin: boolean = shape.id === pinBox.id;
            return {
              ...shape,
              transform: {
                ...shape.transform,
                position: shifted(
                  shape.transform.position,
                  pin ? inward : X,
                  drives[pin ? "pin" : "pull"] ?? 0,
                ),
              },
            };
          }),
        }),
      };
      return {
        ...entry,
        params: {
          direction,
          side: "right",
          pin: {
            pull: [target("pinThumb"), target("pinIndex")],
            articulation: "pin",
          },
          pull: {
            pull: [target("pullThumb"), target("pullIndex")],
            articulation: "pull",
          },
          mouth: "mouth",
          seat: "seat",
          dock: "dock",
          approach: 1,
          firstStroke: 1,
          secondStroke: 1,
          settle: 1,
        },
        prop: () => ({ prop, frame: () => prop.frame, state: () => state }),
      };
    }

    const radius: number = Math.hypot(0.004, 0.004);
    for (const direction of ["close", "open"] as const) {
      const close: boolean = direction === "close";
      const placed = context(
        direction,
        radius,
        close ? {} : { pin: pinTravel, pull: STROKE },
      );
      const motion: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanDressing.separatingZip(
        placed,
      ));
      const expected: readonly string[] = close
        ? ["pinHeld", "pinSeated", "zipClosed"]
        : ["pullHeld", "pullReturned", "pinRemoved"];
      for (const [i, name] of expected.entries())
        assert.ok(nclose(motion.events.find((event) => event.name === name)!.time, i + 1, 1e-10));
      assert.equal(
        motion.contacts.filter(({ kind }) => kind === "grip").length,
        4,
      );
      const read = AutoMovieMotionHumanEvaluator.prepareRead(body, motion);
      const display = AutoMovieMotionHumanPosture.prepareDisplay(
        body,
        placed.entry.pose,
      );
      const thumb = {
        left: AutoMovieMotionHumanHandFrame.prepareOfPose(
          body,
          "left",
          "thumbPad",
        ),
        right: AutoMovieMotionHumanHandFrame.prepareOfPose(
          body,
          "right",
          "thumbPad",
        ),
      };
      const index = {
        left: AutoMovieMotionHumanHandFrame.prepareOfPose(
          body,
          "left",
          "indexPad",
        ),
        right: AutoMovieMotionHumanHandFrame.prepareOfPose(
          body,
          "right",
          "indexPad",
        ),
      };
      const times: readonly number[] = [2.5, 1.5, 3.5, 2, 2.5];
      for (const time of times) {
        const first: number = time === 1.5 ? 0.5 : 1;
        const second: number = time <= 2 ? 0 : time === 2.5 ? 0.5 : 1;
        const pin: number = pinTravel * (close ? first : 1 - second);
        const pull: number = STROKE * (close ? second : 1 - first);
        for (const [id, travel] of [["pin", pin], ["pull", pull]] as const)
          assert.ok(nclose(driveAt(motion.drives.find(({ articulation }) => articulation === id)!.travel, time), travel, 1e-10));
        const material: IAutoMovieMotionHumanProp.ArticulationResult =
          readHumanObjectArticulation(placed.prop(FIXTURE).prop, { pin, pull });
        assert.ok(material.success);
        const pose: IAutoMoviePose = display(
          read(time, [], undefined, placed.entry.posture),
        );
        for (const [side, id] of [
          ["left", "pin"],
          ["right", "pull"],
        ] as const) {
          if (time < 2 && (close ? id === "pull" : id === "pin")) continue;
          for (const [pad, name] of [
            [thumb, "Thumb"],
            [index, "Index"],
          ] as const) {
            const surface: IAutoMovieAffordance = material.value.affordances.find(
              ({ id: site }) => site === id + name,
            )!;
            const distance: number = AutoMovieEngineVector3.distance(
              pad[side](pose).point,
              surface.frame.translation,
            );
            assert.ok(
              distance <= AutoMovieEngineFilmTolerance.SITE,
              `${direction} ${id}${name} at ${time} s: ${distance} m`,
            );
          }
        }
      }
    }
    assert.deepEqual(
      refusal(
        AutoMovieMotionHumanDressing.separatingZip(
          context(
            "close",
            radius - AutoMovieEngineFilmTolerance.RIGID - 0.0001,
            {},
          ),
        ),
      ),
      ["affordance", "pin"],
    );
    assert.deepEqual(
      refusal(
        AutoMovieMotionHumanDressing.separatingZip(
          context("close", radius, { pull: 0.001 }),
        ),
      ),
      ["affordance", "fastener.state"],
    );
  });
});

/**
 * Read keyed digit contacts, joint motion and refusal through `Hand.sequence`.
 *
 * Scenarios:
 *
 * 1. A left fingertip holds its keyed point while a different finger moves.
 * 2. Stop keys give the midpoint angle of a minimum-jerk arc and the return
 *    restores the entry angles. Cross-digit capsule cores stay a sum of
 *    radii apart at the keys and interior reads in either sampling order.
 * 3. Duplicate digits, a missing held prop and an unreachable point refuse.
 */
describe("hand sequence", () => {
  /** Capsule clearance measured independently as axis distance less both radii. */
  function prepareCapsuleClearance(body: IAutoMovieMotionHumanBody): (pose: IAutoMoviePose) => number {
    const capsules: ICapsule[] = [];
    for (const segment of body.colliders.segments) {
      const digit: string | undefined = /^left(Thumb|Index|Middle|Ring|Little)/.exec(
        segment.bone,
      )?.[1];
      if (digit === undefined) continue;
      for (const shape of segment.shapes) {
        if (shape.kind !== "capsule") continue;
        const frame: IAutoMovieRigidTransform = AutoMovieEngineRigidTransform.prepareCompose({
          position: segment.offset,
          rotation: segment.rotation,
        })(shape.transform);
        const point: (local: IAutoMovieVector3) => IAutoMovieVector3 = AutoMovieEngineRigidTransform.preparePoint(
          frame,
        );
        capsules.push({
          bone: segment.bone as AutoMovieHumanoidBone,
          digit,
          radius: shape.radius,
          from: point({ x: 0, y: -shape.halfLength, z: 0 }),
          to: point({ x: 0, y: shape.halfLength, z: 0 }),
        });
      }
    }
    assert.ok(capsules.length > 3, "the fixture contains multiple digit capsule chains");
    const bones = body.poseResolution.prepareBones(
      capsules.map((part: ICapsule): AutoMovieHumanoidBone => part.bone),
    );
    return (pose: IAutoMoviePose): number => {
      const frames: IAutoMovieResolvedBones = bones.map(pose);
      const axes: readonly ICapsule[] = capsules.map((part: ICapsule): ICapsule => {
        const frame: IAutoMovieResolvedBone = frames[AutoMovieEngineBoneIndex[part.bone]]!;
        const place: (point: IAutoMovieVector3) => IAutoMovieVector3 = AutoMovieEngineRigidTransform.preparePoint({
          position: frame.worldPosition, rotation: frame.worldRotation,
        });
        return { ...part, from: place(part.from), to: place(part.to) };
      });
      let nearest: number = Infinity;
      for (const [i, a] of axes.entries())
        for (const b of axes.slice(i + 1))
          if (a.digit !== b.digit)
            nearest = Math.min(nearest, AutoMovieEngineMath.segmentSegmentDistance(a.from, a.to, b.from, b.to) - a.radius - b.radius);
      return nearest;
    };
  }

  function refusal(result: ReturnType<typeof AutoMovieMotionHumanHand.sequence>): readonly [string, string] | null {
    if (result.success) return null;
    const [error] = result.errors;
    return error === undefined ? null : [error.kind, error.path];
  }

  interface ICapsule {
    bone: AutoMovieHumanoidBone;
    digit: string;
    radius: number;
    from: IAutoMovieVector3;
    to: IAutoMovieVector3;
  }

  const UP: IAutoMovieVector3 = { x: 0, y: 1, z: 0 };

  const REST: IAutoMovieMotionHumanPosture = {
    root: { x: 0, y: 0, z: 0 },
    yaw: 0,
    pitch: 0,
    roll: 0,
    joints: {},
    limbs: {},
  };

  test("Read keyed digit contacts, joint motion and refusal through `Hand.sequence`", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const context: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
      { posture: REST },
    );
    const phases: IAutoMovieMotionHumanPhases<"start" | "end" | "prepare" | "touch" | "move" | "returned"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
      phases: [
        { name: "prepare", length: 0.4, fixed: true },
        { name: "touch", length: 0.4, fixed: true },
        { name: "move", length: 0.4, fixed: true },
        { name: "returned", length: 0.4, fixed: true },
      ],
    }));
    const tip: ReturnType<typeof AutoMovieMotionHumanHandFrame.prepareOfPose> =
      AutoMovieMotionHumanHandFrame.prepareOfPose(body, "left", "indexTip");
    const entry: IAutoMovieMotionHumanHand.IFrame = tip(context.entry.pose);
    const target: IAutoMovieMotionFrameTargetWorld = {
      type: "world",
      transform: {
        position: entry.point,
        rotation: AutoMovieEngineMath.rotationBetween(
          UP,
          AutoMovieEngineVector3.scale(entry.normal, -1),
        ),
      },
    };
    const touch = { type: "contact", digit: "indexTip", target } as const;
    const pose = { type: "pose", digit: "middle", flexion: [8, 4, 2] } as const;
    const part: IAutoMovieMotionHumanPreparedPart = requireMotionValue(AutoMovieMotionHumanHand.sequence(
      context,
      {
        phases,
        side: "left",
        back: "returned",
        keys: [
          { time: "touch", digits: [touch], stop: true, event: "touched" },
          { time: "move", digits: [pose], stop: true },
        ],
      },
    ));
    assert.ok(part.events.length === 1 && part.events[0]!.name === "touched" &&
      nclose(part.events[0]!.time, 0.4, 1e-12) &&
      part.contacts.length === 1 && part.contacts[0]!.region === "indexTipLeft" &&
      nclose(part.contacts[0]!.start, 0.25, 1e-12) && nclose(part.contacts[0]!.end, 0.5, 1e-12), "contact and event retain the authored clocks");
    const motion: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(
      context,
      {
        phases,
        base: AutoMovieMotionHumanBase.entered(context, { phases }),
        parts: [part],
      },
    ));
    const read: ReturnType<typeof AutoMovieMotionHumanEvaluator.prepareRead> =
      AutoMovieMotionHumanEvaluator.prepareRead(body, motion);
    const display: ReturnType<typeof AutoMovieMotionHumanPosture.prepareDisplay> =
      AutoMovieMotionHumanPosture.prepareDisplay(body);
    const clear: (pose: IAutoMoviePose) => number = prepareCapsuleClearance(body);
    for (const [time, flexion] of [
      [1.2, 0],
      [0.8, 8],
      [0.6, 4],
      [0.4, 0],
      [0.6, 4],
    ] as const) {
      const posture: IAutoMovieMotionHumanPosture = read(
        time,
        [],
        undefined,
        REST,
      );
      const shown: IAutoMoviePose = display(posture);
      assert.ok(vclose(tip(shown).point, entry.point, 1e-6) && clear(shown) >= -1e-6, `tip matches its target and digits clear at ${time} s`);
      assert.ok(nclose(posture.joints.leftMiddleProximal![0], flexion, 1e-7), `middle finger's key or minimum-jerk midpoint at ${time} s`);
    }

    assert.deepEqual(refusal(
        AutoMovieMotionHumanHand.sequence(context, {
          phases,
          side: "left",
          keys: [
            { time: "touch", digits: [touch, { ...touch, digit: "indexPad" }] },
          ],
        }),
      ), ["parameter", "keys[0].digits[1]"], "a second spelling of the same digit refuses");
    assert.deepEqual(refusal(
        AutoMovieMotionHumanHand.sequence(context, {
          phases,
          side: "left",
          prop: "phone",
          keys: [{ time: "touch", digits: [touch] }],
        }),
      ), ["affordance", "prop"], "a prop requires custody before the sequence");
    assert.deepEqual(refusal(
        AutoMovieMotionHumanHand.sequence(context, {
          phases,
          side: "left",
          keys: [
            {
              time: "touch",
              digits: [
                {
                  ...touch,
                  target: {
                    ...target,
                    transform: {
                      ...target.transform,
                      position: { ...entry.point, x: entry.point.x + 1 },
                    },
                  },
                },
              ],
            },
          ],
        }),
      ), ["reach", "keys[0].digits[0]"], "a point a metre outside the hand's reach refuses");
  });
});

/**
 * Check the default typing overlay's clock and displayed keystrokes.
 *
 * Scenarios:
 *
 * 1. Both hands type letters and a space after a nonzero start with a pause.
 * 2. The fingertips hold the entry before typing. Both feet stay planted.
 * 3. Digit capsules clear at 30 Hz and at each press. Resampling reproduces tips.
 * 4. Invalid text, pauses, windows and keyboard placement refuse on their axes.
 *
 */
describe("hand type", () => {
  /** Check the public error category and the input that caused the refusal. */
  function expectRefusal(
    label: string,
    expected: readonly [string, string],
    result: Parameters<typeof readMotionFinding>[0],
  ): void {
    const { kind, axis } = readMotionFinding(result);
    assert.deepEqual([kind, axis], expected, label);
  }

  test("Check the default typing overlay's clock and displayed keystrokes", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const keyboard: IAutoMovieMotionHumanProp = typingWitness.keyboardAt(body);
    const context: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
      { offset: 2, props: [keyboard] },
    );
    const text: string = "fj ";
    const pauseAfter: IAutoMovieMotionHumanHand.IMeasureType["pauseAfter"] = {
      key: 1,
      duration: 0.25,
    };
    const straight: IAutoMovieMotionHumanHand.ITypeMeasure =
      requireMotionValue(AutoMovieMotionHumanHand.measureType(context, { text }));
    const paused: IAutoMovieMotionHumanHand.ITypeMeasure =
      requireMotionValue(AutoMovieMotionHumanHand.measureType(context, { text, pauseAfter }));
    const replay: IAutoMovieMotionHumanHand.ITypeMeasure =
      requireMotionValue(AutoMovieMotionHumanHand.measureType(context, { text, pauseAfter }));
    assert.ok(replay.times.length === paused.times.length &&
        replay.times.every((time, i) => nclose(time, paused.times[i]!)) &&
        nclose(replay.duration, paused.duration), "the same occurrence replays its keystroke timing");
    assert.ok(nclose(paused.times[0]!, 0.3) &&
        nclose(paused.times[1]! - straight.times[1]!, 0.25) &&
        nclose(paused.times[2]! - straight.times[2]!, 0.25) &&
        nclose(paused.duration - straight.duration, 0.25), "the fixed lead and the pause shift only later keystrokes and the end");
    const phases: IAutoMovieMotionHumanPhases<typingWitness.Instant> = typingWitness.typingPhases(
      context,
      paused.duration,
      0.2,
    );
    const props: IAutoMovieMotionHumanHand.IType<typingWitness.Instant> = {
      phases,
      start: "typing",
      keyboard: keyboard.subject,
      text,
      pauseAfter,
    };
    const frameReads: number[] = [];
    typingWitness.verifyTyping(
      {
        ...context,
        prop(subject: string): IAutoMovieMotionHumanPropReader {
          const read: IAutoMovieMotionHumanPropReader = context.prop(subject);
          return {
            ...read,
            frame(time: number): IAutoMovieRigidTransform {
              frameReads.push(time);
              return read.frame(time);
            },
          };
        },
      },
      props,
      paused,
      keyboard.frame.position,
      [
        { side: "left", x: 1.5, z: 0 },
        { side: "right", x: -1.5, z: 0 },
        { side: "right", x: -1.5, z: -2 },
      ],
    );
    assert.ok(frameReads.length === 1 &&
        nclose(frameReads[0]!, context.offset + phases.time("typing")), "the frame is read once, when typing starts");

    expectRefusal("empty text", ["parameter", "text"],
      AutoMovieMotionHumanHand.type(context, { ...props, text: "" }),
    );
    expectRefusal("unknown key", ["parameter", "text"],
      AutoMovieMotionHumanHand.type(context, { ...props, text: "#" }),
    );
    expectRefusal(
      "pause after the last key",
      ["parameter", "pauseAfter.key"],
      AutoMovieMotionHumanHand.measureType(context, {
          text,
          pauseAfter: { key: 3, duration: 1 },
        }),
    );
    expectRefusal("negative pause", ["parameter", "pauseAfter.seconds"],
      AutoMovieMotionHumanHand.measureType(context, {
        text,
        pauseAfter: { key: 1, duration: -1 },
      }),
    );
    expectRefusal("short phase", ["parameter", "typing.end"],
      AutoMovieMotionHumanHand.type(context, {
        ...props,
        phases: typingWitness.typingPhases(context, paused.duration - 0.01, 0.2),
      }),
    );
    const missing: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
      { props: [{ ...keyboard, affordances: [] }] },
    );
    expectRefusal("missing home row", ["affordance", "keyboard"],
      AutoMovieMotionHumanHand.type(missing, props),
    );
    const high: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
      {
        props: [
          {
            ...keyboard,
            frame: {
              ...keyboard.frame,
              position: {
                ...keyboard.frame.position,
                y: keyboard.frame.position.y + 1,
              },
            },
          },
        ],
      },
    );
    expectRefusal("keyboard above reach", ["reach", "keyboard"],
      AutoMovieMotionHumanHand.type(high, props),
    );
  });
});

/**
 * Check each single-handed typing base on the smaller stored body.
 *
 * Scenarios:
 *
 * 1. The right index presses the uppercase spelling of the left home key.
 * 2. The left index presses the right home key.
 * 3. Each base keeps both foot plants and the idle fingertips in place.
 *
 */
describe("hand type base", () => {
  test("Check each single-handed typing base on the smaller stored body", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("f-small");
    const keyboard: IAutoMovieMotionHumanProp = typingWitness.keyboardAt(body);
    const context: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
      { props: [keyboard] },
    );
    for (const [side, letter, x] of [
      ["right", "F", 1.5],
      ["left", "j", -1.5],
    ] as const) {
      const timing: IAutoMovieMotionHumanHand.ITypeMeasure =
        requireMotionValue(AutoMovieMotionHumanHand.measureType(context, { text: letter }));
      typingWitness.verifyTyping(
        context,
        {
          phases: typingWitness.typingPhases(context, timing.duration, 0),
          start: "typing",
          keyboard: keyboard.subject,
          text: letter,
          hands: side,
          placement: "base",
        },
        timing,
        keyboard.frame.position,
        [{ side, x, z: 0 }],
      );
    }
  });
});

/**
 * Show a two-finger stopped chord and the opposite hand sounding its strings.
 *
 * Scenarios:
 * 1. The index and middle finger approach from relaxed flexion and hold two stock
 *    fret crossings. Read both tips on the hold and capsule gaps at 60 Hz
 *    through the approach and hold.
 * 2. The other hand reaches four consecutive stock soundboard crossings at the authored
 *    seconds. Reversed string numbering mirrors both hands on the same stock placement.
 * 3. One finger cannot hold both stopped notes. Shuffled playback performs no new fits.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Names the held material contacts, physical clearance, sounding hand and refusal.
 * @evidence contracts/development/testing.md#behavioral-verification Calls Hand.voice and reads both hands through the assembled motion's public evaluator, displayed posture and body surfaces.
 * @evidence contracts/development/testing.md#independent-expectations Solves the expected fret X plane and soundboard's string projection from the stock geometry and compares displayed capsule spine distances with their radii.
 */
describe("instrument guitar chord", () => {
  test("Show a two-finger stopped chord and the opposite hand sounding its strings", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    // The passage starts at 0.5 s. The fret stops are held from 0.625 through 1.25 s.
    const hold: readonly [number, number] = [0.625, 1.25];
    const crossings: readonly number[] = [0.875, 0.9375, 1, 1.0625];
    const times: readonly number[] = [
      hold[1],
      ...crossings,
      hold[0],
      ...Array.from({ length: 38 }, (_, index: number): number => (38 + index) / 60),
      hold[0],
    ];
    for (const stopping of ["left", "right"] as const) {
      const sounding = stopping === "left" ? "right" : "left";
      // Lay the fretboard across the palm and let the fingers point along the neck.
      // At fret 12 the two played strings span 30 mm, close to the rig's natural
      // index-to-middle width. The board remains in front of the sounding hand.
      const fret: number = 12;
      const fixture = instrumentGuitarVoiceFixture(body, stopping, {
        fret,
        yaw: -90,
        point: { x: 0, y: 1.12, z: 0.52 },
        joints: {
          [`${stopping}IndexProximal`]: [35, 0, 0],
          [`${stopping}IndexIntermediate`]: [30, 0, 0],
          [`${stopping}IndexDistal`]: [20, 0, 0],
          [`${stopping}MiddleProximal`]: [35, 0, 0],
          [`${stopping}MiddleIntermediate`]: [30, 0, 0],
          [`${stopping}MiddleDistal`]: [20, 0, 0],
        },
      });
      const gap: (pose: IAutoMoviePose) => number = prepareGuitarChordGap(
        body,
        stopping,
      );
      assert(
        gap(fixture.context.entry.pose) > 0,
        `${stopping} entry digits are separate`,
      );
      const sites = stopping === "left"
        ? ["string5", "string4", "string3", "string2"] as const
        : ["string2", "string3", "string4", "string5"] as const;
      const timing = sites.map((site, index: number) => ({
        stop: 0.125,
        sound: 0.375 + index / 16,
        site,
      }));
      const common = { time: 0.25, duration: 0.5 };
      const notes = [
        { ...common, pitch: 45 + fret, digit: "indexTip", fretTiming: timing[0]! },
        { ...common, pitch: 50, fretTiming: timing[1]! },
        { ...common, pitch: 55, fretTiming: timing[2]! },
        {
          ...common,
          pitch: 59 + fret,
          digit: "middleTip",
          fretTiming: timing[3]!,
        },
      ] as const satisfies readonly IAutoMovieMotionHumanHand.IVoiceNote[];
      const request = {
        phases: fixture.phases,
        start: "start",
        time: "play",
        end: "return",
        instrument: fixture.instrument,
        notes,
      } as const;
      const part: IAutoMovieMotionHumanPreparedPart = requireMotionValue(AutoMovieMotionHumanHand.voice(
        fixture.context,
        request,
      ));
      const display = fixture.display(part);
      const preparationWork: number = fixture.work.length;
      assert(
        preparationWork > 0,
        "record the command's preparation before displaying the chord",
      );
      const index = AutoMovieMotionHumanHandFrame.prepareOfPose(
        body,
        stopping,
        "indexTip",
      );
      const middle = AutoMovieMotionHumanHandFrame.prepareOfPose(
        body,
        stopping,
        "middleTip",
      );
      const strum = AutoMovieMotionHumanHandFrame.prepareOfPose(
        body,
        sounding,
        "indexTip",
      );
      const firstStop: IAutoMovieVector3 = fixture.stop(sites[0], fret);
      const lastStop: IAutoMovieVector3 = fixture.stop(sites[3], fret);
      for (const time of times) {
        const pose: IAutoMoviePose = display(time);
        assert(
          vclose(index(pose).point, firstStop, AutoMovieEngineFilmTolerance.RIGID),
          `${stopping} index at ${time}`,
        );
        assert(
          vclose(middle(pose).point, lastStop, AutoMovieEngineFilmTolerance.RIGID),
          `${stopping} middle at ${time}`,
        );
        assert(
          gap(pose) >= -1e-6,
          `${stopping} phalanx capsules overlap at ${time}`,
        );
      }
      for (let frame: number = 0; frame / 60 < hold[0]; ++frame) {
        const time: number = frame / 60;
        assert(
          gap(display(time)) >= -1e-6,
          `${stopping} phalanx capsules overlap at ${time}`,
        );
      }
      for (const [index, time] of crossings.entries())
        assert(vclose(strum(display(time)).point, fixture.sound(sites[index]!), AutoMovieEngineFilmTolerance.RIGID),
          `${sounding} sounding contact at ${time}`,
        );
      assert.deepEqual(
        part.events.filter(({ name }) => name.startsWith("note")),
        crossings.map((time: number, index: number) => ({
          name: `note${index + 1}`,
          time,
        })),
      );
      assert.equal(
        fixture.work.length,
        preparationWork,
        "shuffled and repeated display does no fitting or searching",
      );

      const collision = AutoMovieMotionHumanHand.measureVoice(fixture.context, {
        ...request,
        notes: [...notes.slice(0, 3), { ...notes[3], digit: "indexTip" }],
      });
      assert(
        !collision.success && collision.errors[0]!.kind === "reach" && collision.errors[0]!.axis === "notes[3]",
        "a simultaneous guitar chord cannot reuse the index finger",
      );
    }
  });
});

/**
 * Play the stock guitar at its named fret and soundboard contacts.
 *
 * Scenarios:
 * 1. A stopped string reaches the crossing of the stock fret bar at onset.
 * 2. An open string is sounded at the stock soundboard projection.
 * 3. Two simultaneous stopped notes claiming the same digit are refused.
 *
 * @evidence contracts/development/testing.md#behavioral-verification The public voice, measurement and display entries expose contact and refusal on the stock guitar.
 * @evidence contracts/development/testing.md#independent-expectations The stock fret X-plane and the soundboard's orthogonal projection determine distinct expected points along the tapered string.
 */
describe("instrument guitar contact", () => {
  type Instant = "start" | "approach" | "beat" | "return" | "end";

  const X: IAutoMovieVector3 = { x: 1, y: 0, z: 0 };

  const CONTACT: IAutoMovieVector3 = { x: -0.24, y: 1.02, z: 0.34 };

  const REST: IAutoMovieMotionHumanPosture = {
    root: ZERO,
    yaw: 0,
    pitch: 0,
    roll: 0,
    limbs: {},
    joints: {
      leftUpperArm: [35, 22, 0],
      leftLowerArm: [75, 0, 0],
      rightUpperArm: [35, 22, 0],
      rightLowerArm: [75, 0, 0],
    },
  };

  test("Play the stock guitar at its named fret and soundboard contacts", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const guitar = requireArchetypeFixture(AutoMovieArchetypeGuitar.create());
    const string: IAutoMovieAffordance = guitar.affordances.find(
      ({ id }) => id === "string3",
    )!;
    const fret: IAutoMovieAffordance = guitar.affordances.find(
      ({ id }) => id === "fret2",
    )!;
    const board: IAutoMovieAffordance = guitar.affordances.find(
      ({ id }) => id === "body",
    )!;
    const center: IAutoMovieVector3 = string.frame.translation;
    const along: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
      string.frame.rotation,
      X,
    );
    const stop: IAutoMovieVector3 = AutoMovieEngineVector3.addScaled(
      center,
      along,
      (fret.frame.translation.x - center.x) / along.x,
    );
    const play: IAutoMovieVector3 = AutoMovieEngineVector3.addScaled(
      center,
      along,
      AutoMovieEngineVector3.dot(
        AutoMovieEngineVector3.subtract(board.frame.translation, center),
        along,
      ),
    );
    for (const { local, pitch, stopSide, sound, depression } of [
      {
        local: stop,
        pitch: 57,
        stopSide: "right",
        sound: "none",
        depression: 0.002,
      },
      { local: play, pitch: 55, stopSide: "left", sound: "pluck", depression: 0 },
    ] as const) {
      const frame: IAutoMovieRigidTransform = {
        position: AutoMovieEngineVector3.subtract(CONTACT, local),
        rotation: AutoMovieEngineQuaternion.identity(),
      };
      const prop: IAutoMovieMotionHumanProp = AutoMovieMotionHumanObject.prop(
        "guitar",
        guitar,
        { ...frame, fixed: true },
      );
      const context: IAutoMovieMotionHumanActionContext = motionActionContext(
        body,
        {},
        {
          posture: REST,
          props: [prop],
        },
      );
      const phases: IAutoMovieMotionHumanPhases<Instant> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(
        context,
        {
          phases: [
            { name: "approach", length: 1, fixed: true },
            { name: "beat", length: 1, fixed: true },
            { name: "return", length: 0.5, fixed: true },
          ],
        },
      ));
      const instrument: IAutoMovieMotionHumanHand.IVoiceInstrument = {
        type: "fretted",
        prop: "guitar",
        frets: 20,
        stop: stopSide,
        sound,
        strings: [{ site: "string3", pitch: 55 }],
      };
      const part: IAutoMovieMotionHumanPreparedPart = requireMotionValue(AutoMovieMotionHumanHand.voice(
        context,
        {
          phases,
          start: "start",
          time: "beat",
          end: "return",
          instrument,
          notes: [
            {
              pitch,
              time: 0,
              duration: 0.25,
              ...(sound === "none" ? { digit: "indexTip" } : {}),
            },
          ],
        },
      ));
      const motion: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
        phases,
        base: AutoMovieMotionHumanBase.entered(context, { phases }),
        parts: [part],
      }));
      const sample = AutoMovieMotionHumanEvaluator.prepareRead(body, motion);
      const show = AutoMovieMotionHumanPosture.prepareDisplay(
        body,
        context.entry.pose,
      );
      const tip = AutoMovieMotionHumanHandFrame.prepareOfPose(
        body,
        "right",
        "indexTip",
      );
      const input: IAutoMovieMotionFrameSample = {
        transform: frame,
        velocity: ZERO,
        angularVelocity: ZERO,
        acceleration: ZERO,
      };
      const onset: number = phases.time("beat");
      const point: IAutoMovieVector3 = tip(
        show(sample(onset, [input], undefined, context.entry.posture)),
      ).point;
      assert.ok(AutoMovieEngineVector3.distance(point, { ...CONTACT, y: CONTACT.y - depression }) <=
          AutoMovieEngineFilmTolerance.REFINEMENT, `the displayed ${sound} contact reaches its authored stock location`);
      assert.deepEqual(part.contacts[0]?.support, { kind: "prop", subject: "guitar", point: "string3" }, "the stroke publishes the selected string");
      if (sound === "none") {
        const chord = AutoMovieMotionHumanHand.measureVoice(context, {
          instrument: {
            ...instrument,
            strings: [...instrument.strings, { site: "string2", pitch: 59 }],
          },
          notes: [
            { pitch: 57, time: 0, duration: 0.25, digit: "indexTip" },
            { pitch: 61, time: 0, duration: 0.25, digit: "indexTip" },
          ],
        });
        assert.ok(!chord.success && chord.errors[0]!.kind === "reach" && chord.errors[0]!.axis === "notes[1]", "a single digit cannot stop two notes of the same chord");
      }
    }
  });
});

/**
 * Place the visible preparation and follow-through independently of sounding times.
 *
 * Scenarios:
 * 1. The sounding fingertip descends from the first hover, crosses two strings in
 *    reverse order at their exact seconds and lifts to the last hover on the authored clock.
 * 2. Reject an envelope with a start on its first crossing, an unplayed chord beat,
 *    and two overlapping envelopes for the same hand.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Names the distinct sounding and movement times and invalid envelopes.
 * @evidence contracts/development/testing.md#behavioral-verification Calls the public command on a fixed stock guitar and reads the shown sounding tip before, during and after its crossings.
 * @evidence contracts/development/testing.md#independent-expectations The stock projection onto each string and the default 15 mm hover determine the four material points independently of the prepared tracks.
 */
describe("instrument guitar strum envelope", () => {
  test("Place the visible preparation and follow-through independently of sounding times", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const fixture = instrumentGuitarVoiceFixture(body, "left");
    const notes: readonly IAutoMovieMotionHumanHand.IVoiceNote[] = [
      {
        pitch: 55,
        time: 0.25,
        duration: 0.5,
        fretTiming: { stop: 0.25, sound: 0.375, site: "string3" },
      },
      {
        pitch: 59,
        time: 0.25,
        duration: 0.5,
        fretTiming: { stop: 0.25, sound: 0.5, site: "string2" },
      },
    ];
    const strum: IAutoMovieMotionHumanHand.IVoiceStrum = {
      time: 0.25,
      start: 0.125,
      end: 0.625,
    };
    const request = {
      phases: fixture.phases,
      start: "start",
      time: "play",
      end: "return",
      instrument: fixture.instrument,
      notes,
      strums: [strum],
    } as const;
    const part = requireMotionValue(AutoMovieMotionHumanHand.voice(fixture.context, request));
    const display = fixture.display(part);
    const tip = AutoMovieMotionHumanHandFrame.prepareOfPose(
      body,
      "right",
      "indexTip",
    );
    const first: IAutoMovieVector3 = fixture.sound("string3");
    const last: IAutoMovieVector3 = fixture.sound("string2");
    const hover: number = 0.015;
    const bound: number = AutoMovieEngineFilmTolerance.RIGID;
    for (const [time, point] of [
      [1.125, { ...last, y: last.y + hover }],
      [0.875, first], [1, last],
      [0.625, { ...first, y: first.y + hover }],
      [0.875, first],
    ] as const)
      assert(vclose(tip(display(time)).point, point, bound), `visible strum key at ${time} s`);
    for (const [time, crossing] of [
      [0.75, first],
      [1.0625, last],
    ] as const) {
      const height: number = tip(display(time)).point.y - crossing.y;
      assert(
        bound < height && height < hover - bound,
        `visible motion between the crossing and hover at ${time} s`,
      );
    }
    assert.deepEqual(
      part.events.filter(
        ({ name }) => name.startsWith("note") || name.startsWith("strum"),
      ),
      [
        { name: "note1", time: 0.875 },
        { name: "note2", time: 1 },
        { name: "strumStart1", time: 0.625 },
        { name: "strumEnd1", time: 1.125 },
      ],
    );

    const following: IAutoMovieMotionHumanHand.IVoiceNote = {
      pitch: 55,
      time: 0.875,
      duration: 0.375,
      fretTiming: { stop: 0.875, sound: 1, site: "string3" },
    };
    const clashes = [
      { notes, strums: [{ ...strum, start: 0.375 }], axis: "strums[0]" },
      { notes, strums: [{ ...strum, time: 0.5 }], axis: "strums[0].time" },
      {
        notes: [...notes, following],
        axis: "strums[1]",
        strums: [
          { ...strum, end: 0.75 },
          { time: 0.875, start: 0.6875, end: 1.125 },
        ],
      },
    ] as const;
    for (const { notes, strums, axis } of clashes) {
      const failure: ReturnType<typeof readMotionFinding> = readMotionFinding(
        AutoMovieMotionHumanHand.voice(fixture.context, {
          ...request,
          notes,
          strums,
        }),
      );
      assert.equal(failure.kind, "parameter");
      assert.equal(failure.axis, axis);
    }
  });
});

/**
 * Keep the displayed foot and the driven plate on the authored action clock.
 *
 * Scenarios:
 * 1. Approach and return start and end on authored seconds, at a nonzero film offset.
 * 2. Two differently timed strokes drive the plate and hold the ball on it at exact
 *    event boundaries, ramp midpoints and the fully released gap.
 * 3. Unordered ramps and missing outer transfer keys refuse before fitting.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Names the transfer, physical plate drive and separate refusal scenarios.
 * @evidence contracts/development/testing.md#behavioral-verification Calls Foot.pedal and reads the combined public evaluator, event and curve output with a staged, fixed translating pedal.
 * @evidence contracts/development/testing.md#independent-expectations Uses half the declared travel at each ramp midpoint and the full held share between its exact keys. Checks ground recovery and material contact out of order.
 */
describe("instrument pedal timing", () => {
  /** Evaluate the exposed scalar polynomial segment in its own seconds. */
  function readDrive(curve: IAutoMovieMotionHumanPreparedCurve, time: number): number {
    const last: number = curve.times.length - 1;
    const clamped: number = Math.max(
      curve.times[0]!,
      Math.min(curve.times[last]!, time),
    );
    const next: number = curve.times.findIndex((key): boolean => key > clamped);
    const index: number = next === -1 ? last - 1 : next - 1;
    const offset: number = clamped - curve.times[index]!;
    const width: number = curve.degree + 1;
    let result: number = 0;
    for (let i: number = curve.degree; i >= 0; --i)
      result = result * offset + curve.coefficients[index * width + i]!;
    return result;
  }

  test("Keep the displayed foot and the driven plate on the authored action clock", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const initial: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
    );
    const seat: IAutoMovieMotionHumanSeated.ISeat = {
      at: {
        x: 0,
        y: body.measure.ankleHeight + body.measure.shank - body.measure.thighRadius,
        z: body.rest[AutoMovieEngineBoneIndex.leftFoot]!.z - 0.1,
      },
      yaw: 0,
      depth: 0.45,
    };
    const placed = requireMotionValue(AutoMovieMotionHumanBase.prepareSeating(initial, { seat }));
    const options = {
      posture: placed.read(placed.times.seated),
      base: { kind: "seated", seat } as const,
      supports: initial.entry.supports,
      offset: 9,
    };
    const seated: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
      options,
    );
    const sockets = AutoMovieMotionHumanFoot.prepareSockets(seated, {
      side: "right",
    });
    const [oldHeel, oldBall] = sockets();
    const oldAnkle: IAutoMovieVector3 = seated.entry.feet.right.ankle;
    const heel: IAutoMovieVector3 = {
      ...oldHeel!.point,
      z: oldHeel!.point.z + 0.04,
    };
    const tilt = AutoMovieEngineQuaternion.prepareAxisAngle({ x: 1, y: 0, z: 0 })(
      -12,
    );
    const relative = (point: IAutoMovieVector3): IAutoMovieVector3 => AutoMovieEngineVector3.add(
      heel,
      AutoMovieEngineQuaternion.rotateVector(
        tilt,
        AutoMovieEngineVector3.subtract(point, oldHeel!.point),
      ),
    );
    const restBall: IAutoMovieVector3 = relative(oldBall!.point);
    const rest: IAutoMovieMotionHumanFoot.IPlacement = {
      ankle: relative(oldAnkle),
      rotation: AutoMovieEngineQuaternion.multiply(
        tilt,
        seated.entry.feet.right.rotation,
      ),
    };
    const travel: number = 0.008;
    const rotation = AutoMovieEngineQuaternion.identity();
    const plate: IAutoMovieAffordance = {
      id: "plate",
      kind: "pedal",
      extent: null,
      width: 0.09,
      depth: 0.1,
      travel,
      frame: { translation: restBall, rotation, scale: { x: 1, y: 1, z: 1 } },
    };
    const pedal: IAutoMovieMotionHumanProp = {
      subject: "pedal",
      fixed: true,
      frame: { position: { x: 0, y: 0, z: 0 }, rotation },
      points: {},
      affordances: [plate],
      articulateSite: (_site: string, state: Readonly<Record<string, number>>): IAutoMovieAffordance => ({
        ...plate,
        frame: {
          ...plate.frame,
          translation: { ...restBall, y: restBall.y - (state.plate ?? 0) },
        },
      }),
    };
    let fits: number = 0;
    const context: IAutoMovieMotionHumanActionContext = {
      ...motionActionContext(body, {}, { ...options, props: [pedal] }),
      work: (work): void => {
        if (work.kind === "fit" && work.command === "AutoMovieMotionHumanFoot.pedal") ++fits;
      },
    };
    const phases: IAutoMovieMotionHumanPhases<"start" | "end" | "play"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
      phases: [{ name: "play", length: 2, fixed: true }],
    }));
    const request = {
      phases,
      side: "right",
      articulation: "plate",
      target: { type: "site", entity: "pedal", site: "plate" },
      staging: { start: 0.1, end: 1.9, clearance: 0.025, at: rest },
      presses: [
        { attack: 0.4, start: 0.56, end: 0.62, released: 0.7 },
        { attack: 0.9, start: 1.1, end: 1.1, released: 1.4, share: 0.5 },
      ],
    } as const;
    const part = requireMotionValue(AutoMovieMotionHumanFoot.pedal(context, request));
    const motion: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
      phases,
      base: AutoMovieMotionHumanBase.entered(context, { phases }),
      parts: [part],
    }));
    const read = AutoMovieMotionHumanEvaluator.prepareRead(body, motion);
    const show = (t: number): IAutoMovieMotionHumanFoot.ISocket[] =>
      sockets(read(t, [], undefined, context.entry.posture));
    const beforeReads: number = fits;
    assert(beforeReads > 0);
    const contact: number = AutoMovieEngineFilmTolerance.RIGID;
    for (const [time, share] of [
      [1.25, 0.25],
      [0.62, 1],
      [0.4, 0],
      [0.8, 0],
      [0.48, 0.5],
      [1.4, 0],
      [1.1, 0.5],
      [0.56, 1],
      [1, 0.25],
      [0.66, 0.5],
      [0.7, 0],
      [0.56, 1],
    ] as const) {
      const [shownHeel, shownBall] = show(time);
      assert(
        nclose(readDrive(motion.drives[0]!.travel, time), travel * share, 1e-10),
        `travel at ${time}`,
      );
      assert(
        nclose(shownBall!.point.y, restBall.y - travel * share, contact),
        `ball on plate at ${time}`,
      );
      assert(vclose(shownHeel!.point, heel, contact), `fixed heel at ${time}`);
    }
    for (const time of [1.65, 0.25]) {
      assert(
        show(time)[0]!.point.y > heel.y + 0.01,
        `heel clears the ground at ${time}`,
      );
      assert(
        nclose(readDrive(motion.drives[0]!.travel, time), 0, 1e-10),
        `plate idle at ${time}`,
      );
    }
    for (const time of [0.05, 0.1, 1.9, 1.95])
      assert(vclose(show(time)[1]!.point, oldBall!.point, contact), `entry plant at ${time}`);
    assert.equal(fits, beforeReads);
    assert.deepEqual(part.events, [
      { name: "pedalApproach", time: 0.1 },
      { name: "attack1", time: 0.4 },
      { name: "down1", time: 0.56 },
      { name: "up1", time: 0.62 },
      { name: "released1", time: 0.7 },
      { name: "attack2", time: 0.9 },
      { name: "down2", time: 1.1 },
      { name: "up2", time: 1.1 },
      { name: "released2", time: 1.4 },
      { name: "pedalReturn", time: 1.9 },
    ]);
    assert.equal(part.contacts[0]?.socket, "ball");
    assert.equal(part.contacts[1]?.socket, "heel");
    for (const window of part.contacts) {
      assert(nclose(window.start * phases.end, 0.4, 1e-12));
      assert(nclose(window.end * phases.end, 1.4, 1e-12));
    }
    const missing: ReturnType<typeof readMotionFinding> = readMotionFinding(
      AutoMovieMotionHumanFoot.pedal(context, {
        ...request,
        presses: [{ start: 0.56, end: 0.62 }],
      }),
    );
    assert.equal(missing.kind, "parameter");
    assert.equal(missing.axis, "staging");
    const overlap: ReturnType<typeof readMotionFinding> = readMotionFinding(
      AutoMovieMotionHumanFoot.pedal(context, {
        ...request,
        presses: [request.presses[0], { ...request.presses[1], attack: 0.69 }],
      }),
    );
    assert.equal(overlap.kind, "parameter");
    assert.equal(overlap.axis, "presses[1]");
    assert.equal(fits, beforeReads);
  });
});

/**
 * Voice MIDI pitches on the stock upright piano's ordinal keys.
 *
 * Scenarios:
 * 1. The two end pitches and middle C bind keys 1, 88 and 40.
 * 2. A pitch below the stock keyboard refuses instead of naming another site.
 * 3. The displayed fingertip reaches middle C at onset and publishes its key drive.
 *
 * @evidence contracts/development/common.md#meaningful-documentation The scenarios specify the keyboard range, the refusal and the displayed onset.
 * @evidence contracts/development/testing.md#behavioral-verification Public measurement and displayed voice playback read a stock instrument placed through the prop command.
 * @evidence contracts/development/testing.md#independent-expectations The endpoints and middle C of the 88-key keybed fix the MIDI map independently of playback, and the button travel fixes the depressed contact.
 */
describe("instrument piano contact", () => {
  const CONTACT: IAutoMovieVector3 = { x: -0.24, y: 1.02, z: 0.34 };

  const REST: IAutoMovieMotionHumanPosture = {
    root: ZERO,
    yaw: 0,
    pitch: 0,
    roll: 0,
    limbs: {},
    joints: {
      leftUpperArm: [35, 22, 0],
      leftLowerArm: [75, 0, 0],
      rightUpperArm: [35, 22, 0],
      rightLowerArm: [75, 0, 0],
    },
  };

  test("Voice MIDI pitches on the stock upright piano's ordinal keys", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const piano = requireArchetypeFixture(AutoMovieArchetypeUprightPiano.create());
    const key: IAutoMovieAffordance = piano.affordances.find(
      ({ id }) => id === "key40",
    )!;
    const travel: number = key.travel!;
    const frame: IAutoMovieRigidTransform = {
      position: AutoMovieEngineVector3.subtract(CONTACT, key.frame.translation),
      rotation: AutoMovieEngineQuaternion.identity(),
    };
    const prop: IAutoMovieMotionHumanProp = AutoMovieMotionHumanObject.prop(
      "piano",
      piano,
      { ...frame, fixed: true },
    );
    const context: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
      {
        posture: REST,
        props: [prop],
      },
    );
    const instrument: IAutoMovieMotionHumanHandVoiceKeys = {
      type: "keys",
      prop: "piano",
      travel,
    };
    const pitches: readonly number[] = [21, 60, 108];
    const measured = AutoMovieMotionHumanHand.measureVoice(context, {
      instrument,
      notes: pitches.map((pitch: number, index: number) => ({
        pitch,
        time: index,
        duration: 0.25,
      })),
    });
    assert.ok(measured.success && measured.value !== null);
    assert.deepEqual(measured.value.notes.map(({ site }) => site), ["key1", "key40", "key88"], "stock MIDI pitches bind the ordinal key labels");
    const tooLow = AutoMovieMotionHumanHand.measureVoice(context, {
      instrument,
      notes: [{ pitch: 20, time: 0, duration: 0.25 }],
    });
    assert.ok(!tooLow.success && tooLow.errors[0]!.kind === "parameter" && tooLow.errors[0]!.axis === "notes[0].pitch", "the stock piano starts at A0");
    const phases: IAutoMovieMotionHumanPhases<"start" | "end" | "approach" | "beat" | "return"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
      phases: [
        { name: "approach", length: 1, fixed: true },
        { name: "beat", length: 1, fixed: true },
        { name: "return", length: 0.5, fixed: true },
      ],
    }));
    const part: IAutoMovieMotionHumanPreparedPart = requireMotionValue(AutoMovieMotionHumanHand.voice(
      context,
      {
        phases,
        start: "start",
        time: "beat",
        end: "return",
        instrument,
        notes: [
          { pitch: 60, time: 0, duration: 0.25, side: "right", digit: "indexTip" },
        ],
      },
    ));
    const motion: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
      phases,
      base: AutoMovieMotionHumanBase.entered(context, { phases }),
      parts: [part],
    }));
    const sample = AutoMovieMotionHumanEvaluator.prepareRead(body, motion);
    const show = AutoMovieMotionHumanPosture.prepareDisplay(
      body,
      context.entry.pose,
    );
    const tip = AutoMovieMotionHumanHandFrame.prepareOfPose(
      body,
      "right",
      "indexTip",
    );
    const input: IAutoMovieMotionFrameSample = {
      transform: frame,
      velocity: ZERO,
      angularVelocity: ZERO,
      acceleration: ZERO,
    };
    const onset: number = phases.time("beat");
    const point: IAutoMovieVector3 = tip(
      show(sample(onset, [input], undefined, context.entry.posture)),
    ).point;
    assert.ok(AutoMovieEngineVector3.distance(point, { ...CONTACT, y: CONTACT.y - travel }) <=
        AutoMovieEngineFilmTolerance.REFINEMENT, "the displayed index reaches the depressed key");
    assert.deepEqual(part.drives[0]?.articulation, "key40", "the command drives the same ordinal key");
  });
});

/**
 * Cross two stock guitar strings at exact seconds in reverse declaration order.
 *
 * Scenarios:
 * 1. The sounding index reaches the body projection of each explicitly selected string.
 * 2. Contact and note events follow the two crossing times rather than the chord's beat.
 * 3. Simultaneous crossings refuse for one index strum.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Names the reversed crossings and the same-second refusal.
 * @evidence contracts/development/testing.md#behavioral-verification Places a supported stock guitar and reads the public Hand.voice output on its displayed human body.
 * @evidence contracts/development/testing.md#independent-expectations Projects the guitar body's centre onto each actual string to obtain the two expected contact points independently of the prepared wrist and finger curves.
 */
describe("instrument voice timing guitar", () => {
  const { zero: ZERO, contact: CONTACT, rest: REST } = instrumentVoiceTimingFixture;

  test("Cross two stock guitar strings at exact seconds in reverse declaration order", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const guitar = requireArchetypeFixture(AutoMovieArchetypeGuitar.create());
    const board: IAutoMovieAffordance = guitar.affordances.find(
      ({ id }) => id === "body",
    )!;
    const strings = [
      { site: "string3", pitch: 55 },
      { site: "string2", pitch: 59 },
    ] as const;
    const points: IAutoMovieVector3[] = strings.map(
      ({ site }): IAutoMovieVector3 => {
        const string: IAutoMovieAffordance = guitar.affordances.find(({ id }) => id === site)!;
        const center: IAutoMovieVector3 = string.frame.translation;
        const along: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
          string.frame.rotation,
          { x: 1, y: 0, z: 0 },
        );
        const offset: number = AutoMovieEngineVector3.dot(
          AutoMovieEngineVector3.subtract(board.frame.translation, center),
          along,
        );
        return AutoMovieEngineVector3.addScaled(center, along, offset);
      },
    );
    const frame: IAutoMovieRigidTransform = {
      position: AutoMovieEngineVector3.subtract(
        CONTACT,
        AutoMovieEngineVector3.prepareLerp(points[0]!, points[1]!)(0.5),
      ),
      rotation: AutoMovieEngineQuaternion.identity(),
    };
    const context: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
      {
        posture: REST,
        offset: 4,
        props: [
          AutoMovieMotionHumanObject.prop("guitar", guitar, {
            ...frame,
            fixed: true,
          }),
        ],
      },
    );
    const phases: IAutoMovieMotionHumanPhases<"start" | "end" | "approach" | "play" | "return"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
      phases: [
        { name: "approach", length: 0.5, fixed: true },
        { name: "play", length: 1.25, fixed: true },
        { name: "return", length: 0.25, fixed: true },
      ],
    }));
    const notes = [
      {
        pitch: 55,
        time: 0.25,
        duration: 0.375,
        fretTiming: { site: "string3", stop: 0.125, sound: 0.375 },
      },
      {
        pitch: 59,
        time: 0.25,
        duration: 0.375,
        fretTiming: { site: "string2", stop: 0.125, sound: 0.25 },
      },
    ] as const;
    const request = {
      phases,
      start: "start",
      time: "play",
      end: "return",
      instrument: {
        type: "fretted",
        prop: "guitar",
        frets: 20,
        stop: "left",
        sound: "strum",
        strings,
      },
      notes,
    } as const;
    const part = requireMotionValue(AutoMovieMotionHumanHand.voice(context, request));
    const motion: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
      phases,
      base: AutoMovieMotionHumanBase.entered(context, { phases }),
      parts: [part],
    }));
    const sample = AutoMovieMotionHumanEvaluator.prepareRead(body, motion);
    const show = AutoMovieMotionHumanPosture.prepareDisplay(
      body,
      context.entry.pose,
    );
    const tip = AutoMovieMotionHumanHandFrame.prepareOfPose(
      body,
      "right",
      "indexTip",
    );
    const input: IAutoMovieMotionFrameSample = {
      transform: frame,
      velocity: ZERO,
      angularVelocity: ZERO,
      acceleration: ZERO,
    };
    for (const [time, index] of [
      [0.875, 0],
      [0.75, 1],
      [0.875, 0],
    ] as const) {
      const point: IAutoMovieVector3 = tip(
        show(sample(time, [input], undefined, context.entry.posture)),
      ).point;
      assert(
        vclose(
          point,
          AutoMovieEngineVector3.add(frame.position, points[index]!),
          AutoMovieEngineFilmTolerance.RIGID,
        ),
        `crossing of ${strings[index].site} at ${time}`,
      );
    }
    assert.deepEqual(
      part.events.filter(({ name }) => name.startsWith("note")),
      [
        { name: "note1", time: 0.875 },
        { name: "note2", time: 0.75 },
      ],
    );
    assert.deepEqual(
      part.contacts.map(({ support, start }) => [support, start * phases.end]),
      [
        [{ kind: "prop", subject: "guitar", point: "string2" }, 0.75],
        [{ kind: "prop", subject: "guitar", point: "string3" }, 0.875],
      ],
    );
    const together = [
      { ...notes[0], fretTiming: { ...notes[0].fretTiming, sound: 0.25 } },
      notes[1],
    ] as const;
    const simultaneous: ReturnType<typeof readMotionFinding> = readMotionFinding(
      AutoMovieMotionHumanHand.voice(context, { ...request, notes: together }),
    );
    assert.equal(simultaneous.kind, "parameter");
    assert.equal(simultaneous.axis, "notes[1].fretTiming.sound");
  });
});

/**
 * Play a piano key with independent contact, depression, hold and release boundaries.
 *
 * Scenarios:
 * 1. The index follows the physical key at ramp endpoints and midpoints on a displaced clock.
 * 2. The drive and contact span retain the authored physical keys, with the note at peak travel.
 * 3. An authored stroke can turn immediately at its peak. A later attack cannot claim the
 *    same key while it is still returning from the previous stroke.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Names the physical timing and an overlapping-key refusal.
 * @evidence contracts/development/testing.md#behavioral-verification Exercises Hand.voice and Hand.measureVoice with a stock instrument and reads the displayed fitted fingertip and output keys directly.
 * @evidence contracts/development/testing.md#independent-expectations Uses the piano state's own button translation to locate the expected key at every authored boundary and half travel without reading the command's goal or fit.
 */
describe("instrument voice timing piano", () => {
  const { zero: ZERO, contact: CONTACT, rest: REST } = instrumentVoiceTimingFixture;

  test("Play a piano key with independent contact, depression, hold and release boundaries", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const piano = requireArchetypeFixture(AutoMovieArchetypeUprightPiano.create());
    const key: IAutoMovieAffordance = piano.affordances.find(
      ({ id }) => id === "key40",
    )!;
    const travel: number = key.travel!;
    const frame: IAutoMovieRigidTransform = {
      position: AutoMovieEngineVector3.subtract(CONTACT, key.frame.translation),
      rotation: AutoMovieEngineQuaternion.identity(),
    };
    const context: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
      {
        posture: REST,
        offset: 4,
        props: [
          AutoMovieMotionHumanObject.prop("piano", piano, {
            ...frame,
            fixed: true,
          }),
        ],
      },
    );
    const instrument: IAutoMovieMotionHumanHand.IVoiceInstrument = {
      type: "keys",
      prop: "piano",
      travel,
    };
    const phases: IAutoMovieMotionHumanPhases<"start" | "end" | "approach" | "play" | "return"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
      phases: [
        { name: "approach", length: 0.5, fixed: true },
        { name: "play", length: 1.25, fixed: true },
        { name: "return", length: 0.25, fixed: true },
      ],
    }));
    const note = {
      pitch: 60,
      time: 0.25,
      duration: 0.125,
      side: "right",
      digit: "indexTip",
      keyTiming: { attack: 0.125, released: 0.625 },
    } as const;
    const part = requireMotionValue(AutoMovieMotionHumanHand.voice(context, {
      phases,
      start: "start",
      time: "play",
      end: "return",
      instrument,
      notes: [note],
    }));
    const motion: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
      phases,
      base: AutoMovieMotionHumanBase.entered(context, { phases }),
      parts: [part],
    }));
    const sample = AutoMovieMotionHumanEvaluator.prepareRead(body, motion);
    const show = AutoMovieMotionHumanPosture.prepareDisplay(
      body,
      context.entry.pose,
    );
    const tip = AutoMovieMotionHumanHandFrame.prepareOfPose(
      body,
      "right",
      "indexTip",
    );
    const input: IAutoMovieMotionFrameSample = {
      transform: frame,
      velocity: ZERO,
      angularVelocity: ZERO,
      acceleration: ZERO,
    };
    for (const [time, share] of [
      [1, 0.5],
      [0.625, 0],
      [0.875, 1],
      [0.6875, 0.5],
      [1.125, 0],
      [0.75, 1],
      [1, 0.5],
    ] as const) {
      const point: IAutoMovieVector3 = tip(
        show(sample(time, [input], undefined, context.entry.posture)),
      ).point;
      assert(
        vclose(
          point,
          { ...CONTACT, y: CONTACT.y - share * travel },
          AutoMovieEngineFilmTolerance.RIGID,
        ),
        `key contact at ${time}`,
      );
    }
    assert.deepEqual(
      part.events.filter(({ name }) => name === "note1"),
      [{ name: "note1", time: 0.75 }],
    );
    assert.deepEqual(part.drives[0]?.travel.times, [0.625, 0.75, 0.875, 1.125]);
    assert(nclose(part.contacts[0]!.start * phases.end, 0.625, 1e-12));
    assert(nclose(part.contacts[0]!.end * phases.end, 1.125, 1e-12));
    const turn = AutoMovieMotionHumanHand.measureVoice(context, {
      instrument,
      notes: [{ ...note, duration: 0 }],
    });
    assert(turn.success && turn.value !== null && nclose(turn.value.duration, 0.375, 1e-12));
    const repeated = [
      note,
      { ...note, time: 0.75, keyTiming: { attack: 0.5, released: 1 } },
    ] as const;
    const overlap = AutoMovieMotionHumanHand.measureVoice(context, {
      instrument,
      notes: repeated,
    });
    assert(
      !overlap.success && overlap.errors[0]!.kind === "reach" && overlap.errors[0]!.axis === "notes[1]",
    );
  });
});

/**
 * `Hand.prepareBlend` blends two clinical joint maps linearly, each axis
 * at `a + (b - a) w`, over every bone either names, a bone a map leaves out
 * read as zero, the weight unclamped.
 *
 * Scenarios:
 *
 * 1. Weight 0 gives the first map and 1 the second.
 * 2. At 0.25 a joint from (0, 10, -20) to (40, 30, 20) is at (10, 15, -10).
 * 3. A bone only the second map names blends from zero; one only the first names
 *    blends to zero.
 * 4. The weight is not clipped: 1.5 extrapolates.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Defines unclamped linear blending over the union of clinical joint maps with absent axes read from zero.
 * @evidence contracts/development/testing.md#behavioral-verification Blends two typed maps at endpoints, one-quarter and 1.5, including both directions of omitted joints.
 * @evidence contracts/development/testing.md#independent-expectations Direct interpolation yields (10, 15, −10) at one-quarter. Missing joints converge to or from the zero tuple, and 1.5 extrapolates.
 */
describe("posture prepare human shape blend", () => {
  /** Rounding of one product and sum per angle, degrees. */
  const ROUNDING: number = 1e-12;

  test("`Hand.prepareBlend` blends two clinical joint maps linearly, each axis at `a + (b - a) w`, over every bone either names, a bone a map leaves out read as zero, the weight unclamped", () => {
    const blend: (weight: number) => IAutoMovieMotionHumanPosture["joints"] =
      AutoMovieMotionHumanHand.prepareBlend(
        { leftIndexProximal: [0, 10, -20], leftThumbProximal: [8, 0, 0] },
        { leftIndexProximal: [40, 30, 20], leftMiddleProximal: [60, 0, 0] },
      );
    function close(
      angles: readonly [number, number, number] | undefined,
      expected: readonly [number, number, number],
    ): boolean {
      return (
        angles !== undefined &&
        angles.every((v: number, i: number): boolean =>
          nclose(v, expected[i]!, ROUNDING),
        )
      );
    }

    // 1. The ends.
    assert.ok(close(blend(0).leftIndexProximal, [0, 10, -20]), "the first map");
    assert.ok(close(blend(1).leftIndexProximal, [40, 30, 20]), "the second map");

    // 2. A quarter.
    assert.ok(close(blend(0.25).leftIndexProximal, [10, 15, -10]), "a quarter");

    // 3. Bones one map leaves out.
    assert.ok(close(blend(0.5).leftMiddleProximal, [30, 0, 0]), "from zero");
    assert.ok(close(blend(0.5).leftThumbProximal, [4, 0, 0]), "to zero");

    // 4. Unclipped.
    assert.ok(close(blend(1.5).leftIndexProximal, [60, 40, 40]), "extrapolated");
  });
});
