import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieArchetypeDumbbell } from "@automovie/archetypes";
import { nclose, qclose, vclose } from "@automovie/config";
import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineFilmTolerance,
  AutoMovieEngineKinematics,
  AutoMovieEngineMath,
  AutoMovieEngineQuaternion,
  AutoMovieEngineRigidTransform,
  AutoMovieEngineTransform,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieHumanLimbGoal,
  IAutoMovieHumanoidSurfaces,
  IAutoMovieMotionFrameTargetWorld,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBase,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanExerciseKey,
  IAutoMovieMotionHumanPhases,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPrepared,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionHumanProp,
  IAutoMovieMotionHumanVariation,
  IAutoMoviePose,
  IAutoMovieQuaternion,
  IAutoMovieResolvedBone,
  IAutoMovieResolvedBones,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import {
  AutoMovieMotionHumanAuthoring,
  AutoMovieMotionHumanChain,
  AutoMovieMotionHumanEvaluator,
  AutoMovieMotionHumanObject,
  AutoMovieMotionHumanPerformance,
  AutoMovieMotionHumanPhases,
  AutoMovieMotionHumanPose,
  AutoMovieMotionHumanPosture,
} from "../index";
import {
  prepareWalkSwingSeams,
} from "../internal/body-kinematics/prepareWalkSwingSeams";
import {
  prepareHumanCollidersLowest,
} from "../internal/collider-placement/bounds/prepareHumanCollidersLowest";
import { HumanFootRotation } from "../internal/foot-support/HumanFootRotation";
import {
  prepareHumanFootOffset,
} from "../internal/jump/prepareHumanFootOffset";
import { ZERO } from "../internal/reference-frames/ZERO";
import { motionHumanBody } from "../internal/test/human/motionHumanBody";
import { makeRng } from "../internal/test/motions/authoring/makeRng";
import { humanFixtureBody } from "../internal/test/motions/humanFixtureBody";
import {
  motionActionContext,
} from "../internal/test/motions/motionActionContext";
import { preparedMotion } from "../internal/test/motions/preparedMotion";
import { requireArchetypeFixture } from "../internal/test/requireArchetypeFixture";
import { readMotionFinding } from "../internal/test/motions/readMotionFinding";
import { requireMotionValue } from "../internal/test/motions/requireMotionValue";

/**
 * The free foot inherits the actual contact pose at either swing boundary. In
 * the middle of flight, its original goal and toes stay unchanged.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Swing boundaries inherit the achieved stance foot, while unconstrained flight retains its incoming goal and toes.
 * @evidence contracts/development/testing.md#behavioral-verification Calls swing seam preparation with an out-of-axis leg goal at both endpoints and the middle share.
 * @evidence contracts/development/testing.md#independent-expectations Forward kinematics supplies an independently adjusted ankle and knee for the boundaries. At the middle, the original point, bend, rotation and toes must retain their identity.
 */
describe("actions walk swing seams", () => {
  test("The free foot inherits the actual contact pose at either swing boundary", () => {
    const body: IAutoMovieMotionHumanBody = motionHumanBody("m-average");
    const base: IAutoMovieMotionHumanPosture = {
      root: { x: 0, y: 0, z: 0 },
      yaw: 0,
      pitch: 0,
      roll: 0,
      joints: { leftToes: [-12, 0, 0] },
      limbs: {},
    };
    const resolve = AutoMovieMotionHumanPose.prepareResolve(
      motionActionContext(body, {}),
    );
    const bones = body.poseResolution.prepareBones(["leftFoot", "leftLowerLeg"]);
    const ankle = bones.map(resolve(base))[AutoMovieEngineBoneIndex.leftFoot]!
      .worldPosition;
    const goal: IAutoMovieHumanLimbGoal = {
      point: { x: ankle.x, y: ankle.y + 0.04, z: ankle.z + 0.15 },
      bend: { x: ankle.x, y: ankle.y + 0.25, z: ankle.z + 1 },
      rotation: HumanFootRotation(120, 25),
    };
    const plant: IAutoMovieHumanLimbGoal = {
      ...goal,
      planted: true,
      contact: prepareHumanFootOffset(body, "left", "mtp")(),
    };
    const tOff: number = 1;
    const tOn: number = 2;
    function at(seconds: number): IAutoMovieMotionHumanPosture {
      return {
        ...base,
        limbs: { leftLeg: seconds < tOff || seconds >= tOn ? plant : goal },
      };
    }
    const resolved: IAutoMoviePose = resolve(at(tOn));
    const held = bones.map(resolved);
    const actual = held[AutoMovieEngineBoneIndex.leftFoot]!;
    const toe: number =
      resolved.joints.find(({ bone }) => bone === "leftToes")?.flexion ?? 0;
    const prepare = prepareWalkSwingSeams(
      body,
      [{ side: "left", place: 0, off: tOff, on: tOn }],
      { left: [0], right: [] },
      (_side, seconds) => at(seconds),
    );
    assert.ok(!vclose(actual.worldPosition, goal.point, 1e-3), "the out-of-axis contact actually adjusts the requested ankle");
    for (const u of [1, 0.5, 0]) {
      const { goal: flight, joints } = prepare(
        "left",
        { off: tOff, on: tOn, place: 0, u },
        goal,
        base.joints,
      );
      if (u === 0.5) {
        assert.ok(flight.point === goal.point &&
            flight.bend === goal.bend &&
            flight.rotation === goal.rotation &&
            joints.leftToes === base.joints.leftToes, "unconstrained flight retains its original inputs");
        continue;
      }
      assert.ok(vclose(flight.point, actual.worldPosition, 1e-9) &&
          vclose(
            flight.bend,
            held[AutoMovieEngineBoneIndex.leftLowerLeg]!.worldPosition,
            1e-9,
          ) &&
          nclose(joints.leftToes![0], toe, 1e-9) &&
          vclose(
            AutoMovieEngineQuaternion.rotateVector(flight.rotation!, {
              x: 0,
              y: 0,
              z: 1,
            }),
            AutoMovieEngineQuaternion.rotateVector(actual.worldRotation, {
              x: 0,
              y: 0,
              z: 1,
            }),
            1e-9,
          ), "the boundary carries the achieved ankle, knee, and toes");
    }
  });
});

/**
 * The pose owner holds key postures and moves between them by the phases'
 * minimum-jerk path through them, adds angles over the posture before it, and places the
 * root rigidly along keys in the entry's frame.
 *
 * On a trained m-average performer standing at the origin facing +Z, over a
 * reach's phases (keys at `start`, `contact` and `end`):
 *
 * Scenarios:
 *
 * 1. Two key postures are held exactly at their instants; at the midpoint
 *    second between them, where the minimum-jerk share is one half, the
 *    root, the yaw and a joint each stand halfway.
 * 2. Three keys moving the root forward pass the middle key without stopping:
 *    the rate there is the same from either side and not zero, and the path
 *    is at rest only at the first and the last key.
 * 3. Keys refuse: one key on `keys`; an instant not after the one before on
 *    `keys[1].time`; a limb goal differing from the first key's on
 *    `keys[1].posture.limbs`.
 * 4. Added angles land on the posture before them; the part is one
 *    `layer`-stage modifier on the angles' channels.
 * 5. The root's keys in the entry frame: an identity key holds the entry's
 *    root and heading; a key 1 m forward and pitched 30 degrees places the
 *    root 1 m ahead with a pitch of 30; the midpoint second is halfway, 0.5 m
 *    and 15 degrees. The part is a primitive on the root and the trunk.
 * 6. An added neck flexion given as a skill range (10 degrees novice, 20
 *    elite, no scatter) adds 10 for a novice and 20 for an elite, reports the
 *    one reading, and replays for the same performer. A literal angle reports
 *    an empty variation list.
 *
 * @evidence contracts/development/common.md#meaningful-documentation The scenarios name the key interpolation, the refusals, the additive layer and the root's placement.
 * @evidence contracts/development/testing.md#behavioral-verification Builds pose parts through the owner and reads their writers' postures and refusals.
 * @evidence contracts/development/testing.md#independent-expectations The midpoint values are the keys' means by the minimum-jerk profile's symmetry, and the root's placement is the entry frame composed with the key by hand.
 */
describe("pose", () => {
  test("The pose owner holds key postures and moves between them by the phases' minimum-jerk path through them, adds angles over the posture before it, and places the root rigidly along keys in the entry's frame", async () => {
    const body = await humanFixtureBody("m-average");
    const context: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
    );
    const entry: IAutoMovieMotionHumanPosture = context.entry.posture;
    const phases: IAutoMovieMotionHumanPhases = requireMotionValue(AutoMovieMotionHumanPhases.of(
      context,
      { approach: 0.6, hold: 0.5, release: 0.4 },
    ));
    function reader(part: IAutoMovieMotionHumanPreparedPart) {
      const motion: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
        phases,
        base: preparedMotion.part(),
        parts: [part],
      }));
      const read = AutoMovieMotionHumanEvaluator.prepareRead(body, motion);
      return (time: number) => read(time, [], undefined, entry);
    }
    const start: number = phases.time("start");
    const contact: number = phases.time("contact");
    const end: number = phases.time("end");
    const middle: number = (start + end) / 2;

    const low: IAutoMovieMotionHumanPosture = {
      ...entry,
      root: AutoMovieEngineVector3.add(entry.root, { x: 0, y: -0.4, z: 0.2 }),
      yaw: entry.yaw + 40,
      joints: { ...entry.joints, spine: [30, 0, 0] },
    };
    const keyed: IAutoMovieMotionHumanPreparedPart = requireMotionValue(AutoMovieMotionHumanPose.keys(
      context,
      {
        phases,
        keys: [
          { time: "start", posture: entry },
          { time: "end", posture: low },
        ],
      },
    ));
    const write = reader(keyed);
    const spine = (posture: IAutoMovieMotionHumanPosture): number =>
      posture.joints.spine?.[0] ?? 0;
    assert.ok(vclose(write(start).root, entry.root, 1e-12) &&
        vclose(write(end).root, low.root, 1e-12) &&
        nclose(write(end).yaw, low.yaw, 1e-12) &&
        vclose(
          write(middle).root,
          AutoMovieEngineVector3.prepareLerp(entry.root, low.root)(0.5),
          1e-9,
        ) &&
        nclose(write(middle).yaw, entry.yaw + 20, 1e-9) &&
        nclose(spine(write(middle)), (spine(entry) + 30) / 2, 1e-9), "keys are held at their instants and stand halfway at the midpoint");

    // Three keys moving the root on: the body passes the middle key without
    // stopping, its rate the same from either side and not zero.
    const through: IAutoMovieMotionHumanPreparedPart = requireMotionValue(AutoMovieMotionHumanPose.keys(
      context,
      {
        phases,
        keys: [
          { time: "start", posture: entry },
          {
            time: "contact",
            posture: {
              ...entry,
              root: AutoMovieEngineVector3.add(entry.root, { x: 0, y: 0, z: 0.5 }),
            },
          },
          {
            time: "end",
            posture: {
              ...entry,
              root: AutoMovieEngineVector3.add(entry.root, { x: 0, y: 0, z: 1.5 }),
            },
          },
        ],
      },
    ));
    const moving = reader(through);
    const z = (seconds: number): number => moving(seconds).root.z;
    const h: number = 1e-5;
    const leftRate: number = (z(contact) - z(contact - h)) / h;
    const rightRate: number = (z(contact + h) - z(contact)) / h;
    assert.ok(leftRate > 0.1 &&
        nclose(leftRate, rightRate, 1e-3) &&
        nclose((z(start + h) - z(start)) / h, 0, 1e-3) &&
        nclose((z(end) - z(end - h)) / h, 0, 1e-3), "an interior key is passed at a continuous, non-zero rate; the ends are at rest");

    function refusedOn(axis: string, result: ReturnType<typeof AutoMovieMotionHumanPose.keys>): boolean {
      return !result.success && result.value === null &&
        result.errors[0]?.kind === "parameter" && result.errors[0]?.axis === axis;
    }
    assert.ok(refusedOn("keys",
        AutoMovieMotionHumanPose.keys(context, {
          phases,
          keys: [{ time: "start", posture: entry }],
        }),
      ) &&
        refusedOn("keys[1].time",
          AutoMovieMotionHumanPose.keys(context, {
            phases,
            keys: [
              { time: "contact", posture: entry },
              { time: "start", posture: low },
            ],
          }),
        ) &&
        refusedOn("keys[1].posture.limbs",
          AutoMovieMotionHumanPose.keys(context, {
            phases,
            keys: [
              { time: "start", posture: entry },
              { time: "contact", posture: { ...low, limbs: { rightArm: { point: low.root, bend: low.root } } } },
            ],
          }),
        ), "keys refuse one key, a falling instant and a moving limb goal");

    const added: IAutoMovieMotionHumanPreparedPart = requireMotionValue(AutoMovieMotionHumanPose.add(
      context,
      { phases, start: "start", end: "end", angles: { neck: [12, 0, 0] } },
    ));
    const layered = reader(added)(contact);
    assert.ok(nclose(
        (layered.joints.neck?.[0] ?? 0) - (entry.joints.neck?.[0] ?? 0),
        12,
        1e-12,
      ) &&
        added.tracks.every((track) => track.type === "joint" && track.bone === "neck" && track.blend === "add"), "added angles land on the posture before them in one layer-stage modifier");

    const pitched: IAutoMovieQuaternion = {
      x: Math.sin(Math.PI / 12),
      y: 0,
      z: 0,
      w: Math.cos(Math.PI / 12),
    };
    const placed: IAutoMovieMotionHumanPreparedPart = requireMotionValue(AutoMovieMotionHumanPose.root(
      context,
      {
        phases,
        keys: [
          {
            time: "start",
            root: {
              position: { x: 0, y: 0, z: 0 },
              rotation: { x: 0, y: 0, z: 0, w: 1 },
            },
          },
          {
            time: "end",
            root: { position: { x: 0, y: 0, z: 1 }, rotation: pitched },
          },
        ],
      },
    ));
    const rooted = reader(placed);
    // The entry frame: the entry's root and heading; its forward axis carries
    // the key's metre, and a pitch about its left axis adds to the entry's.
    const pitch: number = (entry.pitch * Math.PI) / 180;
    const forward: IAutoMovieVector3 = {
      x: 0,
      y: -Math.sin(pitch),
      z: Math.cos(pitch),
    };
    assert.ok(entry.yaw === 0 &&
        entry.roll === 0 &&
        vclose(rooted(start).root, entry.root, 1e-12) &&
        nclose(rooted(start).pitch, entry.pitch, 1e-9) &&
        vclose(
          rooted(end).root,
          AutoMovieEngineVector3.add(entry.root, forward),
          1e-9,
        ) &&
        nclose(rooted(end).pitch, entry.pitch + 30, 1e-6) &&
        vclose(
          rooted(middle).root,
          AutoMovieEngineVector3.add(
            entry.root,
            AutoMovieEngineVector3.scale(forward, 0.5),
          ),
          1e-9,
        ) &&
        nclose(rooted(middle).pitch, entry.pitch + 15, 1e-6) &&
        placed.tracks.length === 1 && placed.tracks[0]!.type === "root", "the root's keys place it in the entry frame and move halfway at the midpoint");

    const NOD: IAutoMovieMotionHumanVariation.IRange = {
      key: "test.nod",
      novice: 10,
      elite: 20,
      unit: "degrees",
      source: { type: "cited", citation: "a test range" },
    };
    const ranged = (level: "novice" | "elite") => {
      const part: IAutoMovieMotionHumanPreparedPart = requireMotionValue(AutoMovieMotionHumanPose.add(
        {
          ...context,
          skill: motionActionContext.skill(
            level === "novice" ? 0 : 1,
            context.skill.seed,
          ),
        },
        { phases, start: "start", end: "end", angles: { neck: [NOD, 0, 0] } },
      ));
      const written = reader(part)(contact);
      return {
        added: written.joints.neck![0] - (entry.joints.neck?.[0] ?? 0),
        variations: part.variations,
      };
    };
    const novice = ranged("novice");
    assert.ok(nclose(novice.added, 10, 1e-9) &&
        nclose(ranged("elite").added, 20, 1e-9) &&
        novice.variations.length === 1 &&
        novice.variations[0]!.key === "test.nod" &&
        JSON.stringify(ranged("novice")) === JSON.stringify(novice), "a ranged angle is read at the performer's skill and reported");
    assert.deepEqual(added.variations, [], "a literal angle reports no variations");
  });
});

/**
 * Check keyed exercise playback with fixed support or a held load.
 *
 * Scenarios:
 * 1. A keyed push-up keeps both palms and toes at their staged stations.
 * 2. A keyed curl preserves the wrist-relative dumbbell and its finger closure.
 */
describe("pose exercise", () => {
  /**
   * A shallow keyed push-up keeps its staged palm and toe stations.
   *
   * Scenarios:
   *
   * 1. The elbows bend at the bottom and both palms and toes remain within
   *    the site bound at the keys and two interior samples.
   * 2. All four contact windows bear throughout the repetition.
   * 3. Repeating the bottom instant refuses the second key.
   *
   */
  async function checkSupportedPushUp(): Promise<void> {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const standing: IAutoMovieMotionHumanPosture = motionActionContext(
      body,
      {},
    ).entry.posture;
    const top: IAutoMovieMotionHumanExerciseKey.IKey = {
      ...UPRIGHT,
      pitch: 68,
      joints: {
        leftUpperArm: [68, 5, 0],
        rightUpperArm: [68, 5, 0],
        leftLowerArm: [5, 0, 0],
        rightLowerArm: [5, 0, 0],
        leftHand: [-90, 0, 0],
        rightHand: [-90, 0, 0],
        leftToes: [70, 0, 0],
        rightToes: [70, 0, 0],
      },
    };
    const bottom: IAutoMovieMotionHumanExerciseKey.IKey = {
      ...top,
      joints: {
        ...top.joints,
        leftUpperArm: [62, 5, 0],
        rightUpperArm: [62, 5, 0],
        leftLowerArm: [17, 0, 0],
        rightLowerArm: [17, 0, 0],
      },
    };
    const context: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
      {
        supports: [],
        posture: {
          ...standing,
          root: { ...standing.root, y: 1 },
          pitch: top.pitch,
          joints: top.joints,
          limbs: {},
        },
      },
    );
    const phases: IAutoMovieMotionHumanPhases<PushUpInstant> =
      requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
        phases: [
          { name: "lower", length: 1, fixed: true },
          { name: "bottom", length: 1, fixed: true },
        ],
      }));
    const { regions, sockets }: IAutoMovieHumanoidSurfaces.ISurfaces = body.surfaces;
    const sites: readonly IStation[] = [
      { frame: regions.palmLeft, effector: { type: "hand", side: "left" } },
      { frame: regions.palmRight, effector: { type: "hand", side: "right" } },
      {
        frame: sockets.toeLeft,
        effector: { type: "foot", side: "left", point: "toe" },
      },
      {
        frame: sockets.toeRight,
        effector: { type: "foot", side: "right", point: "toe" },
      },
    ];
    const entry: IAutoMovieResolvedBones = body.poseResolution.resolveMap(
      context.entry.pose,
    );
    const stations = sites.map(({ frame, effector }: IStation) => {
      const pointAt = AutoMovieEngineKinematics.prepareResolveAutoMovieHumanoidSurfacePointNormal(
        frame,
      );
      const slot: number = AutoMovieEngineBoneIndex[frame.bone];
      const { point, normal } = pointAt(entry[slot]!);
      const target: IAutoMovieMotionFrameTargetWorld = {
        type: "world",
        transform: {
          position: point,
          rotation: AutoMovieEngineMath.rotationBetween(
            UP,
            AutoMovieEngineVector3.scale(normal, -1),
          ),
        },
      };
      return {
        contact: { effector, target },
        point,
        read: (bones: IAutoMovieResolvedBones): IAutoMovieVector3 => pointAt(bones[slot]!).point,
      };
    });
    const keys: readonly IAutoMovieMotionHumanBase.ISupportKey<PushUpInstant>[] = [
      { time: "start", posture: top },
      { time: "bottom", posture: bottom, stop: true },
      { time: "end", posture: top },
    ];
    const support = {
      contacts: stations.map(({ contact }) => contact),
      balance: "free",
      ends: "leaning",
    } as const;
    const base: IAutoMovieMotionHumanPreparedPart = requireMotionValue(AutoMovieMotionHumanPose.exercise(
      context,
      {
        phases,
        keys,
        support,
      },
    ));
    const plan: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(
      context,
      {
        phases,
        base,
        parts: [],
      },
    ));
    assert.deepEqual(plan.contacts.map((contact) =>
      [contact.part, contact.kind, contact.socket]), [
      ["leftHand", "bear", undefined],
      ["rightHand", "bear", undefined],
      ["leftFoot", "plant", "toe"],
      ["rightFoot", "plant", "toe"],
    ], "two bearing palms and two planted toes");
    assert.ok(plan.contacts.every(({ start, end }) => nclose(start, 0) && nclose(end, 1)), "all stations bear throughout the repetition");

    const read = AutoMovieMotionHumanEvaluator.prepareRead(body, plan);
    const display = AutoMovieMotionHumanPosture.prepareDisplay(body);
    for (const time of [1, 0.5, 1.5, 0, 1]) {
      const pose: IAutoMoviePose = display(
        read(time, [], undefined, context.entry.posture),
      );
      const bones: IAutoMovieResolvedBones = body.poseResolution.resolveMap(pose);
      for (const station of stations)
        assert.ok(AutoMovieEngineVector3.distance(station.read(bones), station.point) <=
            AutoMovieEngineFilmTolerance.SITE, `${station.contact.effector.type} station at ${time}s`);
    }
    const flexion = (time: number): number =>
      read(
        time,
        [],
        ["rightArm"],
        context.entry.posture,
      ).joints.rightLowerArm![0];
    assert.ok(flexion(1) > flexion(0) + 3 && flexion(1) > flexion(1.9) + 3, "the bottom bends the elbow before it extends again");
    const refusal: ReturnType<typeof readMotionFinding> = readMotionFinding(AutoMovieMotionHumanPose.exercise(context, {
        phases,
        keys: [keys[1]!, keys[1]!],
        support,
      }));
    assert.deepEqual([refusal?.kind, refusal?.path], ["parameter", "keys[1].time"], "two keys at one instant");
  }

  /**
   * A keyed curl moves its initial dumbbell in the same hand-relative frame.
   *
   * Scenarios:
   *
   * 1. The elbow flexes through a named stop while the held dumbbell moves.
   * 2. The wrist-relative prop frame and finger closure replay across the curl.
   * 3. A load absent from the named hand refuses on the prop.
   *
   */
  async function checkHeldDumbbellCurl(): Promise<void> {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const subject: string = "lifter";
    const prop: IAutoMovieMotionHumanProp = {
      ...AutoMovieMotionHumanObject.prop(
        "dumbbell",
        requireArchetypeFixture(AutoMovieArchetypeDumbbell.create({})),
        { at: ZERO, yaw: 0 },
      ),
      held: { subject, side: "right", site: "grip" },
    };
    const performance: AutoMovieMotionHumanPerformance = new AutoMovieMotionHumanPerformance({
      seed: "keyed-curl",
      performers: [{ subject, body, at: ZERO, yaw: 0, proficiency: { type: "level", level: "trained" } }],
      props: [prop],
      composition: AutoMovieMotionHumanChain.subject(subject).play({
        name: "keyedCurl",
        params: {},
        template: (context: IAutoMovieMotionHumanActionContext): IAutoMovieMotionHumanPrepared => {
          const phases = curlPhases(context);
          return requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
            phases,
            base: requireMotionValue(AutoMovieMotionHumanPose.exercise(context, {
              phases,
              keys: CURL,
              load: { prop: prop.subject },
            })),
            parts: [],
          }));
        },
      }).node,
    });
    const motion: IAutoMovieMotionHumanPrepared = performance.segments(
      subject,
    )[0]!.motion;
    assert.deepEqual(motion.holds.map(({ side, prop }) => [side, prop]), [["right", prop.subject]], "the exercise publishes its load's custody");
    assert.ok(motion.contacts.some(
      ({ part, kind, support, start, end }) =>
        part === "rightHand" && kind === "grip" && support.kind === "prop" &&
        support.subject === prop.subject && nclose(start, 0) && nclose(end, 1),
    ), "the grip spans the whole exercise");
    const bonesAt: (time: number) => IAutoMovieResolvedBones = performance.bones(
      subject,
    );
    const poseAt: (time: number) => IAutoMoviePose = performance.pose(subject);
    const propAt: (time: number) => IAutoMovieRigidTransform = performance.prop(
      prop.subject,
    );
    const relative = (time: number): IAutoMovieRigidTransform => {
      const wrist: IAutoMovieResolvedBone = bonesAt(
        time,
      )[AutoMovieEngineBoneIndex.rightHand]!;
      return AutoMovieEngineRigidTransform.prepareRelative({
        position: wrist.worldPosition,
        rotation: wrist.worldRotation,
      })(propAt(time));
    };
    const flexion = (pose: IAutoMoviePose): number =>
      pose.joints.find(({ bone }) => bone === "rightLowerArm")!.flexion ?? 0;
    const finger = (pose: IAutoMoviePose): number =>
      pose.joints.find(({ bone }) => bone === "rightIndexProximal")!.flexion ?? 0;
    const initial: IAutoMovieRigidTransform = relative(0.2);
    const initiallyClosed: number = finger(poseAt(0.2));
    assert.ok(nclose(flexion(poseAt(1)), 50, 1e-6) &&
        nclose(flexion(poseAt(0.999)), 50, 1e-3) &&
        nclose(flexion(poseAt(1.001)), 50, 1e-3), "the authored middle flexion stops");
    assert.ok(AutoMovieEngineVector3.distance(propAt(0.2).position, propAt(1.8).position) > 0.05, "the dumbbell moves with the curl");
    for (const time of [1.8, 0.6, 1.8]) {
      const frame: IAutoMovieRigidTransform = relative(time);
      assert.ok(vclose(frame.position, initial.position, 1e-6) &&
        qclose(frame.rotation, initial.rotation, 1e-9), `dumbbell attachment at ${time}s`);
      assert.ok(nclose(finger(poseAt(time)), initiallyClosed, 1e-6), `finger closure at ${time}s`);
    }
    assert.ok(initiallyClosed > 1, "the curl keeps the closed digit instead of its keyed zero");

    const empty: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
    );
    const refusal: ReturnType<typeof readMotionFinding> = readMotionFinding(
      AutoMovieMotionHumanPose.exercise(empty, {
        phases: curlPhases(empty),
        keys: CURL,
        load: { prop: prop.subject, hand: "left" },
      }),
    );
    assert.deepEqual([refusal.kind, refusal.path], ["affordance", "prop"], "a load must already be held");
  }

  interface IStation {
    frame: IAutoMovieHumanoidSurfaces.IFrame;
    effector: IAutoMovieMotionHumanBase.ISupportEffector;
  }

  type PushUpInstant = "start" | "lower" | "bottom" | "end";

  type CurlInstant = "start" | "curl" | "middle" | "end";

  function curlPhases(context: IAutoMovieMotionHumanActionContext): IAutoMovieMotionHumanPhases<CurlInstant> {
    return requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
      phases: [
        { name: "curl", length: 1, fixed: true },
        { name: "middle", length: 1, fixed: true },
      ],
    }));
  }

  const UP: IAutoMovieVector3 = { x: 0, y: 1, z: 0 };

  const UPRIGHT: IAutoMovieMotionHumanExerciseKey.IKey = {
    pitch: 0,
    roll: 0,
    yaw: 0,
    lift: 0,
    joints: {},
  };

  const CURL: readonly IAutoMovieMotionHumanBase.ISupportKey<CurlInstant>[] = [
    {
      time: "start",
      posture: {
        ...UPRIGHT,
        joints: { rightLowerArm: [20, 0, 0], rightIndexProximal: [0, 0, 0] },
      },
    },
    {
      time: "middle",
      stop: true,
      posture: {
        ...UPRIGHT,
        joints: { rightLowerArm: [50, 0, 0], rightIndexProximal: [0, 0, 0] },
      },
    },
    {
      time: "end",
      posture: {
        ...UPRIGHT,
        joints: { rightLowerArm: [80, 0, 0], rightIndexProximal: [0, 0, 0] },
      },
    },
  ];

  test("Check keyed exercise playback with fixed support or a held load", async () => {
    await checkSupportedPushUp();
    await checkHeldDumbbellCurl();
  });
});

/**
 * The pose owner's lying attitude, its rest on a support and its pivot.
 *
 * On a trained m-average performer, over a reach's phases (keys at `start`
 * and `end`, with an interior `contact` for the held-joint case):
 *
 * 1. `lain` inverts `lying` for headings and turns around the circle, the
 *    turn read in (-180, 180].
 * 2. Keys with a lying attitude roll the body about its long axis: halfway
 *    between turns of 0 and 180 degrees the body lies on its left side, its
 *    attitude exactly `lying` at a turn of 90, which a chart of yaw, pitch and
 *    roll interpolated between the two keys does not reach.
 * 3. With the floor's surface as the support, every written posture's lowest
 *    collider lies at height zero to film precision, whatever root height
 *    the keys state. The endpoints and the side-lying key touch exactly.
 * 4. With the hips as the pivot, the keys' root X and Z are the hips' place:
 *    every written posture stands its hips there.
 * 5. The rested samples read forward and shuffled are identical.
 * 6. A joint held over the last two keys stays exactly at its value between
 *    them and never passes it on the way in, while the root, still moving,
 *    passes the middle key at a non-zero rate.
 * 7. Keys refuse a lying attitude given in one key and not another, on
 *    `keys[1].lying`.
 *
 * @evidence contracts/development/common.md#meaningful-documentation The scenarios name the inverse attitude, the roll, the rest and the pivot.
 * @evidence contracts/development/testing.md#behavioral-verification Builds pose parts through the owner and reads their writers' postures, colliders and bones.
 * @evidence contracts/development/testing.md#independent-expectations The rest is the lowest displayed collider at y = 0 and the pivot the keys' stated place, both measured on the posed bones.
 */
describe("pose support", () => {
  test("The pose owner's lying attitude, its rest on a support and its pivot", async () => {
    const body = await humanFixtureBody("m-average");
    const context: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
    );
    const entry: IAutoMovieMotionHumanPosture = context.entry.posture;
    const phases: IAutoMovieMotionHumanPhases = requireMotionValue(AutoMovieMotionHumanPhases.of(
      context,
      { approach: 0.8, hold: 0.2, release: 0.4 },
    ));
    function reader(part: IAutoMovieMotionHumanPreparedPart) {
      const motion: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
        phases,
        base: preparedMotion.part(),
        parts: [part],
      }));
      const read = AutoMovieMotionHumanEvaluator.prepareRead(body, motion);
      return (time: number) => read(time, [], undefined, entry);
    }
    const start: number = phases.time("start");
    const contact: number = phases.time("contact");
    const end: number = phases.time("end");
    const middle: number = (start + end) / 2;

    // The round trip passes the yaw, pitch and roll chart at its singular pitch
    // of -90 degrees on the back and face down (turns 0 and 180), where the
    // chart reads the whole turn as yaw; the heading still comes back exactly.
    let inverse: boolean = true;
    for (const yaw of [-170, -60, 0, 45, 120])
      for (const turn of [-150, -90, 0, 30, 90, 179]) {
        const read = AutoMovieMotionHumanPose.lain(
          AutoMovieMotionHumanPose.lying({ yaw, turn }),
        );
        inverse &&= nclose(read.yaw, yaw, 1e-9) && nclose(read.turn, turn, 1e-9);
      }
    assert.ok(inverse, "lain inverts lying");

    const display = AutoMovieMotionHumanPosture.prepareDisplay(body);
    const lowest = prepareHumanCollidersLowest(body);
    const bones = (posture: IAutoMovieMotionHumanPosture) => body.poseResolution.resolveMap(
      display(posture),
    );
    // The keys' root heights differ and are not the rest; the support decides.
    const lying = (y: number): IAutoMovieMotionHumanPosture => ({
      ...entry,
      root: { x: 0.5, y, z: -0.2 },
      joints: {},
      limbs: {},
    });
    const rolled: IAutoMovieMotionHumanPreparedPart =
      requireMotionValue(AutoMovieMotionHumanPose.keys(context, {
        phases,
        keys: [
          { time: "start", lying: { yaw: 30, turn: 0 }, posture: lying(0.4) },
          { time: "end", lying: { yaw: 30, turn: 180 }, posture: lying(-0.3) },
        ],
        support: { type: "surface", under: { x: 0.5, y: 0, z: -0.2 } },
        pivot: "hips",
      }));
    const write = reader(rolled);
    const side = AutoMovieMotionHumanPose.lying({ yaw: 30, turn: 90 });
    assert.ok(nclose(write(middle).yaw, side.yaw, 1e-9) &&
        nclose(write(middle).pitch, side.pitch, 1e-9) &&
        nclose(write(middle).roll, side.roll, 1e-9), "lying keys roll the body onto its side halfway");
    for (const seconds of [end, start, middle]) {
      const shown: IAutoMovieResolvedBones = bones(write(seconds));
      assert.ok(nclose(lowest(shown), 0, 1e-9), `the support rests the lowest collider on the floor at ${seconds} s`);
      const hips: IAutoMovieResolvedBone = shown[AutoMovieEngineBoneIndex.hips]!;
      assert.ok(nclose(hips.worldPosition.x, 0.5, 1e-9) &&
          nclose(hips.worldPosition.z, -0.2, 1e-9), `the pivot stands the hips on the keys' place at ${seconds} s`);
    }

    // Determinism: the samples read forward and in a shuffled order are bit
    // identical, since each write is a closed form of its second.
    const seconds: number[] = Array.from(
      { length: 12 },
      (_: unknown, i: number): number => start + ((end - start) * i) / 11,
    );
    for (const t of seconds) {
      const shown: IAutoMovieResolvedBones = bones(write(t));
      const hip: IAutoMovieVector3 = shown[AutoMovieEngineBoneIndex.hips]!.worldPosition;
      assert.ok(nclose(lowest(shown), 0, AutoMovieEngineFilmTolerance.REFINEMENT) &&
          nclose(hip.x, 0.5, AutoMovieEngineFilmTolerance.REFINEMENT) &&
          nclose(hip.z, -0.2, AutoMovieEngineFilmTolerance.REFINEMENT), `support and pivot stay within film precision at ${t} s`);
    }
    const forward: string[] = seconds.map((s: number): string =>
      JSON.stringify(write(s)),
    );
    const shuffled: string[] = new Array<string>(seconds.length);
    for (let i: number = 0; i < seconds.length; ++i) {
      const j: number = (i * 5) % seconds.length;
      shuffled[j] = JSON.stringify(write(seconds[j]!));
    }
    assert.deepEqual(shuffled, forward, "samples read in any order agree");

    // A joint held over two keys stays exactly there between them, and the
    // move into the held value never passes it, though the root keeps moving
    // through the middle key.
    const held: IAutoMovieMotionHumanPreparedPart =
      requireMotionValue(AutoMovieMotionHumanPose.keys(context, {
        phases,
        keys: [
          { time: "start", posture: { ...entry, joints: { spine: [0, 0, 0] } } },
          {
            time: "contact",
            posture: {
              ...entry,
              root: { ...entry.root, z: entry.root.z + 0.4 },
              joints: { spine: [40, 0, 0] },
            },
          },
          {
            time: "end",
            posture: {
              ...entry,
              root: { ...entry.root, z: entry.root.z + 1.2 },
              joints: { spine: [40, 0, 0] },
            },
          },
        ],
      }));
    const readHeld = reader(held);
    const spine = (seconds: number): number =>
      readHeld(seconds).joints.spine![0];
    let holds: boolean = true;
    let bounded: boolean = true;
    for (let i: number = 0; i <= 16; ++i) {
      const between: number = i === 16
        ? end * (1 - Number.EPSILON)
        : contact + ((end - contact) * i) / 16;
      holds &&= nclose(spine(between), 40, 1e-9);
      const rising: number = start + ((contact - start) * i) / 16;
      bounded &&= spine(rising) <= 40 + 1e-9 && spine(rising) >= -1e-9;
    }
    const z = (seconds: number): number =>
      readHeld(seconds).root.z;
    assert.ok(holds && bounded && (z(contact + 1e-4) - z(contact)) / 1e-4 > 0.1, "a held joint stays put between its keys and never overshoots into them");

    const mixed: ReturnType<typeof AutoMovieMotionHumanPose.keys> =
      AutoMovieMotionHumanPose.keys(context, {
        phases,
        keys: [
          { time: "start", lying: { yaw: 0, turn: 0 }, posture: entry },
          { time: "contact", posture: entry },
        ],
      });
    assert.ok(!mixed.success, "a lying attitude in one key only is refused");
    assert.equal(mixed.value, null);
    assert.equal(mixed.errors[0]?.kind, "parameter");
    assert.equal(mixed.errors[0]?.axis, "keys[1].lying");
  });
});

/**
 * `Pose.heading` composes a posture's heading as yaw about world +Y,
 * then pitch about the turned +X, then roll about the turned +Z, normalized;
 * `angles` inverts it: yaw = atan2(f.x, f.z), pitch = −asin f.y, roll =
 * atan2(l.y, u.y) of the turned forward f, left l and up u.
 *
 * Scenarios:
 *
 * 1. Yaw 90 alone turns forward (+Z) to +X and keeps up.
 * 2. Pitch 30 alone tips forward to (0, −½, √3/2).
 * 3. Headings (30, 20, −15), (−120, −45, 60) and (179, 10, 5) read back their own
 *    angles.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Defines normalized yaw, pitch and roll composition and their inverse on the current body frame.
 * @evidence contracts/development/testing.md#behavioral-verification Builds isolated yaw and pitch plus three compound rotations, then uses the heading readback.
 * @evidence contracts/development/testing.md#independent-expectations A 90° yaw maps forward to +X. Pitch 30° gives (0, −1/2, √3/2), and authored angle triples set the inverse references.
 */
describe("posture heading", () => {
  /** Rounding of three quaternion products and their inverse, degrees. */
  const ROUNDING: number = 1e-9;

  test("`Pose.heading` composes a posture's heading as yaw about world +Y, then pitch about the turned +X, then roll about the turned +Z, normalized; `angles` inverts it: yaw = atan2(f.x, f.z), pitch = −asin f.y, roll = atan2(l.y, u.y) of the turned forward f, left l and up u", () => {
    // 1. A yaw.
    const yawed: ReturnType<typeof AutoMovieMotionHumanPose.heading> =
      AutoMovieMotionHumanPose.heading({
        yaw: 90,
        pitch: 0,
        roll: 0,
      });
    assert.ok(vclose(
        AutoMovieEngineQuaternion.rotateVector(yawed, { x: 0, y: 0, z: 1 }),
        { x: 1, y: 0, z: 0 },
        1e-12,
      ) &&
        vclose(
          AutoMovieEngineQuaternion.rotateVector(yawed, { x: 0, y: 1, z: 0 }),
          { x: 0, y: 1, z: 0 },
          1e-12,
        ), "yaw turns forward about world up");

    // 2. A pitch.
    assert.ok(vclose(
        AutoMovieEngineQuaternion.rotateVector(
          AutoMovieMotionHumanPose.heading({ yaw: 0, pitch: 30, roll: 0 }),
          {
            x: 0,
            y: 0,
            z: 1,
          },
        ),
        { x: 0, y: -0.5, z: Math.sqrt(3) / 2 },
        1e-12,
      ), "pitch tips forward down");

    // 3. The inverse.
    const headings: readonly (readonly [number, number, number])[] = [
      [30, 20, -15],
      [-120, -45, 60],
      [179, 10, 5],
    ];
    assert.ok(headings.every(
        ([yaw, pitch, roll]: readonly [number, number, number]): boolean => {
          const back: ReturnType<typeof AutoMovieMotionHumanPose.angles> =
            AutoMovieMotionHumanPose.angles(
              AutoMovieMotionHumanPose.heading({ yaw, pitch, roll }),
            );
          return (
            nclose(back.yaw, yaw, ROUNDING) &&
            nclose(back.pitch, pitch, ROUNDING) &&
            nclose(back.roll, roll, ROUNDING)
          );
        },
      ), "the angles read back");
  });
});

/**
 * Reading a whole-body rotation back as yaw, pitch and roll gives angles that
 * compose to the same rotation, at the chart's singular pitch too.
 *
 * Scenarios:
 *
 * 1. At pitch exactly -90 and +90 degrees (a body on its back or face down),
 *    for yaws and rolls around the circle, the read angles compose back to the
 *    rotation, the roll reads 0 and the yaw takes the whole turn about the
 *    vertical.
 * 2. At pitches 1e-3 degrees from the quarter turn, where the forward axis
 *    still leaves the vertical by far more than its rounding, the read angles
 *    compose back to the rotation.
 * 3. Over 64 seeded rotations away from the singularity, the read angles
 *    compose back to the rotation.
 *
 * @evidence contracts/development/common.md#meaningful-documentation The scenarios name the singular pitch, its neighbourhood and the general case.
 * @evidence contracts/development/testing.md#behavioral-verification The checks read rotations through the heading owner and compose the angles back through it.
 * @evidence contracts/development/testing.md#independent-expectations The expected rotation is the one read, compared up to sign; at the singular pitch only the yaw-roll difference is defined, so the roll is expected at zero.
 */
describe("posture heading gimbal", () => {
  test("Reading a whole-body rotation back as yaw, pitch and roll gives angles that compose to the same rotation, at the chart's singular pitch too", () => {
    // Composition in binary64: a few units in the last place per product.
    const eps: number = 1e-9;
    function roundTrip(rotation: IAutoMovieQuaternion): boolean {
      return qclose(
        AutoMovieMotionHumanPose.heading(
          AutoMovieMotionHumanPose.angles(rotation),
        ),
        rotation,
        eps,
      );
    }
    let singular: boolean = true;
    for (const pitch of [-90, 90])
      for (const yaw of [-170, -60, 0, 45, 120])
        for (const roll of [-150, 0, 30, 90]) {
          const rotation: IAutoMovieQuaternion = AutoMovieMotionHumanPose.heading(
            {
              yaw,
              pitch,
              roll,
            },
          );
          singular &&=
            roundTrip(rotation) &&
            AutoMovieMotionHumanPose.angles(rotation).roll === 0;
        }
    assert.ok(singular, "a quarter-turn pitch reads back to the same rotation");

    let near: boolean = true;
    for (const pitch of [-90 + 1e-3, 90 - 1e-3])
      for (const yaw of [-60, 120])
        near &&= roundTrip(
          AutoMovieMotionHumanPose.heading({ yaw, pitch, roll: 25 }),
        );
    assert.ok(near, "a pitch beside the quarter turn reads back to the same rotation");

    const random: () => number = makeRng(4329);
    let general: boolean = true;
    for (let i: number = 0; i < 64; ++i) {
      const rotation: IAutoMovieQuaternion = AutoMovieEngineQuaternion.normalize({
        x: random() - 0.5,
        y: random() - 0.5,
        z: random() - 0.5,
        w: random() - 0.5,
      });
      general &&= roundTrip(rotation);
    }
    assert.ok(general, "seeded rotations read back");
  });
});

/**
 * `prepareHips` reads the hip joints in world metres from the root and pelvis.
 *
 * Scenarios:
 *
 * 1. At rest at the origin the hips mirror each other across the midline.
 * 2. With pelvis angles (10, 5, -8) under a root at (1, 0.9, 2) turned 40
 *    degrees, they are the full pose's thigh origins.
 * 3. Moved by (1, 0, -2) and turned 90 degrees, each rest hip turns and
 *    translates with the root.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Defines reduced hip placement from root and pelvis and its agreement with a full pose.
 * @evidence contracts/development/testing.md#behavioral-verification Reads rest and flexed pelvis hips and applies a known translation and yaw, comparing to full thigh origins.
 * @evidence contracts/development/testing.md#independent-expectations Rest hips mirror across the midline. Explicit rigid translation and quarter-turn rotation give the transformed coordinates independent of the reduced reader.
 */
describe("posture hip joints", () => {
  /** Rounding of a short forward-kinematics chain, metres. */
  const ROUNDING: number = 1e-12;

  test("`prepareHips` reads the hip joints in world metres from the root and pelvis", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const neutral: IAutoMovieMotionHumanPosture = {
      root: { x: 0, y: 0, z: 0 },
      yaw: 0,
      pitch: 0,
      roll: 0,
      joints: {},
      limbs: {},
    };
    const readHips: ReturnType<typeof AutoMovieMotionHumanPose.prepareHips> =
      AutoMovieMotionHumanPose.prepareHips(
        motionActionContext(body, {}, { posture: neutral }),
      );
    const rest: Record<AutoMovieHumanSide, IAutoMovieVector3> = readHips(neutral);
    assert.ok(vclose(rest.left, { ...rest.right, x: -rest.right.x }, ROUNDING) &&
        rest.left.x !== rest.right.x, "the rest hips mirror each other");

    const root: IAutoMovieVector3 = { x: 1, y: 0.9, z: 2 };
    const turn: IAutoMovieQuaternion = AutoMovieEngineQuaternion.prepareAxisAngle({
      x: 0,
      y: 1,
      z: 0,
    })(40);
    const hips: Record<AutoMovieHumanSide, IAutoMovieVector3> = readHips({
      ...neutral,
      root,
      yaw: 40,
      joints: { hips: [10, 5, -8] },
    });
    const full: IAutoMovieResolvedBones = body.poseResolution.resolveMap({
      skeleton: body.skeleton.id,
      root: AutoMovieEngineTransform.of(root, turn),
      joints: [{ bone: "hips", flexion: 10, abduction: 5, twist: -8 }],
    });
    assert.ok(vclose(
        hips.left,
        full[AutoMovieEngineBoneIndex.leftUpperLeg]!.worldPosition,
        ROUNDING,
      ) &&
        vclose(
          hips.right,
          full[AutoMovieEngineBoneIndex.rightUpperLeg]!.worldPosition,
          ROUNDING,
        ), "the full pose's thigh origins");

    const moved: IAutoMovieVector3 = { x: 1, y: 0, z: -2 };
    const carried: Record<AutoMovieHumanSide, IAutoMovieVector3> = readHips({
      ...neutral,
      root: moved,
      yaw: 90,
    });
    assert.ok((["left", "right"] satisfies AutoMovieHumanSide[]).every(
        (side: AutoMovieHumanSide): boolean =>
          vclose(
            carried[side],
            {
              x: moved.x + rest[side].z,
              y: moved.y + rest[side].y,
              z: moved.z - rest[side].x,
            },
            1e-9,
          ),
      ), "rigid with the root");
  });
});
