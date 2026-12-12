import assert from "node:assert/strict";
import { withTurningProp } from "../internal/custody/withTurningProp";
import { describe, test } from "vitest";
import {
  AutoMovieArchetypeBar,
  AutoMovieArchetypeInfant,
  AutoMovieArchetypeSphericalBall,
  AutoMovieArchetypeVaultingPole,
} from "@automovie/archetypes";
import { nclose, qclose, vclose } from "@automovie/config";
import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineFilmTolerance,
  AutoMovieEngineGravity,
  AutoMovieEngineKinematics,
  AutoMovieEngineMath,
  AutoMovieEngineQuaternion,
  AutoMovieEngineRigidTransform,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieAffordance,
  IAutoMovieMotionError,
  IAutoMovieMotionFrameSample,
  IAutoMovieMotionFrameTargetLink,
  IAutoMovieMotionFrameTargetWorld,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanCustody,
  IAutoMovieMotionHumanGrip,
  IAutoMovieMotionHumanHand,
  IAutoMovieMotionHumanMeeting,
  IAutoMovieMotionHumanPerformer,
  IAutoMovieMotionHumanPhases,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPrepared,
  IAutoMovieMotionHumanPreparedCurve,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionHumanPreparedProp,
  IAutoMovieMotionHumanProp,
  IAutoMovieMotionHumanPropReader,
  IAutoMovieMotionHumanSegment,
  IAutoMovieMotionPropLaunch,
  IAutoMoviePhysicalShapeBox,
  IAutoMoviePose,
  IAutoMovieQuaternion,
  IAutoMovieResolvedBone,
  IAutoMovieResolvedBones,
  IAutoMovieRigidTransform,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import {
  AutoMovieMotionHumanAuthoring,
  AutoMovieMotionHumanBase,
  AutoMovieMotionHumanChain,
  AutoMovieMotionHumanCustody,
  AutoMovieMotionHumanEvaluator,
  AutoMovieMotionHumanEveryday,
  AutoMovieMotionHumanFrame,
  AutoMovieMotionHumanGrip,
  AutoMovieMotionHumanHandFrame,
  AutoMovieMotionHumanObject,
  AutoMovieMotionHumanPerformance,
  AutoMovieMotionHumanPhases,
  AutoMovieMotionHumanPosture,
  AutoMovieMotionHumanReach,
} from "../index";
import {
  prepareReadPreparedVector,
} from "../internal/prepared-track-sampling/prepareReadPreparedVector";
import { IDENTITY } from "../internal/reference-frames/IDENTITY";
import { ORIGIN } from "../internal/reference-frames/ORIGIN";
import { ZERO } from "../internal/reference-frames/ZERO";
import {
  ballPossessions,
} from "../internal/test/motions/authoring/ballPossessions";
import {
  drivenCarrierFixture,
} from "../internal/test/motions/authoring/drivenCarrierFixture";
import {
  wardrobeTemplatePlanFixtures,
} from "../internal/test/motions/authoring/wardrobeTemplatePlanFixtures";
import { readMotionFinding } from "../internal/test/motions/readMotionFinding";
import { requireMotionValue } from "../internal/test/motions/requireMotionValue";
import { humanFixtureBody } from "../internal/test/motions/humanFixtureBody";
import { requireArchetypeFixture } from "../internal/test/requireArchetypeFixture";
import {
  motionActionContext,
} from "../internal/test/motions/motionActionContext";
import { preparedMotion } from "../internal/test/motions/preparedMotion";
import { stockCourtBall } from "../internal/test/motions/stockCourtBall";
import { testAffordance } from "../internal/test/motions/testAffordance";
import type { HumanMotionAbort } from "../internal/human-refusal-diagnostics/humanMotionAbort";
import { requireHumanValidation } from "../internal/human-refusal-diagnostics/requireHumanValidation";

/**
 * A hinged pole bends without changing the length of its links.
 *
 * Scenarios:
 *
 * 1. A shortened grip-to-plant chord bends a stock pole and pins its
 *    articulated tip throughout the window.
 * 2. A plant farther away than the grip's material length refuses on reach.
 */
describe("custody bend", () => {
  test("A hinged pole bends without changing the length of its links", async () => {
    const body = await humanFixtureBody("m-average");
    const standing = motionActionContext(body, {});
    const model = requireArchetypeFixture(AutoMovieArchetypeVaultingPole.create());
    const top = model.affordance("topGrip").frame.translation.y + 0.05;
    const wrist = body.poseResolution.resolveMap(
      standing.entry.pose,
    )[AutoMovieEngineBoneIndex.rightHand]!;
    const grip: IAutoMovieRigidTransform = {
      position: AutoMovieMotionHumanHandFrame.prepareOfPose(body, "right", "grip")(standing.entry.pose).point,
      rotation: wrist.worldRotation,
    };
    const pole = AutoMovieMotionHumanObject.prop("pole", model, {
      at: { ...grip.position, y: grip.position.y - top },
      yaw: 0,
    });
    const context = motionActionContext(
      body,
      {},
      {
        props: [pole],
        holds: { right: pole.subject },
      },
    );
    const phases: IAutoMovieMotionHumanPhases<"start" | "end" | "approach" | "bend"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
      phases: [
        { name: "approach", length: 0.4, fixed: true },
        { name: "bend", length: 0.6, fixed: true },
      ],
    }));
    const plant: IAutoMovieRigidTransform = {
      position: { ...grip.position, y: grip.position.y - top * 0.96 },
      rotation: AutoMovieEngineQuaternion.identity(),
    };
    const props = {
      phases,
      prop: pole.subject,
      side: "right",
      start: "bend",
      end: "end",
      plant: { type: "world", transform: plant },
    } as const;
    const part: IAutoMovieMotionHumanPreparedPart = requireMotionValue(
      AutoMovieMotionHumanCustody.bend(context, props),
    );
    const state = Object.fromEntries(part.drives.map(({ articulation, travel }) =>
      [articulation, travel.coefficients[0]!],
    ));
    assert.ok(Object.values(state).some((value) => value > 0));
    const articulation: ReturnType<NonNullable<typeof pole.articulate>> = pole.articulate!(state);
    const posed: IAutoMovieMotionHumanProp.IPosed = (() => {
      if (!("success" in articulation)) return articulation;
      assert.ok(articulation.success);
      return articulation.value;
    })();
    const tip = posed.affordances.find(
      ({ id }) => id === "tip",
    )!.frame.translation;
    const chain = [
      tip,
      ...model.affordances
        .filter(({ kind, frame }) => kind === "hinge" && frame.translation.y < top)
        .sort((a, b) => a.frame.translation.y - b.frame.translation.y)
        .map(({ id }) => posed.affordances.find((site) => site.id === id)!.frame.translation),
      { x: 0, y: top, z: 0 },
    ];
    const arc: number = chain.slice(1).reduce(
      (sum, point, i) => sum + AutoMovieEngineVector3.distance(chain[i]!, point),
      0,
    );
    assert.ok(Math.abs(arc - top) <= AutoMovieEngineFilmTolerance.SITE);
    const kept = AutoMovieEngineRigidTransform.prepareRelative(grip)(pole.frame);
    for (const ratio of [0.8, 0.4, 1, 0.8]) {
      const shift = part.contacts[0]!.inHand!(ratio, grip);
      const moved = AutoMovieEngineRigidTransform.prepareCompose(grip)(
        AutoMovieEngineRigidTransform.prepareCompose(shift)(kept),
      );
      const point = AutoMovieEngineRigidTransform.preparePoint(moved);
      assert.ok(
        AutoMovieEngineVector3.distance(point(tip), plant.position) <= AutoMovieEngineFilmTolerance.SITE,
      );
      assert.ok(
        AutoMovieEngineVector3.distance(point({ x: 0, y: top, z: 0 }), grip.position) <= AutoMovieEngineFilmTolerance.SITE,
      );
    }
    const refused: IAutoMovieMotionError = readMotionFinding(
      AutoMovieMotionHumanCustody.bend(context, {
        ...props,
        plant: {
          type: "world",
          transform: {
            ...plant,
            position: { ...plant.position, y: plant.position.y - 10 },
          },
        },
      }),
    );
    assert.ok(refused.kind === "reach" && refused.axis === "plant");
  });
});

/**
 * A carry keeps a held tray in its hand over the authored window.
 *
 * Scenarios:
 *
 * 1. A right-hand carry from approach to release adds a grip contact from
 *    second zero to 1.1 of a 1.5-second action and a hold from second zero.
 *    It adds no motion tracks or ride modifiers.
 * 2. Carrying with the empty left hand is refused on the prop.
 *
 * @evidence contracts/development/common.md#meaningful-documentation The scenarios name the window, contact, hold and refusal.
 * @evidence contracts/development/testing.md#behavioral-verification Calls carry on a held tray and reads the prepared contact and hold.
 * @evidence contracts/development/testing.md#independent-expectations The grip closes at the sum of the approach and hold, divided by the sum of all three fixed phase lengths.
 */
describe("custody carry", () => {
  type Instant = "approach" | "hold" | "release" | "start" | "end";

  test("A carry keeps a held tray in its hand over the authored window", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const carried: IAutoMovieRigidTransform = {
      position: { x: 0.02, y: 0.03, z: 0.05 },
      rotation: AutoMovieEngineQuaternion.prepareAxisAngle({ x: 1, y: 0, z: 0 })(
        25,
      ),
    };
    const context: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
      {
        offset: 2,
        props: [
          {
            subject: "tray",
            frame: {
              position: { x: 0, y: 0, z: 0 },
              rotation: AutoMovieEngineQuaternion.identity(),
            },
            points: {},
            shapes: [],
            affordances: [],
          },
        ],
        holds: { right: "tray" },
        carried: { right: carried },
      },
    );
    const props: IAutoMovieMotionHumanCustody.ICarry<Instant> = {
      phases: requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
        phases: [
          { name: "approach", length: 0.6, fixed: true },
          { name: "hold", length: 0.5, fixed: true },
          { name: "release", length: 0.4, fixed: true },
        ],
      })),
      prop: "tray",
      sides: ["right"],
      start: "approach",
      end: "release",
    };
    const turned: IAutoMovieMotionHumanPreparedPart =
      requireMotionValue(AutoMovieMotionHumanCustody.prepareCarry(context, props));
    assert.deepEqual(turned.tracks.length, 0, "no motion tracks");
    assert.deepEqual(turned.contacts.length, 1, "one grip window");
    const window = turned.contacts[0]!;
    assert.deepEqual([window.part, window.kind, window.support], ["rightHand", "grip", { kind: "prop", subject: "tray" }], "grip on tray");
    assert.ok(window.start === 0 && nclose(window.end, 1.1 / 1.5, 1e-12), "grip window shares");
    assert.deepEqual(turned.holds.length, 1, "one hold");
    const hold = turned.holds[0]!;
    assert.ok(hold.side === "right" && hold.prop === "tray" && hold.start === 0, "right hand holds the tray from the start");
    assert.deepEqual(turned.modifiers?.length ?? 0, 0, "no ride modifier");

    // The tray's centre follows the wrist, including a retained site on refusal.
    const reader: IAutoMovieMotionHumanPropReader = context.prop("tray");
    const blocked: IAutoMovieMotionError = {
      domain: "motion", kind: "affordance", severity: "error", axis: "tray", path: "tray",
      performer: context.subject, act: "carry", instance: 1, value: "centre",
      expected: "a free tray", feasible: null, reason: "the tray is blocked",
      fix: "move the obstacle away from the tray",
    };
    const carriedTray: IAutoMovieMotionHumanPropReader = withTurningProp({
      ...context,
      prop: (): IAutoMovieMotionHumanPropReader => ({
        ...reader,
        prepareSite: (): ReturnType<NonNullable<IAutoMovieMotionHumanPropReader["prepareSite"]>> =>
          (film: number): IAutoMovieResult<IAutoMovieRigidTransform, IAutoMovieMotionError> =>
            ({ success: false, value: reader.frame(film), errors: [blocked] }),
      }),
    }, preparedMotion.part({
      tracks: [{
        type: "root", start: 0, end: 1,
        position: { times: [0, 1], width: 3, degree: 1, coefficients: [0, 0.2, 0, 0, 0, 0] },
        rotation: {
          times: [0, 1], width: 3, degree: 0, coefficients: [0, 0, 0], origins: [0, 0, 0, 1],
        },
      }],
    }), "tray", props.phases.end).prop("tray");
    const sample: number = context.offset + 0.5;
    const centre: ReturnType<ReturnType<NonNullable<IAutoMovieMotionHumanPropReader["prepareSite"]>>> =
      carriedTray.prepareSite!("centre")(sample);
    assert.ok(!centre.success && centre.value !== null);
    assert.equal(centre.errors[0], blocked);
    const displayed: IAutoMovieRigidTransform = carriedTray.frame(sample);
    assert.ok(AutoMovieEngineVector3.distance(displayed.position, reader.frame(sample).position) > 0.05);
    assert.ok(vclose(centre.value.position, displayed.position, 1e-12));
    assert.ok(qclose(centre.value.rotation, displayed.rotation, 1e-12));

    const refusal: ReturnType<typeof readMotionFinding> = readMotionFinding(
      AutoMovieMotionHumanCustody.prepareCarry(context, { ...props, sides: ["left"] }),
    );
    assert.ok(refusal?.kind === "affordance" && refusal.axis === "prop", "empty left hand is refused on prop");
  });
});

/**
 * Carry levels a held prop's own vertical axis.
 *
 * Scenarios:
 *
 * 1. A tray with a five-degree tip is brought upright without changing its
 *    fixed rotational attachment to the wrist.
 */
describe("custody carry upright", () => {
  test("Carry levels a held prop's own vertical axis", async () => {
    const body = await humanFixtureBody("m-average");
    const standing = motionActionContext(body, {});
    const entryHand = body.poseResolution.resolveMap(
      standing.entry.pose,
    )[AutoMovieEngineBoneIndex.rightHand]!;
    const tipped = AutoMovieEngineQuaternion.prepareAxisAngle({ x: 0, y: 0, z: 1 })(
      5,
    );
    const context = motionActionContext(
      body,
      {},
      {
        props: [
          {
            subject: "tray",
            points: {},
            shapes: [],
            frame: { position: entryHand.worldPosition, rotation: tipped },
          },
        ],
        holds: { right: "tray" },
      },
    );
    const phases: IAutoMovieMotionHumanPhases<"start" | "end" | "carry"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
      phases: [{ name: "carry", length: 1, fixed: true }],
    }));
    const part: IAutoMovieMotionHumanPreparedPart = requireMotionValue(AutoMovieMotionHumanCustody.prepareCarry(context, {
      phases,
      prop: "tray",
      sides: ["right"],
      orientation: "upright",
      start: "start",
      end: "end",
    }));
    const plan: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
      phases,
      base: AutoMovieMotionHumanBase.entered(context, { phases }),
      parts: [part],
    }));
    const posture = AutoMovieMotionHumanEvaluator.prepareRead(body, plan)(
      0.5,
      [],
      undefined,
      context.entry.posture,
    );
    const shown = body.poseResolution.resolveMap(
      AutoMovieMotionHumanPosture.prepareDisplay(body)(posture),
    )[AutoMovieEngineBoneIndex.rightHand]!;
    const offset = AutoMovieEngineQuaternion.multiply(
      AutoMovieEngineQuaternion.inverse(entryHand.worldRotation),
      tipped,
    );
    const up = AutoMovieEngineQuaternion.rotateVector(
      AutoMovieEngineQuaternion.multiply(shown.worldRotation, offset),
      { x: 0, y: 1, z: 0 },
    );
    assert.ok(AutoMovieEngineVector3.distance(up, { x: 0, y: 1, z: 0 }) < 0.001);
  });
});

/**
 * The infant's nape stays on the cradling elbow during a sway.
 *
 * Scenarios:
 *
 * 1. The stock nape meets the elbow at the hold and at both sway extremes.
 * 2. A held object without a nape or crook refuses on the prop axis.
 */
describe("custody cradle", () => {
  test("The infant's nape stays on the cradling elbow during a sway", async () => {
    const body = await humanFixtureBody("m-average");
    const standing = motionActionContext(body, {});
    const gripOf = AutoMovieMotionHumanHandFrame.prepareOfPose(
      body,
      "right",
      "grip",
    );
    const model = requireArchetypeFixture(AutoMovieArchetypeInfant.create());
    const infant = AutoMovieMotionHumanObject.prop("infant", model, {
      at: gripOf(standing.entry.pose).point,
      yaw: 0,
    });
    const context = motionActionContext(
      body,
      {},
      {
        props: [infant, { ...infant, subject: "blank", affordances: [] }],
        holds: { right: infant.subject },
      },
    );
    const phases: IAutoMovieMotionHumanPhases<"start" | "end" | "settle" | "rock"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
      phases: [
        { name: "settle", length: 2, fixed: true },
        { name: "rock", length: 2, fixed: true },
      ],
    }));
    const props = {
      phases,
      prop: infant.subject,
      crook: "right",
      time: "rock",
      sway: { amplitude: 0.01, period: 1 },
    } as const;
    const part: Extract<ReturnType<typeof AutoMovieMotionHumanCustody.cradle>, { success: true }>["value"] = requireMotionValue(AutoMovieMotionHumanCustody.cradle(context, props));
    const action: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
      phases,
      base: AutoMovieMotionHumanBase.entered(context, { phases }),
      parts: [part],
    }));
    const read = AutoMovieMotionHumanEvaluator.prepareRead(body, action);
    const display = AutoMovieMotionHumanPosture.prepareDisplay(body);
    const gripFrame = (pose: typeof context.entry.pose): IAutoMovieRigidTransform => ({
      position: gripOf(pose).point,
      rotation: body.poseResolution.resolveMap(pose)[AutoMovieEngineBoneIndex.rightHand]!.worldRotation,
    });
    const held = AutoMovieEngineRigidTransform.prepareRelative(gripFrame(context.entry.pose))(
      infant.frame,
    );
    const nape = model.affordance("nape").frame.translation;
    for (const time of [2.75, 2, 2.25, 2.75]) {
      const pose = display(read(time, [], undefined, context.entry.posture));
      const frame = AutoMovieEngineRigidTransform.prepareCompose(gripFrame(pose))(
        AutoMovieEngineRigidTransform.prepareCompose(part.contacts[0]!.inHand!(time / phases.end))(
          held,
        ),
      );
      const point = AutoMovieEngineRigidTransform.preparePoint(frame)(nape);
      const elbow = body.poseResolution.resolveMap(
        pose,
      )[AutoMovieEngineBoneIndex.rightLowerArm]!.worldPosition;
      assert.ok(
        AutoMovieEngineVector3.distance(point, elbow) <= AutoMovieEngineFilmTolerance.SITE,
      );
    }
    const blank = motionActionContext(
      body,
      {},
      {
        props: [{ ...infant, affordances: [] }],
        holds: { right: infant.subject },
      },
    );
    const refused: ReturnType<typeof readMotionFinding> = readMotionFinding(
      AutoMovieMotionHumanCustody.cradle(blank, props),
    );
    assert.ok(refused.kind === "affordance" && refused.axis === "prop");
  });
});

/**
 * Measure a prop's depth along a declared site's local -Y.
 *
 * Scenarios:
 *
 * 1. A centred site on a box reads its half-height, independent of world pose.
 * 2. Turning the site 90 degrees about +Z makes -Y point along the box's +X.
 *    A translated site reads the farther of two boxes along that axis.
 * 3. Empty solids and solids entirely above the site read zero. An unknown
 *    site refuses on the site axis with the declared alternatives.
 *
 */
describe("custody depth", () => {
  test("Measure a prop's depth along a declared site's local -Y", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const identity: IAutoMovieQuaternion = AutoMovieEngineQuaternion.identity();
    const origin: IAutoMovieVector3 = { x: 0, y: 0, z: 0 };
    const turn: IAutoMovieQuaternion =
      AutoMovieEngineQuaternion.prepareAxisAngle({ x: 0, y: 0, z: 1 })(90);
    const shape: IAutoMoviePhysicalShapeBox = {
      kind: "box",
      id: "body",
      material: "wood",
      transform: { position: origin, rotation: identity },
      halfExtents: { x: 0.12, y: 0.18, z: 0.08 },
    };
    const prop: IAutoMovieMotionHumanProp = {
      subject: "box",
      frame: { position: { x: 4, y: 2, z: -3 }, rotation: turn },
      points: {},
      affordances: [
        site("wear", origin, identity),
        site("side", { x: 0.05, y: 0, z: 0 }, turn),
        site("clear", { x: 0, y: -0.2, z: 0 }, identity),
      ],
      shapes: [
        shape,
        {
          ...shape,
          id: "appendage",
          transform: { position: { x: 0.4, y: 0, z: 0 }, rotation: identity },
          halfExtents: { x: 0.03, y: 0.03, z: 0.03 },
        },
      ],
    };
    const context: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
      { props: [prop, { ...prop, subject: "empty", shapes: [] }] },
    );
    assert.ok(nclose(
        requireMotionValue(AutoMovieMotionHumanCustody.depth(context, { prop: "box", site: "wear" })),
        0.18,
      ), "the centred site's depth is the box's half-height");
    assert.ok(nclose(
        requireMotionValue(AutoMovieMotionHumanCustody.depth(context, { prop: "box", site: "side" })),
        0.38,
      ), "the turned site's depth includes the offset and the farther solid");
    assert.deepEqual([
        requireMotionValue(AutoMovieMotionHumanCustody.depth(context, { prop: "box", site: "clear" })),
        requireMotionValue(AutoMovieMotionHumanCustody.depth(context, {
          prop: "empty",
          site: "wear",
        })),
      ], [0, 0], "no solids along -Y gives zero");
    const refusal: ReturnType<typeof readMotionFinding> = readMotionFinding(
      AutoMovieMotionHumanCustody.depth(context, { prop: "box", site: "missing" }),
    );
    assert.ok(refusal.kind === "affordance" &&
        refusal.axis === "site" &&
        refusal.feasible?.kind === "alternatives" &&
        refusal.feasible.values.join(",") === "wear,side,clear", "an unknown site identifies the failed axis and available sites");

    function site(
      id: string,
      translation: IAutoMovieVector3,
      rotation: IAutoMovieQuaternion,
    ): IAutoMovieAffordance {
      return {
        id,
        kind: "surface",
        frame: { translation, rotation, scale: { x: 1, y: 1, z: 1 } },
        extent: null,
      };
    }
  });
});

/**
 * Keep a fixed-site shift of a held cylinder on its existing grip producer.
 *
 * Scenarios:
 *
 * 1. Shift to a neighboring site on the cylinder after a lead-in. The arm
 *    stays at its displayed wrist over the shift, while the contact moves the
 *    prop and keeps the result after the shift.
 * 2. The bounded axial turn publishes a wrist pivot and retains custody.
 *    A turn beyond the anatomical arc and a roll without pad contact refuse.
 * 3. In playback both material sites slide along the same cylindrical axis.
 *    The next act enters holding the cylinder and carries its settled site.
 *
 * @evidence contracts/development/common.md#meaningful-documentation The scenarios name the staged shift, its retained grip, and the two missing paths.
 * @evidence contracts/development/testing.md#behavioral-verification Calls custody regrip with a displayed entry and reads the prepared arm and grip outputs.
 * @evidence contracts/development/testing.md#independent-expectations Sites with identical frames except for axial position put the cylinder the opposite distance apart in their common terminal orientation. The quarter-window share comes from the minimum-jerk polynomial.
 */
describe("custody fixed held regrip", () => {
  /** Observe the finite cylinder in the displayed wrist before and after the cut. */
  function checkDisplayedShift(
    body: IAutoMovieMotionHumanBody,
    cylinder: IAutoMovieMotionHumanProp,
  ): void {
    const actor: string = "holder";
    const chain: AutoMovieMotionHumanChain = AutoMovieMotionHumanChain.subject(actor)
      .play({
        name: "shift-cylinder",
        params: {},
        template(context): IAutoMovieMotionHumanPrepared {
          assert.deepEqual(context.entry.holdSites?.right, { site: "near", grip: "power", axialRoll: false });
          const phases: IAutoMovieMotionHumanPhases<"start" | "end" | "lead" | "shift" | "settle"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
            phases: [
              { name: "lead", length: 0.25, fixed: true },
              { name: "shift", length: 0.5, fixed: true },
              { name: "settle", length: 0.25, fixed: true },
            ],
          }));
          return requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
            phases,
            base: AutoMovieMotionHumanBase.entered(context, { phases }),
            parts: [
              requireMotionValue(AutoMovieMotionHumanCustody.regrip(context, {
                phases,
                prop: cylinder.subject,
                side: "right",
                start: "shift",
                end: "settle",
                move: { type: "shift", site: { type: "site", site: "far" } },
              })),
            ],
          }));
        },
      })
      .play({
        name: "carry-cylinder",
        params: {},
        template(context): IAutoMovieMotionHumanPrepared {
          assert.equal(context.entry.holds.right, cylinder.subject);
          assert.deepEqual(context.entry.holdSites?.right, {});
          const { translation, rotation } = context.entry.pose.root!;
          return preparedMotion.of([
            {
              type: "root",
              start: 0,
              end: 1,
              position: {
                times: [0, 1],
                width: 3,
                degree: 1,
                coefficients: [
                  translation.x, 0.2, translation.y, 0, translation.z, 0,
                ],
              },
              rotation: {
                times: [0, 1],
                width: 3,
                degree: 0,
                coefficients: [0, 0, 0],
                origins: [rotation.x, rotation.y, rotation.z, rotation.w],
              },
            },
          ]);
        },
      });
    const stage: AutoMovieMotionHumanPerformance = new AutoMovieMotionHumanPerformance(
      {
        seed: "fixed-held-regrip",
        performers: [
          {
            subject: actor,
            body,
            at: ZERO,
            yaw: 0,
            proficiency: { type: "level", level: "trained" },
          },
        ],
        props: [
          { ...cylinder, held: { subject: actor, side: "right", site: "near" } },
        ],
        composition: chain.node,
      },
    );
    assert.deepEqual(stage.errors, []);
    const bones: ReturnType<AutoMovieMotionHumanPerformance["bones"]> =
      stage.bones(actor);
    const nearAt: ReturnType<AutoMovieMotionHumanPerformance["site"]> =
      stage.site(cylinder.subject, "near");
    const farAt: ReturnType<AutoMovieMotionHumanPerformance["site"]> =
      stage.site(cylinder.subject, "far");
    function wristAt(t: number): IAutoMovieRigidTransform {
      const bone: IAutoMovieResolvedBone =
        bones(t)[AutoMovieEngineBoneIndex.rightHand]!;
      return { position: bone.worldPosition, rotation: bone.worldRotation };
    }
    const opening: ReturnType<typeof AutoMovieEngineRigidTransform.prepareRelative> =
      AutoMovieEngineRigidTransform.prepareRelative(wristAt(0));
    const near: IAutoMovieRigidTransform = opening(requireMotionValue(nearAt(0)));
    const far: IAutoMovieRigidTransform = opening(requireMotionValue(farAt(0)));
    const axis: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(
      far.position,
      near.position,
    );
    // Every read that misses is reported together, so one failure shows
    // which seconds of the shift and the carry after it lose the prop.
    const misses: string[] = [];
    for (const [t, share] of [
      [1.5, 1],
      [0, 0],
      [0.25, 0],
      [0.375, 0.103515625],
      [0.5, 0.5],
      [0.75, 1],
      [1, 1],
      [1.5, 1],
    ] as const) {
      const relative: ReturnType<typeof AutoMovieEngineRigidTransform.prepareRelative> =
        AutoMovieEngineRigidTransform.prepareRelative(wristAt(t));
      for (const [name, before, shown] of [
        ["near", near, requireMotionValue(nearAt(t))],
        ["far", far, requireMotionValue(farAt(t))],
      ] as const) {
        const actual: IAutoMovieRigidTransform = relative(shown);
        const expected: IAutoMovieVector3 = AutoMovieEngineVector3.addScaled(
          before.position,
          axis,
          -share,
        );
        if (!vclose(actual.position, expected, EPSILON))
          misses.push(
            `${name} site at ${t} s: ${JSON.stringify(actual.position)} in the wrist, not ${JSON.stringify(expected)}`,
          );
        if (!qclose(actual.rotation, before.rotation, EPSILON))
          misses.push(
            `${name} attitude at ${t} s: ${JSON.stringify(actual.rotation)} in the wrist, not ${JSON.stringify(before.rotation)}`,
          );
      }
    }
    assert.deepEqual(misses, [], "every material site keeps its shift in the wrist");
    assert.ok(
      AutoMovieEngineVector3.distance(requireMotionValue(farAt(1.5)).position, requireMotionValue(farAt(1)).position) > 0.05,
    );
  }

  const EPSILON: number = 1e-9;

  test("Keep a fixed-site shift of a held cylinder on its existing grip producer", async () => {
    const body = await humanFixtureBody("m-average");
    const separation: number = 0.04;
    const cylinder: IAutoMovieMotionHumanProp = {
      subject: "cylinder",
      frame: ORIGIN,
      points: {},
      shapes: [
        {
          id: "wall",
          kind: "capsule",
          material: "solid",
          radius: 0.025,
          halfLength: 0.11,
          transform: {
            position: ZERO,
            rotation: AutoMovieEngineQuaternion.prepareAxisAngle({
              x: 0, y: 0, z: 1,
            })(90),
          },
        },
      ],
      affordances: [
        testAffordance("near", "handle", ZERO, ORIGIN.rotation, {
          aperture: 0.05, radius: 0.025,
        }),
        testAffordance("far", "handle", { x: separation, y: 0, z: 0 }, ORIGIN.rotation, {
          aperture: 0.05,
        }),
      ],
    };
    const attached: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
      {
        props: [cylinder],
        holds: { right: cylinder.subject },
        carried: {
          right: {
            position: { x: 0.015, y: 0.055, z: 0.02 },
            rotation: AutoMovieEngineQuaternion.prepareAxisAngle({ x: 0, y: 1, z: 0 })(
              25,
            ),
          },
        },
        offset: 3,
      },
    );
    const fixture: IAutoMovieMotionHumanActionContext = {
      ...attached,
      entry: { ...attached.entry, holdSites: { right: { site: "near", grip: "power" } } },
    };
    const producer: IAutoMovieMotionHumanPropReader = fixture.prop(
      cylinder.subject,
    );
    const reads: number[] = [];
    const pinned: IAutoMovieMotionHumanPropReader = {
      prop: producer.prop,
      frame(time: number): IAutoMovieRigidTransform {
        reads.push(time);
        return producer.frame(time);
      },
    };
    const context: IAutoMovieMotionHumanActionContext = {
      ...fixture,
      prop: (): IAutoMovieMotionHumanPropReader => pinned,
    };
    const phases: IAutoMovieMotionHumanPhases<"start" | "end" | "lead" | "shift" | "settle"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
      phases: [
        { name: "lead", length: 0.25, fixed: true },
        { name: "shift", length: 0.5, fixed: true },
        { name: "settle", length: 0.25, fixed: true },
      ],
    }));
    const props = {
      phases,
      prop: cylinder.subject,
      side: "right",
      start: "shift",
      end: "settle",
    } as const;
    const shifted: Extract<ReturnType<typeof AutoMovieMotionHumanCustody.regrip>, { success: true }>["value"] = requireMotionValue(AutoMovieMotionHumanCustody.regrip(context, {
      ...props,
      move: { type: "shift", site: { type: "site", site: "far" } },
    }));
    assert.deepEqual(reads, [fixture.entry.time]);
    assert.equal(shifted.launches.length, 0);
    assert.equal(shifted.mounts.length, 0);
    assert.equal(shifted.wears.length, 0);
    assert.equal(shifted.events.length, 0);
    assert.deepEqual(
      shifted.holds.map(({ prop, side, start }) => ({ prop, side, start })),
      [{ prop: cylinder.subject, side: "right", start: 0 }],
    );
    assert.equal(shifted.holds[0]?.site, undefined);

    assert.equal(shifted.contacts.length, 1);
    const [grip] = shifted.contacts;
    assert.ok(grip?.inHand);
    assert.equal(grip.kind, "grip");
    assert.equal(grip.part, "rightHand");
    assert.deepEqual(grip.support, { kind: "prop", subject: cylinder.subject });
    assert.equal(grip.start, 0);
    assert.equal(grip.end, 1);

    const [arm] = shifted.tracks;
    assert.ok(arm?.type === "posture");
    assert.deepEqual(arm.channels, ["rightArm"]);
    assert.equal(arm.start, phases.time("shift"));
    assert.equal(arm.end, phases.time("settle"));
    const wrist = body.poseResolution.resolveMap(context.entry.pose)[
      AutoMovieEngineBoneIndex.rightHand
    ]!;
    const goal = arm.read(0.5).limbs.rightArm;
    assert.ok(goal?.rotation);
    assert.ok(vclose(goal.point, wrist.worldPosition, EPSILON));
    assert.ok(qclose(goal.rotation, wrist.worldRotation, EPSILON));

    const start: IAutoMovieMotionHumanCustody.ICustody | null = requireMotionValue(AutoMovieMotionHumanCustody.held(fixture, {
      prop: cylinder.subject,
      time: 0,
    }));
    assert.ok(start);
    const read = (ratio: number): IAutoMovieRigidTransform =>
      AutoMovieEngineRigidTransform.prepareCompose(grip.inHand!(ratio))(
        start.offset,
      );
    const end = read(1);
    const quarter = 0.25 + 0.25 * 0.5;
    const share = 0.103515625; // 10u^3 - 15u^4 + 6u^5, u = 1/4.
    const expectedQuarter: IAutoMovieVector3 = AutoMovieEngineVector3.addScaled(
      start.offset.position,
      AutoMovieEngineVector3.subtract(end.position, start.offset.position),
      share,
    );
    for (const ratio of [quarter, 0.75, 0, 0.25, quarter, 1]) {
      const shown: IAutoMovieRigidTransform = read(ratio);
      assert.ok(
        vclose(
          shown.position,
          ratio === quarter
            ? expectedQuarter
            : ratio <= 0.25
              ? start.offset.position
              : end.position,
          EPSILON,
        ),
      );
    }
    const near: Extract<ReturnType<typeof AutoMovieMotionHumanCustody.regrip>, { success: true }>["value"] = requireMotionValue(AutoMovieMotionHumanCustody.regrip(fixture, {
      ...props,
      move: { type: "shift", site: { type: "site", site: "near" } },
    }));
    const nearOffset: IAutoMovieRigidTransform = AutoMovieEngineRigidTransform
      .prepareCompose(near.contacts[0]!.inHand!(1))(start.offset);
    assert.ok(qclose(end.rotation, nearOffset.rotation, EPSILON));
    assert.ok(
      vclose(
        AutoMovieEngineVector3.subtract(end.position, nearOffset.position),
        AutoMovieEngineQuaternion.rotateVector(end.rotation, {
          x: -separation,
          y: 0,
          z: 0,
        }),
        EPSILON,
      ),
    );
    assert.deepEqual(reads, [fixture.entry.time]);

    const twisted: Extract<ReturnType<typeof AutoMovieMotionHumanCustody.regrip>, { success: true }>["value"] = requireMotionValue(AutoMovieMotionHumanCustody.regrip(fixture, {
      ...props,
      move: { type: "twist", axis: "near", angle: 3 },
    }));
    assert.ok(
      twisted.tracks.some(
        (track) => track.type === "limb" && track.pivot !== undefined,
      ),
    );
    assert.equal(twisted.holds[0]?.prop, cylinder.subject);
    assert.equal(twisted.holds[0]?.site, "near");
    assert.equal(twisted.holds[0]?.grip, "power");
    const twist: ReturnType<typeof readMotionFinding> = readMotionFinding(
      AutoMovieMotionHumanCustody.regrip(fixture, {
        ...props,
        move: { type: "twist", axis: "near", angle: 161 },
      }),
    );
    assert.ok(twist?.kind === "reach" && twist.axis === "move.angle");
    const roll: ReturnType<typeof readMotionFinding> = readMotionFinding(
      AutoMovieMotionHumanCustody.regrip(fixture, {
        ...props,
        move: { type: "roll", site: { type: "site", site: "near" } },
      }),
    );
    assert.ok(roll.kind === "affordance" && roll.axis === "move.site");
    const missingRadius: ReturnType<typeof readMotionFinding> = readMotionFinding(
      AutoMovieMotionHumanCustody.regrip(fixture, {
        ...props,
        move: { type: "roll", site: { type: "site", site: "far" } },
      }),
    );
    assert.ok(
      missingRadius.kind === "parameter" && missingRadius.axis === "move.site",
    );

    checkDisplayedShift(body, cylinder);
  });
});

/**
 * Exercise each performer of a one-hand exchange on the public commands.
 *
 * Scenarios:
 *
 * 1. A giver presents the same offset grip 6 cm ahead with the prop upright.
 *    Its window closes at release. A withdrawn offer keeps the entry hold.
 * 2. A receiver closes on the material site of a still offer with a fixed
 *    hold key. Closure at 0.6 s precedes release at 1.1 s and taking at 1.5 s.
 *    A decline writes no motion or custody.
 * 3. Refuse an overlap shorter than 0.1 s, a meeting off the contact key, a
 *    receiving hand already holding a prop, and an undeclared material site.
 *
 * @evidence contracts/development/common.md#meaningful-documentation The scenarios state the spatial and temporal witnesses and adjacent refusals.
 * @evidence contracts/development/testing.md#behavioral-verification Calls the two custody commands through the package and displays the giver through the public evaluator.
 * @evidence contracts/development/testing.md#independent-expectations Compares the prop's displayed attitude through its entry offset and reads grip windows against authored seconds.
 */
describe("custody give receive", () => {
  type Instant = "start" | "approach" | "contact" | "release" | "end";

  /** Place the offer and wait at exact authored seconds. */
  function clock(
    context: IAutoMovieMotionHumanActionContext,
    dwell: number,
  ): IAutoMovieMotionHumanPhases<Instant> {
    return requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
      phases: [
        { name: "approach", length: 0.6, fixed: true, event: false },
        { name: "contact", length: dwell, fixed: true, event: false },
        { name: "release", length: 0.4, fixed: true, event: false },
      ],
    }));
  }

  /** Isolate custody from meeting placement with two pre-established roles. */
  function meeting(
    giver: IAutoMovieRigidTransform,
    receiver: IAutoMovieRigidTransform,
  ): IAutoMovieMotionHumanMeeting.IShared {
    return {
      meeting: {
        kind: "handover",
        frame: { origin: { x: 0, y: 0, z: 0 }, yaw: 0 },
        contacts: { giver: giver.position, receiver: receiver.position },
        instants: { ready: 2.6, stroke: 2.6, relax: 3.1 },
        roles: [
          { name: "giver", subject: "giver" },
          { name: "receiver", subject: "receiver" },
        ],
        solid: true,
      },
      frames: { giver, receiver },
      time: 0.6,
    };
  }

  /** Read one event from the command that publishes it. */
  function event(part: IAutoMovieMotionHumanPreparedPart, name: string): number {
    return part.events.find((event) => event.name === name)!.time;
  }

  /** Compare authored seconds within rounding error. */
  function near(a: number, b: number): boolean {
    return Math.abs(a - b) < 1e-9;
  }

  const UP: IAutoMovieVector3 = { x: 0, y: 1, z: 0 };

  const IDENTITY = AutoMovieEngineQuaternion.identity();

  test("Exercise each performer of a one-hand exchange on the public commands", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const entered: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
    );
    const hand: IAutoMovieResolvedBone = body.poseResolution.resolveMap(
      entered.entry.pose,
    )[AutoMovieEngineBoneIndex.rightHand]!;
    const socket = body.surfaces.sockets.gripRight;
    const localSocket: IAutoMovieRigidTransform = {
      position: socket.point,
      rotation: AutoMovieEngineMath.quaternionFromBasis(
        AutoMovieEngineVector3.cross(socket.normal, socket.forward!),
        socket.normal,
        socket.forward!,
      ),
    };
    const wrist: IAutoMovieRigidTransform = {
      position: hand.worldPosition,
      rotation: hand.worldRotation,
    };
    const start: IAutoMovieRigidTransform =
      AutoMovieEngineRigidTransform.prepareCompose(wrist)(localSocket);
    const offer: IAutoMovieRigidTransform = {
      position: AutoMovieEngineVector3.add(start.position, {
        x: 0,
        y: 0,
        z: 0.06,
      }),
      rotation: start.rotation,
    };
    const handle: IAutoMovieMotionHumanProp = AutoMovieMotionHumanObject.prop(
      "handle",
      requireArchetypeFixture(AutoMovieArchetypeBar.create({ kind: "rail" })),
      { at: { x: 0, y: 0, z: 0.31 }, yaw: 0 },
    );
    const heldFrame: IAutoMovieRigidTransform = {
      position: AutoMovieEngineVector3.add(start.position, {
        x: 0.03,
        y: 0,
        z: 0,
      }),
      rotation: IDENTITY,
    };
    const giver: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
      {
        subject: "giver",
        offset: 2,
        posture: entered.entry.posture,
        pose: entered.entry.pose,
        props: [{ ...handle, frame: heldFrame }],
        holds: { right: handle.subject },
      },
    );
    const receiver: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
      { subject: "receiver", offset: 2, props: [handle] },
    );
    const phases: IAutoMovieMotionHumanPhases<Instant> = clock(giver, 0.5);
    const receiving: IAutoMovieMotionHumanPhases<Instant> = clock(receiver, 0.5);
    const shared: IAutoMovieMotionHumanMeeting.IShared = meeting(
      offer,
      handle.frame,
    );
    const transfer: IAutoMovieMotionHumanPreparedPart =
      requireMotionValue(AutoMovieMotionHumanCustody.give(giver, {
        phases,
        side: "right",
        meeting: shared,
        orientation: "upright",
      }));
    const plan: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(
      giver,
      {
        phases,
        base: AutoMovieMotionHumanBase.entered(giver, { phases }),
        parts: [transfer],
      },
    ));
    const read: ReturnType<typeof AutoMovieMotionHumanEvaluator.prepareRead> =
      AutoMovieMotionHumanEvaluator.prepareRead(body, plan);
    const inputs: ReturnType<typeof AutoMovieMotionHumanFrame.prepareSample>[] = plan.inputs.map(({ target, delay }: IAutoMovieMotionHumanPrepared["inputs"][number]): ReturnType<typeof AutoMovieMotionHumanFrame.prepareSample> =>
      AutoMovieMotionHumanFrame.prepareSample(giver, {
        target,
        ...(delay === undefined ? {} : { delay }),
      }),
    );
    const display: ReturnType<typeof AutoMovieMotionHumanPosture.prepareDisplay> =
      AutoMovieMotionHumanPosture.prepareDisplay(body);
    const attachment: IAutoMovieRigidTransform =
      AutoMovieEngineRigidTransform.prepareRelative(wrist)(heldFrame);
    for (const t of [0.8, 0.19, 0.6, 0.8]) {
      const shown: IAutoMovieResolvedBone = body.poseResolution.resolveMap(
        display(
          read(
            t,
            inputs.map((input: ReturnType<typeof AutoMovieMotionHumanFrame.prepareSample>): IAutoMovieMotionFrameSample => requireMotionValue(input(t))),
            undefined,
            giver.entry.posture,
          ),
        ),
      )[AutoMovieEngineBoneIndex.rightHand]!;
      const place: ReturnType<typeof AutoMovieEngineRigidTransform.prepareCompose> =
        AutoMovieEngineRigidTransform.prepareCompose({
          position: shown.worldPosition,
          rotation: shown.worldRotation,
        });
      const prop: IAutoMovieRigidTransform = place(attachment);
      assert.ok(vclose(
          AutoMovieEngineQuaternion.rotateVector(prop.rotation, UP),
          UP,
          0.001,
        ), "the attached prop stays level");
      if (t >= 0.6)
        assert.ok(vclose(
          prop.position,
          AutoMovieEngineVector3.add(heldFrame.position, { x: 0, y: 0, z: 0.06 }),
          AutoMovieEngineFilmTolerance.SITE,
        ), "the offered prop keeps its rigid lateral offset");
    }

    const taking: IAutoMovieMotionHumanPreparedPart =
      requireMotionValue(AutoMovieMotionHumanCustody.receive(receiver, {
        phases: receiving,
        side: "right",
        prop: handle.subject,
        site: "bar",
        meeting: shared,
        stages: [
          {
            type: "goal",
            start: "release",
            goal: {
              effector: { type: "held", prop: handle.subject },
              target: { type: "world", transform: handle.frame },
              align: "frame",
              track: "frozen",
            },
          },
        ],
      }));
    assert.ok(transfer.contacts.some(
      (contact) => contact.kind === "grip" && contact.start === 0 &&
        near(contact.end * phases.end, 1.1),
    ), "the giver owns the grip up to release");
    assert.deepEqual(transfer.holds.length, 0, "the giver leaves no continuing hold");
    assert.ok(taking.holds[0]?.prop === handle.subject &&
      near(taking.holds[0].start * receiving.end, 0.6) &&
      Object.keys(taking.holds[0].fingers ?? {}).length > 0, "the receiver owns an outgoing hold with closed digits");
    assert.ok(near(event(taking, "gripClosed"), 0.6) &&
      near(event(transfer, "release"), 1.1) &&
      near(event(taking, "taken"), 1.5), "closure precedes release and taking");

    const heldByGiver: IAutoMovieMotionHumanPropReader = {
      ...receiver.prop(handle.subject),
      holderAt: (): IAutoMovieMotionHumanPropReader.IHolder =>
        ({ subject: giver.subject, side: "right" }),
    };
    const recovered: IAutoMovieMotionHumanPreparedPart =
      requireMotionValue(AutoMovieMotionHumanCustody.seize(
        { ...receiver, prop: (): IAutoMovieMotionHumanPropReader => heldByGiver },
        {
          phases: receiving,
          prop: handle.subject,
          from: giver.subject,
          hand: "right",
          time: "contact",
        },
      ));
    const prior: IAutoMovieMotionHumanPropReader = {
      ...heldByGiver,
      gripClosesAt: (subject: string, time: number): boolean =>
        subject === receiver.subject &&
        near(time, receiver.offset + recovered.holds[0]!.start * receiving.end),
    };
    const ceded: IAutoMovieMotionHumanPreparedPart = requireMotionValue(AutoMovieMotionHumanCustody.cede(
      { ...giver, prop: (): IAutoMovieMotionHumanPropReader => prior },
      { phases, prop: handle.subject, to: receiver.subject, time: "contact" },
    ));
    assert.ok(recovered.holds.length === 1 && ceded.holds.length === 0 &&
      near(event(recovered, "taken"), receiving.time("contact")) &&
      near(event(ceded, "released"), phases.time("contact")) &&
      near(
        recovered.holds[0]!.start * receiving.end,
        ceded.contacts[0]!.end * phases.end,
      ), "a take and release meet without a custody overlap");
    const mismatched: IAutoMovieMotionError = readMotionFinding(
      AutoMovieMotionHumanCustody.cede(
        { ...giver, prop: (): IAutoMovieMotionHumanPropReader => prior },
        { phases, prop: handle.subject, to: receiver.subject, time: "release" },
      ),
    );
    assert.ok(mismatched?.kind === "participant" && mismatched.axis === "to", "a release refuses an unmatched placed take");

    const withdrawn: IAutoMovieMotionHumanPreparedPart =
      requireMotionValue(AutoMovieMotionHumanCustody.give(giver, {
        phases,
        side: "right",
        meeting: shared,
        outcome: "withdraw",
      }));
    assert.ok(withdrawn.holds[0]?.prop === handle.subject &&
      withdrawn.holds[0].start === 0 &&
      withdrawn.contacts.some((contact) => contact.kind === "grip" && contact.end === 1) &&
      !withdrawn.events.some(({ name }) => name === "release"), "the withdrawal leaves the existing grip in hand");
    const declined: IAutoMovieMotionHumanPreparedPart =
      requireMotionValue(AutoMovieMotionHumanCustody.receive(receiver, {
        phases: receiving,
        side: "right",
        meeting: shared,
        outcome: "decline",
      }));
    assert.ok(declined.tracks.length === 0 && declined.contacts.length === 0 &&
      declined.holds.length === 0 && declined.events.length === 0, "the decline leaves the receiving hand still and empty");

    const early: ReturnType<typeof readMotionFinding> = readMotionFinding(
      AutoMovieMotionHumanCustody.give(giver, {
        phases: clock(giver, 0.099),
        side: "right",
        meeting: shared,
      }),
    );
    assert.ok(early.kind === "parameter" && early.axis === "phases" &&
      typeof early.value === "number" && near(early.value, 0.099), "a release at 0.699 s is too early");
    const offClock: ReturnType<typeof readMotionFinding> = readMotionFinding(
      AutoMovieMotionHumanCustody.receive(receiver, {
        phases: receiving,
        side: "right",
        meeting: { ...shared, time: 0.601 },
      }),
    );
    assert.ok(offClock.kind === "parameter" && offClock.axis === "phases", "contact cannot leave the shared clock");
    const occupied: ReturnType<typeof readMotionFinding> = readMotionFinding(
      AutoMovieMotionHumanCustody.receive(giver, {
        phases,
        side: "right",
        meeting: shared,
        prop: handle.subject,
        site: "bar",
      }),
    );
    assert.ok(occupied?.kind === "affordance" && occupied.axis === "side", "the receiving hand must be free");
    const missing: ReturnType<typeof readMotionFinding> = readMotionFinding(
      AutoMovieMotionHumanCustody.receive(receiver, {
        phases: receiving,
        side: "right",
        meeting: shared,
        prop: handle.subject,
        site: "absent",
      }),
    );
    assert.ok(missing?.kind === "affordance" && missing.axis === "site", "the grip must be a material site");
  });
});

/**
 * Custody reads which hand holds a prop as the action enters and the prop's
 * frame in that hand's grip frame, and a prop's mass from its model.
 *
 * On an m-average performer standing at yaw 37 with a mug carried at a known
 * offset from the hand bone:
 *
 * 1. With the right hand holding the mug, `held` names the right hand, the acting
 *    performer, `start` 0, and the offset whose rotation is the carried
 *    rotation and whose position is the carried position less the grip socket's
 *    own place in the hand bone's frame.
 * 2. With the left hand holding it, the same holds for the left hand.
 * 3. With no hand holding it, `held` is null.
 * 4. `mass` reads the model's 0.35 kg; without a model it reads the fallback 1.2
 *    kg, and without either 0.09 kg.
 *
 * @evidence contracts/development/common.md#meaningful-documentation The scenarios name each hand, the empty hand and the three mass sources.
 * @evidence contracts/development/testing.md#behavioral-verification Reads custody through the owner on a context whose holds and carried offsets are stated.
 * @evidence contracts/development/testing.md#independent-expectations The offset is derived by hand: the grip socket is placed on the posed hand bone from the body's socket table, and the carried offset is re-expressed from the bone's origin to that socket.
 */
describe("custody held", () => {
  /*
   * A mug standing at the origin, with a model mass when given.
   */
  function mug(props: IMug): IAutoMovieMotionHumanProp {
    return {
      subject: "mug",
      frame: {
        position: { x: 0, y: 0, z: 0 },
        rotation: AutoMovieEngineQuaternion.identity(),
      },
      points: {},
      shapes: [],
      affordances: [],
      ...(props.mass === undefined
        ? {}
        : { body: { mass: props.mass, centerOfMass: null } }),
    };
  }

  /*
   * What the mug fixture varies.
   */
  interface IMug {
    /** The model's mass, kilograms; none when absent. */
    mass?: number;
  }

  test("Custody reads which hand holds a prop as the action enters and the prop's frame in that hand's grip frame, and a prop's mass from its model", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const turn: (degrees: number) => IAutoMovieQuaternion =
      AutoMovieEngineQuaternion.prepareAxisAngle({ x: 0, y: 1, z: 0 });
    for (const side of ["right", "left"] as const) {
      const carried: IAutoMovieRigidTransform = {
        position: { x: side === "right" ? 0.07 : -0.06, y: 0.03, z: -0.04 },
        rotation: turn(side === "right" ? 20 : -30),
      };
      const context: IAutoMovieMotionHumanActionContext = motionActionContext(
        body,
        {},
        {
          yaw: 37,
          offset: 2,
          props: [mug({ mass: 0.35 })],
          holds: { [side]: "mug" },
          carried: { [side]: carried },
        },
      );
      const custody: IAutoMovieMotionHumanCustody.ICustody | null =
        requireMotionValue(AutoMovieMotionHumanCustody.held(context, { prop: "mug", time: 0 }));
      assert.deepEqual(custody?.side, side, `${side} holds`);
      assert.deepEqual(custody?.subject, "a", `${side} subject`);
      assert.deepEqual(custody?.start, 0, `${side} start`);
      const bone = side === "right" ? "rightHand" : "leftHand";
      const demand = body.poseResolution.prepareBones([bone]);
      const hand: IAutoMovieResolvedBone =
        demand.map(context.entry.pose)[AutoMovieEngineBoneIndex[bone]]!;
      const socket: IAutoMovieVector3 =
        AutoMovieEngineKinematics.prepareResolveAutoMovieHumanoidSurfacePoint(
          body.surfaces.sockets[side === "right" ? "gripRight" : "gripLeft"],
        )(hand);
      const expected: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(
        carried.position,
        AutoMovieEngineQuaternion.rotateVector(
          AutoMovieEngineQuaternion.inverse(hand.worldRotation),
          AutoMovieEngineVector3.subtract(socket, hand.worldPosition),
        ),
      );
      assert.ok(vclose(custody!.offset.position, expected, 1e-6), `${side} offset position`);
      assert.ok(qclose(custody!.offset.rotation, carried.rotation, 1e-6), `${side} offset rotation`);
    }

    const empty: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
      { props: [mug({ mass: 0.35 })] },
    );
    assert.deepEqual(requireMotionValue(AutoMovieMotionHumanCustody.held(empty, { prop: "mug", time: 0 })), null, "nobody holds");
    assert.ok(nclose(requireMotionValue(AutoMovieMotionHumanCustody.mass(empty, { prop: "mug" })), 0.35), "model mass");
    const bare: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
      { props: [mug({})] },
    );
    assert.ok(nclose(
        requireMotionValue(AutoMovieMotionHumanCustody.mass(bare, { prop: "mug", fallback: 1.2 })),
        1.2,
      ), "fallback mass");
    assert.ok(nclose(requireMotionValue(AutoMovieMotionHumanCustody.mass(bare, { prop: "mug" })), 0.09), "default mass");
    const missing: IAutoMovieMotionError = readMotionFinding(
      AutoMovieMotionHumanCustody.mass(bare, { prop: "absent", fallback: 1.2 }),
    );
    assert.equal(missing.kind, "affordance");
    assert.equal(missing.value, "absent");
    assert.equal(missing.location?.filmTime, bare.offset);
  });
});

/**
 * The siteswap scheduler preserves prop lineage and dwell.
 *
 * Scenarios:
 *
 * 1. The first six throws of a three-ball cascade recycle the first three
 *    balls in order. Each catch crosses hands and precedes its own next throw.
 * 2. An invalid permutation and an infeasibly low throw have distinct axes.
 * 3. Dropping the first ball removes it from the later throws.
 */
describe("custody juggle", () => {
  test("The siteswap scheduler preserves prop lineage and dwell", async () => {
    const context = motionActionContext(await humanFixtureBody("m-average"), {});
    const props = { pattern: "3", height: 0.9, throws: 6 };
    const measured = AutoMovieMotionHumanCustody.measureJuggle(context, props);
    assert.ok(measured.success && measured.value !== null);
    const plan = measured.value;
    assert.equal(plan.props, 3);
    assert.deepEqual(
      plan.beats.map(({ prop }) => prop),
      [0, 1, 2, 0, 1, 2],
    );
    const flight: number = Math.sqrt(
      8 * props.height / AutoMovieEngineGravity.STANDARD,
    );
    assert.ok(Math.abs(plan.beat - flight / 1.5) < 1e-12);
    for (const [index, beat] of plan.beats.entries()) {
      assert.notEqual(beat.from, beat.to);
      assert.ok(Math.abs(beat.catch! - beat.release - flight) < 1e-12);
      const next = plan.beats[index + 3];
      if (next !== undefined) assert.ok(beat.catch! < next.release);
    }
    const collision = AutoMovieMotionHumanCustody.measureJuggle(context, {
      ...props,
      pattern: "32",
    });
    assert.ok(!collision.success && collision.errors[0]?.axis === "pattern");
    const low = AutoMovieMotionHumanCustody.measureJuggle(context, {
      ...props,
      height: 0.01,
    });
    assert.ok(
      !low.success && low.errors[0]?.axis === "height" && low.errors[0]?.feasible?.kind === "range",
    );
    const dropped = AutoMovieMotionHumanCustody.measureJuggle(context, {
      ...props,
      drops: [1],
    });
    assert.ok(dropped.success && dropped.value !== null);
    assert.equal(dropped.value.beats[0]?.catch, undefined);
    assert.ok(dropped.value.beats.slice(1).every(({ prop }) => prop !== 0));
    const invalid = AutoMovieMotionHumanCustody.measureJuggle(context, {
      pattern: "32",
      height: -1,
      throws: 4,
      drops: [0, 5],
    });
    assert.ok(!invalid.success);
    assert.deepEqual(invalid.errors.map(({ axis }) => axis), ["pattern", "height", "drops[0]", "drops[1]"]);
  });
});

/**
 * A one-ball pass meets its receiving palm at the planned catch.
 *
 * Scenarios:
 *
 * 1. The sphere follows its launch parabola to a point one radius from the
 *    displayed palm, and the grip changes hands without overlapping.
 */
describe("custody juggle catch", () => {
  test("A one-ball pass meets its receiving palm at the planned catch", async () => {
    const body = await humanFixtureBody("m-average");
    const initial = motionActionContext(body, {});
    const launchPalm = AutoMovieMotionHumanHandFrame.prepareOfPose(
      body, "right", "palm",
    )(initial.entry.pose);
    const radius: number = 0.025;
    const rotation = AutoMovieEngineQuaternion.identity();
    const prop: IAutoMovieMotionHumanProp = {
      subject: "ball",
      points: {},
      frame: {
        position: AutoMovieEngineVector3.add(
          launchPalm.point,
          AutoMovieEngineVector3.scale(launchPalm.normal, radius),
        ),
        rotation,
      },
      shapes: [
        {
          id: "ball",
          kind: "sphere",
          material: "rubber",
          radius,
          transform: { position: { x: 0, y: 0, z: 0 }, rotation },
        },
      ],
    };
    const context = motionActionContext(
      body,
      {},
      {
        props: [prop],
        holds: { right: prop.subject },
      },
    );
    const phases: IAutoMovieMotionHumanPhases<"start" | "end" | "prepare" | "pass"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
      phases: [
        { name: "prepare", length: 1.5, fixed: true },
        { name: "pass", length: 1.2, fixed: true },
      ],
    }));
    const part: IAutoMovieMotionHumanPreparedPart = requireMotionValue(AutoMovieMotionHumanCustody.juggle(context, {
      phases,
      props: [prop.subject],
      pattern: "1",
      height: 0.9,
      throws: 1,
      start: "pass",
    }));
    const launch = part.launches[0]!;
    const catchTime = part.events.find(({ name }) => name === "catch1")!.time;
    const duration: number = catchTime - launch.time;
    const target = AutoMovieEngineVector3.add(
      AutoMovieEngineVector3.add(
        launch.point,
        AutoMovieEngineVector3.scale(launch.velocity, duration),
      ),
      { x: 0, y: -0.5 * AutoMovieEngineGravity.STANDARD * duration ** 2, z: 0 },
    );
    const plan: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
      phases,
      base: AutoMovieMotionHumanBase.entered(context, { phases }),
      parts: [part],
    }));
    const posture = AutoMovieMotionHumanEvaluator.prepareRead(body, plan)(
      catchTime,
      [],
      undefined,
      context.entry.posture,
    );
    const palm = AutoMovieMotionHumanHandFrame.prepareOfPose(body, "left", "palm")(
      AutoMovieMotionHumanPosture.prepareDisplay(body)(posture),
    );
    assert.ok(AutoMovieEngineVector3.distance(
      target,
      AutoMovieEngineVector3.add(palm.point, AutoMovieEngineVector3.scale(palm.normal, radius)),
    ) <= AutoMovieEngineFilmTolerance.SITE);
    assert.equal(part.holds[0]?.side, "left");
    assert.ok(part.contacts[0]!.end < part.contacts[1]!.start);
  });
});

/**
 * A launch ends the hand's grip at the release and records the prop leaving
 * from where the hand shows it, on the parabola that reaches the aim.
 *
 * Scenarios, on an m-average performer holding a ball in the right hand, over
 * a reach with a 0.5 s approach, 0.2 s hold and 0.4 s release. The ball
 * leaves the hand at contact from the entry posture:
 *
 * 1. The part claims no channel; its right hand's grip window on the ball runs
 *    from the start to the release's share.
 * 2. Aimed at a world point 6 m ahead and 1 m up, reached in 0.8 s, the record
 *    leaves at the release second from the ball's displayed point, and its
 *    velocity carries the ball to the target in 0.8 s under gravity: point +
 *    v·t + ½·g·t² = target. With no tolerance it misses by at most the 1 µm
 *    touch default, and the part reports `contact.touch` and the
 *    `custody.release` scatter. With a 0.25 m catching radius it lands within
 *    the radius, off the target, and the same seed gives the same throw.
 * 3. Aimed by a stated velocity, the record carries that velocity unchanged.
 * 4. Aimed at 50 degrees to a point 4 m ahead and 1 m above the release point, the
 *    velocity leaves at 50 degrees and the parabola passes through the point;
 *    at 5 degrees a point 2 m ahead and 3 m up is unreachable and refused.
 * 5. A dribble back into the hand at `end` off a floor at y = 0 with restitution
 *    0.8: the part holds the ball again from the end's share, and the push
 *    falls to the floor, bounces with 0.8 of its landing speed and stands back
 *    at the release height at `end`, with no horizontal speed (the hand is
 *    where it released). The command binds the prop model once for the
 *    rebound. A ball with no restitution is refused.
 * 6. A flight time of 0 is refused on `aim.seconds`; a launch by the left hand,
 *    which holds nothing, is refused.
 *
 * @evidence contracts/development/common.md#meaningful-documentation The scenarios name the grip's end, both aims, the rebound and both refusals.
 * @evidence contracts/development/testing.md#behavioral-verification Builds launch parts through the owner and reads each prepared launch record.
 * @evidence contracts/development/testing.md#independent-expectations The arrival point is computed from the record's point and velocity under standard gravity, 9.80665 m/s² down; the release point is the ball's displayed frame at the entry.
 */
describe("custody launch", () => {
  const STANDARD_GRAVITY: number = 9.80665;

  /*
   * The part's single prepared launch.
   */
  function launched(
    part: IAutoMovieMotionHumanPreparedPart,
  ): IAutoMovieMotionPropLaunch {
    assert.deepEqual(part.launches.length, 1, "one launch");
    return part.launches[0]!;
  }

  /*
   * A ball at the origin.
   */
  function ball(restitution?: number): IAutoMovieMotionHumanProp {
    return {
      subject: "ball",
      frame: {
        position: { x: 0, y: 0, z: 0 },
        rotation: AutoMovieEngineQuaternion.identity(),
      },
      points: {},
      shapes: [],
      affordances: [],
      ...(restitution === undefined
        ? {}
        : { body: { mass: 0.62, centerOfMass: null, restitution } }),
    };
  }

  /*
   * The distance between two points, metres.
   */
  function distance(a: IAutoMovieVector3, b: IAutoMovieVector3): number {
    return Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
  }

  /*
   * A world frame target at a point.
   */
  function world(position: IAutoMovieVector3): IAutoMovieMotionFrameTargetWorld {
    return {
      type: "world",
      transform: { position, rotation: AutoMovieEngineQuaternion.identity() },
    };
  }

  test("A launch ends the hand's grip at the release and records the prop leaving from where the hand shows it, on the parabola that reaches the aim", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const carried: IAutoMovieRigidTransform = {
      position: { x: 0.03, y: 0.02, z: 0.06 },
      rotation: AutoMovieEngineQuaternion.identity(),
    };
    const context: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
      {
        offset: 2,
        props: [ball()],
        holds: { right: "ball" },
        carried: { right: carried },
      },
    );
    const phases: IAutoMovieMotionHumanPhases = requireMotionValue(AutoMovieMotionHumanPhases.of(
      context,
      { approach: 0.5, hold: 0.2, release: 0.4 },
    ));
    const release: number = 0.5;
    const target: IAutoMovieVector3 = { x: 0, y: 1, z: 6 };

    const aimed: IAutoMovieMotionHumanPreparedPart =
      requireMotionValue(AutoMovieMotionHumanCustody.prepareLaunch(context, {
        phases,
        prop: "ball",
        sides: ["right"],
        time: "contact",
        aim: {
          type: "target",
          target: {
            type: "world",
            transform: {
              position: target,
              rotation: AutoMovieEngineQuaternion.identity(),
            },
          },
          duration: 0.8,
        },
      }));
    const window = aimed.contacts[0]!;
    assert.ok(aimed.tracks.length === 0 &&
        aimed.contacts.length === 1 &&
        window.part === "rightHand" &&
        window.kind === "grip" &&
        window.support.kind === "prop" &&
        window.support.subject === "ball" &&
        window.start === 0 &&
        nclose(window.end, release / (0.5 + 0.2 + 0.4), 1e-12), "the right hand's grip window, claiming no channel, ends at the release");
    const record: IAutoMovieMotionPropLaunch = launched(aimed);
    assert.ok(nclose(record.time, release, 1e-12), "release second");
    assert.ok(vclose(
        record.point,
        context.prop("ball").frame(context.entry.time).position,
        1e-6,
      ), "release point");
    const t: number = 0.8;
    const arrival: IAutoMovieVector3 = AutoMovieEngineVector3.add(
      AutoMovieEngineVector3.add(
        record.point,
        AutoMovieEngineVector3.scale(record.velocity, t),
      ),
      { x: 0, y: -0.5 * STANDARD_GRAVITY * t * t, z: 0 },
    );
    // Without a tolerance the arrival may scatter by the touch tolerance, 1 µm.
    assert.ok(distance(arrival, target) <= 1e-6 + 1e-9 &&
        record.aim !== undefined &&
        "duration" in record.aim &&
        record.aim.duration === t &&
        vclose(record.aim.point, arrival, 1e-10), "reaches the target");
    assert.ok(aimed.defaults.some((u) => u.key === "contact.touch") &&
        aimed.variations.some((u) => u.key === "custody.release"), "reports the touch default and the scatter");

    // With a 0.25 m catching radius the arrival lands within it, the same for
    // the same seed, and misses the target by some amount (a skill's scatter).
    const loose = (): IAutoMovieMotionPropLaunch =>
      launched(
        requireMotionValue(AutoMovieMotionHumanCustody.prepareLaunch(context, {
          phases,
          prop: "ball",
          sides: ["right"],
          time: "contact",
          aim: {
            type: "target",
            target: world(target),
            duration: 0.8,
            tolerance: 0.25,
          },
        })),
      );
    const first: IAutoMovieMotionPropLaunch = loose();
    const landing: IAutoMovieVector3 = AutoMovieEngineVector3.add(
      AutoMovieEngineVector3.add(
        first.point,
        AutoMovieEngineVector3.scale(first.velocity, t),
      ),
      { x: 0, y: -0.5 * STANDARD_GRAVITY * t * t, z: 0 },
    );
    const miss: number = distance(landing, target);
    assert.ok(miss <= 0.25 + 1e-9, "within the radius");
    assert.ok(miss > 1e-6, "scattered");
    assert.ok(vclose(loose().velocity, first.velocity, 0), "same seed, same throw");

    const velocity: IAutoMovieVector3 = { x: 0.5, y: 4, z: 7 };
    const stated: IAutoMovieMotionPropLaunch = launched(
      requireMotionValue(AutoMovieMotionHumanCustody.prepareLaunch(context, {
        phases,
        prop: "ball",
        sides: ["right"],
        time: "contact",
        aim: { type: "velocity", velocity },
      })),
    );
    assert.ok(vclose(stated.velocity, velocity), "stated velocity");

    // At 50 degrees to a point 4 m ahead and 1 m above the release point, the
    // parabola passes through it.
    const above: IAutoMovieVector3 = AutoMovieEngineVector3.add(record.point, {
      x: 0,
      y: 1,
      z: 4,
    });
    const angled: IAutoMovieMotionPropLaunch = launched(
      requireMotionValue(AutoMovieMotionHumanCustody.prepareLaunch(context, {
        phases,
        prop: "ball",
        sides: ["right"],
        time: "contact",
        aim: { type: "angle", target: world(above), elevation: 50 },
      })),
    );
    const horizontal: number = Math.hypot(angled.velocity.x, angled.velocity.z);
    assert.ok(nclose(
        Math.atan2(angled.velocity.y, horizontal) * (180 / Math.PI),
        50,
        1e-9,
      ), "release angle");
    const flight: number = 4 / horizontal;
    assert.ok(nclose(
        record.point.y +
          angled.velocity.y * flight -
          0.5 * STANDARD_GRAVITY * flight * flight,
        above.y,
        1e-5,
      ) && nclose(angled.velocity.x, 0, 1e-5), "passes through the target");
    const tooFlat: ReturnType<typeof readMotionFinding> = readMotionFinding(
      AutoMovieMotionHumanCustody.prepareLaunch(context, {
        phases,
        prop: "ball",
        sides: ["right"],
        time: "contact",
        aim: {
          type: "angle",
          target: world(
            AutoMovieEngineVector3.add(record.point, { x: 0, y: 3, z: 2 }),
          ),
          elevation: 5,
        },
      }),
    );
    assert.ok(tooFlat?.kind === "reach" && tooFlat.axis === "aim.elevation", "too flat to reach");

    // A dribble from the entry hand back into it at `end`, off a floor at y = 0
    // that returns 0.8 of the vertical speed.
    const bouncing: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
      {
        offset: 2,
        props: [ball(0.8)],
        holds: { right: "ball" },
        carried: { right: carried },
      },
    );
    let propBindings: number = 0;
    let entryReads: number = 0;
    const dribble: IAutoMovieMotionHumanPreparedPart =
      requireMotionValue(AutoMovieMotionHumanCustody.prepareLaunch(
        {
          ...bouncing,
          prop(subject: string): IAutoMovieMotionHumanPropReader {
            ++propBindings;
            const reader: IAutoMovieMotionHumanPropReader = bouncing.prop(subject);
            return {
              ...reader,
              frame(time: number): IAutoMovieRigidTransform {
                ++entryReads;
                return reader.frame(time);
              },
            };
          },
        },
        {
          phases,
          prop: "ball",
          sides: ["right"],
          time: "contact",
          aim: {
            type: "rebound",
            time: "end",
            surface: world({ x: 0, y: 0, z: 0 }),
          },
        },
      ));
    assert.ok(entryReads > 0 && propBindings <= entryReads + 1, "the rebound binds the prop model at most once beyond the displayed frame reads");
    const hold = dribble.holds[0]!;
    assert.ok(dribble.holds.length === 1 &&
        hold.side === "right" &&
        hold.prop === "ball" &&
        hold.start === 1, "held again at the end");
    const pushed: IAutoMovieMotionPropLaunch = launched(dribble);
    const T: number = 0.2 + 0.4;
    // The bounce second, the root of y0 + v t - g t^2 / 2 = 0 for the push.
    const g: number = STANDARD_GRAVITY;
    const y0: number = pushed.point.y;
    const v: number = pushed.velocity.y;
    const t1: number = (v + Math.sqrt(v * v + 2 * g * y0)) / g;
    const up: number = -0.8 * (v - g * t1);
    const rest: number = T - t1;
    assert.ok(t1 > 0 &&
        t1 < T &&
        nclose(up * rest - 0.5 * g * rest * rest, y0, 1e-9) &&
        vclose(
          { x: pushed.velocity.x, y: 0, z: pushed.velocity.z },
          { x: 0, y: 0, z: 0 },
          1e-12,
        ), "bounces back to the hand");
    const noBounce: ReturnType<typeof AutoMovieMotionHumanCustody.prepareLaunch> =
      AutoMovieMotionHumanCustody.prepareLaunch(context, {
        phases,
        prop: "ball",
        sides: ["right"],
        time: "contact",
        aim: { type: "rebound", time: "end" },
      });
    assert.ok(!noBounce.success && noBounce.errors[0]?.kind === "affordance" && noBounce.errors[0].path === "prop", "no restitution");
    const noTime: ReturnType<typeof AutoMovieMotionHumanCustody.prepareLaunch> =
      AutoMovieMotionHumanCustody.prepareLaunch(context, {
        phases,
        prop: "ball",
        sides: ["right"],
        time: "contact",
        aim: {
          type: "target",
          target: {
            type: "world",
            transform: {
              position: target,
              rotation: AutoMovieEngineQuaternion.identity(),
            },
          },
          duration: 0,
        },
      });
    assert.ok(!noTime.success && noTime.errors[0]?.kind === "parameter" && noTime.errors[0].path === "aim.seconds", "no flight time");
    const noHold: ReturnType<typeof AutoMovieMotionHumanCustody.prepareLaunch> =
      AutoMovieMotionHumanCustody.prepareLaunch(context, {
        phases,
        prop: "ball",
        sides: ["left"],
        time: "contact",
        aim: { type: "velocity", velocity },
      });
    assert.ok(!noHold.success && noHold.errors[0]?.kind === "affordance" && noHold.errors[0].path === "prop", "left holds nothing");
  });
});

/**
 * A held path recruits the same first viable recourse as an empty hand.
 *
 * Scenarios:
 *
 * 1. The first key is below standing reach. An empty ladder refuses it.
 * 2. The lower rung closes that key and the root returns by the upright
 *    instant while the lead hand keeps its prop.
 */
describe("custody move recourse", () => {
  test("A held path recruits the same first viable recourse as an empty hand", async () => {
    const body = await humanFixtureBody("m-average");
    const standing = motionActionContext(body, {});
    const bones = body.poseResolution.resolveMap(standing.entry.pose);
    const shoulder = bones[AutoMovieEngineBoneIndex.rightUpperArm]!.worldPosition;
    const grip = AutoMovieMotionHumanHandFrame.prepareOfPose(body, "right", "grip")(
      standing.entry.pose,
    );
    const neutral: IAutoMovieRigidTransform = {
      position: grip.point,
      rotation: bones[AutoMovieEngineBoneIndex.rightHand]!.worldRotation,
    };
    const prop: IAutoMovieMotionHumanProp = {
      subject: "load",
      frame: neutral,
      points: {},
      shapes: [],
      affordances: [],
    };
    const context = motionActionContext(
      body,
      {},
      {
        props: [prop],
        holds: { right: prop.subject },
      },
    );
    const phases: IAutoMovieMotionHumanPhases<"start" | "end" | "approach" | "low" | "raised"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
      phases: [
        { name: "approach", length: 2, fixed: true },
        { name: "low", length: 2, fixed: true },
        { name: "raised", length: 1, fixed: true },
      ],
    }));
    const low: IAutoMovieRigidTransform = {
      position: { x: shoulder.x, y: shoulder.y - 0.85, z: shoulder.z + 0.3 },
      rotation: neutral.rotation,
    };
    const props = {
      phases,
      lead: "right",
      prop: prop.subject,
      frame: {
        type: "world",
        transform: {
          position: { x: 0, y: 0, z: 0 },
          rotation: AutoMovieEngineQuaternion.identity(),
        },
      },
      path: [
        { time: "low", pose: low },
        { time: "raised", pose: neutral },
      ],
      upright: "raised",
    } as const;
    const refused: ReturnType<typeof readMotionFinding> = readMotionFinding(
      AutoMovieMotionHumanCustody.move(context, { ...props, recourse: [] }),
    );
    assert.equal(refused?.kind, "reach");
    const part: Extract<ReturnType<typeof AutoMovieMotionHumanCustody.move>, { success: true }>["value"] = requireMotionValue(AutoMovieMotionHumanCustody.move(context, {
      ...props,
      recourse: ["lower"],
    }));
    const motion: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
      phases,
      base: AutoMovieMotionHumanBase.entered(context, { phases }),
      parts: [part],
    }));
    const read = AutoMovieMotionHumanEvaluator.prepareRead(body, motion);
    const dropped = read(phases.time("low"), [], ["root"], context.entry.posture);
    const returned = read(
      phases.time("raised"),
      [],
      ["root"],
      context.entry.posture,
    );
    assert.ok(dropped.root.y < context.entry.posture.root.y - 0.1);
    assert.ok(Math.abs(returned.root.y - context.entry.posture.root.y) < 0.001);
    assert.equal(part.holds[0]?.prop, prop.subject);
  });
});

/**
 * A loaded pace keeps the unloaded metabolic rate.
 *
 * Scenarios:
 *
 * 1. Zero load keeps the stated speed exactly.
 * 2. On level ground, adding half the performer's mass reduces a 2 m/s walk
 *    to the positive rate root. A very heavy load refuses on the load axis.
 */
describe("custody pace", () => {
  test("A loaded pace keeps the unloaded metabolic rate", async () => {
    const body = await humanFixtureBody("m-average");
    const context = motionActionContext(body, {});
    const speed: number = 2;
    assert.deepEqual(
      AutoMovieMotionHumanCustody.pace(context, { load: 0, speed }),
      {
        success: true,
        value: { speed, share: 1 },
      },
    );
    const packed = AutoMovieMotionHumanCustody.pace(context, {
      load: body.profile.mass / 2,
      speed,
    });
    assert.ok(packed.success);
    assert.ok(Math.abs(packed.value.speed - Math.sqrt(7 / 3)) < 1e-10);
    const overweight = AutoMovieMotionHumanCustody.pace(context, {
      load: 5 * body.profile.mass,
      speed,
    });
    assert.ok(!overweight.success && overweight.errors[0]?.axis === "load");
  });
});

/**
 * A placed prop stays in its hand until the requested release.
 *
 * Scenarios:
 *
 * 1. Set a held prop against the chest at contact. With no later release named,
 *    wear starts when the contact begins and the grip ends there.
 * 2. Keep the prop held until release, then start wear on the same instant the
 *    grip ends. The hand's return uses the remaining time.
 * 3. Refuse a release named earlier than arrival.
 */
describe("custody place hold", () => {
  test("A placed prop stays in its hand until the requested release", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const prop: IAutoMovieMotionHumanProp = {
      subject: "garment",
      frame: {
        position: { x: 0, y: 0, z: 0 },
        rotation: AutoMovieEngineQuaternion.identity(),
      },
      points: {},
      shapes: [],
    };
    const context: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
      {
        props: [prop],
        holds: { right: prop.subject },
        carried: { right: prop.frame },
      },
    );
    const phases: IAutoMovieMotionHumanPhases = requireMotionValue(AutoMovieMotionHumanPhases.of(
      context,
      { approach: 0.6, hold: 0.5, release: 0.4 },
    ));
    const chest: IAutoMovieMotionFrameTargetLink = {
      type: "link",
      link: "chest",
    };
    const parts = (
      holdEnd?: IAutoMovieMotionHumanPhases.Instant,
    ): ReturnType<typeof AutoMovieMotionHumanCustody.place> =>
      AutoMovieMotionHumanCustody.place(context, {
        phases,
        prop: prop.subject,
        side: "right",
        target: {
          type: "wear",
          on: chest,
          offset: requireMotionValue(AutoMovieMotionHumanFrame.prepareRelative(context, {
            target: {
              type: "world",
              transform: {
                position: { x: -0.28, y: 1.03, z: 0.22 },
                rotation: AutoMovieEngineQuaternion.identity(),
              },
            },
            in: chest,
          })(0)),
        },
        start: "start",
        time: "contact",
        end: "end",
        setback: 0,
        ...(holdEnd === undefined ? {} : { holdEnd }),
      });

    function handoff(
      part: IAutoMovieMotionHumanPreparedPart,
      when: IAutoMovieMotionHumanPhases.Instant,
    ): void {
      const share: number = phases.time(when) / phases.end;
      const grip = part.contacts.find(
        (contact) => contact.kind === "grip" && contact.part === "rightHand",
      );
      const [wear] = part.wears;
      assert.ok(grip !== undefined &&
          nclose(grip.end, share) &&
          wear?.prop === prop.subject &&
          nclose(wear.start, share) &&
          wear.bone === "chest", `grip ends and chest wear starts at ${when}`);
    }
    handoff(requireMotionValue(parts()), "contact");
    handoff(requireMotionValue(parts("release")), "release");
    assert.equal(readMotionFinding(parts("approach")).kind,
      "parameter", "a release before contact fails");
  });
});

/**
 * Seat a held box by its bottom site, then release and open the hand.
 *
 * Scenarios:
 *
 * 1. Seat the box on a horizontal support with the authored heading. Read its
 *    bottom from the displayed wrist at arrival, dwell and release.
 * 2. The grip holds through the dwell. The finger opens only after arrival
 *    and the later release instant. Re-read the arrival after opening.
 * 3. Refuse a negative attitude bound and a release before arrival.
 *
 */
describe("custody place rest", () => {
  test("Seat a held box by its bottom site, then release and open the hand", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const standing: IAutoMovieMotionHumanPosture = motionActionContext(
      body,
      {},
    ).entry.posture;
    const posture: IAutoMovieMotionHumanPosture = {
      ...standing,
      joints: {
        ...standing.joints,
        rightUpperArm: [35, 22, 0],
        rightLowerArm: [75, 0, 0],
        rightIndexProximal: [60, 0, 0],
      },
    };
    const pose: ReturnType<typeof AutoMovieMotionHumanPosture.prepareDisplay> =
      AutoMovieMotionHumanPosture.prepareDisplay(body);
    const handOf: ReturnType<typeof body.poseResolution.prepareBones> =
      body.poseResolution.prepareBones(["rightHand"]);
    const hand: IAutoMovieResolvedBone =
      handOf.map(pose(posture))[AutoMovieEngineBoneIndex.rightHand]!;
    const atEntry: IAutoMovieRigidTransform = {
      position: hand.worldPosition,
      rotation: hand.worldRotation,
    };
    const heading: IAutoMovieRigidTransform["rotation"] =
      AutoMovieEngineQuaternion.prepareAxisAngle({ x: 0, y: 1, z: 0 })(30);
    const carried: IAutoMovieRigidTransform = {
      position: { x: 0.025, y: -0.01, z: 0.015 },
      rotation: AutoMovieEngineQuaternion.multiply(
        AutoMovieEngineQuaternion.inverse(atEntry.rotation),
        heading,
      ),
    };
    const origin: IAutoMovieVector3 =
      AutoMovieEngineRigidTransform.prepareCompose(atEntry)(carried).position;
    const halfHeight: number = 0.02;
    const bottom: IAutoMovieVector3 = { x: 0, y: -halfHeight, z: 0 };
    const support: IAutoMovieVector3 = {
      ...origin,
      y: origin.y - halfHeight - 0.015,
    };
    const box: IAutoMovieMotionHumanProp = {
      subject: "box",
      frame: { position: origin, rotation: heading },
      points: {},
      affordances: [
        {
          id: "bottom",
          kind: "surface",
          frame: {
            translation: bottom,
            rotation: AutoMovieEngineQuaternion.identity(),
            scale: { x: 1, y: 1, z: 1 },
          },
          extent: null,
        },
      ],
      shapes: [
        {
          kind: "box",
          id: "body",
          material: "wood",
          transform: {
            position: { x: 0, y: 0, z: 0 },
            rotation: AutoMovieEngineQuaternion.identity(),
          },
          halfExtents: { x: 0.025, y: halfHeight, z: 0.025 },
        },
      ],
    };
    const context: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
      {
        posture,
        props: [box],
        holds: { right: box.subject },
        carried: { right: carried },
      },
    );
    const phases: IAutoMovieMotionHumanPhases = requireMotionValue(AutoMovieMotionHumanPhases.of(
      context,
      { approach: 0.6, hold: 0.3, release: 0.4 },
    ));
    const placement: IAutoMovieMotionHumanCustody.IPlace = {
      phases,
      prop: box.subject,
      side: "right",
      via: "bottom",
      target: {
        type: "rest",
        on: { type: "world", transform: { position: support, rotation: heading } },
      },
      freedom: { type: "fixed" },
      setback: 0.02,
      start: "start",
      time: "contact",
      holdEnd: "release",
      end: "end",
    };
    const part: IAutoMovieMotionHumanPreparedPart =
      requireMotionValue(AutoMovieMotionHumanCustody.place(context, placement));
    const motion: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(
      context,
      {
        phases,
        base: AutoMovieMotionHumanBase.entered(context, { phases }),
        parts: [part],
      },
    ));
    const contact: number = phases.time("contact");
    const release: number = phases.time("release");
    const finger = part.tracks.find(
      (track) => track.type === "joint" && track.bone === "rightIndexProximal",
    );
    const grip = part.contacts.find(
      (window) => window.kind === "grip" && window.part === "rightHand",
    );
    assert.ok(grip !== undefined && finger !== undefined &&
        nclose(grip.end * phases.end, release) &&
        nclose(finger.start, release) && release > contact, "the grip ends and the opening track starts at release after contact");

    const read: ReturnType<typeof AutoMovieMotionHumanEvaluator.prepareRead> =
      AutoMovieMotionHumanEvaluator.prepareRead(body, motion);
    const opened: IAutoMovieMotionHumanPosture = read(
      release + (phases.end - release) / 4,
      [],
      undefined,
      posture,
    );
    assert.ok(opened.joints.rightIndexProximal![0] <
        read(contact, [], undefined, posture).joints.rightIndexProximal![0], "the index opens after release");
    for (const time of [contact, (contact + release) / 2, release, contact]) {
      const shown: IAutoMovieResolvedBone = handOf.map(
        pose(read(time, [], undefined, posture)),
      )[AutoMovieEngineBoneIndex.rightHand]!;
      const displayed: IAutoMovieRigidTransform =
        AutoMovieEngineRigidTransform.prepareCompose({
          position: shown.worldPosition,
          rotation: shown.worldRotation,
        })(carried);
      const base: IAutoMovieVector3 = AutoMovieEngineVector3.add(
        displayed.position,
        AutoMovieEngineQuaternion.rotateVector(displayed.rotation, bottom),
      );
      assert.ok(AutoMovieEngineVector3.distance(base, support) <= AutoMovieEngineFilmTolerance.SITE &&
          (AutoMovieEngineQuaternion.angle(displayed.rotation, heading) * 180) /
            Math.PI <= AutoMovieEngineFilmTolerance.SITE_ATTITUDE, `the box bottom is seated within the film bounds at ${time} s`);
    }
    const badAttitude: ReturnType<typeof readMotionFinding> = readMotionFinding(
      AutoMovieMotionHumanCustody.place(context, { ...placement, attitude: -1 }),
    );
    assert.ok(badAttitude?.kind === "parameter" && badAttitude.axis === "attitude", "the attitude bound must be nonnegative");
    const earlyRelease: ReturnType<typeof readMotionFinding> = readMotionFinding(
      AutoMovieMotionHumanCustody.place(context, {
        ...placement,
        holdEnd: "start",
      }),
    );
    assert.ok(earlyRelease?.kind === "parameter" && earlyRelease.axis === "stages", "a release before arrival is refused");
  });
});

/**
 * Measure a carrier's force, direction of lean and staging pace.
 *
 * Scenarios:
 *
 * 1. Equal stated and weight-derived forces give equal effort. A higher
 *    force increases lean and lowers the power-limited pace.
 * 2. Pulling reverses the lean. Zero force yields zero lean.
 * 3. A force just above the traction limit and an unknown handle refuse.
 */
describe("custody push", () => {
  async function measurePush(): Promise<void> {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const prop: IAutoMovieMotionHumanProp = drivenCarrierFixture(body);
    const context: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
      {
        props: [prop],
      },
    );
    const gravity: number = AutoMovieEngineGravity.STANDARD;
    const force: number = gravity * (20 + 30) * 0.2;
    const props: IAutoMovieMotionHumanCustody.IMeasurePush = {
      carrier: prop.subject,
      handles: [{ side: "right", site: "right" }],
      direction: "push",
      resistance: { type: "force", newtons: force },
    };
    const direct = AutoMovieMotionHumanCustody.measurePush(context, props);
    const withWeight = AutoMovieMotionHumanCustody.measurePush(context, {
      ...props,
      resistance: { type: "weight", load: 30, coefficient: 0.2 },
    });
    const lowerForce = AutoMovieMotionHumanCustody.measurePush(context, {
      ...props,
      resistance: { type: "force", newtons: force / 2 },
    });
    const pull = AutoMovieMotionHumanCustody.measurePush(context, {
      ...props,
      direction: "pull",
    });
    const noLoad = AutoMovieMotionHumanCustody.measurePush(context, {
      ...props,
      resistance: { type: "force", newtons: 0 },
    });
    if (!direct.success || !withWeight.success || !lowerForce.success || !pull.success || !noLoad.success)
      throw new Error("the fixture's moderate handle loads must be admitted");
    const stated = direct.value;
    const weighted = withWeight.value;
    const lighter = lowerForce.value;
    const pulled = pull.value;
    const unloaded = noLoad.value;
    assert.ok(stated && weighted && lighter && pulled && unloaded);
    const floor: number =
      Math.min(context.entry.feet.left.ankle.y, context.entry.feet.right.ankle.y) -
      body.measure.ankleHeight;
    const lever: number =
      body.measure.hipHeight * Math.tan((stated.lean * Math.PI) / 180);
    assert.ok(nclose(
        force * (prop.frame.position.y - floor),
        body.massModel.mass * gravity * lever,
      ), "the handle and body moments balance");
    assert.ok(nclose(weighted.newtons, force), "the loaded carrier's weight times the resistance coefficient");
    assert.ok(nclose(weighted.lean, stated.lean) && nclose(weighted.speed, stated.speed), "same force, same lean and speed");
    assert.ok(stated.lean > lighter.lean && lighter.lean > 0, "more resistance asks more lean");
    assert.ok(stated.speed < lighter.speed, "more resistance reduces pace");
    assert.ok(nclose(stated.speed, (7 * gravity * 3) / (3.6 * force)), "7 kg-force at 3 km/h supplies the staging power");
    assert.ok(nclose(pulled.lean, -stated.lean), "lean changes sign on a pull");
    assert.ok(nclose(unloaded.lean, 0), "zero force gives zero lean");
    const drag = { ...props, direction: "drag" } as const;
    const forwardHandle = AutoMovieMotionHumanCustody.measurePush(context, drag);
    assertFailure(forwardHandle, "affordance", "handles[0].site");
    const rear = motionActionContext(body, {}, {
      props: [{
        ...prop,
        frame: {
          ...prop.frame,
          position: { ...prop.frame.position, z: -prop.frame.position.z },
        },
      }],
    });
    const dragged = AutoMovieMotionHumanCustody.measurePush(rear, drag);
    assert.ok(dragged.success && dragged.value !== null && nclose(dragged.value.lean, stated.lean));

    const maximum: number = 0.6 * body.massModel.mass * gravity;
    const limit = AutoMovieMotionHumanCustody.measurePush(context, {
      ...props,
      resistance: { type: "force", newtons: maximum },
    });
    const slip = AutoMovieMotionHumanCustody.measurePush(context, {
      ...props,
      resistance: { type: "force", newtons: maximum + 0.01 },
    });
    assert.ok(limit.success, "traction limit is inclusive");
    assertFailure(slip, "parameter", "resistance");
    assertFailure(
      AutoMovieMotionHumanCustody.measurePush(context, {
        ...props,
        handles: [{ side: "right", site: "missing" }],
      }),
      "affordance",
      "handles[0].site",
    );
    const independent = AutoMovieMotionHumanCustody.measurePush(context, {
      ...props,
      handles: [{ side: "right", site: "unknown-right" }, { side: "left", site: "unknown-left" }],
      resistance: { type: "weight", load: -1, coefficient: -1 },
    });
    assert.ok(!independent.success);
    assert.deepEqual(independent.errors.map(({ axis }) => axis), [
      "handles[0].site", "handles[1].site", "resistance.load", "resistance.coefficient",
    ]);
    assert.ok(independent.errors.every(({ location }) => location?.filmTime === context.offset));
  }

  /**
   * Both displayed grips follow the handle arcs of a turning carrier.
   *
   * Scenarios:
   *
   * 1. Supply the carrier frame at travel start, midpoint and stop to the public
   *    evaluator. The displayed grasp points stay on the two rigid handles.
   * 2. Re-read the midpoint after the other instants. The grasp points replay.
   * 3. A stop preceding the start refuses before arm fitting.
   * 4. With a set at the act's start, each hand stands where the entry holds
   *    it at the set and grips its handle from the contact through the stop.
   * 5. A set after the start refuses on `set` before arm fitting.
   */
  async function push(): Promise<void> {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const prop: IAutoMovieMotionHumanProp = drivenCarrierFixture(body);
    const context: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
      {
        props: [prop],
      },
    );
    const phases: IAutoMovieMotionHumanPhases = requireMotionValue(AutoMovieMotionHumanPhases.of(
      context,
      { approach: 0.4, hold: 1, release: 0.2 },
    ));
    const base: IAutoMovieMotionHumanPreparedPart =
      AutoMovieMotionHumanBase.entered(context, { phases });
    const over: IAutoMovieMotionHumanActionContext =
      AutoMovieMotionHumanAuthoring.over(context, [base]);
    const yaw: (degrees: number) => IAutoMovieRigidTransform["rotation"] =
      AutoMovieEngineQuaternion.prepareAxisAngle({ x: 0, y: 1, z: 0 });
    function frame(share: number): IAutoMovieRigidTransform {
      return {
        position: {
          x: share * 0.025,
          y: prop.frame.position.y,
          z: 0.36 + share * 0.035,
        },
        rotation: yaw(10 * share),
      };
    }
    const props: IAutoMovieMotionHumanCustody.IPush = {
      phases,
      carrier: prop.subject,
      handles: [
        { side: "left", site: "left" },
        { side: "right", site: "right" },
      ],
      direction: "push",
      resistance: { type: "force", newtons: 0 },
      start: "contact",
      end: "release",
      release: "end",
      path: [
        { time: "contact", pose: frame(0) },
        { time: "release", pose: frame(1) },
      ],
    };
    const part: IAutoMovieMotionHumanPreparedPart =
      requireMotionValue(AutoMovieMotionHumanCustody.push(over, props));
    const motion: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(
      context,
      { phases, base, parts: [part] },
    ));
    const from: number = phases.time("contact");
    const stop: number = phases.time("release");
    const middle: number = (from + stop) / 2;
    const poseOf: (
      posture: IAutoMovieMotionHumanPosture,
    ) => IAutoMoviePose = AutoMovieMotionHumanPosture.prepareDisplay(body);
    const zero: IAutoMovieVector3 = { x: 0, y: 0, z: 0 };
    const held = props.handles.map(({ side, site }) => ({
      side,
      point: prop.affordances!.find(({ id }) => id === site)!.frame.translation,
      offset: requireMotionValue(requireMotionValue(AutoMovieMotionHumanGrip.prepareAt(context, {
        side,
        target: { type: "site", entity: prop.subject, site },
      }))(0)).goal.contact!,
    }));
    /** The displayed bones of a prepared push at a second, the carrier at a frame. */
    function prepareBones(
      prepared: IAutoMovieMotionHumanPrepared,
    ): (t: number, transform: IAutoMovieRigidTransform) => IAutoMovieResolvedBones {
      const read: ReturnType<typeof AutoMovieMotionHumanEvaluator.prepareRead> =
        AutoMovieMotionHumanEvaluator.prepareRead(body, prepared);
      return (t, transform) => {
        const inputs: IAutoMovieMotionFrameSample[] = prepared.inputs.map(() => ({
          transform,
          velocity: zero,
          angularVelocity: zero,
          acceleration: zero,
        }));
        return body.poseResolution.resolveMap(
          poseOf(read(t, inputs, undefined, context.entry.posture)),
        );
      };
    }
    /** The displayed grasp points of a prepared push at a second. */
    function prepareDisplayed(
      prepared: IAutoMovieMotionHumanPrepared,
    ): (t: number, transform: IAutoMovieRigidTransform) => IAutoMovieVector3[] {
      const bonesAt = prepareBones(prepared);
      return (t, transform) => {
        const bones: IAutoMovieResolvedBones = bonesAt(t, transform);
        return held.map(({ side, offset }): IAutoMovieVector3 => {
          const hand = bones[AutoMovieEngineBoneIndex[`${side}Hand`]]!;
          return AutoMovieEngineVector3.add(
            hand.worldPosition,
            AutoMovieEngineQuaternion.rotateVector(hand.worldRotation, offset),
          );
        });
      };
    }
    /** Each grasp point on its handle at the travel's start, middle and stop. */
    function gripsHandles(
      displayed: (t: number, transform: IAutoMovieRigidTransform) => IAutoMovieVector3[],
      label: string,
    ): void {
      for (const [t, share] of [
        [from, 0],
        [stop, 1],
        [middle, 0.5],
      ] as const) {
        const at: IAutoMovieRigidTransform = frame(share);
        const actual: IAutoMovieVector3[] = displayed(t, at);
        const expected = AutoMovieEngineRigidTransform.preparePoint(at);
        for (const [i, { side, point }] of held.entries()) {
          const residual: number = error(actual[i]!, expected(point));
          const limit: number = AutoMovieEngineFilmTolerance.SITE;
          assert.ok(residual <= limit, `${label}: ${side} grip on its turning handle at ${t} s (gap ${residual} m, limit ${limit} m)`);
        }
      }
    }
    const displayed = prepareDisplayed(motion);
    const first: IAutoMovieVector3[] = displayed(middle, frame(0.5));
    gripsHandles(displayed, "entered on the handles");
    for (const [i, point] of displayed(middle, frame(0.5)).entries())
      assert.ok(error(point, first[i]!) < 1e-9, "the midpoint grip replays");

    const refused: IAutoMovieMotionError = readMotionFinding(
      AutoMovieMotionHumanCustody.push(over, { ...props, end: "start" }),
    );
    assert.ok(refused?.axis === "end", "reversed travel refuses on end");

    // A set at the act's start: the hands leave where the entry holds them.
    const setting: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(
      context,
      {
        phases,
        base,
        parts: [requireMotionValue(AutoMovieMotionHumanCustody.push(over, { ...props, set: "start" }))],
      },
    ));
    const entered: IAutoMovieResolvedBones = body.poseResolution.resolveMap(
      context.entry.pose,
    );
    const atSet: IAutoMovieResolvedBones = prepareBones(setting)(
      phases.time("start"),
      frame(0),
    );
    for (const { side } of held) {
      const index: number = AutoMovieEngineBoneIndex[`${side}Hand`];
      const gap: number = error(
        atSet[index]!.worldPosition,
        entered[index]!.worldPosition,
      );
      assert.ok(gap <= AutoMovieEngineFilmTolerance.SITE, `the ${side} hand stands where it entered at the set (gap ${gap} m)`);
    }
    gripsHandles(prepareDisplayed(setting), "set from the entry");

    const late: IAutoMovieMotionError = readMotionFinding(
      AutoMovieMotionHumanCustody.push(over, { ...props, set: "release" }),
    );
    assert.ok(late?.kind === "parameter" && late.axis === "set", "a set after the start refuses on set");
  }

  /** Check the two machine-readable fields of a failed measure. */
  function assertFailure(
    result: IAutoMovieResult<unknown, IAutoMovieMotionError>,
    kind: IAutoMovieMotionError["kind"],
    axis: string,
  ): void {
    assert.ok(!result.success &&
      result.errors.some((error) => error.kind === kind && error.axis === axis), `refuses with ${kind} on ${axis}`);
  }

  /** A displayed point's distance from a known material point. */
  function error(a: IAutoMovieVector3, b: IAutoMovieVector3): number {
    return AutoMovieEngineVector3.length(AutoMovieEngineVector3.subtract(a, b));
  }

  test("Measure a carrier's force, direction of lean and staging pace", async () => {
    await measurePush();
    await push();
  });

  test("retain handle and load errors when the carrier is missing", async (): Promise<void> => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const context: IAutoMovieMotionHumanActionContext = motionActionContext(body, {}, { offset: 3 });
    const result: ReturnType<typeof AutoMovieMotionHumanCustody.measurePush> =
      AutoMovieMotionHumanCustody.measurePush(context, {
        direction: "push",
        carrier: "cart",
        handles: [],
        resistance: { type: "weight", load: -1, coefficient: -1 },
      });
    assert.ok(!result.success);
    assert.equal(result.value, null);
    assert.deepEqual(result.errors.map((error: IAutoMovieMotionError): string => error.axis), [
      "handles", "prop", "resistance.load", "resistance.coefficient",
    ]);
    for (const error of result.errors) assert.equal(error.location?.filmTime, 3);
  });

  /**
   * The carrier's handle stops at its joint limit. The negative load remains
   * independently invalid even when the handle cannot be placed.
   */
  test("Retain the handle joint findings alongside an independent load error", async (): Promise<void> => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const prop: IAutoMovieMotionHumanProp = drivenCarrierFixture(body);
    const context: IAutoMovieMotionHumanActionContext = motionActionContext(body, {}, { props: [prop] });
    const carrier: IAutoMovieMotionHumanPropReader = context.prop(prop.subject);
    const blocked: IAutoMovieMotionError = {
      domain: "motion", performer: context.subject, act: "push", instance: 1,
      kind: "affordance", severity: "error", axis: "handle.joint", path: "handle.joint",
      value: "right", expected: "a movable joint", feasible: null,
      reason: "the handle has reached its joint limit",
      fix: "open the handle before applying the load",
      location: { filmTime: context.offset },
    };
    const warning: IAutoMovieMotionError = {
      ...blocked, severity: "warning", reason: "the handle is near its joint limit",
    };
    const checked: IAutoMovieMotionHumanPropReader = {
      ...carrier,
      prepareSite: (id: string): ReturnType<NonNullable<IAutoMovieMotionHumanPropReader["prepareSite"]>> =>
        (film: number): IAutoMovieResult<IAutoMovieRigidTransform, IAutoMovieMotionError, null> => {
          assert.equal(id, "right");
          assert.equal(film, context.offset);
          return { success: false, value: null, errors: [blocked], warnings: [warning] };
        },
    };
    const joint: ReturnType<typeof AutoMovieMotionHumanCustody.measurePush> =
      AutoMovieMotionHumanCustody.measurePush({
        ...context, prop: (): IAutoMovieMotionHumanPropReader => checked,
      }, {
        carrier: prop.subject,
        handles: [{ side: "right", site: "right" }],
        direction: "push",
        resistance: { type: "weight", load: -1, coefficient: 0.2 },
      });
    assert.ok(!joint.success);
    assert.equal(joint.value, null);
    assert.equal(joint.errors[0], blocked);
    assert.equal(joint.errors[1]?.axis, "resistance.load");
    assert.equal(joint.warnings?.length, 1);
    assert.equal(joint.warnings?.[0], warning);
  });
});

/**
 * Each custody command refuses, before it plans any motion, a prop its hand
 * does not hold and a request its own rules exclude, with the kind and axis its
 * documentation names.
 *
 * Scenarios, on an m-average performer holding a cup in the right hand, over
 * a reach's phases (approach 0.6 s, hold 0.5 s, release 0.4 s):
 *
 * 1. `place` by the left hand, which holds nothing, is refused `affordance` on
 *    `prop`.
 * 2. `place` to rest with a bond is refused `parameter` on `bond`: only a worn
 *    prop keeps a tie.
 * 3. `give` by the left hand is refused `affordance` on `prop`.
 * 4. `give` whose release falls 0.05 s after the meeting's contact, less than the
 *    `handover.overlap` default, is refused `parameter` on `phases`.
 * 5. `give` on a meeting this performer plays no role in is refused `participant`
 *    on `meeting`.
 * 6. `move` with no key is refused `parameter` on `path`.
 *
 * @evidence contracts/development/common.md#meaningful-documentation One scenario per documented refusal reachable before motion is planned.
 * @evidence contracts/development/testing.md#behavioral-verification Calls each owner member and reads the refusal's kind and axis.
 * @evidence contracts/development/testing.md#independent-expectations The overlap case puts the release 0.05 s after the contact, below the 0.1 s overlap the defaults state; the kinds and axes are the JSDoc's.
 */
describe("custody refusal", () => {
  /*
   * A hand-over meeting whose giver role is played by `giver`, its contact at
   * `at` seconds.
   */
  function meeting(
    giver: string,
    at: number,
  ): IAutoMovieMotionHumanMeeting.IShared {
    const frame: IAutoMovieRigidTransform = {
      position: { x: 0, y: 1, z: 0.45 },
      rotation: AutoMovieEngineQuaternion.identity(),
    };
    return {
      meeting: {
        kind: "handover",
        frame: { origin: { x: 0, y: 0, z: 0.45 }, yaw: 0 },
        contacts: { giver: frame.position },
        instants: { ready: at, stroke: at, relax: at + 0.5 },
        roles: [{ name: "giver", subject: giver }],
        solid: true,
      },
      frames: { giver: frame },
      time: at,
    };
  }

  /*
   * A cup at the origin.
   */
  function cup(): IAutoMovieMotionHumanProp {
    return {
      subject: "cup",
      frame: {
        position: { x: 0, y: 0, z: 0 },
        rotation: AutoMovieEngineQuaternion.identity(),
      },
      points: {},
      shapes: [],
      affordances: [],
    };
  }

  test("Each custody command refuses, before it plans any motion, a prop its hand does not hold and a request its own rules exclude, with the kind and axis its documentation names", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const carried: IAutoMovieRigidTransform = {
      position: { x: 0.02, y: 0.03, z: 0.05 },
      rotation: AutoMovieEngineQuaternion.identity(),
    };
    const context: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
      { props: [cup()], holds: { right: "cup" }, carried: { right: carried } },
    );
    const phases: IAutoMovieMotionHumanPhases = requireMotionValue(AutoMovieMotionHumanPhases.of(
      context,
      { approach: 0.6, hold: 0.5, release: 0.4 },
    ));
    const rest = {
      type: "rest" as const,
      on: {
        type: "world" as const,
        transform: {
          position: { x: 0, y: 0.9, z: 0.4 },
          rotation: AutoMovieEngineQuaternion.identity(),
        },
      },
    };

    const wrongHand: ReturnType<typeof readMotionFinding> = readMotionFinding(AutoMovieMotionHumanCustody.place(context, {
        phases,
        prop: "cup",
        side: "left",
        target: rest,
        start: "start",
        time: "contact",
        end: "end",
    }));
    assert.deepEqual([wrongHand.kind, wrongHand.axis], ["affordance", "prop"]);
    const restBond: ReturnType<typeof readMotionFinding> = readMotionFinding(
      AutoMovieMotionHumanCustody.place(context, {
        phases,
        prop: "cup",
        side: "right",
        target: rest,
        bond: { to: { type: "link", link: "leftHand" }, length: 0.3 },
        start: "start",
        time: "contact",
        end: "end",
      }),
    );
    assert.deepEqual([restBond.kind, restBond.axis], ["parameter", "bond"]);
    const wrongSide: ReturnType<typeof readMotionFinding> = readMotionFinding(AutoMovieMotionHumanCustody.give(context, {
        phases,
        side: "left",
        meeting: meeting("a", phases.time("contact")),
    }));
    assert.deepEqual([wrongSide.kind, wrongSide.axis], ["affordance", "prop"], "give left");
    const shortOverlap: ReturnType<typeof readMotionFinding> = readMotionFinding(AutoMovieMotionHumanCustody.give(context, {
        phases,
        side: "right",
        meeting: meeting("a", phases.time("release") - 0.05),
    }));
    assert.deepEqual([shortOverlap.kind, shortOverlap.axis], ["parameter", "phases"], "give before the overlap");
    const missingRole: ReturnType<typeof readMotionFinding> = readMotionFinding(AutoMovieMotionHumanCustody.give(context, {
        phases,
        side: "right",
        meeting: meeting("someone else", phases.time("contact")),
    }));
    assert.deepEqual([missingRole.kind, missingRole.axis], ["participant", "meeting"], "give without a role");
    const emptyPath: ReturnType<typeof readMotionFinding> = readMotionFinding(
      AutoMovieMotionHumanCustody.move(context, {
        phases,
        prop: "cup",
        path: [],
        frame: { type: "root" },
        lead: "right",
      }),
    );
    assert.deepEqual([emptyPath.kind, emptyPath.axis], ["parameter", "path"]);
  });
});

/**
 * Regrip refuses invalid windows, turns, sites and receiving hands.
 *
 * Scenarios:
 *
 * 1. A 170-degree twist exceeds the forearm's arc. A window from release to
 *    contact runs backward.
 * 2. A shift cannot use another entity's site.
 * 3. A pass cannot use the site already in the giving hand, close its grip at
 *    the action's end, or use a receiving hand that holds a cup.
 *
 * @evidence contracts/development/common.md#meaningful-documentation The scenarios name the turn, window, site and receiving hand refusals.
 * @evidence contracts/development/testing.md#behavioral-verification Calls regrip with each invalid input and checks its typed refusal.
 * @evidence contracts/development/testing.md#independent-expectations The held site is the socket's hand-local point minus the key's fixed origin. The backward and late windows use the authored phase boundaries.
 */
describe("custody regrip", () => {
  /*
   * A key: its `axis` site 0.1 m along its +Z, with the key's own axes.
   */
  function key(
    bow: IAutoMovieVector3 = { x: 0, y: 0, z: 0 },
  ): IAutoMovieMotionHumanProp {
    return {
      subject: "key",
      frame: {
        position: { x: 0, y: 0, z: 0 },
        rotation: AutoMovieEngineQuaternion.identity(),
      },
      points: {},
      shapes: [],
      affordances: [
        testAffordance("axis", "handle", { x: 0, y: 0, z: 0.1 }),
        testAffordance("bow", "handle", bow),
      ],
    };
  }

  test("Regrip refuses invalid windows, turns, sites and receiving hands", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const carried: IAutoMovieRigidTransform = {
      position: { x: 0, y: 0.02, z: 0.03 },
      rotation: AutoMovieEngineQuaternion.identity(),
    };
    const context: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
      {
        props: [key()],
        holds: { right: "key" },
        carried: { right: carried },
      },
    );
    const phases: IAutoMovieMotionHumanPhases = requireMotionValue(AutoMovieMotionHumanPhases.of(
      context,
      { approach: 0.4, hold: 0.6, release: 0.4 },
    ));
    const pastArc: ReturnType<typeof readMotionFinding> = readMotionFinding(
      AutoMovieMotionHumanCustody.regrip(context, {
        phases,
        prop: "key",
        side: "right",
        move: { type: "twist", axis: "axis", angle: 170 },
        start: "contact",
        end: "release",
      }),
    );
    assert.deepEqual([pastArc.kind, pastArc.axis], ["reach", "move.angle"]);
    const backward: ReturnType<typeof readMotionFinding> = readMotionFinding(
      AutoMovieMotionHumanCustody.regrip(context, {
        phases,
        prop: "key",
        side: "right",
        move: { type: "twist", axis: "axis", angle: 30 },
        start: "release",
        end: "contact",
      }),
    );
    assert.deepEqual([backward.kind, backward.axis], ["parameter", "to"]);
    const otherSite: ReturnType<typeof readMotionFinding> = readMotionFinding(
      AutoMovieMotionHumanCustody.regrip(context, {
        phases,
        prop: "key",
        side: "right",
        move: {
          type: "shift",
          site: { type: "site", entity: "lock", site: "bow" },
        },
        start: "contact",
        end: "release",
      }),
    );
    assert.deepEqual([otherSite.kind, otherSite.axis], ["affordance", "move.site"]);
    const bow: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(
      body.surfaces.sockets.gripRight.point,
      carried.position,
    );
    const gripped: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
      {
        props: [key(bow)],
        holds: { right: "key" },
        carried: { right: carried },
      },
    );
    const heldSite: ReturnType<typeof readMotionFinding> = readMotionFinding(AutoMovieMotionHumanCustody.regrip(gripped, {
        phases,
        prop: "key",
        side: "right",
        move: { type: "pass", site: { type: "site", site: "bow" } },
        start: "contact",
        end: "release",
    }));
    assert.deepEqual([heldSite.kind, heldSite.axis], ["affordance", "move.site"], "pass by the held site");
    const atTail: ReturnType<typeof readMotionFinding> = readMotionFinding(AutoMovieMotionHumanCustody.regrip(context, {
        phases,
        prop: "key",
        side: "right",
        move: { type: "pass", site: { type: "site", site: "axis" } },
        start: "contact",
        end: "end",
    }));
    assert.deepEqual([atTail.kind, atTail.axis], ["parameter", "to"], "pass outlasting the act");
    const busy: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
      {
        props: [key(), { ...key(), subject: "cup" }],
        holds: { right: "key", left: "cup" },
        carried: { right: carried, left: carried },
      },
    );
    const occupied: ReturnType<typeof readMotionFinding> = readMotionFinding(AutoMovieMotionHumanCustody.regrip(busy, {
        phases,
        prop: "key",
        side: "right",
        move: { type: "pass", site: { type: "site", site: "axis" } },
        start: "contact",
        end: "release",
    }));
    assert.deepEqual([occupied.kind, occupied.axis], ["affordance", "side"], "pass to a busy hand");
  });
});

/**
 * Exercise fixed-world sharing with each supported holder arrangement.
 *
 * Scenarios:
 *
 * 1. Two hands share a moving rigid bar through its last owned instant.
 * 2. Two performers exchange custody at the giver's release.
 * 3. An existing grip stays seated on an upright shared path.
 */
describe("custody share", () => {
  /** Sample a shared load on the independently placed base between its keys. */
  async function checkMovingRoot(): Promise<void> {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const half: number = body.measure.shoulderHalfWidth;
    const prop: IAutoMovieMotionHumanProp = bar(body, half, -half);
    const rate: number = 0.09;
    const chain: AutoMovieMotionHumanChain = AutoMovieMotionHumanChain.subject("carrier")
      .play({
        name: "root-relative-load",
        params: {},
        template: (context): IAutoMovieMotionHumanPrepared => {
          const authored: IAutoMovieMotionHumanCustody.IShare = spec(context, prop, [
            { side: "left", site: "left", start: "start" },
            { side: "right", site: "right", start: "start" },
          ]);
          const root: IAutoMovieRigidTransform = requireMotionValue(AutoMovieMotionHumanFrame.prepareAt(
            context, { target: { type: "root" } },
          )(0));
          const convert: (world: IAutoMovieRigidTransform) => IAutoMovieRigidTransform =
            AutoMovieEngineRigidTransform.prepareRelative(root);
          const end: number = authored.phases.end;
          const base: IAutoMovieMotionHumanPreparedPart = preparedMotion.of([{
            type: "root",
            start: 0,
            end,
            position: {
              times: [0, end],
              width: 3,
              degree: 1,
              coefficients: [root.position.x, rate, root.position.y, 0, root.position.z, 0],
            },
            rotation: {
              times: [0, end],
              width: 3,
              degree: 0,
              coefficients: [0, 0, 0],
              origins: [root.rotation.x, root.rotation.y, root.rotation.z, root.rotation.w],
            },
          }]);
          const world = AutoMovieEngineRigidTransform.prepareCompose(prop.frame);
          const sharing: IAutoMovieMotionHumanPreparedPart = requireMotionValue(AutoMovieMotionHumanCustody.share(
            AutoMovieMotionHumanAuthoring.over(context, [base]),
            {
              ...authored,
              frame: { type: "root" },
              path: authored.path.map(({ time, pose }) => ({ time, pose: convert(world(pose)) })),
            },
          ));
          return requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
            phases: authored.phases,
            base,
            parts: [sharing],
          }));
        },
      });
    const take: AutoMovieMotionHumanPerformance = new AutoMovieMotionHumanPerformance(
      {
        seed: "root-relative-load",
        performers: [
          {
            subject: "carrier",
            body,
            at: ZERO,
            yaw: 0,
            proficiency: { type: "level", level: "trained" },
          },
        ],
        props: [prop],
        composition: chain.node,
      },
    );
    const shown = take.prop(prop.subject);
    for (const t of [0.14, 0.83, 0.36, 1.13, 0.14]) {
      const local: IAutoMovieRigidTransform = expectedCourse(prop, t / 1.4);
      assertFrame(shown(t), {
        ...local,
        position: AutoMovieEngineVector3.add(local.position, {
          x: rate * t,
          y: 0,
          z: 0,
        }),
      });
    }
  }

  /**
   * Both hands meet the sites of a rigid bar following a stop-to-stop course.
   *
   * Scenarios:
   *
   * 1. Read the sole prop track at both keys and at uneven interior seconds.
   *    Its origin and attitude take the independently computed quintic share.
   * 2. The public evaluator displays both grasp points on their moving sites,
   *    including the non-polynomial arcs caused by the changing orientation.
   * 3. Replay the same second after other samples and compare both wrists.
   * 4. Reject adjacent errors in the path, windows, site, entry hold or reach.
   */
  async function checkTwoHands(): Promise<void> {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const half: number = body.measure.shoulderHalfWidth;
    const prop: IAutoMovieMotionHumanProp = bar(body, half, -half);
    const context: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
      { props: [prop] },
    );
    const props: IAutoMovieMotionHumanCustody.IShare = spec(context, prop, [
      { side: "left", site: "left", start: "start" },
      { side: "right", site: "right", start: "start", end: "end" },
    ]);
    const { part, motion }: ISharePlan = plan(context, props);
    const course: IAutoMovieMotionHumanPreparedProp = onlyCourse(motion);
    const show: ReadGrip = prepareGrips(context, prop, motion);
    const before: IAutoMovieVector3 = show(
      "right",
      0.49,
      readCourse(course, 0.49),
    );
    const end: number = props.phases.end;
    assertFrame(readCourse(course, end), expectedCourse(prop, 1));
    for (const t of [end - 1e-9, 0.13, 0, 1.07, 0.49]) {
      const actual: IAutoMovieRigidTransform = readCourse(course, t);
      const expected: IAutoMovieRigidTransform = expectedCourse(
        prop,
        t / props.phases.end,
      );
      assertFrame(actual, expected);
      for (const side of ["left", "right"] as const)
        assertPoint(
          `${side} hand on the turning bar at ${t} s`,
          show(side, t, actual),
          expectedSite(prop, side, expected),
          AutoMovieEngineFilmTolerance.SITE,
        );
    }
    assertPoint(
      "out-of-order reads replay the right grip",
      show("right", 0.49, readCourse(course, 0.49)),
      before,
      1e-10,
    );
    assert.ok(part.holds.length === 1 && part.holds[0]!.side === "left", "only the left grip continues");
    assert.ok(part.claims.length === 2, "both grips claim their slots");
    refuseAdjacent(context, props);
  }

  /**
   * A two-person transfer keeps one course and continuous rigid site spacing.
   *
   * Scenarios:
   *
   * 1. The giver holds from the start, the receiver joins at contact, and the
   *    giver releases while the receiver keeps holding.
   * 2. Both motions read the same prop throughout the overlap. The rigid
   *    separation between the two material grip points survives the turn.
   * 3. The writer is unique, and a gap or new claim on a busy hand is refused.
   */
  async function checkTwoPeople(): Promise<void> {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const half: number = body.measure.shoulderHalfWidth;
    const separation: number = 0.68;
    const prop: IAutoMovieMotionHumanProp = bar(body, half, separation - half);
    const a: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
      {
        subject: "giver",
        props: [prop],
      },
    );
    const b: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
      {
        subject: "receiver",
        at: { x: separation, y: 0, z: 0 },
        props: [prop],
      },
    );
    const holders: readonly IAutoMovieMotionHumanCustody.IHolder[] = [
      {
        subject: a.subject,
        side: "left",
        site: "left",
        start: "start",
        end: "release",
      },
      { subject: b.subject, side: "right", site: "right", start: "contact" },
    ];
    const first: IAutoMovieMotionHumanCustody.IShare = spec(a, prop, holders);
    const giver: ISharePlan = plan(a, first);
    const receiver: ISharePlan = plan(b, spec(b, prop, holders));
    const course: IAutoMovieMotionHumanPreparedProp = onlyCourse(giver.motion);
    assert.ok(receiver.motion.tracks.every((track): boolean => track.type !== "prop"), "the receiving act has no duplicate prop writer");
    assert.ok(giver.part.holds.length === 0 && receiver.part.holds[0]?.side === "right", "only the receiving hand leaves a hold");
    const joins: number = first.phases.time("contact");
    const leaves: number = first.phases.time("release");
    const showLeft: ReadGrip = prepareGrips(a, prop, giver.motion);
    const showRight: ReadGrip = prepareGrips(b, prop, receiver.motion);
    const distance: number = separation - 2 * half;
    for (const t of [
      1.34,
      0.47,
      joins,
      0.11,
      leaves - 1e-9,
      leaves + 1e-9,
      0.47,
    ]) {
      const frame: IAutoMovieRigidTransform = readCourse(course, t);
      const expected: IAutoMovieRigidTransform = expectedCourse(
        prop,
        t / first.phases.end,
      );
      assertFrame(frame, expected);
      const left: IAutoMovieVector3 | undefined = t < leaves
        ? showLeft("left", t, frame)
        : undefined;
      const right: IAutoMovieVector3 | undefined = t >= joins
        ? showRight("right", t, frame)
        : undefined;
      if (left !== undefined)
        assertPoint(`giver at ${t} s`, left, expectedSite(prop, "left", expected), AutoMovieEngineFilmTolerance.SITE);
      if (right !== undefined)
        assertPoint(`receiver at ${t} s`, right, expectedSite(prop, "right", expected), AutoMovieEngineFilmTolerance.SITE);
      if (left !== undefined && right !== undefined)
        assert.ok(Math.abs(gap(left, right) - distance) <= 2 * AutoMovieEngineFilmTolerance.SITE, "the displayed grips keep the bar's rigid span");
    }
    const after: number = leaves + 1e-9;
    const stillGuided: IAutoMovieRigidTransform = expectedCourse(
      prop,
      after / first.phases.end,
    );
    const released: number = gap(
      showLeft("left", after, stillGuided),
      expectedSite(prop, "left", stillGuided),
    );
    assert.ok(released > AutoMovieEngineFilmTolerance.SITE, `the giver's released hand leaves its target (gap ${released} m, limit ${AutoMovieEngineFilmTolerance.SITE} m)`);
    nearRefusal(
      a,
      {
        ...first,
        holders: [
          { ...holders[0]!, end: "contact" },
          { ...holders[1]!, start: "release" },
        ],
      },
      "parameter",
      "holders",
    );
    nearRefusal(
      a,
      {
        ...first,
        holders: [{ side: "left", site: "left", start: "start" }, holders[1]!],
      },
      "parameter",
      "holders[0].subject",
    );
    nearRefusal(
      { ...b, entry: { ...b.entry, holds: { right: "another prop" } } },
      spec(b, prop, holders),
      "affordance",
      "holders[1].site",
    );
  }

  /**
   * Continue an entry grip on a load whose course removes an authored tilt.
   *
   * Scenarios:
   *
   * 1. Start from the displayed grip of the preceding plan. Offsetting all
   *    key rotations by a world tilt and requesting upright preserves the
   *    original yaw course and the entry grip.
   * 2. Moving the entry key sideways beyond the contact bound is refused.
   */
  async function checkUprightEntry(): Promise<void> {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const half: number = body.measure.shoulderHalfWidth;
    const prop: IAutoMovieMotionHumanProp = bar(body, half, -half);
    const context: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
      {
        props: [prop],
      },
    );
    const original: IAutoMovieMotionHumanCustody.IShare = spec(context, prop, [
      { side: "right", site: "right", start: "start" },
    ]);
    const motion: IAutoMovieMotionHumanPrepared = plan(context, original).motion;
    const read: ReturnType<typeof AutoMovieMotionHumanEvaluator.prepareRead> =
      AutoMovieMotionHumanEvaluator.prepareRead(body, motion);
    const posture: IAutoMovieMotionHumanPosture = read(
      0,
      motion.inputs.map((): IAutoMovieMotionFrameSample => sample(prop.frame)),
      undefined,
      context.entry.posture,
    );
    const entered: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
      {
        posture,
        props: [prop],
        holds: { right: prop.subject },
      },
    );
    const tilt: IAutoMovieQuaternion =
      AutoMovieEngineQuaternion.prepareAxisAngle({ x: 1, y: 0, z: 0 })(23);
    const props: IAutoMovieMotionHumanCustody.IShare = {
      ...original,
      holders: [{ side: "right", site: "right" }],
      orientation: "upright",
      path: original.path.map(
        (key: IAutoMovieMotionHumanCustody.IKey): IAutoMovieMotionHumanCustody.IKey => ({
          ...key,
          pose: {
            ...key.pose,
            rotation: AutoMovieEngineQuaternion.multiply(tilt, key.pose.rotation),
          },
        }),
      ),
    };
    const next: ISharePlan = plan(entered, props);
    assert.ok(next.part.holds[0]?.side === "right" && next.part.holds[0].start === 0, "the entry grip continues on the right");
    const course: IAutoMovieMotionHumanPreparedProp = onlyCourse(next.motion);
    const show: ReadGrip = prepareGrips(entered, prop, next.motion);
    assertFrame(readCourse(course, props.phases.end), expectedCourse(prop, 1));
    for (const t of [props.phases.end - 1e-9, 0.31 * props.phases.end, 0]) {
      const share: number = t / props.phases.end;
      const actual: IAutoMovieRigidTransform = readCourse(course, t);
      const expected: IAutoMovieRigidTransform = expectedCourse(prop, share);
      assertFrame(actual, expected);
      assertPoint(
        "entry hand stays attached as the load turns",
        show("right", t, actual),
        expectedSite(prop, "right", expected),
        AutoMovieEngineFilmTolerance.SITE,
      );
    }
    nearRefusal(
      entered,
      {
        ...props,
        path: [
          {
            time: "start",
            pose: { ...props.path[0]!.pose, position: { x: 0.02, y: 0, z: 0 } },
          },
          props.path[1]!,
        ],
      },
      "parameter",
      "path[0].pose",
    );
  }

  interface ISharePlan {
    part: IAutoMovieMotionHumanPreparedPart;
    motion: IAutoMovieMotionHumanPrepared;
  }

  function plan(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanCustody.IShare,
  ): ISharePlan {
    const base: IAutoMovieMotionHumanPreparedPart =
      AutoMovieMotionHumanBase.entered(context, { phases: props.phases });
    const part: IAutoMovieMotionHumanPreparedPart = requireMotionValue(AutoMovieMotionHumanCustody.share(
      AutoMovieMotionHumanAuthoring.over(context, [base]),
      props,
    ));
    return {
      part,
      motion: requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
        phases: props.phases,
        base,
        parts: [part],
      })),
    };
  }

  function spec(
    context: IAutoMovieMotionHumanActionContext,
    prop: IAutoMovieMotionHumanProp,
    holders: readonly IAutoMovieMotionHumanCustody.IHolder[],
  ): IAutoMovieMotionHumanCustody.IShare {
    return {
      phases: requireMotionValue(AutoMovieMotionHumanPhases.of(context, { approach: 0.2, hold: 1, release: 0.2 })),
      prop: prop.subject,
      // A translated frame takes the authored endpoints into the world once.
      frame: { type: "world", transform: {
        position: { x: 0, y: prop.frame.position.y, z: 0.36 },
        rotation: IDENTITY,
      } },
      path: [
        { time: "start", pose: { position: ZERO, rotation: IDENTITY } },
        { time: "end", pose: {
          position: { x: 0.02, y: 0.015, z: 0.035 },
          rotation: AutoMovieEngineQuaternion.prepareAxisAngle({ x: 0, y: 1, z: 0 })(TURN),
        } },
      ],
      holders,
      recourse: [],
    };
  }

  function refuseAdjacent(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanCustody.IShare,
  ): void {
    const [first, second]: readonly IAutoMovieMotionHumanCustody.IHolder[] = props.holders;
    nearRefusal(context, { ...props, path: [] }, "parameter", "path");
    nearRefusal(
      context,
      { ...props, path: [...props.path].reverse() },
      "parameter",
      "path[1].time",
    );
    nearRefusal(
      context,
      { ...props, holders: [{ ...first!, end: "start" }, second!] },
      "parameter",
      "holders[0].end",
    );
    nearRefusal(
      context,
      { ...props, holders: [first!, { ...second!, side: first!.side }] },
      "parameter",
      "holders[1].start",
    );
    nearRefusal(
      context,
      { ...props, holders: [first!, { ...second!, site: "absent" }] },
      "affordance",
      "holders[1].site",
    );
    nearRefusal(
      context,
      { ...props, holders: [{ side: "left", site: "left" }, second!] },
      "affordance",
      "holders[0].site",
    );
    nearRefusal(
      context,
      {
        ...props,
        path: [
          props.path[0]!,
          {
            time: "end",
            pose: { position: { x: 0, y: 0, z: 2 }, rotation: IDENTITY },
          },
        ],
      },
      "reach",
      "holders[0].keys[1].",
    );
  }

  function nearRefusal(
    context: IAutoMovieMotionHumanActionContext,
    props: IAutoMovieMotionHumanCustody.IShare,
    kind: HumanMotionAbort["kind"],
    axis: string,
  ): void {
    const refusal: IAutoMovieMotionError = readMotionFinding(
      AutoMovieMotionHumanCustody.share(context, props),
    );
    assert.ok(refusal?.kind === kind && (axis.endsWith(".") ? refusal.axis.startsWith(axis) : refusal.axis === axis), `${kind} refusal on ${axis}`);
  }

  function onlyCourse(motion: IAutoMovieMotionHumanPrepared): IAutoMovieMotionHumanPreparedProp {
    const tracks: IAutoMovieMotionHumanPreparedProp[] = motion.tracks.filter(
      (track): track is IAutoMovieMotionHumanPreparedProp => track.type === "prop",
    );
    assert.deepEqual(1, tracks.length, "one prop course");
    return tracks[0]!;
  }

  type ReadGrip = (side: AutoMovieHumanSide, t: number, frame: IAutoMovieRigidTransform) => IAutoMovieVector3;

  /** Observe the hands' material grip points from the displayed wrist bones. */
  function prepareGrips(
    context: IAutoMovieMotionHumanActionContext,
    prop: IAutoMovieMotionHumanProp,
    motion: IAutoMovieMotionHumanPrepared,
  ): ReadGrip {
    const body: IAutoMovieMotionHumanBody = context.body;
    const read: ReturnType<typeof AutoMovieMotionHumanEvaluator.prepareRead> =
      AutoMovieMotionHumanEvaluator.prepareRead(body, motion);
    const show: ReturnType<typeof motionActionContext.prepareDisplay> =
      motionActionContext.prepareDisplay(body);
    const points: Record<AutoMovieHumanSide, IAutoMovieVector3> = {
      left: requireMotionValue(requireMotionValue(AutoMovieMotionHumanGrip.prepareAt(context, {
        side: "left", target: { type: "site", entity: prop.subject, site: "left" },
      }))(0)).goal.contact!,
      right: requireMotionValue(requireMotionValue(AutoMovieMotionHumanGrip.prepareAt(context, {
        side: "right", target: { type: "site", entity: prop.subject, site: "right" },
      }))(0)).goal.contact!,
    };
    return (side: AutoMovieHumanSide, t: number, frame: IAutoMovieRigidTransform): IAutoMovieVector3 => {
      const inputs: IAutoMovieMotionFrameSample[] = motion.inputs.map(
        (): IAutoMovieMotionFrameSample => sample(frame),
      );
      const wrist: IAutoMovieResolvedBone = show(
        read(t, inputs, undefined, context.entry.posture),
      )
        .bones[AutoMovieEngineBoneIndex[`${side}Hand`]]!;
      return AutoMovieEngineRigidTransform.preparePoint({
        position: wrist.worldPosition,
        rotation: wrist.worldRotation,
      })(points[side]);
    };
  }

  function sample(transform: IAutoMovieRigidTransform): IAutoMovieMotionFrameSample {
    return {
      transform,
      velocity: ZERO,
      angularVelocity: ZERO,
      acceleration: ZERO,
    };
  }

  /** Decode the public data for this two-key path, with one polynomial per axis. */
  function readCourse(
    course: IAutoMovieMotionHumanPreparedProp,
    t: number,
  ): IAutoMovieRigidTransform {
    function vector(curve: IAutoMovieMotionHumanPreparedCurve): IAutoMovieVector3 {
      const elapsed: number = t - curve.times[0]!;
      function component(axis: number): number {
        let sum: number = 0;
        for (let power: number = curve.degree; power >= 0; --power)
          sum = elapsed * sum + curve.coefficients[axis * (curve.degree + 1) + power]!;
        return sum;
      }
      return { x: component(0), y: component(1), z: component(2) };
    }
    const log: IAutoMovieVector3 = vector(course.rotation);
    const length: number = Math.hypot(log.x, log.y, log.z);
    const f: number = length === 0 ? 0.5 : Math.sin(length / 2) / length;
    const [x, y, z, w]: readonly number[] = course.rotation.origins!;
    return {
      position: vector(course.position),
      rotation: AutoMovieEngineQuaternion.multiply(
        { x: x!, y: y!, z: z!, w: w! },
        { x: f * log.x, y: f * log.y, z: f * log.z, w: Math.cos(length / 2) },
      ),
    };
  }

  /** The analytic minimum-jerk share and signed yaw of the authored path. */
  function expectedCourse(
    prop: IAutoMovieMotionHumanProp,
    u: number,
  ): IAutoMovieRigidTransform {
    const s: number = 10 * u ** 3 - 15 * u ** 4 + 6 * u ** 5;
    const halfYaw: number = (s * TURN * Math.PI) / 360;
    return {
      position: {
        x: 0.02 * s,
        y: prop.frame.position.y + 0.015 * s,
        z: 0.36 + 0.035 * s,
      },
      rotation: { x: 0, y: Math.sin(halfYaw), z: 0, w: Math.cos(halfYaw) },
    };
  }

  function expectedSite(
    prop: IAutoMovieMotionHumanProp,
    id: string,
    frame: IAutoMovieRigidTransform,
  ): IAutoMovieVector3 {
    const x: number = prop.affordances!.find(
      (site: IAutoMovieAffordance): boolean => site.id === id,
    )!.frame.translation.x;
    const { y, w }: IAutoMovieQuaternion = frame.rotation;
    return {
      x: frame.position.x + x * (1 - 2 * y * y),
      y: frame.position.y,
      z: frame.position.z - x * 2 * w * y,
    };
  }

  function assertFrame(actual: IAutoMovieRigidTransform, expected: IAutoMovieRigidTransform): void {
    assertPoint(
      "prop origin follows the quintic course",
      actual.position,
      expected.position,
      1e-8,
    );
    assert.ok(AutoMovieEngineQuaternion.angle(actual.rotation, expected.rotation) <= 1e-6, "prop yaw follows the signed quintic arc");
  }

  function assertPoint(label: string, actual: IAutoMovieVector3, expected: IAutoMovieVector3, tolerance: number): void {
    const residual: number = gap(actual, expected);
    assert.ok(residual <= tolerance, `${label} (gap ${residual} m, limit ${tolerance} m)`);
  }

  function gap(a: IAutoMovieVector3, b: IAutoMovieVector3): number {
    return Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
  }

  /** A rigid transverse bar, with each named grip in front of its shoulder. */
  function bar(
    body: IAutoMovieMotionHumanBody,
    left: number,
    right: number,
  ): IAutoMovieMotionHumanProp {
    const diameter: number = 0.036;
    const affordances: IAutoMovieAffordance[] = (["left", "right"] as const).map(
      (side: AutoMovieHumanSide): IAutoMovieAffordance => ({
        id: side,
        kind: "bar",
        aperture: diameter,
        symmetry: "round",
        extent: null,
        frame: {
          translation: { x: side === "left" ? left : right, y: 0, z: 0 },
          rotation: side === "left" ? { x: 0, y: 1, z: 0, w: 0 } : IDENTITY,
          scale: { x: 1, y: 1, z: 1 },
        },
      }),
    );
    return {
      subject: "bar",
      frame: {
        position: {
          x: 0,
          y: (body.measure.waistHeight + body.measure.shoulderHeight) / 2,
          z: 0.36,
        },
        rotation: IDENTITY,
      },
      body: { mass: 3, centerOfMass: null },
      affordances,
      points: {},
      shapes: [
        {
          id: "bar",
          kind: "capsule",
          material: "steel",
          radius: diameter / 2,
          halfLength: Math.abs(left - right) / 2 + 0.12,
          transform: {
            position: { x: (left + right) / 2, y: 0, z: 0 },
            rotation: AutoMovieEngineQuaternion.prepareAxisAngle({ x: 0, y: 0, z: 1 })(
              90,
            ),
          },
        },
      ],
    };
  }

  const TURN: number = 14;

  test("Exercise fixed-world sharing with each supported holder arrangement", async () => {
    await checkTwoHands();
    await checkTwoPeople();
    await checkUprightEntry();
    await checkMovingRoot();
  });
});

/**
 * Keep a stationary, two-handed shared grip seated through composition.
 *
 * Scenarios:
 * 1. The displayed wrists keep the requested attitudes and both named material
 *    points while the first course owns the prop.
 * 2. The next action receives those same grips and can continue sharing.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Names the stationary grip and the action boundary that must preserve it.
 * @evidence contracts/development/testing.md#behavioral-verification Uses public Performance playback and passes the next action's actual entry to Custody.share.
 * @evidence contracts/development/testing.md#independent-expectations Places each handle directly from the staged prop frame and reads the wrist's grip geometry and the film tolerances.
 */
describe("custody share composed grip", () => {
  test("Keep a stationary, two-handed shared grip seated through composition", async () => {
    const body = await humanFixtureBody("m-average");
    const wearer = await humanFixtureBody("f-small");
    const crown: IAutoMovieRigidTransform = requireMotionValue(AutoMovieMotionHumanFrame.prepareAt(
      motionActionContext(wearer, {}, { at: { x: 0, y: -0.1, z: 0.4 } }),
      { target: { type: "site", site: "crown" } },
    )(0));
    const prop = wardrobeTemplatePlanFixtures.stagedWardrobeNeckLoop(crown);
    const subject: string = "dresser";
    const opening = motionActionContext(body, {}, { subject, props: [prop] });
    const grips = (["left", "right"] as const).map((side) => {
      const site: string = side === "left" ? "holdLeft" : "holdRight";
      const { goal }: IAutoMovieMotionHumanGrip.IHeld = requireMotionValue(requireMotionValue(AutoMovieMotionHumanGrip.prepareAt(opening, {
        side, target: { type: "site", entity: prop.subject, site },
      }))(0));
      return {
        side, site, goal,
        material: AutoMovieEngineRigidTransform.preparePoint(prop.frame)(
          prop.affordances!.find(({ id }) => id === site)!.frame.translation,
        ),
      };
    });
    const errors: string[] = [];
    function check(
      wrist: IAutoMovieRigidTransform,
      { side, goal, material }: (typeof grips)[number],
      sample: string,
    ): void {
      const centre: number = AutoMovieEngineVector3.distance(
        wrist.position,
        goal.point,
      );
      const angular: number =
        (AutoMovieEngineQuaternion.angle(wrist.rotation, goal.rotation!) * 180) / Math.PI;
      const contact: number = AutoMovieEngineVector3.distance(
        AutoMovieEngineRigidTransform.preparePoint(wrist)(goal.contact!),
        material,
      );
      if (
        centre > AutoMovieEngineFilmTolerance.SITE ||
        angular > AutoMovieEngineFilmTolerance.SITE_ATTITUDE ||
        contact > AutoMovieEngineFilmTolerance.SITE
      )
        errors.push(
          `${sample} ${side}: centre ${centre} m, angle ${angular} degrees, contact ${contact} m`,
        );
    }
    function course(
      context: IAutoMovieMotionHumanActionContext,
      entry: boolean,
    ): IAutoMovieMotionHumanPrepared {
      const phases: IAutoMovieMotionHumanPhases<"start" | "end" | "hold"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
        phases: [{ name: "hold", length: 1, fixed: true, event: false }],
      }));
      const base = AutoMovieMotionHumanBase.entered(context, { phases });
      if (entry)
        for (const grip of grips)
          check(
            requireMotionValue(AutoMovieMotionHumanFrame.prepareAt(context, {
              target: { type: "link", link: `${grip.side}Hand` },
            })(0)),
            grip,
            "entry",
          );
      const part: IAutoMovieMotionHumanPreparedPart = requireMotionValue(AutoMovieMotionHumanCustody.share(
        AutoMovieMotionHumanAuthoring.over(context, [base]),
        {
          phases,
          prop: prop.subject,
          frame: {
            type: "world",
            transform: { position: ZERO, rotation: IDENTITY },
          },
          holders: grips.map(({ side, site }) => ({
            side,
            site,
            ...(entry ? {} : { start: "start" as const }),
          })),
          path: [{ time: "start", pose: prop.frame }],
        },
      ));
      return requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
        phases,
        base,
        parts: [part],
      }));
    }
    const film = new AutoMovieMotionHumanPerformance({
      seed: "stationary two-handed ribbon",
      performers: [{
        subject, body, at: ZERO, yaw: 0, proficiency: { type: "level", level: "trained" },
      }],
      props: [prop],
      composition: AutoMovieMotionHumanChain.subject(subject)
        .play({ name: "hold-ribbon", params: {}, template: (context) => course(context, false) })
        .play({ name: "continue-ribbon", params: {}, template: (context) => course(context, true) })
        .node,
    });
    const read = film.bones(subject);
    const frame = film.prop(prop.subject);
    for (const time of [0, 0.5, 0.99, 1.25]) {
      const { position, rotation } = frame(time);
      assert.ok(AutoMovieEngineVector3.distance(position, prop.frame.position) <= AutoMovieEngineFilmTolerance.SITE &&
          (AutoMovieEngineQuaternion.angle(rotation, prop.frame.rotation) * 180) / Math.PI <=
            AutoMovieEngineFilmTolerance.SITE_ATTITUDE, "the independently driven prop stays at its authored frame");
      const displayed = read(time);
      for (const grip of grips) {
        const bone = displayed[AutoMovieEngineBoneIndex[`${grip.side}Hand`]]!;
        check(
          AutoMovieEngineRigidTransform.bone(bone),
          grip,
          `playback at ${time} s`,
        );
      }
    }
    assert.ok(errors.length === 0, errors.join("\n") || "both displayed grips remain seated through the action boundary");
  });
});

/**
 * A strike starts a loose prop at its displayed frame on the action clock.
 *
 * Scenarios:
 * 1. A stated velocity starts exactly one flight and adds no grip or support.
 * 2. A timed aim reaches the target from the rotated sphere centre. An angle
 *    aim starts at 45 degrees and reaches a point at the centre's height.
 * 3. A fixed or held prop, a zero flight time and an unreachable angle refuse.
 * 4. The displayed toe reflects the normal component of an incoming flight
 *    and retains its tangential velocity.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Names the launch instant, aim variants and refusal scenarios.
 * @evidence contracts/development/testing.md#behavioral-verification Calls the public custody command with an in-memory prop and fixed phases.
 * @evidence contracts/development/testing.md#independent-expectations Uses the authored prop frame and the closed projectile parabola under 9.80665 m/s² gravity.
 */
describe("custody strike", () => {
  /** Position reached after uniform vertical acceleration over `t` seconds. */
  function arrival(
    from: IAutoMovieVector3,
    velocity: IAutoMovieVector3,
    t: number,
  ): IAutoMovieVector3 {
    return {
      x: from.x + velocity.x * t,
      y: from.y + velocity.y * t - 0.5 * 9.80665 * t * t,
      z: from.z + velocity.z * t,
    };
  }

  test("A strike starts a loose prop at its displayed frame on the action clock", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const frame: IAutoMovieRigidTransform = {
      position: { x: 1, y: 0.4, z: 0.6 },
      rotation: AutoMovieEngineQuaternion.prepareAxisAngle({ x: 0, y: 1, z: 0 })(
        90,
      ),
    };
    const ball: IAutoMovieMotionHumanProp = {
      subject: "ball",
      frame,
      points: {},
      shapes: [
        {
          id: "ball",
          kind: "sphere",
          material: "rubber",
          radius: 0.1,
          transform: {
            position: { x: 0, y: 0, z: 0.2 },
            rotation: AutoMovieEngineQuaternion.identity(),
          },
        },
      ],
    };
    const context: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
      {
        offset: 2,
        props: [ball],
      },
    );
    const phases: IAutoMovieMotionHumanPhases<"start" | "end" | "windup" | "impact"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
      phases: [
        { name: "windup", length: 0.5, fixed: true },
        { name: "impact", length: 0.3, fixed: true, event: false },
      ],
    }));
    const prepare = (
      aim: IAutoMovieMotionHumanCustody.IStrikeAim,
      action: IAutoMovieMotionHumanActionContext = context,
    ): ReturnType<typeof AutoMovieMotionHumanCustody.strike> => AutoMovieMotionHumanCustody.strike(
      action,
      {
        phases,
        prop: "ball",
        effector: { type: "foot", side: "right", point: "toe" },
        time: "impact",
        aim,
      },
    );

    const velocity: IAutoMovieVector3 = { x: 0.5, y: 0.25, z: 3 };
    const direct: IAutoMovieMotionHumanPreparedPart = requireMotionValue(prepare({
      type: "velocity",
      velocity,
    }));
    const launch: IAutoMovieMotionPropLaunch = direct.launches[0]!;
    assert.ok(direct.launches.length === 1 &&
        direct.events.length === 1 &&
        direct.events[0]!.name === "impact" &&
        nclose(direct.events[0]!.time, 0.5, 1e-12) &&
        direct.holds.length === 0 &&
        direct.contacts.length === 0 &&
        direct.tracks.length === 0, "one impact at the named second without a grip or support");
    assert.ok(launch.prop === "ball" &&
        nclose(launch.time, 0.5, 1e-12) &&
        vclose(launch.point, frame.position) &&
        qclose(launch.rotation!, frame.rotation) &&
        vclose(launch.velocity, velocity), "the published frame and velocity keep the authored origin");

    // A 90-degree turn about +Y puts the 0.2 m sphere offset on world +X.
    const centre: IAutoMovieVector3 = { x: 1.2, y: 0.4, z: 0.6 };
    const endpoint: IAutoMovieVector3 = { x: 1.2, y: 0.4, z: 4.6 };
    const target: IAutoMovieMotionFrameTargetWorld = {
      type: "world",
      transform: {
        position: endpoint,
        rotation: AutoMovieEngineQuaternion.identity(),
      },
    };
    const duration: number = 0.8;
    const aimed: IAutoMovieMotionPropLaunch = requireMotionValue(prepare({
      type: "target",
      target,
      duration,
    })).launches[0]!;
    assert.ok(nclose(aimed.sphere!.radius, 0.1) &&
        vclose(aimed.point, frame.position) &&
        vclose(arrival(centre, aimed.velocity, duration), endpoint), "fixed-time ball aim uses its centre");
    const angled: IAutoMovieMotionPropLaunch = requireMotionValue(prepare({
      type: "angle",
      target,
      elevation: 45,
    })).launches[0]!;
    assert.ok(nclose(angled.velocity.y, angled.velocity.z) && angled.velocity.z > 0 &&
        vclose(arrival(centre, angled.velocity, 4 / angled.velocity.z), endpoint), "angle and arrival of a 45-degree ball aim");

    const fixed: IAutoMovieMotionError = readMotionFinding(
      prepare(
        { type: "velocity", velocity },
        motionActionContext(body, {}, { props: [{ ...ball, fixed: true }] }),
      ),
    );
    const held: IAutoMovieMotionError = readMotionFinding(prepare(
      { type: "velocity", velocity },
      motionActionContext(body, {}, { props: [ball], holds: { right: "ball" } }),
    ));
    const instantaneous: IAutoMovieMotionError = readMotionFinding(
      prepare({ type: "target", target, duration: 0 }),
    );
    const tooFlat: IAutoMovieMotionError = readMotionFinding(
      prepare({ type: "angle", target, elevation: 0 }),
    );
    assert.ok(fixed?.kind === "affordance" && fixed.axis === "prop", "fixed prop is refused");
    assert.ok(held?.kind === "affordance" && held.axis === "prop", "held prop is refused");
    assert.ok(instantaneous?.kind === "parameter" && instantaneous.axis === "aim.seconds", "zero flight is refused");
    assert.ok(tooFlat?.kind === "reach" && tooFlat.axis === "aim.elevation", "flat launch is refused");

    const toe: IAutoMovieRigidTransform = requireMotionValue(AutoMovieMotionHumanFrame.prepareAt(context, {
      target: { type: "site", site: "toeRight" },
    })(0.5));
    const vector: (local: IAutoMovieVector3) => IAutoMovieVector3 =
      (local: IAutoMovieVector3): IAutoMovieVector3 =>
        AutoMovieEngineQuaternion.rotateVector(toe.rotation, local);
    const incoming: IAutoMovieVector3 = vector({ x: 1.3, y: -2, z: 0.7 });
    const impact: number = 2.5;
    const sample: (t: number) => IAutoMovieRigidTransform =
      (t: number): IAutoMovieRigidTransform => ({
        ...frame,
        position: AutoMovieEngineVector3.addScaled(
          frame.position,
          incoming,
          t - impact,
        ),
      });
    const tracked: IAutoMovieMotionHumanActionContext = {
      ...context,
      prop: (): IAutoMovieMotionHumanPropReader => ({
        ...context.prop(ball.subject),
        flightApproach: (t: number, before: number): ReturnType<NonNullable<IAutoMovieMotionHumanPropReader["flightApproach"]>> => ({
          success: true,
          value: { launch, frame: sample(t), before: sample(before), sample },
        }),
      }),
    };
    const deflected: IAutoMovieMotionPropLaunch =
      requireMotionValue(prepare({ type: "deflect", restitution: 0.6 }, tracked)).launches[0]!;
    assert.ok(vclose(deflected.point, frame.position, 1e-10) &&
        vclose(deflected.velocity, vector({ x: 1.3, y: 1.2, z: 0.7 }), 1e-8), "reflection keeps tangent speed and returns sixty percent of normal speed");
    const absent: IAutoMovieMotionError = readMotionFinding(
      prepare({ type: "deflect", restitution: 0.6 }),
    );
    assert.ok(absent?.kind === "reach" && absent.axis === "time", "a deflection needs an incoming flight");

    const blocked: IAutoMovieMotionError = {
      domain: "motion", kind: "reach", severity: "error", axis: "flight", path: "ball.flight",
      performer: context.subject, act: "serve", instance: 1, value: "ball", feasible: null,
      expected: "an uninterrupted flight", reason: "the ball hit the net",
      fix: "clear the net before deflecting the ball", location: { filmTime: 2.25 },
    };
    const warning: IAutoMovieMotionError = {
      ...blocked, severity: "warning", reason: "the ball grazed the post", location: { filmTime: 2.125 },
    };
    const declined: ReturnType<typeof prepare> = prepare(
      { type: "deflect", restitution: 0.6 },
      {
        ...context,
        prop: (): IAutoMovieMotionHumanPropReader => ({
          ...context.prop(ball.subject),
          flightApproach: (): ReturnType<NonNullable<IAutoMovieMotionHumanPropReader["flightApproach"]>> =>
            ({ success: false, value: null, errors: [blocked], warnings: [warning] }),
        }),
      },
    );
    assert.ok(!declined.success);
    assert.equal(declined.value, null);
    assert.deepEqual(declined.errors, [blocked]);
    assert.deepEqual(declined.warnings, [warning]);
  });
});

/**
 * A tool declaration records the held prop's working point and line for the
 * plan, naming the holding hand from the entry when the law leaves it out.
 *
 * On an m-average performer holding a hammer, with `grip` and `face` sites, in
 * the left hand:
 *
 * 1. Declared with `tip: "face"` and `from: "grip"` and no hand, the part carries
 *    one tool record on the left hand with those sites and claims no channel.
 * 2. A tip the hammer does not declare is refused `affordance` on `point`.
 * 3. A tool the right hand is said to hold, which holds nothing, is refused
 *    `affordance` on `prop`; a prop no hand holds is refused on `prop` too.
 *
 * @evidence contracts/development/common.md#meaningful-documentation The scenarios name the record, the inferred hand and the two refusals.
 * @evidence contracts/development/testing.md#behavioral-verification Builds tool parts through the owner on a context whose left hand holds the hammer.
 * @evidence contracts/development/testing.md#independent-expectations The expected record is the stated sites on the hand the context's holds name.
 */
describe("custody tool", () => {
  /*
   * Assert a call refuses with a kind on an axis.
   */
  function refused(
    title: string,
    kind: HumanMotionAbort["kind"],
    axis: string,
    result: ReturnType<typeof AutoMovieMotionHumanCustody.tool>,
  ): void {
    assert.ok(!result.success, title);
    assert.deepEqual([result.errors[0]?.kind, result.errors[0]?.path], [kind, axis], title);
  }

  /*
   * A hammer at the origin: its grip at the handle's end and its face 0.3 m up
   * the handle.
   */
  function hammer(): IAutoMovieMotionHumanProp {
    return {
      subject: "hammer",
      frame: {
        position: { x: 0, y: 0, z: 0 },
        rotation: AutoMovieEngineQuaternion.identity(),
      },
      points: {},
      shapes: [],
      affordances: [
        testAffordance("grip", "handle", { x: 0, y: 0, z: 0 }),
        testAffordance("face", "handle", { x: 0, y: 0.3, z: 0 }),
      ],
    };
  }

  test("A tool declaration records the held prop's working point and line for the plan, naming the holding hand from the entry when the law leaves it out", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const context: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
      {
        props: [hammer()],
        holds: { left: "hammer" },
        carried: {
          left: {
            position: { x: 0, y: 0.02, z: 0 },
            rotation: AutoMovieEngineQuaternion.identity(),
          },
        },
      },
    );
    const part: IAutoMovieMotionHumanPreparedPart =
      requireMotionValue(AutoMovieMotionHumanCustody.tool(context, {
        prop: "hammer",
        tip: "face",
        from: "grip",
      }));
    assert.deepEqual(part.wields, {
      prop: "hammer",
      side: "left",
      tip: "face",
      from: "grip",
    }, "the held tool record");
    assert.deepEqual(part.tracks.length, 0, "no motion tracks");

    refused("unknown tip", "affordance", "point",
      AutoMovieMotionHumanCustody.tool(context, { prop: "hammer", tip: "claw" }),
    );
    refused("empty right hand", "affordance", "prop",
      AutoMovieMotionHumanCustody.tool(context, {
        prop: "hammer",
        side: "right",
        tip: "face",
      }),
    );
    refused("unheld prop", "affordance", "prop",
      AutoMovieMotionHumanCustody.tool(context, { prop: "saw", tip: "teeth" }),
    );
  });
});

/**
 * Carry and release a tennis ball at the underhand toss's authored keys.
 *
 * Scenarios:
 *
 * 1. The displayed hand holds through the wind-up and reaches the release
 *    key with the ball moving at its authored tangent.
 * 2. The prop crosses release continuously into one flight. The arm returns
 *    before the settled tail at the end of the authored clock.
 * 3. Other styles, targeted aims, shared hands, misordered keys and entry
 *    without the ball refuse on their respective typed axes.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Names the timed underhand stroke, displayed flight handoff and refusal cases.
 * @evidence contracts/development/testing.md#behavioral-verification Calls Custody.toss and reads its placed contacts, cues, bones and prop without a render.
 * @evidence contracts/development/testing.md#independent-expectations The authored frame and velocity, the minimum-jerk half-stroke and the free-flight equation independently predict the displayed ball.
 */
describe("custody toss", () => {
  type Instant = "lead" | "windup" | "back" | "letGo" | "settle" | "start" | "end";

  interface IParams {
    point: IAutoMovieMotionFrameTargetWorld;
    velocity: IAutoMovieVector3;
  }

  /** Compose the public toss on the entry posture for the displayed witness. */
  function template(
    context: IAutoMovieMotionHumanActionContext<IParams>,
  ): IAutoMovieMotionHumanPrepared {
    const props: IAutoMovieMotionHumanCustody.IToss<Instant> = tossProps(
      context,
      context.params,
    );
    const base: IAutoMovieMotionHumanPreparedPart = AutoMovieMotionHumanBase.entered(
      context,
      props,
    );
    const toss: IAutoMovieMotionHumanPreparedPart = requireMotionValue(AutoMovieMotionHumanCustody.toss(
      AutoMovieMotionHumanAuthoring.over(context, [base]),
      props,
    ));
    return requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
      phases: props.phases,
      base,
      parts: [toss],
      decisive: "release",
    }));
  }

  /** Keep an entry hold and a tail on the same clock as the toss. */
  function tossProps(
    context: IAutoMovieMotionHumanActionContext,
    params: IParams,
  ): IAutoMovieMotionHumanCustody.IToss<Instant> {
    const phases: IAutoMovieMotionHumanPhases<Instant> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(
      context,
      {
        phases: [
          { name: "lead", length: 0.125, fixed: true, event: false },
          { name: "windup", length: 0.25, fixed: true, event: false },
          { name: "back", length: 0.0625, fixed: true, event: false },
          { name: "letGo", length: 0.375, fixed: true, event: false },
          { name: "settle", length: 0.4375, fixed: true, event: false },
        ],
      },
    ));
    return {
      phases,
      prop: "ball",
      sides: ["right"],
      style: "underhand",
      aim: { type: "velocity", velocity: params.velocity },
      point: params.point,
      start: "windup",
      back: "back",
      time: "letGo",
      end: "settle",
    };
  }

  test("Carry and release a tennis ball at the underhand toss's authored keys", async () => {
    const performer: IAutoMovieMotionHumanPerformer = {
      subject: "player",
      body: await humanFixtureBody("m-average"),
      at: { x: 0, y: 0, z: 0 },
      yaw: 0,
      proficiency: { type: "level", level: "trained" },
    };
    const model = requireArchetypeFixture(AutoMovieArchetypeSphericalBall.create({
      id: "ball",
      kind: "tennis",
    }));
    const ball: IAutoMovieMotionHumanProp = {
      subject: "ball",
      frame: {
        position: performer.at,
        rotation: { x: 0, y: 0, z: 0, w: 1 },
      },
      held: { subject: "player", side: "right", site: "grip" },
      points: {},
      affordances: model.affordances,
      shapes: model.shapes(),
    };
    const fixture = { seed: "underhand", performers: [performer], props: [ball] };
    const entry: AutoMovieMotionHumanPerformance = new AutoMovieMotionHumanPerformance(
      {
        ...fixture,
        composition: { type: "sequence", parts: [] },
      },
    );
    const shoulder: IAutoMovieVector3 =
      entry.bones("player")(
        0,
      )[AutoMovieEngineBoneIndex.rightUpperArm]!.worldPosition;
    const params: IParams = {
      point: {
        type: "world",
        transform: {
          position: AutoMovieEngineVector3.add(shoulder, {
            x: -0.1,
            y: -0.24,
            z: 0.34,
          }),
          rotation: entry.prop("ball")(0).rotation,
        },
      },
      velocity: { x: 0, y: 0.75, z: 2 },
    };
    const take: AutoMovieMotionHumanPerformance = new AutoMovieMotionHumanPerformance({
      ...fixture,
      composition: AutoMovieMotionHumanChain.subject("player").play({
        name: "underhand",
        anchor: "underhand",
        template,
        params,
      }).node,
    });
    const segment: IAutoMovieMotionHumanSegment = take.segments("player")[0]!;
    const release: number = 0.4375;
    const back: number = 0.375;
    const recover: number = 0.8125;
    const end: number = 1.25;
    const rounding: number = 1e-9;
    const positionError: number = AutoMovieEngineFilmTolerance.REFINEMENT;
    assert.deepEqual(segment.motion.events.map(({ name }) => name), ["release", "recover"], "release and recovery cues");
    assert.ok(nclose(requireHumanValidation(take.time({ of: "underhand", event: "release" })), release, rounding) &&
        nclose(requireHumanValidation(take.time({ of: "underhand", event: "recover" })), recover, rounding) &&
        nclose(take.end, end, rounding) &&
        nclose(segment.motion.end, end, rounding), "release and recovery keep their seconds and the settled tail keeps its duration");
    const grips = segment.motion.contacts.filter(({ kind }) => kind === "grip");
    assert.deepEqual(grips.map(({ part }) => part), ["rightHand"], "one right-hand grip");
    assert.ok(nclose(grips[0]!.start, 0, rounding) &&
        nclose(grips[0]!.end * segment.motion.end, release, rounding), "grip persists from entry up to release");
    const flights = take.flights("ball");
    assert.deepEqual(flights.length, 1, "one ball flight");
    assert.ok(nclose(flights[0]!.launch, release, rounding) &&
        vclose(flights[0]!.published.velocity, params.velocity, rounding), "flight begins at the release cue with the authored velocity");

    const shown = take.prop("ball");
    const origin: IAutoMovieVector3 = params.point.transform.position;
    const windup: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(
      origin,
      AutoMovieEngineVector3.scale(params.velocity, (release - back) / 1.875),
    );
    assert.ok(vclose(shown(back).position, windup, positionError), "the held ball reaches the authored backswing key");
    const near: number = 0.001;
    const before = shown(release - near);
    const released = shown(release);
    const expectedBefore: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(
      origin,
      AutoMovieEngineVector3.scale(params.velocity, near),
    );
    const hand = take.bones("player");
    const wrist = (t: number): IAutoMovieVector3 =>
      hand(t)[AutoMovieEngineBoneIndex.rightHand]!.worldPosition;
    const arm = segment.motion.tracks.find(
      (track) => track.type === "limb" && track.limb === "rightArm",
    );
    const prepared =
      arm?.type === "limb" ? prepareReadPreparedVector(arm.position) : undefined;
    const steps = {
      keys: arm?.type === "limb" ? arm.position.times : undefined,
      prepared: prepared === undefined
        ? undefined
        : AutoMovieEngineVector3.subtract(
            prepared(release),
            prepared(release - near),
          ),
      wrist: AutoMovieEngineVector3.subtract(
        wrist(release),
        wrist(release - near),
      ),
      ball: AutoMovieEngineVector3.subtract(released.position, before.position),
    };
    assert.ok(vclose(before.position, expectedBefore, positionError) &&
        vclose(released.position, origin, positionError) &&
        qclose(before.rotation, released.rotation, 1e-4), `the displayed ball approaches the authored release frame at the stated tangent (lead gap ${AutoMovieEngineVector3.distance(before.position, expectedBefore)} m, release gap ${AutoMovieEngineVector3.distance(released.position, origin)} m, turn ${AutoMovieEngineQuaternion.angle(before.rotation, released.rotation)} rad, steps ${JSON.stringify(steps)})`);
    const after: number = 0.0625;
    assert.ok(vclose(
        shown(release + after).position,
        {
          x: origin.x + params.velocity.x * after,
          y: origin.y + params.velocity.y * after - 0.5 * 9.80665 * after ** 2,
          z: origin.z + params.velocity.z * after,
        },
        positionError,
      ), "the same displayed ball continues under gravity after release");
    const initial: IAutoMovieVector3 = hand(
      0,
    )[AutoMovieEngineBoneIndex.rightHand]!.worldPosition;
    for (const t of [recover, end]) {
      assert.ok(vclose(
          hand(t)[AutoMovieEngineBoneIndex.rightHand]!.worldPosition,
          initial,
          positionError,
        ), "the arm returns and stays on its entry key");
    }
    assert.ok(vclose(shown(end).position, shown(end - 0.0625).position, positionError), "the released ball has settled on the floor by the tail");

    const context: IAutoMovieMotionHumanActionContext = segment.context;
    const request: IAutoMovieMotionHumanCustody.IToss<Instant> = tossProps(
      context,
      params,
    );
    const refusals = [
      { patch: { style: undefined }, axis: "style" },
      { patch: { style: "sidearm" }, axis: "style" },
      {
        patch: { aim: { type: "target", target: params.point, duration: 1 } },
        axis: "aim",
      },
      { patch: { sides: ["right", "left"] }, axis: "sides" },
      { patch: { back: "letGo" }, axis: "back" },
    ] satisfies readonly {
      patch: Partial<IAutoMovieMotionHumanCustody.IToss<Instant>>;
      axis: string;
    }[];
    for (const { patch, axis } of refusals) {
      const refusal: ReturnType<typeof readMotionFinding> = readMotionFinding(
        AutoMovieMotionHumanCustody.toss(context, { ...request, ...patch }),
      );
      assert.deepEqual([refusal.kind, refusal.axis], ["parameter", axis], axis);
    }
    const empty: ReturnType<typeof readMotionFinding> = readMotionFinding(
      AutoMovieMotionHumanCustody.toss(
        { ...context, entry: { ...context.entry, holds: {} } },
        request,
      ),
    );
    assert.deepEqual([empty.kind, empty.axis], ["affordance", "prop"], "entry custody");
  });
});

/**
 * A grip socket plays an in-hand move fitted around the wrist bone.
 *
 * Scenarios:
 * 1. Rotate and translate a material point expressed in each wrist's axes.
 *    Applying the converted move at the offset grip socket sends the point
 *    to the same world destination.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Names the two origins and the physical result that the conversion preserves.
 * @evidence contracts/development/testing.md#behavioral-verification Applies the public custody conversion on the left and right grip socket of a prepared body.
 * @evidence contracts/development/testing.md#independent-expectations Applies the authored move directly at the wrist to obtain the expected world point, independent of the grip-local conversion.
 */
describe("custody wrist attachment", () => {
  test("A grip socket plays an in-hand move fitted around the wrist bone", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const { pose } = motionActionContext(body, {}).entry;
    for (const side of ["left", "right"] as readonly AutoMovieHumanSide[]) {
      const wrist = `${side}Hand` as const;
      const socket = body.surfaces.sockets[side === "left"
        ? "gripLeft"
        : "gripRight"];
      const bones = body.poseResolution.prepareBones([wrist, socket.bone]).map(
        pose,
      );
      const socketBone: IAutoMovieResolvedBone = bones[AutoMovieEngineBoneIndex[socket.bone]]!;
      const socketFrame: IAutoMovieRigidTransform = {
        position: AutoMovieEngineKinematics.prepareResolveAutoMovieHumanoidSurfacePoint(socket)(
          socketBone,
        ),
        rotation: socketBone.worldRotation,
      };
      const wristFrame: IAutoMovieRigidTransform = AutoMovieEngineRigidTransform.bone(
        bones[AutoMovieEngineBoneIndex[wrist]]!,
      );
      const rotate: IAutoMovieRigidTransform = {
        position: { x: 0.012, y: -0.004, z: 0.018 },
        rotation: AutoMovieEngineQuaternion.prepareAxisAngle({ x: 0, y: 1, z: 0 })(
          90,
        ),
      };
      const local: IAutoMovieVector3 = { x: 0.03, y: -0.01, z: 0.04 };
      const world: IAutoMovieVector3 = AutoMovieEngineRigidTransform.preparePoint(wristFrame)(
        local,
      );
      const socketLocal: IAutoMovieVector3 = AutoMovieEngineRigidTransform.preparePoint(AutoMovieEngineRigidTransform.inverse(socketFrame))(
        world,
      );
      const attachment: IAutoMovieMotionHumanCustody.IWristAttachment = AutoMovieMotionHumanCustody.prepareWristAttachment(body, side)(
        pose,
      );
      const fromSocket = AutoMovieEngineRigidTransform.preparePoint(socketFrame);
      const actual: IAutoMovieVector3 = fromSocket(
        AutoMovieEngineRigidTransform.preparePoint(attachment.displacement(rotate))(
          socketLocal,
        ),
      );
      const expected: IAutoMovieVector3 = AutoMovieEngineRigidTransform.preparePoint(wristFrame)(
        AutoMovieEngineRigidTransform.preparePoint(rotate)(local),
      );
      assert.ok(vclose(actual, expected, 1e-6));
    }
  });
});

/**
 * Reads a held prop's grip offset and contact window through custody commands.
 *
 * Scenarios:
 *
 * 1. A translated and turned glass retains its offset in the right grip.
 * 2. Carrying the glass maintains a right-hand grip over the whole action.
 * 3. Passing by a missing site refuses it and names the declared lip.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Identifies the custody offset, full grip window and typed missing-site refusal.
 * @evidence contracts/development/testing.md#behavioral-verification Calls held, carry and regrip on one prepared entry with a fixed authored glass.
 * @evidence contracts/development/testing.md#independent-expectations Adding the authored 5 cm grip offset to the socket in the hand frame lets the public read recover that offset under the entry wrist transform.
 */
describe("compose human held", () => {
  const ROUNDING: number = 1e-9;

  test("Reads a held prop's grip offset and contact window through custody commands", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const entered = motionActionContext(
      body,
      {},
      {
        at: { x: 1, y: 0, z: -2 },
        yaw: 40,
      },
    ).entry;
    const offset: IAutoMovieRigidTransform = {
      position: { x: 0, y: 0, z: 0.05 },
      rotation: AutoMovieEngineQuaternion.prepareAxisAngle({ x: 0, y: 1, z: 0 })(
        30,
      ),
    };
    const bones = body.poseResolution.prepareBones(["rightHand"]);
    const wrist: IAutoMovieQuaternion =
      bones.map(entered.pose)[AutoMovieEngineBoneIndex.rightHand]!.worldRotation;
    const socket: IAutoMovieMotionHumanHand.IFrame =
      AutoMovieMotionHumanHandFrame.prepareOfPose(body, "right", "grip")(
        entered.pose,
      );
    const frame: IAutoMovieRigidTransform = {
      position: AutoMovieEngineVector3.add(
        socket.point,
        AutoMovieEngineQuaternion.rotateVector(wrist, offset.position),
      ),
      rotation: AutoMovieEngineQuaternion.multiply(wrist, offset.rotation),
    };
    const context: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
      {
        posture: entered.posture,
        pose: entered.pose,
        holds: { right: "glass" },
        props: [
          {
            subject: "glass",
            frame,
            points: {},
            affordances: [
              {
                id: "lip",
                kind: "surface",
                frame: {
                  translation: { x: 0, y: 0.2, z: 0 },
                  rotation: AutoMovieEngineQuaternion.identity(),
                  scale: { x: 1, y: 1, z: 1 },
                },
                extent: null,
              },
            ],
          },
        ],
      },
    );
    const held: IAutoMovieMotionHumanCustody.ICustody | null =
      requireMotionValue(AutoMovieMotionHumanCustody.held(context, { prop: "glass", time: 0 }));
    assert.ok(held !== null &&
        held.subject === context.subject &&
        held.side === "right" &&
        held.start === 0 &&
        vclose(held.offset.position, offset.position, ROUNDING) &&
        qclose(held.offset.rotation, offset.rotation, ROUNDING), "right grip keeps the glass offset at entry");

    const phases: IAutoMovieMotionHumanPhases =
      requireMotionValue(AutoMovieMotionHumanPhases.of(context, { approach: 1 }));
    const carry: IAutoMovieMotionHumanPreparedPart =
      requireMotionValue(AutoMovieMotionHumanCustody.prepareCarry(context, {
        phases,
        prop: "glass",
        sides: ["right"],
        start: "start",
        end: "end",
      }));
    assert.deepEqual(carry.contacts, [
      {
        part: "rightHand",
        kind: "grip",
        start: 0,
        end: 1,
        support: { kind: "prop", subject: "glass" },
      },
    ], "whole-action grip");

    const missing: ReturnType<typeof readMotionFinding> = readMotionFinding(AutoMovieMotionHumanCustody.regrip(context, {
        phases,
        prop: "glass",
        side: "right",
        start: "approach",
        end: "contact",
        move: {
          type: "pass",
          site: { type: "site", entity: "glass", site: "spout" },
        },
    }));
    assert.deepEqual(missing.kind, "affordance", "refusal kind");
    assert.deepEqual(missing.axis, "point", "refusal axis");
    assert.deepEqual(missing.value, "glass.spout", "refused point");
    assert.deepEqual(missing.feasible, {
        kind: "alternatives",
        values: ["lip"],
    }, "available sites");
  });
});

/**
 * A defender's loose ball and completed rebound have distinct played custody.
 *
 * Scenarios:
 *
 * 1. Both variants read the initial stock basketball in the right hand, then
 *    release it on the authored cue. The first contact is a floor bounce at
 *    the ballistic root for the ball's material radius.
 * 2. The rebound variant regains the ball after the bounce and the loose
 *    variant leaves it free. The played frame is continuous at reacquisition
 *    with a still hand and with an authored reach between release and return.
 * 3. Reordering two independent observers leaves the release, flight,
 *    impact and final custody unchanged.
 *
 * @evidence contracts/development/common.md#meaningful-documentation The scenarios specify the release, court contact, possible reacquisition and order independence.
 * @evidence contracts/development/testing.md#behavioral-verification Public performance playback exposes custody, the first collision and the displayed stock ball frame.
 * @evidence contracts/development/testing.md#independent-expectations The authored cue times, ballistic fall under gravity and stock spherical collider determine the expected contact and continuity.
 */
describe("sport defender possession playback", () => {
  const RELEASE: number = 0.3;

  const RECOVERY: number = 0.9;

  const DURATION: number = 1.5;

  interface IRelease {
    regain: boolean;
    moving: boolean;
  }

  /** Prepare a downward release, with a timed hand return only for the rebound. */
  function rebound(
    context: IAutoMovieMotionHumanActionContext<IRelease>,
  ): IAutoMovieMotionHumanPrepared {
    const phases: IAutoMovieMotionHumanPhases<"start" | "end" | "wait" | "released" | "regained"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
      phases: [
        { name: "wait", length: RELEASE, fixed: true, event: false },
        { name: "released", length: RECOVERY - RELEASE, fixed: true },
        { name: "regained", length: DURATION - RECOVERY, fixed: true },
      ],
    }));
    const base: IAutoMovieMotionHumanPreparedPart =
      AutoMovieMotionHumanBase.entered(context, { phases });
    const wrist: IAutoMovieRigidTransform = requireMotionValue(AutoMovieMotionHumanFrame.prepareAt(
      context, { target: { type: "link", link: "rightHand" } },
    )(0));
    const move: readonly IAutoMovieMotionHumanPreparedPart[] = context.params.moving
      ? [
          requireMotionValue(AutoMovieMotionHumanReach.arm(
            AutoMovieMotionHumanAuthoring.over(context, [base]),
            {
              phases,
              side: "right",
              start: "released",
              recourse: [],
              stages: [
                {
                  type: "goal",
                  start: "regained",
                  goal: {
                    effector: { type: "hand", side: "right", surface: "wrist" },
                    target: {
                      type: "world",
                      transform: {
                        ...wrist,
                        position: AutoMovieEngineVector3.add(wrist.position, {
                          x: 0,
                          y: 0.10,
                          z: 0.08,
                        }),
                      },
                    },
                    align: "frame",
                  },
                },
              ],
            },
          )),
        ]
      : [];
    return requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
      phases,
      base,
      parts: [
        ...move,
        requireMotionValue(AutoMovieMotionHumanCustody.prepareLaunch(
          AutoMovieMotionHumanAuthoring.over(context, [base, ...move]),
          {
            phases,
            prop: "ball",
            sides: ["right"],
            time: "released",
            aim: context.params.regain
              ? { type: "rebound", time: "regained" }
              : { type: "velocity", velocity: { x: 0, y: -1, z: 0 } },
          },
        )),
      ],
      decisive: "released",
    }));
  }

  test("A defender's loose ball and completed rebound have distinct played custody", async () => {
    const body = await humanFixtureBody("m-average");
    const stock = stockCourtBall();
    const sphere = stock.shapes?.find((shape) => shape.kind === "sphere");
    assert.ok(sphere?.kind === "sphere", "the stock ball has a sphere collider");
    const ball = {
      ...stock,
      held: { subject: "defender", side: "right", site: "grip" } as const,
    };
    function cast(subject: string, x: number): IAutoMovieMotionHumanPerformer {
      return {
        subject,
        body,
        at: { x, y: 0, z: 0 },
        yaw: 0,
        proficiency: { type: "level", level: "elite" },
      };
    }

    function observe(subject: string): AutoMovieMotionHumanChain {
      return AutoMovieMotionHumanChain.subject(subject).play({
        name: "stand",
        template: AutoMovieMotionHumanEveryday.stand,
        params: { hold: DURATION },
      });
    }

    const first = observe("first");
    const second = observe("second");
    const variants: readonly IRelease[] = [
      { regain: true, moving: false },
      { regain: false, moving: false },
      { regain: true, moving: true },
    ];
    for (const { regain, moving } of variants) {
      const defender = AutoMovieMotionHumanChain.subject("defender").play({
        name: "ballSport",
        anchor: "release",
        template: rebound,
        params: { regain, moving },
      });
      function playTake(reordered: boolean): AutoMovieMotionHumanPerformance {
        return new AutoMovieMotionHumanPerformance({
          seed: "court-witness",
          performers: [cast("defender", 0), cast("first", -3), cast("second", 3)],
          props: [ball],
          composition: defender.with(
            ...(reordered ? [second, first] : [first, second]),
          ).node,
        });
      }

      const take = playTake(false);
      const reorder = playTake(true);
      const played = take.play("ball");
      const reorderedPlay = reorder.play("ball");
      const flight = take.flights("ball")[0];
      const otherFlight = reorder.flights("ball")[0];
      const prop = take.prop("ball");
      const otherProp = reorder.prop("ball");
      const launch = played.events.find((event) => event.kind === "launch");
      const bounce = played.events.find((event) => event.kind === "contact");
      assert.ok(
        flight && otherFlight && launch && bounce,
        "one flight and its impact play",
      );
      assert.ok(nclose(requireHumanValidation(take.time({ of: "release", event: "released" })), RELEASE, 1e-10) &&
          nclose(launch.time, RELEASE, 1e-10) &&
          launch.subject === "defender" &&
          launch.velocity.y < 0, "release occurs on the authored cue with airborne custody");
      const groundTime: number =
        (launch.velocity.y +
          Math.sqrt(
            launch.velocity.y ** 2 +
              2 * AutoMovieEngineGravity.STANDARD * (launch.point.y - sphere.radius),
          )) /
        AutoMovieEngineGravity.STANDARD;
      const atContact: IAutoMovieRigidTransform = prop(bounce.time);
      // Playback places the prop origin. Its collider has a centre above that
      // origin in the stock model, carried by the displayed ball's rotation.
      const bottom: number =
        atContact.position.y +
        AutoMovieEngineQuaternion.rotateVectorY(
          atContact.rotation,
          sphere.transform.position,
        ) -
        sphere.radius;
      assert.ok(bounce.struck.kind === "ground" &&
          bounce.outcome === "bounce" &&
          nclose(bounce.time, launch.time + groundTime, 0.003) &&
          nclose(bounce.point.y, 0, 0.003), "the whole sphere makes first contact at court height");
      assert.ok(nclose(bottom, 0, 0.005), `the displayed sphere's lower edge meets the court (height ${bottom} m)`);
      const custody: string[] = ["hold:defender:false", "launch:defender"];
      if (regain) custody.push("hold:defender:false");
      assert.deepEqual(ballPossessions(played), custody, "the played custody");
      assert.deepEqual(ballPossessions(reorderedPlay), custody, "reordering independent actors keeps the possession outcome");
      const endHold = played.events.find(
        (event) => event.kind === "hold" && event.start > launch.time,
      );
      if (regain) {
        assert.ok(
          endHold?.kind === "hold",
          "the releasing hand regains its ball",
        );
        assert.ok(endHold.subject === "defender" &&
            endHold.hands.join() === "right" &&
            nclose(endHold.start, RECOVERY, 1e-9) &&
            endHold.start > bounce.time &&
            vclose(prop(RECOVERY - 1e-4).position, prop(RECOVERY + 1e-4).position, 0.015) &&
            vclose(prop(RECOVERY).position, flight.frame(RECOVERY).position, 1e-9), "the player takes custody only after the bounce without a position jump");
      }
      assert.ok(nclose(otherFlight.launch, flight.launch, 1e-9) &&
          nclose(otherFlight.end, bounce.time, 1e-9) &&
          otherFlight.contact?.struck.kind === "ground" &&
          vclose(otherFlight.contact.point, bounce.point, 1e-8), "placement order keeps the real first contact");
      for (const time of [
        RECOVERY + 0.05,
        launch.time + groundTime / 2,
        bounce.time,
      ]) {
        assert.ok(vclose(prop(time).position, otherProp(time).position, 1e-8), "shuffled playback is independent of the observers' order");
      }
    }
  });
});

/**
 * Carry each rebound endpoint into the next push and aim the last release
 * from the hand the composed motion displays.
 *
 * Scenarios:
 *
 * 1. Two bounces return the sphere to a moving wrist in one action. Both
 *    finite grip windows use the incoming flight's exact endpoint and both
 *    centres reach their original registration in the displayed grip.
 * 2. The final timed aim is planned on the base alone. The displayed reach
 *    moves its release; the flight still reaches its authored world target.
 *
 * @evidence contracts/development/common.md#meaningful-documentation The scenarios state how the two rebounds transfer custody and how the last release reaches its world target.
 * @evidence contracts/development/testing.md#behavioral-verification Public performance flight and bone readers expose the two custody transfers and the final released flight.
 * @evidence contracts/development/testing.md#independent-expectations The initial grip registration and fixed world target independently determine the expected rebound and final flight positions.
 */
describe("sport defender possession playback chained", () => {
  test("Carry each rebound endpoint into the next push and aim the last release from the hand the composed motion displays", async () => {
    const body = await humanFixtureBody("m-average");
    const ball = stockCourtBall();
    const sphere = ball.shapes?.find((shape) => shape.kind === "sphere");
    assert.ok(sphere?.kind === "sphere");
    const target: IAutoMovieVector3 = { x: 0.65, y: 1.12, z: 1.7 };
    const flightSeconds: number = 0.44;
    const defender: AutoMovieMotionHumanChain = AutoMovieMotionHumanChain.subject("defender")
      .play({
        name: "repeat-rebound",
        params: {},
        template: (context): IAutoMovieMotionHumanPrepared => {
          const phases: IAutoMovieMotionHumanPhases<"start" | "end" | "wait" | "first" | "firstBack" | "second" | "secondBack" | "shot"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
            phases: [
              { name: "wait", length: 0.32, fixed: true },
              { name: "first", length: 0.37, fixed: true },
              { name: "firstBack", length: 0.13, fixed: true },
              { name: "second", length: 0.36, fixed: true },
              { name: "secondBack", length: 0.25, fixed: true },
              { name: "shot", length: 0.65, fixed: true },
            ],
          }));
          const base: IAutoMovieMotionHumanPreparedPart =
            AutoMovieMotionHumanBase.entered(context, { phases });
          const under: IAutoMovieMotionHumanActionContext =
            AutoMovieMotionHumanAuthoring.over(context, [base]);
          const wrist: IAutoMovieRigidTransform = requireMotionValue(AutoMovieMotionHumanFrame.prepareAt(
            context, { target: { type: "link", link: "rightHand" } },
          )(0));
          const moving: IAutoMovieMotionHumanPreparedPart =
            requireMotionValue(AutoMovieMotionHumanReach.arm(under, {
              phases,
              side: "right",
              start: "first",
              recourse: [],
              stages: [
                { time: "firstBack", y: 0.09, z: 0.04 },
                { time: "second", y: 0.02, z: 0.06 },
                { time: "secondBack", y: 0.06, z: 0.09 },
                { time: "shot", y: 0.13, z: 0.1 },
              ].map(({ time, y, z }) => ({
                type: "goal",
                start: time,
                goal: {
                  effector: { type: "hand", side: "right", surface: "wrist" },
                  target: {
                    type: "world",
                    transform: {
                      position: AutoMovieEngineVector3.add(wrist.position, { x: 0, y, z }),
                      rotation: wrist.rotation,
                    },
                  },
                  align: "frame",
                },
              })),
            }));
          const acted: IAutoMovieMotionHumanActionContext =
            AutoMovieMotionHumanAuthoring.over(under, [moving]);
          return requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
            phases,
            base,
            parts: [
              moving,
              requireMotionValue(AutoMovieMotionHumanCustody.prepareLaunch(acted, {
                phases, prop: "ball", sides: ["right"], time: "first",
                aim: { type: "rebound", time: "firstBack" },
              })),
              requireMotionValue(AutoMovieMotionHumanCustody.prepareLaunch(acted, {
                phases, prop: "ball", sides: ["right"], start: "firstBack", time: "second",
                aim: { type: "rebound", time: "secondBack" },
              })),
              requireMotionValue(AutoMovieMotionHumanCustody.prepareLaunch(under, {
                phases, prop: "ball", sides: ["right"], start: "secondBack", time: "shot",
                aim: {
                  type: "target", duration: flightSeconds, tolerance: 0,
                  target: {
                    type: "world",
                    transform: { position: target, rotation: AutoMovieEngineQuaternion.identity() },
                  },
                },
              })),
            ],
          }));
        },
      });
    const performance: AutoMovieMotionHumanPerformance = new AutoMovieMotionHumanPerformance(
      {
        seed: "moving-rebounds",
        performers: [
          {
            subject: "defender",
            body,
            at: { x: 0, y: 0, z: 0 },
            yaw: 0,
            proficiency: { type: "level", level: "elite" },
          },
        ],
        props: [
          {
            ...ball,
            held: { subject: "defender", side: "right", site: "grip" },
          },
        ],
        composition: defender.node,
      },
    );
    const [first, second, shot] = performance.flights("ball");
    assert.ok(first && second && shot);
    const prop = performance.prop("ball");
    const bones = performance.bones("defender");
    function wrist(t: number): IAutoMovieRigidTransform {
      const hand: IAutoMovieResolvedBone = bones(
        t,
      )[AutoMovieEngineBoneIndex.rightHand]!;
      return { position: hand.worldPosition, rotation: hand.worldRotation };
    }
    const offset: IAutoMovieVector3 = AutoMovieEngineRigidTransform.prepareLocalPoint(wrist(0))(
      AutoMovieEngineRigidTransform.preparePoint(prop(0))(
        sphere.transform.position,
      ),
    );
    for (const flight of [first, second]) {
      const end: number | undefined = flight.supersededAt;
      assert.ok(end !== undefined && flight.contact?.struck.kind === "ground");
      assert.ok(vclose(flight.frame(end).position, prop(end).position, 1e-9));
      assert.ok(
        vclose(prop(end - 1e-4).position, prop(end + 1e-4).position, 0.015),
      );
      const centre: IAutoMovieVector3 =
        AutoMovieEngineRigidTransform.preparePoint(prop(end))(
          sphere.transform.position,
        );
      assert.ok(
        vclose(
          centre,
          AutoMovieEngineRigidTransform.preparePoint(wrist(end))(offset),
          0.005,
        ),
        "each rebound returns the sphere to the displayed grip registration",
      );
    }
    assert.ok(
      AutoMovieEngineVector3.distance(shot.published.point, shot.frame(shot.launch).position) > 0.04,
      "the composed wrist moves the displayed release away from its planned origin",
    );
    assert.ok(vclose(shot.at(flightSeconds).position, target, 1e-6));
  });
});
