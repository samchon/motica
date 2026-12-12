import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { nclose, vclose } from "@automovie/config";
import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineKinematics,
  AutoMovieEnginePhysics,
  AutoMovieEngineQuaternion,
  AutoMovieEngineTransform,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanoidBone,
  AutoMovieHumanoidRegion,
  IAutoMovieHumanLimbGoal,
  IAutoMovieMotionCoupling,
  IAutoMovieMotionFrameTarget,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBearing,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanCarried,
  IAutoMovieMotionHumanCarriedCouplingPose,
  IAutoMovieMotionHumanColliders,
  IAutoMovieMotionHumanEffector,
  IAutoMovieMotionHumanPhases,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPrepared,
  IAutoMovieMotionHumanPreparedContact,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMoviePose,
  IAutoMovieQuaternion,
  IAutoMovieResolvedBone,
  IAutoMovieResolvedBones,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import {
  AutoMovieMotionHumanAuthoring,
  AutoMovieMotionHumanBearing,
  AutoMovieMotionHumanEvaluator,
  AutoMovieMotionHumanFrame,
  AutoMovieMotionHumanPhases,
  AutoMovieMotionHumanPosture,
} from "../index";
import {
  prepareHumanCarriedCouplingPoseBones,
} from "../internal/assisted-transitions/placement/prepareHumanCarriedCouplingPoseBones";
import {
  prepareHumanCarriedCouplingPoseStance,
} from "../internal/assisted-transitions/placement/prepareHumanCarriedCouplingPoseStance";
import {
  prepareHumanCarriedCouplingPoseStood,
} from "../internal/assisted-transitions/placement/prepareHumanCarriedCouplingPoseStood";
import {
  prepareCarriedHoldGeometry,
} from "../internal/assisted-transitions/prepareCarriedHoldGeometry";
import {
  humanPostureHeading,
} from "../internal/body-kinematics/humanPostureHeading";
import {
  prepareHumanCarriedGrip,
} from "../internal/body-kinematics/prepareHumanCarriedGrip";
import {
  prepareResolveHumanPosture,
} from "../internal/body-kinematics/prepareResolveHumanPosture";
import {
  prepareReadHumanStance,
} from "../internal/foot-support/prepareReadHumanStance";
import {
  prepareHumanHandGoal,
} from "../internal/hand-kinematics/prepareHumanHandGoal";
import {
  prepareHumanLimbGoalWorld,
} from "../internal/limb-chain-placement/prepareHumanLimbGoalWorld";
import {
  prepareStandPosture,
} from "../internal/locomotion/prepareStandPosture";
import {
  prepareReadPreparedWeight,
} from "../internal/prepared-track-sampling/prepareReadPreparedWeight";
import {
  humanFrameHeading,
} from "../internal/reference-frames/humanFrameHeading";
import { humanFrameTurn } from "../internal/reference-frames/humanFrameTurn";
import { motionHumanBody } from "../internal/test/human/motionHumanBody";
import {
  motionCoupleContext,
} from "../internal/test/motions/authoring/motionCoupleContext";
import { humanFixtureBody } from "../internal/test/motions/humanFixtureBody";
import {
  motionActionContext,
} from "../internal/test/motions/motionActionContext";
import { preparedMotion } from "../internal/test/motions/preparedMotion";
import { AutoMovieMotionHumanBase } from "./AutoMovieMotionHumanBase";
import { createHumanMotionAbort } from "../internal/human-refusal-diagnostics/humanMotionAbort";
import { requireMotionValue } from "../internal/test/motions/requireMotionValue";
import { readMotionFinding } from "../internal/test/motions/readMotionFinding";

/**
 * `AutoMovieMotionHumanBearing.compress` lets a chest yield under a partner's
 * contact: the posture's `compression` is the contact's penetration along the
 * chest site's −Y, clamped to `[0, depth]`, and nothing else moves.
 *
 * Scenarios:
 *
 * 1. Set a horizontal chest plane at 0.2 m and limit its depth to 0.05 m.
 *    Contacts at heights 0.17 m, 0 m and 0.21 m give yields 0.03 m, 0.05 m
 *    and 0 m respectively. A sideways offset leaves the yield unchanged.
 * 2. Every joint, limb goal, root and heading of the posture is as it was.
 * 3. The part is one compression track that reports `compress.limit`.
 * 4. The resolved pose carries the written compression to the drawing, and a
 *    posture without one resolves to a pose without one.
 * 5. Refusals: a depth of 0 with `parameter` on `depth`; a depth beyond the
 *    `compress.limit` share of the chest depth with `reach` on `depth`, the
 *    feasible maximum being that share; a contact on an unplaced performer
 *    with `participant` on `by`. An empty window is refused on `end`.
 * 6. The opening and closing instants leave the rest posture uncompressed.
 *    Moving the body 0.01 m along the sternum normal increases the yield
 *    from 0.03 m to 0.04 m for a fixed contact. Moving the contact outward
 *    by 0.04 m instead gives full recoil on the same prepared reader.
 *
 * A penetration compares within 1e-12 m for composing world frames. The limit
 * compares within 1e-15 m for a third taken as a share or as a quotient.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Names the penetration, the clamp, the recoil, the untouched posture, the part's shape and each refusal.
 * @evidence contracts/development/testing.md#behavioral-verification Calls the public owner on a stored body and writes its modifier on the entry posture.
 * @evidence contracts/development/testing.md#independent-expectations The compression is the contact's height below a horizontal surface, min(depth, max(0, 0.2 - y)); the limit is the body's measured chest depth over three, the cited share.
 */
describe("bearing compress", () => {
  /** A compression part and its prepared posture reader. */
  interface ICompressed {
    part: IAutoMovieMotionHumanPreparedPart;

    read: (
      t: number,
      posture?: IAutoMovieMotionHumanPosture,
      contact?: IAutoMovieRigidTransform,
    ) => IAutoMovieMotionHumanPosture;
  }

  test("`AutoMovieMotionHumanBearing.compress` lets a chest yield under a partner's contact: the posture's `compression` is the contact's penetration along the chest site's −Y, clamped to `[0, depth]`, and nothing else moves", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const context: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
    );
    const rest: IAutoMovieMotionHumanPosture = context.entry.posture;
    const phases: IAutoMovieMotionHumanPhases = requireMotionValue(AutoMovieMotionHumanPhases.of(
      context,
      { approach: 0.5, hold: 2, release: 0.5 },
    ));
    function world(x: number, y: number): IAutoMovieMotionFrameTarget {
      return {
        type: "world",
        transform: {
          position: { x, y, z: 0 },
          rotation: { x: 0, y: 0, z: 0, w: 1 },
        },
      };
    }
    function props(
      by: IAutoMovieMotionFrameTarget,
      depth: number = 0.05,
    ): IAutoMovieMotionHumanBearing.ICompress {
      return {
        phases,
        site: world(0, 0.2),
        by,
        depth,
        start: "contact",
        end: "end",
      };
    }
    const at: number = phases.time("contact") + 1;
    function compressed(
      by: IAutoMovieMotionFrameTarget,
      site: IAutoMovieMotionFrameTarget = world(0, 0.2),
    ): ICompressed {
      const part: IAutoMovieMotionHumanPreparedPart =
        requireMotionValue(AutoMovieMotionHumanBearing.compress(context, { ...props(by), site }));
      const motion: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
        phases,
        base: preparedMotion.part(),
        parts: [part],
      }));
      const read = AutoMovieMotionHumanEvaluator.prepareRead(body, motion);
      const inputs: ReturnType<typeof AutoMovieMotionHumanFrame.prepareSample>[] = motion.inputs.map(
        (input: typeof motion.inputs[number]): ReturnType<typeof AutoMovieMotionHumanFrame.prepareSample> =>
          AutoMovieMotionHumanFrame.prepareSample(context, input),
      );
      return {
        part,
        read: (t, posture, contact): IAutoMovieMotionHumanPosture =>
          read(
            t,
            inputs.map((input: typeof inputs[number]): NonNullable<ReturnType<typeof input>["value"]> => {
              const sampled: NonNullable<ReturnType<typeof input>["value"]> = requireMotionValue(input(t));
              return contact === undefined
                ? sampled
                : { ...sampled, transform: contact };
            }),
            undefined,
            posture === undefined ? rest : posture,
          ),
      };
    }
    const display = AutoMovieMotionHumanPosture.prepareDisplay(body);

    // 1. Penetration, clamp and recoil.
    const pressed: ICompressed = compressed(world(0.04, 0.17));
    const written: IAutoMovieMotionHumanPosture = pressed.read(at);
    const values: readonly (number | undefined)[] = [
      written.compression,
      compressed(world(0, 0)).read(at).compression,
      compressed(world(0, 0.21)).read(at).compression,
    ];
    assert.ok(values[0] !== undefined &&
        nclose(values[0], 0.03, 1e-12) &&
        values[1] !== undefined &&
        nclose(values[1], 0.05, 1e-12) &&
        values[2] === 0, `a contact 0.03 m in, 0.2 m in and above (${values.join(", ")})`);

    // 2. Nothing else moves.
    const baseline = AutoMovieMotionHumanEvaluator.prepareRead(
      body,
      requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
        phases,
        base: preparedMotion.part(),
        parts: [],
      })),
    )(at, [], undefined, rest);
    assert.deepEqual({ ...display(written), compression: undefined }, { ...display(baseline), compression: undefined }, "the posture is unchanged but for the compression");

    // 3. The part.
    assert.ok(pressed.part.tracks.length === 1 &&
        pressed.part.tracks[0]!.type === "compression" &&
        pressed.part.defaults
          .map(
            (
              use: IAutoMovieMotionHumanPreparedPart["defaults"][number],
            ): string => use.key,
          )
          .join() === "compress.limit", "one compression track reporting compress.limit");

    // 4. The resolved pose carries the compression to the drawing.
    const drawn: number | undefined = display(written).compression;
    assert.ok(drawn !== undefined &&
        nclose(drawn, 0.03, 1e-12) &&
        display(baseline).compression === undefined, "the resolved pose carries the posture's compression");

    // 5. Refusals.
    const most: number = body.measure.chestDepth / 3;
    const zero = readMotionFinding(AutoMovieMotionHumanBearing.compress(context, props(world(0, 0.17), 0)));
    const deep = readMotionFinding(AutoMovieMotionHumanBearing.compress(
        context,
        props(world(0, 0.17), most + 0.01),
      ));
    const ghost = readMotionFinding(AutoMovieMotionHumanBearing.compress(
        context,
        props({ type: "root", entity: "ghost" }),
      ));
    const empty = readMotionFinding(AutoMovieMotionHumanBearing.compress(context, {
        ...props(world(0, 0.17)),
        end: "contact",
      }));
    assert.ok(zero.kind === "parameter" &&
        zero.axis === "depth" &&
        deep.kind === "reach" &&
        deep.axis === "depth" &&
        deep.feasible?.kind === "range" &&
        deep.feasible.maximum !== null &&
        nclose(deep.feasible.maximum, most, 1e-15) &&
        ghost.kind === "participant" &&
        ghost.axis === "by" &&
        empty.kind === "parameter" &&
        empty.axis === "end", "a zero depth, excessive depth, unplaced contact and empty window are refused");

    // 6. Window membership and live placement of both sides of the contact.
    const opening: number = phases.time("contact");
    const closing: number = phases.time("end");
    assert.ok(nclose(pressed.read(opening).compression ?? 0, 0, 1e-12) &&
        nclose(pressed.read(closing).compression ?? 0, 0, 1e-12), "the chest has fully recoiled at either edge of the compression window");

    const sternum: IAutoMovieMotionFrameTarget = {
      type: "site",
      site: "sternum",
    };
    const frame: IAutoMovieRigidTransform =
      requireMotionValue(AutoMovieMotionHumanFrame.prepareAt(context, { target: sternum })(at));
    const normal: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
      frame.rotation,
      { x: 0, y: 1, z: 0 },
    );
    const contact: IAutoMovieRigidTransform = {
      ...frame,
      position: AutoMovieEngineVector3.subtract(
        frame.position,
        AutoMovieEngineVector3.scale(normal, 0.03),
      ),
    };
    const bound: ICompressed = compressed(
      { type: "world", transform: contact },
      sternum,
    );
    const translated: IAutoMovieMotionHumanPosture = {
      ...rest,
      root: AutoMovieEngineVector3.add(
        rest.root,
        AutoMovieEngineVector3.scale(normal, 0.01),
      ),
    };
    const away: IAutoMovieRigidTransform = {
      ...contact,
      position: AutoMovieEngineVector3.add(
        contact.position,
        AutoMovieEngineVector3.scale(normal, 0.04),
      ),
    };
    assert.ok(nclose(bound.read(at).compression ?? 0, 0.03, 1e-12) &&
        nclose(bound.read(at, translated).compression ?? 0, 0.04, 1e-12) &&
        bound.read(at, rest, away).compression === 0, "the bound sternum follows the body and the pressing frame stays live");
  });
});

/**
 * `AutoMovieMotionHumanBearing.couple` gives each role of a body borne on
 * another its part from one solve: the borne body rides its bearer, the load
 * shares balance the borne weight, every role reads one coupling, the bearer's
 * hands and stance follow the window, and each documented fault is refused on
 * its axis.
 *
 * An average man (`a`) carries the smallest woman (`b`) piggyback; the act's
 * phases are a 0.4 s reach, a 2 s hold and a 0.4 s release.
 *
 * Scenarios:
 *
 * 1. The borne contacts' load shares are each within [0, 1] and sum to 1, the
 *    statics of a body at rest on point supports.
 * 2. The borne part writes the whole body over the hold, and at its middle the
 *    borne sternum lies on the bearer's upper back within 1 mm.
 * 3. The lift leaves the entry posture at the start and lands on the ride at the
 *    hold, rising above where the body will ride on the way, and reports the
 *    `lift.height` default it used.
 * 4. The set-down leaves the ride at the release and stands the body in its entry
 *    posture on the floor straight below where it rode. Lowered with `down: {
 *    type: "lie" }`, it lies on its back on the floor straight below, its root
 *    a half chest depth up and its chest above its back; on its left side, a
 *    half shoulder width up, its left shoulder down.
 * 5. The bearer's law and the borne law solve the same coupling.
 * 6. The bearer's part holds both thighs from the reach to the release, with one
 *    grip window per palm over the hold, and its stance modifier rises over the
 *    reach and falls over the release.
 * 7. With a second helper (c, an average woman) on the borne body's right, the
 *    first helper's right hand clasps the second's left wrist behind the borne
 *    back: its part grips the second helper's wrist over the hold, the second
 *    helper's part grips the borne far hip, both read the same coupling, and
 *    neither takes a stance of its own.
 * 8. Staged where the coupling puts it, the second helper's left palm and the
 *    first helper's right palm, clasping each other's wrists under the borne
 *    lower back, lie within 5 cm of each other at the middle of the hold; with
 *    no meeting region they do not, each reaching for the other's wrist where
 *    it hangs (MD0001 §2-21: "grasp each other's wrists securely").
 * 9. A role this law does not perform, a second helper without its key, a window
 *    out of order, a negative extra load, an absent partner, a clasp with no
 *    second helper, a clasp on the hand's own bearer and a hand gripping its
 *    own wrist are each refused on their axis.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Defines one solve per cast, the riding borne body, the load-share statics, the bearer's window and the refusal axes.
 * @evidence contracts/development/testing.md#behavioral-verification Plans both roles of a piggyback on real bodies through the owner and submits each faulty input.
 * @evidence contracts/development/testing.md#independent-expectations Load shares of a body at rest on point supports sum to 1 with none a pull; the resting region is read on the written posture through the engine's surface resolution.
 */
describe("bearing couple", () => {
  /**
   * A piggyback: the borne sternum on the bearer's upper back, the borne arms
   * about the bearer's shoulders, the bearer's hands under the borne thighs,
   * waiting at the bearer's hips when nothing is borne.
   */
  const PIGGYBACK: IAutoMovieMotionHumanBearing.ICoupleKey = {
    rests: "sternum",
    on: "upperBack",
    turn: 0,
    pitch: 20,
    legs: [70, 80, 25],
    straddles: true,
    clings: ["shoulderLeft", "shoulderRight"],
    holds: [
      {
        grips: { type: "borne", region: "thighOuterLeft" },
        place: {
          region: "hipLeft",
          offset: { out: 0.15, up: 0, forward: -0.1 },
        },
      },
      {
        grips: { type: "borne", region: "thighOuterRight" },
        place: {
          region: "hipRight",
          offset: { out: 0.15, up: 0, forward: -0.1 },
        },
      },
    ],
  };

  /**
   * A walk supported between two helpers (the two-person support carry): the
   * first helper on the borne body's left, its left shoulder under the borne left
   * arm, its right hand reaching behind the back; here that hand clasps the
   * second helper's left wrist instead of the far hip.
   */
  const SUPPORTED: IAutoMovieMotionHumanBearing.ICoupleKey = {
    rests: "ribsLeft",
    on: "ribsRight",
    turn: 0,
    pitch: 0,
    legs: [0, 5, 0],
    clings: ["shoulderLeft", null],
    holds: [
      null,
      {
        grips: { type: "bearer", role: "second", region: "wristLeft" },
        place: {
          region: "hipRight",
          offset: { out: 0.45, up: 0.1, forward: 0 },
        },
      },
    ],
  };

  /** The second helper on the borne body's right, its left hand on the far hip. */
  const SUPPORTED_LEFT: IAutoMovieMotionHumanBearing.ICoupleKey = {
    rests: "ribsRight",
    on: "ribsLeft",
    turn: 0,
    pitch: 0,
    legs: [0, 5, 0],
    clings: [null, "shoulderRight"],
    holds: [
      {
        grips: { type: "borne", region: "hipLeft" },
        place: {
          region: "hipLeft",
          offset: { out: 0.45, up: 0.1, forward: 0 },
        },
      },
      null,
    ],
    nearer: [["lowerBack", null]],
  };

  /** The cast's performers: `a` bears, `b` is borne, `c` is the second helper. */
  type Subject = "a" | "b" | "c";

  /** The pair's cast. */
  const PARTNERS: IAutoMovieMotionHumanBearing.ICouplePartners = {
    bearer: "a",
    borne: "b",
  };

  /** The trio's cast. */
  const TRIO: IAutoMovieMotionHumanBearing.ICouplePartners = {
    ...PARTNERS,
    second: "c",
  };

  /** Where a riding region must lie on its region, metres. */
  const RIDE: number = 1e-3;

  /** Where each performer stands, world metres along +Z. */
  const STANDS: Readonly<Record<Subject, IAutoMovieVector3>> = {
    a: { x: 0, y: 0, z: 0 },
    b: { x: 0, y: 0, z: -0.4 },
    c: { x: -0.8, y: 0, z: 0 },
  };

  /**
   * A context of one performer of the cast, the meeting solving as the
   * performance would.
   */
  function context(
    subject: Subject,
    bodies: Readonly<Record<Subject, IAutoMovieMotionHumanBody>>,
    solves: IAutoMovieMotionCoupling[],
  ): IAutoMovieMotionHumanActionContext {
    return motionCoupleContext(
      subject,
      {
        a: { body: bodies.a, at: STANDS.a },
        b: { body: bodies.b, at: STANDS.b },
        c: { body: bodies.c, at: STANDS.c },
      },
      { bearer: "a", borne: "b", second: "c" },
      solves,
    );
  }

  /** The act's phases: a 0.4 s reach, a 2 s hold and a 0.4 s release. */
  function phases(
    c: IAutoMovieMotionHumanActionContext,
  ): IAutoMovieMotionHumanPhases<string> {
    return requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(c, {
      phases: [
        { name: "reach", length: 0.4 },
        { name: "hold", length: 2, still: true },
        { name: "release", length: 0.4 },
      ],
    }));
  }

  /** A region's surface point on a body in a posture, world metres. */
  function region(
    body: IAutoMovieMotionHumanBody,
    posture: IAutoMovieMotionHumanPosture,
    name: AutoMovieHumanoidRegion,
  ): IAutoMovieVector3 {
    const frame: IAutoMovieMotionHumanBody["surfaces"]["regions"][AutoMovieHumanoidRegion] =
      body.surfaces.regions[name];
    const pose = AutoMovieMotionHumanPosture.prepareDisplay(body)(posture);
    const bone = body.poseResolution.prepareBones([frame.bone]).map(
      pose,
    )[AutoMovieEngineBoneIndex[frame.bone]]!;
    return AutoMovieEngineKinematics.prepareResolveAutoMovieHumanoidSurfacePoint(frame)(
      bone,
    );
  }

  function readPart(
    c: IAutoMovieMotionHumanActionContext,
    clock: IAutoMovieMotionHumanPhases<string>,
    part: IAutoMovieMotionHumanPreparedPart,
  ) {
    const read = AutoMovieMotionHumanEvaluator.prepareRead(
      c.body,
      preparePartMotion(c, clock, part),
    );
    return (time: number) => read(time, [], undefined, c.entry.posture);
  }

  /** Prepare a bearing part over the fixture's entered base. */
  function preparePartMotion(
    c: IAutoMovieMotionHumanActionContext,
    clock: IAutoMovieMotionHumanPhases<string>,
    part: IAutoMovieMotionHumanPreparedPart,
  ): IAutoMovieMotionHumanPrepared {
    return requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(c, {
      phases: clock,
      base: AutoMovieMotionHumanBase.entered(c, { phases: clock }),
      parts: [part],
    }));
  }

  /** How far apart two locking palms may lie, metres: a hand's thickness. */
  const MEET: number = 0.05;

  interface IClaspHandReading {
    palm: IAutoMovieVector3;
    pelvis: IAutoMovieVector3;
    anchor: IAutoMovieRigidTransform;
    targetInAnchor?: IAutoMovieVector3;
    targetInWorld?: IAutoMovieVector3;
  }

  interface IClaspReading {
    gap: number;
    first: IClaspHandReading;
    second: IClaspHandReading;
    frame: IAutoMovieMotionCoupling.IBearerFrame;
    secondFloorOffset: IAutoMovieVector3;
    diagnostics?: { first: unknown; second: unknown };
  }

  /**
   * The distance between the two helpers' locking palms at the middle of the
   * hold, each clasping the other's wrist under `at` (or, with `at` absent, at
   * the other's wrist as it stands): the first helper (`a`) at the origin facing
   * +Z, the second (`c`) where the coupling puts its anchor bone, as an author
   * staging the pair would place it.
   */
  function claspGap(
    bodies: Readonly<Record<Subject, IAutoMovieMotionHumanBody>>,
    at: AutoMovieHumanoidRegion | undefined,
  ): IClaspReading {
    const clasped = (
      role: "bearer" | "second",
      region: AutoMovieHumanoidRegion,
      held: IAutoMovieMotionHumanBearing.ICoupleHold,
    ): IAutoMovieMotionHumanBearing.ICoupleHold => ({
      ...held,
      grips: {
        type: "bearer",
        role,
        region,
        ...(at === undefined ? {} : { at }),
      },
    });
    const key: IAutoMovieMotionHumanBearing.ICoupleKey = {
      ...SUPPORTED,
      holds: [null, clasped("second", "wristLeft", SUPPORTED.holds[1]!)],
    };
    const secondKey: IAutoMovieMotionHumanBearing.ICoupleKey = {
      rests: SUPPORTED_LEFT.rests,
      on: SUPPORTED_LEFT.on,
      turn: SUPPORTED_LEFT.turn,
      pitch: SUPPORTED_LEFT.pitch,
      legs: SUPPORTED_LEFT.legs,
      clings: SUPPORTED_LEFT.clings,
      holds: [clasped("bearer", "wristRight", SUPPORTED_LEFT.holds[0]!), null],
    };
    const roles = { bearer: "a", borne: "b", second: "c" };
    const solves: IAutoMovieMotionCoupling[] = [];
    const plan = (
      cast: Readonly<Record<string, motionCoupleContext.IMember>>,
      who: "a" | "c",
    ) => {
      const c: IAutoMovieMotionHumanActionContext = motionCoupleContext(
        who,
        cast,
        roles,
        solves,
      );
      const p: IAutoMovieMotionHumanPhases<string> = phases(c);
      const part: IAutoMovieMotionHumanPreparedPart = requireMotionValue(AutoMovieMotionHumanBearing.couple(c, {
        role: who === "a" ? "bearer" : "second",
        partners: TRIO,
        key,
        secondKey,
        phases: p,
        start: "hold",
        end: "release",
        reach: "start",
        back: "end",
      }));
      return {
        c,
        motion: preparePartMotion(c, p, part),
        coupling: solves.at(-1)!,
      };
    };
    const cast: Record<string, motionCoupleContext.IMember> = {
      a: { body: bodies.a, at: STANDS.a },
      b: { body: bodies.b, at: STANDS.b },
      c: { body: bodies.c, at: STANDS.c },
    };
    plan(cast, "a");
    const coupling: IAutoMovieMotionCoupling = solves[0]!;
    const frame = coupling.bearers!["second"]!;
    const still = { incline: 0, depth: 0 };
    const first: IAutoMovieResolvedBone = prepareHumanCarriedCouplingPoseStood(bodies.a)(
      still,
    )[AutoMovieEngineBoneIndex[coupling.anchor]]!;
    const own: IAutoMovieResolvedBone = prepareHumanCarriedCouplingPoseStood(bodies.c)(
      still,
    )[AutoMovieEngineBoneIndex[frame.anchor]]!;
    const yaw: number = humanFrameHeading(
      AutoMovieEngineQuaternion.multiply(
        AutoMovieEngineQuaternion.multiply(first.worldRotation, frame.rotation),
        AutoMovieEngineQuaternion.inverse(own.worldRotation),
      ),
    );
    const placed: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(
      AutoMovieEngineVector3.add(
        first.worldPosition,
        AutoMovieEngineQuaternion.rotateVector(
          first.worldRotation,
          frame.position,
        ),
      ),
      AutoMovieEngineQuaternion.rotateVector(
        humanFrameTurn(yaw),
        own.worldPosition,
      ),
    );
    const staged: Record<string, motionCoupleContext.IMember> = {
      ...cast,
      c: { body: bodies.c, at: { x: placed.x, y: 0, z: placed.z }, yaw },
    };
    const middle: number = 1.4;
    function observe(
      who: "a" | "c",
      role: "bearer" | "second",
      name: "palmRight" | "palmLeft",
      anchor: AutoMovieHumanoidBone,
    ): { reading: IClaspHandReading; diagnose: () => unknown } {
      const body: IAutoMovieMotionHumanBody = bodies[who];
      const surface = body.surfaces.regions[name];
      const planned = plan(staged, who);
      const read = AutoMovieMotionHumanEvaluator.prepareRead(
        body,
        planned.motion,
      );
      const show = AutoMovieMotionHumanPosture.prepareDisplay(body);
      const pose = show(read(middle, [], undefined, planned.c.entry.posture));
      const bones = body.poseResolution
        .prepareBones([surface.bone, anchor, "hips"])
        .map(pose);
      const { worldPosition: position, worldRotation: rotation } =
        bones[AutoMovieEngineBoneIndex[anchor]]!;
      const palm: IAutoMovieVector3 =
        AutoMovieEngineKinematics.prepareResolveAutoMovieHumanoidSurfacePoint(
          surface,
        )(bones[AutoMovieEngineBoneIndex[surface.bone]]!);
      const target = coupling.contacts.find(
        (contact): boolean =>
          contact.kind === "bear" &&
          contact.on.role === role &&
          contact.on.region === name,
      )?.at;
      // `at` is measured in the first anchor. The second hand writes the same
      // point in its own anchor before either arm is fitted.
      const local: IAutoMovieVector3 | undefined =
        target === undefined || role === "bearer"
          ? target
          : AutoMovieEngineQuaternion.rotateVector(
              AutoMovieEngineQuaternion.inverse(frame.rotation),
              AutoMovieEngineVector3.subtract(target, frame.position),
            );
      return {
        reading: {
          palm,
          pelvis: bones[AutoMovieEngineBoneIndex.hips]!.worldPosition,
          anchor: { position, rotation },
          ...(local === undefined
            ? {}
            : {
                targetInAnchor: local,
                targetInWorld: AutoMovieEngineVector3.add(
                  position,
                  AutoMovieEngineQuaternion.rotateVector(rotation, local),
                ),
              }),
        },
        diagnose: () => {
          try {
            return diagnoseClaspHand(
              planned.c,
              planned.motion,
              bodies.b,
              planned.coupling,
              role,
              role === "bearer" ? key : secondKey,
              middle,
              pose,
            );
          } catch (error: unknown) {
            return { error: String(error) };
          }
        },
      };
    }
    const firstPalm = observe("a", "bearer", "palmRight", coupling.anchor);
    const secondPalm = observe("c", "second", "palmLeft", frame.anchor);
    const gap: number = AutoMovieEngineVector3.distance(
      firstPalm.reading.palm,
      secondPalm.reading.palm,
    );
    return {
      gap,
      first: firstPalm.reading,
      second: secondPalm.reading,
      frame,
      secondFloorOffset: placed,
      ...(at === undefined || gap <= MEET
        ? {}
        : { diagnostics: { first: firstPalm.diagnose(), second: secondPalm.diagnose() } }),
    };
  }

  /** Trace the failed named hold from its arm writer through display. */
  function diagnoseClaspHand(
    c: IAutoMovieMotionHumanActionContext,
    motion: IAutoMovieMotionHumanPrepared,
    borne: IAutoMovieMotionHumanBody,
    coupling: IAutoMovieMotionCoupling,
    role: "bearer" | "second",
    key: IAutoMovieMotionHumanBearing.ICoupleKey,
    time: number,
    displayed: IAutoMoviePose,
  ): unknown {
    const { body } = c;
    const side = role === "bearer" ? "right" : "left";
    const limb = `${side}Arm` as const;
    const slot = side === "left" ? 0 : 1;
    const hand =
      body.surfaces.regions[side === "left" ? "palmLeft" : "palmRight"];
    const upper = `${side}UpperArm` as const;
    const lower = `${side}LowerArm` as const;
    const track = motion.tracks.find(
      (part) => part.type === "posture" && part.name === "couple",
    );
    if (track?.type !== "posture")
      return { tracks: motion.tracks.map((part) => part.type) };
    const written = track.read(time);
    const merged = AutoMovieMotionHumanEvaluator.prepareSample(body, motion, false)(
      time,
      [],
      undefined,
      c.entry.posture,
    ).posture;

    // Reopen the named grip on the same stance and with the same tangent and
    // palm goal factories as the writer. The writer samples its prepared fit.
    const authored = key.holds[slot]!;
    const hold: IAutoMovieMotionHumanCarried.IHold = {
      ...authored.place,
      fingers: authored.fingers,
      shape: authored.shape,
    };
    const row: IAutoMovieMotionHumanCarried.IRow = {
      ...key,
      mine: key.rests!,
      theirs: key.on!,
      holds: slot === 0 ? [hold, null] : [null, hold],
    };
    const { anchor, places } = prepareCarriedHoldGeometry(borne, coupling, row)(
      role,
    );
    const anchorIndex: number = AutoMovieEngineBoneIndex[anchor];
    const anchorBones = prepareHumanCarriedCouplingPoseBones(body, anchor, [
      anchor,
    ]);
    const stance = prepareHumanCarriedCouplingPoseStance(body)({
      incline: 0,
      depth: 0,
    });
    const inverse = AutoMovieEngineQuaternion.inverse(
      anchorBones(stance)[anchorIndex]!.worldRotation,
    );
    const held = places[slot]!;
    const grip: IAutoMovieMotionHumanCarriedCouplingPose.IGrip = {
      ...held,
      normal: AutoMovieEngineQuaternion.rotateVector(inverse, {
        x: 0,
        y: -1,
        z: 0,
      }),
      forward:
        held.forward ??
        AutoMovieEngineQuaternion.rotateVector(inverse, { x: 0, y: 0, z: 1 }),
    };
    const tangent = prepareHumanCarriedGrip(
      body,
      side,
      anchor,
      hold,
      places[1 - slot] === null,
    )(stance, grip);
    const beneath = prepareReadHumanStance(c)(time);
    const frame = anchorBones(beneath)[anchorIndex]!;
    const rotate = (direction: IAutoMovieVector3): IAutoMovieVector3 =>
      AutoMovieEngineQuaternion.rotateVector(frame.worldRotation, direction);
    const world = prepareHumanHandGoal(body, side, {
      bend: "front",
      shape: hold.shape,
    })(
      beneath,
      {
        point: AutoMovieEngineVector3.add(frame.worldPosition, rotate(grip.point)),
        normal: rotate(grip.normal),
      },
      tangent === undefined ? undefined : rotate(tangent),
    );
    const unturn = AutoMovieEngineQuaternion.inverse(frame.worldRotation);
    const inAnchor = (point: IAutoMovieVector3): IAutoMovieVector3 =>
      AutoMovieEngineQuaternion.rotateVector(
        unturn,
        AutoMovieEngineVector3.subtract(point, frame.worldPosition),
      );
    const goal: IAutoMovieHumanLimbGoal = {
      ...world,
      point: inAnchor(world.point),
      bend: inAnchor(world.bend),
      rotation: AutoMovieEngineQuaternion.multiply(unturn, world.rotation!),
      on: anchor,
      clearanceOn: grip.clearance,
    };
    const open = prepareResolveHumanPosture(body)({
      ...beneath,
      limbs: { ...beneath.limbs, [limb]: goal },
    });
    const asked = prepareHumanLimbGoalWorld(body, limb)(open.pose, goal);
    const bones = body.poseResolution.prepareBones([upper, lower, hand.bone]);
    const palm = AutoMovieEngineKinematics.prepareResolveAutoMovieHumanoidSurfacePoint(
      hand,
    );
    function contact(
      position: IAutoMovieVector3,
      rotation: IAutoMovieQuaternion,
    ): IAutoMovieVector3 {
      return goal.contact === undefined
        ? position
        : AutoMovieEngineVector3.add(
            position,
            AutoMovieEngineQuaternion.rotateVector(rotation, goal.contact),
          );
    }
    function measure(pose: IAutoMoviePose) {
      const resolved = bones.map(pose);
      const wrist = resolved[AutoMovieEngineBoneIndex[hand.bone]]!;
      return {
        shoulder: resolved[AutoMovieEngineBoneIndex[upper]]!.worldPosition,
        elbow: resolved[AutoMovieEngineBoneIndex[lower]]!.worldPosition,
        wrist: wrist.worldPosition,
        palm: palm(wrist),
        contact: contact(wrist.worldPosition, wrist.worldRotation),
      };
    }
    function rawPose(posture: IAutoMovieMotionHumanPosture): IAutoMoviePose {
      return {
        skeleton: body.skeleton.id,
        root: AutoMovieEngineTransform.of(
          posture.root,
          humanPostureHeading(posture),
        ),
        joints: (Object.keys(posture.joints) as AutoMovieHumanoidBone[]).map(
          (bone) => {
            const [flexion, abduction, twist] = posture.joints[bone]!;
            return { bone, flexion, abduction, twist };
          },
        ),
      };
    }
    const fitted = measure(open.pose);
    function clearance(parts: readonly IAutoMovieMotionHumanColliders.IPlaced[]) {
      return parts.map(({ bone, pose, shapes }) => {
        const distances = shapes.map((shape) =>
          AutoMovieEnginePhysics.preparePhysicalShapeSegmentDistance(shape)(pose),
        );
        return {
          bone,
          goalWrist: Math.min(
            ...distances.map((distance) => distance(asked.point, asked.point)),
          ),
          openForearm: Math.min(
            ...distances.map((distance) => distance(fitted.elbow, fitted.wrist)),
          ),
        };
      });
    }
    return {
      track: {
        channels: track.channels,
        start: track.start,
        end: track.end,
        weight: prepareReadPreparedWeight(track)(time),
        openGoal: written.limbs[limb] ?? null,
      },
      goal: {
        anchor,
        wrist: asked.point,
        bend: asked.bend,
        rotation: asked.rotation,
        contact: contact(asked.point, asked.rotation!),
      },
      reach: {
        wristDistance: AutoMovieEngineVector3.distance(
          fitted.shoulder,
          asked.point,
        ),
        armLength: body.measure.upperArm + body.measure.forearm,
      },
      openBeforeProjection: fitted,
      openAfterProjection: measure(body.projection(open.pose)),
      openSeed: open.seeds[limb],
      rawWriter: measure(rawPose(written)),
      rawMerged: measure(rawPose(merged)),
      display: measure(displayed),
      colliders: {
        clear: clearance(asked.clear ?? []),
        rests: clearance(asked.rests ?? []),
      },
    };
  }

  test("`AutoMovieMotionHumanBearing.couple` gives each role of a body borne on another its part from one solve: the borne body rides its bearer, the load shares balance the borne weight, every role reads one coupling, the bearer's hands and stance follow the window, and each documented fault is refused on its axis", () => {
    const bodies: Readonly<Record<Subject, IAutoMovieMotionHumanBody>> = {
      a: motionHumanBody("m-average"),
      b: motionHumanBody("f-small"),
      c: motionHumanBody("f-average"),
    };
    const solves: IAutoMovieMotionCoupling[] = [];
    const a: IAutoMovieMotionHumanActionContext = context("a", bodies, solves);
    const b: IAutoMovieMotionHumanActionContext = context("b", bodies, solves);
    const phased: IAutoMovieMotionHumanPhases<string> = phases(a);
    const props = (
      role: IAutoMovieMotionHumanBearing.CoupleRole,
      on: IAutoMovieMotionHumanActionContext,
    ): IAutoMovieMotionHumanBearing.ICouple<string> => ({
      role,
      partners: PARTNERS,
      key: PIGGYBACK,
      phases: on === a ? phased : phases(on),
      start: "hold",
      end: "release",
      reach: "start",
      back: "end",
    });

    // 1. Load shares.
    // The borne body is lifted from the start and rides to the release.
    const borne: IAutoMovieMotionHumanPreparedPart =
      requireMotionValue(AutoMovieMotionHumanBearing.couple(b, {
        role: "borne",
        partners: PARTNERS,
        key: PIGGYBACK,
        phases: phases(b),
        start: "hold",
        end: "release",
        reach: "start",
        back: "end",
      }));
    const coupling: IAutoMovieMotionCoupling = solves[0]!;
    const bearing: readonly IAutoMovieMotionCoupling.IContact[] =
      coupling.contacts.filter(
        (c: IAutoMovieMotionCoupling.IContact): boolean => c.kind === "bear",
      );
    assert.ok(coupling.contacts.every(
        (c: IAutoMovieMotionCoupling.IContact): boolean =>
          c.load >= 0 && c.load <= 1,
      ) &&
        nclose(
          coupling.contacts.reduce(
            (sum: number, c: IAutoMovieMotionCoupling.IContact): number =>
              sum + c.load,
            0,
          ),
          1,
          1e-9,
        ) &&
        bearing.length > 0, "the load shares balance the borne weight");

    // 2. The borne body rides its bearer.
    const bp = phases(b);
    const riding = readPart(b, bp, borne);
    const middle = (bp.time("hold") + bp.time("release")) / 2;
    const sternum = region(bodies.b, riding(middle), "sternum");
    const back = region(bodies.a, a.entry.posture, "upperBack");
    assert.ok(Math.hypot(sternum.x - back.x, sternum.y - back.y, sternum.z - back.z) <=
        RIDE, "the borne sternum lies on the bearer's upper back");

    // 3. The lift settles onto the ride, over the bearer.
    const entry = b.entry.posture;
    const landed = riding(bp.time("hold"));
    const halfway = riding(bp.time("hold") / 2);
    assert.ok(vclose(riding(0).root, entry.root, 1e-9) &&
        vclose(region(bodies.b, landed, "sternum"), back, RIDE) &&
        vclose(region(bodies.b, riding(bp.time("hold") - 1e-6), "sternum"), back, RIDE), "the lift leaves the entry and lands on the ride");
    assert.ok(halfway.root.y > landed.root.y &&
        borne.defaults.some(
          (use): boolean =>
            use.key === "lift.height" &&
            typeof use.value === "number" &&
            use.value > 0,
        ), "the lift rises above where the body will ride");

    // 4. The set-down leaves the ride and stands below where it rode.
    const left = riding(bp.time("release"));
    const stood = riding(bp.end * (1 - Number.EPSILON));
    assert.ok(vclose(region(bodies.b, left, "sternum"), back, RIDE) &&
        vclose(region(bodies.b, riding(bp.time("release") + 1e-6), "sternum"), back, RIDE), "the set-down leaves the ride continuously");
    assert.ok(nclose(stood.root.x, left.root.x, 1e-6) &&
        nclose(stood.root.z, left.root.z, 1e-6) &&
        nclose(stood.root.y, entry.root.y, 1e-6) &&
        vclose(region(bodies.b, stood, "sternum"), AutoMovieEngineVector3.add(region(bodies.b, entry, "sternum"), AutoMovieEngineVector3.subtract(stood.root, entry.root)), RIDE), "the set-down stands the body on the floor straight below where it rode");

    // 4b. A lowering lays the body on the floor.
    const lowered = (side: "supine" | "left"): IAutoMovieMotionHumanPosture =>
      readPart(b, bp, requireMotionValue(AutoMovieMotionHumanBearing.couple(b, {
        role: "borne",
        partners: PARTNERS,
        key: PIGGYBACK,
        phases: bp,
        start: "hold",
        end: "release",
        back: "end",
        down: { type: "lie", side },
      })))(bp.end * (1 - Number.EPSILON));
    const supine: IAutoMovieMotionHumanPosture = lowered("supine");
    const onLeft: IAutoMovieMotionHumanPosture = lowered("left");
    assert.ok(nclose(
        supine.root.y,
        entry.root.y + bodies.b.measure.chestDepth / 2,
        1e-6,
      ) &&
        nclose(supine.root.x, left.root.x, 1e-6) &&
        nclose(supine.root.z, left.root.z, 1e-6) &&
        region(bodies.b, supine, "sternum").y >
          region(bodies.b, supine, "upperBack").y, "a lowering lays the body on its back on the floor below where it rode");
    assert.ok(nclose(
        onLeft.root.y,
        entry.root.y + bodies.b.measure.shoulderHalfWidth,
        1e-6,
      ) &&
        region(bodies.b, onLeft, "shoulderLeft").y <
          region(bodies.b, onLeft, "shoulderRight").y, "a lowering onto the left side puts the left shoulder down");

    // 5. One coupling for every role.
    const solved: number = solves.length;
    const carrying: IAutoMovieMotionHumanPreparedPart =
      requireMotionValue(AutoMovieMotionHumanBearing.couple(a, props("bearer", a)));
    assert.ok(solves.length === solved + 1 &&
        JSON.stringify(solves[solved]) === JSON.stringify(solves[0]), "the bearer's law solves the borne law's coupling");

    // 6. The bearer's hands and stance follow the window.
    const bearer = readPart(a, phased, carrying);
    const held = bearer(phased.time("hold"));
    const released = bearer(phased.end * (1 - Number.EPSILON));
    const grips = carrying.contacts.filter((contact) => contact.kind === "grip");
    assert.ok(grips.length === 2 && ["leftHand", "rightHand"].every((hand) =>
        grips.some((grip) => grip.part === hand &&
          nclose(grip.start, phased.time("hold") / phased.end, 1e-12) &&
          nclose(grip.end, phased.time("release") / phased.end, 1e-12))), "both hands grip over the hold");
    assert.ok(Math.abs(held.pitch - a.entry.posture.pitch) > 1e-6 &&
        nclose(released.pitch, a.entry.posture.pitch, 1e-6), "the bearer takes the loaded stance and returns to its entry pitch");

    // 7. A clasp between two helpers.
    const trio = (
      role: IAutoMovieMotionHumanBearing.CoupleRole,
      on: IAutoMovieMotionHumanActionContext,
    ): IAutoMovieMotionHumanBearing.ICouple<string> => ({
      ...props(role, on),
      partners: TRIO,
      key: SUPPORTED,
      secondKey: SUPPORTED_LEFT,
    });
    const c: IAutoMovieMotionHumanActionContext = context("c", bodies, solves);
    const before: number = solves.length;
    const first: IAutoMovieMotionHumanPreparedPart =
      requireMotionValue(AutoMovieMotionHumanBearing.couple(a, trio("bearer", a)));
    const second: IAutoMovieMotionHumanPreparedPart =
      requireMotionValue(AutoMovieMotionHumanBearing.couple(c, trio("second", c)));
    const clasp = first.contacts.find(
      (w) =>
        w.kind === "grip" &&
        w.support.kind === "person" &&
        w.support.subject === "c" &&
        w.support.region === "wristLeft",
    );
    const hip = second.contacts.find(
      (w) =>
        w.kind === "grip" &&
        w.support.kind === "person" &&
        w.support.subject === "b" &&
        w.support.region === "hipLeft",
    );
    assert.ok(clasp !== undefined &&
        clasp.part === "rightHand" &&
        nclose(clasp.start, phased.time("hold") / phased.end, 1e-12) &&
        nclose(clasp.end, phased.time("release") / phased.end, 1e-12), "the first helper clasps the second's wrist over the hold");
    assert.ok(hip !== undefined && hip.part === "leftHand", "the second helper grips the borne far hip");
    assert.ok(solves.length === before + 2 &&
        JSON.stringify(solves[before]) === JSON.stringify(solves[before + 1]) &&
        solves[before]!.bearers?.["second"] !== undefined &&
        nclose(readPart(a, phased, first)(middle).pitch, a.entry.posture.pitch, 1e-6) &&
        nclose(readPart(c, phases(c), second)(middle).pitch, c.entry.posture.pitch, 1e-6), "both helpers read one coupling and keep their own stances");

    // 8. Two clasping hands meet under the borne region the clasp names, and
    // not where each would reach the other's wrist as it stands.
    const met: IClaspReading = claspGap(bodies, "lowerBack");
    const apart: IClaspReading = claspGap(bodies, undefined);
    assert.ok(met.gap <= MEET, `two clasping hands meet under the lower back (limit ${MEET} m, ${JSON.stringify(met)})`);
    assert.ok(apart.gap > MEET, `clasping hands reach separate standing wrists without a named region (limit ${MEET} m, ${JSON.stringify(apart)})`);

    // 9. Refusals.
    const absent: IAutoMovieMotionHumanActionContext = {
      ...a,
      performer: (subject: string) => {
        throw createHumanMotionAbort({
          kind: "participant",
          axis: "subject",
          value: subject,
          reason: `no performer "${subject}" is in the scene`,
          fix: "place the performer",
        });
      },
    };
    for (const [title, kind, axis, run] of [
      [
        "a role this law does not perform",
        "parameter",
        "partners.borne",
        () => AutoMovieMotionHumanBearing.couple(a, props("borne", a)),
      ],
      [
        "a second helper without its key",
        "parameter",
        "secondKey",
        () =>
          AutoMovieMotionHumanBearing.couple(a, {
            ...props("bearer", a),
            partners: { ...PARTNERS, second: "c" },
          }),
      ],
      [
        "a window out of order",
        "parameter",
        "to",
        () =>
          AutoMovieMotionHumanBearing.couple(a, {
            ...props("bearer", a),
            start: "release",
            end: "hold",
            reach: "start",
            back: "end",
          }),
      ],
      [
        "a negative extra load",
        "parameter",
        "extra",
        () =>
          AutoMovieMotionHumanBearing.couple(a, {
            ...props("bearer", a),
            extra: -1,
          }),
      ],
      [
        "an absent partner",
        "participant",
        "partners.borne",
        () => AutoMovieMotionHumanBearing.couple(absent, props("bearer", a)),
      ],
      [
        "a clasp with no second helper",
        "parameter",
        "key.holds[1].grips",
        () =>
          AutoMovieMotionHumanBearing.couple(a, {
            ...props("bearer", a),
            key: SUPPORTED,
          }),
      ],
      [
        "a clasp on the hand's own bearer",
        "parameter",
        "key.holds[1].grips",
        () =>
          AutoMovieMotionHumanBearing.couple(a, {
            ...trio("bearer", a),
            key: {
              ...SUPPORTED,
              holds: [
                null,
                {
                  ...SUPPORTED.holds[1]!,
                  grips: { type: "bearer", role: "bearer", region: "wristLeft" },
                },
              ],
            },
          }),
      ],
      [
        "a hand gripping its own wrist",
        "parameter",
        "key.holds[1].grips.region",
        () =>
          AutoMovieMotionHumanBearing.couple(a, {
            ...props("bearer", a),
            key: {
              ...PIGGYBACK,
              holds: [
                PIGGYBACK.holds[0],
                {
                  ...PIGGYBACK.holds[1]!,
                  grips: { type: "own", region: "wristRight" },
                },
              ],
            },
          }),
      ],
    ] as const) {
      const found: ReturnType<typeof readMotionFinding> = readMotionFinding(run());
      assert.deepEqual([found.kind, found.axis], [kind, axis], `${title} is refused on its axis`);
    }
  });
});

/**
 * Bearing a leaned trunk assigns its predicted load to the support.
 *
 * Scenarios:
 *
 * 1. A stock performer without an upper-chest bone bears on a wall during the
 *    named hold.
 * 2. The contact load is the measured tangent of the trunk angle times the
 *    fraction of body mass supported above the legs.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Names the stock rig, the support window and the load's physical inputs.
 * @evidence contracts/development/testing.md#behavioral-verification Reads the prepared bearing contact from the public command on a leaned stock performer.
 * @evidence contracts/development/testing.md#independent-expectations Measures the displayed hips-to-chest angle and subtracts leg mass from total mass to derive the expected load.
 */
describe("interfaces published", () => {
  test("Bearing a leaned trunk assigns its predicted load to the support", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const standing: IAutoMovieMotionHumanPosture = motionActionContext(body, {})
      .entry.posture;
    const [flexion, abduction, twist] = standing.joints.spine ?? [0, 0, 0];
    const context: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
      {
        posture: {
          ...standing,
          pitch: 20,
          joints: {
            ...standing.joints,
            spine: [flexion + 15, abduction, twist],
          },
        },
      },
    );
    const bones: IAutoMovieResolvedBones = body.poseResolution.resolveMap(
      context.entry.pose,
    );
    const hips: IAutoMovieVector3 =
      bones[AutoMovieEngineBoneIndex.hips]!.worldPosition;
    const chest: IAutoMovieVector3 =
      bones[AutoMovieEngineBoneIndex.chest]!.worldPosition;
    const legs: ReadonlySet<AutoMovieHumanoidBone> = new Set([
      "leftUpperLeg",
      "leftLowerLeg",
      "leftFoot",
      "leftToes",
      "rightUpperLeg",
      "rightLowerLeg",
      "rightFoot",
      "rightToes",
    ]);
    const legMass: number = body.massModel.segments.reduce(
      (sum, { bone, mass }): number => sum + (legs.has(bone) ? mass : 0),
      0,
    );
    const upperShare: number = 1 - legMass / body.massModel.mass;
    const angle: number = Math.atan2(
      Math.hypot(chest.x - hips.x, chest.z - hips.z),
      chest.y - hips.y,
    );
    const expected: number = upperShare * Math.tan(angle);
    const phases: IAutoMovieMotionHumanPhases = requireMotionValue(AutoMovieMotionHumanPhases.of(
      context,
      { approach: 0.5, hold: 1, release: 0.5 },
    ));
    const [contact]: readonly IAutoMovieMotionHumanPreparedContact[] =
      requireMotionValue(AutoMovieMotionHumanBearing.bear(context, {
        effector: { type: "back" },
        target: {
          type: "world",
          transform: {
            position: { x: 0, y: 1.2, z: -0.3 },
            rotation: { x: 0, y: 0, z: 0, w: 1 },
          },
        },
        phases,
        start: "contact",
        end: "release",
        load: { type: "lean" },
      })).contacts;
    assert.ok(contact?.part === "back" &&
        contact.kind === "bear" &&
        contact.support.kind === "ground" &&
        nclose(contact.start, 0.25) &&
        nclose(contact.end, 0.75), "the back bears on the wall throughout the named hold");
    assert.ok(bones[AutoMovieEngineBoneIndex.upperChest] === undefined &&
        expected > 0 &&
        nclose(contact?.load ?? 0, expected), `the stock chest gives the bearing load (${contact?.load} versus ${expected})`);
  });
});

/**
 * `AutoMovieMotionHumanBearing.bear` records a body part bearing on a surface:
 * its contact window on the support the target names, its slot claim on an
 * entity's site, and the refusal of a bearing that would leave the body
 * unsupported.
 *
 * Scenarios:
 *
 * 1. The seat bones bearing on a chair's `seat` site from `contact` (1 s of 4 s)
 *    past the action: one `seat` contact window from share 0.25 to 1 on the
 *    chair's `seat` point, and a `seat` claim by the pelvis from 1 s without
 *    end. The part writes no channel: it has no primitive, and its window is
 *    one the part holds without a channel.
 * 2. The back bearing on a world wall frame from `contact` to `release` (3 s): a
 *    `bear` window on the ground support from 0.25 to 0.75 and no claim.
 * 3. A bearing that ends inside the action while it replaces both standing feet,
 *    every entry support, is refused with `base` on `replaces`; one that bears
 *    past the action is not.
 * 4. A held prop's point no hand holds is refused with `participant` on
 *    `effector.prop`; a worn prop's point with `parameter` on `effector`.
 * 5. A half-head load contributes half its measured mass fraction.
 */
describe("support bear", () => {
  /* Whether a call refuses with the kind on the axis. */
  function refusedAs(run: () => ReturnType<typeof AutoMovieMotionHumanBearing.bear>, kind: string, axis: string): boolean {
    const finding: ReturnType<typeof readMotionFinding> = readMotionFinding(run());
    return finding.kind === kind && finding.axis === axis;
  }

  test("`AutoMovieMotionHumanBearing.bear` records a body part bearing on a surface: its contact window on the support the target names, its slot claim on an entity's site, and the refusal of a bearing that would leave the body unsupported", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const rest: IAutoMovieMotionHumanPosture = prepareStandPosture(body)(
      { x: 0, y: 0, z: 0 },
      0,
    );
    const context: IAutoMovieMotionHumanActionContext<object> = {
      ...motionActionContext(body, {}, { subject: "a", posture: rest }),
      performer: (): never => {
        throw new Error("no performer");
      },
    };
    const phases: IAutoMovieMotionHumanPhases<"start" | "end" | "opening" | "contact" | "release"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
      phases: [
        { name: "opening", length: 1, fixed: true },
        { name: "contact", length: 2, fixed: true },
        { name: "release", length: 1, fixed: true },
      ],
    }));

    // 1. The seat on a chair.
    const seated: IAutoMovieMotionHumanPreparedPart =
      requireMotionValue(AutoMovieMotionHumanBearing.bear(context, {
        effector: { type: "pelvis" },
        target: { type: "site", entity: "chair", site: "seat" },
        phases,
        start: "contact",
      }));
    const window: IAutoMovieMotionHumanPreparedContact | undefined =
      seated.contacts?.[0];
    assert.ok(seated.tracks.length === 0 &&
        seated.contacts?.length === 1 &&
        window !== undefined &&
        window.part === "seat" &&
        window.kind === "seat" &&
        window.start === 0.25 &&
        window.end === 1 &&
        window.support.kind === "prop" &&
        window.support.subject === "chair" &&
        window.support.point === "seat" &&
        seated.claims.length === 1 &&
        seated.claims[0]!.role === "seat" &&
        seated.claims[0]!.holder.effector === "pelvis" &&
        seated.claims[0]!.start === 1 &&
        seated.claims[0]!.end === Infinity, "seat contact and claim");

    // 2. The back on a wall.
    const leaning: IAutoMovieMotionHumanPreparedPart =
      requireMotionValue(AutoMovieMotionHumanBearing.bear(context, {
        effector: { type: "back" },
        target: {
          type: "world",
          transform: {
            position: { x: 0, y: 1.2, z: -0.3 },
            rotation: { x: 0, y: 0, z: 0, w: 1 },
          },
        },
        phases,
        start: "contact",
        end: "release",
        load: { type: "segments", segments: ["head"], share: 0.5 },
      }));
    const headMass: number = body.massModel.segments.find(
      ({ bone }) => bone === "head",
    )!.mass;
    const back: IAutoMovieMotionHumanPreparedContact | undefined =
      leaning.contacts?.[0];
    assert.ok(back !== undefined &&
        back.kind === "bear" &&
        back.support.kind === "ground" &&
        back.start === 0.25 &&
        back.end === 0.75 &&
        nclose(back.load ?? -1, headMass / (2 * body.massModel.mass), 1e-12) &&
        leaning.claims.length === 0, "back contact on the ground support, no claim");

    // 3. Unsupported.
    const replaces: readonly IAutoMovieMotionHumanEffector[] = [
      { type: "foot", side: "left" },
      { type: "foot", side: "right" },
    ];
    const refused: ReturnType<typeof readMotionFinding> = readMotionFinding(AutoMovieMotionHumanBearing.bear(context, {
        effector: { type: "back" },
        target: {
          type: "world",
          transform: {
            position: { x: 0, y: 1, z: 0 },
            rotation: { x: 0, y: 0, z: 0, w: 1 },
          },
        },
        phases,
        start: "contact",
        end: "release",
        replaces,
      }));
    assert.deepEqual([refused.kind, refused.axis], ["base", "replaces"], "bearing that leaves no support is refused");
    const past: IAutoMovieMotionHumanPreparedPart =
      requireMotionValue(AutoMovieMotionHumanBearing.bear(context, {
        effector: { type: "back" },
        target: {
          type: "world",
          transform: {
            position: { x: 0, y: 1, z: 0 },
            rotation: { x: 0, y: 0, z: 0, w: 1 },
          },
        },
        phases,
        start: "contact",
        replaces,
      }));
    assert.ok(past.contacts?.length === 1, "bearing past the action keeps a support");

    // 4. Prop points: a held prop no hand holds, and a worn one.
    const floor: IAutoMovieMotionFrameTarget = {
      type: "world",
      transform: {
        position: { x: 0.3, y: 0, z: 0.2 },
        rotation: { x: 0, y: 0, z: 0, w: 1 },
      },
    };
    for (const [label, effector, kind, axis] of [
      [
        "an unheld cane",
        { type: "held", prop: "cane" },
        "participant",
        "effector.prop",
      ],
      [
        "a worn shield",
        { type: "worn", prop: "shield" },
        "parameter",
        "effector",
      ],
    ] as const)
      assert.ok(refusedAs(
          (): ReturnType<typeof AutoMovieMotionHumanBearing.bear> =>
            AutoMovieMotionHumanBearing.bear(context, {
              effector,
              target: floor,
              phases,
              start: "contact",
            }),
          kind,
          axis,
        ), `${label}'s point is refused`);
  });
});
