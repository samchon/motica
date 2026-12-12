import { toHumanMotionError } from "../internal/human-refusal-diagnostics/toHumanMotionError";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieArchetypeBox } from "@automovie/archetypes";
import { nclose, qclose, vclose } from "@automovie/config";
import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineComposition,
  AutoMovieEngineFilmTolerance,
  AutoMovieEngineKinematics,
  AutoMovieEngineMotionAirborneTakeoff,
  AutoMovieEngineMotionBound,
  AutoMovieEnginePhysics,
  AutoMovieEnginePhysicsCache,
  AutoMovieEngineQuaternion,
  AutoMovieEngineRandom,
  AutoMovieEngineRigidTransform,
  AutoMovieEngineSchedule,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanoidBone,
  AutoMovieHumanSide,
  IAutoMovieAffordance,
  IAutoMovieEntity,
  IAutoMovieHumanLimbGoal,
  IAutoMovieIntegrateAirborneRotation,
  IAutoMovieMotionEntityPlan,
  IAutoMovieMotionEntityReader,
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieMotionEvent,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanAuthoring,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanContactWindow,
  IAutoMovieMotionHumanEffort,
  IAutoMovieMotionHumanEntryState,
  IAutoMovieMotionHumanLayer,
  IAutoMovieMotionHumanPerformance,
  IAutoMovieMotionHumanPerformanceState,
  IAutoMovieMotionHumanPerformer,
  IAutoMovieMotionHumanPerformerReader,
  IAutoMovieMotionHumanPhases,
  IAutoMovieMotionHumanPlaying,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPrepared,
  IAutoMovieMotionHumanPreparedContact,
  IAutoMovieMotionHumanPreparedCurve,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionHumanPreparedPosture,
  IAutoMovieMotionHumanPreparedProp,
  IAutoMovieMotionHumanPreparedRoot,
  IAutoMovieMotionHumanPreparedTrack,
  IAutoMovieMotionHumanPreparedWeapon,
  IAutoMovieMotionHumanProp,
  IAutoMovieMotionHumanPropFlight,
  IAutoMovieMotionHumanSegment,
  IAutoMovieMotionHumanStyle,
  IAutoMovieMotionHumanVariation,
  IAutoMovieMotionInterval,
  IAutoMovieMotionLinearSpeedBound,
  IAutoMovieMotionPropLaunch,
  IAutoMovieMotionWeaponContact,
  IAutoMoviePhysicalSegmentState,
  IAutoMoviePhysicalShapeSphere,
  IAutoMoviePose,
  IAutoMovieQuaternion,
  IAutoMovieResolvedBone,
  IAutoMovieResolvedBones,
  IAutoMovieRigidTransform,
  IAutoMovieScheduleCue,
  IAutoMovieScheduleEntry,
  IAutoMovieScheduleError,
  IAutoMovieTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { requireArchetypeFixture } from "../internal/test/requireArchetypeFixture";
import {
  AutoMovieMotionHumanAuthoring,
  AutoMovieMotionHumanBase,
  AutoMovieMotionHumanChain,
  AutoMovieMotionHumanCustody,
  AutoMovieMotionHumanCut,
  AutoMovieMotionHumanEveryday,
  AutoMovieMotionHumanFlight,
  AutoMovieMotionHumanGait,
  AutoMovieMotionHumanGrip,
  AutoMovieMotionHumanHandFrame,
  AutoMovieMotionHumanObject,
  AutoMovieMotionHumanPerformance,
  AutoMovieMotionHumanPhases,
  AutoMovieMotionHumanPose,
  AutoMovieMotionHumanPosture,
  AutoMovieMotionHumanSecondary,
  AutoMovieMotionHumanStyle,
  AutoMovieMotionHumanVariation,
  AutoMovieMotionHumanVerdicts,
} from "../index";
import {
  prepareHumanPart,
} from "../internal/action-preparation/prepareHumanPart";
import {
  prepareHumanPlan,
} from "../internal/action-preparation/prepareHumanPlan";
import {
  prepareAssembleHumanPosture,
} from "../internal/body-kinematics/prepareAssembleHumanPosture";
import { preparePoseBones } from "../internal/body-kinematics/preparePoseBones";
import {
  prepareHumanAimPerformer,
} from "../internal/human-performance-aim/prepareHumanAimPerformer";
import {
  prepareHumanPropFrame,
} from "../internal/object-grips/prepareHumanPropFrame";
import {
  HUMAN_SCHEDULE_CUT_TOLERANCE,
} from "../internal/performance-schedule/HUMAN_SCHEDULE_CUT_TOLERANCE";
import {
  prepareRotatingHumanDisplaySpeed,
} from "../internal/performance-schedule/prepareRotatingHumanDisplaySpeed";
import {
  prepareHumanJointTrack,
} from "../internal/prepared-tracks/prepareHumanJointTrack";
import {
  prepareSelectFixedHumanCustody,
} from "../internal/prop-custody/prepareSelectFixedHumanCustody";
import {
  prepareSelectHumanCustody,
} from "../internal/prop-custody/prepareSelectHumanCustody";
import {
  drivenCarrierFixture,
} from "../internal/test/motions/authoring/drivenCarrierFixture";
import {
  proximityDisplayFixture,
} from "../internal/test/motions/authoring/proximityDisplayFixture";
import { captureRefusal } from "../internal/test/motions/captureRefusal";
import { humanFixtureBody } from "../internal/test/motions/humanFixtureBody";
import { requireMotionValue } from "../internal/test/motions/requireMotionValue";
import {
  motionActionContext,
} from "../internal/test/motions/motionActionContext";
import { preparedMotion } from "../internal/test/motions/preparedMotion";
import {
  standingPerformanceState,
} from "../internal/test/motions/standingPerformanceState";
import { stockCourtBall } from "../internal/test/motions/stockCourtBall";
import { testAffordance } from "../internal/test/motions/testAffordance";
import {
  prepareHumanFootSockets,
} from "../internal/foot-support/prepareHumanFootSockets";
import {
  prepareHumanFootOffset,
} from "../internal/jump/prepareHumanFootOffset";
import {
  createHumanScheduleRefusal,
} from "../internal/performance-schedule/createHumanScheduleRefusal";
import {
  prepareBearPreparedToes,
} from "../internal/stair-contact/prepareBearPreparedToes";
import { preparedCurve } from "../internal/test/motions/preparedCurve";
import { assertDeepClose } from "../internal/test/motions/assertDeepClose";
import { createHumanMotionAbort, isHumanMotionAbort, type HumanMotionAbort } from "../internal/human-refusal-diagnostics/humanMotionAbort";
import { runLocatedHumanRefusal } from "../internal/human-refusal-diagnostics/runLocatedHumanRefusal";
import { requireHumanValidation } from "../internal/human-refusal-diagnostics/requireHumanValidation";

/**
 * @evidence contracts/development/testing.md#behavioral-verification Samples displayed bones in a final hold with and without the author's freeze.
 * @evidence contracts/development/testing.md#independent-expectations The standing action finishes at 0.5 s. Its feet keep their final points while upper-body motion remains below 1 cm. The authored zero-sway control stays bit-exact.
 */
test("a free standing hold breathes while a zero-sway reference stays fixed", async () => {
  const { state } = await standingPerformanceState();
  const performer: IAutoMovieMotionHumanPerformer = state.performers[0]!;
  const reader = (sway?: number, props?: IAutoMovieMotionHumanProp[]) => {
    const result = AutoMovieMotionHumanPerformance.prepare({
      seed: "standing hold",
      performers: [performer],
      ...(props === undefined ? {} : { props }),
      composition: AutoMovieMotionHumanChain.subject(performer.subject).play({
        name: "stand",
        template: AutoMovieMotionHumanEveryday.stand,
        params: { hold: 0.5, ...(sway === undefined ? {} : { sway }) },
      }).node,
    });
    if (!result.success) assert.fail(JSON.stringify(result.errors));
    assert.equal(result.value.end, 0.5);
    return result.value.pose(performer.subject);
  };
  const free = reader();
  const still = reader(0);
  const ball: IAutoMovieMotionHumanProp = {
    ...stockCourtBall(),
    held: { subject: performer.subject, side: "right", site: "grip" },
  };
  const loaded = reader(undefined, [ball]);
  const bind = preparePoseBones(performer.body, ["head", "leftFoot", "rightFoot"]);
  const at = bind(free(0.5));
  const later = bind(free(2.5));
  for (const foot of ["leftFoot", "rightFoot"] as const)
    assert.deepEqual(later[AutoMovieEngineBoneIndex[foot]], at[AutoMovieEngineBoneIndex[foot]]);
  const headTravel: number = AutoMovieEngineVector3.distance(
    later[AutoMovieEngineBoneIndex.head]!.worldPosition,
    at[AutoMovieEngineBoneIndex.head]!.worldPosition,
  );
  assert.ok(0 < headTravel && headTravel < 0.01, `quiet hold moved ${headTravel} m`);
  assert.deepEqual(free(2.5), free(2.5));
  assert.deepEqual(still(2.5), still(0.5));
  assert.deepEqual(loaded(2.5), loaded(0.5), "an authored hold keeps its grasp frame");
});

/**
 * @evidence contracts/development/testing.md#behavioral-verification Prepares three initial ball placements and reads each resulting prop frame, the rejected hand assignment and the loose ball from the next action.
 * @evidence contracts/development/testing.md#independent-expectations Two roles occupy distinct hands. The third ball has an independent world frame and loses only its unsatisfied assignment.
 */
test("a conflicting initial grip preserves both admissible held props", async () => {
  const { state } = await standingPerformanceState();
  const performer: IAutoMovieMotionHumanPerformer = state.performers[0]!;
  const ball: IAutoMovieMotionHumanProp = stockCourtBall();
  const props: IAutoMovieMotionHumanProp[] = [
    { ...ball, subject: "left", held: { subject: performer.subject, side: "left", site: "grip" } },
    { ...ball, subject: "conflict", held: { subject: performer.subject, side: "left", site: "grip" } },
    { ...ball, subject: "right", held: { subject: performer.subject, side: "right", site: "grip" } },
  ];
  const result = AutoMovieMotionHumanPerformance.prepare({
    seed: "initial custody recovery",
    performers: [performer],
    props,
    composition: AutoMovieMotionHumanChain.subject(performer.subject).play({
      name: "inspect-ball",
      template(context): IAutoMovieMotionHumanPrepared {
        for (const side of ["left", "right"] as const)
          assert.deepEqual(context.prop(side).holderAt?.(context.offset), {
            subject: performer.subject, side,
          });
        const loose = context.prop("conflict");
        assert.equal(loose.prop.held, undefined);
        assert.equal(loose.holderAt?.(context.offset), undefined);
        assert.deepEqual(loose.frame(context.offset), ball.frame);
        return requireMotionValue(AutoMovieMotionHumanEveryday.stand({ ...context, params: { sway: 0 } }));
      },
      params: {},
      anchor: "inspection",
    }).node,
  });
  if (result.success) assert.fail("the left hand cannot hold two balls");
  assert.deepEqual(result.errors.map(({ kind, axis }) => [kind, axis]), [
    ["parameter", "props.conflict.held"],
  ]);
  assert.deepEqual(result.value.prop("conflict")(0), ball.frame);
  assert.deepEqual(result.value.segments(performer.subject).map(({ id }) => id), ["inspection"]);
  const first: IAutoMovieRigidTransform = result.value.prop("left")(0);
  const second: IAutoMovieRigidTransform = result.value.prop("right")(0);
  const left: IAutoMovieVector3 = first.position;
  const right: IAutoMovieVector3 = second.position;
  assert.ok(ball.shapes?.length);
  for (const a of ball.shapes)
    for (const b of ball.shapes)
      assert.ok(
        AutoMovieEnginePhysics.prepareShapePairContact(a, b)(first, second).distance >= 0,
        "both balls clear one another on entry",
      );
  assert.ok(Math.abs(left.x - right.x) > 0.2, `the left and right balls follow opposite hands: ${JSON.stringify({ left, right })}`);
  assert.ok(left.y > 0.5 && right.y > 0.5, "both fitted grips keep their balls above the floor");
});

test("an unknown holder leaves the ball at its initial frame", async (): Promise<void> => {
  const { state }: standingPerformanceState.IResult = await standingPerformanceState();
  const ball: IAutoMovieMotionHumanProp = stockCourtBall();
  const result: ReturnType<typeof AutoMovieMotionHumanPerformance.prepare> =
    AutoMovieMotionHumanPerformance.prepare({
      seed: "unknown initial holder",
      performers: [...state.performers],
      props: [{ ...ball, held: { subject: "missing", side: "left", site: "grip" } }],
      composition: { type: "sequence", parts: [] },
    });
  assert.ok(!result.success);
  assert.equal(result.errors.length, 1);
  const error: IAutoMovieMotionError = result.errors[0]!;
  assert.equal(error.kind, "participant");
  assert.equal(error.axis, "props.ball.held.subject");
  assert.equal(error.value, "missing");
  assert.equal(error.location?.filmTime, 0);
  assert.deepEqual(error.location?.point, ball.frame.position);
  assert.deepEqual(result.value.prop(ball.subject)(0), ball.frame);
  assert.deepEqual(result.value.play(ball.subject).events, []);
});

test("plays the motion a failed template actually prepared", async () => {
  const { state } = await standingPerformanceState();
  const performer: IAutoMovieMotionHumanPerformer = state.performers[0]!;
  const ball: IAutoMovieMotionHumanProp = stockCourtBall();
  const track: IAutoMovieMotionHumanPreparedProp = {
    type: "prop",
    prop: ball.subject,
    start: 0,
    end: 0.5,
    position: {
      times: [0, 0.5],
      width: 3,
      degree: 0,
      coefficients: [2, 0, 0],
    },
    rotation: {
      times: [0, 0.5],
      width: 4,
      degree: 0,
      coefficients: [0, 0, 0],
      origins: [0, 0, 0, 1],
    },
  };
  const result = AutoMovieMotionHumanPerformance.prepare({
    seed: "playable authored attempt",
    performers: [performer],
    props: [ball],
    composition: AutoMovieMotionHumanChain.subject(performer.subject).play({
      name: "supported-attempt",
      anchor: "attempt",
      params: {},
      template: (context: IAutoMovieMotionHumanActionContext): IAutoMovieResult.IFailure<IAutoMovieMotionHumanPrepared, IAutoMovieMotionError> => {
        // Hold the entered pose exactly. Even with zero sway a stand settles
        // over the feet during this entire half-second attempt.
        const phases: IAutoMovieMotionHumanPhases<"start" | "held" | "end"> =
          requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
            phases: [{ name: "held", length: 0.5, fixed: true }],
          }));
        const stand: IAutoMovieMotionHumanPrepared =
          requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
            phases,
            base: AutoMovieMotionHumanBase.entered(context, { phases }),
            parts: [],
          }));
        return {
          success: false,
          value: { ...stand, tracks: [...stand.tracks, track] },
          errors: [toHumanMotionError({
            kind: "reach",
            axis: "target",
            value: 2,
            reason: "The target is outside the arm's reach.",
            fix: "Move the target closer.",
          })],
        };
      },
    }).node,
  });
  assert.ok(!result.success);
  assert.deepEqual(result.errors.map((error) => error.axis), ["target"]);
  assert.equal(result.errors[0]?.location?.subject, performer.subject);
  assert.equal(result.errors[0]?.location?.filmTime, 0);
  const segment = result.value.segments(performer.subject)[0];
  assert.equal(segment?.end, 0.5);
  assert.equal(segment?.motion.events.length, 0);
  assert.ok(segment?.motion.tracks.every((part) => part.type !== "prop"));
  assert.deepEqual(result.value.prop(ball.subject)(0.25), ball.frame);
  assert.ok(!result.value.time({ of: "attempt", event: "end" }).success);
  assert.deepEqual(result.value.pose(performer.subject)(0.25), result.value.pose(performer.subject)(0.4));
});

test("keeps a settled preparation refusal out of the published schedule", async () => {
  const { state } = await standingPerformanceState();
  const performer: IAutoMovieMotionHumanPerformer = state.performers[0]!;
  const finding: IAutoMovieMotionError = toHumanMotionError({
    kind: "reach",
    axis: "target",
    value: 2,
    reason: "The placed target is outside the arm's reach.",
    fix: "Move the placed target closer.",
  }, 0.2, { x: 0, y: 1, z: 2 });
  const result = AutoMovieMotionHumanPerformance.prepare({
    seed: "settled reach refusal",
    performers: [performer],
    composition: AutoMovieMotionHumanChain.subject(performer.subject).play({
      name: "settled-attempt",
      anchor: "settled-attempt",
      params: { hold: 0.5, sway: 0 },
      template: (context) => {
        const motion: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanEveryday.stand(context));
        return context.settled === true
          ? { success: false, value: motion, errors: [finding] }
          : motion;
      },
    }).node,
  });
  assert.equal(result.success, false);
  assert.deepEqual(result.errors.map((error) => error.location), [{
    subject: performer.subject,
    act: "settled-attempt",
    instance: 1,
    filmTime: 0.2,
    point: { x: 0, y: 1, z: 2 },
  }]);
  assert.deepEqual(result.value.schedule.entries, []);
  assert.equal(result.value.segments(performer.subject)[0]?.end, 0.5);
  assert.equal(result.value.segments(performer.subject)[0]?.motion.events.length, 0);
  assert.equal(result.value.time({ of: "settled-attempt", event: "end" }).success, false);
});

test("collects refusals without publishing an unrealized action or its event", async () => {
  const { state } = await standingPerformanceState();
  const performer: IAutoMovieMotionHumanPerformer = state.performers[0]!;
  const chain = AutoMovieMotionHumanChain.subject(performer.subject);
  const stand: IAutoMovieMotionHumanPlaying = {
    name: "stand",
    template: AutoMovieMotionHumanEveryday.stand,
    params: { hold: 0.5, sway: 0 },
  };
  const failing = chain
    .play({ ...stand, anchor: "first" })
    .over((overlay) => overlay.play({
      name: "whole-body-overlay",
      template: AutoMovieMotionHumanEveryday.stand,
      params: { hold: 0.3 },
    }))
    .play({
      name: "unreachable-touch",
      anchor: "touch",
      params: {},
      template(): IAutoMovieResult<IAutoMovieMotionHumanPrepared, IAutoMovieMotionError, null> {
        return {
          success: false,
          value: null,
          errors: [toHumanMotionError({
            kind: "reach",
            axis: "target",
            value: 2,
            reason: "the touch is beyond reach",
            fix: "move the target closer",
          })],
        };
      },
    })
    .play({ ...stand, anchor: "dependent" })
    .sync({ of: "touch", event: "contact" })
    .play({ ...stand, name: "invalid-cut" })
    .until({ type: "event", event: "unknown-cut" })
    .play({
      ...stand,
      name: "negative-sway",
      params: { hold: 0.5, sway: -0.01 },
    })
    .play({ ...stand, name: "next", anchor: "next" });
  const input: IAutoMovieMotionHumanPerformance.IInput = {
    seed: "preparation-refusals",
    performers: [performer],
    composition: failing.node,
  };
  const refused = AutoMovieMotionHumanPerformance.prepare(input);
  assert.equal(refused.success, false);
  if (refused.success) return;
  assert.deepEqual(
    refused.errors.map(({ kind, axis }) => [kind, axis]),
    [
      ["channel", "over"],
      ["reach", "target"],
      ["participant", "of"],
      ["parameter", "event"],
      ["parameter", "sway"],
    ],
  );
  assert.deepEqual(
    refused.value.segments(performer.subject).map(({ id }) => id),
    ["first", "next"],
  );
  const missingContact = refused.value.time({ of: "touch", event: "contact" });
  assert.ok(!missingContact.success && missingContact.value === null);
  assert.equal(missingContact.errors[0]?.axis, "of");
  const reach = refused.errors.find(({ kind }) => kind === "reach")!;
  assert.equal(reach.performer, performer.subject);
  assert.equal(reach.domain, "motion");
  assert.equal(reach.severity, "error");
  assert.equal(reach.location?.filmTime, 0.5);
  assert.ok(reach.location?.point);
  const instants: readonly number[] = [0, 0.25, 0.5, 0.75, 0.99];
  const display = refused.value.frame({
    people: [{ subject: performer.subject, bones: "all", contacts: true }],
    instants,
  });
  assert.equal(display.success, true);
  if (!display.success) return;
  assert.ok(display.value !== null);
  const contacts: Map<string, IAutoMovieVector3> = new Map();
  for (const time of instants) {
    const shown: IAutoMovieMotionHumanPerformance.IDisplayedFrame = display.value(time).people[0]!;
    const bones: readonly IAutoMovieResolvedBone[] = shown.bones!.filter((bone) => bone !== undefined);
    assert.ok(bones.length > 20);
    for (const { worldPosition, worldRotation } of bones)
      assert.ok([...Object.values(worldPosition), ...Object.values(worldRotation)].every(Number.isFinite));
    const planted: readonly IAutoMovieMotionHumanPerformance.IDisplayedContact[] =
      shown.contacts!.active.filter(({ window }) => window.contact.kind === "plant");
    assert.deepEqual(planted.map(({ window }) => window.contact.part).sort(), ["leftFoot", "rightFoot"]);
    for (const { effector, support, window } of planted) {
      assert.equal(window.contact.support.kind, "ground");
      assert.ok(effector.geometry.type !== "unavailable");
      assert.ok(support.geometry.type !== "unavailable");
      const { point } = effector.geometry;
      assert.ok(
        AutoMovieEngineVector3.distance(point, support.geometry.point) <= 0.006,
        "the displayed sole remains on its published receiving point",
      );
      assert.ok(Math.abs(point.y) <= 0.006, `grounded at ${time} s`);
      const before: IAutoMovieVector3 = contacts.get(window.contact.part) ?? point;
      assert.ok(Math.hypot(point.x - before.x, point.z - before.z) <= 0.005, `planted at ${time} s`);
      contacts.set(window.contact.part, before);
    }
  }
  const continued = AutoMovieMotionHumanPerformance.prepare({
    ...input,
    composition: chain.play({ ...stand, params: { hold: 0.5, sway: 0.4 } }).node,
  });
  assert.equal(continued.success, true);
  assert.deepEqual(
    continued.warnings?.map(({ severity, axis, value }) => [severity, axis, value]),
    [["warning", "sway", 0.4]],
  );
  assert.equal(continued.value.end, 0.5);
  assert.throws(
    () => AutoMovieMotionHumanPerformance.prepare({
      ...input,
      composition: chain.play({ ...stand, params: { hold: 0.5, sway: Number.MAX_VALUE } }).node,
    }),
    (error: unknown): boolean => isHumanMotionAbort(error) &&
      error.structural && error.axis === "sway",
  );
  assert.throws(
    () => AutoMovieMotionHumanPerformance.prepare({
      ...input,
      composition: chain.play(stand).until({ type: "share", ratio: Number.NaN }).node,
    }),
    (error: unknown): boolean => isHumanMotionAbort(error) &&
      error.structural && error.kind === "cut" && error.axis === "until",
  );
  assert.throws(
    () => AutoMovieMotionHumanPerformance.prepare({
      ...input,
      composition: {
        type: "at",
        anchor: "absent",
        offset: 0,
        part: {
          type: "sequence",
          parts: [
            chain.play(stand).node,
            AutoMovieMotionHumanChain.subject("missing").play(stand).node,
          ],
        },
      },
    }),
    (error: unknown): boolean => isHumanMotionAbort(error) &&
      error.structural && error.performer === "missing" && error.axis === "performer",
  );
});

test("keeps a playable attempt separate from the following schedule entry", async () => {
  const { state } = await standingPerformanceState();
  const performer: IAutoMovieMotionHumanPerformer = state.performers[0]!;
  const chain = AutoMovieMotionHumanChain.subject(performer.subject);
  const result: ReturnType<typeof AutoMovieMotionHumanPerformance.prepare> =
    AutoMovieMotionHumanPerformance.prepare({
      seed: "attempt and realization",
      performers: [performer],
      composition: chain.play({
        name: "stand",
        params: { hold: 0.5 },
        anchor: "attempt",
        template: (context) => ({
          success: false,
          value: requireMotionValue(AutoMovieMotionHumanEveryday.stand(context)),
          errors: [toHumanMotionError({
            kind: "reach",
            axis: "target",
            value: 2,
            reason: "The target exceeds the available reach.",
            fix: "Move the target closer.",
          })],
        }),
      }).play({
        name: "stand",
        params: { hold: 0.25 },
        anchor: "next",
        template: AutoMovieMotionHumanEveryday.stand,
      }).node,
    });
  assert.equal(result.success, false);
  assert.deepEqual(result.errors.map(({ axis }) => axis), ["target"]);
  const [attempt, next] = result.value.segments(performer.subject);
  assert.equal(attempt?.end, 0.5);
  assert.notEqual(attempt?.entry, next?.entry);
  assert.deepEqual(result.value.schedule.entries.map(({ index, start, intent }) => ({ index, start, anchor: intent.anchor })), [
    { index: next!.entry, start: 0.5, anchor: "next" },
  ]);
  assert.equal(result.value.time({ of: "attempt", event: "end" }).success, false);
});

test("carries an independent warning when the action cannot produce a pose", async () => {
  const { state } = await standingPerformanceState();
  const performer: IAutoMovieMotionHumanPerformer = state.performers[0]!;
  const result: ReturnType<typeof AutoMovieMotionHumanPerformance.prepare> =
    AutoMovieMotionHumanPerformance.prepare({
      seed: "warning beside refusal",
      performers: [performer],
      composition: AutoMovieMotionHumanChain.subject(performer.subject).play({
        name: "stand",
        params: {},
        template: () => ({
          success: false,
          value: null,
          errors: [toHumanMotionError({
            kind: "reach", axis: "target", value: 2,
            reason: "The target exceeds the available reach.",
            fix: "Move the target closer.",
          })],
          warnings: [toHumanMotionError({
            kind: "parameter", axis: "sway", value: 0.4,
            reason: "The requested stance has unusually wide sway.",
            fix: "Use a smaller sway for a quiet stance.",
          }, undefined, undefined, "warning")],
        }),
      }).node,
    });
  assert.equal(result.success, false);
  assert.deepEqual(result.errors.map(({ axis }) => axis), ["target"]);
  assert.deepEqual(result.warnings?.map(({ axis }) => axis), ["sway"]);
  assert.deepEqual(result.value.schedule.entries, []);
});

/**
 * Read a moving performer's region through the placed performance's aim API.
 * The authored performer moves one metre each second. The viewer catches up
 * after a quarter second of travel and reads the same pose on a backward seek.
 */
describe("perform aim", () => {
  test("Read a moving performer's region through the placed performance's aim API", async () => {
    const { state, context } = await standingPerformanceState();
    const actor = state.performers[0]!;
    const other = new AutoMovieMotionHumanPerformance({
      seed: "aim",
      performers: [
        actor,
        { ...actor, subject: "other", at: { x: 3, y: 0, z: 0 } },
      ],
      composition: AutoMovieMotionHumanChain.subject("other").play({
        name: "translate",
        params: {},
        template(context: IAutoMovieMotionHumanActionContext) {
          const phases: IAutoMovieMotionHumanPhases<"start" | "end" | "travel"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
            phases: [{ name: "travel", length: 1, fixed: true, event: false }],
          }));
          const entry = context.entry.posture;
          return requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
            phases,
            base: prepareHumanPlan({
              end: phases.end,
              events: [],
              contacts: [],
              posture: (time) => ({
                ...entry,
                root: { ...entry.root, x: entry.root.x + time },
              }),
            }),
            parts: [],
          }));
        },
      }).node,
    });
    const region = actor.body.surfaces.regions.chin;
    const place = AutoMovieEngineKinematics.prepareResolveAutoMovieHumanoidSurfacePlace(region);
    const bones = other.bones("other");
    const own = prepareHumanAimPerformer(actor.body, () => {
      throw new Error("A target on another performer should use their placed bones");
    });
    const read = other.prepareAim(
      { kind: "person", subject: "other", region: "chin" },
      own,
    );
    const placeAt = (time: number) => place(bones(time)[AutoMovieEngineBoneIndex[region.bone]]!);

    for (const [asked, earlier] of [[0.75, 0.5], [0.1, 0], [0.5, 0.25], [0.75, 0.5]] as const) {
      const actual: Extract<ReturnType<typeof read>, { success: true }>["value"] = requireMotionValue(read(asked, context.entry.posture));
      const expected = placeAt(earlier);
      assert.ok(vclose(actual.point, expected.point, 1e-12) &&
          vclose(actual.normal, expected.normal, 1e-12) &&
          nclose(placeAt(asked).point.x - actual.point.x, asked - earlier, 1e-12), "perceived point, outward normal and authored horizontal travel at " + asked);
    }
  });
});

/**
 * A ball held at entry keeps its displayed grip during a root-only arc.
 *
 * Scenarios:
 * 1. An initial right-hand grip requests exact displayed-hand following on a
 *    constant-rate vertical arc with no authored arm or digit tracks before release.
 * 2. The prop stays at the same offset from the displayed wrist and leaves
 *    from that offset at the declared second.
 * 3. An authored post-release finger motion adds to the initial angle without
 *    affecting earlier samples when seeking backwards.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Names the inherited grip, root-only track and release boundary.
 * @evidence contracts/development/testing.md#behavioral-verification Composes public Flight and Custody commands for a stock ball and reads the actual performance pose and prop.
 * @evidence contracts/development/testing.md#independent-expectations The fitted entry digit, initial wrist-relative ball transform, authored finger offset and release cue determine the expected observations.
 */
describe("perform airborne launch grip", () => {
  function digit(pose: IAutoMoviePose): number {
    return (
      pose.joints.find(({ bone }) => bone === "rightIndexProximal")?.flexion ?? 0
    );
  }

  test("A ball held at entry keeps its displayed grip during a root-only arc", async () => {
    const body = await humanFixtureBody("m-average");
    const ball = {
      ...stockCourtBall(),
      held: { subject: "actor", side: "right", site: "grip" } as const,
    };
    const lift: number = 0.1;
    const release: number = 0.12;
    const open: number = 4;
    let entered: number | undefined;
    const chain: AutoMovieMotionHumanChain = AutoMovieMotionHumanChain.subject(
      "actor",
    ).play({
      name: "launch",
      params: {},
      template: (context): IAutoMovieMotionHumanPrepared => {
        entered = digit(context.entry.pose);
        const phases: IAutoMovieMotionHumanPhases<"start" | "end" | "held" | "flight"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
          phases: [
            { name: "held", length: release, fixed: true },
            { name: "flight", length: 0.08, fixed: true },
          ],
        }));
        const base: IAutoMovieMotionHumanPreparedPart =
          requireMotionValue(AutoMovieMotionHumanFlight.arc(context, {
            phases,
            start: "start",
            end: "end",
            gravity: 0,
            velocity: { x: 0, y: lift, z: 0 },
          }));
        const launch: IAutoMovieMotionHumanPreparedPart =
          requireMotionValue(AutoMovieMotionHumanCustody.prepareLaunch(
            AutoMovieMotionHumanAuthoring.over(context, [base]),
            {
              phases,
              prop: ball.subject,
              time: "flight",
              sides: ["right"],
              followDisplayedHand: true,
              aim: {
                type: "target",
                duration: 0.25,
                target: {
                  type: "world",
                  transform: {
                    position: { x: 0, y: 1, z: 1 },
                    rotation: { x: 0, y: 0, z: 0, w: 1 },
                  },
                },
              },
            },
          ));
        return requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
          phases,
          base,
          parts: [
            launch,
            requireMotionValue(AutoMovieMotionHumanPose.add(context, {
              phases,
              start: "flight",
              end: "end",
              rise: 0.01,
              fall: 0.01,
              peak: 1,
              angles: { rightIndexProximal: [-open, 0, 0] },
            })),
          ],
        }));
      },
    });
    const take = new AutoMovieMotionHumanPerformance({
      seed: "airborne-grip",
      performers: [
        {
          subject: "actor",
          body,
          at: { x: 0, y: 0, z: 0 },
          yaw: 0,
          proficiency: { type: "level", level: "elite" },
        },
      ],
      props: [ball],
      composition: chain.node,
    });
    if (entered === undefined || entered <= 0)
      throw new Error("The fitted entry must close the index finger.");
    const flexion: number = entered;
    const pose = take.pose("actor");
    const prop = take.prop(ball.subject);
    const bones = body.poseResolution.prepareBones(["rightHand"]);
    function wrist(shown: IAutoMoviePose): IAutoMovieRigidTransform {
      const hand: IAutoMovieResolvedBone =
        bones.map(shown)[AutoMovieEngineBoneIndex.rightHand]!;
      return { position: hand.worldPosition, rotation: hand.worldRotation };
    }
    const offset: IAutoMovieRigidTransform =
      AutoMovieEngineRigidTransform.prepareRelative(wrist(pose(0)))(prop(0));
    for (const t of [0.16, 0.05, release, 0.1, 0]) {
      const shown: IAutoMoviePose = pose(t);
      assert.ok(nclose(digit(shown), t === 0.16 ? flexion - open : flexion, 1e-9), `seek ${t} displays the inherited or authored index flexion`);
      if (t > release) continue;
      const relative: IAutoMovieRigidTransform =
        AutoMovieEngineRigidTransform.prepareRelative(wrist(shown))(prop(t));
      const gap: number = AutoMovieEngineVector3.distance(
        relative.position,
        offset.position,
      );
      assert.ok(gap <= 1e-9 && qclose(relative.rotation, offset.rotation, 1e-9), `seek ${t} keeps the ball relative to the displayed wrist (gap ${gap} m)`);
    }
    const receipt = take
      .play(ball.subject)
      .events.find((event) => event.kind === "launch");
    assert.deepEqual(receipt?.time, release, "the release remains on its named cue");
  });
});

test("a refused hand takeover preserves the preceding motion and its events", async () => {
  const { state } = await standingPerformanceState();
  const performer: IAutoMovieMotionHumanPerformer = state.performers[0]!;
  const ball: IAutoMovieMotionHumanProp = {
    ...stockCourtBall(),
    held: { subject: performer.subject, side: "right", site: "grip" },
  };
  const wait: IAutoMovieMotionHumanPrepared = {
    ...preparedMotion.of([]),
    events: [{ name: "kept", time: 0.8 }],
    interrupts: requireMotionValue(AutoMovieMotionHumanCut.table({
      rows: [{ target: "occupy", window: "anytime", blend: 0 }],
    })),
  };
  const occupy: IAutoMovieMotionHumanPrepared = {
    ...preparedMotion.of([]),
    contacts: [
      { part: "rightHand", kind: "plant", start: 0, end: 1, support: { kind: "ground" } },
    ],
  };
  const composition = AutoMovieMotionHumanChain.subject(performer.subject)
    .play({ name: "wait", anchor: "wait", params: {}, template: () => wait })
    .play({ name: "occupy", anchor: "occupy", params: {}, template: () => occupy })
    .sync({ of: "bell", event: "cut" })
    .play({ name: "after", params: {}, template: () => preparedMotion.of([]) });
  const result = AutoMovieMotionHumanPerformance.prepare({
    seed: "occupied-hand-cut",
    performers: [performer],
    props: [ball],
    cues: { bell: [{ name: "cut", time: 0.5 }] },
    composition: composition.node,
  });
  assert.equal(result.success, false);
  if (result.success) return;
  assert.deepEqual(
    result.errors.map(({ kind, act, axis, value }) => [kind, act, axis, value]),
    [["affordance", "occupy", "hand", "right"]],
  );
  assert.deepEqual(
    result.value.segments(performer.subject).map(({ id, entryTime, end }) => [id, entryTime, end]),
    [["wait", 0, 1], ["after", 1, 2]],
  );
  assert.equal(requireHumanValidation(result.value.time({ of: "wait", event: "kept" })), 0.8);
  const display = result.value.frame({
    people: [{ subject: performer.subject, bones: ["rightHand"] }],
    props: [{ subject: ball.subject, frame: true }],
  });
  assert.equal(display.success, true);
  if (!display.success) return;
  assert.ok(display.value !== null);
  const relative = (time: number): IAutoMovieRigidTransform => {
    const { people, props } = display.value(time);
    const hand = people[0]!.bones![AutoMovieEngineBoneIndex.rightHand]!;
    return AutoMovieEngineRigidTransform.prepareRelative({
      position: hand.worldPosition,
      rotation: hand.worldRotation,
    })(props[0]!.frame!);
  };
  const before = relative(0.49);
  const after = relative(0.51);
  assert.ok(vclose(before.position, after.position, 1e-9));
  assert.ok(qclose(before.rotation, after.rotation, 1e-9));
});

/**
 * An action synced by its own instant enters through its performer's lead-in at
 * the start the alignment settles on, and the lead-in's cut table is read
 * there, not at the unaligned target.
 *
 * A 2.3 s `tread` lead-in may be cut into `block` over [0, raise], its `raise`
 * event at share 0.25 (0.575 s). `block` reaches its `arrive` 1.25 s after it
 * starts and holds 0.25 s more. The composition treads, then syncs `block`'s
 * `arrive` to a bell's beat.
 *
 * Scenarios:
 *
 * 1. With the beat at 1.6 s, `block` starts at 0.35 s, share 0.152 of the tread
 *    and inside its window, though the beat itself lies at share 0.696, past
 *    `raise`: `arrive` falls on 1.6 s and the tread plays until 0.35 s.
 * 2. Trial timing reads the beat and then the settled start. The placed
 *    context and the final preparation use the settled start.
 * 3. With the beat at 2 s, `block` would start at 0.75 s, share 0.326, past
 *    `raise`: the cut is refused at that share, its window listed.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Names the aligned and refused cuts and the timing trial.
 * @evidence contracts/development/testing.md#behavioral-verification Plays a two-action chain against two cue times and reads the placed segments, named event, and cut refusal.
 * @evidence contracts/development/testing.md#independent-expectations Subtracting the 1.25 s event lead from the beat gives 0.35 s and 0.75 s; the cut window ends at 0.575 s.
 */
describe("perform align lead in", () => {
  /** The lead-in's duration, seconds. */
  const TREAD: number = 2.3;

  /** The share of the lead-in at its `raise` event. */
  const RAISE: number = 0.25;

  /** The time from `block`'s start to its `arrive`, seconds. */
  const LEAD: number = 1.25;

  test("An action synced by its own instant enters through its performer's lead-in at the start the alignment settles on, and the lead-in's cut table is read there, not at the unaligned target", async () => {
    const { state } = await standingPerformanceState();
    const performer = state.performers[0]!;
    const starts: number[] = [];
    function hold(
      context: IAutoMovieMotionHumanActionContext,
      length: number,
      event: string,
      time: number,
    ): IAutoMovieMotionHumanPrepared {
      const phases: IAutoMovieMotionHumanPhases<"start" | "end" | "held"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
        phases: [{ name: "held", length, fixed: true, event: false }],
      }));
      const base = AutoMovieMotionHumanBase.entered(context, { phases });
      return requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
        phases,
        base: { ...base, events: [{ name: event, time }] },
        parts: [],
      }));
    }
    function play(beat: number): AutoMovieMotionHumanPerformance {
      const chain = AutoMovieMotionHumanChain.subject(performer.subject)
        .play({
          name: "tread",
          params: {},
          template: (context) => ({
            ...hold(context, TREAD, "raise", TREAD * RAISE),
            interrupts: {
              block: [
                { window: { start: 0, end: "raise" }, kind: "inertialize", entry: 0 },
              ],
            },
          }),
        })
        .play({
          name: "block",
          anchor: "block",
          params: {},
          template: (context) => {
            starts.push(context.offset);
            return hold(context, LEAD + 0.25, "arrive", LEAD);
          },
        })
        .sync({ of: "bell", event: "beat", align: "arrive" });
      return new AutoMovieMotionHumanPerformance({
        seed: "align-lead-in",
        performers: [performer],
        cues: { bell: [{ name: "beat", time: beat }] },
        composition: chain.node,
      });
    }

    // 1. Entered inside the window at the aligned start.
    const performance = play(1.6);
    const segments = performance.segments(performer.subject);
    const [lead, synced] = segments;
    const arrive: number = requireHumanValidation(performance.time({ of: "block", event: "arrive" }));
    assert.ok(segments.length === 2 &&
        synced !== undefined &&
        lead !== undefined &&
        nclose(synced.entryTime, 0.35, HUMAN_SCHEDULE_CUT_TOLERANCE) &&
        nclose(arrive, 1.6, HUMAN_SCHEDULE_CUT_TOLERANCE) &&
        nclose(lead.end, synced.entryTime, 1e-12), "block starts at 0.35 s, arrives on the beat, and the tread plays until it");

    // 2. Trials start at the beat and settle at the retained placement.
    assert.ok(starts.length >= 2 &&
        nclose(starts[0]!, 1.6, 1e-12) &&
        starts.slice(1).every((start) =>
          nclose(start, 0.35, HUMAN_SCHEDULE_CUT_TOLERANCE),
        ) &&
        nclose(synced!.context.offset, 0.35, HUMAN_SCHEDULE_CUT_TOLERANCE), "the only preparation at the beat is the initial trial");

    // 3. The start itself past the window.
    const refused: IAutoMovieMotionError | undefined = play(2).errors[0];
    assert.ok(refused?.kind === "cut" &&
        refused.reason.includes(
          "tread cannot be cut into block at share 0.326",
        ) &&
        refused.reason.includes("[0, raise]"), "a start past raise is refused at its own share");
  });
});

/**
 * An action synced by its own named instant uses a plan at the accepted start.
 *
 * Scenarios:
 *
 * 1. Align a contracting timing law and an oscillating law with a real root.
 * 2. Refuse a discontinuous timing law whose sign change encloses no root.
 * 3. Preserve the feasible timing range when the event needs an earlier start.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Names alignment of an action's named event and distinguishes contracting and oscillating timing laws, a discontinuity without a root, and a start required before the film.
 * @evidence contracts/development/testing.md#behavioral-verification Builds a performance with an action whose lead depends on film time. Reads its scheduled start and the named event of the final plan, and checks the located cut refusal for a discontinuous or too-early cue.
 * @evidence contracts/development/testing.md#independent-expectations With a 2 s cue the contracting and oscillating timing functions both give a 1.5 s launch and a 0.5 s lead. The discontinuous timing jumps from a 0.25 s lead to a 0.75 s lead at 1.5 s, so every resulting event lies outside the permitted target tolerance.
 */
describe("perform align start residual", () => {
  test("An action synced by its own named instant uses a plan at the accepted start", async () => {
    const performer: IAutoMovieMotionHumanPerformer = {
      subject: "actor",
      body: await humanFixtureBody("m-average"),
      at: { x: 0, y: 0, z: 0 },
      yaw: 0,
      proficiency: { type: "level", level: "trained" },
    };
    function play(
      lead: (start: number) => number,
      target: number = 2,
    ): AutoMovieMotionHumanPerformance {
      const action = AutoMovieMotionHumanChain.subject(performer.subject)
        .play({
          name: "measureLead",
          anchor: "measured",
          params: {},
          template(context: IAutoMovieMotionHumanActionContext) {
            const delay: number = lead(context.offset);
            const phases: IAutoMovieMotionHumanPhases<"start" | "end" | "held"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
              phases: [{ name: "held", length: delay + 0.25, fixed: true, event: false }],
            }));
            const base = AutoMovieMotionHumanBase.entered(context, { phases });
            return requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
              phases,
              base: { ...base, events: [{ name: "arrive", time: delay }] },
              parts: [],
            }));
          },
        })
        .sync({ of: "bell", event: "beat", align: "arrive" });
      return new AutoMovieMotionHumanPerformance({
        seed: "align-start-residual",
        performers: [performer],
        cues: { bell: [{ name: "beat", time: target }] },
        composition: action.node,
      });
    }

    function verify(label: string, lead: (start: number) => number): void {
      const performance = play(lead);
      const placed = performance.segments(performer.subject)[0]!;
      assert.ok(nclose(placed.entryTime, 1.5, HUMAN_SCHEDULE_CUT_TOLERANCE) &&
          nclose(
            requireHumanValidation(performance.time({ of: "measured", event: "arrive" })),
            2,
            HUMAN_SCHEDULE_CUT_TOLERANCE,
          ), label);
    }
    verify("contracting alignment", (start) => 0.5 + 0.25 * (start - 1.5));
    const endpointReads: Map<number, number> = new Map();
    verify("continuous oscillation", (start): number => {
      if (start === 1 || start === 2)
        endpointReads.set(start, (endpointReads.get(start) ?? 0) + 1);
      return Math.max(0, start - 1);
    });
    assert.deepEqual([...endpointReads], [[2, 1], [1, 1]]);

    function refused(
      lead: (start: number) => number,
      target?: number,
    ): IAutoMovieMotionError {
      const error: IAutoMovieMotionError | undefined = play(lead, target).errors[0];
      assert.ok(error?.kind === "cut" && error.axis === "sync");
      return error;
    }
    assert.deepEqual(refused((start) => (start < 1.5 ? 0.25 : 0.75)).feasible, null, "a discontinuity with opposite signs has no matching event");
    assert.deepEqual(refused(() => 0.75, 0.5).feasible, { kind: "range", minimum: 0.75, maximum: null, unit: "s" }, "a root before the film keeps the timing range");
  });
});

/**
 * Entry carries the outgoing action's joint writes and its open posture.
 *
 * Scenarios:
 *
 * 1. Cut before, at and inside later joint windows on a nonzero film origin.
 * 2. Cut when each window releases, at a collapsed terminal window and after
 *    the predecessor has ended. The open feet and held prop pass on throughout.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Names the mixed posture and joint writes and their entry boundaries.
 * @evidence contracts/development/testing.md#behavioral-verification Places two typed actions through the public performance and reads the second action's entry, the predecessor's authored end and the displayed poses around the cut.
 * @evidence contracts/development/testing.md#independent-expectations The base head angle is 4 degrees. Two overlapping half-open windows add 6 and 3 degrees; the terminal write subtracts 2 degrees at and after the end. Foot goals and the left-hand hold come from the predecessor.
 */
describe("perform composed cut entry", () => {
  /* A full authored posture, with head writes placed in subsequent tracks. */
  function lead(
    context: IAutoMovieMotionHumanActionContext,
  ): IAutoMovieMotionHumanPrepared {
    const phases: IAutoMovieMotionHumanPhases<
      "first" | "second" | "third" | "last" | "start" | "end"
    > =
      requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
        phases: [
          { name: "first", length: 0.25, fixed: true },
          { name: "second", length: 0.25, fixed: true },
          { name: "third", length: 0.25, fixed: true },
          { name: "last", length: 0.25, fixed: true },
        ],
      }));
    const initial: IAutoMovieMotionHumanPosture = context.entry.posture;
    const posture: IAutoMovieMotionHumanPosture = {
      ...initial,
      joints: { ...initial.joints, head: [4, 0, 0] },
    };
    const base: IAutoMovieMotionHumanPreparedPart =
      AutoMovieMotionHumanBase.entered(context, { phases });
    const terminal: IAutoMovieMotionHumanPreparedPart = add("last", "end", -2);
    return requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
      phases,
      base: {
        ...base,
        tracks: [
          {
            type: "posture",
            name: "base",
            slot: 0,
            over: false,
            start: 0,
            end: phases.end,
            channels: [
              "root",
              "trunk",
              "head",
              "leftLeg",
              "rightLeg",
              "leftArm",
              "rightArm",
              "leftHand",
              "rightHand",
            ],
            driven: ["head"],
            read: (): IAutoMovieMotionHumanPosture => posture,
          },
          { type: "goals", of: "base", slot: 0, start: 0, end: phases.end },
        ],
        holds: [{ side: "left", prop: "cup", start: 0 }],
      },
      parts: [
        add("second", "third", 6),
        add("second", "last", 3),
        {
          ...terminal,
          tracks: terminal.tracks.map(
            (track: IAutoMovieMotionHumanPreparedTrack): IAutoMovieMotionHumanPreparedTrack => ({
              ...track,
              start: phases.end,
            }),
          ),
        },
      ],
      interrupts: requireMotionValue(AutoMovieMotionHumanCut.table({
        rows: [{ target: "stop", window: "anytime", blend: 0 }],
      })),
    }));

    function add(
      start: "second" | "last",
      end: "third" | "last" | "end",
      flexion: number,
    ): IAutoMovieMotionHumanPreparedPart {
      return requireMotionValue(AutoMovieMotionHumanPose.add(context, {
        phases,
        start,
        end,
        rise: 0,
        fall: 0,
        angles: { head: [flexion, 0, 0] },
      }));
    }
  }

  /* The next action holds the pose received at the cut. */
  function stop(
    context: IAutoMovieMotionHumanActionContext,
  ): IAutoMovieMotionHumanPrepared {
    const phases: IAutoMovieMotionHumanPhases<"hold" | "start" | "end"> =
      requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
        phases: [{ name: "hold", length: 0.5, fixed: true }],
      }));
    const base: IAutoMovieMotionHumanPreparedPart =
      AutoMovieMotionHumanBase.entered(context, { phases });
    return requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
      phases,
      base: {
        ...base,
        tracks: base.tracks.map(
          (track: IAutoMovieMotionHumanPreparedTrack): IAutoMovieMotionHumanPreparedTrack =>
            track.type === "joint" ? { ...track, driven: false } : track,
        ),
      },
      parts: [],
    }));
  }

  function head(pose: IAutoMoviePose): number {
    return pose.joints.find(({ bone }) => bone === "head")?.flexion ?? 0;
  }

  test("Entry carries the outgoing action's joint writes and its open posture", async () => {
    const actor: IAutoMovieMotionHumanPerformer = {
      subject: "actor",
      body: await humanFixtureBody("m-average"),
      at: { x: 0, y: 0, z: 0 },
      yaw: 0,
      proficiency: { type: "level", level: "trained" },
    };
    const cup: IAutoMovieMotionHumanProp = AutoMovieMotionHumanObject.prop(
      "cup",
      { affordances: [] },
      { type: "floor", at: { x: 0, y: 0, z: 0.5 }, yaw: 0 },
    );
    const origin: number = 0.5;
    const tolerance: number = 1e-6;
    for (const [at, before, exact] of [
      [0.125, 4, 4],
      [0.25, 4, 13],
      [0.375, 13, 13],
      [0.5, 13, 7],
      [0.75, 7, 4],
      [1, 4, 2],
      [1.25, 2, 2],
    ] as const) {
      const cut: number = origin + at;
      const take: AutoMovieMotionHumanPerformance =
        new AutoMovieMotionHumanPerformance({
          seed: "composed-cut-entry",
          performers: [actor],
          props: [cup],
          composition: AutoMovieMotionHumanChain.subject(actor.subject)
            .play({ name: "lead", template: lead, params: {} })
            .sync({ of: "clock", event: "lead" })
            .play({ name: "stop", template: stop, params: {} })
            .sync({ of: "clock", event: "cut" }).node,
          cues: {
            clock: [
              { name: "lead", time: origin },
              { name: "cut", time: cut },
            ],
          },
        });
      const [outgoing, incoming]: readonly IAutoMovieMotionHumanSegment[] =
        take.segments(actor.subject);
      const entry: IAutoMovieMotionHumanEntryState = incoming!.context.entry;
      const shown: (t: number) => IAutoMoviePose = take.pose(actor.subject);
      // A natural end blends from the outgoing left limit of the terminal step.
      const after: number = at === 1 ? before : exact;
      assert.ok(nclose(outgoing!.motion.end, 1, tolerance) &&
          nclose(outgoing!.end, origin + Math.min(at, 1), tolerance) &&
          nclose(entry.time, cut, tolerance) &&
          nclose(head(shown(cut - tolerance)), before, tolerance) &&
          nclose(head(entry.pose), exact, tolerance) &&
          nclose(head(shown(cut + tolerance)), after, tolerance), `displayed entry and authoritative predecessor at ${at} s ${JSON.stringify({
        outgoingEnd: outgoing!.end, localEnd: outgoing!.motion.end, entryTime: entry.time,
        before: head(shown(cut - tolerance)), entry: head(entry.pose),
        after: head(shown(cut + tolerance)), authored: entry.posture.joints.head,
      })}`);
      const initial: IAutoMovieMotionHumanPosture =
        outgoing!.context.entry.posture;
      const { leftLeg, rightLeg } = entry.posture.limbs;
      assert.ok(entry.holds.left === "cup" &&
          entry.feet.left.planted &&
          entry.feet.right.planted &&
          leftLeg !== undefined &&
          rightLeg !== undefined &&
          vclose(leftLeg.point, initial.limbs.leftLeg!.point, tolerance) &&
          vclose(rightLeg.point, initial.limbs.rightLeg!.point, tolerance), `open foot goals and held cup at ${at} s`);
      assert.ok(nclose(entry.posture.joints.head![0], exact, tolerance), `authored head carries into the open posture at ${at} s`);
    }
  });
});

/**
 * One authored pose supplies a display batch and all of its worn props.
 *
 * Scenarios:
 *
 * 1. Two different bone attachments share one posture evaluation with the
 *    explicit performer row or with each other in a prop-only demand.
 * 2. Seeking backward and reading the same second again evaluates once per
 *    call and reproduces both transforms, including quaternion signs.
 * 3. A prerecorded root shift affects the displayed person and leaves both
 *    props on their authored bones.
 * 4. A prop following the exact hand shares the current pose over its grip.
 *    After release it stays at the hand's earlier placement.
 */
describe("perform display carrier reads", () => {
  /** Compare world position and signed quaternion components. */
  function assertTransform(
    actual: IAutoMovieRigidTransform,
    expected: IAutoMovieRigidTransform,
  ): void {
    assert.ok(vclose(actual.position, expected.position, 1e-9));
    for (const axis of ["x", "y", "z", "w"] as const)
      assert.ok(nclose(actual.rotation[axis], expected.rotation[axis], 1e-9));
  }

  test("One authored pose supplies a display batch and all of its worn props", async () => {
    const subject: string = "actor";
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const authoredReads: number[] = [];
    const identity: IAutoMovieRigidTransform = {
      position: { x: 0, y: 0, z: 0 },
      rotation: { x: 0, y: 0, z: 0, w: 1 },
    };
    const attachments = [
      {
        subject: "cap",
        bone: "head",
        offset: {
          position: { x: 0, y: 0.12, z: 0 },
          rotation: { x: 0, y: 0, z: 0, w: -1 },
        },
      },
      {
        subject: "badge",
        bone: "chest",
        offset: {
          position: { x: 0.05, y: 0, z: 0.16 },
          rotation: { x: 0, y: 0.6, z: 0, w: 0.8 },
        },
      },
    ] as const;
    const input: IAutoMovieMotionHumanPerformance.IInput = {
      seed: "display-carrier-reads",
      performers: [
        {
          subject,
          body,
          at: { x: 0, y: 0, z: 0 },
          yaw: 0,
          proficiency: { type: "level", level: "trained" },
        },
      ],
      props: [
        ...attachments.map(
          ({ subject: name, bone, offset }): IAutoMovieMotionHumanProp => ({
            subject: name,
            frame: identity,
            points: {},
            worn: { subject, bone, offset },
          }),
        ),
        { subject: "token", frame: identity, points: {} },
      ],
      composition: AutoMovieMotionHumanChain.subject(subject).play({
        name: "stand",
        params: {},
        template(context): IAutoMovieMotionHumanPrepared {
          const phases: IAutoMovieMotionHumanPhases<"start" | "end" | "turn"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
            phases: [{ name: "turn", length: 1, fixed: true }],
          }));
          return requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
            phases,
            base: {
              ...AutoMovieMotionHumanBase.entered(context, { phases }),
              contacts: [
                {
                  kind: "grip",
                  part: "rightHand",
                  start: 0.25,
                  end: 0.75,
                  support: {
                    kind: "prop",
                    subject: "token",
                    followDisplayedHand: true,
                  },
                },
              ],
              tracks: [
                {
                  type: "posture",
                  name: "turn",
                  slot: 0,
                  start: 0,
                  end: phases.end,
                  over: false,
                  channels: ["root"],
                  driven: ["root"],
                  read(t): IAutoMovieMotionHumanPosture {
                    authoredReads.push(t);
                    const entry: IAutoMovieMotionHumanPosture = context.entry.posture;
                    return {
                      ...entry,
                      root: { ...entry.root, x: t },
                      yaw: entry.yaw + 70 * t,
                    };
                  },
                },
              ],
            },
            parts: [],
          }));
        },
      }).node,
    };
    const authored: AutoMovieMotionHumanPerformance =
      new AutoMovieMotionHumanPerformance(input);
    const baked: AutoMovieMotionHumanPerformance =
      new AutoMovieMotionHumanPerformance(input, [
        {
          start: 0,
          record: {
            window: { start: 0, end: 1, subjects: [subject] },
            mode: { kind: "simulated" },
            simulation: {
              input: {
                duration: 1,
                rate: 120,
                gravity: { x: 0, y: -9.81, z: 0 },
                floor: 0,
                floorBounds: {
                  min: { x: -10, z: -10 },
                  max: { x: 10, z: 10 },
                  thickness: 1,
                },
                bodies: [],
                impulses: [],
                checkpointEvery: 120,
                yieldEvery: 120,
                maximumSteps: 120,
                maximumSegments: 1,
              },
              cache: new AutoMovieEnginePhysicsCache("carrier-reads", 120, 1),
              recomputedSteps: 0,
              tracking: [],
              trackingAt: () => [],
            },
          },
          owned: () => () => "dynamic",
          end: 1,
          last: true,
          performers: [
            {
              subject,
              profile: body.profile,
              frame: () => ({}),
              read(pose): IAutoMoviePose {
                const root: NonNullable<IAutoMoviePose["root"]> = pose.root!;
                return {
                  ...pose,
                  root: {
                    ...root,
                    translation: {
                      ...root.translation,
                      x: root.translation.x + 1,
                    },
                  },
                };
              },
            },
          ],
        },
      ]);
    const props: IAutoMovieMotionHumanPerformance.IDisplayedPropDemand[] =
      attachments.map(({ subject }) => ({ subject, frame: true }));
    const people: IAutoMovieMotionHumanPerformance.IDisplayedDemand[] = [
      { subject, pose: true, bones: ["head"] },
    ];
    const joint = authored.frame({ people, props });
    const held = authored.frame({
      people,
      props: [{ subject: "token", frame: true }],
    });
    const alone = authored.frame({ props: [...props].reverse() });
    const layered = baked.frame({ people, props });
    assert.ok(joint.success && joint.value !== null && held.success && held.value !== null && alone.success && alone.value !== null && layered.success && layered.value !== null);
    const authoredBones = authored
      .preparePerformer(subject)
      .prepareBones(["head", "chest"]);
    const single = props.map(({ subject }) => authored.prop(subject));
    for (const t of [0.75, 0.25, 0.75]) {
      const bones: IAutoMovieResolvedBones = authoredBones(t);
      const expected = attachments.map(({ bone, offset }): IAutoMovieRigidTransform => {
        const { worldPosition, worldRotation } = bones[AutoMovieEngineBoneIndex[bone]]!;
        return {
          position: AutoMovieEngineVector3.add(
            worldPosition,
            AutoMovieEngineQuaternion.rotateVector(worldRotation, offset.position),
          ),
          rotation: AutoMovieEngineQuaternion.normalize(
            AutoMovieEngineQuaternion.multiply(worldRotation, offset.rotation),
          ),
        };
      });
      const standalone = single.map((read) => read(t));
      const combined = sampleOnce(joint.value, t);
      const propOnly = sampleOnce(alone.value, t);
      const simulated = sampleOnce(layered.value, t);
      assert.deepEqual(propOnly.people, []);
      assert.deepEqual(
        combined.people[0]!.bones!.flatMap((bone) => bone?.bone ?? []),
        ["head"],
      );
      assert.ok(
        nclose(
          simulated.people[0]!.pose!.root!.translation.x -
            combined.people[0]!.pose!.root!.translation.x,
          1,
          1e-9,
        ),
      );
      expected.forEach((frame, i) => {
        for (const actual of [
          combined.props[i]!.frame!,
          propOnly.props[attachments.length - i - 1]!.frame!,
          simulated.props[i]!.frame!,
          standalone[i]!,
        ]) {
          assertTransform(actual, frame);
        }
      });
    }

    const token = authored.prop("token");
    const inHand: IAutoMovieRigidTransform = token(0.5);
    const released: IAutoMovieRigidTransform = token(0.75);
    assert.ok(!vclose(inHand.position, released.position, 1e-3));
    const before: number = authoredReads.length;
    const carried = held.value(0.5);
    const settled = held.value(0.875);
    const replay = held.value(0.5);
    assert.deepEqual(authoredReads.slice(before), [0.5, 0.875, 0.75, 0.5]);
    for (const [actual, expected] of [
      [carried.props[0]!.frame!, inHand],
      [settled.props[0]!.frame!, released],
      [replay.props[0]!.frame!, inHand],
    ] as const)
      assertTransform(actual, expected);

    function sampleOnce(
      read: IAutoMovieMotionHumanPerformance.IDisplayReader,
      t: number,
    ): IAutoMovieMotionHumanPerformance.IDisplayBatch {
      const before: number = authoredReads.length;
      const sample: IAutoMovieMotionHumanPerformance.IDisplayBatch = read(t);
      assert.deepEqual(authoredReads.slice(before), [t]);
      return sample;
    }
  });
});

/**
 * A performer binds once to sparse and complete displayed bone reads.
 *
 * Scenarios:
 *
 * 1. A requested hand omits its ancestors and remains fixed after the caller
 *    edits the request. Repeated samples give fresh bones.
 * 2. Baked windows layer in bake order. Playback excludes an intermediate
 *    window's end and includes the final window's end.
 * 3. An unknown performer refuses at binding. Existing pose and bone readers
 *    refuse at sampling. A bake naming an unknown subject refuses its window.
 * 4. Duplicate requests share a display sample, hand-only bones stay private,
 *    and callers can replay the same seconds in any order.
 * 5. Contact membership uses the requested second even beyond the pose clamp.
 *    Boundary ties preserve the ordinary end and the point window's own order.
 * 6. A moving prop and two sites share one authored frame and material sample.
 *    An empty demand exposes empty lists and a missing subject or site refuses.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Names the bone demand, result ownership, film clock and refusal boundaries.
 * @evidence contracts/development/testing.md#behavioral-verification Constructs performances with typed baked windows and reads their public view. The windows record their local samples without starting a solver.
 * @evidence contracts/development/testing.md#independent-expectations The first window shifts the root by one metre plus local seconds. The second doubles the preceding X and adds three metres plus local seconds. The prop's X is its requested second and the slide adds half that second. Geometry comparisons use 1e-8 metres. Only the exact source contact fractions determine membership and events.
 */
describe("perform displayed performer", () => {
  type BakedWindow = NonNullable<
    ConstructorParameters<typeof AutoMovieMotionHumanPerformance>[1]
  >[number];

  test("A performer binds once to sparse and complete displayed bone reads", async () => {
    const subject: string = "actor";
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const propFrames: number[] = [];
    const materialReads: number[] = [];
    const travelReads: number[] = [];
    const origin: IAutoMovieRigidTransform = {
      position: { x: 0, y: 0, z: 0 },
      rotation: { x: 0, y: 0, z: 0, w: 1 },
    };
    const slide: IAutoMovieAffordance = {
      id: "slide",
      kind: "slider",
      extent: null,
      frame: {
        translation: { x: 2, y: 0, z: 0 },
        rotation: origin.rotation,
        scale: { x: 1, y: 1, z: 1 },
      },
    };
    const marker: IAutoMovieAffordance = {
      ...slide,
      id: "marker",
      kind: "surface",
      frame: { ...slide.frame, translation: { x: 0, y: 1, z: 0 } },
    };
    const input: IAutoMovieMotionHumanPerformance.IInput = {
      seed: "displayed-performer",
      performers: [
        {
          subject,
          body,
          at: { x: 2, y: 0, z: 0 },
          yaw: 0,
          proficiency: { type: "level", level: "trained" },
        },
      ],
      props: [
        {
          subject: "prop",
          frame: origin,
          points: {},
          affordances: [slide, marker],
          motion(t): IAutoMovieRigidTransform {
            propFrames.push(t);
            return { ...origin, position: { x: t, y: 0, z: 0 } };
          },
          poseAt(t, state) {
            materialReads.push(t);
            return {
              affordances: [
                {
                  ...slide,
                  frame: {
                    ...slide.frame,
                    translation: { x: 2 + (state.slide ?? 0), y: 0, z: 0 },
                  },
                },
                marker,
              ],
            };
          },
          tracks: [
            {
              articulation: "slide",
              start: 0,
              travel(t): number {
                travelReads.push(t);
                return t / 2;
              },
            },
          ],
        },
      ],
      composition: AutoMovieMotionHumanChain.subject(subject).play({
        name: "stand",
        template: (context): IAutoMovieMotionHumanPrepared => {
          const stand: IAutoMovieMotionHumanPrepared =
            requireMotionValue(AutoMovieMotionHumanEveryday.stand(context));
          return {
            ...stand,
            contacts: [
              ...stand.contacts,
              {
                kind: "plant",
                part: "leftFoot",
                start: 0.5,
                end: 1,
                support: { kind: "ground" },
              },
              {
                kind: "bear",
                part: "rightHand",
                start: 1,
                end: 1,
                support: { kind: "prop", subject: "prop", point: "slide" },
              },
            ],
          };
        },
        params: { hold: 1.5 },
      }).node,
    };
    const base: IAutoMovieMotionHumanPerformance.IView =
      new AutoMovieMotionHumanPerformance(input);
    const samples: number[] = [];
    const performance: AutoMovieMotionHumanPerformance =
      new AutoMovieMotionHumanPerformance(input, [
        windowOf(false, 0.25, 1, 1, 1),
        windowOf(true, 0.5, 1.5, 2, 3),
      ]);
    const performer: IAutoMovieMotionHumanPerformance.IDisplayedPerformer =
      performance.preparePerformer(subject);
    assert.equal(performer.body, body);
    const requested: AutoMovieHumanoidBone[] = ["rightHand"];
    const sparse: ReturnType<typeof performer.prepareBones> =
      performer.prepareBones(requested);
    const complete: ReturnType<typeof performer.prepareBones> =
      performer.prepareBones();
    const bones: ReturnType<typeof performance.bones> =
      performance.bones(subject);
    requested[0] = "leftHand";
    assert.deepEqual(samples, [], "preparation samples no baked windows");

    const overlap: IAutoMovieResolvedBones = sparse(0.75);
    assert.deepEqual(samples, [0.5, 0.25], "one sample per covering window");
    const hand: number = AutoMovieEngineBoneIndex.rightHand;
    const hips: number = AutoMovieEngineBoneIndex.hips;
    const baseBones: ReturnType<typeof base.bones> = base.bones(subject);
    const basePose: ReturnType<typeof base.pose> = base.pose(subject);
    const cases: ReadonlyArray<readonly [number, number, number]> = [
      [0.75, 2, 6.25],
      [0.125, 1, 0],
      [0.25, 1, 1],
      [0.5, 2, 5.5],
      [1, 2, 3.5],
      [1.5, 2, 4],
      [0.75, 2, 6.25],
    ];
    for (const [t, factor, offset] of cases) {
      const only: IAutoMovieResolvedBones = sparse(t);
      const full: IAutoMovieResolvedBones = complete(t);
      const convenience: IAutoMovieResolvedBones = bones(t);
      assert.deepEqual(
        only.flatMap((bone) => bone?.bone ?? []),
        ["rightHand"],
      );
      assert.ok(full[hips], "complete demand includes the hand's ancestor");
      assert.notEqual(only, overlap, "each read owns its bone array");
      assert.notEqual(only[hand], overlap[hand], "each read owns its hand frame");
      const original: IAutoMovieResolvedBone = baseBones(t)[hand]!;
      const rootX: number = basePose(t).root!.translation.x;
      const x: number = original.worldPosition.x + (factor - 1) * rootX + offset;
      for (const displayed of [only[hand], full[hand], convenience[hand]]) {
        assert.ok(displayed);
        assert.ok(
          vclose(displayed.worldPosition, { ...original.worldPosition, x }),
        );
        assert.ok(qclose(displayed.worldRotation, original.worldRotation));
      }
    }

    const batchBones: AutoMovieHumanoidBone[] = ["hips"];
    const batchSites: string[] = ["marker", "slide"];
    const result = performance.frame({
      people: [
        { subject, pose: true, contacts: true, bones: batchBones },
        {
          subject,
          posture: true,
          handSurfaces: [{ side: "right", surface: "grip" }],
        },
        { subject, handSurfaces: [{ side: "right", surface: "grip" }] },
      ],
      props: [
        { subject: "prop", frame: true, sites: batchSites },
        { subject: "prop", state: true, sites: ["slide"] },
      ],
    });
    assert.ok(result.success && result.value !== null);
    const read: IAutoMovieMotionHumanPerformance.IDisplayReader = result.value;
    batchBones[0] = "leftHand";
    batchSites[0] = "changed";
    const [planted, instant] = read.contacts.slice(-2);
    assert.ok(planted && instant);
    assert.equal(planted.start, 0.75);
    assert.equal(instant.start, 1.5);
    const grip = AutoMovieMotionHumanHandFrame.prepareOfPose(
      body,
      "right",
      "grip",
    );
    const before = [
      samples.length,
      propFrames.length,
      materialReads.length,
      travelReads.length,
    ];
    const first = read(0.75);
    const end = read(1.5);
    const outside = read(1.75);
    const replay = read(0.75);
    assert.deepEqual(samples.slice(before[0]), [0.5, 0.25, 1, 1, 0.5, 0.25]);
    for (const [reads, count] of [
      [propFrames, before[1]!],
      [materialReads, before[2]!],
      [travelReads, before[3]!],
    ] as const)
      assert.deepEqual(reads.slice(count), [0.75, 1.5, 1.5, 0.75]);
    const actor = first.people[0]!;
    assert.equal(actor, first.people[1]);
    assert.equal(actor, first.people[2]);
    assert.notEqual(actor, replay.people[0]);
    assert.deepEqual(first, replay);
    assert.ok(actor.posture);
    assert.deepEqual(
      actor.bones?.flatMap((bone) => bone?.bone ?? []),
      ["hips"],
    );
    assert.equal(actor.handSurfaces?.length, 1);
    const displayedGrip = AutoMovieMotionHumanHandFrame.prepareAt(
      performance,
      subject,
      "right",
      "grip",
    );
    assert.deepEqual(displayedGrip(first.time), actor.handSurfaces[0]);
    assert.ok(
      AutoMovieEngineVector3.distance(
        actor.handSurfaces![0]!.point,
        grip(actor.pose!).point,
      ) < 1e-8,
    );
    const plant = actor.contacts?.active.find((pair) => pair.window === planted);
    assert.equal(plant?.effector.geometry.type, "point");
    assert.equal(plant?.support.geometry.type, "unavailable");
    assert.equal(
      actor.contacts?.events.find(
        (event) => event.event.contact.window === planted,
      )?.event.contact,
      plant,
    );
    assert.deepEqual(
      end.people[0]?.contacts?.events
        .filter(
          (event) =>
            event.event.contact.window === planted ||
            event.event.contact.window === instant,
        )
        .map((event) => event.event.type),
      ["end", "start", "end"],
    );
    const pair = end.people[0]?.contacts?.events.find(
      (event) => event.event.contact.window === instant,
    )?.event.contact;
    assert.equal(pair?.support.geometry.type, "frame");
    assert.equal(pair?.supportFrame, end.props[0]?.sites?.[1]);
    assert.equal(outside.time, 1.5);
    assert.equal(outside.requestedTime, 1.75);
    assert.deepEqual(outside.people[0]?.contacts, { active: [], events: [] });
    const prop = first.props[0]!;
    assert.equal(prop, first.props[1]);
    assert.ok(Math.abs(prop.frame!.position.x - 0.75) < 1e-8);
    assert.ok(
      AutoMovieEngineVector3.distance(prop.sites![0]!.position, {
        x: 0.75,
        y: 1,
        z: 0,
      }) < 1e-8,
    );
    assert.ok(
      AutoMovieEngineVector3.distance(prop.sites![1]!.position, {
        x: 3.125,
        y: 0,
        z: 0,
      }) < 1e-8,
    );
    assert.equal(prop.state?.length, 1);
    assert.ok(Math.abs(prop.state![0]! - 0.375) < 1e-8);
    const empty = performance.frame({
      people: [{ subject, bones: [], handSurfaces: [] }],
    });
    assert.ok(empty.success && empty.value !== null);
    assert.deepEqual(empty.value(0.75).people[0], {
      subject,
      time: 0.75,
      bones: [],
      handSurfaces: [],
    });
    for (const [demand, kind, value] of [
      [{ people: [{ subject: "ghost" }] }, "participant", "ghost"],
      [{ props: [{ subject: "ghost" }] }, "participant", "ghost"],
      [{ props: [{ subject: "prop", sites: ["ghost"] }] }, "affordance", "ghost"],
    ] as const) {
      const refusal = performance.frame(demand);
      assert.equal(refusal.success, false);
      if (!refusal.success)
        assert.deepEqual([refusal.errors[0]?.kind, refusal.errors[0]?.value], [kind, value]);
    }
    const unbound = performance.frame({
      people: [{ subject: "ghost" }, { subject, pose: true }],
      props: [{ subject: "missing" }, { subject: "prop", frame: true, sites: ["unknown"] }],
    });
    assert.equal(unbound.success, false);
    if (!unbound.success)
      assert.deepEqual(
        unbound.errors.map(({ kind, axis, value }) => [kind, axis, value]),
        [
          ["participant", "performer", "ghost"],
          ["participant", "prop", "missing"],
          ["affordance", "point", "unknown"],
        ],
      );
    assert.ok(unbound.value);
    const partial = unbound.value(0.75);
    assert.deepEqual(partial.people.map(({ subject }) => subject), [subject]);
    assert.deepEqual(partial.props.map(({ subject }) => subject), ["prop"]);
    assert.deepEqual(partial.props[0]!.frame, prop.frame);
    assert.deepEqual(partial.props[0]!.sites, []);

    const ghostPose: ReturnType<typeof performance.pose> =
      performance.pose("ghost");
    const ghostBones: ReturnType<typeof performance.bones> =
      performance.bones("ghost");
    for (const read of [
      () => performance.preparePerformer("ghost"),
      () => ghostPose(0.75),
      () => ghostBones(0.75),
    ]) {
      const refusal: HumanMotionAbort | null = captureRefusal(
        isHumanMotionAbort,
        read,
      );
      assert.deepEqual(
        [refusal?.kind, refusal?.axis, refusal?.value, refusal?.feasible],
        [
          "participant",
          "performer",
          "ghost",
          { kind: "alternatives", values: [subject] },
        ],
      );
    }
    const missing = await performance.simulate(
      { start: 0, end: 0.25, subjects: ["ghost"] },
      { kind: "kinematic" },
    );
    assert.ok(!missing.success && missing.value === performance);
    const rejected = missing.errors[0];
    assert.deepEqual(
      [rejected?.kind, rejected?.path, rejected?.value, rejected?.location?.filmTime],
      ["parameter", "window.subjects", "ghost", 0],
    );

    /** A baked root transform with observable coverage and local seconds. */
    function windowOf(
      last: boolean,
      start: number,
      end: number,
      factor: number,
      offset: number,
    ): BakedWindow {
      const duration: number = end - start;
      const rate: number = 120;
      const steps: number = duration * rate;
      return {
        start,
        record: {
          window: { start, end, subjects: [subject] },
          mode: { kind: "simulated" },
          simulation: {
            input: {
              duration,
              rate,
              gravity: { x: 0, y: -9.81, z: 0 },
              floor: 0,
              floorBounds: {
                min: { x: -10, z: -10 },
                max: { x: 10, z: 10 },
                thickness: 1,
              },
              bodies: [],
              impulses: [],
              checkpointEvery: steps,
              yieldEvery: steps,
              maximumSteps: steps,
              maximumSegments: 1,
            },
            cache: new AutoMovieEnginePhysicsCache(
              `window-${start}`,
              rate,
              duration,
            ),
            recomputedSteps: 0,
            tracking: [],
            trackingAt: () => [],
          },
        },
        owned: () => () => "dynamic",
        end,
        last,
        performers: [
          {
            subject,
            profile: body.profile,
            frame(t: number): Record<string, IAutoMoviePhysicalSegmentState> {
              samples.push(t);
              return {
                hips: {
                  position: { x: offset + t, y: 0, z: 0 },
                  rotation: { x: 0, y: 0, z: 0, w: 1 },
                  velocity: { x: 1, y: 0, z: 0 },
                  angularVelocity: { x: 0, y: 0, z: 0 },
                },
              };
            },
            read(kinematic, frame): IAutoMoviePose {
              const root: NonNullable<IAutoMoviePose["root"]> = kinematic.root!;
              return {
                ...kinematic,
                root: {
                  ...root,
                  translation: {
                    ...root.translation,
                    x: factor * root.translation.x + frame.hips!.position.x,
                  },
                },
              };
            },
          },
        ],
      };
    }
  });
});

/**
 * An action whose plan places an event outside its own duration is refused when
 * it is placed, naming the event and the action, instead of being placed with
 * an event the schedule and the readers would take as a second of another
 * action.
 *
 * A one-second still action named `eventShare` places an event named `turn`
 * at a chosen action-local second.
 *
 * Scenarios:
 *
 * 1. At 0, 0.5 and 1 second the action is placed and publishes the event.
 * 2. At 1.5, -0.25 and NaN it is refused as `parameter` on `events`, with
 *    the time as its value, located to the placed action (`actor`, the law,
 *    its first instance), and the reason names the event.
 */
describe("perform event share refusal", () => {
  test("An action whose plan places an event outside its own duration is refused when it is placed, naming the event and the action, instead of being placed with an event the schedule and the readers would take as a second of another action", async () => {
    const performer: IAutoMovieMotionHumanPerformer = {
      subject: "actor",
      body: await humanFixtureBody("m-average"),
      at: { x: 0, y: 0, z: 0 },
      yaw: 0,
      proficiency: { type: "level", level: "trained" },
    };
    function play(time: number): ReturnType<typeof AutoMovieMotionHumanPerformance.prepare> {
      return AutoMovieMotionHumanPerformance.prepare({
        seed: "event-share-refusal",
        performers: [performer],
        composition: AutoMovieMotionHumanChain.subject(performer.subject).play({
          name: "eventShare",
          anchor: "turning",
          params: {},
          template(context: IAutoMovieMotionHumanActionContext) {
            const phases: IAutoMovieMotionHumanPhases<"start" | "end" | "held"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
              phases: [{ name: "held", length: 1, fixed: true, event: false }],
            }));
            const base = AutoMovieMotionHumanBase.entered(context, { phases });
            return requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
              phases,
              base: { ...base, events: [{ name: "turn", time }] },
              parts: [],
            }));
          },
        }).node,
      });
    }

    // 1. Within the action.
    for (const time of [0, 0.5, 1]) {
      const result = play(time);
      assert.ok(result.success);
      const performance: AutoMovieMotionHumanPerformance = result.value;
      assert.ok(Math.abs(performance.end - 1) <= 1e-9 &&
          Math.abs(requireHumanValidation(performance.time({ of: "turning", event: "turn" })) - time) <= 1e-9, `the event at ${time} s is placed on the film clock`);
    }

    // 2. Outside it.
    for (const time of [1.5, -0.25, Number.NaN]) {
      const result: ReturnType<typeof play> = play(time);
      assert.equal(result.success, false);
      if (result.success) continue;
      const refused: IAutoMovieMotionError | undefined = result.errors[0];
      assert.ok(refused !== undefined &&
          refused.kind === "parameter" &&
          refused.axis === "events" &&
          Object.is(refused.value, time) &&
          refused.performer === performer.subject &&
          refused.act === "eventShare" &&
          refused.instance === 1 &&
          refused.reason.includes('"turn"'), `an event at ${time} s is refused on events, naming it and its action`);
      assert.deepEqual(result.value.schedule.entries, []);
      assert.ok(Number.isFinite(result.value.pose(performer.subject)(0).root!.translation.y));
    }
  });
});

/**
 * A staged sphere's first contact with a stationary ordinary prop.
 *
 * Scenarios:
 *
 * 1. A shallow pass touches between 0 and 1/30 s while both grid ends are clear.
 * 2. A head-on pass enters at the usual first contact of two half-metre spheres.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Names the short contact blind spot and the ordinary first entry.
 * @evidence contracts/development/testing.md#behavioral-verification Reads the first contact through the public performance's flight record.
 * @evidence contracts/development/testing.md#independent-expectations Sphere centres first meet at unit separation. Initial vertical velocity compensates gravity exactly at the expected second.
 */
describe("perform external sphere contact", () => {
  interface ILaunch {
    readonly launch: IAutoMovieMotionPropLaunch;
  }

  function launchSphere(
    context: IAutoMovieMotionHumanActionContext<ILaunch>,
  ): IAutoMovieMotionHumanPrepared {
    const phases: IAutoMovieMotionHumanPhases<"start" | "end" | "flight"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
      phases: [{ name: "flight", length: 1, fixed: true, event: false }],
    }));
    const base = AutoMovieMotionHumanBase.entered(context, { phases });
    return requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
      phases,
      base: { ...base, launches: [context.params.launch] },
      parts: [],
    }));
  }

  interface IReception extends ILaunch {
    readonly published: boolean;
  }

  test("an absent or missed flight leaves the ball unclaimed", async (): Promise<void> => {
    const actor: IAutoMovieMotionHumanPerformer = {
      subject: "receiver",
      body: await humanFixtureBody("m-average"),
      at: { x: 0, y: 0, z: 0 },
      yaw: 0,
      proficiency: { type: "level", level: "trained" },
    };
    const ball: IAutoMovieMotionHumanProp = {
      subject: "ball",
      frame: {
        position: { x: 0, y: 1, z: 4 },
        rotation: { x: 0, y: 0, z: 0, w: 1 },
      },
      points: {},
    };
    const launch: IAutoMovieMotionPropLaunch = {
      prop: ball.subject,
      time: 0,
      point: ball.frame.position,
      velocity: { x: 0, y: 2, z: -8 },
    };
    function receive(context: IAutoMovieMotionHumanActionContext<IReception>): IAutoMovieMotionHumanPrepared {
      const phases: IAutoMovieMotionHumanPhases<"wait" | "start" | "end"> =
        requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
          phases: [{ name: "wait", length: 1, fixed: true, event: false }],
        }));
      const entered: IAutoMovieMotionHumanPreparedPart = AutoMovieMotionHumanBase.entered(context, { phases });
      return requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
        phases,
        base: {
          ...entered,
          launches: context.params.published ? [context.params.launch] : [],
          holds: [{
            prop: ball.subject,
            side: "right",
            start: 0.5,
            caught: {
              launch: context.params.launch,
              at: 0.5,
              matches: (shown: IAutoMovieRigidTransform): boolean =>
                Math.abs(shown.position.z) <= 1e-9,
            },
          }],
        },
        parts: [],
      }));
    }
    const result: ReturnType<typeof AutoMovieMotionHumanPerformance.prepare> =
      AutoMovieMotionHumanPerformance.prepare({
        seed: "missing-incoming-ball",
        performers: [actor],
        props: [ball],
        composition: AutoMovieMotionHumanChain.subject(actor.subject)
          .play<IReception>({ name: "receive", template: receive, params: { launch, published: false } }).node,
      });
    assert.ok(!result.success);
    assert.ok(result.errors.some((error: IAutoMovieMotionError): boolean =>
      error.kind === "reach" && error.axis === "ball" && error.location?.filmTime === 0.5,
    ));
    assert.deepEqual(result.value.flights(ball.subject), []);
    assert.deepEqual(result.value.play(ball.subject).events, []);
    assert.deepEqual(result.value.prop(ball.subject)(0.75), ball.frame);

    const missed: ReturnType<typeof AutoMovieMotionHumanPerformance.prepare> =
      AutoMovieMotionHumanPerformance.prepare({
        seed: "missed-incoming-ball",
        performers: [actor],
        props: [ball],
        composition: AutoMovieMotionHumanChain.subject(actor.subject)
          .play<IReception>({
            name: "receive",
            template: receive,
            params: { launch: { ...launch, velocity: { x: 2, y: 2, z: 0 } }, published: true },
          }).node,
      });
    assert.ok(!missed.success);
    assert.ok(missed.errors.some((error: IAutoMovieMotionError): boolean =>
      error.kind === "reach" && error.axis === "ball" && error.location?.filmTime === 0.5,
    ));
    const flights: readonly IAutoMovieMotionHumanPropFlight.IFlight[] =
      missed.value.flights(ball.subject);
    assert.equal(flights.length, 1);
    assert.equal(flights[0]!.capturedAt, undefined);
    assert.equal(flights[0]!.supersededAt, undefined);
    const events: ReturnType<typeof missed.value.play>["events"] =
      missed.value.play(ball.subject).events;
    assert.equal(events.length, 1);
    assert.equal(events[0]!.kind, "launch");
    assert.ok(nclose(missed.value.prop(ball.subject)(0.25).position.x, 0.5, 1e-9));
  });

  test("A staged sphere's first contact with a stationary ordinary prop", async () => {
    const actor: IAutoMovieMotionHumanPerformer = {
      subject: "actor",
      body: await humanFixtureBody("m-average"),
      at: { x: 0, y: 0, z: -5 },
      yaw: 0,
      proficiency: { type: "level", level: "trained" },
    };
    const local: IAutoMovieRigidTransform = {
      position: { x: 0, y: 0, z: 0 },
      rotation: { x: 0, y: 0, z: 0, w: 1 },
    };
    const ball: IAutoMovieMotionHumanProp = {
      subject: "ball",
      frame: local,
      points: {},
    };
    const target: IAutoMovieMotionHumanProp = {
      subject: "target",
      frame: { ...local, position: { x: 0, y: 2, z: 0 } },
      points: {},
      fixed: true,
      shapes: [
        {
          kind: "sphere",
          id: "target-surface",
          material: "solid",
          radius: 0.5,
          transform: local,
        },
      ],
    };
    function flight(
      point: IAutoMovieVector3,
      speed: number,
      expected: number,
    ): IAutoMovieMotionHumanPropFlight.IFlight {
      const launch: IAutoMovieMotionPropLaunch = {
        prop: ball.subject,
        time: 0,
        point,
        velocity: { x: speed, y: (9.80665 * expected) / 2, z: 0 },
        sphere: { centre: local.position, radius: 0.5 },
      };
      const composition = AutoMovieMotionHumanChain.subject(actor.subject)
        .play<ILaunch>({
          name: "externalSphereContact",
          template: launchSphere,
          params: { launch },
        }).node;
      return new AutoMovieMotionHumanPerformance({
        seed: "external-sphere-contact",
        performers: [actor],
        props: [ball, target],
        composition,
      }).flights(ball.subject)[0]!;
    }

    const short: number = (1 - Math.sqrt(1 - 0.99 ** 2)) / 100;
    for (const [title, point, speed, expected, tolerance] of [
      ["between grid steps", { x: -1, y: 2.99, z: 0 }, 100, short, 1e-6],
      ["head-on", { x: -7, y: 2, z: 0 }, 10, 0.6, 1e-9],
    ] as const) {
      const shown: IAutoMovieMotionHumanPropFlight.IFlight = flight(
        point,
        speed,
        expected,
      );
      assert.ok(shown.contact?.struck.kind === "prop" &&
          shown.contact.struck.subject === target.subject &&
          nclose(shown.end - shown.launch, expected, tolerance), title);
    }
  });
});

/**
 * Observe contacts among three performers with exact film boundaries, using
 * a sphere on each pelvis as an independent clearance witness.
 *
 * Scenarios:
 * 1. A anchors B and C at successive sphere diameters, independent of order.
 * 2. The first touch ends when the second starts, including a reverse seek.
 * 3. Shared travel and independent paths keep each active pair's displayed
 *    contact through the handoff. The inactive member can leave or approach.
 * 4. A root yaw and an independent head joint retain displayed contact and
 *    material clearance. A head turn through a neighbour between keys refuses.
 * 5. A world root roll retains displayed contact and clearance. A larger
 *    roll sweeps through a neighbour between otherwise clear contact windows.
 * 6. Bounded world pitch turns the displayed root and surface normals in
 *    one or two cells. The second cell joins at the same angle and nonzero
 *    rate. A mixed-axis cell, singular pitch, and discontinuous joins refuse.
 * 7. A continuous two-cell pitch sweep penetrates a neighbour between clear
 *    keys while their contact is inactive.
 * 8. A world roll hands off to a world pitch at neutral with zero rate.
 *    A mismatched orientation, nonzero rate or second axis change refuses.
 * 9. A mixed-axis turn can collide within a cell with clear placed keys.
 * 10. Contact loss strictly between keys and penetration before a pair's
 *    opening are refused.
 * 11. Off-material sites, inconsistent cycles, uncovered windows
 *    and physical overrides refuse.
 *
 * @evidence contracts/development/common.md#meaningful-documentation The scenarios cover anchored and independent trajectories, exact contact handoffs, physical clearance and refusals.
 * @evidence contracts/development/testing.md#behavioral-verification Stage the authored paths through Performance and read its displayed poses and bilateral contact windows.
 * @evidence contracts/development/testing.md#independent-expectations Compare displayed axes and normals with analytic roll and pitch and the one-sided seam rates with the polynomial derivatives. Compare sphere gaps with centre distance minus both radii at clear keys, between keys and during contact.
 */
describe("perform group contacts", () => {
  function hold(
    context: IAutoMovieMotionHumanActionContext<{ end: number; travel?: Travel }>,
  ): IAutoMovieMotionHumanPrepared {
    const travel: Travel | undefined = context.params.travel;
    const phases: IAutoMovieMotionHumanPhases<string> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
      phases: travel === undefined || typeof travel === "number"
        ? [
            {
              name: "hold",
              length: context.params.end,
              fixed: true,
              event: false,
            },
          ]
        : [
            { name: "hold", length: 0.25, fixed: true, event: false },
            { name: "middle", length: 0.375, fixed: true, event: false },
            {
              name: "handoff",
              length: context.params.end - 0.625,
              fixed: true,
              event: false,
            },
          ],
    }));
    const entered = AutoMovieMotionHumanBase.entered(context, { phases });
    if (travel === undefined)
      return requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, { phases, base: entered, parts: [] }));
    const position = { x: 0, y: 0, z: 0 };
    const rotation = { x: 0, y: 0, z: 0, w: 1 };
    const yaw: (degrees: number) => typeof rotation = AutoMovieEngineQuaternion.prepareAxisAngle(
      { x: 0, y: 1, z: 0 },
    );
    const head: IAutoMovieMotionHumanPreparedCurve | undefined = typeof travel === "number"
      ? undefined
      : travel.head;
    const turn: IAutoMovieMotionHumanPreparedCurve | undefined = typeof travel === "number"
      ? undefined
      : travel.rotation;
    const root: IAutoMovieMotionHumanPreparedPart = requireMotionValue(AutoMovieMotionHumanPose.root(
      context,
      {
        phases,
        keys: typeof travel === "number"
          ? [
              { time: "start", root: { position, rotation } },
              {
                time: "end",
                root: { position: { ...position, z: travel }, rotation },
              },
            ]
          : (["start", "middle", "handoff", "end"] as const).map((time, i) => ({
              time,
              root: {
                position: travel.positions[i]!,
                rotation: yaw(travel.yaw?.[i] ?? 0),
              },
              velocity: time === "middle"
                ? (travel.midVelocity ?? position)
                : position,
            })),
      },
    ));
    return requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
      phases,
      base: {
        ...entered,
        tracks: entered.tracks.filter((track) => track.type !== "root" &&
          (head === undefined || track.type !== "joint" || track.bone !== "head")),
        contacts: [],
      },
      parts: [turn === undefined ? root : {
        ...root,
        tracks: root.tracks.map((track) => track.type === "root" ? { ...track, rotation: turn } : track),
      }, ...(head === undefined ? [] : [preparedMotion.part({
        tracks: [{ type: "joint", bone: "head", blend: "replace", start: 0, end: phases.end, angles: head }],
      })])],
    }));
  }

  type Travel = number | ITravel;

  interface ITravel {
    positions: readonly [IAutoMovieVector3, IAutoMovieVector3, IAutoMovieVector3, IAutoMovieVector3];
    midVelocity?: IAutoMovieVector3;
    yaw?: readonly [number, number, number, number];
    rotation?: IAutoMovieMotionHumanPreparedCurve;
    head?: IAutoMovieMotionHumanPreparedCurve;
  }

  test("Observe contacts among three performers with exact film boundaries, using a sphere on each pelvis as an independent clearance witness", async () => {
    const source = await humanFixtureBody("m-average");
    const origin = { x: 0, y: 0, z: 0 };
    const identity = { x: 0, y: 0, z: 0, w: 1 };
    const body: IAutoMovieMotionHumanBody = {
      ...source,
      colliders: {
        bones: ["hips"],
        segments: [
          {
            bone: "hips",
            offset: origin,
            rotation: identity,
            shapes: [
              {
                kind: "sphere",
                id: "pelvis",
                material: "skin",
                radius: 0.1,
                transform: { position: origin, rotation: identity },
              },
            ],
          },
        ],
      },
      surfaces: {
        ...source.surfaces,
        regions: {
          ...source.surfaces.regions,
          hipLeft: {
            bone: "hips",
            point: { x: 0.1, y: 0, z: 0 },
            normal: { x: 1, y: 0, z: 0 },
          },
          hipRight: {
            bone: "hips",
            point: { x: -0.1, y: 0, z: 0 },
            normal: { x: -1, y: 0, z: 0 },
          },
        },
      },
    };
    const members = ["a", "b", "c"];
    const group: IAutoMovieMotionHumanPerformance.IGroupContacts = {
      members,
      anchor: "a",
      contacts: [
        {
          a: { subject: "a", part: "seat", region: "hipLeft" },
          b: { subject: "b", part: "seat", region: "hipRight" },
          start: 0.125,
          end: 0.625,
        },
        {
          a: { subject: "b", part: "seat", region: "hipLeft" },
          b: { subject: "c", part: "seat", region: "hipRight" },
          start: 0.625,
          end: 1.125,
        },
      ],
    };
    const make = (
      order: readonly string[],
      positions: readonly number[] = [0, 3, 6],
      input: IAutoMovieMotionHumanPerformance.IGroupContacts = group,
      lastEnd: number = 2,
      stagedBody: IAutoMovieMotionHumanBody | ((subject: string) => IAutoMovieMotionHumanBody) = body,
      travel?: readonly Travel[],
      certified: boolean = true,
    ): AutoMovieMotionHumanPerformance => {
      const performers: IAutoMovieMotionHumanPerformer[] = order.map(
        (subject, index) => ({
          subject,
          body: typeof stagedBody === "function"
            ? stagedBody(subject)
            : stagedBody,
          at: { x: positions[index]!, y: 0, z: 0 },
          yaw: 0,
          proficiency: { type: "level", level: "trained" },
        }),
      );
      return new AutoMovieMotionHumanPerformance({
        seed: "group-contacts",
        performers,
        composition: AutoMovieEngineComposition.parallel(...order.map((subject, index) =>
          AutoMovieMotionHumanChain.subject(subject).play({
            name: "groupHeldPose",
            template: hold,
            params: {
              end: subject === "c" ? lastEnd : 2,
              travel: travel?.[index],
            },
          }).node,
        )),
        groupContacts: certified ? [input] : [],
      });
    };

    function assertRecorded(
      prepare: () => AutoMovieMotionHumanPerformance,
      matches: (finding: IAutoMovieMotionError) => boolean,
    ): void {
      const rejected: AutoMovieMotionHumanPerformance = prepare();
      assert.ok(rejected.errors.some(matches), JSON.stringify(rejected.errors));
    }

    const film = make(members);
    const reversed = make([...members].reverse(), [6, 3, 0], {
      ...group,
      members: [...members].reverse(),
    });
    const centres = members.map(
      (subject) => film.pose(subject)(0.5).root!.translation.x,
    );
    assert.ok(nclose(centres[1]! - centres[0]!, 0.2, 1e-9));
    assert.ok(nclose(centres[2]! - centres[0]!, 0.4, 1e-9));
    for (const [index, subject] of members.entries())
      assert.ok(nclose(reversed.pose(subject)(0.5).root!.translation.x, centres[index]!, 1e-9));

    const reader = film.frame({
      people: members.map((subject) => ({ subject, contacts: true })),
    });
    assert.ok(reader.success && reader.value !== null);
    const show = (time: number) => reader.value(time).people.map(({ contacts }) =>
      contacts!.active.filter(
        ({ window }) => window.contact.support.kind === "person",
      ),
    );
    const handoff = reader.value(0.625).people[1]!.contacts!;
    assert.deepEqual(
      handoff.events.filter(({ event }) => event.contact.window.contact.support.kind === "person")
        .map(({ event }) => event.type),
      ["end", "start"],
    );
    assert.deepEqual(
      show(0.625).map((items) => items.length),
      [0, 1, 1],
    );
    assert.deepEqual(
      show(1.125).map((items) => items.length),
      [0, 0, 0],
    );
    const before = show(0.125);
    assert.deepEqual(
      before.map((items) => items.length),
      [1, 1, 0],
    );
    for (const pair of before.flat()) {
      assert.equal(pair.effector.geometry.type, "normal");
      assert.equal(pair.support.geometry.type, "normal");
      assert.ok(
        nclose(
          pair.effector.geometry.point.x,
          pair.support.geometry.point.x,
          1e-9,
        ),
      );
    }

    const moving = make(members, undefined, group, undefined, body, [1, 1, 1]);
    const movingReader = moving.frame({
      people: members.map((subject) => ({ subject, contacts: true })),
    });
    assert.ok(movingReader.success && movingReader.value !== null);
    const readMoving: IAutoMovieMotionHumanPerformance.IDisplayReader =
      movingReader.value;
    const startZ = moving.pose("a")(0).root!.translation.z;
    for (const time of [1, 0.25, 0.625]) {
      const progress = time / 2;
      const translated = progress ** 3 * (10 - 15 * progress + 6 * progress ** 2);
      for (const [index, subject] of members.entries()) {
        const root = moving.pose(subject)(time).root!.translation;
        assert.ok(nclose(root.x, centres[0]! + 0.2 * index, 1e-9));
        assert.ok(nclose(root.z, startZ + translated, 1e-9));
      }
      const active: IAutoMovieMotionHumanPerformance.IDisplayedContact[][] =
        readMoving(time).people.map(({ contacts }) =>
          contacts!.active.filter(
            ({ window }) => window.contact.support.kind === "person",
          ),
        );
      assert.deepEqual(
        active.map((items) => items.length),
        time < 0.625 ? [1, 1, 0] : [0, 1, 1],
      );
      for (const pair of active.flat()) {
        const { effector, support } = pair;
        assert.equal(effector.geometry.type, "normal");
        assert.equal(support.geometry.type, "normal");
        for (const axis of ["x", "y", "z"] as const)
          assert.ok(nclose(effector.geometry.point[axis], support.geometry.point[axis], 1e-9));
      }
    }

    const vector = (z: number, x: number = 0): IAutoMovieVector3 => ({
      x,
      y: 0,
      z,
    });
    const own: ITravel = {
      positions: [origin, vector(0.1), vector(0.3), vector(0.85)],
    };
    const relay: ITravel = {
      positions: [origin, vector(0.1), vector(0.3), vector(0.6)],
    };
    const incoming: ITravel = {
      positions: [origin, vector(-0.2), vector(0.3), vector(0.6)],
    };
    const independent = make(members, undefined, group, undefined, body, [
      own,
      relay,
      incoming,
    ]);
    const independentReader = independent.frame({
      people: members.map((subject) => ({ subject, contacts: true })),
    });
    assert.ok(independentReader.success && independentReader.value !== null);
    for (const time of [0.75, 0.25, 0.625, 0.5, 1, 0.125, 1.125]) {
      const roots = members.map(
        (subject) => independent.pose(subject)(time).root!.translation,
      );
      for (const [i, left] of roots.entries())
        for (const right of roots.slice(i + 1))
          assert.ok(Math.hypot(right.x - left.x, right.y - left.y, right.z - left.z) >= 0.2 - 1e-9);
      const frame = independentReader.value(time);
      const active = frame.people.map(({ contacts }) =>
        contacts!.active.filter(
          ({ window }) => window.contact.support.kind === "person",
        ),
      );
      assert.deepEqual(
        active.map((items) => items.length),
        time < 0.625 ? [1, 1, 0] : time < 1.125 ? [0, 1, 1] : [0, 0, 0],
      );
      for (const { effector, support } of active.flat()) {
        assert.equal(effector.geometry.type, "normal");
        assert.equal(support.geometry.type, "normal");
        for (const axis of ["x", "y", "z"] as const)
          assert.ok(nclose(effector.geometry.point[axis], support.geometry.point[axis], 1e-9));
      }
    }
    assert.ok(independent.pose("b")(0.25).root!.translation.z -
      independent.pose("c")(0.25).root!.translation.z > 0.29);
    assert.ok(independent.pose("a")(1).root!.translation.z -
      independent.pose("b")(1).root!.translation.z > 0.04);

    const headOffset = { x: 0, y: 0, z: 0.12 };
    const articulatedBody: IAutoMovieMotionHumanBody = {
      ...body,
      colliders: {
        bones: ["hips", "head"],
        segments: [
          ...body.colliders.segments,
          {
            bone: "head",
            offset: headOffset,
            rotation: identity,
            shapes: [
              {
                kind: "sphere",
                id: "head",
                material: "skin",
                radius: 0.095,
                transform: { position: origin, rotation: identity },
              },
            ],
          },
        ],
      },
    };
    const still: ITravel = { positions: [origin, origin, origin, origin] };
    // The clinical twist in this polynomial is zero at both ends and reaches
    // `degrees` in the middle. The endpoints are also contact-phase boundaries.
    const nod = (degrees: number): IAutoMovieMotionHumanPreparedCurve => {
      const width: number = 0.625 - 0.25;
      return {
        times: [0.25, 0.625],
        width: 3,
        degree: 3,
        coefficients: [
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          4 * degrees / width,
          -4 * degrees / (width * width),
          0,
        ],
      };
    };
    const articulated = make(
      members,
      undefined,
      group,
      undefined,
      articulatedBody,
      [{ ...still, yaw: [0, 0.5, 0.75, 1] }, { ...still, head: nod(0.8) }, still],
    );
    const headCentre = (bones: IAutoMovieResolvedBones): IAutoMovieVector3 => {
      const head = bones[AutoMovieEngineBoneIndex.head]!;
      return AutoMovieEngineVector3.add(
        head.worldPosition,
        AutoMovieEngineQuaternion.rotateVector(head.worldRotation, headOffset),
      );
    };
    const readArticulatedHead = articulated.bones("b");
    assert.ok(
      AutoMovieEngineQuaternion.rotateVector(articulated.pose("a")(0.5).root!.rotation, vector(1)).x > 0.005,
    );
    assert.ok(
      AutoMovieEngineVector3.distance(headCentre(readArticulatedHead(0.25)), headCentre(readArticulatedHead(0.4375))) > 0.001,
    );
    const showArticulated = articulated.frame({
      people: members.map((subject) => ({ subject, contacts: true })),
    });
    assert.ok(showArticulated.success && showArticulated.value !== null);
    for (const time of [0.5, 0.125, 0.625, 0.875]) {
      const active: IAutoMovieMotionHumanPerformance.IDisplayedContact[] =
        showArticulated.value(time).people.flatMap(({ contacts }) =>
          contacts!.active.filter(
            ({ window }) => window.contact.support.kind === "person",
          ),
        );
      assert.equal(active.length, 2);
      for (const { effector, support } of active) {
        assert.equal(effector.geometry.type, "normal");
        assert.equal(support.geometry.type, "normal");
        assert.ok(
          AutoMovieEngineVector3.distance(effector.geometry.point, support.geometry.point) <= AutoMovieEngineFilmTolerance.SITE,
        );
      }
    }

    const collision: readonly Travel[] = [
      still,
      { ...still, head: nod(20) },
      still,
    ];
    const unbound = make(
      members,
      [0, 0.2, 0.4],
      group,
      undefined,
      articulatedBody,
      collision,
      false,
    );
    const gap = (movie: AutoMovieMotionHumanPerformance, time: number): number => {
      const center = headCentre(movie.bones("b")(time));
      return Math.min(...["a", "c"].map((subject): number =>
        AutoMovieEngineVector3.distance(center, headCentre(movie.bones(subject)(time))) - 0.19,
      ));
    };
    assert.ok(
      gap(unbound, 0.25) > 0 && gap(unbound, 0.625) > 0 && gap(unbound, 0.4375) < -AutoMovieEngineFilmTolerance.SELF,
    );
    assertRecorded(
      () => make(members, undefined, group, undefined, articulatedBody, collision),
      (error) => error.axis === "groupContacts[0]" &&
        error.reason.includes("interpenetrate"),
    );

    const turnStart = 0.25;
    const turnEnd = 0.625;
    const turnSpan = turnEnd - turnStart;
    const turnMiddle = turnStart + turnSpan / 2;
    const turnCurve = (
      axis: 0 | 2,
      radians: number,
      base: IAutoMovieQuaternion = identity,
      start: number = turnStart,
      end: number = turnEnd,
    ): IAutoMovieMotionHumanPreparedCurve => {
      // The scale 16u²(1−u)² makes the curve return with zero endpoint rates.
      const scale: number = 16 * radians;
      const span: number = end - start;
      const fixed: readonly number[] = [0, 0, 0, 0, 0, 0];
      const turn: readonly number[] = [
        0,
        0,
        scale / span ** 2,
        -2 * scale / span ** 3,
        scale / span ** 4,
        0,
      ];
      return {
        times: [start, end],
        width: 4,
        degree: 5,
        origins: [base.x, base.y, base.z, base.w],
        coefficients: [
          ...(axis === 0 ? turn : fixed),
          ...fixed,
          ...(axis === 2 ? turn : fixed),
        ],
      };
    };
    const turnAngle = (peak: number, time: number, start = turnStart, end = turnEnd): number => {
      const progress: number = Math.min(
        1,
        Math.max(0, (time - start) / (end - start)),
      );
      return 16 * peak * (progress * (1 - progress)) ** 2;
    };
    const assertClearance = (resolved: readonly IAutoMovieResolvedBones[]): void => {
      const spheres = resolved.map((bones) => [
        {
          centre: bones[AutoMovieEngineBoneIndex.hips]!.worldPosition,
          radius: 0.1,
        },
        { centre: headCentre(bones), radius: 0.095 },
      ]);
      for (const [i, left] of spheres.entries())
        for (const right of spheres.slice(i + 1))
          for (const a of left)
            for (const b of right)
              assert.ok(AutoMovieEngineVector3.distance(a.centre, b.centre) - a.radius - b.radius >= -AutoMovieEngineFilmTolerance.SELF);
    };
    const rolling = (radians: number): readonly Travel[] => {
      return [still, { ...still, rotation: turnCurve(2, radians) }, still];
    };
    // The floor-level root gives the pelvis a lever of about 0.92 metres.
    // A 0.2 degree roll moves the site about 3.2 mm at its peak.
    const rollAngle = Math.PI / 900;
    const tilted = make(
      members,
      undefined,
      group,
      undefined,
      articulatedBody,
      rolling(rollAngle),
    );
    const showTilted = tilted.frame({
      people: members.map((subject) => ({ subject, contacts: true })),
    });
    assert.ok(showTilted.success && showTilted.value !== null);
    const tiltedBones = members.map((subject) => tilted.bones(subject));
    const tiltedRoot = tilted.pose("b");
    const turnSamples = Array.from(
      { length: 31 },
      (_, index) => turnStart + (index + 1) * turnSpan / 32,
    );
    for (const time of [
      1.125,
      turnMiddle,
      0.125,
      turnEnd,
      turnStart,
      ...turnSamples,
    ]) {
      const angle: number = turnAngle(rollAngle, time);
      const axis = AutoMovieEngineQuaternion.rotateVector(
        tiltedRoot(time).root!.rotation,
        vector(0, 1),
      );
      assert.ok(nclose(axis.x, Math.cos(angle), 1e-9));
      assert.ok(nclose(axis.y, Math.sin(angle), 1e-9));
      assert.ok(nclose(axis.z, 0, 1e-9));
      const active: IAutoMovieMotionHumanPerformance.IDisplayedContact[] =
        showTilted.value(time).people.flatMap(({ contacts }) =>
          contacts!.active.filter(
            ({ window }) => window.contact.support.kind === "person",
          ),
        );
      assert.equal(active.length, time < 1.125 ? 2 : 0);
      for (const { effector, support } of active) {
        assert.equal(effector.geometry.type, "normal");
        assert.equal(support.geometry.type, "normal");
        assert.ok(
          AutoMovieEngineVector3.distance(effector.geometry.point, support.geometry.point) <= AutoMovieEngineFilmTolerance.SITE,
        );
        assert.ok(
          nclose(
            AutoMovieEngineVector3.dot(
              effector.geometry.normal,
              support.geometry.normal,
            ),
            -Math.cos(angle),
            1e-9,
          ),
        );
      }
      assertClearance(tiltedBones.map((read) => read(time)));
    }

    const interrupted: IAutoMovieMotionHumanPerformance.IGroupContacts = {
      ...group,
      contacts: [{ ...group.contacts[0]!, end: turnStart }, group.contacts[1]!],
    };
    const sweep = rolling(Math.PI / 30);
    const freeRoll = make(
      members,
      [0, 0.2, 0.4],
      interrupted,
      undefined,
      articulatedBody,
      sweep,
      false,
    );
    assert.ok(gap(freeRoll, turnStart) > 0 && gap(freeRoll, turnEnd) > 0);
    assert.ok(gap(freeRoll, turnMiddle) < -AutoMovieEngineFilmTolerance.SELF);
    assertRecorded(
      () => make(members, undefined, interrupted, undefined, articulatedBody, sweep),
      (error) =>
        error.axis === "groupContacts[0]" &&
        error.reason.includes("interpenetrate") &&
        typeof error.value === "object" && error.value !== null &&
        "time" in error.value && typeof error.value.time === "number" &&
        turnStart < error.value.time && error.value.time < turnEnd,
    );

    // Keep the spherical sites close to the X axis and give their outward normals
    // a transverse component so they visibly turn at the 0.1 degree pitch peak.
    const outward: IAutoMovieVector3 = {
      x: Math.sqrt(1 - 0.01 ** 2),
      y: 0,
      z: 0.01,
    };
    const opposite: IAutoMovieVector3 = AutoMovieEngineVector3.scale(outward, -1);
    const pitchedBody: IAutoMovieMotionHumanBody = {
      ...articulatedBody,
      surfaces: {
        ...articulatedBody.surfaces,
        regions: {
          ...articulatedBody.surfaces.regions,
          hipLeft: {
            bone: "hips",
            point: AutoMovieEngineVector3.scale(outward, 0.1),
            normal: outward,
          },
          hipRight: {
            bone: "hips",
            point: AutoMovieEngineVector3.scale(opposite, 0.1),
            normal: opposite,
          },
        },
      },
    };
    const stations: readonly number[] = [0, 0.2, 0.4];
    const pitchGroup: IAutoMovieMotionHumanPerformance.IGroupContacts = {
      members,
      contacts: group.contacts,
    };
    const initialPitch: number = -2;
    const pitchBase: IAutoMovieQuaternion = AutoMovieEngineQuaternion.prepareAxisAngle({ x: 1, y: 0, z: 0 })(
      initialPitch,
    );
    const pitchPeak: number = Math.PI / 1800;
    const pitchedStill: ITravel = {
      ...still,
      rotation: turnCurve(0, 0, pitchBase),
    };
    const localSeam: number = 0.25;
    const seam: number = turnStart + localSeam * turnSpan;
    const splitTurn = (peak: number): IAutoMovieMotionHumanPreparedCurve => {
      const initial = turnCurve(0, peak, pitchBase);
      const q: IAutoMovieQuaternion = AutoMovieEngineQuaternion.prepareAxisAngle({ x: 1, y: 0, z: 0 })(
        initialPitch + turnAngle(peak, seam) * 180 / Math.PI,
      );
      // Expand the same quartic at u = 1/4 and start from its seam orientation.
      // Store the opposite quaternion sign in the later cell.
      return {
        ...initial,
        times: [turnStart, seam, turnEnd],
        origins: [...initial.origins!, -q.x, 0, 0, -q.w],
        coefficients: [
          ...initial.coefficients,
          0,
          3 * peak / turnSpan,
          -2 * peak / turnSpan ** 2,
          -16 * peak / turnSpan ** 3,
          16 * peak / turnSpan ** 4,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
        ],
      };
    };
    const travelPitch = (rotation: IAutoMovieMotionHumanPreparedCurve): readonly Travel[] =>
      [pitchedStill, { ...still, rotation }, pitchedStill];
    const neutralHips: IAutoMovieQuaternion = film.bones("a")(
      0.125,
    )[AutoMovieEngineBoneIndex.hips]!.worldRotation;
    const neutralNormal: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
      neutralHips,
      outward,
    );
    const forward: IAutoMovieVector3 = vector(1);
    const pitchVector = ({ x, y, z }: IAutoMovieVector3, angle: number): IAutoMovieVector3 => ({
      x,
      y: y * Math.cos(angle) - z * Math.sin(angle),
      z: y * Math.sin(angle) + z * Math.cos(angle),
    });
    const split: IAutoMovieMotionHumanPreparedCurve = splitTurn(pitchPeak);
    const twoCells = make(
      members,
      stations,
      pitchGroup,
      undefined,
      pitchedBody,
      travelPitch(split),
    );
    const delta: number = 1e-6;
    for (const movie of [
      make(
        members,
        stations,
        pitchGroup,
        undefined,
        pitchedBody,
        travelPitch(turnCurve(0, pitchPeak, pitchBase)),
      ),
      twoCells,
    ]) {
      const readPitch = movie.frame({
        people: members.map((subject) => ({
          subject,
          pose: true,
          bones: ["hips", "head"],
          contacts: true,
        })),
      });
      assert.ok(readPitch.success && readPitch.value !== null);
      for (const time of [
        1.125,
        turnMiddle,
        0.125,
        seam + delta,
        seam,
        seam - delta,
        turnEnd,
        turnStart,
        ...turnSamples,
      ]) {
        const { people } = readPitch.value(time);
        let activeCount: number = 0;
        for (const person of people) {
          const angle: number = initialPitch * (Math.PI / 180) + (person.subject === "b" ? turnAngle(pitchPeak, time) : 0);
          assert.ok(
            vclose(
              AutoMovieEngineQuaternion.rotateVector(
                person.pose!.root!.rotation,
                forward,
              ),
              pitchVector(forward, angle),
              1e-9,
            ),
          );
          const pelvis: IAutoMovieVector3 = person.bones![AutoMovieEngineBoneIndex.hips]!.worldPosition;
          for (const { window, effector, support } of person.contacts!.active) {
            if (window.contact.support.kind !== "person") continue;
            ++activeCount;
            assert.equal(effector.geometry.type, "normal");
            assert.equal(support.geometry.type, "normal");
            const side: number = window.contact.region === "hipLeft" ? 1 : -1;
            const normal: IAutoMovieVector3 = AutoMovieEngineVector3.scale(
              pitchVector(neutralNormal, angle),
              side,
            );
            assert.ok(vclose(effector.geometry.normal, normal, 1e-9));
            assert.ok(
              vclose(
                effector.geometry.point,
                AutoMovieEngineVector3.add(
                  pelvis,
                  AutoMovieEngineVector3.scale(normal, 0.1),
                ),
                1e-9,
              ),
            );
            assert.ok(
              AutoMovieEngineVector3.distance(effector.geometry.point, support.geometry.point) <= AutoMovieEngineFilmTolerance.SITE,
            );
            assert.ok(
              AutoMovieEngineVector3.dot(effector.geometry.normal, support.geometry.normal) < 0,
            );
            const partner: string = window.contact.support.subject;
            const otherPelvis: IAutoMovieVector3 = people.find(
              ({ subject }) => subject === partner,
            )!.bones![AutoMovieEngineBoneIndex.hips]!.worldPosition;
            assert.ok(
              AutoMovieEngineVector3.distance(pelvis, otherPelvis) - 0.2 <= AutoMovieEngineFilmTolerance.SITE,
            );
          }
        }
        assert.equal(activeCount, time < 1.125 ? 2 : 0);
        assertClearance(people.map(({ bones }) => bones!));
      }
    }
    const readTwoCellPitch = twoCells.pose("b");
    const shownAngle = (time: number): number => {
      const direction: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
        readTwoCellPitch(time).root!.rotation,
        forward,
      );
      return Math.atan2(-direction.y, direction.z);
    };
    const rate: number = 32 * pitchPeak * localSeam * (1 - localSeam) * (1 - 2 * localSeam) / turnSpan;
    assert.ok(
      nclose((shownAngle(seam) - shownAngle(seam - delta)) / delta, rate, 1e-7),
    );
    assert.ok(
      nclose((shownAngle(seam + delta) - shownAngle(seam)) / delta, rate, 1e-7),
    );

    const stride: number = split.degree + 1;
    const alter = (index: number, value: number): IAutoMovieMotionHumanPreparedCurve => ({
      ...split,
      coefficients: split.coefficients.map((coefficient, i) =>
        i === index ? value : coefficient,
      ),
    });
    const refused: readonly (readonly [IAutoMovieMotionHumanPreparedCurve, string])[] = [
      [alter(4 * stride + 2, 0.01), "single world axis"],
      [alter(3 * stride, 0.01), "orientation is discontinuous"],
      [alter(3 * stride + 1, 0), "angular rate is discontinuous"],
      [splitTurn(Math.PI / 2), "pitch interval bounded within 45 degrees"],
    ];
    for (const [rotation, reason] of refused)
      assertRecorded(
        () => make(members, stations, pitchGroup, undefined, pitchedBody, travelPitch(rotation)),
        (error) => error.axis === "groupContacts[0]" && error.reason.includes(reason),
      );

    // Move B's actual head sphere beside A's, clear by 8 mm at the held pitch.
    // A small forward pitch closes that gap through B's head-to-root lever.
    const headIndex: number = AutoMovieEngineBoneIndex.head;
    const head = twoCells.bones("b")(turnStart)[headIndex]!;
    const shift: IAutoMovieVector3 = {
      x: 0.04 - 0.2,
      y: 0,
      z: -Math.sqrt(0.198 ** 2 - 0.04 ** 2),
    };
    const shiftedHead: IAutoMovieVector3 = AutoMovieEngineVector3.add(
      headOffset,
      AutoMovieEngineQuaternion.rotateVector(
        AutoMovieEngineQuaternion.inverse(head.worldRotation),
        shift,
      ),
    );
    const alteredBody: IAutoMovieMotionHumanBody = {
      ...pitchedBody,
      colliders: {
        ...pitchedBody.colliders,
        segments: pitchedBody.colliders.segments.map((segment) =>
          segment.bone === "head" ? { ...segment, offset: shiftedHead } : segment,
        ),
      },
    };
    const betweenContacts: IAutoMovieMotionHumanPerformance.IGroupContacts = {
      ...pitchGroup,
      contacts: interrupted.contacts,
    };
    const collisionBody = (subject: string): IAutoMovieMotionHumanBody => subject === "b"
      ? alteredBody
      : pitchedBody;
    const collisionSweep: readonly Travel[] = travelPitch(splitTurn(0.015));
    const loosePitch = make(
      members,
      stations,
      betweenContacts,
      undefined,
      collisionBody,
      collisionSweep,
      false,
    );
    const readLeft = loosePitch.bones("a");
    const readMiddle = loosePitch.bones("b");
    const pitchGap = (time: number): number => {
      const bone = readMiddle(time)[headIndex]!;
      const shifted: IAutoMovieVector3 = AutoMovieEngineVector3.add(
        bone.worldPosition,
        AutoMovieEngineQuaternion.rotateVector(bone.worldRotation, shiftedHead),
      );
      return AutoMovieEngineVector3.distance(headCentre(readLeft(time)), shifted) - 0.19;
    };
    assert.ok(pitchGap(turnStart) > 0 && pitchGap(turnEnd) > 0);
    assert.ok(pitchGap(seam) > -AutoMovieEngineFilmTolerance.SELF);
    assert.ok(pitchGap(turnMiddle) < -AutoMovieEngineFilmTolerance.SELF);
    assertRecorded(
      () => make(members, stations, betweenContacts, undefined, collisionBody, collisionSweep),
      (error) => error.axis === "groupContacts[0]" &&
        error.reason.includes("interpenetrate") && typeof error.value === "object" && error.value !== null &&
        "time" in error.value && typeof error.value.time === "number" && seam < error.value.time && error.value.time < turnEnd,
    );

    // Dyadic durations and peaks make each polynomial neutral and at rest at its ends exactly.
    const axisChange: number = 0.5;
    const mixedEnd: number = 0.75;
    const mixedPeak: number = 1 / 1024;
    const mixedPitch: IAutoMovieMotionHumanPreparedCurve = turnCurve(
      0,
      mixedPeak,
      { ...identity, w: -1 },
      axisChange,
      mixedEnd,
    );
    const mixedTurn = (peak: number): IAutoMovieMotionHumanPreparedCurve => {
      const initial: IAutoMovieMotionHumanPreparedCurve = turnCurve(
        2,
        peak,
        identity,
        turnStart,
        axisChange,
      );
      return {
        ...initial,
        times: [turnStart, axisChange, mixedEnd],
        coefficients: [...initial.coefficients, ...mixedPitch.coefficients],
        origins: [...initial.origins!, ...mixedPitch.origins!],
      };
    };
    const travelMixed = (rotation: IAutoMovieMotionHumanPreparedCurve): readonly Travel[] =>
      [still, { ...still, rotation }, still];
    const mixed: IAutoMovieMotionHumanPreparedCurve = mixedTurn(mixedPeak);
    const mixedFilm = make(
      members,
      stations,
      pitchGroup,
      undefined,
      pitchedBody,
      travelMixed(mixed),
    );
    const showMixed = mixedFilm.frame({
      people: members.map((subject) => ({
        subject,
        pose: true,
        bones: ["hips", "head"],
        contacts: true,
      })),
    });
    assert.ok(showMixed.success && showMixed.value !== null);
    const sideAxis: IAutoMovieVector3 = { x: 1, y: 0, z: 0 };
    const rollVector = ({ x, y, z }: IAutoMovieVector3, angle: number): IAutoMovieVector3 => ({
      x: x * Math.cos(angle) - y * Math.sin(angle),
      y: x * Math.sin(angle) + y * Math.cos(angle),
      z,
    });
    const rollMiddle: number = (turnStart + axisChange) / 2;
    const pitchMiddle: number = (axisChange + mixedEnd) / 2;
    for (const time of [
      1.125,
      rollMiddle,
      pitchMiddle,
      axisChange + delta,
      axisChange,
      axisChange - delta,
      0.125,
      turnStart,
      mixedEnd,
    ]) {
      const { people } = showMixed.value(time);
      const middle = people.find(({ subject }) => subject === "b")!;
      const roll: number = turnAngle(mixedPeak, time, turnStart, axisChange);
      const pitch: number = turnAngle(mixedPeak, time, axisChange, mixedEnd);
      const shown: IAutoMovieQuaternion = middle.pose!.root!.rotation;
      assert.ok(
        vclose(
          AutoMovieEngineQuaternion.rotateVector(shown, sideAxis),
          rollVector(sideAxis, roll),
          1e-9,
        ),
      );
      assert.ok(
        vclose(
          AutoMovieEngineQuaternion.rotateVector(shown, forward),
          pitchVector(forward, pitch),
          1e-9,
        ),
      );
      const active = people.flatMap((person) => person.contacts!.active.filter(
        ({ window }) => window.contact.support.kind === "person",
      ).map((contact) => ({ subject: person.subject, ...contact })));
      assert.equal(active.length, time < 1.125 ? 2 : 0);
      for (const { subject, effector, support, window } of active) {
        assert.equal(effector.geometry.type, "normal");
        assert.equal(support.geometry.type, "normal");
        const normal: IAutoMovieVector3 = subject === "b"
          ? pitchVector(rollVector(neutralNormal, roll), pitch)
          : neutralNormal;
        const side: number = window.contact.region === "hipLeft" ? 1 : -1;
        assert.ok(
          vclose(
            effector.geometry.normal,
            AutoMovieEngineVector3.scale(normal, side),
            1e-9,
          ),
        );
        assert.ok(
          AutoMovieEngineVector3.dot(effector.geometry.normal, support.geometry.normal) < 0,
        );
        assert.ok(
          AutoMovieEngineVector3.distance(effector.geometry.point, support.geometry.point) <= AutoMovieEngineFilmTolerance.SITE,
        );
      }
      assertClearance(people.map(({ bones }) => bones!));
    }
    const readMixed = mixedFilm.pose("b");
    const basisY = (axis: IAutoMovieVector3, time: number): number =>
      AutoMovieEngineQuaternion.rotateVector(
        readMixed(time).root!.rotation,
        axis,
      ).y;
    assert.ok(
      nclose(
        (basisY(sideAxis, axisChange) - basisY(sideAxis, axisChange - delta)) / delta,
        0,
        1e-6,
      ),
    );
    assert.ok(
      nclose(
        (basisY(forward, axisChange + delta) - basisY(forward, axisChange)) / delta,
        0,
        1e-6,
      ),
    );

    const changeMixed = (index: number, value: number): IAutoMovieMotionHumanPreparedCurve => ({
      ...mixed,
      coefficients: mixed.coefficients.map((coefficient, i) =>
        i === index ? value : coefficient,
      ),
    });
    const thirdTurn: IAutoMovieMotionHumanPreparedCurve = turnCurve(
      2,
      mixedPeak,
      identity,
      mixedEnd,
      1,
    );
    const secondChange: IAutoMovieMotionHumanPreparedCurve = {
      ...mixed,
      times: [...mixed.times, 1],
      coefficients: [...mixed.coefficients, ...thirdTurn.coefficients],
      origins: [...mixed.origins!, ...thirdTurn.origins!],
    };
    const mixedRefusals: readonly (readonly [IAutoMovieMotionHumanPreparedCurve, string])[] = [
      [changeMixed(2 * stride, 0.001), "shared neutral orientation"],
      [changeMixed(3 * stride, 0.001), "shared neutral orientation"],
      [changeMixed(3 * stride + 1, 0.001), "zero angular rate"],
      [secondChange, "change world axis only once"],
    ];
    for (const [rotation, reason] of mixedRefusals)
      assertRecorded(
        () => make(members, stations, pitchGroup, undefined, pitchedBody, travelMixed(rotation)),
        (error) => error.axis === "groupContacts[0]" && error.reason.includes(reason),
      );

    const mixedSweep: readonly Travel[] = travelMixed(mixedTurn(1 / 16));
    const freeMixed = make(
      members,
      stations,
      betweenContacts,
      undefined,
      pitchedBody,
      mixedSweep,
      false,
    );
    for (const time of [0.125, turnStart, axisChange, turnEnd, mixedEnd, 1.125])
      assert.ok(gap(freeMixed, time) > 0);
    assert.ok(gap(freeMixed, rollMiddle) < -AutoMovieEngineFilmTolerance.SELF);
    assertRecorded(
      () => make(members, stations, betweenContacts, undefined, pitchedBody, mixedSweep),
      (error) => error.axis === "groupContacts[0]" &&
        error.reason.includes("interpenetrate") && typeof error.value === "object" && error.value !== null &&
        "time" in error.value && typeof error.value.time === "number" && turnStart < error.value.time && error.value.time < axisChange &&
        gap(freeMixed, error.value.time) < -AutoMovieEngineFilmTolerance.SELF,
    );

    const quarter: ITravel = { ...still, rotation: turnCurve(0, Math.PI / 2) };
    const singular: readonly Travel[] = [quarter, quarter, quarter];
    const freePitch = make(
      members,
      stations,
      pitchGroup,
      undefined,
      pitchedBody,
      singular,
      false,
    );
    const unboundPitch = freePitch.pose("b");
    for (const time of [turnStart, turnMiddle, turnEnd]) {
      const expected: IAutoMovieVector3 = time === turnMiddle
        ? { x: 0, y: -1, z: 0 }
        : forward;
      assert.ok(
        vclose(
          AutoMovieEngineQuaternion.rotateVector(
            unboundPitch(time).root!.rotation,
            forward,
          ),
          expected,
          1e-9,
        ),
      );
      assertClearance(members.map((subject) => freePitch.bones(subject)(time)));
    }
    assertRecorded(
      () => make(members, stations, pitchGroup, undefined, pitchedBody, singular),
      (error) => error.axis === "groupContacts[0]" &&
        error.reason.includes("pitch interval bounded within 45 degrees"),
    );

    const between: IAutoMovieMotionHumanPerformance.IGroupContacts = {
      ...group,
      contacts: [{ ...group.contacts[0]!, start: 0.25 }, group.contacts[1]!],
    };
    assertRecorded(
      () => make(members, undefined, between, undefined, body,
        [{ ...own, midVelocity: vector(0.9) }, relay, incoming]),
      (error) => error.axis === "groupContacts[0]" &&
        error.reason.includes("contact points"),
    );
    const crossing: ITravel = {
      positions: [origin, vector(0.1, -0.016), vector(0.3), vector(0.6)],
    };
    assertRecorded(
      () => make(members, undefined, group, undefined, body, [own, relay, crossing]),
      (error) => error.axis === "groupContacts[0]" &&
        error.reason.includes("interpenetrate"),
    );

    assertRecorded(
      () => make(members, undefined, group, undefined, body, [1, 1, 0.75]),
      (error) => error.reason.includes("contact points"),
    );
    assertRecorded(
      () => make(members, [0, 0.1, 0.4], { members, contacts: group.contacts }),
      (error) => error.reason.includes("interpenetrate"),
    );
    const offMaterial: IAutoMovieMotionHumanBody = {
      ...body,
      surfaces: {
        ...body.surfaces,
        regions: {
          ...body.surfaces.regions,
          hipLeft: {
            ...body.surfaces.regions.hipLeft!,
            point: { x: 0.1, y: 0, z: 0.1 },
          },
          hipRight: {
            ...body.surfaces.regions.hipRight!,
            point: { x: -0.1, y: 0, z: 0.1 },
          },
        },
      },
    };
    assertRecorded(
      () => make(members, undefined, group, undefined, offMaterial),
      (error) => error.reason.includes("no corresponding material contact"),
    );
    assertRecorded(
      () => make(members, undefined, {
        ...group,
        contacts: [...group.contacts, {
          ...group.contacts[0]!,
          a: { subject: "c", part: "seat", region: "hipLeft" },
          b: { subject: "a", part: "seat", region: "hipRight" },
        }],
      }),
      (error) => error.reason.includes("cycle cannot close"),
    );
    assertRecorded(
      () => make(members, undefined, group, 0.5),
      (error) => error.reason.includes("placed span"),
    );

    const roster: string[] = Array.from({ length: 24 }, (_, i) => `performer-${i}`);
    const chain: IAutoMovieMotionHumanPerformance.IGroupContacts = {
      anchor: roster[0]!,
      members: roster,
      contacts: roster.slice(1).map((subject, index) => ({
        a: { ...group.contacts[0]!.a, subject: roster[index]! },
        b: { ...group.contacts[0]!.b, subject },
        start: 0.125,
        end: 1.125,
      })),
    };
    const chainFilm = make(roster, roster.map((_, index) => index * 3), chain, 2, body,
      roster.map(() => ({ ...still, head: nod(0.1) })));
    const playedChain = chainFilm.frame({ people: roster.map((subject) => ({ subject, contacts: true })) });
    assert.ok(playedChain.success && playedChain.value !== null);
    for (const time of [0.125001, 0.125, 0.124999, 1.125, 1.124999])
      assert.deepEqual(
        playedChain.value(time).people.map(({ contacts }) => contacts!.active.filter(
          ({ window }) => window.contact.support.kind === "person",
        ).length),
        roster.map((_, index) => time < 0.125 || 1.125 <= time ? 0
          : index === 0 || index === roster.length - 1 ? 1 : 2),
      );

    const first = group.contacts[0]!;
    const overlapping: IAutoMovieMotionHumanPerformance.IGroupContacts = {
      ...group,
      contacts: [
        { ...first, start: 0.625, end: 1.125 },
        first,
        { a: first.b, b: first.a, start: 0.5, end: 0.75 },
        group.contacts[1]!,
      ],
    };
    const hip = body.colliders.segments[0]!;
    const withSpheres = (positions: readonly IAutoMovieVector3[]): IAutoMovieMotionHumanBody => ({
      ...body,
      colliders: {
        ...body.colliders,
        segments: [{
          ...hip,
          shapes: [
            ...hip.shapes,
            ...positions.map((position, i) => ({
              kind: "sphere" as const,
              id: `sphere-${i}`,
              material: "skin" as const,
              radius: 0.1,
              transform: { position, rotation: identity },
            })),
          ],
        }],
      },
    });
    const dense = withSpheres(Array.from({ length: 8 }, () => origin));
    const denseFilm = make(members, undefined, overlapping, 2, dense,
      [still, { ...still, head: nod(0.1) }, still]);
    const playedDense = denseFilm.frame({ people: [{ subject: "b", contacts: true }] });
    assert.ok(playedDense.success && playedDense.value !== null);
    const handoffTimes = [0.624999, 0.625, 0.625001];
    const frames = handoffTimes.map((time) => playedDense.value(time));
    assert.deepEqual(frames.map(({ people }) => people[0]!.contacts!.active.filter(
      ({ window }) => window.contact.support.kind === "person",
    ).length), [2, 3, 3]);
    assert.deepEqual(
      frames[1]!.people[0]!.contacts!.events.filter(
        ({ event }) => event.contact.window.contact.support.kind === "person",
      ).map(({ event }) => event.type),
      ["end", "start", "start"],
    );
    for (let i = handoffTimes.length - 1; i >= 0; --i)
      assert.deepEqual(playedDense.value(handoffTimes[i]!), frames[i]);

    // The unlinked outer performers have two coincident radius-0.1 m spheres
    // beyond the rest of the first performer's shapes. The first one must win.
    const far = Array.from({ length: 12 }, (_, index) => vector(1 + index));
    const leftCollision = withSpheres([...far, vector(0.4, 0.4), vector(0.4, 0.4)]);
    const rightCollision = withSpheres([vector(0.4), ...far.map(({ z }) => vector(z + 20))]);
    assertRecorded(
      () => make(members, undefined, group, 2, (subject) =>
        subject === "a" ? leftCollision : subject === "c" ? rightCollision : body),
      (error) => {
        assert.equal(error.axis, "groupContacts[0]");
        const value = error.value as {
          first: { subject: string; shape: string };
          second: { subject: string; shape: string };
          time: number;
          distance: number;
        };
        assert.equal(value.first.subject, "a");
        assert.equal(value.first.shape, "sphere-12");
        assert.equal(value.second.subject, "c");
        assert.equal(value.second.shape, "sphere-0");
        assert.equal(value.time, 0.125);
        assert.ok(nclose(value.distance, -0.2, 1e-9));
        return true;
      },
    );

    const simulation = await film.simulate(
      { start: 0.25, end: 0.5, subjects: ["c"] },
      { kind: "simulated" },
    );
    assert.equal(simulation.success, false);
    if (!simulation.success) assert.equal(simulation.errors[0]?.path, "window");
    assert.equal(simulation.value, film);
  });
});

/**
 * Sync and public cue reads share an action's realized end.
 *
 * Scenarios:
 *
 * 1. An independently cued replacement cuts the carrier at 0.75 s.
 *    A partner can sync to the exact cut event at 0.75 s.
 * 2. The carrier's planned 1.75 s event is unavailable to both cue readers.
 * 3. Moving the replacement to 2 s preserves the 1.75 s event.
 */
describe("perform implicit cut cue", () => {
  interface IHold {
    readonly length: number;
    readonly events?: readonly IAutoMovieMotionEvent[];
  }

  function hold(
    context: IAutoMovieMotionHumanActionContext<IHold>,
  ): IAutoMovieMotionHumanPrepared {
    const phases: IAutoMovieMotionHumanPhases<"start" | "end" | "held"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
      phases: [
        { name: "held", length: context.params.length, fixed: true, event: false },
      ],
    }));
    const base = AutoMovieMotionHumanBase.entered(context, { phases });
    return requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
      phases,
      base: { ...base, events: context.params.events ?? [] },
      interrupts: requireMotionValue(AutoMovieMotionHumanCut.table({
        rows: [{ target: "stop", window: "anytime", blend: 0 }],
      })),
      parts: [],
    }));
  }

  test("Sync and public cue reads share an action's realized end", async () => {
    const actor: IAutoMovieMotionHumanPerformer = {
      subject: "actor",
      body: await humanFixtureBody("m-average"),
      at: { x: 0, y: 0, z: 0 },
      yaw: 0,
      proficiency: { type: "level", level: "trained" },
    };
    const partner: IAutoMovieMotionHumanPerformer = {
      ...actor,
      subject: "partner",
      at: { x: 2, y: 0, z: 0 },
    };
    function stage(cut: number, event: string): AutoMovieMotionHumanPerformance {
      const carrier = AutoMovieMotionHumanChain.subject("actor")
        .play<IHold>({
          name: "lead",
          anchor: "carrier",
          template: hold,
          params: {
            length: 4,
            events: [
              { name: "first", time: 0.75 },
              { name: "second", time: 1.75 },
            ],
          },
        })
        .play<IHold>({
          name: "stop",
          anchor: "replacement",
          template: hold,
          params: { length: 1 },
        })
        .sync({ of: "tape", event: "stop" });
      const response = AutoMovieMotionHumanChain.subject("partner")
        .play<IHold>({
          name: "stand",
          anchor: "response",
          template: hold,
          params: { length: 1 },
        })
        .sync({ of: "carrier", event });
      return new AutoMovieMotionHumanPerformance({
        seed: "implicit-cut-cue",
        performers: [actor, partner],
        composition: { type: "parallel", parts: [carrier.node, response.node] },
        cues: { tape: [{ name: "stop", time: cut }] },
      });
    }

    const early = stage(0.75, "first");
    assert.equal(early.segments("actor")[0]?.end, 0.75);
    assert.equal(requireHumanValidation(early.time({ of: "replacement", event: "start" })), 0.75);
    assert.equal(requireHumanValidation(early.time({ of: "carrier", event: "first" })), 0.75);
    assert.equal(requireHumanValidation(early.time({ of: "response", event: "start" })), 0.75);
    assert.equal(requireHumanValidation(early.time({ of: "tape", event: "stop" })), 0.75);
    const abandoned = early.time({ of: "carrier", event: "second" });
    assert.ok(!abandoned.success && abandoned.value === null);
    assert.equal(abandoned.errors[0]?.axis, "event");

    const late = stage(2, "second");
    assert.equal(late.segments("actor")[0]?.end, 2);
    assert.equal(requireHumanValidation(late.time({ of: "carrier", event: "second" })), 1.75);
    assert.equal(requireHumanValidation(late.time({ of: "response", event: "start" })), 1.75);
    const refused: AutoMovieMotionHumanPerformance = stage(0.75, "second");
    assert.deepEqual(refused.errors.map(({ axis }) => axis), ["event"]);
    assert.deepEqual(refused.segments("partner"), []);
  });
});

/**
 * Play physical particle grips and named rims through the performance entry.
 *
 * Scenarios:
 * 1. A named material grip holds its chosen vertex even when another is closer.
 * 2. Both grips deliver hand load only while holding, and rim reads follow the
 *    same material cycle in either seek order with independent output records.
 * 3. An unknown rim, unavailable particle and out-of-contact particle refuse.
 * 4. An indexed cloth cannot claim the two endpoints of a lattice model cord.
 */
describe("perform indexed soft prop", () => {
  /** Read one particle from the packed coordinates. */
  function vertex(positions: number[], particle: number): IAutoMovieVector3 {
    const index: number = 3 * particle;
    return {
      x: positions[index]!,
      y: positions[index + 1]!,
      z: positions[index + 2]!,
    };
  }

  test("Play physical particle grips and named rims through the performance entry", async () => {
    const zero: IAutoMovieVector3 = { x: 0, y: 0, z: 0 };
    const dt: number = 0.125;
    const actor: IAutoMovieMotionHumanPerformer = {
      subject: "actor",
      body: await humanFixtureBody("m-average"),
      at: zero,
      yaw: 0,
      proficiency: { type: "level", level: "trained" },
    };
    function place(
      prop?: IAutoMovieMotionHumanProp,
      particle?: number,
    ): AutoMovieMotionHumanPerformance {
      return new AutoMovieMotionHumanPerformance({
        seed: "indexed-soft-prop",
        performers: [actor],
        props: prop === undefined ? [] : [prop],
        composition: AutoMovieMotionHumanChain.subject(actor.subject).play({
          name: "handle",
          params: {},
          template(context: IAutoMovieMotionHumanActionContext) {
            const phases: IAutoMovieMotionHumanPhases<"start" | "end" | "wait" | "close" | "release"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
              phases: [
                { name: "wait", length: dt, fixed: true, event: false },
                { name: "close", length: 2 * dt, fixed: true, event: false },
                { name: "release", length: dt, fixed: true, event: false },
              ],
            }));
            return AutoMovieMotionHumanAuthoring.prepareResult(context, {
              phases,
              base: AutoMovieMotionHumanBase.entered(context, { phases }),
              parts:
                prop === undefined
                  ? []
                  : [
                      AutoMovieMotionHumanGrip.soft(context, {
                        phases,
                        prop: prop.subject,
                        side: "left",
                        time: "close",
                        end: "release",
                        ...(particle === undefined ? {} : { particle }),
                      }),
                    ],
            });
          },
        }).node,
      });
    }
    const hand = place().bones(actor.subject)(dt)[
      AutoMovieEngineBoneIndex.leftHand
    ]!;
    const socket: IAutoMovieVector3 = AutoMovieEngineVector3.add(
      hand.worldPosition,
      AutoMovieEngineQuaternion.rotateVector(
        hand.worldRotation,
        actor.body.surfaces.sockets.gripLeft.point,
      ),
    );
    const cloth: IAutoMovieMotionHumanProp = {
      subject: "garment",
      frame: { position: zero, rotation: { x: 0, y: 0, z: 0, w: 1 } },
      points: {},
      soft: {
        type: "indexed-cloth",
        version: 1,
        id: "material",
        units: "meter",
        rest: [
          socket.x - 0.001,
          socket.y,
          socket.z,
          socket.x + 0.003,
          socket.y,
          socket.z,
          socket.x,
          socket.y - 0.04,
          socket.z,
        ],
        mass: [0.01, 0.01, 0.01],
        indices: [0, 1, 2],
        rims: { waist: 1 },
        solver: {
          fixedStepDuration: dt,
          gravity: zero,
          drag: 0,
          iterations: 3,
          stretchCompliance: 0.001,
          referenceSpeed: 0.025,
          maxSteps: 4,
        },
        anchors: [],
        states: [],
        colliders: [],
        wind: null,
        selfCollision: false,
      },
    };
    const named: AutoMovieMotionHumanPerformance = place(cloth, 1);
    const nearest: AutoMovieMotionHumanPerformance = place(cloth);
    const read: (t: number) => number[] = requireMotionValue(named.soft(cloth.subject));
    const closest: (t: number) => number[] = requireMotionValue(nearest.soft(cloth.subject));
    assert.ok(vclose(vertex(read(dt), 1), socket, 1e-9));
    assert.ok(vclose(vertex(closest(dt), 0), socket, 1e-9));
    assert.ok(!vclose(vertex(closest(dt), 1), socket, 1e-4));

    const load: (t: number) => IAutoMovieVector3 =
      requireMotionValue(named.softLoad(cloth.subject, actor.subject, "left"));
    assert.ok(AutoMovieEngineVector3.length(load(dt)) > 0);
    assert.ok(vclose(load(3 * dt), zero, 1e-12));
    const rim: (t: number) => IAutoMovieVector3[] = requireMotionValue(named.softRim(
      cloth.subject,
      "waist",
    ));
    for (const time of [4 * dt, dt / 2, 2 * dt, 0, dt, 2 * dt]) {
      const points: IAutoMovieVector3[] = rim(time);
      const expected: number[] = read(time);
      assert.equal(points.length, 3);
      for (const [index, particle] of [1, 2, 0].entries())
        assert.ok(vclose(points[index]!, vertex(expected, particle), 1e-12));
    }
    rim(dt)[0]!.x += 1;
    assert.ok(vclose(rim(dt)[0]!, socket, 1e-9));

    const missingRim = named.softRim(cloth.subject, "cuff");
    assert.ok(!missingRim.success && missingRim.value === null);
    assert.deepEqual([missingRim.errors[0]?.kind, missingRim.errors[0]?.axis], ["affordance", "rim"]);
    const unavailable: AutoMovieMotionHumanPerformance = place(cloth, 99);
    const unreachable: AutoMovieMotionHumanPerformance = place(cloth, 2);
    const wrongSpan: AutoMovieMotionHumanPerformance =
      place({ ...cloth, softSpan: { owner: "frame", id: "span" } });
    assert.deepEqual(
      [unavailable, unreachable, wrongSpan].map(({ errors }) =>
        errors.map(({ kind, axis }) => [kind, axis]),
      ),
      [[["parameter", "particle"]], [["reach", "particle"]], [["parameter", "softSpan"]]],
    );
    for (const take of [unavailable, unreachable]) {
      const retained = take.soft(cloth.subject).value;
      const retainedLoad = take.softLoad(cloth.subject, actor.subject, "left").value;
      assert.ok(retained !== null && retained(2 * dt).every(Number.isFinite));
      assert.ok(retainedLoad !== null && vclose(retainedLoad(2 * dt), zero, 1e-12));
    }
    const retained = wrongSpan.soft(cloth.subject).value;
    assert.ok(retained !== null && retained(2 * dt).every(Number.isFinite));
  });
});

/**
 * A whole-film breath holds through the final displayed pose of a stationary
 * stand. An independent scheduled head angle keeps its half-open window.
 *
 * Scenarios:
 *
 * 1. A film ending at the top of an inhale retains its chest flexion and
 *    distal finger joint position at the exact end.
 * 2. A zero-fade head layer starts exactly at the midpoint of the inhale and
 *    drops at the exact endpoint it shares with the breath.
 * 3. Reading the boundaries out of order leaves the terminal display unchanged.
 *
 * @evidence contracts/development/common.md#meaningful-documentation The stand is fixed. The two layers share an endpoint and have distinct endpoint behavior, observable in clinical joint angles and the displayed finger position.
 * @evidence contracts/development/testing.md#behavioral-verification Builds one in-memory performance with one standing subject, the authored breath, and a constant head joint track. Its pose and world bone readers expose the exact boundaries and the terminal replay.
 * @evidence contracts/development/testing.md#independent-expectations The seeded cycle at 30 breaths per minute has a two-second period, with the inhale crest 0.84 s after the preceding trough. It changes chest flexion by at least 1.5 degrees. The scheduled head track adds ten degrees on its window. A microsecond at the stopped crest leaves each finger coordinate within one micrometre.
 */
describe("perform layers terminal", () => {
  test("A whole-film breath holds through the final displayed pose of a stationary stand", async () => {
    const seed: string = "whole-film-breath-terminal";
    const subject: string = "actor";
    const phase: number = AutoMovieEngineRandom.createRandom(
      AutoMovieEngineRandom.deriveSeed(
        seed,
        subject,
        "layer:breath",
        "0",
        "breath.phase",
      ),
    ).float(0);
    // At 30 breaths per minute cycle one starts at 2 * (1 - phase).
    const exhaled: number = 2 * (1 - phase);
    const start: number = exhaled + 0.42;
    const end: number = exhaled + 0.84;
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const head: IAutoMovieMotionHumanLayer = {
      name: "head-pose",
      channels: ["head"],
      prepare: (
        _context: IAutoMovieMotionHumanLayer.IContext,
        window: IAutoMovieMotionHumanLayer.IWindow,
      ): IAutoMovieMotionHumanPreparedPart =>
        prepareHumanPart({
          tracks: [
            prepareHumanJointTrack({
              ...window,
              bone: "head",
              blend: "add",
              angles: [
                {
                  type: "stop",
                  time: window.start,
                  value: { x: 10, y: 0, z: 0 },
                },
              ],
            }),
          ],
        }),
    };
    const take: AutoMovieMotionHumanPerformance =
      new AutoMovieMotionHumanPerformance({
        seed,
        performers: [
          {
            subject,
            body,
            at: { x: 0, y: 0, z: 0 },
            yaw: 0,
            proficiency: { type: "level", level: "trained" },
          },
        ],
        composition: AutoMovieMotionHumanChain.subject(subject).play({
          name: "stand",
          params: {},
          template(
            context: IAutoMovieMotionHumanActionContext,
          ): IAutoMovieMotionHumanPrepared {
            const phases: IAutoMovieMotionHumanPhases<"start" | "end" | "held"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
              phases: [{ name: "held", length: end, fixed: true, event: false }],
            }));
            return requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
              phases,
              base: AutoMovieMotionHumanBase.entered(context, { phases }),
              parts: [],
            }));
          },
        }).node,
        layers: {
          [subject]: [
            {
              type: "wholeFilm",
              layer: requireMotionValue(AutoMovieMotionHumanSecondary.breath({ rate: 30 })),
            },
            { type: "value", layer: head, start, end, fade: 0 },
          ],
        },
      });
    const read: (t: number) => IAutoMoviePose = take.pose(subject);
    const bones: (t: number) => IAutoMovieResolvedBones = take.bones(subject);
    function flexion(bone: AutoMovieHumanoidBone, time: number): number {
      return read(time).joints.find((joint) => joint.bone === bone)?.flexion ?? 0;
    }
    function distalPoint(time: number): IAutoMovieVector3 {
      return bones(
        time,
      )[AutoMovieEngineBoneIndex.leftMiddleDistal]!.worldPosition;
    }

    const tolerance: number = 1e-6;
    const beforeEnd: number = end - 1e-6;
    const terminal: IAutoMovieVector3 = distalPoint(take.end);
    const chest: number = flexion("chest", take.end);
    assert.ok(flexion("chest", exhaled) - chest >= 1.5 - tolerance &&
        nclose(chest, flexion("chest", beforeEnd), tolerance) &&
        vclose(terminal, distalPoint(beforeEnd), tolerance), "the final frame includes the inhale crest");
    const headBefore: number = flexion("head", start - 1e-6);
    assert.ok(nclose(flexion("head", start), headBefore + 10, tolerance) &&
        nclose(flexion("head", beforeEnd), headBefore + 10, tolerance) &&
        nclose(flexion("head", take.end), headBefore, tolerance), "the scheduled head track owns only its half-open window");
    assert.ok(vclose(distalPoint(take.end), terminal, tolerance), "the final finger position is the same after a backward seek");
  });
});

/**
 * Prepared ordinary prop custody skips unrelated spans and preserves exact
 * opening, holding and release decisions.
 *
 * Scenarios:
 *
 * 1. The index and the live scan agree at shuffled times with nested grips,
 *    wear, a socket, a zero-length span, ties and unbounded endpoints.
 * 2. Preparing many disjoint releases reads their endpoints a linear number of
 *    times. Sampling one span or rest looks at only the nearby spans.
 * 3. A pair that opens and ends together carries and releases at the
 *    midpoint of its two independently moving hands.
 * 4. Public playback carries a case through four grip windows. Forward and
 *    reverse reads agree on its position during holds and in the gaps.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Names boundary precedence, disjoint span cost, pair fit and release, and the read orders for displayed holds.
 * @evidence contracts/development/testing.md#behavioral-verification Compares the fixed and live readers under all closure flags, reads the prepared frame with watched grip endpoints, and samples public prop playback through an authored chain.
 * @evidence contracts/development/testing.md#independent-expectations Each disjoint hand follows X equals time. Paired hands at X equal to time minus one and twice time plus one give a midpoint of one and a half times time, frozen at release. In public playback, case travel is root speed times accumulated hold time, counting simultaneous grips once.
 */
describe("perform ordinary custody index", () => {
  type Grip = IAutoMovieMotionHumanPerformanceState.IGrip;

  const EPSILON: number = 1e-7;

  const ACTOR: string = "actor";

  const PROP: IAutoMovieMotionHumanProp = {
    subject: "case",
    frame: {
      position: { x: 0, y: 0.8, z: 0.5 },
      rotation: { x: 0, y: 0, z: 0, w: 1 },
    },
    points: {},
  };

  /** Check the displayed prop through separated holds, including a two-hand hold. */
  async function verifyDisplayedCustody(): Promise<void> {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const duration: number = 8;
    const speed: number = 0.05;
    const windows = [
      [1, 2, "rightHand"],
      [3, 4, "rightHand"],
      [3, 4, "leftHand"],
      [5, 6, "leftHand"],
      [7, 7.5, "rightHand"],
    ] as const;
    const contacts: IAutoMovieMotionHumanPreparedContact[] = windows.map(
      ([start, end, part]): IAutoMovieMotionHumanPreparedContact => ({
        kind: "grip",
        part,
        start: start / duration,
        end: end / duration,
        support: {
          kind: "prop",
          subject: PROP.subject,
          followDisplayedHand: true,
        },
      }),
    );
    const film = new AutoMovieMotionHumanPerformance({
      seed: "ordinary-prop-custody-index",
      performers: [
        {
          subject: ACTOR,
          body,
          at: { x: 0, y: 0, z: 0 },
          yaw: 0,
          proficiency: { type: "level", level: "trained" },
        },
      ],
      props: [PROP],
      composition: AutoMovieMotionHumanChain.subject(ACTOR).play({
        name: "carry-case",
        params: {},
        template(context): IAutoMovieMotionHumanPrepared {
          const phases: IAutoMovieMotionHumanPhases<"start" | "end" | "carry"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
            phases: [{ name: "carry", length: duration, fixed: true }],
          }));
          return requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
            phases,
            base: {
              ...AutoMovieMotionHumanBase.entered(context, { phases }),
              contacts,
              tracks: [
                {
                  type: "posture",
                  name: "translate",
                  slot: 0,
                  start: 0,
                  end: duration,
                  over: false,
                  channels: ["root"],
                  driven: ["root"],
                  read(t): IAutoMovieMotionHumanPosture {
                    const entry: IAutoMovieMotionHumanPosture =
                      context.entry.posture;
                    return { ...entry, root: { ...entry.root, x: speed * t } };
                  },
                },
              ],
            },
            parts: [],
          }));
        },
      }).node,
    });
    const read = film.prop(PROP.subject);
    const samples: readonly (readonly [number, number])[] = [
      [0.5, 0],
      [1, 0],
      [1.5, 0.5],
      [2, 1],
      [2.5, 1],
      [3, 1],
      [3.5, 1.5],
      [4, 2],
      [4.5, 2],
      [5.5, 2.5],
      [6.5, 3],
      [7.25, 3.25],
      [7.75, 3.5],
    ];
    for (const [t, carriedSeconds] of [...samples, ...[...samples].reverse()]) {
      const actual: IAutoMovieRigidTransform = read(t);
      assert.ok(vclose(
          actual.position,
          { ...PROP.frame.position, x: speed * carriedSeconds },
          EPSILON,
        ) &&
          qclose(actual.rotation, PROP.frame.rotation, EPSILON), `the case has travelled for ${carriedSeconds} s at ${t} s`);
    }
  }

  function translation(x: number): IAutoMovieRigidTransform {
    return { position: { x, y: 0, z: 0 }, rotation: PROP.frame.rotation };
  }

  test("Prepared ordinary prop custody skips unrelated spans and preserves exact opening, holding and release decisions", async () => {
    const mixed: readonly Grip[] = [
      { subject: ACTOR, side: "right", bone: "head", start: -Infinity, end: 1 },
      { subject: ACTOR, side: "right", start: 1, end: 3 },
      { subject: ACTOR, side: "left", start: 1.5, end: 2.5 },
      {
        subject: "other",
        side: "right",
        mount: { prop: "rack", point: "peg" },
        start: 3,
        end: 5,
      },
      { subject: "other", side: "left", start: 3, end: 5 },
      { subject: ACTOR, side: "right", bone: "head", start: 4, end: 4 },
      { subject: ACTOR, side: "left", start: 4, end: 5 },
      { subject: ACTOR, side: "right", start: 6, end: Infinity },
    ];
    const indexed = prepareSelectFixedHumanCustody(mixed);
    const live = prepareSelectHumanCustody(mixed);
    const times: readonly number[] = [
      7,
      3,
      -Infinity,
      4,
      2.5,
      0,
      1,
      4.5,
      1.5,
      5,
      5.5,
      6,
      3,
      Infinity,
      2.75,
    ];
    for (const socket of [false, true])
      for (const hand of [false, true])
        for (const t of times) {
          const actual = indexed(t, socket, hand);
          const expected = live(t, socket, hand);
          assert.ok(actual.active === expected.active &&
              actual.steady === expected.steady &&
              actual.released === expected.released &&
              Object.is(actual.since, expected.since) &&
              actual.places.active === expected.places.active &&
              actual.places.steady === expected.places.steady &&
              actual.places.released === expected.places.released, `fixed custody at ${t} s with socket ${socket} and hand ${hand}`);
        }

    const { state } = await standingPerformanceState([PROP]);
    const count: number = 128;
    let timingReads: number = 0;
    const grips: Grip[] = Array.from(
      { length: count },
      (_, i): Grip => ({
        subject: ACTOR,
        side: "right",
        get start(): number {
          ++timingReads;
          return 2 * i;
        },
        get end(): number {
          ++timingReads;
          return 2 * i + 1;
        },
        offset: translation(0),
        hand: translation,
      }),
    );
    const start: number = 2 * count;
    const end: number = start + 1;
    grips.push(
      {
        subject: ACTOR,
        side: "left",
        start,
        end,
        offset: translation(1),
        hand: (t): IAutoMovieRigidTransform => translation(t - 1),
      },
      {
        subject: ACTOR,
        side: "right",
        start,
        end,
        offset: translation(-1),
        hand: (t): IAutoMovieRigidTransform => translation(2 * t + 1),
      },
    );
    const { frame } = prepareHumanPropFrame(state, state.props[0]!, grips, []);
    assert.ok(timingReads <= 8 * count, "disjoint preparation reads endpoints linearly");
    const samples: readonly (readonly [number, number])[] = [
      [end + 0.5, 1.5 * end],
      [2.5, 2.5],
      [start, start - 1],
      [15.25, 15],
      [start + 0.5, 1.5 * (start + 0.5)],
      [end, 1.5 * end],
      [2.5, 2.5],
    ];
    timingReads = 0;
    for (const [t, expected] of samples)
      assert.ok(nclose(frame(t).position.x, expected, EPSILON), `prop X at ${t} s`);
    assert.ok(timingReads <= 2 * samples.length, "each shuffled frame checks only nearby endpoints");
    await verifyDisplayedCustody();
  });
});

/**
 * Placed motions expose only the events in their realized spans.
 *
 * A phased entry starts after a planned reach. It can finish before contact,
 * cut exactly at contact, or play both contacts. The layer clock follows the
 * played contact and can also use an independently authored cue track.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Names the phased entry, early and exact cuts, repeated contacts and the unaffected film-time track.
 * @evidence contracts/development/testing.md#behavioral-verification Calls the motion instant and layer resolvers with a placed typed segment over a stored body. A read returns film seconds or the refusal's event axis.
 * @evidence contracts/development/testing.md#independent-expectations A plan with time zero 2 and duration 4 puts shares 0.125, 0.5 and 0.75 at 2.5, 4 and 5 seconds. The fixture admits time from 3 through the specified cut, establishing the expected events without reading the resolver.
 */
describe("perform played cue", () => {
  test("Placed motions expose only the events in their realized spans", async () => {
    const body = await humanFixtureBody("m-average");
    const authored = { of: "tape", event: "contact" };
    const played = { of: "seat", event: "contact" };
    function motion(
      context: IAutoMovieMotionHumanActionContext<{ length: number }>,
    ): IAutoMovieMotionHumanPrepared {
      const phases: IAutoMovieMotionHumanPhases<"start" | "end" | "hold"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
        phases: [
          {
            name: "hold",
            length: context.params.length,
            fixed: true,
            event: false,
          },
        ],
      }));
      const base = AutoMovieMotionHumanBase.entered(context, { phases });
      return requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
        phases,
        base:
          context.params.length === 4
            ? {
                ...base,
                events: [
                  { name: "reach", time: 0.5 },
                  { name: "contact", time: 2 },
                  { name: "contact", time: 3 },
                ],
              }
            : base,
        interrupts: requireMotionValue(AutoMovieMotionHumanCut.table({
          rows: [{ target: "seat", window: "anytime", entry: 0.25, blend: 0 }],
        })),
        parts: [],
      }));
    }
    function stage(
      cut: number,
      start = authored,
      track: readonly IAutoMovieScheduleCue[] = [{ name: "contact", time: 4 }],
    ): AutoMovieMotionHumanPerformance {
      const actor = AutoMovieMotionHumanChain.subject("actor")
        .play({ name: "lead", template: motion, params: { length: 5 } })
        .until({ type: "share", ratio: 0.6 })
        .play({
          name: "seat",
          anchor: "seat",
          template: motion,
          params: { length: 4 },
        });
      return new AutoMovieMotionHumanPerformance({
        seed: "played-cue",
        performers: [
          {
            subject: "actor",
            body,
            at: { x: 0, y: 0, z: 0 },
            yaw: 0,
            proficiency: { type: "level", level: "trained" },
          },
        ],
        composition: (cut === 1
          ? actor
          : actor.until({ type: "share", ratio: cut })
        ).node,
        cues: { tape: track },
        layers: {
          actor: [
            {
              layer: requireMotionValue(AutoMovieMotionHumanSecondary.affect([])),
              start,
              end: 6,
              anchor: "response",
            },
          ],
        },
      });
    }
    const full = stage(1, played);
    const exact = stage(1 / 3, played);
    const early = stage(0.25);
    assert.deepEqual([requireHumanValidation(full.time({ ...played, index: 1 })), requireHumanValidation(full.time(played))], [5, 4], "contacts remain on their film clock through reverse reads");
    const earlyReach = full.time({ of: "seat", event: "reach" });
    assert.ok(!earlyReach.success && earlyReach.errors[0]?.axis === "event", "the reach precedes the phased entry");
    assert.deepEqual(
      [requireHumanValidation(exact.time(played)), requireHumanValidation(exact.time({ of: "response", event: "onset" }))],
      [4, 4],
      "an exact cut retains the contact and its layer onset",
    );
    const secondContact = exact.time({ ...played, index: 1 });
    assert.ok(!secondContact.success && secondContact.errors[0]?.axis === "event", "the second contact is cut");
    const earlyLayer: AutoMovieMotionHumanPerformance = stage(0.25, played);
    const finding: IAutoMovieMotionError | undefined = earlyLayer.errors[0];
    const abandonedContact = early.time(played);
    assert.ok(!abandonedContact.success && abandonedContact.value === null &&
        abandonedContact.errors[0]?.reason.includes("stopped") &&
        finding?.axis === "event" &&
        finding.feasible?.kind === "alternatives" &&
        !finding.feasible.values.includes("contact"), "an early cut abandons contact for readers and layers");
    const replacement = stage(0.25, authored, [
      { name: "contact", time: 4.25 },
      { name: "contact", time: 5 },
    ]);
    const second = { ...authored, index: 1, offset: -0.25 };
    assert.deepEqual([
        requireHumanValidation(replacement.time(second)),
        requireHumanValidation(early.time({ ...authored, offset: 0.125 })),
        requireHumanValidation(replacement.time({ ...authored, offset: 0.25 })),
        requireHumanValidation(full.time({ ...played, index: 1 })),
        requireHumanValidation(replacement.time(second)),
        requireHumanValidation(early.time({ of: "response", event: "onset" })),
      ], [4.75, 4.125, 4.5, 5, 4.75, 4], "authored cues keep their own indexes across takes and seeks");
  });
});

/**
 * A placed action follows the displayed input it actually reads.
 *
 * Scenarios:
 *
 * 1. The observer switches from lead to other at 0.5 s, while the follower
 *    reads the observer and a person with no action stays at its origin.
 * 2. Both orders of sparse and complete bone demand give the same head
 *    position at the same second.
 * 3. Seeking backward, sampling twice and preparing a fresh take give the
 *    same values. The supplied posture callback still runs for a new read.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Identifies initial, selective, changed-source, retained-anchor and opaque preparation.
 * @evidence contracts/development/testing.md#behavioral-verification Exercises the selective preparation owner on typed in-memory actors and records the prepare callbacks it invokes.
 * @evidence contracts/development/testing.md#independent-expectations Derives each sequence from the fixture's declared reads, transitive reach and original cast order.
 */
describe("perform preparation dependencies", () => {
  test("A placed action follows the displayed input it actually reads", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const positions: Record<string, number> = {
      lead: 1,
      other: 3,
      observer: 5,
      follower: 7,
      independent: 9,
    };
    const performers: IAutoMovieMotionHumanPerformer[] = Object.entries(positions).map(
      ([subject, x]): IAutoMovieMotionHumanPerformer => ({
        subject,
        body,
        at: { x, y: 0, z: 0 },
        yaw: 0,
        proficiency: { type: "level", level: "trained" },
      }),
    );
    const head: number = AutoMovieEngineBoneIndex.head;

    function stage(onRead: () => void): AutoMovieMotionHumanPerformance {
      function action(subject: string): AutoMovieMotionHumanChain {
        return AutoMovieMotionHumanChain.subject(subject).play({
          name: "stand",
          params: {},
          template(context: IAutoMovieMotionHumanActionContext): IAutoMovieMotionHumanPrepared {
            const phases: IAutoMovieMotionHumanPhases = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
              phases: [{ name: "watching", length: 1, fixed: true }],
            }));
            const motion: IAutoMovieMotionHumanPrepared =
              requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
                phases,
                base: AutoMovieMotionHumanBase.entered(context, { phases }),
                parts: [],
              }));
            if (subject !== "observer" && subject !== "follower") return motion;
            const lead: IAutoMovieMotionHumanPerformerReader = context.performer(
              subject === "observer" ? "lead" : "observer",
            );
            const other: IAutoMovieMotionHumanPerformerReader =
              subject === "observer" ? context.performer("other") : lead;
            function prepareSource(
              source: IAutoMovieMotionHumanPerformerReader,
              sparseFirst: boolean,
            ): (t: number) => number {
              const sparse: (t: number) => IAutoMovieResolvedBones =
                source.prepareBones(["head"]);
              const complete: (t: number) => IAutoMovieResolvedBones =
                source.prepareBones();
              const first = sparseFirst ? sparse : complete;
              const second = sparseFirst ? complete : sparse;
              return (t: number): number => {
                assert.ok(nclose(
                    first(t)[head]!.worldPosition.x,
                    second(t)[head]!.worldPosition.x,
                  ), "sparse and complete head demands agree");
                return source.root(t).position.x;
              };
            }
            const before: (t: number) => number = prepareSource(lead, true);
            const after: (t: number) => number = prepareSource(other, false);
            const read: IAutoMovieMotionHumanPreparedPosture["read"] =
              (seconds) => {
                if (subject === "observer") onRead();
                const x: number = (seconds < 0.5 ? before : after)(
                  context.offset + seconds,
                );
                return {
                  ...context.entry.posture,
                  root: { ...context.entry.posture.root, x: x + 2 },
                };
              };
            const track: IAutoMovieMotionHumanPreparedPosture = {
              type: "posture", name: "watch", slot: 0, start: 0, end: phases.end,
              over: true, channels: ["root"], driven: ["root"], read,
            };
            return { ...motion, tracks: [...motion.tracks, track] };
          },
        });
      }
      return new AutoMovieMotionHumanPerformance({
        seed: "preparation-dependencies",
        performers,
        composition: AutoMovieEngineComposition.parallel(
          action("lead"),
          action("other"),
          action("observer"),
          action("follower"),
        ),
      });
    }

    let reads: number = 0;
    const first = stage(() => {
      ++reads;
    });
    const fresh = stage(() => {});
    const observer = first.pose("observer");
    const follower = first.pose("follower");
    const independent = first.pose("independent");
    const recomputed = fresh.pose("follower");

    for (const seconds of [0.25, 0.5, 0.83, 1, 0.83, 0.25]) {
      const expected: number = seconds < 0.5 ? 3 : 5;
      const before: number = reads;
      assert.ok(nclose(observer(seconds).root!.translation.x, expected) &&
          nclose(follower(seconds).root!.translation.x, expected + 2) &&
          nclose(independent(seconds).root!.translation.x, 9) &&
          nclose(recomputed(seconds).root!.translation.x, expected + 2), "direct, transitive and untouched roots");
      assert.ok(reads > before, "opaque posture reads stay live");
    }
  });
});

/**
 * Prepared playback reads held, articulated, and untouched props independently.
 *
 * Scenarios:
 *
 * 1. A cup held from entry stays in the same frame while the actor stands.
 * 2. The actor's box writer starts at 0.25 s, increases travel at two units per
 *    second through 0.75 s, then leaves its final travel.
 * 3. A rack without a writer stays at rest. Reading out of order or changing
 *    the returned travel record has no effect on later reads.
 *
 * @evidence contracts/development/common.md#meaningful-documentation States why props are traced: the frame's person read and the scans' reports.
 * @evidence contracts/development/testing.md#behavioral-verification Calls the admission on typed inputs and the span and writer scans on a stored performance under `humanPreparationReads.watch`, recording what each reports.
 * @evidence contracts/development/testing.md#independent-expectations The reports follow from the fixture alone: the actor holds the cup and drives the lid, nobody touches the rack.
 */
describe("perform preparation prop reads", () => {
  test("Prepared playback reads held, articulated, and untouched props independently", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const cup: IAutoMovieMotionHumanProp = {
      ...AutoMovieMotionHumanObject.prop(
        "cup",
        requireArchetypeFixture(AutoMovieArchetypeBox.create({
          width: 0.43, height: 0.33, depth: 0.36, sideHandles: true,
        })),
        { at: { x: 0, y: 0.8, z: 0.45 }, yaw: 0 },
      ),
      held: { subject: "actor", side: "right", site: "right" },
    };
    const hinge = testAffordance(
      "lid",
      "hinge",
      { x: 0, y: 1, z: 0 },
      undefined,
      {
        travel: 30,
      },
    );
    const box: IAutoMovieMotionHumanProp = {
      ...AutoMovieMotionHumanObject.prop(
        "box", { affordances: [hinge] }, { at: { x: -1, y: 0, z: 0 }, yaw: 0 },
      ),
      articulate: () => ({ affordances: [hinge] }),
    };
    const rack: IAutoMovieMotionHumanProp = AutoMovieMotionHumanObject.prop(
      "rack",
      { affordances: [] },
      { at: { x: 3, y: 0, z: 0 }, yaw: 0 },
    );
    const chain = AutoMovieMotionHumanChain.subject("actor").play({
      name: "stand",
      params: {},
      template(context: IAutoMovieMotionHumanActionContext): IAutoMovieMotionHumanPrepared {
        const phases: IAutoMovieMotionHumanPhases<"start" | "end" | "drive"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
          phases: [{ name: "drive", length: 1, fixed: true }],
        }));
        const motion: IAutoMovieMotionHumanPrepared =
          requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
            phases,
            base: preparedMotion.part(),
            parts: [],
          }));
        return {
          ...motion,
          drives: [{
            prop: "box",
            articulation: "lid",
            travel: { times: [0.25, 0.75], width: 1, degree: 1, coefficients: [0, 2] },
          }],
        };
      },
    });
    const film = new AutoMovieMotionHumanPerformance({
      seed: "preparation-prop-reads",
      performers: [
        {
          subject: "actor",
          body,
          at: { x: 0, y: 0, z: 0 },
          yaw: 0,
          proficiency: { type: "level", level: "trained" },
        },
      ],
      props: [cup, box, rack],
      composition: chain.node,
    });
    const held = film.prop("cup");
    const placed = film.prop("rack");
    const travel = film.state("box");
    const untouched = film.state("rack");
    const initial: IAutoMovieRigidTransform = held(0);
    for (const [seconds, expected] of [
      [0, undefined],
      [0.25, 0],
      [0.5, 0.5],
      [0.75, 1],
      [1, 1],
      [0.5, 0.5],
    ] as const) {
      const current: number | undefined = travel(seconds).lid;
      assert.ok(expected === undefined
          ? current === undefined
          : current !== undefined && nclose(current, expected), "articulation follows the clipped writer and retains its endpoint");
      assert.ok(vclose(held(seconds).position, initial.position), "the held cup remains seated");
      assert.ok(vclose(placed(seconds).position, rack.frame.position), "the rack stays at its rest");
      assert.deepEqual(untouched(seconds), {}, "the rack has no articulation writer");
    }
    travel(0.5).lid = -1;
    assert.ok(nclose(travel(0.5).lid!, 0.5), "returned travel is a fresh record");
  });
});

/**
 * Preparation follows the action shown by a dependency read and completes
 * its predecessors. Reading back into an in-progress action sees its placed
 * motion until that action's settled preparation returns.
 *
 * Scenarios:
 *
 * 1. Ann's first action reads Bob's second twice at 2 s. That prepares Bob's
 *    first and second once each, leaving his third for the rest of the walk.
 * 2. Bob's first reads Ann's first at 0.25 s while it is being prepared.
 *    Its placed root is at X = 1 m. Bob's first settles at X = 4 m and his
 *    second adds 3 m. Ann's first reads it and settles at X = 8 m.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Names preparation order, repeated demand and readback to an in-progress action.
 * @evidence contracts/development/testing.md#behavioral-verification Builds two public action chains with root reads during settled preparation and compares their callback order and displayed roots.
 * @evidence contracts/development/testing.md#independent-expectations At 2 s Bob has entered b2 but not b3. Bob's back edge reads Ann's provisional 1 m and adds 3 m, b2 adds 3 m again, and Ann adds 1 m to Bob's 7 m.
 */
describe("perform prepare order", () => {
  test("Preparation follows the action shown by a dependency read and completes its predecessors", async () => {
    const body = await humanFixtureBody("m-average");
    const prepared: string[] = [];
    const performers: IAutoMovieMotionHumanPerformer[] = [
      {
        subject: "ann",
        body,
        at: { x: 1, y: 0, z: 0 },
        yaw: 0,
        proficiency: { type: "level", level: "trained" },
      },
      {
        subject: "bob",
        body,
        at: { x: 2, y: 0, z: 0 },
        yaw: 0,
        proficiency: { type: "level", level: "trained" },
      },
    ];

    function action(
      name: string,
      position?: (context: IAutoMovieMotionHumanActionContext) => number,
    ): IAutoMovieMotionHumanPlaying {
      return {
        name,
        params: {},
        template(
          context: IAutoMovieMotionHumanActionContext,
        ): IAutoMovieMotionHumanPrepared {
          if (context.settled === true) prepared.push(name);
          const start = context.entry.posture;
          const x: number =
            context.settled === true && position !== undefined
              ? position(context)
              : start.root.x;
          const phases: IAutoMovieMotionHumanPhases<"start" | "end" | "held"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
            phases: [{ name: "held", length: 1.25, fixed: true, event: false }],
          }));
          const base = prepareHumanPlan({
            end: phases.end,
            events: [],
            contacts: [],
            posture: () => ({ ...start, root: { ...start.root, x } }),
          });
          return requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
            phases,
            base,
            parts: [],
          }));
        },
      };
    }

    const ann = AutoMovieMotionHumanChain.subject("ann")
      .play(
        action("a1", (context): number => {
          const bob = context.performer("bob").root;
          const first: number = bob(2).position.x;
          assert.ok(nclose(bob(2).position.x, first), "the repeated read agrees");
          return first + 1;
        }),
      )
      .play(action("a2"));
    const bob = AutoMovieMotionHumanChain.subject("bob")
      .play(
        action("b1", (context): number =>
          context.performer("ann").root(0.25).position.x + 3,
        ),
      )
      .play(
        action("b2", (context): number =>
          context.performer("bob").root(0.25).position.x + 3,
        ),
      )
      .play(action("b3"));
    const film = new AutoMovieMotionHumanPerformance({
      seed: "prepare-order",
      performers,
      composition: AutoMovieEngineComposition.parallel(ann, bob),
    });

    assert.deepEqual(prepared, [
      "a1",
      "b1",
      "b2",
      "a2",
      "b3",
    ], "each action is prepared once");
    assert.ok(nclose(film.posture("bob")(0.5).root.x, 4) &&
        nclose(film.posture("bob")(2).root.x, 7) &&
        nclose(film.posture("ann")(0.5).root.x, 8), "the cycle reads the placed root and the dependent reads the settled root");
  });
});

/**
 * A refusal raised while preparing a wrist trajectory locates the action that asks
 * for it, inside another action's location. A disconnected wrist turn between
 * two wrist goals that each hold the arm clear of the body is no such refusal:
 * the planner reads the colliders swept between its waypoints, finds a clear
 * way between the goals and prepares the swing (before it read only the
 * colliders, its axis spheres refused this swing). An exact wrist goal past the
 * arm's reach is one (`IAutoMovieHumanLimbGoal.reach`).
 *
 * Scenarios:
 *
 * 1. Hold a reachable world wrist goal across the turn event, its arm clear of
 *    the body.
 * 2. Ask for a disconnected wrist turn at that event, to a wrist goal whose arm
 *    is clear of the body too, while another action's location wraps the build.
 * 3. The turn leaves the held arm's elbow path, so its change of path is planned
 *    over the stretch about the event (`trajectoryHumanElbowPath.laid`): the take
 *    is prepared without a refusal, the displayed wrist is on the held goal at
 *    0.4 s and on the turned goal at 0.55 s (to 1 mm), and the generic audit,
 *    sampled every 4 ms, reads no tangle through the swing.
 * 4. Ask the turn instead at a wrist goal 0.1 m past the arm's reach, along the
 *    turned arm's line from its shoulder, and exact: preparing the take is
 *    refused as `reach` on `rightArm.point` with its shortfall of 100 mm (to a
 *    millimetre), and the refusal names its own placed action (`actor`,
 *    `continueWrist`, its first instance), not the outer `reader.observe#3`.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Distinguishes a held wrist trajectory from a disconnected turn whose refusal passes through an outer location.
 * @evidence contracts/development/testing.md#behavioral-verification Builds a performance over a stored body, reads its held hand on both sides of the event, audits both arms as clear of the body, and checks the reach shortfall and the refusing action's identity.
 * @evidence contracts/development/testing.md#independent-expectations The hold asks for one world point after acquisition. Both goals are independently clear. The exact failing goal extends the shoulder-to-wrist line 0.1 m past the arm's measured chain length. The scene places actor's first continueWrist inside reader.observe#3.
 */
describe("perform prepare refusal location", () => {
  /**
   * A right arm's upper and lower joint angles, degrees.
   */
  interface IArm {
    /**
     * The upper arm's flexion, abduction and twist.
     */
    upper: [number, number, number];

    /**
     * The forearm's flexion, abduction and twist.
     */
    lower: [number, number, number];

    /**
     * Metres past the arm's reach, along its line from the shoulder, that its
     * wrist goal is asked at, exact; the wrist itself when absent.
     */
    past?: number;
  }

  test("A refusal raised while preparing a wrist trajectory locates the action that asks for it, inside another action's location", async () => {
    const { state } = await standingPerformanceState();
    const performer = state.performers[0]!;
    const HELD: IArm = { upper: [130, 110, 0], lower: [60, 0, 0] };
    // The upper arm abducted off the waist: hanging there with the elbow bent,
    // the forearm lay 38 mm inside the spine's collider, which the colliders'
    // corner probes read as clear and their exact depth does not.
    const TURNED: IArm = { upper: [-10, 20, 0], lower: [90, 0, -80] };
    function play(arm: IArm, turn?: IArm): AutoMovieMotionHumanPerformance {
      const chain = AutoMovieMotionHumanChain.subject(performer.subject).play({
        name: "continueWrist",
        params: {},
        template(
          context: IAutoMovieMotionHumanActionContext,
        ): IAutoMovieMotionHumanPrepared {
          const assemble = prepareAssembleHumanPosture(context.body);
          const readBones = preparePoseBones(context.body, [
            "rightUpperArm",
            "rightLowerArm",
            "rightHand",
          ]);
          function posed(at: IArm): IAutoMovieMotionHumanPosture {
            return {
              ...context.entry.posture,
              joints: {
                ...context.entry.posture.joints,
                rightUpperArm: at.upper,
                rightLowerArm: at.lower,
                rightHand: [0, 0, 0],
              },
              limbs: {},
            };
          }
          function goal(at: IArm): IAutoMovieHumanLimbGoal {
            const pose: IAutoMoviePose = assemble(posed(at)).pose;
            const bones = readBones(pose);
            const wrist = bones[AutoMovieEngineBoneIndex.rightHand]!;
            const elbow =
              bones[AutoMovieEngineBoneIndex.rightLowerArm]!.worldPosition;
            if (at.past === undefined)
              return {
                point: wrist.worldPosition,
                bend: elbow,
                rotation: wrist.worldRotation,
              };
            // The same line from the shoulder, `past` beyond the arm's reach.
            const shoulder =
              bones[AutoMovieEngineBoneIndex.rightUpperArm]!.worldPosition;
            const reach: number =
              AutoMovieEngineVector3.distance(shoulder, elbow) +
              AutoMovieEngineVector3.distance(elbow, wrist.worldPosition);
            return {
              point: AutoMovieEngineVector3.add(
                shoulder,
                AutoMovieEngineVector3.scale(
                  AutoMovieEngineVector3.normalize(
                    AutoMovieEngineVector3.subtract(
                      wrist.worldPosition,
                      shoulder,
                    ),
                  ),
                  reach + at.past,
                ),
              ),
              bend: elbow,
              rotation: wrist.worldRotation,
              reach: "exact",
            };
          }
          const base: IAutoMovieMotionHumanPosture = posed(arm);
          const held: IAutoMovieHumanLimbGoal = goal(arm);
          const turned: IAutoMovieHumanLimbGoal | undefined =
            turn === undefined ? undefined : goal(turn);
          const phases: IAutoMovieMotionHumanPhases<"start" | "end" | "held"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
            phases: [{ name: "held", length: 1, fixed: true, event: false }],
          }));
          const part = prepareHumanPlan({
            end: 1,
            events: [{ name: "turn", time: 0.5 }],
            contacts: [],
            hands: ["right"],
            posture: (seconds) =>
              seconds < 0.1
                ? base
                : {
                    ...base,
                    limbs: {
                      rightArm:
                        turned !== undefined && seconds >= 0.5 ? turned : held,
                    },
                  },
          });
          return requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
            phases,
            base: part,
            parts: [],
          }));
        },
      });
      return runLocatedHumanRefusal(
        { performer: "reader", act: "observe", instance: 3 },
        () =>
          new AutoMovieMotionHumanPerformance({
            seed: "prepare-refusal-location",
            performers: [performer],
            composition: chain.node,
          }),
      );
    }
    function untangled(
      film: AutoMovieMotionHumanPerformance,
      rate: number,
    ): boolean {
      return AutoMovieMotionHumanVerdicts.read(film, rate).findings.every(
        ({ check }) => check !== "tangle",
      );
    }

    function wrist(
      film: AutoMovieMotionHumanPerformance,
      seconds: number,
    ): IAutoMovieVector3 {
      const bones = film.bones(performer.subject)(seconds);
      return bones[AutoMovieEngineBoneIndex.rightHand]!.worldPosition;
    }

    // 1. The held goal.
    const held: AutoMovieMotionHumanPerformance = play(HELD);
    assert.ok(AutoMovieEngineVector3.distance(wrist(held, 0.4), wrist(held, 0.6)) <= 1e-6, "the same wrist point holds across the turn event");

    // 2. Both goals clear alone.
    const turnedAlone: AutoMovieMotionHumanPerformance = play(TURNED);
    assert.ok(untangled(held, 24) && untangled(turnedAlone, 24), "both wrist goals hold their arm clear of the body");

    // 3. The disconnected turn is planned clear.
    const turned: AutoMovieMotionHumanPerformance = play(HELD, TURNED);
    assert.ok(AutoMovieEngineVector3.distance(wrist(turned, 0.4), wrist(held, 0.4)) <=
        1e-3 &&
        AutoMovieEngineVector3.distance(
          wrist(turned, 0.55),
          wrist(turnedAlone, 0.55),
        ) <= 1e-3, "the wrist holds the held goal before the turn and the turned goal after it");
    assert.ok(untangled(turned, 250), "the planned swing stays clear of the body");

    // 4. An exact turned goal past reach: refused, located to its own action.
    const refused: IAutoMovieMotionError | undefined =
      play(HELD, { ...TURNED, past: 0.1 }).errors[0];
    assert.deepEqual(refused === undefined
        ? undefined
        : [
            refused.kind,
            refused.axis,
            refused.performer,
            refused.act,
            refused.instance,
          ], ["reach", "rightArm.point", "actor", "continueWrist", 1], "the exact goal past reach names its own placed action");
    assert.ok(typeof refused?.value === "number" && nclose(refused.value, 100, 1), "its shortfall is the 100 mm past reach");
  });
});

/**
 * Playback publishes an independently driven carrier before fitting its hands.
 *
 * Scenarios:
 *
 * 1. A course authored in a stationary fixture's translated and turned frame
 *    reaches the expected world poses. The displayed hands keep their rigid
 *    contact offsets on both handles from the start through settling.
 *    Reading the same midpoint again reproduces its frame and hands.
 * 2. A schedule cut at the midpoint holds the carrier at the cut transform
 *    through the remainder of the film.
 * 3. A moving fixture, a path that reads its own carrier root, and two
 *    simultaneously placed paths all refuse.
 */
describe("perform prepared carrier", () => {
  /** Compare a prepared rigid frame to an independently specified pose. */
  function expectFrame(
    label: string,
    actual: IAutoMovieRigidTransform,
    expected: IAutoMovieRigidTransform,
  ): void {
    assert.ok(vclose(actual.position, expected.position, 1e-9) &&
        qclose(actual.rotation, expected.rotation, 1e-9), label);
  }

  test("Playback publishes an independently driven carrier before fitting its hands", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const prop: IAutoMovieMotionHumanProp = drivenCarrierFixture(body);
    const actor: IAutoMovieMotionHumanPerformer = {
      subject: "actor",
      body,
      at: { x: 0, y: 0, z: 0 },
      yaw: 0,
      proficiency: { type: "level", level: "trained" },
    };
    const yaw: (degrees: number) => IAutoMovieRigidTransform["rotation"] =
      AutoMovieEngineQuaternion.prepareAxisAngle({ x: 0, y: 1, z: 0 });
    const fixture: IAutoMovieMotionHumanProp = {
      subject: "course-marker",
      fixed: true,
      frame: { position: { x: -1, y: 0, z: 2 }, rotation: yaw(90) },
      points: {},
    };
    function stage(
      chain: AutoMovieMotionHumanChain,
      marker: IAutoMovieMotionHumanProp = fixture,
    ): AutoMovieMotionHumanPerformance {
      return new AutoMovieMotionHumanPerformance({
        seed: "prepared-carrier",
        performers: [actor],
        props: [prop, marker],
        composition: chain.node,
      });
    }
    function frame(share: number): IAutoMovieRigidTransform {
      return {
        position: {
          x: 0.025 * share,
          y: prop.frame.position.y,
          z: 0.36 + 0.035 * share,
        },
        rotation: yaw(10 * share),
      };
    }
    function localFrame(share: number): IAutoMovieRigidTransform {
      return {
        position: {
          x: 2 - (0.36 + 0.035 * share),
          y: prop.frame.position.y,
          z: 1 + 0.025 * share,
        },
        rotation: yaw(10 * share - 90),
      };
    }
    const sides: readonly AutoMovieHumanSide[] = ["left", "right"];
    const push: AutoMovieMotionHumanChain = AutoMovieMotionHumanChain.subject("actor")
      .play({
        name: "push",
        params: {},
        template: (
          context: IAutoMovieMotionHumanActionContext,
        ): IAutoMovieMotionHumanPrepared => {
          const phases: IAutoMovieMotionHumanPhases =
            requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
              phases: [
                { name: "approach", length: 0.4, fixed: true },
                { name: "contact", length: 1, fixed: true },
                { name: "relax", length: 0.2, fixed: true },
              ],
            }));
          const base: IAutoMovieMotionHumanPreparedPart =
            AutoMovieMotionHumanBase.entered(context, { phases });
          const over: IAutoMovieMotionHumanActionContext =
            AutoMovieMotionHumanAuthoring.over(context, [base]);
          const part: IAutoMovieMotionHumanPreparedPart =
            requireMotionValue(AutoMovieMotionHumanCustody.push(over, {
              phases,
              carrier: prop.subject,
              handles: sides.map((side) => ({ side, site: side })),
              direction: "push",
              resistance: { type: "force", newtons: 0 },
              start: "contact",
              end: "relax",
              release: "end",
              frame: { type: "root", entity: fixture.subject },
              path: [
                { time: "contact", pose: localFrame(0) },
                { time: "relax", pose: localFrame(1) },
              ],
            }));
          return {
            ...requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
              phases,
              base,
              parts: [part],
            })),
            interrupts: {
              pause: [
                {
                  window: { start: 0, end: 1 },
                  kind: "inertialize",
                  entry: 0,
                  blend: 0,
                },
              ],
            },
          };
        },
      });
    const playback: AutoMovieMotionHumanPerformance = stage(push);
    const bones: (t: number) => IAutoMovieResolvedBones = playback.bones("actor");
    const driven: (t: number) => IAutoMovieRigidTransform = playback.prop(
      prop.subject,
    );
    const handles: ReturnType<AutoMovieMotionHumanPerformance["site"]>[] = sides.map(
      (side: AutoMovieHumanSide): ReturnType<AutoMovieMotionHumanPerformance["site"]> =>
        playback.site(prop.subject, side),
    );
    const stand: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
      {
        props: [prop],
      },
    );
    const offsets: IAutoMovieVector3[] = sides.map(
      (side: AutoMovieHumanSide): IAutoMovieVector3 =>
        requireMotionValue(requireMotionValue(AutoMovieMotionHumanGrip.prepareAt(stand, {
          side,
          target: { type: "site", entity: prop.subject, site: side },
        }))(0)).goal.contact!,
    );
    function grips(t: number): IAutoMovieVector3[] {
      const shown: IAutoMovieResolvedBones = bones(t);
      return sides.map(
        (side: AutoMovieHumanSide, i: number): IAutoMovieVector3 => {
          const hand = shown[AutoMovieEngineBoneIndex[`${side}Hand`]]!;
          return AutoMovieEngineVector3.add(
            hand.worldPosition,
            AutoMovieEngineQuaternion.rotateVector(
              hand.worldRotation,
              offsets[i]!,
            ),
          );
        },
      );
    }
    const midpoint: IAutoMovieVector3[] = grips(0.9);
    // At one quarter and one half, 10u^3 - 15u^4 + 6u^5 gives these shares.
    for (const [t, share] of [
      [0.4, 0],
      [1.5, 1],
      [0.65, 0.103515625],
      [0.9, 0.5],
    ] as const) {
      const expected: IAutoMovieRigidTransform = frame(share);
      expectFrame(`carrier at ${t} s`, driven(t), expected);
      const point: ReturnType<typeof AutoMovieEngineRigidTransform.preparePoint> =
        AutoMovieEngineRigidTransform.preparePoint(expected);
      for (const [i, grip] of grips(t).entries()) {
        const contact: IAutoMovieVector3 = point(
          prop.affordances![i]!.frame.translation,
        );
        assert.ok(vclose(requireMotionValue(handles[i]!(t)).position, contact, 1e-9), `${sides[i]} material handle at ${t} s`);
        const distance: number = AutoMovieEngineVector3.length(
          AutoMovieEngineVector3.subtract(grip, contact),
        );
        assert.ok(distance <= AutoMovieEngineFilmTolerance.SITE, `${sides[i]} grip follows its handle at ${t} s (gap ${distance} m, limit ${AutoMovieEngineFilmTolerance.SITE} m)`);
      }
    }
    assert.ok(grips(0.9).every((point, i): boolean => vclose(point, midpoint[i]!, 1e-9)), "both hands replay at the midpoint");

    const cut: AutoMovieMotionHumanPerformance = stage(
      push.until({ type: "share", ratio: 0.9 / 1.6 }).play({
        name: "pause",
        params: {},
        template: (): IAutoMovieMotionHumanPrepared => preparedMotion.of([]),
      }),
    );
    expectFrame(
      "the carrier holds the cut frame",
      cut.prop(prop.subject)(1.5),
      frame(0.5),
    );

    const moving: IAutoMovieMotionError | undefined =
      stage(push, {
          ...fixture,
          motion: (t: number): IAutoMovieRigidTransform => ({
            ...fixture.frame,
            position: {
              ...fixture.frame.position,
              x: fixture.frame.position.x + 0.01 * Math.max(0, t - 1),
            },
          }),
      }).errors[0];
    assert.deepEqual([moving?.kind, moving?.axis], ["parameter", "props.carrier.track"], "a root without a rest certificate needs live placement");

    const track: IAutoMovieMotionHumanPreparedProp = {
      type: "prop",
      prop: prop.subject,
      start: 0,
      end: 1,
      position: {
        times: [0, 1],
        width: 3,
        degree: 1,
        coefficients: [0, 1, 0, 0, 0, 0],
      },
      rotation: {
        times: [0, 1],
        width: 4,
        degree: 0,
        coefficients: [0, 0, 0],
        origins: [0, 0, 0, 1],
      },
    };
    function refused(motion: IAutoMovieMotionHumanPrepared): IAutoMovieMotionError | undefined {
      return stage(
        AutoMovieMotionHumanChain.subject("actor").play({
          name: "invalid-carrier-path",
          params: {},
          template: (): IAutoMovieMotionHumanPrepared => motion,
        }),
      ).errors[0];
    }
    const cycle: IAutoMovieMotionError | undefined = refused({
      ...preparedMotion.of([{ ...track, input: "carrier-root", source: 0 }]),
      inputs: [
        { name: "carrier-root", target: { type: "root", entity: prop.subject } },
      ],
    });
    assert.deepEqual([cycle?.kind, cycle?.axis], ["parameter", "props.carrier.track"], "a self-dependent path refuses at preparation");
    const overlap: IAutoMovieMotionError | undefined = refused(
      preparedMotion.of([track, { ...track, start: 0.25 }]),
    );
    assert.deepEqual([overlap?.kind, overlap?.axis], ["channel", "props.carrier.track"], "simultaneous paths refuse on the carrier");
  });
});

/**
 * Drive a carrier from the same action's moving base root.
 *
 * Scenarios:
 *
 * 1. Translate and turn the performer while both hands stay on their handles.
 * 2. The carrier stops at its root-relative endpoint while the base keeps
 *    moving. The displayed grips stay seated until release.
 * 3. Replaying an interior sample after the stop gives the same placement.
 *
 * @evidence contracts/development/common.md#meaningful-documentation The scenarios specify the root, grips, stop and replay.
 * @evidence contracts/development/testing.md#behavioral-verification Uses Custody.push and samples the placed prop and wrists.
 * @evidence contracts/development/testing.md#independent-expectations Computes rigid rotation and translation from the fixture's linear root keys and initial offset.
 */
describe("perform prepared carrier live root", () => {
  test("Drive a carrier from the same action's moving base root", async () => {
    const body = await humanFixtureBody("m-average");
    const prop = drivenCarrierFixture(body);
    const side = ["left", "right"] as const;
    const start: number = 0.4;
    const stop: number = 1.4;
    const finish: number = 1.6;
    const yawRate: number = Math.PI / 30;
    const speed: number = 0.06;
    const chain = AutoMovieMotionHumanChain.subject("actor").play({
      name: "push",
      params: {},
      template: (
        context: IAutoMovieMotionHumanActionContext,
      ): IAutoMovieMotionHumanPrepared => {
        const phases: IAutoMovieMotionHumanPhases<"start" | "end" | "approach" | "travel" | "relax"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
          phases: [
            { name: "approach", length: start, fixed: true },
            { name: "travel", length: stop - start, fixed: true },
            { name: "relax", length: finish - stop, fixed: true },
          ],
        }));
        const entered = AutoMovieMotionHumanBase.entered(context, { phases });
        const moving: IAutoMovieMotionHumanPreparedRoot = {
          type: "root",
          start,
          end: phases.end,
          blend: "add",
          position: {
            times: [start, finish],
            width: 3,
            degree: 1,
            coefficients: [0, 0, 0, 0, 0, speed],
          },
          rotation: {
            times: [start, finish],
            width: 4,
            degree: 1,
            coefficients: [0, 0, 0, yawRate, 0, 0],
            origins: [0, 0, 0, 1],
          },
        };
        const base: IAutoMovieMotionHumanPreparedPart = {
          ...entered,
          tracks: [...entered.tracks, moving],
        };
        const pushed = requireMotionValue(AutoMovieMotionHumanCustody.push(
          AutoMovieMotionHumanAuthoring.over(context, [base]),
          {
            phases,
            carrier: prop.subject,
            handles: side.map((hand: AutoMovieHumanSide) => ({ side: hand, site: hand })),
            direction: "push",
            resistance: { type: "force", newtons: 0 },
            start: "travel",
            end: "relax",
            release: "end",
          },
        ));
        return requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
          phases,
          base,
          parts: [pushed],
        }));
      },
    });
    const performance = new AutoMovieMotionHumanPerformance({
      seed: "root-relative-carrier",
      performers: [
        {
          subject: "actor",
          body,
          at: { x: 0, y: 0, z: 0 },
          yaw: 0,
          proficiency: { type: "level", level: "trained" },
        },
      ],
      props: [prop],
      composition: chain.node,
    });
    const context = motionActionContext(body, {}, { props: [prop] });
    const offsets: IAutoMovieVector3[] = side.map(
      (hand: AutoMovieHumanSide): IAutoMovieVector3 =>
        requireMotionValue(requireMotionValue(AutoMovieMotionHumanGrip.prepareAt(context, {
          side: hand,
          target: { type: "site", entity: prop.subject, site: hand },
        }))(0)).goal.contact!,
    );
    const frame = performance.prop(prop.subject);
    const bones = performance.bones("actor");
    const sites: ReturnType<AutoMovieMotionHumanPerformance["site"]>[] = side.map((hand: AutoMovieHumanSide): ReturnType<AutoMovieMotionHumanPerformance["site"]> =>
      performance.site(prop.subject, hand),
    );
    const before: IAutoMovieRigidTransform = frame(0.9);
    // Yaw turns the carrier about the calibrated standing root.
    const pivot: IAutoMovieVector3 = context.entry.pose.root!.translation;
    const dx: number = prop.frame.position.x - pivot.x;
    const dz: number = prop.frame.position.z - pivot.z;
    for (const t of [start, 0.9, stop, 1.53, 0.62]) {
      const elapsed: number = Math.min(t, stop) - start;
      const angle: number = yawRate * elapsed;
      const sine: number = Math.sin(angle);
      const cosine: number = Math.cos(angle);
      const expected: IAutoMovieVector3 = {
        x: pivot.x + dx * cosine + dz * sine,
        y: prop.frame.position.y,
        z: pivot.z - dx * sine + dz * cosine + speed * elapsed,
      };
      const actual = frame(t);
      assert.ok(vclose(actual.position, expected, 1e-9), `carrier origin at ${t} s, actual ${JSON.stringify(actual.position)}, expected ${JSON.stringify(expected)}`);
      assert.ok(qclose(
          actual.rotation,
          {
            x: 0,
            y: Math.sin(angle / 2),
            z: 0,
            w: Math.cos(angle / 2),
          },
          1e-9,
        ), `carrier rotation at ${t} s`);
      const shown = bones(t);
      for (const [i, hand] of side.entries()) {
        const wrist = shown[AutoMovieEngineBoneIndex[`${hand}Hand`]]!;
        const contact: IAutoMovieVector3 = AutoMovieEngineVector3.add(
          wrist.worldPosition,
          AutoMovieEngineQuaternion.rotateVector(wrist.worldRotation, offsets[i]!),
        );
        assert.ok(vclose(
            contact,
            requireMotionValue(sites[i]!(t)).position,
            AutoMovieEngineFilmTolerance.SITE,
          ), `${hand} grip remains on its handle at ${t} s`);
      }
    }
    assert.ok(vclose(frame(0.9).position, before.position, 1e-10), "interior origin replays");
    assert.ok(qclose(frame(0.9).rotation, before.rotation, 1e-10), "interior rotation replays");
  });
});

/**
 * A hand that closes during a shared path keeps the prop after the path ends.
 *
 * Scenarios:
 *
 * 1. On the shared interval the independent prop course controls its frame
 *    relative to a stationary fixture. The hand stays on the material site.
 * 2. At the exact stop the continuing grip takes the last driven frame. As
 *    the performer moves away, the prop keeps that hand-relative transform.
 * 3. Reading the carried frames backward and replaying the last one preserves
 *    the same result.
 * 4. With an exact displayed hand, each carried sample reads the requested
 *    posture once, including the first read after the drive stops.
 * 5. A displayed grip shares the independently driven site with the prop row.
 *    Contact-only samples use that support on the half-open drive interval.
 *
 * @evidence contracts/development/common.md#meaningful-documentation The scenarios name the handoff instant, the moving holder and playback order.
 * @evidence contracts/development/testing.md#behavioral-verification Public performance reads exercise the authored shared path and its displayed site. Contact-only requests and posture counts exercise a prepared fixed drive.
 * @evidence contracts/development/testing.md#independent-expectations The authored path, displayed wrist and analytic root displacement predict the frames. The authored drive limits predict support availability and the sample clock predicts one posture read.
 */
describe("perform prepared carrier retained", () => {
  /** Compare a prepared rigid frame to an independently specified pose. */
  function expectFrame(
    label: string,
    actual: IAutoMovieRigidTransform,
    expected: IAutoMovieRigidTransform,
  ): void {
    assert.ok(vclose(actual.position, expected.position, 1e-9) &&
        qclose(actual.rotation, expected.rotation, 1e-9), label);
  }

  test("A hand that closes during a shared path keeps the prop after the path ends", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const prop: IAutoMovieMotionHumanProp = drivenCarrierFixture(body);
    const yaw: ReturnType<typeof AutoMovieEngineQuaternion.prepareAxisAngle> =
      AutoMovieEngineQuaternion.prepareAxisAngle({ x: 0, y: 1, z: 0 });
    const fixture: IAutoMovieMotionHumanProp = {
      subject: "course-marker",
      fixed: true,
      frame: { position: { x: -1, y: 0, z: 2 }, rotation: yaw(90) },
      points: {},
    };

    function stage(
      chain: AutoMovieMotionHumanChain,
    ): AutoMovieMotionHumanPerformance {
      return new AutoMovieMotionHumanPerformance({
        seed: "retained-carrier",
        performers: [
          {
            subject: "actor",
            body,
            at: { x: 0, y: 0, z: 0 },
            yaw: 0,
            proficiency: { type: "level", level: "trained" },
          },
        ],
        props: [prop, fixture],
        composition: chain.node,
      });
    }

    function frame(share: number): IAutoMovieRigidTransform {
      return {
        position: {
          x: 0.025 * share,
          y: prop.frame.position.y,
          z: prop.frame.position.z + 0.035 * share,
        },
        rotation: yaw(10 * share),
      };
    }

    function localFrame(share: number): IAutoMovieRigidTransform {
      return {
        position: {
          x: 2 - (prop.frame.position.z + 0.035 * share),
          y: prop.frame.position.y,
          z: 1 + 0.025 * share,
        },
        rotation: yaw(10 * share - 90),
      };
    }

    const stop: number = 1.5;
    const end: IAutoMovieRigidTransform = frame(1);
    const held: AutoMovieMotionHumanPerformance = stage(
      AutoMovieMotionHumanChain.subject("actor")
        .play({
          name: "share-path",
          params: {},
          template(
            context: IAutoMovieMotionHumanActionContext,
          ): IAutoMovieMotionHumanPrepared {
            const phases: IAutoMovieMotionHumanPhases =
              requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
                phases: [
                  { name: "approach", length: 0.5, fixed: true },
                  { name: "transfer", length: 1, fixed: true },
                ],
              }));
            const base: IAutoMovieMotionHumanPreparedPart =
              AutoMovieMotionHumanBase.entered(context, { phases });
            const share: IAutoMovieMotionHumanPreparedPart =
              requireMotionValue(AutoMovieMotionHumanCustody.share(
                AutoMovieMotionHumanAuthoring.over(context, [base]),
                {
                  phases,
                  prop: prop.subject,
                  frame: { type: "root", entity: fixture.subject },
                  holders: [{ side: "right", site: "right", start: "transfer" }],
                  path: [
                    { time: "transfer", pose: localFrame(0) },
                    { time: "end", pose: localFrame(1) },
                  ],
                },
              ));
            return requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
              phases,
              base,
              parts: [share],
            }));
          },
        })
        .play({
          name: "move-holder",
          params: {},
          template(
            context: IAutoMovieMotionHumanActionContext,
          ): IAutoMovieMotionHumanPrepared {
            assert.deepEqual(context.entry.holds.right, prop.subject, "the next act enters with the retained right-hand custody");
            const { translation, rotation } = context.entry.pose.root!;
            const { x, y, z } = translation;
            // An independent base track moves the holder after the handoff.
            return preparedMotion.of([
              {
                type: "root",
                start: 0,
                end: 1,
                position: {
                  times: [0, 1],
                  width: 3,
                  degree: 1,
                  coefficients: [x, 0.2, y, 0, z, 0],
                },
                rotation: {
                  times: [0, 1],
                  width: 4,
                  degree: 0,
                  coefficients: [0, 0, 0],
                  origins: [rotation.x, rotation.y, rotation.z, rotation.w],
                },
              },
            ]);
          },
        }),
    );
    const propAt: (t: number) => IAutoMovieRigidTransform = held.prop(
      prop.subject,
    );
    const handleAt: ReturnType<AutoMovieMotionHumanPerformance["site"]> = held.site(
      prop.subject,
      "right",
    );
    const bones: (t: number) => IAutoMovieResolvedBones = held.bones("actor");
    function wrist(t: number): IAutoMovieRigidTransform {
      const hand = bones(t)[AutoMovieEngineBoneIndex.rightHand]!;
      return { position: hand.worldPosition, rotation: hand.worldRotation };
    }
    const first: IAutoMovieRigidTransform = propAt(2.25);
    expectFrame("the drive keeps its midpoint", propAt(1), frame(0.5));
    const displayed = held.frame({
      people: [{ subject: "actor", contacts: true }],
      props: [{ subject: prop.subject, sites: ["right"] }],
    });
    assert.ok(displayed.success && displayed.value !== null);
    const shared = displayed.value(1);
    const grip = shared.people[0]?.contacts?.active.find(
      ({ window }: IAutoMovieMotionHumanPerformance.IDisplayedContact): boolean =>
        window.contact.kind === "grip",
    );
    assert.ok(grip?.supportFrame, "the shared path supplies the grip support");
    assert.equal(grip.support.geometry.type, "frame");
    assert.equal(grip.supportFrame, shared.props[0]?.sites?.[0]);
    expectFrame(
      "grip support follows its named handle",
      grip.supportFrame,
      requireMotionValue(handleAt(1)),
    );
    expectFrame(
      "the independent path owns the instant before the stop",
      propAt(stop - 1e-9),
      end,
    );
    const contact: IAutoMovieVector3 = requireMotionValue(requireMotionValue(AutoMovieMotionHumanGrip.prepareAt(
      motionActionContext(body, {}, { props: [prop] }),
      {
        side: "right",
        target: { type: "site", entity: prop.subject, site: "right" },
      },
    ))(0)).goal.contact!;
    // Test the material grip at closure, between keys and through the cut.
    for (const t of [0.5, 0.75, 1, stop - 1e-3, stop, 2.25]) {
      const palm: IAutoMovieVector3 = AutoMovieEngineRigidTransform.preparePoint(
        wrist(t),
      )(contact);
      const gap: number = AutoMovieEngineVector3.distance(
        palm,
        requireMotionValue(handleAt(t)).position,
      );
      assert.ok(gap <= AutoMovieEngineFilmTolerance.SITE, `the hand stays on the material handle at ${t} s (gap ${gap} m, limit ${AutoMovieEngineFilmTolerance.SITE} m)`);
    }
    expectFrame("the retained hand takes the driven endpoint", propAt(stop), end);
    const relative: IAutoMovieRigidTransform =
      AutoMovieEngineRigidTransform.prepareRelative(wrist(stop))(end);
    assert.ok(AutoMovieEngineVector3.length(
        AutoMovieEngineVector3.subtract(first.position, end.position),
      ) > 0.05, "the retained carrier moves with the independently moving holder");
    for (const t of [2.25, 2, 1.75, stop + 1e-9]) {
      const actual: IAutoMovieRigidTransform = propAt(t);
      const expected: IAutoMovieRigidTransform =
        AutoMovieEngineRigidTransform.prepareCompose(wrist(t))(relative);
      const gap: number = AutoMovieEngineVector3.length(
        AutoMovieEngineVector3.subtract(actual.position, expected.position),
      );
      assert.ok(vclose(actual.position, expected.position, 0.002) &&
          qclose(actual.rotation, expected.rotation, 1e-5), `held frame at ${t} s keeps the driven endpoint's hand-relative seat (gap ${gap} m, axis limit 0.002 m)`);
    }
    expectFrame(
      "reading backward leaves the carried frame stable",
      propAt(2.25),
      first,
    );

    const reads: number[] = [];
    const driveStart: number = 0.375;
    const driveEnd: number = 0.5;
    const speed: number = 0.2;
    const driveTarget: IAutoMovieRigidTransform = frame(0);
    const counted: AutoMovieMotionHumanPerformance = stage(
      AutoMovieMotionHumanChain.subject("actor").play({
        name: "drive-then-carry",
        params: {},
        template(context): IAutoMovieMotionHumanPrepared {
          const posture: IAutoMovieMotionHumanPosture = context.entry.posture;
          return {
            ...preparedMotion.of([
              {
                type: "posture",
                name: "move-holder",
                slot: 0,
                start: 0,
                end: 1,
                over: false,
                channels: ["root"],
                driven: ["root"],
                read(t): IAutoMovieMotionHumanPosture {
                  reads.push(t);
                  return {
                    ...posture,
                    root: { ...posture.root, x: posture.root.x + speed * t },
                  };
                },
              },
              {
                type: "prop",
                prop: prop.subject,
                start: driveStart,
                end: driveEnd,
                position: {
                  times: [driveStart, driveEnd],
                  width: 3,
                  degree: 0,
                  coefficients: [driveTarget.position.x, driveTarget.position.y, driveTarget.position.z],
                },
                rotation: {
                  times: [driveStart, driveEnd],
                  width: 4,
                  degree: 0,
                  coefficients: [0, 0, 0],
                  origins: [0, 0, 0, 1],
                },
              },
            ]),
            holds: [{ side: "right", prop: prop.subject, start: 0.25 }],
            contacts: [
              {
                kind: "grip",
                part: "rightHand",
                start: 0.25,
                end: 1,
                support: {
                  kind: "prop",
                  subject: prop.subject,
                  point: "right",
                  carries: false,
                  followDisplayedHand: true,
                },
              },
            ],
          };
        },
      }),
    );
    const contacts = counted.frame({
      people: [{ subject: "actor", contacts: true }],
    });
    assert.ok(contacts.success && contacts.value !== null);
    const rightHandle: IAutoMovieRigidTransform = {
      position: {
        ...driveTarget.position,
        x: driveTarget.position.x - body.measure.shoulderHalfWidth,
      },
      rotation: driveTarget.rotation,
    };
    for (const t of [0.4375, 0.3125, driveStart, driveEnd, 0.625, 0.4375]) {
      const before: number = reads.length;
      const grip: IAutoMovieMotionHumanPerformance.IDisplayedContact | undefined =
        contacts.value(t).people[0]?.contacts?.active[0];
      assert.ok(grip);
      assert.deepEqual(reads.slice(before), [t]);
      if (driveStart <= t && t < driveEnd) {
        assert.equal(grip.support.geometry.type, "frame");
        assert.ok(grip.supportFrame);
        expectFrame(
          `the drive supplies the contact at ${t} s`,
          grip.supportFrame,
          rightHandle,
        );
      } else {
        assert.deepEqual(grip.support.geometry, {
          type: "unavailable",
          reason: "unsupportedGeometry",
        });
        assert.equal(grip.supportFrame, undefined);
      }
    }
    const countedAt: (t: number) => IAutoMovieRigidTransform =
      counted.prop(prop.subject);
    expectFrame(
      "the drive owns the stop frame",
      countedAt(driveEnd),
      driveTarget,
    );
    for (const t of [0.875, 0.625, 0.875]) {
      const before: number = reads.length;
      const placed: IAutoMovieRigidTransform = countedAt(t);
      assert.deepEqual(reads.slice(before), [t], `posture reads at ${t} s`);
      expectFrame(`retained frame at ${t} s`, placed, {
        position: {
          ...driveTarget.position,
          x: driveTarget.position.x + speed * (t - driveEnd),
        },
        rotation: driveTarget.rotation,
      });
    }
  });
});

/**
 * Placement locates a refusal by performer, capability and next occurrence.
 *
 * Scenarios:
 *
 * 1. A wave action and wave overlay make the next wave instance 3.
 * 2. A wave anchored as stand follows the one stand id and is instance 2.
 * 3. An unseen bow is instance 1.
 * 4. An unknown performer has a first occurrence under their own id.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Names the performer, capability and one-based count across actions, overlays, alternate anchors and unknown performers.
 * @evidence contracts/development/testing.md#behavioral-verification Places a chain with a wave action, a stand action and a wave overlay, then reads the typed refusal from placing each distinct last intent.
 * @evidence contracts/development/testing.md#independent-expectations One wave action and one wave overlay precede wave instance 3. One stand id precedes the anchored wave instance 2. Bow is new for actor and wave is new for ghost, so each is instance 1.
 */
describe("perform read where", () => {
  /** Play a one-second entered pose, with no claimed channels when overlaid. */
  function still(
    context: IAutoMovieMotionHumanActionContext,
  ): IAutoMovieMotionHumanPrepared {
    const phases: IAutoMovieMotionHumanPhases<"start" | "end" | "still"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
      phases: [{ name: "still", length: 1, fixed: true }],
    }));
    return requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
      phases,
      base: AutoMovieMotionHumanBase.entered(context, { phases }),
      parts: [],
      overlay: true,
    }));
  }

  /** Ask the placement to locate a refusal of an undeclared prop. */
  function bindMissingProp(
    context: IAutoMovieMotionHumanActionContext,
  ): IAutoMovieMotionHumanPrepared {
    context.prop("missing");
    throw new Error("Binding an undeclared prop must refuse");
  }

  test("Placement locates a refusal by performer, capability and next occurrence", async () => {
    const actor: IAutoMovieMotionHumanPerformer = {
      subject: "actor",
      body: await humanFixtureBody("m-average"),
      at: { x: 0, y: 0, z: 0 },
      yaw: 0,
      proficiency: { type: "level", level: "trained" },
    };
    const wave: IAutoMovieMotionHumanPlaying = {
      name: "wave",
      template: still,
      params: {},
    };
    const prefix: AutoMovieMotionHumanChain = AutoMovieMotionHumanChain.subject(
      "actor",
    )
      .play(wave)
      .play({ name: "stand", template: still, params: {} })
      .over((overlay) => overlay.play(wave));
    const rejectedWave: IAutoMovieMotionHumanPlaying = {
      name: "wave",
      template: bindMissingProp,
      params: {},
    };
    for (const [subject, playing, instance, axis] of [
      ["actor", rejectedWave, 3, "prop"],
      ["actor", { ...rejectedWave, anchor: "stand" }, 2, "prop"],
      ["actor", { ...rejectedWave, name: "bow" }, 1, "prop"],
      ["ghost", rejectedWave, 1, "performer"],
    ] as const) {
      const last: AutoMovieMotionHumanChain = AutoMovieMotionHumanChain.subject(
        subject,
      ).play(playing);
      const input: IAutoMovieMotionHumanPerformance.IInput = {
        seed: "read-where",
        performers: [actor],
        composition: { type: "sequence", parts: [prefix.node, last.node] },
      };
      let error: IAutoMovieMotionError | null;
      if (axis === "performer") {
        const structural: HumanMotionAbort | null = captureRefusal(
          isHumanMotionAbort, (): AutoMovieMotionHumanPerformance => new AutoMovieMotionHumanPerformance(input),
        );
        assert.ok(structural?.structural);
        error = structural;
      } else {
        const prepared: ReturnType<typeof AutoMovieMotionHumanPerformance.prepare> =
          AutoMovieMotionHumanPerformance.prepare(input);
        assert.ok(!prepared.success);
        assert.equal(prepared.errors.length, 1);
        error = prepared.errors[0]!;
        assert.equal(error.value, "missing");
        assert.equal(error.location?.subject, subject);
        assert.equal(error.location?.instance, instance);
      }
      assert.deepEqual([error?.performer, error?.act, error?.instance, error?.axis], [subject, playing.name, instance, axis], `${subject}.${playing.name} with id ${playing.anchor ?? playing.name}`);
    }
  });
});

/**
 * Certifies the material speed of a translated, rotating pelvis anchor.
 *
 * Scenarios:
 *
 * 1. A delayed group turn translates the root and rotates an off-axis site.
 * 2. The analytic path matches the display at 1,001 samples, giving 1,000
 *    consecutive material rates within the certificate.
 * 3. A window before the segment's entry and a pitch track are refused.
 * 4. A pure cubic yaw bounds 1,000 displayed rates and proves a distant gate
 *    clear from one sampled position over a window with thirteen grid points.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Names the material path, delayed placement and unsupported cases.
 * @evidence contracts/development/testing.md#behavioral-verification Reads the certificate on placed prepared tracks and observes the same anchor through the public performance.
 * @evidence contracts/development/testing.md#independent-expectations Computes the translated planar rotation and the triangle-inequality bound from the authored slopes and the rig geometry.
 */
describe("perform rotating display speed", () => {
  function turn(subject: string, axis: "yaw" | "pitch" | "cubic"): AutoMovieMotionHumanChain {
    return AutoMovieMotionHumanChain.subject(subject).play({
      name: "walk",
      anchor: subject,
      params: {},
      template(context: IAutoMovieMotionHumanActionContext): IAutoMovieMotionHumanPrepared {
        const phases: IAutoMovieMotionHumanPhases<"start" | "end" | "turn"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
          phases: [{ name: "turn", length: DURATION, fixed: true }],
        }));
        const entered: IAutoMovieMotionHumanPreparedPart =
          AutoMovieMotionHumanBase.entered(context, { phases });
        const { x, y, z }: IAutoMovieVector3 =
          context.entry.pose.root!.translation;
        const tracks = entered.tracks.map(
          (track): IAutoMovieMotionHumanPreparedTrack =>
            track.type !== "root"
              ? track
              : {
                  ...track,
                  position: {
                    times: [0, phases.end],
                    width: 3,
                    degree: 1,
                    coefficients: [x, LINEAR_SPEED, y, 0, z, 0],
                  },
                  rotation: {
                    times: [0, phases.end],
                    width: 4,
                    degree: axis === "cubic" ? 3 : 1,
                    origins: [0, 0, 0, 1],
                    coefficients: axis === "cubic"
                      ? [0, 0, 0, 0, 0, -1, 0, -2, 0, 0, 0, 0]
                      : [
                          0, axis === "pitch" ? YAW_RATE : 0,
                          0, axis === "yaw" ? YAW_RATE : 0,
                          0, 0,
                        ],
                  },
                },
        );
        return requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
          phases,
          base: { ...entered, tracks, contacts: [] },
          parts: [],
        }));
      },
    });
  }

  function certificate(
    performance: AutoMovieMotionHumanPerformance,
    performer: IAutoMovieMotionHumanPerformer,
    window: IAutoMovieMotionInterval,
  ): IAutoMovieMotionLinearSpeedBound | undefined {
    const segments: IAutoMovieMotionHumanSegment[] = [
      ...performance.segments(performer.subject),
    ];
    return prepareRotatingHumanDisplaySpeed(
      { performer, segments, layers: [], overlays: [], holds: [] },
      segments[0]!,
      performer.body.surfaces.regions.seat,
      window,
    );
  }

  const START: number = 1 / 4;

  const DURATION: number = 1 / 2;

  const LINEAR_SPEED: number = 1 / 2;

  const YAW_RATE: number = -2;

  test("Certifies the material speed of a translated, rotating pelvis anchor", async () => {
    const body = await humanFixtureBody("m-average");
    const lead = proximityDisplayFixture.performer(body, "lead", 0);
    const yaw = proximityDisplayFixture.performer(body, "yaw", 2);
    const pitch = proximityDisplayFixture.performer(body, "pitch", 4);
    const cubic = proximityDisplayFixture.performer(body, "cubic", 6);
    const performance = new AutoMovieMotionHumanPerformance({
      composition: AutoMovieEngineComposition.sequence(
        proximityDisplayFixture.travel(lead.subject, START, 0),
        AutoMovieEngineComposition.parallel(
          turn(yaw.subject, "yaw"),
          turn(pitch.subject, "pitch"),
          turn(cubic.subject, "cubic"),
        ),
      ),
      performers: [lead, yaw, pitch, cubic],
      seed: "rotating-material-speed",
    });
    const segment: IAutoMovieMotionHumanSegment =
      performance.segments(yaw.subject)[0]!;
    const window: IAutoMovieMotionInterval = {
      start: START,
      end: START + DURATION,
    };
    const bound: IAutoMovieMotionLinearSpeedBound | undefined = certificate(
      performance,
      yaw,
      window,
    );
    const rest: IAutoMovieVector3 =
      body.bones[AutoMovieEngineBoneIndex.hips]!.rest.translation;
    const frame = body.surfaces.regions.seat;
    const { x, y, z }: IAutoMovieVector3 = frame.point;
    const expected: number =
      LINEAR_SPEED +
      Math.abs(YAW_RATE) *
        (Math.abs(rest.x) + Math.abs(rest.z) + Math.abs(x) + Math.abs(y) + Math.abs(z));
    assert.ok(bound !== undefined &&
        segment.offset === START &&
        bound.start === window.start &&
        bound.end === window.end &&
        bound.speed > LINEAR_SPEED &&
        nclose(bound.speed, expected, 1e-12), "the certificate includes translation and a positive angular lever over the closed placed window");

    const { prepareBones } = performance.preparePerformer(yaw.subject);
    const bones = prepareBones([frame.bone]);
    const index: number = AutoMovieEngineBoneIndex[frame.bone];
    const place = AutoMovieEngineKinematics.prepareResolveAutoMovieHumanoidSurfacePoint(
      frame,
    );
    function read(time: number): IAutoMovieVector3 {
      return place(bones(time)[index]!);
    }
    const pivot: IAutoMovieVector3 = segment.context.entry.pose.root!.translation;
    let previous: IAutoMovieVector3 = read(window.start);
    const offset: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(
      previous,
      pivot,
    );
    assert.ok(Math.hypot(offset.x, offset.z) > 0.01, "the displayed anchor is off the axis");
    const step: number = DURATION / 1000;
    let greatestError: number = 0;
    let greatestRate: number = 0;
    for (let i: number = 1; i <= 1000; ++i) {
      const elapsed: number = i * step;
      const cosine: number = Math.cos(YAW_RATE * elapsed);
      const sine: number = Math.sin(YAW_RATE * elapsed);
      const point: IAutoMovieVector3 = read(window.start + elapsed);
      const predicted: IAutoMovieVector3 = {
        x: pivot.x + LINEAR_SPEED * elapsed + cosine * offset.x + sine * offset.z,
        y: pivot.y + offset.y,
        z: pivot.z - sine * offset.x + cosine * offset.z,
      };
      greatestError = Math.max(
        greatestError,
        AutoMovieEngineVector3.distance(point, predicted),
      );
      greatestRate = Math.max(
        greatestRate,
        AutoMovieEngineVector3.distance(point, previous) / step,
      );
      previous = point;
    }
    assert.ok(greatestError < 1e-9, "the displayed point follows the analytic path to the endpoint");
    assert.ok(greatestRate <= bound!.speed + 1e-8, "all 1,000 displayed rates fit the certificate");
    assert.deepEqual(certificate(performance, pitch, window), undefined, "pitch has no certificate");
    assert.deepEqual(certificate(performance, yaw, { ...window, start: START / 2 }), undefined, "the certificate excludes seconds before entry");

    const curved: IAutoMovieMotionLinearSpeedBound | undefined = certificate(
      performance,
      cubic,
      window,
    );
    if (curved === undefined) throw new Error("Expected a cubic yaw certificate.");
    const cubicSeat = proximityDisplayFixture.seat(performance, cubic.subject);
    let last: IAutoMovieVector3 = cubicSeat(window.start);
    let maximum: number = 0;
    for (let i = 1; i <= 1000; ++i) {
      const point: IAutoMovieVector3 = cubicSeat(window.start + i * step);
      maximum = Math.max(maximum, AutoMovieEngineVector3.distance(point, last) / step);
      last = point;
    }
    assert.ok(maximum <= curved.speed, "the cubic certificate covers all displayed rates");

    const still = { x: 0, y: 0, z: 0 };
    const identity = { x: 0, y: 0, z: 0, w: 1 };
    function sphere(id: string): IAutoMoviePhysicalShapeSphere {
      return {
        id,
        kind: "sphere",
        material: "proximity",
        transform: { position: still, rotation: identity },
        radius: 1 / 64,
      };
    }
    const geometry = AutoMovieEngineMotionBound.timeOfImpact(
      sphere("seat"),
      sphere("gate"),
    );
    if (!geometry.success || geometry.value === null) throw new Error("Expected round proximity geometry.");
    let samples: number = 0;
    const impact = geometry.value.preparePaths(
      {
        type: "rigid",
        speed: [curved],
        at: (seconds) => {
          ++samples;
          return { position: cubicSeat(seconds), rotation: identity };
        },
      },
      {
        type: "affine",
        interval: window,
        origin: { position: { ...still, y: -2 }, rotation: identity },
        velocity: still,
      },
    );
    if (!impact.success || impact.value === null) throw new Error("Expected covered proximity paths.");
    assert.deepEqual(impact.value.first(window, 1 / 24 / 2 ** 20), {
        success: true,
        value: { type: "clear" },
      }, "the distant gate stays clear");
    assert.deepEqual(samples, 1, "one continuous sample replaces the thirteen grid positions");
  });
});

/**
 * Stops a turning display on the first contact of its off-axis pelvis site.
 *
 * Scenarios:
 *
 * 1. A turn with world translation enters a world gate visible at 24 Hz.
 * 2. A second gate opens and closes between grid seconds. A later partner
 *    reaches the held site at the time predicted by the committed stop.
 * 3. An initial overlap cuts at entry and a remote gate leaves the turn full.
 * 4. The same displayed root and pelvis site are read forward and backward.
 * 5. A cubic yaw reaches a sub-grid gate. A cubic pitch still uses the
 *    sampled schedule and leaves an invisible gate open.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Names the visible and sub-grid entries, later partner, and boundary cases.
 * @evidence contracts/development/testing.md#behavioral-verification Reads public performance schedules, poses and displayed sites.
 * @evidence contracts/development/testing.md#independent-expectations Derives the first entry from the circular chord and vertical rise and the later partner's contact from a linear chord to the held site.
 */
describe("perform rotating proximity stop", () => {
  function expectDisplay(
    performance: AutoMovieMotionHumanPerformance,
    free: AutoMovieMotionHumanPerformance,
    subject: string,
    stop: number,
  ): void {
    const pose = performance.pose(subject);
    const freePose = free.pose(subject);
    const seat = proximityDisplayFixture.seat(performance, subject);
    const freeSeat = proximityDisplayFixture.seat(free, subject);
    const seconds: readonly number[] = [0, stop / 2, stop, DURATION];
    const forward = seconds.map((time) => ({
      root: pose(time).root!,
      seat: seat(time),
    }));
    for (const [index, time] of [...seconds.entries()].reverse()) {
      const root: IAutoMovieTransform = pose(time).root!;
      const point: IAutoMovieVector3 = seat(time);
      const freeTime: number = Math.min(time, stop);
      const expectedRoot: IAutoMovieTransform = freePose(freeTime).root!;
      assert.ok(vclose(root.translation, forward[index]!.root.translation, POSE_TOLERANCE) &&
          qclose(root.rotation, forward[index]!.root.rotation, POSE_TOLERANCE) &&
          vclose(point, forward[index]!.seat, POSE_TOLERANCE) &&
          vclose(root.translation, expectedRoot.translation, POSE_TOLERANCE) &&
          qclose(root.rotation, expectedRoot.rotation, POSE_TOLERANCE) &&
          vclose(point, freeSeat(freeTime), POSE_TOLERANCE), "reverse playback preserves the display and holds its closing pose");
    }
  }

  function worldGate(
    turn: AutoMovieMotionHumanChain,
    at: IAutoMovieVector3,
    distance: number,
  ): AutoMovieMotionHumanChain {
    return turn.until({
      type: "proximity",
      proximity: {
        effector: "seat",
        target: { kind: "point", frame: "world", at },
        distance,
      },
    });
  }

  function cubicYaw(time: number): number {
    return -time - 2 * time ** 3;
  }

  function prepareTurn(
    subject: string,
    cubic?: "yaw" | "pitch",
  ): AutoMovieMotionHumanChain {
    return AutoMovieMotionHumanChain.subject(subject).play({
      name: "walk",
      anchor: subject,
      params: {},
      template(
        context: IAutoMovieMotionHumanActionContext,
      ): IAutoMovieMotionHumanPrepared {
        const phases: IAutoMovieMotionHumanPhases<"start" | "end" | "turn"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
          phases: [{ name: "turn", length: DURATION, fixed: true }],
        }));
        const entered: IAutoMovieMotionHumanPreparedPart =
          AutoMovieMotionHumanBase.entered(context, { phases });
        const { x, y, z }: IAutoMovieVector3 =
          context.entry.pose.root!.translation;
        const tracks = entered.tracks.map(
          (track): IAutoMovieMotionHumanPreparedTrack =>
            track.type !== "root"
              ? track
              : {
                  ...track,
                  position: {
                    times: [0, phases.end],
                    width: 3,
                    degree: 1,
                    coefficients: [x, 0, y, RISE, z, 0],
                  },
                  rotation: {
                    times: [0, phases.end],
                    width: 4,
                    degree: cubic === undefined ? 1 : 3,
                    origins: [0, 0, 0, 1],
                    coefficients: cubic === undefined
                      ? [0, 0, 0, YAW_RATE, 0, 0]
                      : cubic === "yaw"
                        ? [0, 0, 0, 0, 0, -1, 0, -2, 0, 0, 0, 0]
                        : [0, -1, 0, -2, 0, 0, 0, 0, 0, 0, 0, 0],
                  },
                },
        );
        return requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
          phases,
          base: { ...entered, tracks, contacts: [] },
          parts: [],
        }));
      },
    });
  }

  const DURATION: number = 1 / 2;

  const RISE: number = 1 / 2;

  const YAW_RATE: number = -2;

  const TIME_TOLERANCE: number = 1e-7;

  const POSE_TOLERANCE: number = 1e-10;

  test("Stops a turning display on the first contact of its off-axis pelvis site", async () => {
    const body = await humanFixtureBody("m-average");
    const actor = proximityDisplayFixture.performer(body, "turn", 0);
    const partner = proximityDisplayFixture.performer(body, "partner", 1);
    const turn = prepareTurn(actor.subject);
    const seed: string = "rotating-proximity-stop";
    const free = new AutoMovieMotionHumanPerformance({
      composition: turn.node,
      performers: [actor],
      seed,
    });
    const freeSeat = proximityDisplayFixture.seat(free, actor.subject);
    const origin: IAutoMovieVector3 = freeSeat(0);
    const pivot: IAutoMovieVector3 = free.pose(actor.subject)(
      0,
    ).root!.translation;
    const offset: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(
      origin,
      pivot,
    );
    const lever: number = Math.hypot(offset.x, offset.z);
    assert.ok(lever > 0.01, "the site turns about an off-axis lever");

    function at(time: number, angle: number = YAW_RATE * time): IAutoMovieVector3 {
      const cosine: number = Math.cos(angle);
      const sine: number = Math.sin(angle);
      return {
        x: pivot.x + cosine * offset.x + sine * offset.z,
        y: origin.y + RISE * time,
        z: pivot.z - sine * offset.x + cosine * offset.z,
      };
    }

    const lateStart: number = 5 / 8;
    const partnerDistance: number = 1 / 2;
    const follow = proximityDisplayFixture.travel(partner.subject, 1, -1).until({
      type: "proximity",
      proximity: {
        effector: "seat",
        target: { kind: "person", subject: actor.subject, region: "seat" },
        distance: partnerDistance,
      },
    });
    for (const { center, half, onGrid } of [
      { center: 1 / 4, half: 1 / 64, onGrid: true },
      { center: 11 / 48, half: 1 / 192, onGrid: false },
    ]) {
      const target: IAutoMovieVector3 = at(center);
      // Distance to the gate center increases strictly with |t - center|
      // throughout this turn. Its two components are the rise and planar chord.
      const distance: number = Math.hypot(
        RISE * half,
        2 * lever * Math.sin((Math.abs(YAW_RATE) * half) / 2),
      );
      const expected: number = center - half;
      const grid: readonly number[] = Array.from(
        { length: 13 },
        (_, i): number => i / 24,
      );
      const visible: boolean = grid.some(
        (t): boolean =>
          AutoMovieEngineVector3.distance(freeSeat(t), target) <= distance,
      );
      assert.deepEqual(visible, onGrid, "actual free display at the old grid seconds");
      assert.ok(vclose(freeSeat(center), target, POSE_TOLERANCE), "the moving display reaches the analytic gate center");

      const cut = worldGate(turn, target, distance);
      const performance = new AutoMovieMotionHumanPerformance({
        composition: onGrid
          ? cut.node
          : AutoMovieEngineComposition.sequence(
              cut,
              AutoMovieEngineComposition.at(actor.subject, follow, lateStart),
            ),
        performers: onGrid ? [actor] : [actor, partner],
        seed,
      });
      const entry: IAutoMovieScheduleEntry = performance.schedule.entries[0]!;
      assert.ok(entry.cut !== undefined && nclose(entry.end, expected, TIME_TOLERANCE), "the turning action cuts at the earliest entry");
      expectDisplay(performance, free, actor.subject, entry.end);

      if (!onGrid) {
        function expectedPartnerTime(site: IAutoMovieVector3): number {
          return (
            lateStart +
            1 +
            origin.x -
            site.x -
            Math.sqrt(
              partnerDistance ** 2 -
                (origin.y - site.y) ** 2 -
                (origin.z - site.z) ** 2,
            )
          );
        }
        const heldTime: number = expectedPartnerTime(at(expected));
        const staleTime: number = expectedPartnerTime(at(DURATION));
        assert.ok(staleTime > DURATION + 1 / 4 && Math.abs(staleTime - heldTime) > 1e-3, "the perceived free ending pose would change the candidate time");
        const late: IAutoMovieScheduleEntry = performance.schedule.entries[1]!;
        assert.ok(late.cut !== undefined && nclose(late.end, heldTime, TIME_TOLERANCE), "the later partner uses the committed turning stop");
        assert.ok(nclose(
            AutoMovieEngineVector3.distance(
              proximityDisplayFixture.seat(performance, actor.subject)(
                late.end - 1 / 4,
              ),
              proximityDisplayFixture.seat(performance, partner.subject)(late.end),
            ),
            partnerDistance,
            TIME_TOLERANCE,
          ), "the displayed partner reaches the perceived held site");
      }
    }

    for (const { target, stop, cut } of [
      { target: origin, stop: 0, cut: true },
      { target: { ...origin, y: origin.y - 1 }, stop: DURATION, cut: false },
    ]) {
      const performance = new AutoMovieMotionHumanPerformance({
        composition: worldGate(turn, target, 1 / 32).node,
        performers: [actor],
        seed,
      });
      const entry: IAutoMovieScheduleEntry = performance.schedule.entries[0]!;
      assert.ok((entry.cut !== undefined) === cut && entry.end === stop, "initial overlap and a clear window retain their exact ends");
      expectDisplay(performance, free, actor.subject, stop);
    }

    const center: number = 11 / 48;
    const half: number = 1 / 192;
    const before: number = center - half;
    const displaced: number = cubicYaw(center) - cubicYaw(before);
    for (const axis of ["yaw", "pitch"] as const) {
      const cubic = prepareTurn(actor.subject, axis);
      const uncut = new AutoMovieMotionHumanPerformance({
        composition: cubic.node,
        performers: [actor],
        seed,
      });
      const seat = proximityDisplayFixture.seat(uncut, actor.subject);
      const target: IAutoMovieVector3 =
        axis === "yaw" ? at(center, cubicYaw(center)) : seat(center);
      const gridGap: number = Math.min(...Array.from(
        { length: 13 },
        (_, i): number => AutoMovieEngineVector3.distance(seat(i / 24), target),
      ));
      const distance: number = axis === "yaw"
        ? Math.hypot(RISE * half, 2 * lever * Math.sin(Math.abs(displaced) / 2))
        : gridGap / 2;
      assert.ok(gridGap > distance && distance > 0 && vclose(seat(center), target, POSE_TOLERANCE), `the cubic ${axis} gate is inside the displayed path and outside the grid samples`);
      const result = new AutoMovieMotionHumanPerformance({
        composition: worldGate(cubic, target, distance).node,
        performers: [actor],
        seed,
      });
      const entry: IAutoMovieScheduleEntry = result.schedule.entries[0]!;
      assert.ok(axis === "yaw"
          ? entry.cut !== undefined && nclose(entry.end, before, TIME_TOLERANCE)
          : entry.cut === undefined && entry.end === DURATION, `the cubic ${axis} entry uses its admitted contact reader`);
      expectDisplay(result, uncut, actor.subject, entry.end);
    }
  });
});

/**
 * The sweep supplies a fresh, ordered prefix of the stops on one action.
 *
 * Scenarios:
 *
 * 1. Two actors' three capsules open on the same instant inside a third
 *    person's pelvis. The first actor's two different limbs stop in weapon
 *    order. The second actor's stop belongs only to its own callback.
 * 2. A callback that retains the prefix it receives can still read the single
 *    original stop after another stop is appended to that action.
 * 3. A clean preparation returns the same hits. Sequential and shuffled
 *    playback reads never re-enter the stop callbacks.
 * 4. Each actor's settled template receives its full sequence of stops once.
 * 5. A capsule on the forearm met by a strike stops on the same instant as
 *    the striker, even when it would not touch the striker by itself.
 */
describe("perform strike stop prefix", () => {
  /** A stop prefix retained by a placed action's callback. */
  interface ISnapshot {
    subject: string;
    contacts: readonly IAutoMovieMotionWeaponContact[];
    names: readonly string[];
  }

  test("The sweep supplies a fresh, ordered prefix of the stops on one action", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const performers: IAutoMovieMotionHumanPerformer[] = [
      "first", "second", "target",
    ].map(
      (subject: string, i: number): IAutoMovieMotionHumanPerformer => ({
        subject,
        body,
        at: { x: (i - 2) * 4, y: 0, z: 0 },
        yaw: 0,
        proficiency: { type: "level", level: "trained" },
      }),
    );
    const contact: number = 0.25;
    const marker: IAutoMovieMotionHumanProp = AutoMovieMotionHumanObject.prop(
      "marker",
      { affordances: [] },
      { at: { x: 0, y: body.measure.hipHeight, z: 0 }, yaw: 0 },
    );
    function weapon(
      id: string,
      bone: IAutoMovieMotionHumanPreparedWeapon["bone"],
    ): IAutoMovieMotionHumanPreparedWeapon {
      const centre: IAutoMovieVector3 = { x: 0, y: 0, z: 0 };
      return {
        id,
        bone,
        prop: marker.subject,
        tip: centre,
        tail: centre,
        radius: 0.25,
        start: contact,
        end: 0.75,
        speed: 0,
      };
    }
    function stage(
      snapshots: ISnapshot[],
      settled: Record<string, string[][]> = {},
      forearm?: IAutoMovieVector3,
    ): AutoMovieMotionHumanPerformance {
      function action(
        subject: string,
        weapons: readonly IAutoMovieMotionHumanPreparedWeapon[],
      ): AutoMovieMotionHumanChain {
        return AutoMovieMotionHumanChain.subject(subject).play({
          name: "stand",
          params: {},
          template(
            context: IAutoMovieMotionHumanActionContext,
          ): IAutoMovieMotionHumanPrepared {
            if (context.settled === true)
              (settled[subject] ??= []).push(
                (context.stops ?? []).map(({ weapon }): string => weapon),
              );
            const phases: IAutoMovieMotionHumanPhases =
              requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
                phases: [{ name: "sweep", length: 1, fixed: true }],
              }));
            const motion: IAutoMovieMotionHumanPrepared =
              requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
                phases,
                base: AutoMovieMotionHumanBase.entered(context, { phases }),
                parts: [],
              }));
            const read: IAutoMovieMotionHumanPreparedPosture["read"] =
              () => context.entry.posture;
            const track: IAutoMovieMotionHumanPreparedPosture = {
              type: "posture", name: "observe-stop", slot: 0, start: 0, end: 1,
              over: true, channels: [], driven: [], read,
              stop(
                contacts: readonly IAutoMovieMotionWeaponContact[],
              ): IAutoMovieMotionHumanPreparedPosture.IReads {
                snapshots.push({
                  subject,
                  contacts,
                  names: contacts.map(({ weapon }): string => weapon),
                });
                return { read };
              },
            };
            return { ...motion, weapons, tracks: [...motion.tracks, track] };
          },
        });
      }
      const first: AutoMovieMotionHumanChain = action(
        "first",
        forearm === undefined
          ? [weapon("a", "leftHand"), weapon("b", "rightHand")]
          : [weapon("a", "leftHand")],
      );
      const partner: AutoMovieMotionHumanChain =
        forearm === undefined
          ? action("second", [weapon("c", "leftHand")])
          : action("target", [
              {
                id: "counter",
                bone: "leftLowerArm",
                tip: { x: 0, y: 0, z: 0 },
                tail: body.bones[AutoMovieEngineBoneIndex.leftHand]!.rest.translation,
                radius: 0.025,
                start: contact,
                end: 0.75,
                speed: 0,
              },
            ]);
      return new AutoMovieMotionHumanPerformance({
        seed: "strike-stop-prefix",
        performers,
        props: [
          forearm === undefined
            ? marker
            : { ...marker, frame: { ...marker.frame, position: forearm } },
        ],
        composition: AutoMovieEngineComposition.parallel(first, partner),
      });
    }

    const snapshots: ISnapshot[] = [];
    const settled: Record<string, string[][]> = {};
    const film: AutoMovieMotionHumanPerformance = stage(snapshots, settled);
    const fresh: AutoMovieMotionHumanPerformance = stage([]);
    assert.deepEqual(settled, {
        first: [["a", "b"]],
        second: [["c"]],
      }, "each settled template receives its ordered stops once");
    const hits = film.hits("target");
    assert.deepEqual(hits.map(({ actor }) => actor), ["first", "first", "second"], "three separate hits");
    assert.ok(hits.every(({ time }) => nclose(time, contact)), "the capsules hit at their common opening");
    assert.deepEqual(hits.map(({ id }) => id), fresh.hits("target").map(({ id }) => id), "fresh hit identity and order");
    const first: ISnapshot[] = snapshots.filter(
      ({ subject }) => subject === "first",
    );
    const prefix: ISnapshot | undefined = first.find(
      ({ names }) => names.length === 1,
    );
    const extended: ISnapshot | undefined = first.find(
      ({ names }) => names.length === 2,
    );
    assert.ok(prefix !== undefined && extended !== undefined && prefix.contacts[0] !== extended.contacts[0], "the extension gives the callback fresh contact records");
    assert.ok(snapshots.some(({ subject }) => subject === "second"), "the independent actor's stops were observed");
    for (const { subject, contacts, names } of snapshots) {
      assert.deepEqual(contacts.map(({ weapon }) => weapon), names, "the retained prefix is unchanged");
      assert.deepEqual(names, subject === "first" ? ["a", "b"].slice(0, names.length) : ["c"], "only the action's own stops in order");
    }
    const preparedCalls: number = snapshots.length;
    const pose: (t: number) => IAutoMoviePose = film.pose("first");
    const recomputed: (t: number) => IAutoMoviePose = fresh.pose("first");
    for (const t of [0, contact, 0.73, 1, 0.73, contact, 0])
      assert.ok(nclose(pose(t).root!.translation.x, recomputed(t).root!.translation.x), "stationary pose across fresh and shuffled reads");
    assert.deepEqual(snapshots.length, preparedCalls, "playback adds no stop callback");

    const target: IAutoMovieResolvedBones = body.poseResolution
      .prepareBones(["leftLowerArm", "leftHand"])
      .map(fresh.pose("target")(contact));
    const forearm: IAutoMovieVector3 = AutoMovieEngineVector3.prepareLerp(
      target[AutoMovieEngineBoneIndex.leftLowerArm]!.worldPosition,
      target[AutoMovieEngineBoneIndex.leftHand]!.worldPosition,
    )(0.5);
    const mutual = stage([], {}, forearm).hits();
    assert.deepEqual(mutual.map(({ actor, target, time }) => [actor, target, time]), [
        ["first", "target", contact],
        ["target", "first", contact],
      ], "both capsules stop at the incoming capsule's first contact");
  });
});

/**
 * A playing uses its action's skill and fills only unset style factors.
 *
 * Scenarios:
 *
 * 1. A profile fills an unset flow while the playing fixes weight and duration. An
 *    empty style does not claim a preference.
 * 2. The same profile seed preserves its trait across shots, even if the subject
 *    binding changes. A different profile seed changes the trait.
 * 3. The trial varies with the take seed and replays with the same seed. Family
 *    skill changes the read value without changing the trial's draw.
 */
describe("perform style seed", () => {
  interface IParams {
    effort?: IAutoMovieMotionHumanEffort.IEffort;
  }

  test("A playing uses its action's skill and fills only unset style factors", async () => {
    const body = await humanFixtureBody("m-average");
    const range: IAutoMovieMotionHumanVariation.IRange = {
      key: "gesture.probe",
      unit: "m",
      novice: 1,
      elite: 2,
      scatter: [0.1, 0.1],
      source: { type: "cited", citation: "A synthetic range for this test" },
    };
    function gesture(
      context: IAutoMovieMotionHumanActionContext<IParams>,
    ): IAutoMovieMotionHumanPrepared {
      const trait: IAutoMovieMotionHumanVariation.IUse =
        AutoMovieMotionHumanVariation.quantity(context, {
          range: { ...range, key: "gesture.trait", style: 1 },
        }).use;
      const trial: IAutoMovieMotionHumanVariation.IUse =
        AutoMovieMotionHumanVariation.quantity(context, {
          range: { ...range, key: "gesture.trial", style: 0 },
        }).use;
      const phases: IAutoMovieMotionHumanPhases<"start" | "end" | "before" | "after"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
        phases: [
          { name: "before", length: 0.5, fixed: true },
          { name: "after", length: 1.5, fixed: true },
        ],
      }));
      const base = AutoMovieMotionHumanBase.entered(context, { phases });
      return requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
        phases,
        base: {
          ...base,
          variations: [trait, trial],
          events: [{ name: "beat", time: 0.5 }],
        },
        parts: [],
      }));
    }
    const style = { seed: "mara", effort: { weight: 1, flow: -1 } };
    const skills: IAutoMovieMotionHumanPerformer["skills"] = {
      gesture: { type: "level", level: "elite" },
    };
    function play(
      seed: string,
      subject: string,
      profile: IAutoMovieMotionHumanStyle,
      localSkill?: IAutoMovieMotionHumanPerformer["skills"],
    ): IAutoMovieMotionHumanSegment {
      const performance = new AutoMovieMotionHumanPerformance({
        seed,
        performers: [
          {
            subject,
            body,
            at: { x: 0, y: 0, z: 0 },
            yaw: 0,
            proficiency: { type: "level", level: "novice" },
            skills: localSkill,
            style: profile,
          },
        ],
        composition: AutoMovieMotionHumanChain.subject(subject).play({
          name: "gesture",
          template: gesture,
          params: { effort: { weight: 0, time: 0.5 } },
        }).node,
      });
      return performance.segments(subject)[0]!;
    }

    const first: IAutoMovieMotionHumanSegment = play(
      "take-a",
      "a",
      style,
      skills,
    );
    const effort: IAutoMovieMotionHumanEffort.IEffort | undefined = (
      first.params as IParams
    ).effort;
    assert.ok(effort?.weight === 0 && effort.time === 0.5 && effort.flow === -1, "a playing retains explicit Effort factors and inherits missing ones");
    assert.deepEqual(AutoMovieMotionHumanStyle.reaches("gesture", {}, { effort: {} }), [], "an empty effort carries no preference");
    const second: IAutoMovieMotionHumanSegment = play(
      "take-b",
      "alias",
      style,
      skills,
    );
    const otherStyle = { ...style, seed: "hana" };
    const other: IAutoMovieMotionHumanSegment = play(
      "take-a",
      "a",
      otherStyle,
      skills,
    );
    const replay: IAutoMovieMotionHumanSegment = play(
      "take-a",
      "a",
      style,
      skills,
    );
    const newTake: IAutoMovieMotionHumanSegment = play(
      "take-b",
      "a",
      style,
      skills,
    );
    const baseSkill: IAutoMovieMotionHumanSegment = play("take-a", "a", style);
    const trait = (segment: IAutoMovieMotionHumanSegment): number =>
      segment.motion.variations[0]!.value;
    const trial = (segment: IAutoMovieMotionHumanSegment): number =>
      segment.motion.variations[1]!.value;
    assert.ok(nclose(trait(first), trait(second), 1e-12) &&
        !nclose(trait(first), trait(other), 1e-12), "a character trait follows its profile across shots");
    assert.ok(nclose(trial(first), trial(replay), 1e-12) &&
        nclose(trial(first), trial(other), 1e-12) &&
        !nclose(trial(first), trial(newTake), 1e-12) &&
        nclose(trial(first) / 2, trial(baseSkill), 1e-12), "only the take seed changes trial scatter and the playing uses its action skill");
    assert.ok([first, second, other, replay, newTake, baseSkill].every(
        (segment: IAutoMovieMotionHumanSegment): boolean =>
          nclose(segment.motion.end, 2, 1e-12) &&
          segment.motion.events.some(
            (event) => event.name === "beat" && nclose(event.time, 0.5, 1e-12),
          ),
      ), "the scheduled event stays on the authored clock");
  });
});

/**
 * Performance placement slows a template to meet its required span.
 *
 * Scenarios:
 *
 * 1. A proportional span needs a single slowdown to 1.5.
 * 2. An affine span reaches its one-second minimum at scale 2.
 * 3. A fixed insufficient span exhausts its retries and reports factor 8.
 * 4. Nonqualifying refusals retain their facts and get located on the action.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Names the first slowdown, secant refinement, depleted retry budget, unrelated errors, and qualifying duration refusal.
 * @evidence contracts/development/testing.md#behavioral-verification Calls the tempo planner with a staged context and synthetic typed laws that record each scale and return a plan or a located refusal. It separately calls the factor reader with valid and malformed refusal records.
 * @evidence contracts/development/testing.md#independent-expectations For span equal to scale, a minimum of 1.5 s requires scale 1.5. The affine span 0.2 + 0.4·scale reaches 1 at scale 2, following probes at 1 and 5/3. A flat 0.5 s span doubles scales 2, 4 and 8 and then reports factor 8 relative to the first scale.
 */
describe("perform tempo", () => {
  function caught(run: () => AutoMovieMotionHumanPerformance): IAutoMovieMotionError {
    const error: IAutoMovieMotionError | undefined = run().errors[0];
    assert.ok(error);
    return error;
  }

  /** A speed refusal that had `had` seconds and needs `needs`. */
  function refusal(
    had: number,
    needs: number,
    unit: string = "s",
  ): HumanMotionAbort {
    return createHumanMotionAbort({
      kind: "reach",
      axis: "duration",
      value: had,
      feasible: { kind: "range", minimum: needs, maximum: null, unit },
      reason: "too fast",
      fix: "slower",
    });
  }

  test("Performance placement slows a template to meet its required span", async () => {
    const body = await humanFixtureBody("m-average");
    const place = (
      template: (
        context: IAutoMovieMotionHumanActionContext,
      ) => IAutoMovieMotionHumanPrepared,
    ) =>
      new AutoMovieMotionHumanPerformance({
        seed: "pace",
        performers: [
          {
            subject: "actor",
            body,
            at: { x: 0, y: 0, z: 0 },
            yaw: 0,
            proficiency: { type: "level", level: "trained" },
          },
        ],
        composition: AutoMovieMotionHumanChain.subject("actor").play({
          name: "pace",
          template,
          params: {},
        }).node,
      });
    function paced(span: (scale: number) => number, minimum: number) {
      return place((context) => {
        const scale = context.tempo ?? 1;
        if (span(scale) < minimum - 1e-12) throw refusal(span(scale), minimum);
        const phases: IAutoMovieMotionHumanPhases<"start" | "end" | "still"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
          phases: [{ name: "still", length: scale, fixed: true }],
        }));
        return requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
          phases,
          base: AutoMovieMotionHumanBase.entered(context, { phases }),
          parts: [],
        }));
      });
    }
    assert.ok(nclose(paced((scale) => scale, 1.5).end, 1.5, 1e-12), "proportional slowdown");
    assert.ok(nclose(paced((scale) => 0.2 + 0.4 * scale, 1).end, 2, 1e-12), "affine slowdown");
    const stuck = caught(() => paced(() => 0.5, 1));
    assert.deepEqual([stuck.axis, stuck.value, stuck.feasible], ["duration", 8, null], "exhausted slowdown");
    for (const error of [
      refusal(1, 1),
      refusal(1.5, 1),
      refusal(0, 1),
      refusal(0.5, 1, "m"),
      createHumanMotionAbort({
        kind: "parameter",
        axis: "hold",
        value: -1,
        reason: "negative",
        fix: "positive",
      }),
    ]) {
      let calls = 0;
      const actual = caught(() =>
        place(() => {
          ++calls;
          throw error;
        }),
      );
      assert.deepEqual([
          calls,
          actual.performer,
          actual.act,
          actual.kind,
          actual.axis,
          actual.value,
          actual.feasible,
        ], [1, "actor", "pace", error.kind, error.axis, error.value, error.feasible], "refusal retained and located");
    }
  });
});

describe("perform carry demand", () => {
  /**
   * Sampling a prepared action with no holds performs no carry work.
   *
   * Scenarios:
   *
   * 1. Two samples of a placed action with empty custody return no carried fits
   *    and make no requests for the motion's contacts.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Names the empty custody, the returned fits and the sampling-time demand.
   * @evidence contracts/development/testing.md#behavioral-verification Places a one-second prepared action without props. The fixture counts reads of its contacts getter and of the list retained by the placed motion, then samples the composed action at two interior seconds.
   * @evidence contracts/development/testing.md#independent-expectations With no holds, neither arm needs a carry fit. Advancing time alone must leave both preparation-time read counts fixed.
   */
  test("Sampling a prepared action with no holds performs no carry work", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    let getterReads: number = 0;
    let listReads: number = 0;
    // Placement copies the getter's value into the placed motion. Observing the
    // returned list also catches a reader reopening the contacts after placement.
    const empty: IAutoMovieMotionHumanPreparedContact[] = [];
    const contacts: IAutoMovieMotionHumanPreparedContact[] = new Proxy(empty, {
      get(target, field, receiver): unknown {
        ++listReads;
        return Reflect.get(target, field, receiver);
      },
    });
    const motion: IAutoMovieMotionHumanPrepared = {
      ...preparedMotion.of([]),
      get contacts(): IAutoMovieMotionHumanPreparedContact[] {
        ++getterReads;
        return contacts;
      },
    };
    const take: AutoMovieMotionHumanPerformance =
      new AutoMovieMotionHumanPerformance({
        seed: "carry-demand",
        performers: [
          {
            subject: "actor",
            body,
            at: { x: 0, y: 0, z: 0 },
            yaw: 0,
            proficiency: { type: "level", level: "trained" },
          },
        ],
        composition: AutoMovieMotionHumanChain.subject("actor").play({
          name: "wait",
          params: {},
          template: (): IAutoMovieMotionHumanPrepared => motion,
        }).node,
      });
    const segment: IAutoMovieMotionHumanSegment = take.segments("actor")[0]!;
    assert.ok(getterReads > 0 && listReads > 0 && segment.motion.contacts === contacts, "preparation used and retained the observed contacts");
    const preparedGetterReads: number = getterReads;
    const preparedListReads: number = listReads;
    assert.deepStrictEqual([
        segment.composed.leaf(0.5).fits.carried,
        segment.composed.leaf(0.75).fits.carried,
      ], [{}, {}], "neither arm has a carried fit");
    assert.deepStrictEqual(getterReads, preparedGetterReads, "sampling does not reopen the contact getter");
    assert.deepStrictEqual(listReads, preparedListReads, "sampling does not inspect the contact list");
  });
});

describe("perform display availability", () => {
  /**
   * A displayed site uses its live point or the posed affordance of the same id.
   *
   * Scenarios:
   *
   * 1. A prop-bound point supplies the site's world position at 0.25 s.
   * 2. At 0.75 s that point yields to the prop's posed affordance.
   * 3. Replaying 0.25 s restores the point without resampling posed material.
   */
  test("A displayed site uses its live point or the posed affordance of the same id", async () => {
    const frame: IAutoMovieRigidTransform = {
      position: { x: 2, y: 0, z: 0 },
      rotation: { x: 0, y: 0, z: 0, w: 1 },
    };
    const site: IAutoMovieAffordance = {
      id: "marker",
      kind: "surface",
      extent: null,
      frame: {
        translation: { x: 0, y: 1, z: 0 },
        rotation: frame.rotation,
        scale: { x: 1, y: 1, z: 1 },
      },
    };
    const materialReads: number[] = [];
    const prop: IAutoMovieMotionHumanProp = {
      subject: "box",
      frame,
      points: {},
      affordances: [site],
      point: (_id: string) => (t: number) =>
        t < 0.5
          ? { point: { x: 5, y: 2, z: 0 }, normal: { x: 0, y: 1, z: 0 } }
          : undefined,
      poseAt(t) {
        materialReads.push(t);
        return {
          affordances: [
            {
              ...site,
              frame: { ...site.frame, translation: { x: 1, y: 1, z: 0 } },
            },
          ],
        };
      },
    };
    const performance = new AutoMovieMotionHumanPerformance({
      seed: "display-availability",
      performers: [
        {
          subject: "actor",
          body: await humanFixtureBody("m-average"),
          at: { x: 0, y: 0, z: 0 },
          yaw: 0,
          proficiency: { type: "level", level: "trained" },
        },
      ],
      props: [prop],
      composition: AutoMovieMotionHumanChain.subject("actor").play({
        name: "stand",
        template: AutoMovieMotionHumanEveryday.stand,
        params: { hold: 1, sway: 0 },
      }).node,
    });
    const demand = performance.frame({
      props: [{ subject: "box", sites: ["marker"] }],
    });
    assert.ok(demand.success && demand.value !== null);
    const readSingle: ReturnType<AutoMovieMotionHumanPerformance["site"]> = performance.site("box", "marker");
    const prior = materialReads.length;
    const early = demand.value(0.25).props[0]!.sites![0]!;
    const late = demand.value(0.75).props[0]!.sites![0]!;
    const replay = demand.value(0.25).props[0]!.sites![0]!;
    assertDeepClose(materialReads.slice(prior), [0.75]);
    assert.ok(vclose(early.position, { x: 5, y: 2, z: 0 }, 1e-12));
    assert.ok(vclose(late.position, { x: 3, y: 1, z: 0 }, 1e-12));
    assert.ok(vclose(replay.position, early.position, 1e-12));
    assert.ok(vclose(requireMotionValue(readSingle(0.25)).position, early.position, 1e-12));
    assert.ok(vclose(requireMotionValue(readSingle(0.75)).position, late.position, 1e-12));
  });
});

describe("perform display missing support", () => {
  /** A contact retains its effector when the supporting person, prop or site is absent. */
  test("A contact retains its effector when the supporting person, prop or site is absent", async () => {
    const supports: IAutoMovieMotionHumanContactWindow.ISupport[] = [
      { kind: "person", type: "bone", subject: "partner", bone: "hips" },
      { kind: "prop", subject: "missing" },
      { kind: "prop", subject: "box", point: "handle" },
    ];
    const performance = new AutoMovieMotionHumanPerformance({
      seed: "missing-support",
      performers: [{
        subject: "actor",
        body: await humanFixtureBody("m-average"),
        at: { x: 0, y: 0, z: 0 },
        yaw: 0,
        proficiency: { type: "level", level: "trained" },
      }],
      props: [{
        subject: "box",
        frame: {
          position: { x: 0, y: 0, z: 0 },
          rotation: { x: 0, y: 0, z: 0, w: 1 },
        },
        points: {},
      }],
      composition: AutoMovieMotionHumanChain.subject("actor").play({
        name: "stand",
        params: { hold: 1 },
        template: (context): IAutoMovieMotionHumanPrepared => ({
          ...requireMotionValue(AutoMovieMotionHumanEveryday.stand(context)),
          contacts: supports.map((support) => ({
            kind: "bear",
            part: "rightHand",
            start: 0,
            end: 1,
            support,
          })),
        }),
      }).node,
    });
    const result = performance.frame({
      people: [{ subject: "actor", contacts: true }],
    });
    assert.ok(result.success && result.value !== null);
    const pairs = result.value(0.5).people[0]?.contacts?.active;
    assert.ok(pairs);
    assert.deepEqual(
      pairs.map((pair) => pair.support.geometry),
      [
        { type: "unavailable", reason: "missingSubject" },
        { type: "unavailable", reason: "missingSubject" },
        { type: "unavailable", reason: "missingSite" },
      ],
    );
    for (const pair of pairs) assert.notEqual(pair.effector.geometry.type, "unavailable");
  });
});

describe("perform entities", () => {
  /** A two-second action that holds its entered world root. */
  function holdEnteredRoot(
    context: IAutoMovieMotionHumanActionContext,
  ): IAutoMovieMotionHumanPrepared {
    const end: number = 2;
    const { translation, rotation } = context.entry.pose.root!;
    return {
      ...preparedMotion.of([
        {
          type: "root",
          start: 0,
          end,
          position: preparedCurve.held(translation.x, translation.y, translation.z),
          rotation: {
            times: [0, end],
            width: 4,
            degree: 0,
            coefficients: [0, 0, 0],
            origins: [rotation.x, rotation.y, rotation.z, rotation.w],
          },
        },
      ]),
      end,
    };
  }

  /** A one-link entity with no sites, slots or effectors. */
  function body(id: string): IAutoMovieEntity {
    return {
      id,
      profile: null,
      rig: {
        id,
        bones: [
          {
            bone: "body",
            parent: null,
            rest: {
              translation: { x: 0, y: 0, z: 0 },
              rotation: { x: 0, y: 0, z: 0, w: 1 },
              scale: { x: 1, y: 1, z: 1 },
            },
            joint: { type: "fixed" },
          },
        ],
      },
      bodies: [],
      sites: [],
      slots: [],
      effectors: [],
    };
  }

  /** An entity stationary at an authored world x coordinate. */
  function still(entity: IAutoMovieEntity, x: number = 0): IAutoMovieMotionEntityPlan {
    return {
      entity,
      start: 0,
      end: 10,
      pose: () => ({
        root: {
          position: { x, y: 0, z: 0 },
          rotation: { x: 0, y: 0, z: 0, w: 1 },
        },
        links: {},
        travels: {},
      }),
      rate: () => null,
      cycles: [],
      instants: [],
    };
  }

  /**
   * A placed performance orders the plans of entities and people and delivers
   * one stable film-time cue track to each cued entity.
   *
   * Scenarios:
   *
   * 1. The cart reads the horse's plan, then the rider reads the cart's plan.
   * 2. A wave entered at 2 s sends trot at 2.5 s and halt at 3 s. A cue beyond
   *    the wave's end is ignored. The rider sees the answer to the cue track.
   * 3. A cart led by the rider reads the rider's placed root. A trailer can
   *    then read the cart, but a performer who tries to read the cart is refused.
   * 4. A wave whose cue time depends on the entity's answer is refused.
   * 5. A cue to an unplaced entity, a dependency cycle, an unknown dependency,
   *    a duplicate id and an undeclared dependency each report their own axis.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Names both planning orders, the cue clock and active span, and each refusal.
   * @evidence contracts/development/testing.md#behavioral-verification Places a typed playing and one-link entity plans through the performance constructor. The plans record their readers and cue tracks, and a legality rule counts placed schedules. The wave reads the placed plans and the led cart reads the rider as consumers do.
   * @evidence contracts/development/testing.md#independent-expectations The wave follows a two-second lead-in. Adding 0.5 and 1 s gives 2.5 and 3 s, while 3 s local is past its two-second duration. The horse's authored cue answer moves its x coordinate by 0.25 m, and a cart led at the rider's 1 m starting x gives 1 m to the trailer.
   */
  test("A placed performance orders the plans of entities and people and delivers one stable film-time cue track to each cued entity", async () => {
    const rider: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const horseModel: IAutoMovieEntity = body("horse");
    const cartModel: IAutoMovieEntity = body("cart");
    const trailerModel: IAutoMovieEntity = body("trailer");
    const order: string[] = [];
    const tracks: (readonly IAutoMovieScheduleCue[])[] = [];
    const heard: number[] = [];
    const horse: IAutoMovieMotionHumanPerformance.IEntity = {
      id: "horse",
      model: horseModel,
      plan({ cues }): IAutoMovieMotionEntityPlan {
        order.push("horse");
        tracks.push(cues);
        return still(horseModel, cues.length === 0 ? 0 : 0.25);
      },
    };
    let cartRead: string | undefined;
    const cart: IAutoMovieMotionHumanPerformance.IEntity = {
      id: "cart",
      model: cartModel,
      reads: ["horse"],
      plan(input): IAutoMovieMotionEntityPlan {
        order.push("cart");
        const read: IAutoMovieMotionEntityReader = input.entity("horse");
        cartRead = read.entity;
        return still(cartModel, read.root(2).position.x);
      },
    };

    function take(
      entities: readonly IAutoMovieMotionHumanPerformance.IEntity[],
      reads: readonly string[],
      cues: (
        context: IAutoMovieMotionHumanActionContext,
      ) => readonly IAutoMovieMotionHumanAuthoring.ICue[] = () => [],
    ): AutoMovieMotionHumanPerformance {
      return new AutoMovieMotionHumanPerformance({
        seed: "entity-cues",
        performers: [
          {
            subject: "rider",
            body: rider,
            at: { x: 1, y: 0, z: 0 },
            yaw: 0,
            proficiency: { type: "level", level: "trained" },
          },
        ],
        composition: AutoMovieMotionHumanChain.subject("rider")
          .play({
            name: "leadIn",
            params: {},
            template: holdEnteredRoot,
          })
          .play({
            name: "wave",
            params: {},
            reads,
            template(context): IAutoMovieMotionHumanPrepared {
              for (const id of reads) {
                const x: number = context.entity!(id).root(context.offset).position.x;
                if (heard.at(-1) !== x) heard.push(x);
              }
              return { ...holdEnteredRoot(context), cues: cues(context) };
            },
          }).node,
        entities,
        rules: [
          {
            id: "observe-placement",
            check({ index }): string | null {
              // The legality rule sees each resolved schedule entry once.
              if (index === 0) order.push("rider");
              return null;
            },
          },
        ],
      });
    }

    take([cart, horse], ["cart"]);
    assert.deepStrictEqual(order, [
      "horse",
      "cart",
      "rider",
    ], "the dependencies plan first");
    assert.deepStrictEqual(cartRead, "horse", "the cart reads the horse");
    assert.ok(heard.length === 1 && nclose(heard[0]!, 0, 1e-12), "the rider reads the cart at rest");

    order.length = 0;
    tracks.length = 0;
    heard.length = 0;
    const cued: AutoMovieMotionHumanPerformance = take([horse], ["horse"], () => [
      { entity: "horse", name: "halt", time: 1 },
      { entity: "horse", name: "trot", time: 0.5 },
      { entity: "horse", name: "ignored", time: 3 },
    ]);
    assert.ok(nclose(cued.segments("rider")[1]!.entryTime, 2, 1e-12) &&
        nclose(cued.segments("rider")[1]!.end, 4, 1e-12), "the wave is played from 2 to 4 s");
    assert.deepStrictEqual(order, [
      "horse",
      "rider",
      "horse",
      "rider",
    ], "one cue answer between the rider's two passes");
    assert.deepStrictEqual(tracks.map((track) => track.map(({ name }) => name)), [[], ["trot", "halt"]], "the sorted track excludes the late cue");
    assert.ok(nclose(tracks[1]![0]!.time, 2.5, 1e-12) &&
        nclose(tracks[1]![1]!.time, 3, 1e-12), "the cues are on the film clock");
    assert.ok(heard.length === 2 &&
        nclose(heard[0]!, 0, 1e-12) &&
        nclose(heard[1]!, 0.25, 1e-12), "the rider reads the original horse and its cue answer");

    order.length = 0;
    let leader: string | undefined;
    let trailerRead: string | undefined;
    let trailerX: number | undefined;
    const ledCart: IAutoMovieMotionHumanPerformance.IEntity = {
      ...cart,
      reads: ["rider"],
      plan(input): IAutoMovieMotionEntityPlan {
        order.push("cart");
        const read: IAutoMovieMotionEntityReader = input.entity("rider");
        leader = read.entity;
        return still(cartModel, read.root(2).position.x);
      },
    };
    const trailer: IAutoMovieMotionHumanPerformance.IEntity = {
      id: "trailer",
      model: trailerModel,
      reads: ["cart"],
      plan(input): IAutoMovieMotionEntityPlan {
        order.push("trailer");
        const read: IAutoMovieMotionEntityReader = input.entity("cart");
        trailerRead = read.entity;
        trailerX = read.root(2).position.x;
        return still(trailerModel, trailerX);
      },
    };
    const led: AutoMovieMotionHumanPerformance = take(
      [trailer, ledCart, horse],
      [],
    );
    assert.deepStrictEqual(order, [
      "horse",
      "rider",
      "cart",
      "trailer",
    ], "placed rider leads the cart and trailer");
    assert.deepStrictEqual(leader, "rider", "the cart reads the rider");
    assert.deepStrictEqual(trailerRead, "cart", "the trailer reads the cart");
    assert.ok(nclose(led.posture("rider")(2).root.x, 1, 1e-9), "the rider holds the entered position at film second 2");
    assert.ok(trailerX !== undefined && nclose(trailerX, 1, 1e-9), "the trailer reads the cart at the rider's position");

    const reading: IAutoMovieMotionError | undefined = take([ledCart], ["cart"]).errors[0];
    const shifting: IAutoMovieMotionError | undefined =
      take([horse], ["horse"], (context) => [
        {
          entity: "horse",
          name: "trot",
          time: 0.1 + context.entity!("horse").root(context.offset).position.x,
        },
      ]).errors[0];
    const stray = captureRefusal(isHumanMotionAbort, () =>
      take([horse], [], () => [{ entity: "dog", name: "sit", time: 0.5 }]),
    );
    const loop = captureRefusal(isHumanMotionAbort, () =>
      take([{ ...horse, reads: ["cart"] }, cart], []),
    );
    const unknown = captureRefusal(isHumanMotionAbort, () =>
      take([{ ...horse, reads: ["mule"] }], []),
    );
    const twice = captureRefusal(isHumanMotionAbort, () =>
      take([horse, horse], []),
    );
    const sneaky = captureRefusal(isHumanMotionAbort, () =>
      take(
        [
          horse,
          {
            ...cart,
            reads: [],
            plan(input): IAutoMovieMotionEntityPlan {
              input.entity("horse");
              return still(cartModel);
            },
          },
        ],
        [],
      ),
    );
    assert.deepStrictEqual([
        [reading?.kind, reading?.axis],
        [shifting?.kind, shifting?.axis],
        [stray?.kind, stray?.axis, stray?.performer, stray?.act],
        [loop?.kind, loop?.axis],
        [unknown?.kind, unknown?.axis],
        [twice?.kind, twice?.axis],
        [sneaky?.kind, sneaky?.axis],
      ], [
        ["participant", "reads"],
        ["participant", "cues"],
        ["participant", "cues[0].entity", "rider", "wave"],
        ["participant", "reads"],
        ["participant", "entities[0].reads"],
        ["parameter", "entities[1].id"],
        ["participant", "reads"],
      ], "each refusal on its axis");
  });
});

describe("perform schedule refusal", () => {
  /**
   * `createHumanScheduleRefusal` turns the resolver's error into the refusal that
   * locates and repairs it, and passes through the errors no change to the
   * composition repairs.
   *
   * Scenarios:
   *
   * 1. A missing anchor is a `participant` refusal on `of`, located at the
   *    performer, act and the instance the caller counts for them, offering the
   *    anchors and tracks there are.
   * 2. A missing subject prevents location and leaves the counter uncalled.
   * 3. An empty hit track is a `hit` refusal with no alternatives; a hit track with
   *    instants, or another track, is an `event` refusal offering them.
   * 4. An occurrence past a name's instants is an `index` refusal whose whole range
   *    ends one below their count.
   * 5. A taken anchor is an `anchor` refusal; a share outside the action is a `cut`
   *    refusal on `until` over [0, 1].
   * 6. A timing or law error is returned itself.
   * 7. An action plan can throw its own scheduler error or forward one from
   *    another schedule. The performance caller receives the original object.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Names actionable missing reference, event, index, duplicate and share cases, and errors returned by identity.
   * @evidence contracts/development/testing.md#behavioral-verification Calls `createHumanScheduleRefusal` directly with typed scheduler errors and a recording instance callback. It reads the refusal class, axis and feasible alternatives or bounds, and checks that timing and law errors survive unchanged.
   * @evidence contracts/development/testing.md#independent-expectations Three occurrences admit whole indices 0 through 2, so index 5 offers that range. Share 1.25 is beyond [0, 1]. The authored anchor alternative gate and drum alternative beat remain literal, and the instance callback supplies 4 for a/wave.
   */
  test("`createHumanScheduleRefusal` turns the resolver's error into the refusal that locates and repairs it, and passes through the errors no change to the composition repairs", async () => {
    const asked: string[] = [];
    function counter(subject: string, capability: string): number {
      asked.push(`${subject}/${capability}`);
      return 4;
    }
    function error(
      props: Pick<IAutoMovieScheduleError, "kind" | "value"> &
        Partial<Pick<IAutoMovieScheduleError, "subject" | "capability" | "of" | "alternatives">>,
    ): IAutoMovieScheduleError {
      return {
        ...props,
        domain: "schedule",
        severity: "error",
        alternatives: props.alternatives ?? [],
        path: props.kind,
        expected: "an admitted schedule",
        reason: "The schedule rejected the authored input.",
        fix: "Change the authored schedule.",
        site: { slot: 0, start: 0, placement: AutoMovieEngineComposition.sequence() },
      };
    }

    // 1. An anchor.
    const anchor: IAutoMovieMotionError | undefined = createHumanScheduleRefusal(
      error({
        kind: "anchor",
        subject: "a",
        capability: "wave",
        value: "door",
        alternatives: ["gate"],
      }),
      counter,
    );
    assert.ok(anchor !== undefined &&
        anchor.kind === "participant" &&
        anchor.axis === "of" &&
        anchor.value === "door" &&
        anchor.performer === "a" &&
        anchor.act === "wave" &&
        anchor.instance === 4 &&
        anchor.feasible?.kind === "alternatives" &&
        anchor.feasible.values.join() === "gate" &&
        asked.join() === "a/wave", "a missing anchor");

    // 2. Unlocated.
    const unlocated: IAutoMovieMotionError | undefined = createHumanScheduleRefusal(
      error({ kind: "anchor", capability: "wave", value: "door" }),
      counter,
    );
    assert.ok(unlocated !== undefined &&
        unlocated.performer !== "a" &&
        asked.length === 1, "no subject, no location");

    // 3. Events.
    const empty: IAutoMovieMotionError | undefined = createHumanScheduleRefusal(
      error({ kind: "event", of: "hit:b", value: "hit" }),
      counter,
    );
    const tracked: IAutoMovieMotionError | undefined = createHumanScheduleRefusal(
      error({ kind: "event", of: "hit:b", value: "x", alternatives: ["hit"] }),
      counter,
    );
    const cue: IAutoMovieMotionError | undefined = createHumanScheduleRefusal(
      error({ kind: "event", of: "drums", value: "", alternatives: ["beat"] }),
      counter,
    );
    assert.ok(empty !== undefined &&
        empty.axis === "hit" &&
        empty.kind === "participant" &&
        empty.value === "hit:b" &&
        empty.feasible === null &&
        tracked !== undefined &&
        tracked.axis === "event" &&
        tracked.kind === "parameter" &&
        tracked.feasible?.kind === "alternatives" &&
        cue !== undefined &&
        cue.axis === "event" &&
        cue.feasible?.kind === "alternatives" &&
        cue.feasible.values.join() === "beat", "hit and cue events");

    // 4. An index.
    const index: IAutoMovieMotionError | undefined = createHumanScheduleRefusal(
      error({
        kind: "index",
        of: "drums",
        value: 5,
        alternatives: ["beat", "beat", "beat"],
      }),
      counter,
    );
    assert.ok(index !== undefined &&
        index.axis === "index" &&
        index.value === 5 &&
        index.feasible?.kind === "range" &&
        index.feasible.minimum === 0 &&
        index.feasible.maximum === 2 &&
        index.feasible.whole === true, "an occurrence past the name's instants");

    // 5. A duplicate and a share.
    const duplicate: IAutoMovieMotionError | undefined = createHumanScheduleRefusal(
      error({ kind: "duplicate", value: "door", alternatives: ["door"] }),
      counter,
    );
    const share: IAutoMovieMotionError | undefined = createHumanScheduleRefusal(
      error({ kind: "share", value: 1.25 }),
      counter,
    );
    assert.ok(duplicate !== undefined &&
        duplicate.kind === "parameter" &&
        duplicate.axis === "anchor" &&
        duplicate.value === "door" &&
        share !== undefined &&
        share.kind === "cut" &&
        share.axis === "until" &&
        share.value === 1.25 &&
        share.feasible?.kind === "range" &&
        share.feasible.minimum === 0 &&
        share.feasible.maximum === 1, "a taken anchor and a share outside the action");

    // 6. Unrepairable.
    const timing: IAutoMovieScheduleError = error({
      kind: "timing",
      value: 0,
    });
    const law: IAutoMovieScheduleError = error({ kind: "law", value: "x" });
    assert.ok(createHumanScheduleRefusal(timing, counter) === undefined &&
        createHumanScheduleRefusal(law, counter) === undefined, "structural law defects do not become authored findings");

    const performer: IAutoMovieMotionHumanPerformer = {
      subject: "actor",
      body: await humanFixtureBody("m-average"),
      at: { x: 0, y: 0, z: 0 },
      yaw: 0,
      proficiency: { type: "level", level: "trained" },
    };
    const intent = { subject: performer.subject, capability: "attempt" };
    function play(plan: () => never): unknown {
      try {
        new AutoMovieMotionHumanPerformance({
          seed: "schedule-refusal",
          performers: [performer],
          composition: AutoMovieMotionHumanChain.subject(performer.subject)
            .play({ name: intent.capability, template: plan, params: {} }).node,
        });
      } catch (cause) {
        return cause;
      }
      return undefined;
    }
    const fresh = new Error("The author callback has a programming defect.");
    const direct = play(() => {
      throw fresh;
    });
    const placement = AutoMovieEngineSchedule.resolveResult(
      AutoMovieEngineComposition.sequence({
        ...intent,
        until: { type: "share", ratio: 1.25 },
      }),
      { timing: () => ({ success: true, value: { duration: 1 } }) },
    );
    assert.ok(!placement.success);
    assert.equal(placement.errors[0]?.kind, "share");
    assert.ok(direct === fresh, "action plan error identity");
  });
});

describe("perform schedule refusal identity", () => {
  /**
   * A located structural production refusal leaves Performance by identity.
   *
   * Scenarios:
   *
   * 1. The neighboring stand places before the authored response.
   * 2. A refusal that already names its performer, act and occurrence reaches
   *    the constructor caller as the same object.
   */
  test("A located structural production refusal leaves Performance by identity", async () => {
    const performer: IAutoMovieMotionHumanPerformer = {
      subject: "actor",
      body: await humanFixtureBody("m-average"),
      at: { x: 0, y: 0, z: 0 },
      yaw: 0,
      proficiency: { type: "level", level: "trained" },
    };
    const payload = createHumanMotionAbort({
      structural: true,
      kind: "parameter",
      performer: "actor",
      act: "stand",
      instance: 2,
      axis: "hold",
      value: Number.NaN,
      reason: "The authored clock produced a nonfinite hold",
      fix: "Supply a finite hold in seconds",
    });
    const lead = AutoMovieMotionHumanChain.subject("actor").play({
      name: "stand",
      anchor: "lead",
      template: AutoMovieMotionHumanEveryday.stand,
      params: { hold: 1, sway: 0 },
    });
    const accepted = new AutoMovieMotionHumanPerformance({
      seed: "schedule-refusal-identity",
      performers: [performer],
      composition: lead.node,
    });
    assert.equal(requireHumanValidation(accepted.time({ of: "lead", event: "end" })), 1);

    const composition = lead.play({
      name: "stand",
      params: {},
      template: (): never => {
        throw payload;
      },
    }).node;
    assert.throws(
      () =>
        new AutoMovieMotionHumanPerformance({
          seed: "schedule-refusal-identity",
          performers: [performer],
          composition,
        }),
      (error: unknown): boolean => error === payload,
    );
  });
});

describe("perform toe bearing", () => {
  /**
   * Keep the active distal toe socket on its authored pivot while a completed
   * walk blends into a stand. Heel, forefoot and absent contact goals retain
   * the entering toe offset.
   *
   * Scenarios:
   *
   * 1. Compare the displayed toe against the stand's own motion throughout the
   *    blend, at each boundary and before the cut on the original gait.
   * 2. Change the entering toe angle by five degrees in each direction.
   *    Read the correction for the bearing toe, heel and ball, and for an
   *    unloaded or absent contact.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Identifies the affected gait-to-stand, the active toe's bearing socket and the contact controls.
   * @evidence contracts/development/testing.md#behavioral-verification Compares the native displayed toe with its incoming stand's actual foot trajectory during the blend and across both boundaries. Exercises unaffected contact cases using the same measured body and offset pose.
   * @evidence contracts/development/testing.md#independent-expectations The raw authored toe world point is the reference at each positive sample. Guard contacts are computed from the foot's separate heel and forefoot sockets or omit the contact or the bearing goal. The freely moving toe is read in the original gait.
   */
  test("Keep the active distal toe socket on its authored pivot while a completed walk blends into a stand", async () => {
    const body = await humanFixtureBody("m-average");
    const person: IAutoMovieMotionHumanPerformer = {
      subject: "d2",
      body,
      at: { x: 2, y: 0, z: 1.3 },
      yaw: 205,
      proficiency: { type: "level", level: "elite" },
    };
    const walk = AutoMovieMotionHumanChain.subject(person.subject)
      .play({
        name: "stand",
        template: AutoMovieMotionHumanEveryday.stand,
        params: { hold: 2.1 },
      })
      .play({
        name: "walk",
        anchor: "arrive",
        template: AutoMovieMotionHumanGait.walk,
        params: {
          to: { x: 1.4, y: 0, z: 2.7 },
          facing: { type: "yaw", yaw: 205 },
          pace: "normal",
        },
      });
    const timer = AutoMovieMotionHumanChain.subject("timer").play({
      name: "stand",
      template: AutoMovieMotionHumanEveryday.stand,
      params: { hold: 8 },
    });
    const cast: IAutoMovieMotionHumanPerformer[] = [
      person,
      { ...person, subject: "timer", at: { x: 13, y: 0, z: 0 }, yaw: 0 },
    ];
    const settled = new AutoMovieMotionHumanPerformance({
      seed: "court-witness",
      performers: cast,
      composition: walk
        .play({
          name: "stand",
          anchor: "settle",
          template: AutoMovieMotionHumanEveryday.stand,
          params: { hold: 1.8 },
        })
        .with(timer).node,
      props: [],
    });
    const gaitOnly = new AutoMovieMotionHumanPerformance({
      seed: "court-witness",
      performers: cast,
      composition: walk.with(timer).node,
      props: [],
    });
    const stand = settled
      .segments(person.subject)
      .find((segment) => segment.id === "settle")!;
    assert.ok(stand.transition !== undefined);
    const boundary = stand.transition.cut;
    const blendEnd = boundary + stand.transition.duration;
    const sockets = prepareHumanFootSockets(body, "right");
    const bones = preparePoseBones(body);
    const pose = AutoMovieMotionHumanPosture.prepareDisplay(body);
    function toeAt(
      take: AutoMovieMotionHumanPerformance,
      seconds: number,
    ): IAutoMovieVector3 {
      return sockets(take.bones(person.subject)(seconds)).find(
        (socket) => socket.socket === "toe",
      )!.point;
    }
    const distance = AutoMovieEngineVector3.distance;
    const seconds = [boundary + 0.03, boundary + 0.07, boundary + 0.16];
    for (const time of seconds) {
      const raw = bones(pose(stand.composed.own(time)));
      const told = sockets(raw).find((socket) => socket.socket === "toe")!.point;
      assert.ok(distance(told, toeAt(settled, time)) < 1e-9);
    }
    for (const time of [boundary, blendEnd])
      assert.ok(
        distance(toeAt(settled, time - 1e-6), toeAt(settled, time + 1e-6)) < 2e-6,
      );
    // Choose two instants inside the first right-foot swing on the placed gait
    // clock. The walk's duration depends on its route and stride.
    const gait = gaitOnly
      .segments(person.subject)
      .find((segment) => segment.id === "arrive");
    assert.ok(gait !== undefined);
    const strike = gait.motion.events.find(
      ({ name }) => name === "rightHeelStrike1",
    );
    assert.ok(strike !== undefined);
    const lift = gait.motion.contacts.reduce((latest, contact) => {
      const end = contact.end * gait.motion.end;
      return contact.part === "rightFoot" &&
        contact.kind === "plant" &&
        end < strike.time
        ? Math.max(latest, end)
        : latest;
    }, 0);
    const swingStart = Math.max(gait.entryTime, gait.offset + lift);
    const swingEnd = gait.offset + strike.time;
    assert.ok(
      swingStart < swingEnd && swingEnd < boundary,
      `right-foot swing [${swingStart}, ${swingEnd}] precedes the cut at ${boundary} s`,
    );
    const quarter = (swingEnd - swingStart) / 4;
    const early = swingStart + quarter;
    const late = swingEnd - quarter;
    for (const time of [early, late])
      assert.ok(
        distance(toeAt(settled, time), toeAt(gaitOnly, time)) < 1e-9,
        `toe follows the original gait at ${time} s before the cut at ${boundary} s`,
      );
    assert.ok(
      distance(toeAt(gaitOnly, early), toeAt(gaitOnly, late)) > 0.03,
      `the right toe travels over 3 cm between ${early} s and ${late} s`,
    );

    const before = stand.composed.own(seconds[0]!);
    const toe = before.joints.rightToes!;
    const rightLeg = {
      point: { x: 0, y: 0, z: 0 },
      bend: { x: 0, y: 0, z: 1 },
      planted: true,
    };
    const bear = prepareBearPreparedToes(body);
    const toeContact = prepareHumanFootOffset(body, "right", "toe")(toe[0]);
    const bearing = { ...rightLeg, contact: toeContact };
    const unloaded = { ...bearing, planted: false };
    const controls = [
      rightLeg,
      unloaded,
      ...(["heel", "ball"] as const).map((socket) => ({
        ...rightLeg,
        contact: prepareHumanFootOffset(body, "right", socket)(toe[0]),
      })),
    ];
    for (const flexion of [-5, 5]) {
      const moved: [number, number, number] = [toe[0] + flexion, toe[1], toe[2]];
      const offset = {
        ...before,
        joints: { ...before.joints, rightToes: moved },
      };
      assert.equal(
        bear({ rightLeg: bearing }, before, offset).joints.rightToes,
        toe,
      );
      for (const control of controls)
        assert.equal(
          bear({ rightLeg: control }, before, offset).joints.rightToes,
          moved,
        );
      assert.equal(bear({}, before, offset).joints.rightToes, moved);
    }
  });
});

describe("perform chronological proximity", () => {
  /**
   * Publishes a completed proximity stop before placing dependent candidates.
   *
   * Scenarios:
   *
   * 1. The first performer stops on a world gate. A later partner approaches
   *    the stopped display while another approaches a fixed gate.
   * 2. The partner's stale path would put their contact first. The committed
   *    stop reverses the order in either declaration order of the later acts.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Specifies the earlier stop and how it changes the later candidates' order.
   * @evidence contracts/development/testing.md#behavioral-verification Reads both orders through the public performance schedule and checks the displayed contact.
   * @evidence contracts/development/testing.md#independent-expectations Solves the two linear separation equations with the reaction lag and verifies that the stale prediction reverses the order.
   */
  test("Publishes a completed proximity stop before placing dependent candidates", async () => {
    const body = await humanFixtureBody("m-average");
    const first = proximityDisplayFixture.travel("first", 2, 1);
    const partner = proximityDisplayFixture.travel("partner", 2, -1);
    const independent = proximityDisplayFixture.travel("independent", 2, 1);
    const performers = [
      proximityDisplayFixture.performer(body, "first", 0),
      proximityDisplayFixture.performer(body, "partner", 1),
      proximityDisplayFixture.performer(body, "independent", 2),
    ];
    const seed: string = "chronological-proximity";
    const before = new AutoMovieMotionHumanPerformance({
      composition: first.node,
      performers,
      seed,
    });
    const origin: IAutoMovieVector3 = proximityDisplayFixture.seat(before, "first")(
      0,
    );
    const distance: number = 1 / 16;
    const start: number = 5 / 8;
    const reaction: number = 1 / 4;
    const stop: number = 1 / 4;
    const next: number = start + 1 / 2 - distance;
    const stale: number = start + (1 - (start - reaction) - distance) / 2;
    const refreshed: number = start + 1 - stop - distance;
    assert.ok(stale < next && next < refreshed, "the stale and committed paths reverse candidate order");

    const left = first.until({
      type: "proximity",
      proximity: {
        effector: "seat",
        target: {
          kind: "point",
          frame: "world",
          at: { ...origin, x: origin.x + stop + distance },
        },
        distance,
      },
    });
    const nearPartner = partner.until({
      type: "proximity",
      proximity: {
        effector: "seat",
        target: { kind: "person", subject: "first", region: "seat" },
        distance,
      },
    });
    const nearIndependent = independent.until({
      type: "proximity",
      proximity: {
        effector: "seat",
        target: {
          kind: "point",
          frame: "world",
          at: { ...origin, x: origin.x + 2 + 1 / 2 },
        },
        distance,
      },
    });
    for (const order of [
      [nearPartner, nearIndependent],
      [nearIndependent, nearPartner],
    ]) {
      const performance = new AutoMovieMotionHumanPerformance({
        composition: AutoMovieEngineComposition.sequence(
          left,
          AutoMovieEngineComposition.parallel(
            ...order.map((act) => AutoMovieEngineComposition.at("first", act, start)),
          ),
        ),
        performers,
        seed,
      });
      for (const [subject, expected] of [
        ["first", stop],
        ["independent", next],
        ["partner", refreshed],
      ] as const) {
        const entry = performance.schedule.entries.find(
          (e) => e.subject === subject,
        )!;
        assert.ok(entry.cut !== undefined && nclose(entry.end, expected, 1e-10), `${subject} cuts on the displayed timeline`);
      }
      assert.ok(nclose(
          AutoMovieEngineVector3.distance(
            proximityDisplayFixture.seat(performance, "first")(
              refreshed - reaction,
            ),
            proximityDisplayFixture.seat(performance, "partner")(refreshed),
          ),
          distance,
          1e-8,
        ), "the partner approaches the earlier performer's held material site");
    }
  });
});

describe("perform continuous display contact", () => {
  /**
   * Cuts affine displayed material motion at the exact proximity entry.
   *
   * Scenarios:
   *
   * 1. A material site off the root translates at the authored speed.
   * 2. Proximity gives the analytic entry during a contact the grid would see.
   * 3. A shorter oblique pass is clear at every grid sample and still cuts.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Names the displayed speed, ordinary entry, and sub-grid entry.
   * @evidence contracts/development/testing.md#behavioral-verification Uses the public chain and performance to read the displayed region and realized cut.
   * @evidence contracts/development/testing.md#independent-expectations The measured material speed and sphere entry follow from the fixture's constant translation and the closed-form horizontal chord.
   */
  test("Cuts affine displayed material motion at the exact proximity entry", async () => {
    const body = await humanFixtureBody("m-average");
    const subject: string = "approach";
    const finish: number = 1 / 8;
    const speed: number = 4;
    const actor = proximityDisplayFixture.performer(body, subject, 0);
    const travel = proximityDisplayFixture.travel(subject, finish, speed);
    const whole = new AutoMovieMotionHumanPerformance({
      composition: travel.node,
      performers: [actor],
      seed: "affine-proximity",
    });
    const seat = proximityDisplayFixture.seat(whole, subject);
    const origin: IAutoMovieVector3 = seat(0);
    const sampleStep: number = 1 / 16384;
    let previous: IAutoMovieVector3 = origin;
    let maximum: number = 0;
    for (let i: number = 1; i <= 1000; ++i) {
      const next: IAutoMovieVector3 = seat(i * sampleStep);
      maximum = Math.max(maximum, AutoMovieEngineVector3.distance(next, previous) / sampleStep);
      previous = next;
    }
    assert.ok(nclose(maximum, speed, 1e-8), "material speed on the prepared path");

    const sampleSeconds: readonly number[] = [0, 1 / 24, 2 / 24, finish];
    for (const { x, y, distance, visible } of [
      { x: 1 / 8, y: 0, distance: 1 / 16, visible: true },
      { x: 1 / 16, y: 3 / 256, distance: 1 / 64, visible: false },
    ]) {
      const target: IAutoMovieVector3 = AutoMovieEngineVector3.add(origin, {
        x,
        y,
        z: 0,
      });
      const seen: boolean = sampleSeconds.some(
        (t) => Math.hypot(x - speed * t, y) <= distance,
      );
      assert.deepStrictEqual(seen, visible, "analytic contact visibility at old grid seconds");
      const performance = new AutoMovieMotionHumanPerformance({
        composition: travel.until({
          type: "proximity",
          proximity: { effector: "seat", target: { kind: "point", frame: "world", at: target }, distance },
        }).node,
        performers: [actor],
        seed: "affine-proximity",
      });
      const expected: number = (x - Math.sqrt(distance ** 2 - y ** 2)) / speed;
      const entry = performance.schedule.entries[0]!;
      assert.ok(entry.cut !== undefined && nclose(entry.end, expected, 1e-10), "the public schedule cuts at the entry");
      assert.ok(nclose(
          AutoMovieEngineVector3.distance(
            proximityDisplayFixture.seat(performance, subject)(expected + 1 / 128),
            target,
          ),
          distance,
          1e-8,
        ), "the stopped display holds the material site on the proximity boundary");
    }
  });
});

describe("perform flight turns", () => {
  const { angle, identity, inverse, multiply, prepareAxisAngle } =
    AutoMovieEngineQuaternion;

  const Y: IAutoMovieVector3 = { x: 0, y: 1, z: 0 };

  const Z: IAutoMovieVector3 = { x: 0, y: 0, z: 1 };

  const ZERO: IAutoMovieVector3 = { x: 0, y: 0, z: 0 };

  const ROUNDING: number = 1e-6;

  function solve(
    somersault: number,
    start: number,
    twist: number,
    q0: IAutoMovieQuaternion = identity(),
    frame?: IAutoMovieQuaternion,
  ): AutoMovieEngineMotionAirborneTakeoff.ISolution {
    const inertia: IAutoMovieIntegrateAirborneRotation.IInstant["inertia"] = {
      moments: { x: 2, y: 2, z: 2 },
      rotation: identity(),
    };
    const result: ReturnType<typeof AutoMovieEngineMotionAirborneTakeoff.prepareSolve> =
      AutoMovieEngineMotionAirborneTakeoff.prepareSolve({
        history: () => ({ inertia, relative: ZERO }),
        q0,
        frame,
        start,
        end: start + 1,
        somersault,
        twist,
        tolerance: 1e-8,
      });
    assert.ok(result.success, !result.success ? result.errors[0]?.reason : undefined);
    assert.ok(result.value.met, "the requested turn is admitted");
    return result.value;
  }

  /**
   * The remaining airborne shooting kernel reads signed whole turns by time and
   * accepts a full launch-frame quaternion.
   *
   * Scenarios:
   *
   * 1. Zero turns give a still attitude and zero momentum at an off-grid second
   *    in a delayed flight.
   * 2. A launch heading of 90 degrees makes one somersault turn about world -Z,
   *    reaching 45, 90 and 180 degrees in order and closing at touchdown.
   * 3. A custom frame tilted 37 degrees about +Z gives an oblique world axis with
   *    nonzero X and Y. A 90-degree frame also exercises the historical +Y case.
   * 4. Two twists advance 180 degrees at a quarter of the flight and close at
   *    touchdown. The second sample is checked after an out-of-order read.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Names delayed reads, launch heading, oblique custom axes, whole turns, and touchdown closure.
   * @evidence contracts/development/testing.md#behavioral-verification Calls the engine's staged takeoff solver with typed isotropic inertia and different frame and turn requests. Observes its judged orientation and world momentum.
   * @evidence contracts/development/testing.md#independent-expectations Isotropic inertia of 2 gives a fixed axis and rate. One revolution in one second needs momentum of 4 pi along the world axis. Heading 90 rotates +X to -Z, and a Z rotation by 37 degrees sends +X to (cos(37 degrees), sin(37 degrees), 0). Two twists give a half turn at the quarter second.
   */
  test("The remaining airborne shooting kernel reads signed whole turns by time and accepts a full launch-frame quaternion", () => {
    const still = solve(0, 0.5, 0);
    const delayed = solve(0, 1, 0);
    assert.ok(angle(still.flight.orientation(0.625), identity()) <= ROUNDING &&
        angle(delayed.flight.orientation(1.125), identity()) <= ROUNDING &&
        vclose(delayed.momentum, ZERO, ROUNDING), "a delayed no-turn flight remains still");

    const turnAboutY = prepareAxisAngle(Y);
    const heading: IAutoMovieQuaternion = turnAboutY(90);
    const headed = solve(1, 1, 0, heading);
    const turnAboutNegativeZ = prepareAxisAngle({ x: 0, y: 0, z: -1 });
    for (const [t, degrees] of [[1.5, 180], [1.125, 45], [1.25, 90]] as const)
      assert.ok(angle(
          multiply(headed.flight.orientation(t), inverse(heading)),
          turnAboutNegativeZ(degrees),
        ) <= ROUNDING, `the headed somersault has turned ${degrees} degrees about -Z`);
    assert.ok(angle(headed.flight.orientation(2), heading) <= ROUNDING, "the headed turn closes back onto its launch attitude");

    const turnAboutZ = prepareAxisAngle(Z);
    const radians: number = (37 * Math.PI) / 180;
    for (const [frame, axis] of [
      [37, { x: Math.cos(radians), y: Math.sin(radians), z: 0 }],
      [90, Y],
    ] as const) {
      const custom = solve(1, 1, 0, identity(), turnAboutZ(frame));
      assert.ok(angle(custom.flight.orientation(1.25), prepareAxisAngle(axis)(90)) <=
          ROUNDING &&
          vclose(
            custom.momentum,
            {
              x: 4 * Math.PI * axis.x,
              y: 4 * Math.PI * axis.y,
              z: 4 * Math.PI * axis.z,
            },
            ROUNDING,
          ), `the ${frame}-degree frame determines direction and spin`);
    }

    const twisted = solve(0, 1, 2);
    assert.ok(angle(twisted.flight.orientation(2), identity()) <= ROUNDING &&
        angle(twisted.flight.orientation(1.25), turnAboutY(180)) <= ROUNDING &&
        angle(twisted.flight.orientation(1.125), heading) <= ROUNDING, "two twists make a half turn at the quarter second and close");
  });
});
