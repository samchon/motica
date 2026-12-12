import { requireMotionValue } from "../internal/test/motions/requireMotionValue";
import { readMotionFinding } from "../internal/test/motions/readMotionFinding";
import assert from "node:assert/strict";
import {
  describe,
  test,
} from "vitest";
import type {
  IAutoMovieArchetypeError,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanPrepared,
  IAutoMovieMotionHumanPreparedInput,
  IAutoMovieMotionFrameSample,
  AutoMovieGripKind,
  AutoMovieHumanoidBone,
  AutoMovieHumanSide,
  IAutoMovieAffordance,
  IAutoMovieMotionContactFreedom,
  IAutoMovieMotionEvent,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanColliders,
  IAutoMovieMotionHumanDefault,
  IAutoMovieMotionHumanGrip,
  IAutoMovieMotionHumanHand,
  IAutoMovieMotionHumanOperate,
  IAutoMovieMotionHumanPerformanceAim,
  IAutoMovieMotionHumanPhases,
  IAutoMovieMotionHumanPreparedDrive,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionHumanProp,
  IAutoMovieMotionHumanPropReader,
  IAutoMovieMotionProfileMinimumJerk,
  IAutoMovieMotionSlot,
  IAutoMovieMotionTarget,
  IAutoMovieQuaternion,
  IAutoMovieResolvedBone,
  IAutoMovieResolvedBones,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";
import {
  AutoMovieMotionHumanGrip,
  AutoMovieMotionHumanPhases,
  AutoMovieMotionHumanAuthoring,
  AutoMovieMotionHumanBase,
  AutoMovieMotionHumanChain,
  AutoMovieMotionHumanEvaluator,
  AutoMovieMotionHumanFrame,
  AutoMovieMotionHumanHandFrame,
  AutoMovieMotionHumanObject,
  AutoMovieMotionHumanPerformance,
  AutoMovieMotionHumanPosture,
} from "../index";
import {
  humanFixtureBody,
} from "../internal/test/motions/humanFixtureBody";
import {
  motionActionContext,
} from "../internal/test/motions/motionActionContext";
import {
  AutoMovieArchetypeBox,
  AutoMovieArchetypeCyclingHelmet,
} from "@automovie/archetypes";
import {
  nclose,
  vclose,
} from "@automovie/config";
import {
  AutoMovieEngineAffordanceArticulation,
  AutoMovieEngineBoneIndex,
  AutoMovieEngineFilmTolerance,
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import {
  prepareReadPreparedScalar,
} from "../internal/prepared-track-sampling/prepareReadPreparedScalar";
import {
  GripDriveFixture,
} from "../internal/test/motions/authoring/GripDriveFixture";
import {
  GripGeometryFixture,
} from "../internal/test/motions/authoring/GripGeometryFixture";
import {
  pickUpBottle,
} from "../internal/test/motions/authoring/pickUpBottle";
import { requireArchetypeFixture } from "../internal/test/requireArchetypeFixture";
import { readHumanObjectArticulation } from "../internal/object-articulation/readHumanObjectArticulation";
import {
  testAffordance,
} from "../internal/test/motions/testAffordance";
import {
  AutoMovieMotionHumanDefaults,
} from "./AutoMovieMotionHumanDefaults";

describe("AutoMovieMotionHumanGrip.on", () => {
  test("lays a palm beside a body site's point when an offset is given", async () => {
    // The right palm lays on the abdomen, a broad region, once on its own
    // point and once 3 cm across its tangent plane: both seat. A narrow limb
    // has no room for such an offset, so the test does not use one.
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const context = motionActionContext(body, {});
    const phases: IAutoMovieMotionHumanPhases<"start" | "end" | "reach" | "contact" | "release"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
      phases: [
        { name: "reach", length: 1, fixed: true },
        { name: "contact", length: 1, fixed: true },
        { name: "release", length: 1, fixed: true },
      ],
    }));
    const options = {
      phases,
      target: { type: "site", site: "abdomen" },
      side: "right",
      time: "contact",
      release: "release",
    } as const;
    const plain: number = requireMotionValue(AutoMovieMotionHumanGrip.on(context, options)).contacts.length;
    const beside: number = requireMotionValue(AutoMovieMotionHumanGrip.on(context, {
      ...options,
      offset: { type: "offset", up: 0, out: 0.03 },
    })).contacts.length;
    assert.deepEqual({ plain, beside }, { plain: 1, beside: 1 });
  });
});

/**
 * The stock cycling helmet's side walls, its `hold` and its `brace`, each
 * accept a power grasp, palm on the wall and fingers up over the dome, by
 * either hand, all five digits closing on the shell: a pick up takes whichever
 * wall is near and the put-on gives the other hand the opposite one.
 *
 * Scenarios:
 *
 * 1. The left and right hands each close all five digits on the `hold` wall.
 * 2. The left and right hands each close all five digits on the `brace` wall.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Names both hands, both walls and the required closure of all five digits.
 * @evidence contracts/development/testing.md#behavioral-verification Reads the public grip on each stock helmet affordance for each hand.
 * @evidence contracts/development/testing.md#independent-expectations Contact with the shell requires a zero gap without penetration for each digit, within 1 micrometre of zero.
 */
describe("cycling helmet grip", () => {
  test("The stock cycling helmet's side walls, its `hold` and its `brace`, each accept a power grasp, palm on the wall and fingers up over the dome, by either hand, all five digits closing on the shell: a pick up takes whichever wall is near and the put-on gives the other hand the opposite one", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const prop: IAutoMovieMotionHumanProp = AutoMovieMotionHumanObject.prop(
      "helmet",
      requireArchetypeFixture(AutoMovieArchetypeCyclingHelmet.create({ id: "helmet" })),
      { at: { x: 0, y: 0, z: 0 }, yaw: 0 },
    );
    const context: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
      { props: [prop] },
    );
    for (const site of ["hold", "brace"] as const)
      for (const side of ["left", "right"] as const) {
        const read: NonNullable<ReturnType<typeof AutoMovieMotionHumanGrip.prepareAt>["value"]> =
          requireMotionValue(AutoMovieMotionHumanGrip.prepareAt(context, {
            target: { type: "site", entity: "helmet", site },
            side,
          }));
        const held: IAutoMovieMotionHumanGrip.IHeld = requireMotionValue(read(0));
        assert.ok((["Thumb", "Index", "Middle", "Ring", "Little"] as const).every(
            (digit): boolean => {
              const gap: number | undefined = held.closure.gaps[digit];
              return gap !== undefined && gap >= 0 && nclose(gap, 0, 1e-6);
            },
          ), `the ${side} power grasp closes all five digits on the ${site} wall`);
      }
  });
});

/**
 * Place a hand on a moving round handle through the public authoring SDK.
 *
 * Scenarios:
 * 1. A handle along world X holds the grip at its centre.
 * 2. A translated handle turned onto world Y admits an interior shoulder
 *    projection and clamps projections past either end.
 * 3. Reading the first pose again gives the same placement and its own socket.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Defines how the handle moves and where its finite bar should stop a sliding grip.
 * @evidence contracts/development/testing.md#behavioral-verification Uses the package entry point and reconstructs the world contact and roll axis from its limb target.
 * @evidence contracts/development/testing.md#independent-expectations The expected world axis and contact positions come from the authored geometry and explicit projections.
 */
describe("grip cylinder", () => {
  test("Place a hand on a moving round handle through the public authoring SDK", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const grip = AutoMovieMotionHumanGrip.prepareCylinder(body, "left");
    const centre: IAutoMovieVector3 = { x: 0.23, y: 1.06, z: -0.17 };
    const identity: IAutoMovieQuaternion = { x: 0, y: 0, z: 0, w: 1 };
    const horizontal: IAutoMovieMotionHumanGrip.ICylinderTarget = grip(
      centre,
      identity,
    );
    assert.ok(AutoMovieEngineVector3.length(horizontal.contact) > 0, "the anatomical socket is away from the wrist");
    inspect(horizontal, centre, { x: 1, y: 0, z: 0 });

    const moved: IAutoMovieVector3 = { x: -0.31, y: 1.19, z: 0.21 };
    const quarter: IAutoMovieQuaternion = {
      x: 0,
      y: 0,
      z: Math.SQRT1_2,
      w: Math.SQRT1_2,
    };
    for (const [shoulder, expected] of [
      [moved.y + 0.7, moved.y + 0.2],
      [moved.y + 0.07, moved.y + 0.07],
      [moved.y - 0.7, moved.y - 0.2],
    ] as const)
      inspect(
        grip(moved, quarter, {
          shoulder: { x: 0.41, y: shoulder, z: 0.53 },
          length: 0.4,
        }),
        { ...moved, y: expected },
        { x: 0, y: 1, z: 0 },
      );

    const again: IAutoMovieMotionHumanGrip.ICylinderTarget = grip(
      centre,
      identity,
    );
    assert.deepEqual(again, horizontal, "returning to a prior handle frame");
    assert.ok(again.contact !== horizontal.contact, "independent socket");

    function inspect(
      goal: IAutoMovieMotionHumanGrip.ICylinderTarget,
      expected: IAutoMovieVector3,
      axis: IAutoMovieVector3,
    ): void {
      const world: IAutoMovieVector3 = AutoMovieEngineVector3.add(
        goal.point,
        AutoMovieEngineQuaternion.rotateVector(goal.rotation, goal.contact),
      );
      assert.ok(AutoMovieEngineVector3.distance(world, expected) < 1e-12, "the anatomical grip meets the selected point on the handle");
      assert.deepEqual(goal.freedom.type, "cylinder", "roll freedom");
      const worldAxis: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
        goal.rotation,
        goal.freedom.axis,
      );
      assert.ok(AutoMovieEngineVector3.distance(worldAxis, axis) < 1e-12, "the roll axis follows the handle");
    }
  });
});

/**
 * `AutoMovieMotionHumanGrip.drive` moves a mechanism with a hand,
 * `duration` times it from the defaults and `width` sizes a grasp.
 *
 * Scenarios, on an m-average performer, over the phases approach 0.6 s,
 * hold 0.5 s, release 0.4 s:
 *
 * 1. A knob turned 90 degrees at a world frame ahead of the chest, on from
 *    `contact`, turned by `release` and back by `end`: one track on the
 *    right arm from the action's start to `end`, the events `drive` and
 *    `driven` at their action seconds, and no prop drive, since the frame
 *    is no prop's articulation.
 * 2. Instants out of order refuse with `parameter` on `until`.
 * 3. A swing with no hinge on a frame that rides no hinge refuses with
 *    `affordance` on `mechanism.hinge`; a press with no travel on a frame
 *    with no articulation refuses with `parameter` on `mechanism.travel`.
 * 4. `duration` of each mechanism is its kind's defaults key.
 * 5. `width` of a carton's handle is the grasp's own aperture at the
 *    action's start (`at`), and a world frame refuses with `parameter` on
 *    `target`.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Names the drive's part, its events, the timing, the width and each refusal.
 * @evidence contracts/development/testing.md#behavioral-verification Builds the parts and reads the values through the public owner on a stored body.
 * @evidence contracts/development/testing.md#independent-expectations Event seconds are the named phases' instants, each duration uses its own defaults key, and the width equals the aperture read by `prepareAt`.
 */
describe("grip drive", () => {
  function refusal(result: ReturnType<typeof AutoMovieMotionHumanGrip.drive>): readonly [string, string] {
    const refused: ReturnType<typeof readMotionFinding> = readMotionFinding(result);
    return [refused.kind, refused.axis];
  }

  test("`AutoMovieMotionHumanGrip.drive` moves a mechanism with a hand, `duration` times it from the defaults and `width` sizes a grasp", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const carton: IAutoMovieMotionHumanProp = AutoMovieMotionHumanObject.prop(
      "carton",
      requireArchetypeFixture(AutoMovieArchetypeBox.create({
        width: 0.43,
        height: 0.33,
        depth: 0.36,
        sideHandles: true,
      })),
      { at: { x: 0, y: 0.8, z: 0.45 }, yaw: 0 },
    );
    const context: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
      { props: [carton] },
    );
    const phases: IAutoMovieMotionHumanPhases = requireMotionValue(AutoMovieMotionHumanPhases.of(
      context,
      { approach: 0.6, hold: 0.5, release: 0.4 },
    ));
    const knob = {
      type: "world",
      transform: {
        position: { x: -0.15, y: 1.1, z: 0.45 },
        rotation: { x: 0, y: 0, z: 0, w: 1 },
      },
    } as const;
    const effector = { type: "hand", side: "right", surface: "grip" } as const;

    // 1. The part.
    const turned: IAutoMovieMotionHumanPreparedPart =
      requireMotionValue(AutoMovieMotionHumanGrip.drive(context, {
        phases,
        target: knob,
        effector,
        mechanism: { type: "turn", angle: 90 },
        time: "contact",
        holdEnd: "release",
        end: "end",
      }));
    const track = turned.tracks[0];
    assert.ok(turned.tracks.length === 1 && track?.type === "limb" &&
        track.limb === "rightArm" && nclose(track.start, 0) && nclose(track.end, phases.time("end")), "one track on the right arm over the whole trajectory");
    assert.deepEqual(turned.events.map((e: IAutoMovieMotionEvent): string => e.name), ["drive", "driven"], "drive event names");
    assert.ok(nclose(turned.events[0]!.time, phases.time("contact")) &&
      nclose(turned.events[1]!.time, phases.time("release")), "drive and driven at their action seconds");
    assert.deepEqual(turned.drives, [], "a frame that is no articulation drives no prop");

    // 2. Order.
    assert.deepEqual(refusal(
        AutoMovieMotionHumanGrip.drive(context, {
          phases,
          target: knob,
          effector,
          mechanism: { type: "turn", angle: 90 },
          time: "release",
          holdEnd: "contact",
        }),
      ), ["parameter", "until"], "a move that ends before the hand arrives refuses on until");

    // 3. Mechanisms the target cannot answer.
    assert.deepEqual(refusal(
        AutoMovieMotionHumanGrip.drive(context, {
          phases,
          target: knob,
          effector,
          mechanism: { type: "swing", angle: 60 },
          time: "contact",
        }),
      ), ["affordance", "mechanism.hinge"], "a swing with no hinge refuses on mechanism.hinge");
    assert.deepEqual(refusal(
        AutoMovieMotionHumanGrip.drive(context, {
          phases,
          target: knob,
          effector: { type: "hand", side: "right", surface: "indexTip" },
          mechanism: { type: "press" },
          time: "contact",
        }),
      ), ["parameter", "mechanism.travel"], "a press with no travel refuses on mechanism.travel");

    // 4. Durations.
    for (const mechanism of [
      { type: "press", travel: 0.01 },
      { type: "turn", angle: 90 },
      { type: "slide", travel: 0.2 },
      { type: "swing", angle: 60 },
    ] as const)
      assert.deepEqual(AutoMovieMotionHumanGrip.duration(context, { mechanism }), AutoMovieMotionHumanDefaults.number(context, { key: `drive.${mechanism.type}` })
          .value, `${mechanism.type} lasts its defaults key`);

    // 5. Widths.
    const handle = { type: "site", entity: "carton", site: "right" } as const;
    const width: ReturnType<typeof AutoMovieMotionHumanGrip.width> = AutoMovieMotionHumanGrip.width(context, { target: handle, side: "right" });
    assert.equal(width.success, true);
    assert.ok(nclose(
        width.value,
        requireMotionValue(requireMotionValue(AutoMovieMotionHumanGrip.prepareAt(context, { target: handle, side: "right" }))(0)).aperture,
      ), "a handle's width is the grasp's aperture");
    const refusedWidth: ReturnType<typeof AutoMovieMotionHumanGrip.width> = AutoMovieMotionHumanGrip.width(context, { target: knob, side: "right" });
    assert.equal(refusedWidth.success, false);
    assert.equal(refusedWidth.value, null);
    assert.deepEqual(
      refusedWidth.errors.map(({ kind, axis }) => [kind, axis]),
      [["parameter", "target"]],
      "a world frame has no width",
    );
  });
});

/**
 * A hand driving a hinge declares contact on the handle riding that hinge.
 *
 * Scenarios:
 *
 * 1. The right hand takes a hinged bar after 0.6 seconds, swings it until
 *    1.1 seconds and returns by 1.5. The contact names the bar, the drive
 *    names the hinge, and the prop stays independent of the hand's custody.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Names the articulation, material site, contact clock and custody.
 * @evidence contracts/development/testing.md#behavioral-verification Calls the public Grip.drive command on a stored body and an articulated rail and reads its prepared contact and drive.
 * @evidence contracts/development/testing.md#independent-expectations The 0.6 and 1.1 second bounds come from the authored 0.6 s approach, 0.5 s hold and 0.4 s release. The rail fixture declares the handle and its hinge as separate sites.
 */
describe("grip drive contact", () => {
  test("A hand driving a hinge declares contact on the handle riding that hinge", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const entered: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
    );
    const shoulder: IAutoMovieVector3 = body.poseResolution.resolveMap(
      entered.entry.pose,
    )[AutoMovieEngineBoneIndex.rightUpperArm]!.worldPosition;
    const prop: IAutoMovieMotionHumanProp = GripDriveFixture.hingedRail(
      shoulder.x,
    );
    const context: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
      { props: [prop] },
    );
    const phases: IAutoMovieMotionHumanPhases = GripGeometryFixture.phasesOf(
      context,
    );
    const part: IAutoMovieMotionHumanPreparedPart = requireMotionValue(AutoMovieMotionHumanGrip.drive(
      context,
      {
        phases,
        target: GripGeometryFixture.BAR,
        effector: { type: "hand", side: "right", surface: "grip" },
        mechanism: { type: "swing", angle: 4 },
        time: "contact",
        holdEnd: "release",
        end: "end",
      },
    ));
    assert.equal(part.contacts.length, 1);
    const contact: IAutoMovieMotionHumanPreparedPart["contacts"][number] =
      part.contacts[0]!;
    assert.equal(contact.part, "rightHand");
    assert.equal(contact.kind, "grip");
    assert.deepEqual(contact.support, {
      kind: "prop",
      subject: "rail",
      point: "bar",
      carries: false,
    });
    assert(nclose(contact.start, 0.6 / 1.5, 1e-12));
    assert(nclose(contact.end, 1.1 / 1.5, 1e-12));
    assert.equal(part.drives[0]?.articulation, "hinge");
    assert.equal(part.claims[0]?.site, "bar");
    assert.equal(part.holds.length, 0);
  });
});

/**
 * Close a driven hinge to its lower stop in the displayed action.
 *
 * Scenarios:
 * 1. The hand closes a partly open rail. The hinge stays within its range
 *    through release, and the handle returns to its rest position.
 * 2. A stroke that requests a quarter degree below the lower stop refuses.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Names the held lower stop and the out-of-range command.
 * @evidence contracts/development/testing.md#behavioral-verification Reads the articulation and handle through public Grip.drive and film playback.
 * @evidence contracts/development/testing.md#independent-expectations A six-degree closing stroke from six degrees passes through three degrees and seats the handle at its authored rest position.
 */
describe("grip drive hinge stop", () => {
  test("Close a driven hinge to its lower stop in the displayed action", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const entered: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
    );
    const shoulder: IAutoMovieVector3 = body.poseResolution.resolveMap(
      entered.entry.pose,
    )[AutoMovieEngineBoneIndex.rightUpperArm]!.worldPosition;
    const rail: IAutoMovieMotionHumanProp = GripDriveFixture.hingedRail(
      shoulder.x,
    );
    const initial: number = 6;
    const input = AutoMovieEngineAffordanceArticulation.prepareInput(
      rail.affordances!,
      "hinge",
    );
    const prop: IAutoMovieMotionHumanProp = {
      ...rail,
      tracks: [
        {
          articulation: "hinge",
          start: 0,
          duration: 0.1,
          travel: (): number => initial,
        },
      ],
      articulate: (state): IAutoMovieMotionHumanProp.IPosed => {
        const travel: number = state.hinge ?? 0;
        assert.ok(
          input(travel).success,
          `hinge travel ${travel}° is outside its range`,
        );
        return requireArchetypeFixture(readHumanObjectArticulation(rail, state));
      },
    };
    const film: AutoMovieMotionHumanPerformance = new AutoMovieMotionHumanPerformance({
      seed: "grip-drive-hinge-stop",
      performers: [
        {
          subject: "operator",
          body,
          at: { x: 0, y: 0, z: 0 },
          yaw: 0,
          proficiency: { type: "level", level: "trained" },
        },
      ],
      props: [prop],
      composition: AutoMovieMotionHumanChain.subject("operator").play({
        name: "close",
        anchor: "close",
        params: {},
        template: (context) => {
          const phases: IAutoMovieMotionHumanPhases = GripGeometryFixture.phasesOf(context);
          const drive = (angle: number): ReturnType<typeof AutoMovieMotionHumanGrip.drive> =>
            AutoMovieMotionHumanGrip.drive(context, {
              phases,
              target: GripGeometryFixture.BAR,
              effector: { type: "hand", side: "right", surface: "grip" },
              mechanism: { type: "swing", angle },
              time: "contact",
              holdEnd: "release",
              end: "end",
            });
          const outside: ReturnType<typeof readMotionFinding> = readMotionFinding(drive(-initial - 0.25));
          assert.deepEqual([outside.kind, outside.axis], ["parameter", "mechanism"]);
          return requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
            phases,
            base: AutoMovieMotionHumanBase.entered(context, { phases }),
            parts: [requireMotionValue(drive(-initial))],
          }));
        },
      }).node,
    });
    const start: number = requireMotionValue(film.time({ of: "close", event: "drive" }));
    const end: number = requireMotionValue(film.time({ of: "close", event: "driven" }));
    const state = film.state("rail");
    const site: ReturnType<AutoMovieMotionHumanPerformance["site"]> = film.site("rail", "bar");
    const rest: IAutoMovieVector3 = AutoMovieEngineVector3.add(
      rail.frame.position,
      rail.affordances![0]!.frame.translation,
    );
    assert(nclose(state(start).hinge!, initial, 1e-12));
    assert(nclose(state((start + end) / 2).hinge!, initial / 2, 1e-12));
    for (const second of [end - 1e-6, end, end + 0.1]) {
      const travel: number = state(second).hinge!;
      const tolerance: number = second < end ? 1e-12 : 0;
      assert.ok(
        travel >= 0 && nclose(travel, 0, tolerance),
        `hinge at ${second} s is ${travel}°`,
      );
      assert(vclose(requireMotionValue(site(second)).position, rest, 1e-8));
    }
  });
});

/**
 * Drive a fixed cupboard handle through a profiled swing from a partly open hinge.
 *
 * Scenarios:
 *
 * 1. Opening and closing strokes start after the grip closes and end before
 *    release. The prop and wrist replay the quintic and hold the final angle.
 * 2. Closing to the lower stop keeps the live hinge in range up to the stop.
 * 3. Strokes outside the hinge's range, one before contact, a damped stroke
 *    and the same handle on a portable prop are refused on their owning axes.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Names the joint's entering travel, contact clock, held angle and refusals.
 * @evidence contracts/development/testing.md#behavioral-verification Calls Grip.drive on a stored body and displays its output against a fixed hinge that checks the range on every read.
 * @evidence contracts/development/testing.md#independent-expectations Computes the joint displacement and rate with the minimum-jerk polynomial and rotates the entering held wrist about the fixed hinge with planar trigonometry.
 */
describe("grip fixed hinge drive profile", () => {
  test("Drive a fixed cupboard handle through a profiled swing from a partly open hinge", async () => {
    const body = await humanFixtureBody("m-average");
    const entered = motionActionContext(body, {}, { offset: 2 });
    const shoulder: IAutoMovieVector3 = body.poseResolution.resolveMap(
      entered.entry.pose,
    )[
      AutoMovieEngineBoneIndex.rightUpperArm
    ]!.worldPosition;
    const base: number = 4;
    const prop: IAutoMovieMotionHumanProp = GripDriveFixture.cupboard(
      shoulder.x,
      true,
    );
    const context: IAutoMovieMotionHumanActionContext = GripDriveFixture.withReader(
      entered,
      prop,
      (): number => base,
    );
    const phases = GripGeometryFixture.phasesOf(context);
    const held: number = phases.time("contact");
    const release: number = phases.time("release");
    const profile: IAutoMovieMotionProfileMinimumJerk = {
      type: "minimum-jerk",
      from: 0,
      to: 4,
      start: held + 0.1,
      end: release - 0.1,
    };
    const options = {
      phases,
      target: { type: "site", entity: prop.subject, site: "handle" },
      effector: { type: "hand", side: "right", surface: "grip" },
      mechanism: { type: "swing", angle: 1 },
      time: "contact",
      holdEnd: "release",
      end: "end",
      profile,
    } as const;
    // The handle still has a pose at the stop, but its joint refuses the stroke.
    const jam: IAutoMovieArchetypeError = {
      domain: "archetype", archetype: "cupboard", kind: "articulation", severity: "error",
      axis: "hinge", path: "cupboard.hinge", value: 8, feasible: null,
      expected: "a free hinge", reason: "the hinge jams at eight degrees",
      fix: "stop the stroke before the hinge jams",
    };
    const jammed: IAutoMovieMotionHumanProp = {
      ...prop,
      articulate: (state: Readonly<Record<string, number>>): IAutoMovieMotionHumanProp.ArticulationResult => {
        const pose: IAutoMovieMotionHumanProp.ArticulationResult = readHumanObjectArticulation(prop, state);
        return state.hinge === 8 ? { success: false, value: pose.value, errors: [jam] } : pose;
      },
    };
    const stopped: ReturnType<typeof AutoMovieMotionHumanGrip.drive> = AutoMovieMotionHumanGrip.drive(
      GripDriveFixture.withReader(entered, jammed, (): number => base),
      options,
    );
    assert.ok(!stopped.success);
    assert.equal(stopped.value, null);
    assert.equal(stopped.errors[0]?.source, jam);
    assert.equal(stopped.errors[0]?.location?.filmTime, context.offset + profile.end);
    const hinge: IAutoMovieVector3 = AutoMovieEngineVector3.add(
      prop.frame.position,
      prop.affordances![0]!.frame.translation,
    );
    const span: number = profile.end - profile.start;
    const quarter: number = profile.start + span / 4;
    const midpoint: number = profile.start + span / 2;
    for (const to of [profile.to, -base]) {
      const part: IAutoMovieMotionHumanPreparedPart = requireMotionValue(AutoMovieMotionHumanGrip.drive(
        context,
        {
          ...options,
          profile: { ...profile, to },
        },
      ));
      assert.equal(part.drives.length, 1);
      const drive: IAutoMovieMotionHumanPreparedPart["drives"][number] = part.drives[0]!;
      assert.equal(drive.articulation, "hinge");
      assert.equal(part.claims[0]!.site, options.target.site);
      assert.deepEqual(
        part.events.filter(({ name }) => name === "drive" || name === "driven"),
        [
          { name: "drive", time: held },
          { name: "driven", time: release },
        ],
      );
      assert(nclose(drive.travel.times[0]!, held, 0));
      assert(nclose(drive.travel.times.at(-1)!, release, 0));
      const travel: (t: number) => number = prepareReadPreparedScalar(
        drive.travel,
      );
      const displayed = GripGeometryFixture.displayed(
        GripDriveFixture.withReader(entered, prop, (film: number): number =>
          travel(film - entered.offset),
        ),
        part,
      );
      const wrist = (time: number): IAutoMovieVector3 =>
        displayed(time)[AutoMovieEngineBoneIndex.rightHand]!.worldPosition;
      const first: IAutoMovieVector3 = wrist(held);
      const arm: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(
        first,
        hinge,
      );
      const quarterTravel: number = to * (10 / 4 ** 3 - 15 / 4 ** 4 + 6 / 4 ** 5);
      for (const [time, degrees, tolerance] of [
        [held - 0.01, 0, 0],
        [held, 0, 0],
        [profile.start, 0, 0],
        [quarter, quarterTravel, 1e-9],
        [profile.end - 1e-6, to, 1e-9],
        [profile.end, to, 0],
        [release, to, 0],
        [phases.end, to, 0],
      ] as const) {
        assert(nclose(travel(time), base + degrees, tolerance));
        if (time < held || time > release) continue;
        const radians: number = (degrees * Math.PI) / 180;
        const expected: IAutoMovieVector3 = {
          x: hinge.x + arm.x * Math.cos(radians) + arm.z * Math.sin(radians),
          y: first.y,
          z: hinge.z + arm.z * Math.cos(radians) - arm.x * Math.sin(radians),
        };
        assert(
          AutoMovieEngineVector3.distance(wrist(time), expected) <= AutoMovieEngineFilmTolerance.SITE,
        );
      }
      const step: number = span * 1e-5;
      const rate = (time: number): number => (travel(time + step) - travel(time - step)) / (2 * step);
      assert(nclose(rate(profile.start), 0, 1e-6));
      assert(nclose(rate(midpoint), (15 / 8) * (to / span), 1e-6));
      assert(nclose(rate(profile.end), 0, 1e-6));
    }
    const overflow: ReturnType<typeof readMotionFinding> = readMotionFinding(
      AutoMovieMotionHumanGrip.drive(context, {
        ...options,
        profile: { ...profile, to: 18 },
      }),
    );
    assert.equal(overflow?.axis, "profile.to");
    assert.deepEqual(overflow?.feasible, {
      kind: "range",
      minimum: -4,
      maximum: 16,
      unit: "deg",
    });
    assert.equal(readMotionFinding(
      AutoMovieMotionHumanGrip.drive(context, { ...options, profile: { ...profile, to: -base - 0.25 } }),
    )?.axis, "profile.to");
    assert.equal(readMotionFinding(
      AutoMovieMotionHumanGrip.drive(context, { ...options, profile: { ...profile, start: held - 0.01 } }),
    )?.axis, "profile");
    assert.equal(readMotionFinding(
      AutoMovieMotionHumanGrip.drive(context, {
        ...options, profile: { type: "damped", from: 0, to: profile.to, start: profile.start, frequency: 1 },
      }),
    )?.axis, "profile.type");
    assert.equal(readMotionFinding(
      AutoMovieMotionHumanGrip.drive(GripDriveFixture.withReader(entered, GripDriveFixture.cupboard(shoulder.x, false), (): number => base), options),
    )?.axis, "target");
  });
});

/**
 * Drive a fixed hinge to a fractional upper stop from a partly open state.
 *
 * Scenarios:
 *
 * 1. The admitted displacement from 0.03 to 0.30 degrees fits and holds
 *    at the exact hinge stop throughout its release.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Names the entered angle, mechanical stop and replay requirement.
 * @evidence contracts/development/testing.md#behavioral-verification Poses the handle at the final angle through Grip.drive on a fixed joint with strict travel admission.
 * @evidence contracts/development/testing.md#independent-expectations Reads the emitted drive at the stroke end and after release and compares it with the fixture's absolute limit.
 */
describe("grip fixed hinge upper stop", () => {
  test("Drive a fixed hinge to a fractional upper stop from a partly open state", async () => {
    const body = await humanFixtureBody("m-average");
    const entered = motionActionContext(body, {});
    const shoulder: IAutoMovieVector3 = body.poseResolution.resolveMap(
      entered.entry.pose,
    )[
      AutoMovieEngineBoneIndex.rightUpperArm
    ]!.worldPosition;
    const base: number = 0.03;
    const limit: number = 0.30;
    const prop: IAutoMovieMotionHumanProp = GripDriveFixture.cupboard(
      shoulder.x,
      true,
      limit,
    );
    const context: IAutoMovieMotionHumanActionContext = GripDriveFixture.withReader(
      entered,
      prop,
      (): number => base,
    );
    const phases = GripGeometryFixture.phasesOf(context);
    const profile: IAutoMovieMotionProfileMinimumJerk = {
      type: "minimum-jerk",
      from: 0,
      to: 0.27,
      start: phases.time("contact"),
      end: phases.time("release"),
    };
    const part: IAutoMovieMotionHumanPreparedPart = requireMotionValue(AutoMovieMotionHumanGrip.drive(
      context,
      {
        phases,
        target: { type: "site", entity: prop.subject, site: "handle" },
        effector: { type: "hand", side: "right", surface: "grip" },
        mechanism: { type: "swing", angle: 1 },
        time: "contact",
        holdEnd: "release",
        end: "end",
        profile,
      },
    ));
    const travel = prepareReadPreparedScalar(part.drives[0]!.travel);
    assert(nclose(travel(profile.end), limit, 0));
    assert(nclose(travel(phases.end), limit, 0));
  });
});

/**
 * `AutoMovieMotionHumanGrip.freedom` reads the freedom a gripping hand has from
 * the affordance alone, in the hand's rest frame.
 *
 * Scenarios:
 *
 * 1. A round handle 0.4 m long in its own power grip gives, for either hand, a
 *    cylinder with a unit axis and an even slide each way, short of half the
 *    handle.
 * 2. The same handle with the prop turned and moved gives the same freedom,
 *    since the hand and the affordance turn together.
 * 3. A hook grip on the handle gives a hook whose bar may lie 45 degrees off
 *    square; a precision grip holds the whole frame.
 * 4. A table top with no grip kind of its own gives a slab whose unit normal
 *    is free the whole way round.
 * 5. A site that names no prop, and an affordance the prop does not declare,
 *    are refused.
 *
 * @evidence contracts/development/common.md#meaningful-documentation States each affordance and grip the owner reads and every refusal it makes.
 * @evidence contracts/development/testing.md#behavioral-verification Calls the public owner on a recorded body's two hands and an authored prop with collider shapes, at two prop poses.
 * @evidence contracts/development/testing.md#independent-expectations The slide is bounded by the declared length, the pose invariance by comparing two prop frames, the hook's bound by the cited 45 degrees, and the variants by the affordance kinds alone.
 */
describe("grip freedom", () => {
  test("`AutoMovieMotionHumanGrip.freedom` reads the freedom a gripping hand has from the affordance alone, in the hand's rest frame", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const Q: typeof AutoMovieEngineQuaternion = AutoMovieEngineQuaternion;
    const V: typeof AutoMovieEngineVector3 = AutoMovieEngineVector3;
    const handle: IAutoMovieAffordance = testAffordance(
      "handle",
      "handle",
      { x: 0.1, y: 0.2, z: 0 },
      { x: 0, y: 0, z: Math.SQRT1_2, w: Math.SQRT1_2 },
      { grip: "power", aperture: 0.03, symmetry: "round", length: 0.4 },
    );
    const top: IAutoMovieAffordance = testAffordance(
      "top",
      "surface",
      { x: 0, y: 0.4, z: 0 },
      Q.identity(),
      {},
    );
    function prop(frame: IAutoMovieRigidTransform): IAutoMovieMotionHumanProp {
      return {
        subject: "crate",
        frame,
        points: {},
        affordances: [handle, top],
        shapes: [
          {
            id: "handle",
            kind: "box",
            material: "wood",
            transform: {
              position: handle.frame.translation,
              rotation: Q.identity(),
            },
            halfExtents: { x: 0.015, y: 0.2, z: 0.015 },
          },
          {
            id: "top",
            kind: "box",
            material: "wood",
            transform: { position: top.frame.translation, rotation: Q.identity() },
            halfExtents: { x: 0.3, y: 0.01, z: 0.2 },
          },
        ],
      };
    }
    const still: IAutoMovieRigidTransform = {
      position: { x: 0, y: 0.8, z: 0.4 },
      rotation: Q.identity(),
    };
    const turned: IAutoMovieRigidTransform = {
      position: { x: -0.3, y: 1.1, z: 0.5 },
      rotation: Q.prepareAxisAngle(V.normalize({ x: 0.2, y: 1, z: -0.1 }))(40),
    };
    function context(
      frame: IAutoMovieRigidTransform,
    ): IAutoMovieMotionHumanActionContext {
      return motionActionContext(body, {}, { props: [prop(frame)] });
    }
    const freedom = (
      frame: IAutoMovieRigidTransform,
      side: AutoMovieHumanSide,
      site: string,
      grip?: "hook" | "precision",
    ): IAutoMovieMotionContactFreedom =>
      requireMotionValue(AutoMovieMotionHumanGrip.freedom(context(frame), {
        target: { type: "site", entity: "crate", site },
        side,
        ...(grip === undefined ? {} : { grip }),
      }));

    // 1. and 2. A power grip on the round handle, at two prop poses.
    let cylinder: boolean = true;
    let invariant: boolean = true;
    for (const side of ["left", "right"] as const) {
      const held: IAutoMovieMotionContactFreedom = freedom(still, side, "handle");
      cylinder &&=
        held.type === "cylinder" &&
        nclose(V.length(held.axis), 1, 1e-12) &&
        held.slide !== undefined &&
        nclose(held.slide.back, held.slide.ahead, 0) &&
        held.slide.back > 0 &&
        held.slide.back < 0.2;
      const moved: IAutoMovieMotionContactFreedom = freedom(
        turned,
        side,
        "handle",
      );
      invariant &&=
        held.type === "cylinder" &&
        moved.type === "cylinder" &&
        V.length(V.subtract(held.axis, moved.axis)) < 1e-9 &&
        JSON.stringify(held.slide) === JSON.stringify(moved.slide);
    }
    assert.ok(cylinder, "a power grip on a round handle slides evenly along a unit axis, short of half its length");
    assert.ok(invariant, "the freedom is the same however the prop is placed");

    // 3. A hook and a precision grip on the same handle.
    const hook: IAutoMovieMotionContactFreedom = freedom(
      still,
      "right",
      "handle",
      "hook",
    );
    assert.ok(hook.type === "hook" && hook.diagonal === 45, "a hook grip lets the bar lie 45 degrees off square");
    assert.ok(freedom(still, "right", "handle", "precision").type === "fixed", "a precision grip holds the whole frame");
    for (const [kind, explicitFixed, axialRoll] of [
      ["power", false, true],
      ["power", true, false],
      ["precision", false, false],
      ["hook", false, false],
    ] as const) {
      const entered = context(still);
      const phases: NonNullable<ReturnType<typeof AutoMovieMotionHumanPhases.of<never>>["value"]> = requireMotionValue(AutoMovieMotionHumanPhases.of(entered, {
        approach: 0.6,
        hold: 0.5,
      }));
      const take: Extract<ReturnType<typeof AutoMovieMotionHumanGrip.on>, { success: true }>["value"] = requireMotionValue(AutoMovieMotionHumanGrip.on(entered, {
        phases,
        target: { type: "site", entity: "crate", site: "handle" },
        side: "right",
        time: "contact",
        grip: kind,
        ...(explicitFixed ? { freedom: { type: "fixed" as const } } : {}),
      }));
      assert.deepEqual(take.holds.map(({ site, grip, axialRoll }) => ({ site, grip, axialRoll })), [{ site: "handle", grip: kind, axialRoll }], `acquisition records the ${kind} grip on the round handle`);
    }

    // 4. A flat palm on a table top.
    const slab: IAutoMovieMotionContactFreedom = freedom(still, "left", "top");
    assert.ok(slab.type === "slab" &&
        nclose(V.length(slab.normal), 1, 1e-12) &&
        slab.turn === undefined, "a table top gives a slab free the whole way round about a unit normal");

    // 5. Refusals.
    const unnamed: ReturnType<typeof readMotionFinding> = readMotionFinding(
      AutoMovieMotionHumanGrip.freedom(context(still), {
        target: { type: "site", site: "handle" },
        side: "left",
      }),
    );
    assert.match(unnamed.reason, /names no prop/);
    const unknown: ReturnType<typeof readMotionFinding> = readMotionFinding(
      AutoMovieMotionHumanGrip.freedom(context(still), {
        target: { type: "site", entity: "crate", site: "lid" },
        side: "left",
      }),
    );
    assert.match(unknown.reason, /lid/);
  });
});

/**
 * `AutoMovieMotionHumanGrip.on` grips a site: it reaches it, closes the digits
 * on it, claims it, and either takes the prop into custody or lets it go.
 *
 * An m-average performer stands before a carton with side handles. The phases
 * are approach (0.6 s), hold (0.5 s) and release (0.4 s).
 *
 * Scenarios:
 *
 * 1. A grip of the carton's right handle at `contact`, released at `release`,
 *    gives the right arm and hand tracks, including a right-hand preshape
 *    over the approach, and the `grip` and `release`
 *    events at their local seconds, a `grip` claim of the handle from
 *    `contact` to `release` held by the right hand, a grip contact window on
 *    the carton over the same shares that does not carry it (`carries: false`,
 *    nothing attaches it to the hand), no hold, and the defaults
 *    `grip.preshapePeak`, `grip.closure` and `grip.open`, and the one skill
 *    reading `grip.aperture`, the preshape's margin within the elite's 25 mm
 *    and the novice's 35 mm widened by their scatter. The prepared act
 *    admits either hand's grasp of its own handle at `contact`.
 * 2. The same grip with no release takes the carton: one hold of the carton from
 *    the `contact` share at the named handle, the claim carrying the carton (`custody: "entity"`)
 *    past the action, the window to the action's end carrying it.
 * 3. With the left hand already holding the carton, the right hand's grip supports
 *    it without carrying it: no hold and a window with `carries: false`, until
 *    `take: true` asks for the pass, whose window carries it.
 * 4. The performer bends the left elbow to 90 degrees so the right hand can
 *    reach the left forearm. The grip takes nothing, reads no aperture margin,
 *    and records contact with that body region.
 * 5. Gripped and set down in one act: a placement worn on the head gives the wear
 *    record from the `release` share, a window that carries the carton to the
 *    release, and reports `place.setback`. A held-carton stage that raises the
 *    right handle 5 cm in world Y also makes the grip window carry the carton.
 * 6. Refusals by kind and axis: a placement with no release (`parameter`,
 *    `place`), a take with a release (`parameter`, `take`), a take of a body
 *    site (`parameter`, `take`) and a return with no release (`parameter`,
 *    `back`); a hand entering with another prop is not refused, since the act
 *    may let that prop go before the closure.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Names every field of the part the grip states, the take rule and each refusal.
 * @evidence contracts/development/testing.md#behavioral-verification Builds the parts through the public owner on a stored body and a stock carton.
 * @evidence contracts/development/testing.md#independent-expectations Event and claim times use the phases' seconds. Contact windows divide those seconds by the duration. The preshape peaks at the `grip.preshapePeak` default's share of the approach.
 */
describe("grip on", () => {
  /* The reach's phases on a context. */
  function phasesOf(
    context: IAutoMovieMotionHumanActionContext,
  ): IAutoMovieMotionHumanPhases {
    return requireMotionValue(AutoMovieMotionHumanPhases.of(context, {
      approach: 0.6,
      hold: 0.5,
      release: 0.4,
    }));
  }

  test("`AutoMovieMotionHumanGrip.on` grips a site: it reaches it, closes the digits on it, claims it, and either takes the prop into custody or lets it go", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const height = 0.33;
    const carton: IAutoMovieMotionHumanProp = AutoMovieMotionHumanObject.prop(
      "carton",
      requireArchetypeFixture(AutoMovieArchetypeBox.create({
        width: 0.43,
        height,
        depth: 0.36,
        sideHandles: true,
      })),
      // Both side handles are at half height. Keep them just below the
      // shoulders and in front of the torso, with room for the 5 cm lift.
      { at: { x: 0, y: body.measure.shoulderHeight - 0.15 - height / 2, z: 0.34 }, yaw: 0 },
    );
    const context: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
      { props: [carton] },
    );
    const phases: IAutoMovieMotionHumanPhases = phasesOf(context);
    const duration: number = phases.end;
    const contact: number = phases.time("contact");
    const release: number = phases.time("release");
    const handle = { type: "site", entity: "carton", site: "right" } as const;

    // 1. A grip released within the action.
    const released: IAutoMovieMotionHumanPreparedPart =
      requireMotionValue(AutoMovieMotionHumanGrip.on(context, {
        phases,
        target: handle,
        side: "right",
        time: "contact",
        release: "release",
      }));
    assert.ok(released.tracks.some((track) => track.type === "limb" && track.limb === "rightArm") &&
        released.tracks.some((track) => track.type === "joint" && track.bone.startsWith("rightIndex")), "the prepared grip reaches with its right arm and closes the right fingers");
    const peak: number = AutoMovieMotionHumanDefaults.number(context, {
      key: "grip.preshapePeak",
    }).value;
    assert.ok(released.tracks.some((track) =>
        track.type === "joint" && track.bone.startsWith("rightIndex") &&
        track.start === 0 && track.end === contact &&
        track.weight?.times.some((time) => Math.abs(time - peak * contact) < 1e-9)), "the right fingers open over the approach and reach their aperture at the preshape peak");
    assert.deepEqual(released.events
        .filter(
          (e: IAutoMovieMotionEvent): boolean =>
            e.name === "grip" || e.name === "release",
        )
        .map((e: IAutoMovieMotionEvent): [string, number] => [e.name, e.time]), [
        ["grip", contact],
        ["release", release],
      ], "grip and release events at their local seconds");
    assert.deepEqual(released.claims.map((c: IAutoMovieMotionSlot.IClaim) => [
        c.entity,
        c.site,
        c.role,
        c.holder.effector,
        c.start,
        c.end,
        c.custody ?? "holder",
      ]), [["carton", "right", "grip", "rightHand", contact, release, "holder"]], "the handle is claimed by the right hand from contact to release");
    assert.deepEqual((released.contacts ?? []).map((w) => [
        w.part,
        w.kind,
        w.start,
        w.end,
        w.support,
      ]), [
        [
          "rightHand",
          "grip",
          contact / duration,
          release / duration,
          { kind: "prop", subject: "carton", carries: false },
        ],
      ], "a grip window on the carton over the same shares");
    assert.deepEqual(released.holds, [], "a released grip holds nothing");
    assert.ok(["grip.preshapePeak", "grip.closure", "grip.open"].every(
        (key: string): boolean =>
          released.defaults.some(
            (use: IAutoMovieMotionHumanDefault.IUse): boolean => use.key === key,
          ),
      ), "the preshape and closure defaults are reported");
    const margins = (part: IAutoMovieMotionHumanPreparedPart) =>
      (part.variations ?? []).filter((use) => use.key === "grip.aperture");
    assert.ok(margins(released).length === 1 &&
        margins(released)[0]!.value > 0.025 * (1 - 2 * Math.SQRT2 * 0.1) &&
        margins(released)[0]!.value < 0.035 * (1 + 2 * Math.SQRT2 * 0.1), "a prop grip reports its preshape's aperture margin, between the elite's 25 mm and the novice's 35 mm widened by their scatter");

    // 1b. Composed through the act and sampled at the closure: the arm's
    // planner admits the grasp the grip chose.
    for (const side of ["left", "right"] as const) {
      const grip: ReturnType<typeof AutoMovieMotionHumanGrip.on> = AutoMovieMotionHumanGrip.on(context, {
        phases, target: { type: "site", entity: "carton", site: side },
        side, time: "contact", release: "release",
      });
      assert.ok(grip.success);
      const motion: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
        phases, base: AutoMovieMotionHumanBase.entered(context, { phases }), parts: [grip],
      }));
      const frames: IAutoMovieMotionFrameSample[] = motion.inputs.map(
        ({ target, delay }: IAutoMovieMotionHumanPreparedInput): IAutoMovieMotionFrameSample =>
          requireMotionValue(AutoMovieMotionHumanFrame.prepareSample(context, {
            target, ...(delay === undefined ? {} : { delay }),
          })(contact)),
      );
      AutoMovieMotionHumanEvaluator.prepareRead(body, motion)(contact, frames, undefined, context.entry.posture);
    }

    // 2. A take.
    const taken: IAutoMovieMotionHumanPreparedPart =
      requireMotionValue(AutoMovieMotionHumanGrip.on(context, {
        phases,
        target: handle,
        side: "right",
        time: "contact",
      }));
    assert.deepEqual(taken.holds.map((hold) => [hold.side, hold.prop, hold.site, hold.grip, hold.start]), [["right", "carton", "right", "power", contact / duration]], "a take holds the named handle of the carton from the contact share");
    assert.deepEqual(taken.claims.map((c: IAutoMovieMotionSlot.IClaim) => [
        c.start,
        c.end,
        c.custody,
      ]), [[contact, Infinity, "entity"]], "a take's claim carries the carton past the action");
    assert.deepEqual((taken.contacts ?? []).map((w) => [w.start, w.end, w.support]), [[contact / duration, 1, { kind: "prop", subject: "carton" }]], "a take's window runs to the action's end and carries the carton");

    // 3. A supporting second hand, and a pass.
    const holding: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
      { props: [carton], holds: { left: "carton" } },
    );
    const support: IAutoMovieMotionHumanPreparedPart =
      requireMotionValue(AutoMovieMotionHumanGrip.on(holding, {
        phases: phasesOf(holding),
        target: handle,
        side: "right",
        time: "contact",
      }));
    const pass: IAutoMovieMotionHumanPreparedPart =
      requireMotionValue(AutoMovieMotionHumanGrip.on(holding, {
        phases: phasesOf(holding),
        target: handle,
        side: "right",
        time: "contact",
        take: true,
      }));
    assert.ok(support.holds.length === 0 &&
        pass.holds.length === 1 &&
        (support.contacts ?? []).every(
          (w) => w.support.kind === "prop" && w.support.carries === false,
        ) &&
        (pass.contacts ?? []).every(
          (w) => w.support.kind === "prop" && w.support.carries === undefined,
        ), "a second hand supports without carrying unless it takes the prop");

    // 4. One's own forearm.
    const entry = context.entry.posture;
    const self: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
      {
        posture: {
          ...entry,
          joints: { ...entry.joints, leftLowerArm: [90, 0, 0] },
        },
      },
    );
    const selfPhases: IAutoMovieMotionHumanPhases = phasesOf(self);
    const forearm = { type: "site", site: "forearmLeft" } as const;
    const own: IAutoMovieMotionHumanPreparedPart = requireMotionValue(AutoMovieMotionHumanGrip.on(
      self,
      {
        phases: selfPhases,
        target: forearm,
        side: "right",
        time: "contact",
        release: "release",
      },
    ));
    assert.deepEqual([own.holds, margins(own), (own.contacts ?? []).map((w) => w.support)], [
        [],
        [],
        [
          {
            kind: "person",
            subject: self.subject,
            type: "region",
            region: "forearmLeft",
          },
        ],
      ], "a grip of one's own forearm bears on the performer's own region, takes nothing and reads no aperture margin");

    // 4b. Gripped and set down in one act.
    const worn: IAutoMovieMotionHumanPreparedPart =
      requireMotionValue(AutoMovieMotionHumanGrip.on(context, {
        phases,
        target: handle,
        side: "right",
        time: "contact",
        release: "release",
        place: {
          target: {
            type: "wear",
            on: { type: "link", link: "head" },
            offset: {
              position: { x: 0, y: 0.1, z: 0 },
              rotation: { x: 0, y: 0, z: 0, w: 1 },
            },
          },
        },
      }));
    assert.deepEqual(worn.wears.map((wear) => [wear.prop, wear.bone, wear.start]), [["carton", "head", release / duration]], "a placement wears the carton on the head from the release");
    assert.deepEqual((worn.contacts ?? []).map((w) => w.support), [{ kind: "prop", subject: "carton" }], "a placement's window carries the carton to the release");
    // 4c. Gripped, lifted and let go in one act.
    const lifted: IAutoMovieMotionHumanPreparedPart =
      requireMotionValue(AutoMovieMotionHumanGrip.on(context, {
        phases,
        target: handle,
        side: "right",
        time: "contact",
        stages: [
          {
            type: "goal",
            goal: {
              effector: { type: "held", prop: "carton", site: "right" },
              target: {
                type: "offset",
                of: handle,
                axes: "world",
                transform: {
                  position: { x: 0, y: 0.05, z: 0 },
                  rotation: { x: 0, y: 0, z: 0, w: 1 },
                },
              },
              track: "frozen",
            },
            start: "release",
          },
        ],
        release: "release",
      }));
    assert.deepEqual((lifted.contacts ?? []).map((w) => w.support), [{ kind: "prop", subject: "carton" }], "a stage that moves the gripped carton makes its window carry it");
    assert.deepEqual(worn.defaults.some(
        (use: IAutoMovieMotionHumanDefault.IUse): boolean =>
          use.key === "place.setback",
      ), true, "a placement reports the set-down's setback");

    // 5. Refusals.
    function gripFinding(result: ReturnType<typeof AutoMovieMotionHumanGrip.on>): readonly [string, string] | null {
      if (result.success) return null;
      const finding: ReturnType<typeof readMotionFinding> = readMotionFinding(result);
      assert.equal(result.value, null);
      return [finding.kind, finding.axis];
    }
    assert.deepEqual(gripFinding(
        AutoMovieMotionHumanGrip.on(context, {
          phases,
          target: handle,
          side: "right",
          time: "contact",
          place: {
            target: {
              type: "rest",
              on: {
                type: "world",
                transform: {
                  position: { x: 0, y: 0.8, z: 0.6 },
                  rotation: { x: 0, y: 0, z: 0, w: 1 },
                },
              },
            },
          },
        }),
      ), ["parameter", "place"], "a placement with no release refuses on place");
    assert.deepEqual(gripFinding(
        AutoMovieMotionHumanGrip.on(context, {
          phases,
          target: handle,
          side: "right",
          time: "contact",
          release: "release",
          take: true,
        }),
      ), ["parameter", "take"], "a take with a release refuses on take");
    assert.deepEqual(gripFinding(
        AutoMovieMotionHumanGrip.on(self, {
          phases: selfPhases,
          target: forearm,
          side: "right",
          time: "contact",
          take: true,
        }),
      ), ["parameter", "take"], "a take of a body site refuses on take");
    assert.deepEqual(gripFinding(
        AutoMovieMotionHumanGrip.on(context, {
          phases,
          target: handle,
          side: "right",
          time: "contact",
          back: "release",
        }),
      ), ["parameter", "back"], "a return with no release refuses on back");
    const busy: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
      { props: [carton], holds: { right: "cup" } },
    );
    assert.deepEqual(gripFinding(
        AutoMovieMotionHumanGrip.on(busy, {
          phases: phasesOf(busy),
          target: handle,
          side: "right",
          time: "contact",
          release: "release",
        }),
      ), null, "a hand entering with another prop may grip once the act lets it go");
  });
});

/**
 * A palm gripping a bent opposite forearm seats on the displayed body region.
 *
 * Scenarios:
 *
 * 1. The right hand grasps the inner side of the left forearm, flexed 90
 *    degrees, and keeps its palm at the authored anatomical site through hold.
 * 2. A bar position on a body grip and a hand following its own forearm are refused.
 *
 */
describe("grip on body contact", () => {
  test("A palm gripping a bent opposite forearm seats on the displayed body region", async () => {
    const body = await humanFixtureBody("m-average");
    const entry = motionActionContext(body, {}).entry.posture;
    const context = motionActionContext(
      body,
      {},
      {
        posture: {
          ...entry,
          joints: { ...entry.joints, leftLowerArm: [90, 0, 0] },
        },
      },
    );
    const phases = GripGeometryFixture.phasesOf(context);
    const target = { type: "site", site: "forearmLeft" } as const;
    const options = {
      phases,
      target,
      side: "right",
      time: "contact",
      release: "release",
    } as const;
    const show = GripGeometryFixture.displayed(
      context,
      requireMotionValue(AutoMovieMotionHumanGrip.on(context, options)),
    );
    const landmark = body.surfaces.regions.forearmLeft;
    const palm = body.surfaces.sockets.palmRight;
    for (const t of [
      phases.time("contact"),
      (phases.time("contact") + phases.time("release")) / 2,
    ]) {
      const bones = show(t);
      const wrist = bones[AutoMovieEngineBoneIndex.rightHand]!;
      const forearm = bones[AutoMovieEngineBoneIndex[landmark.bone]]!;
      const palmPoint = AutoMovieEngineVector3.add(
        wrist.worldPosition,
        AutoMovieEngineQuaternion.rotateVector(wrist.worldRotation, palm.point),
      );
      const contact = AutoMovieEngineVector3.add(
        forearm.worldPosition,
        AutoMovieEngineQuaternion.rotateVector(
          forearm.worldRotation,
          landmark.point,
        ),
      );
      assert.ok(AutoMovieEngineVector3.distance(palmPoint, contact) <= AutoMovieEngineFilmTolerance.SITE, "the palm seats on the other arm's displayed material");
    }
    const refused: ReturnType<typeof readMotionFinding> = readMotionFinding(
      AutoMovieMotionHumanGrip.on(context, { ...options, along: "nearest" }),
    );
    assert.deepEqual(refused.axis, "along", "body contact has no bar length");
    const own: ReturnType<typeof readMotionFinding> = readMotionFinding(
      AutoMovieMotionHumanGrip.on(context, { ...options, side: "left" }),
    );
    assert.deepEqual(own?.axis, "target", "the reaching arm cannot follow its own forearm");
  });
});

/**
 * A round capsule uses its closure fit on the actual shaft throughout hold.
 *
 * Scenarios:
 *
 * 1. The hand closes around a 70 mm bottle placed at 85 percent of arm
 *    reach. The index distal joint lies one finger thickness from the core.
 * 2. The held pose's thumb and index angles are recorded for custody.
 *
 */
describe("grip on capsule", () => {
  test("A round capsule uses its closure fit on the actual shaft throughout hold", async () => {
    const body = await humanFixtureBody("m-average");
    const entered = motionActionContext(body, {});
    const shoulder: IAutoMovieVector3 = body.poseResolution.resolveMap(
      entered.entry.pose,
    )[
      AutoMovieEngineBoneIndex.rightUpperArm
    ]!.worldPosition;
    const radius: number = 0.035;
    const { bottle, collider } = pickUpBottle(
      body,
      shoulder,
      radius,
      "bottle",
      "handle",
    );
    const context = motionActionContext(body, {}, { props: [bottle] });
    const phases = GripGeometryFixture.phasesOf(context);
    const grip: Extract<ReturnType<typeof AutoMovieMotionHumanGrip.on>, { success: true }>["value"] = requireMotionValue(AutoMovieMotionHumanGrip.on(context, {
      phases,
      side: "right",
      target: { type: "site", entity: "bottle", site: "handle" },
      time: "contact",
    }));
    const centre: IAutoMovieVector3 = AutoMovieEngineVector3.add(
      bottle.frame.position,
      collider.transform.position,
    );
    const display = GripGeometryFixture.displayed(context, grip);
    for (const time of [phases.time("contact"), phases.time("release")]) {
      const p: IAutoMovieVector3 = display(time)[
        AutoMovieEngineBoneIndex.rightIndexDistal
      ]!.worldPosition;
      assert.ok(Math.hypot(p.x - centre.x, Math.max(0, Math.abs(p.y - centre.y) - collider.halfLength), p.z - centre.z)
          <= radius + body.measure.handBreadth / 4, "the index closes around the capsule's material");
    }
    const fingers = grip.holds[0]!.fingers;
    assert.ok(fingers?.rightIndexDistal !== undefined && fingers.rightThumbDistal !== undefined, "custody keeps the closing index and thumb angles");
  });
});

/**
 * A translating grasp meets the site's velocity and brings the hand to rest.
 *
 * Scenarios:
 *
 * 1. A mounted bar recedes 6 cm/s from a standing performer during approach.
 *    The hand matches the incoming velocity, takes the bar off its carrier,
 *    and brings it and the wrist to rest at the end of the braking span.
 * 2. Stationary sites, fixtures, and props driven by their own scene
 *    motion refuse a moving grip on arrive.
 * 3. The same mount turning through the straight fixture's closure pose
 *    refuses even though it still translates.
 *
 * @evidence contracts/development/common.md#meaningful-documentation The scenarios identify the translating handoff, braking endpoint and rejected sites.
 * @evidence contracts/development/testing.md#behavioral-verification A single placed grip exposes the displayed wrist and prop across the custody change.
 * @evidence contracts/development/testing.md#independent-expectations The carrier sets the incoming velocity, and uniform braking gives the endpoint travel independently of the wrist and prop readers.
 */
describe("grip on moving", () => {
  test("A translating grasp meets the site's velocity and brings the hand to rest", async () => {
    const body = await humanFixtureBody("m-average");
    const rail: IAutoMovieMotionHumanProp = GripGeometryFixture.stockRail();
    const speed: number = 0.06;
    const closure: number = 0.6;
    const braking: number = 0.9;
    const stop: number = closure + braking;
    const zero: IAutoMovieVector3 = { x: 0, y: 0, z: 0 };
    const velocity: IAutoMovieVector3 = { ...zero, z: speed };
    const carrier: IAutoMovieMotionHumanProp = AutoMovieMotionHumanObject.prop(
      "carrier",
      { affordances: [testAffordance("socket", "socket", zero)] },
      { at: rail.frame.position, yaw: 0 },
      (t: number) => ({
        at: AutoMovieEngineVector3.addScaled(rail.frame.position, velocity, t),
        yaw: 0,
      }),
    );
    const mounted: IAutoMovieMotionHumanProp = {
      ...rail,
      mounted: {
        prop: carrier.subject,
        point: "socket",
        offset: { position: zero, rotation: rail.frame.rotation },
      },
    };
    function play(support: IAutoMovieMotionHumanProp): AutoMovieMotionHumanPerformance {
      return new AutoMovieMotionHumanPerformance({
        seed: "moving-grip",
        performers: [
          {
            subject: "actor",
            body,
            at: zero,
            yaw: 0,
            proficiency: { type: "level", level: "trained" },
          },
        ],
        props: [support, mounted],
        composition: AutoMovieMotionHumanChain.subject("actor").play({
          name: "grip",
          params: {},
          template: (
            context: IAutoMovieMotionHumanActionContext,
          ): ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> => {
            const phases: IAutoMovieMotionHumanPhases<"start" | "end" | "reach" | "close"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
              phases: [
                { name: "reach", length: closure, fixed: true, event: false },
                { name: "close", length: braking, fixed: true, event: false },
              ],
            }));
            return AutoMovieMotionHumanAuthoring.prepareResult(context, {
              phases,
              base: AutoMovieMotionHumanBase.entered(context, { phases }),
              parts: [
                AutoMovieMotionHumanGrip.on(context, {
                  phases,
                  target: GripGeometryFixture.BAR,
                  side: "right",
                  time: "close",
                  arrive: "moving",
                }),
              ],
            });
          },
        }).node,
      });
    }
    const performance: AutoMovieMotionHumanPerformance = play(carrier);
    const show: (t: number) => IAutoMovieResolvedBones = performance
      .preparePerformer("actor")
      .prepareBones(["rightHand"]);
    function wrist(t: number): IAutoMovieVector3 {
      return hand(t).worldPosition;
    }
    function hand(t: number): IAutoMovieResolvedBone {
      return show(t)[AutoMovieEngineBoneIndex.rightHand]!;
    }
    const carried: (t: number) => IAutoMovieRigidTransform =
      performance.prop(rail.subject);
    function prop(t: number): IAutoMovieVector3 {
      return carried(t).position;
    }
    const delta: number = 0.0001;
    const advance: IAutoMovieVector3 = AutoMovieEngineVector3.scale(
      velocity,
      braking / 2,
    );
    const meet: IAutoMovieVector3 = AutoMovieEngineVector3.addScaled(
      rail.frame.position,
      velocity,
      closure,
    );
    const handAtClosure: IAutoMovieResolvedBone = hand(closure);
    const handAfterClosure: IAutoMovieResolvedBone = hand(closure + delta);
    const closed: IAutoMovieVector3 = handAtClosure.worldPosition;
    const braked: IAutoMovieVector3 = wrist(stop);

    assert.ok(vclose(
        prop(closure - delta),
        AutoMovieEngineVector3.addScaled(meet, velocity, -delta),
        1e-6,
      ) && vclose(prop(closure), meet, 1e-6), "the mount puts the bar on its prescribed path through closure");
    closeVector(
      "incoming wrist velocity at closure",
      rate(wrist(closure - delta), closed),
      velocity,
      0.003,
    );
    closeVector(
      "outgoing wrist velocity at closure",
      rate(closed, handAfterClosure.worldPosition),
      velocity,
      0.003,
    );
    const taken: IAutoMovieVector3 = prop(closure);
    const stopped: IAutoMovieVector3 = prop(stop);
    const outgoing: IAutoMovieVector3 = prop(closure + delta);
    const wristTurn: IAutoMovieQuaternion = AutoMovieEngineQuaternion.multiply(
      handAfterClosure.worldRotation,
      AutoMovieEngineQuaternion.inverse(handAtClosure.worldRotation),
    );
    const rigid: IAutoMovieVector3 = AutoMovieEngineVector3.add(
      handAfterClosure.worldPosition,
      AutoMovieEngineQuaternion.rotateVector(
        wristTurn,
        AutoMovieEngineVector3.subtract(taken, closed),
      ),
    );
    const wristSpeed: number =
      AutoMovieEngineQuaternion.angle(
        handAtClosure.worldRotation,
        handAfterClosure.worldRotation,
      ) / delta;
    const rigidVelocity: IAutoMovieVector3 = rate(taken, rigid);
    closeVector(
      `outgoing bar velocity at closure (wrist predicts ${JSON.stringify(rigidVelocity)} m/s at ${wristSpeed} rad/s)`,
      rate(taken, outgoing),
      velocity,
      0.003,
    );
    closeVector(
      "wrist travel during braking",
      AutoMovieEngineVector3.subtract(braked, closed),
      advance,
      0.001,
    );
    closeVector(
      "bar position at the end of braking",
      stopped,
      AutoMovieEngineVector3.add(meet, advance),
      0.001,
    );
    closeVector(
      "wrist velocity just before rest",
      rate(wrist(stop - delta), braked),
      zero,
      0.003,
    );
    closeVector(
      "bar velocity just before rest",
      rate(prop(stop - delta), stopped),
      zero,
      0.003,
    );

    function closeVector(
      label: string,
      actual: IAutoMovieVector3,
      expected: IAutoMovieVector3,
      tolerance: number,
    ): void {
      assert.ok(vclose(actual, expected, tolerance), `${label}: got ${JSON.stringify(actual)}, expected ${JSON.stringify(expected)} within ${tolerance}`);
    }
    for (const [label, target] of [
      ["a stationary site", rail],
      ["a fixed prop", { ...rail, fixed: true }],
      ["an independently driven prop", { ...rail, motion: carrier.motion! }],
    ] as const) {
      const context = motionActionContext(body, {}, { props: [target] });
      const refused: ReturnType<typeof readMotionFinding> = readMotionFinding(
        AutoMovieMotionHumanGrip.on(context, {
          phases: GripGeometryFixture.phasesOf(context),
          target: GripGeometryFixture.BAR,
          side: "right",
          time: "contact",
          arrive: "moving",
        }),
      );
      assert.deepEqual(refused.axis, "arrive", `${label} refuses moving custody`);
    }

    const yaw = AutoMovieEngineQuaternion.prepareAxisAngle({ ...zero, y: 1 });
    const turn = play({
      ...carrier,
      motion: (t: number): IAutoMovieRigidTransform => ({
        ...carrier.motion!(t),
        rotation: yaw(30 * (t - closure)),
      }),
    }).errors[0];
    assert.deepEqual(turn?.axis, "arrive", "a turning mount refuses moving custody");

    function rate(from: IAutoMovieVector3, to: IAutoMovieVector3): IAutoMovieVector3 {
      return AutoMovieEngineVector3.scale(
        AutoMovieEngineVector3.subtract(to, from),
        1 / delta,
      );
    }
  });
});

/**
 * A grip fits the actual point along a rail and writes only the selected digits.
 *
 * Scenarios:
 *
 * 1. A right hand grips the nearest point on a horizontal rail at contact.
 *    Its projected socket is under the entry shoulder, and its distal
 *    phalanges stay near the bar's axis through the hold.
 * 2. A thumb and index grip writes no tracks or hold angles for the three
 *    other fingers. A duplicated selection refuses on digits.close.
 * 3. A share beyond the ends of the same rail refuses on along.
 *
 */
describe("grip on rail digits", () => {
  test("A grip fits the actual point along a rail and writes only the selected digits", async () => {
    const body = await humanFixtureBody("m-average");
    const rail = GripGeometryFixture.stockRail();
    const context = motionActionContext(body, {}, { props: [rail] });
    const phases = GripGeometryFixture.phasesOf(context);
    const options = {
      phases,
      target: GripGeometryFixture.BAR,
      side: "right",
      time: "contact",
    } as const;
    const contact: number = phases.time("contact");
    const nearest: Extract<ReturnType<typeof AutoMovieMotionHumanGrip.on>, { success: true }>["value"] = requireMotionValue(AutoMovieMotionHumanGrip.on(context, {
      ...options,
      along: "nearest",
      take: false,
    }));
    const show = GripGeometryFixture.displayed(context, nearest);
    const shoulder: IAutoMovieVector3 = body.poseResolution.resolveMap(
      context.entry.pose,
    )[
      AutoMovieEngineBoneIndex.rightUpperArm
    ]!.worldPosition;
    const site: IAutoMovieRigidTransform = requireMotionValue(AutoMovieMotionHumanFrame.prepareAt(context, { target: GripGeometryFixture.BAR })(
      0,
    ));
    const affordance = rail.affordances![0]!;
    const expected: number = site.position.x + Math.max(
      -affordance.length! / 2,
      Math.min(affordance.length! / 2, shoulder.x - site.position.x),
    );
    const wrist = show(contact)[AutoMovieEngineBoneIndex.rightHand]!;
    const socket = AutoMovieEngineVector3.add(
      wrist.worldPosition,
      AutoMovieEngineQuaternion.rotateVector(
        wrist.worldRotation,
        body.surfaces.sockets.gripRight.point,
      ),
    );
    assert.ok(Math.abs(socket.x - expected) <= body.measure.handBreadth / 3, "the grip projects to the entry shoulder on the rail");
    const held = show((contact + phases.time("release")) / 2);
    for (const bone of [
      "rightIndexDistal",
      "rightMiddleDistal",
      "rightRingDistal",
    ] as const) {
      const digit: IAutoMovieVector3 = held[AutoMovieEngineBoneIndex[bone]]!.worldPosition;
      assert.ok(Math.hypot(digit.y - site.position.y, digit.z - site.position.z) <=
          affordance.aperture! / 2 + body.measure.handBreadth / 4, `${bone} stays wrapped around the rail`);
    }

    const selected: Extract<ReturnType<typeof AutoMovieMotionHumanGrip.on>, { success: true }>["value"] = requireMotionValue(AutoMovieMotionHumanGrip.on(context, {
      ...options,
      along: "nearest",
      digits: { close: ["Thumb", "Index"] },
    }));
    assert.ok(selected.tracks.some((track) => track.type === "joint" && track.bone.startsWith("rightThumb")) &&
        selected.tracks.filter((track) => track.type === "joint" && track.bone.startsWith("right"))
          .every((track) => track.type === "joint" && /^right(?:Thumb|Index)/.test(track.bone)) &&
        Object.keys(selected.holds[0]!.fingers ?? {}).every((bone) => /^right(?:Thumb|Index)/.test(bone)), "only the assigned fingers get joint tracks and custody angles");
    const duplicate: ReturnType<typeof readMotionFinding> = readMotionFinding(
      AutoMovieMotionHumanGrip.on(context, {
        ...options,
        digits: { close: ["Index", "Index"] },
      }),
    );
    assert.deepEqual(duplicate?.axis, "digits.close", "duplicates are rejected");
    const outside: ReturnType<typeof readMotionFinding> = readMotionFinding(
      AutoMovieMotionHumanGrip.on(context, { ...options, along: 1.001 }),
    );
    assert.deepEqual(outside?.axis, "along", "the share ends at 1");
  });
});

/**
 * Keep the mechanism's stroke and grip window on its action clock.
 *
 * Scenarios:
 *
 * 1. A button, knob, slider and hinge declare their stroke and contact windows;
 *    each stroke is the mechanism's nominal pace divided by the reported
 *    `operate.rate` draw.
 * 2. A hinge without a line is refused.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Names the timed mechanisms and the hinge refusal.
 * @evidence contracts/development/testing.md#behavioral-verification Reads mechanism clocks and grip windows from the prepared authoring command.
 * @evidence contracts/development/testing.md#independent-expectations Derives stroke durations from the stated paces and the reported rate and checks the grip from stroke start to relaxation.
 */
describe("grip operate", () => {
  interface ICase {
    mechanism: IAutoMovieMotionHumanOperate.IMechanism;
    stroke: number;
  }

  function second(
    plan: IAutoMovieMotionHumanGrip.IOperation,
    event: string,
  ): number {
    return plan.events.find((entry) => entry.name === event)!.time;
  }

  test("Keep the mechanism's stroke and grip window on its action clock", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const context: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
    );
    const at: IAutoMovieMotionTarget = {
      kind: "point",
      frame: "world",
      at: { x: 0.23, y: 1.3, z: 0.24 },
    };
    const hinge: IAutoMovieMotionTarget = {
      kind: "point",
      frame: "world",
      at: { x: 0.38, y: 0, z: 0.24 },
    };
    const cases: readonly ICase[] = [
      { mechanism: { kind: "button", at }, stroke: 0.25 },
      { mechanism: { kind: "knob", at, turn: 30 }, stroke: 30 / 180 },
      { mechanism: { kind: "slider", at, travel: 0.04 }, stroke: 0.04 / 0.4 },
      {
        mechanism: { kind: "hinge", at, hinge, swing: 30 },
        stroke: ((Math.PI / 6) * 0.15) / 0.6,
      },
    ];
    for (const example of cases) {
      const props: IAutoMovieMotionHumanOperate.IParams = {
        kind: example.mechanism,
      };
      const shared: IAutoMovieMotionHumanGrip.IOperation =
        requireMotionValue(AutoMovieMotionHumanGrip.operate(context, props));
      const start: number = second(shared, "strokeStart");
      const end: number = second(shared, "strokeEnd");
      const relax: number = second(shared, "relax");
      const name: string = example.mechanism.kind;
      const rate: number | undefined = shared.variations.find(
        (use) => use.key === "operate.rate",
      )?.value;
      assert.ok(
        rate !== undefined && rate > 0,
        `${name} reports its operate.rate draw`,
      );
      assert.ok(nclose(end - start, example.stroke / rate, 1e-12) &&
          second(shared, "ready") < start &&
          end < relax &&
          shared.contacts.some(
            (entry) =>
              entry.kind === "grip" &&
              entry.part === "rightHand" &&
              nclose(entry.start * shared.end, start, 1e-12) &&
              nclose(entry.end * shared.end, relax, 1e-12),
          ), `${name} keeps its stroke duration and contact interval`);
    }

    const missing: ReturnType<typeof readMotionFinding> = readMotionFinding(
      AutoMovieMotionHumanGrip.operate(context, {
          kind: { kind: "hinge", at, swing: 30 },
        }),
    );
    assert.deepEqual([missing.kind, missing.axis], ["affordance", "kind"]);
  });
});

/**
 * Drive a slider on the hand's stroke clock from its existing joint state.
 *
 * Scenarios:
 *
 * 1. A slider already 120 mm open moves another 80 mm during the stroke.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Names the articulation's prior state, travel and clock.
 * @evidence contracts/development/testing.md#behavioral-verification Inspects the prepared drive returned by the operation on a single articulated prop.
 * @evidence contracts/development/testing.md#independent-expectations Derives the start, midpoint and end travel from the prior state and requested displacement.
 */
describe("grip operate drive", () => {
  test("Drive a slider on the hand's stroke clock from its existing joint state", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const position: IAutoMovieVector3 = { x: 0.3, y: 1.1, z: 0.35 };
    const axis: IAutoMovieVector3 = { x: 0, y: 1, z: 0 };
    const rotation: IAutoMovieQuaternion = { x: 0, y: 0, z: 0, w: 1 };
    const base: number = 0.12;
    const travel: number = 0.08;
    const slider: IAutoMovieAffordance = {
      id: "slider",
      kind: "slider",
      extent: null,
      travel: 0.4,
      frame: {
        translation: position,
        rotation,
        scale: { x: 1, y: 1, z: 1 },
      },
    };
    const prop: IAutoMovieMotionHumanProp = {
      subject: "cabinet",
      frame: { position: { x: 0, y: 0, z: 0 }, rotation },
      points: {
        slider: { point: { ...position, y: position.y + base }, normal: axis },
      },
      affordances: [slider],
      articulate: (state) => ({
        affordances: [
          {
            ...slider,
            frame: {
              ...slider.frame,
              translation: { ...position, y: position.y + (state.slider ?? 0) },
            },
          },
        ],
      }),
    };
    const neutral: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
      { props: [prop] },
    );
    const state: Readonly<Record<string, number>> = { slider: base };
    const reader: IAutoMovieMotionHumanPropReader = {
      ...neutral.prop(prop.subject),
      state: () => state,
    };
    const plan: IAutoMovieMotionHumanGrip.IOperation =
      requireMotionValue(AutoMovieMotionHumanGrip.operate(
        {
          ...neutral,
          prop: (name) => (name === prop.subject ? reader : neutral.prop(name)),
        },
        {
          kind: {
            kind: "slider",
            at: { kind: "prop", subject: prop.subject, point: slider.id },
            travel,
          },
        },
      ));
    assert.equal(plan.drives.length, 1);
    const drive: IAutoMovieMotionHumanPreparedDrive = plan.drives[0]!;
    const start: number =
      plan.events.find((event) => event.name === "strokeStart")!.time;
    const end: number =
      plan.events.find((event) => event.name === "strokeEnd")!.time;
    const { times, width, degree, coefficients } = drive.travel;
    assert.ok(drive.prop === prop.subject &&
        drive.articulation === slider.id &&
        width === 1 &&
        times.length === 2 &&
        coefficients.length === degree + 1 &&
        nclose(times[0]!, start, 1e-12) &&
        nclose(times[1]!, end, 1e-12) &&
        [0, 0.5, 1].every((share: number): boolean => {
          const elapsed: number = (end - start) * share;
          const value: number = coefficients.reduce(
            (sum, coefficient, power) => sum + coefficient * elapsed ** power,
            0,
          );
          return nclose(value, base + travel * share, 1e-12);
        }), "the slider advances from the existing joint's state on the hand's clock");
  });
});

/**
 * Keep the displayed hand on the fixed slider throughout its stroke.
 *
 * Scenarios:
 *
 * 1. Read the end, start, midpoint and end of a 40 mm stroke in that order.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Names the fixed slider and out-of-order samples.
 * @evidence contracts/development/testing.md#behavioral-verification Reads the grip socket from the prepared operation's displayed posture.
 * @evidence contracts/development/testing.md#independent-expectations Uses the fixture's world origin and its straight +Z travel to derive the grip at each sample.
 */
describe("grip operate fixed slider", () => {
  test("Keep the displayed hand on the fixed slider throughout its stroke", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const point: IAutoMovieVector3 = { x: -0.27, y: 1.24, z: 0.35 };
    const aim: IAutoMovieMotionHumanPerformanceAim.IResult = {
      point,
      normal: { x: 0, y: 0, z: 1 },
    };
    const travel: number = 0.04;
    const context: IAutoMovieMotionHumanActionContext = {
      ...motionActionContext(body, {}),
      prepareAim: (): ReturnType<IAutoMovieMotionHumanActionContext["prepareAim"]> => (): ReturnType<ReturnType<IAutoMovieMotionHumanActionContext["prepareAim"]>> => ({ success: true, value: aim }),
    };
    const plan: IAutoMovieMotionHumanGrip.IOperation =
      requireMotionValue(AutoMovieMotionHumanGrip.operate(context, {
        kind: {
          kind: "slider",
          at: { kind: "point", frame: "world", at: point },
          travel,
        },
      }));
    const start: number =
      plan.events.find((event) => event.name === "strokeStart")!.time;
    const end: number =
      plan.events.find((event) => event.name === "strokeEnd")!.time;
    const read = AutoMovieMotionHumanEvaluator.prepareRead(body, {
      ...plan,
      interrupts: {},
    });
    const display = AutoMovieMotionHumanPosture.prepareDisplay(body);
    const grip = AutoMovieMotionHumanHandFrame.prepareOfPose(
      body,
      "right",
      "grip",
    );
    assert.ok([1, 0, 0.5, 1].every((share: number): boolean => {
        const t: number = start + (end - start) * share;
        const hand: IAutoMovieVector3 = grip(
          display(read(t, [], undefined, context.entry.posture)),
        ).point;
        return (
          AutoMovieEngineVector3.distance(hand, {
            ...point,
            z: point.z + travel * share,
          }) <= 2e-5
        );
      }), "the displayed grip follows the fixed slider when read out of order");
  });
});

/**
 * Derives the grip's freedom in the resting hand's frame.
 *
 * Scenarios:
 *
 * 1. Round power grips follow the grip's forward axis in two site orientations.
 * 2. Longer bars slide half their excess breadth each way. A narrow bar holds.
 * 3. A hook keeps the bar axis and allows a 45-degree palm-normal diagonal.
 * 4. Three ungripped bearing surfaces permit turns about the palm normal.
 * 5. A precision grip, a non-round handle and a button keep the frame fixed.
 * 6. A missing affordance gives the authored site in a typed refusal.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Names the affordance branches, axes and slide and turn bounds.
 * @evidence contracts/development/testing.md#behavioral-verification Reads the public grip-freedom command with one rigid prop and the two hands of a recorded body.
 * @evidence contracts/development/testing.md#independent-expectations A sphere centered at each palm has known breadth 8 cm. Public hand frames give the local anatomical axes.
 */
describe("compose contact freedom derived", () => {
  const ROUNDING: number = 1e-9;

  const PALM_RADIUS: number = 0.04;

  const BREADTH_ROUNDING: number = 1e-8;

  test("Derives the grip's freedom in the resting hand's frame", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const rotation: IAutoMovieQuaternion = AutoMovieEngineQuaternion.identity();
    const rest: IAutoMovieRigidTransform = {
      position: { x: 0, y: 0, z: 0 },
      rotation,
    };
    const round: IAutoMovieAffordance = {
      id: "round",
      kind: "handle",
      frame: {
        translation: rest.position,
        rotation,
        scale: { x: 1, y: 1, z: 1 },
      },
      extent: null,
      symmetry: "round",
      aperture: 0.04,
    };
    const hands: readonly [AutoMovieHumanoidBone, AutoMovieHumanoidBone] = [
      "leftHand",
      "rightHand",
    ];
    const measured: IAutoMovieMotionHumanBody = {
      ...body,
      colliders: {
        bones: hands,
        segments: hands.map(
          (
            bone: AutoMovieHumanoidBone,
            i: number,
          ): IAutoMovieMotionHumanColliders.ISegment => ({
            bone,
            offset:
              body.surfaces.sockets[i === 0 ? "palmLeft" : "palmRight"].point,
            rotation,
            shapes: [
              {
                id: bone,
                kind: "sphere",
                radius: PALM_RADIUS,
                material: "solid",
                transform: rest,
              },
            ],
          }),
        ),
      },
    };
    const context: IAutoMovieMotionHumanActionContext = motionActionContext(
      measured,
      {},
      {
        props: [
          {
            subject: "fixture",
            frame: {
              ...rest,
              rotation: AutoMovieEngineQuaternion.prepareAxisAngle({
                x: 0,
                y: 0,
                z: 1,
              })(90),
            },
            points: {},
            shapes: [
              {
                id: "solid",
                kind: "sphere",
                radius: 0.02,
                material: "solid",
                transform: rest,
              },
            ],
            affordances: [
              round,
              {
                ...round,
                id: "skew",
                frame: {
                  ...round.frame,
                  rotation: AutoMovieEngineQuaternion.prepareAxisAngle({
                    x: 0,
                    y: 1,
                    z: 0,
                  })(61),
                },
              },
              { ...round, id: "long", length: 0.5 },
              { ...round, id: "medium", length: 0.3 },
              { ...round, id: "short", length: 0.01 },
              { ...round, id: "surface", kind: "surface", symmetry: "half" },
              { ...round, id: "ledge", kind: "ledge", symmetry: "half" },
              {
                ...round,
                id: "stack-top",
                kind: "stack-top",
                symmetry: "half",
                extent: [
                  { x: 0, y: 0, z: 0 },
                  { x: 1, y: 0, z: 0 },
                  { x: 0, y: 0, z: 1 },
                ],
              },
              { ...round, id: "half", symmetry: "half" },
              { ...round, id: "button", kind: "button", symmetry: "half" },
            ],
          },
        ],
      },
    );
    function freedom(
      side: AutoMovieHumanSide,
      site: string,
      grip: AutoMovieGripKind,
    ): IAutoMovieMotionContactFreedom {
      return requireMotionValue(AutoMovieMotionHumanGrip.freedom(context, {
        side,
        target: { type: "site", entity: "fixture", site },
        grip,
      }));
    }

    for (const side of ["left", "right"] as const) {
      const bones: (
        | Pick<IAutoMovieResolvedBone, "worldPosition" | "worldRotation">
        | undefined
      )[] = [];
      bones[AutoMovieEngineBoneIndex[`${side}Hand`]] = {
        worldPosition: rest.position,
        worldRotation: rotation,
      };
      const grip: IAutoMovieMotionHumanHand.IFrame =
        AutoMovieMotionHumanHandFrame.prepareOf(
          body,
          side,
          "grip",
          "flat",
        )(bones);
      const palm: IAutoMovieMotionHumanHand.IFrame =
        AutoMovieMotionHumanHandFrame.prepareOf(
          body,
          side,
          "palm",
          "flat",
        )(bones);
      const relaxed: IAutoMovieMotionHumanHand.IFrame =
        AutoMovieMotionHumanHandFrame.prepareOf(
          body,
          side,
          "palm",
          "relaxed",
        )(bones);
      const axis: IAutoMovieVector3 = AutoMovieEngineVector3.normalize(
        AutoMovieEngineVector3.addScaled(
          grip.forward,
          grip.normal,
          -AutoMovieEngineVector3.dot(grip.forward, grip.normal),
        ),
      );
      const cylinder: IAutoMovieMotionContactFreedom = freedom(
        side,
        "round",
        "power",
      );
      assert.ok(cylinder.type === "cylinder" &&
          cylinder.slide === undefined &&
          vclose(cylinder.axis, axis, ROUNDING), `${side} round power grip`);
      const skew: IAutoMovieMotionContactFreedom = freedom(side, "skew", "power");
      assert.ok(skew.type === "cylinder" &&
          skew.slide === undefined &&
          vclose(skew.axis, axis, ROUNDING), `${side} rotated site keeps the wrapped axis in the hand's frame`);

      const long: IAutoMovieMotionContactFreedom = freedom(side, "long", "power");
      const medium: IAutoMovieMotionContactFreedom = freedom(
        side,
        "medium",
        "power",
      );
      assert.ok(long.type === "cylinder" &&
          medium.type === "cylinder" &&
          long.slide !== undefined &&
          medium.slide !== undefined &&
          nclose(
            long.slide.back,
            (0.5 - 2 * PALM_RADIUS) / 2,
            BREADTH_ROUNDING,
          ) &&
          nclose(
            medium.slide.back,
            (0.3 - 2 * PALM_RADIUS) / 2,
            BREADTH_ROUNDING,
          ) &&
          nclose(long.slide.back, long.slide.ahead, ROUNDING) &&
          nclose(medium.slide.back, medium.slide.ahead, ROUNDING) &&
          nclose(long.slide.back - medium.slide.back, 0.1, ROUNDING), `${side} slide is half the bar's excess over the 8 cm palm breadth`);
      const short: IAutoMovieMotionContactFreedom = freedom(
        side,
        "short",
        "power",
      );
      assert.ok(short.type === "cylinder" && short.slide === undefined, `${side} short bar has no slide`);

      const hook: IAutoMovieMotionContactFreedom = freedom(side, "round", "hook");
      assert.ok(hook.type === "hook" &&
          vclose(hook.axis, axis, ROUNDING) &&
          vclose(
            hook.across,
            AutoMovieEngineVector3.normalize(relaxed.normal),
            ROUNDING,
          ) &&
          hook.diagonal === 45, `${side} hook axis and diagonal`);
      for (const site of ["surface", "ledge", "stack-top"]) {
        const slab: IAutoMovieMotionContactFreedom = freedom(side, site, "power");
        assert.ok(slab.type === "slab" &&
            slab.turn === undefined &&
            vclose(
              slab.normal,
              AutoMovieEngineVector3.normalize(palm.normal),
              ROUNDING,
            ), `${side} ${site} turns about its palm normal`);
      }
    }

    assert.deepEqual(freedom("left", "round", "precision").type, "fixed", "precision grip");
    assert.deepEqual(freedom("left", "half", "power").type, "fixed", "non-round handle");
    assert.deepEqual(freedom("left", "button", "precision").type, "fixed", "button");
    const missing: ReturnType<typeof AutoMovieMotionHumanGrip.freedom> = AutoMovieMotionHumanGrip.freedom(context, {
      side: "left", target: { type: "site", entity: "fixture", site: "missing" }, grip: "power",
    });
    const refusal: ReturnType<typeof readMotionFinding> = readMotionFinding(missing);
    assert.ok(missing.value === null &&
        refusal.kind === "reach" &&
        refusal.axis === "affordance" &&
        refusal.value === "missing", "a missing site is a grip refusal with the authored id");
  });
});
