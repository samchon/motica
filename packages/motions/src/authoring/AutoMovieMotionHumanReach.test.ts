import assert from "node:assert/strict";
import { describe, test } from "vitest";
import {
  AutoMovieArchetypeFrame,
  AutoMovieArchetypeStageJacket,
} from "@automovie/archetypes";
import { nclose, qclose, vclose } from "@automovie/config";
import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineComposition,
  AutoMovieEngineFilmTolerance,
  AutoMovieEngineKeyframeSearch,
  AutoMovieEngineKinematics,
  AutoMovieEngineMath,
  AutoMovieEnginePhysicalHullFaces,
  AutoMovieEnginePhysics,
  AutoMovieEnginePlanarGeometry,
  AutoMovieEngineQuaternion,
  AutoMovieEngineRigidTransform,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanoidBone,
  AutoMovieHumanoidRegion,
  AutoMovieHumanoidSocket,
  AutoMovieHumanSide,
  IAutoMovieAffordance,
  IAutoMovieHumanLimbGoal,
  IAutoMovieMotionError,
  IAutoMovieHumanoidSurfaces,
  IAutoMovieMotionClock,
  IAutoMovieMotionFrameSample,
  IAutoMovieMotionFrameTarget,
  IAutoMovieMotionFrameTargetSegment,
  IAutoMovieMotionFrameTargetWorld,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanActionPlan,
  IAutoMovieMotionHumanArmAngles,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanColliders,
  IAutoMovieMotionHumanPerformer,
  IAutoMovieMotionHumanPerformerReader,
  IAutoMovieMotionHumanPhases,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPrepared,
  IAutoMovieMotionHumanPreparedContact,
  IAutoMovieMotionHumanPreparedCurve,
  IAutoMovieMotionHumanPreparedLimb,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionHumanProp,
  IAutoMovieMotionHumanPropReader,
  IAutoMovieMotionHumanReach,
  IAutoMovieMotionHumanVariation,
  IAutoMovieMotionHumanSeated,
  IAutoMovieMotionHumanTrace,
  IAutoMovieMotionHumanWork,
  IAutoMoviePhysicalShape,
  IAutoMoviePlanarPoint,
  IAutoMoviePose,
  IAutoMoviePropBox,
  IAutoMovieQuaternion,
  IAutoMovieResolvedBone,
  IAutoMovieResolvedBones,
  IAutoMovieRigidTransform,
  IAutoMovieSoftAnchor,
  IAutoMovieVector3,
} from "@automovie/interface";

import {
  AutoMovieMotionHumanAuthoring,
  AutoMovieMotionHumanBase,
  AutoMovieMotionHumanChain,
  AutoMovieMotionHumanCustody,
  AutoMovieMotionHumanEvaluator,
  AutoMovieMotionHumanFrame,
  AutoMovieMotionHumanGrip,
  AutoMovieMotionHumanHandFrame,
  AutoMovieMotionHumanObject,
  AutoMovieMotionHumanPerformance,
  AutoMovieMotionHumanPhases,
  AutoMovieMotionHumanPosture,
  AutoMovieMotionHumanReach,
  AutoMovieMotionHumanTrace,
  AutoMovieMotionHumanVariation,
} from "../index";
import {
  humanArmCarryCarried,
} from "../internal/arm-trajectory/humanArmCarryCarried";
import { preparePoseBones } from "../internal/body-kinematics/preparePoseBones";
import { requireMotionValue } from "../internal/test/motions/requireMotionValue";
import {
  prepareResolveHumanPosture,
} from "../internal/body-kinematics/prepareResolveHumanPosture";
import {
  HumanHandShape,
} from "../internal/hand-kinematics/presets/HumanHandShape";
import {
  prepareFrameRead,
} from "../internal/hand-placement/human-hand/prepareFrameRead";
import {
  prepareStandPosture,
} from "../internal/locomotion/prepareStandPosture";
import {
  composeMotionHumanAction,
} from "../internal/phase-clock/composeMotionHumanAction";
import {
  prepareReadPreparedVector,
} from "../internal/prepared-track-sampling/prepareReadPreparedVector";
import { IDENTITY } from "../internal/reference-frames/IDENTITY";
import { ORIGIN } from "../internal/reference-frames/ORIGIN";
import { ZERO } from "../internal/reference-frames/ZERO";
import {
  footwearEntryFixture,
} from "../internal/test/motions/authoring/footwearEntryFixture";
import {
  wardrobeTemplatePlanFixtures,
} from "../internal/test/motions/authoring/wardrobeTemplatePlanFixtures";
import { captureRefusal } from "../internal/test/motions/captureRefusal";
import { readMotionFinding } from "../internal/test/motions/readMotionFinding";
import { AutoMovieMotionHumanBody } from "../body/AutoMovieMotionHumanBody";
import {
  ankleCrossFixture,
} from "../internal/test/motions/fixtures/ankleCrossFixture";
import { humanFixtureBody } from "../internal/test/motions/humanFixtureBody";
import { requireArchetypeFixture } from "../internal/test/requireArchetypeFixture";
import {
  motionActionContext,
} from "../internal/test/motions/motionActionContext";
import { preparedCurve } from "../internal/test/motions/preparedCurve";
import { preparedMotion } from "../internal/test/motions/preparedMotion";
import {
  linearMotionClock,
} from "../internal/test/motions/synthetic/linearMotionClock";
import {
  syntheticHumanPlan,
} from "../internal/test/motions/synthetic/syntheticHumanPlan";
import { testAffordance } from "../internal/test/motions/testAffordance";
import { AutoMovieMotionHumanBearing } from "./AutoMovieMotionHumanBearing";
import { AutoMovieMotionHumanBend } from "./AutoMovieMotionHumanBend";
import { AutoMovieMotionHumanClearance } from "./AutoMovieMotionHumanClearance";
import { AutoMovieMotionHumanLimits } from "./AutoMovieMotionHumanLimits";
import { AutoMovieMotionHumanTrunk } from "./AutoMovieMotionHumanTrunk";
import { isHumanMotionAbort } from "../internal/human-refusal-diagnostics/humanMotionAbort";
import { requireHumanValidation } from "../internal/human-refusal-diagnostics/requireHumanValidation";

test("a reach reports a missing target at the measured second", async (): Promise<void> => {
  const context: IAutoMovieMotionHumanActionContext = motionActionContext(
    await humanFixtureBody("m-average"), {}, { offset: 3 },
  );
  const read: ReturnType<typeof AutoMovieMotionHumanReach.prepareMeasure> =
    AutoMovieMotionHumanReach.prepareMeasure(context, {
      side: "right",
      limb: "rightArm",
      target: { type: "site", entity: "absent", site: "handle" },
    });
  const result: ReturnType<typeof read> = read(0.25);
  assert.ok(!result.success);
  assert.equal(result.value, null);
  assert.equal(result.errors[0]!.location?.filmTime, 3.25);
});

/**
 * Refuse a shell whose heel seat does not lie below the opening.
 *
 * Scenarios:
 * 1. Begin seated with a displayed grip, then move only the heel seat above
 *    the opening. Refuse before requesting the shoe's entry pose.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Identify the incompatible shell geometry and the operation it prevents.
 * @evidence contracts/development/testing.md#behavioral-verification Use the public clock measurement and observe whether it reads the posed shell.
 * @evidence contracts/development/testing.md#independent-expectations Place the heel site above the template shoe's actual opening without changing its grip or support.
 */
describe("footwear refuses shallow shell", () => {
  test("Refuse a shell whose heel seat does not lie below the opening", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const { entry, shoe } = footwearEntryFixture(body);
    const opening = shoe.affordances!.find(({ id }) => id === "opening")!;
    const malformed: IAutoMovieMotionHumanProp = {
      ...shoe,
      affordances: shoe.affordances!.map((site) =>
        site.id !== "wear"
          ? site
          : {
              ...site,
              frame: {
                ...site.frame,
                translation: {
                  ...site.frame.translation,
                  y: opening.frame.translation.y + opening.height!,
                },
              },
            },
      ),
    };
    let frames: number = 0;
    const context: IAutoMovieMotionHumanActionContext = {
      ...entry,
      prop: (subject): IAutoMovieMotionHumanPropReader => {
        const reader: IAutoMovieMotionHumanPropReader = entry.prop(subject);
        return {
          ...reader,
          prop: malformed,
          frame: (second): IAutoMovieRigidTransform => {
            ++frames;
            return reader.frame(second);
          },
        };
      },
    };
    const rejected = AutoMovieMotionHumanReach.measureThread(context, {
      limb: "rightLeg",
      garment: shoe.subject,
      opening: "opening",
      held: { hand: "left", site: "hold" },
    });
    assert.equal(rejected.value, null);
    const finding = readMotionFinding(rejected);
    assert.deepEqual([finding.kind, finding.path, finding.value], ["affordance", "opening", "opening"]);
    assert.ok(finding.reason.includes("heel seat"));
    assert.equal(frames, 0);
  });
});

/**
 * A seated leg reaches the named point of the other thigh and returns.
 *
 * Scenarios:
 * 1. The calibrated hip brings the ankle to the other thigh while the seat
 *    and carrying foot stay fixed, holds it and returns it to its entry plant.
 * 2. A standing entry refuses for its base, and the ordinary hip on an
 *    ordinary chair refuses the same figure-four goal for reach.
 */
describe("reach ankle cross", () => {
  /** Measure the displayed material gap without using the ankle fitting path. */
  function prepareThighGap(
    body: IAutoMovieMotionHumanBody,
  ): (bones: IAutoMovieResolvedBones) => number {
    function segmentsFor(...names: readonly AutoMovieHumanoidBone[]) {
      return body.colliders.segments.flatMap((segment) => {
        const name = names.find((bone) => bone === segment.bone);
        if (name === undefined) return [];
        const slot = AutoMovieEngineBoneIndex[name];
        function place(bones: IAutoMovieResolvedBones): IAutoMovieRigidTransform {
          const { worldPosition, worldRotation } = bones[slot]!;
          return AutoMovieEngineRigidTransform.prepareCompose({
            position: worldPosition,
            rotation: worldRotation,
          })({ position: segment.offset, rotation: segment.rotation });
        }
        return segment.shapes.map((shape: IAutoMoviePhysicalShape) => ({
          shape,
          place,
        }));
      });
    }
    const thigh = segmentsFor("leftUpperLeg");
    const ankle = segmentsFor("rightLowerLeg", "rightFoot");
    const distances = thigh.flatMap((fixed) =>
      ankle.map((moving) => {
        const distance = AutoMovieEnginePhysics.preparePhysicalShapePairDistance(
          fixed.shape,
          moving.shape,
        );
        return (bones: IAutoMovieResolvedBones): number =>
          distance(fixed.place(bones), moving.place(bones));
      }),
    );
    return (bones) => Math.min(...distances.map((distance) => distance(bones)));
  }

  /** Enter on the displayed posture and active supports after a completed sit. */
  function afterSeating(
    body: IAutoMovieMotionHumanBody,
    seat: IAutoMovieMotionHumanSeated.ISeat,
    back: "upright" | "slump" = "upright",
  ): IAutoMovieMotionHumanActionContext {
    const entry = motionActionContext(body, {});
    const seating = requireMotionValue(AutoMovieMotionHumanBase.prepareSeating(entry, {
      seat,
      back,
    }));
    const down: IAutoMovieMotionHumanPhases<"start" | "end" | "lower"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(entry, {
      phases: [{ name: "lower", length: seating.end, fixed: true, event: false }],
    }));
    const seated: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(entry, {
      phases: down,
      base: seating.part,
      parts: [],
    }));
    const read = AutoMovieMotionHumanEvaluator.prepareRead(body, seated);
    return motionActionContext(
      body,
      {},
      {
        posture: read(
          AutoMovieEngineMath.adjacentFloat64(seated.end, false),
          [],
          undefined,
          entry.entry.posture,
        ),
        base: seated.ends!,
        supports: seated.contacts.filter(({ end }): boolean => end === 1),
      },
    );
  }

  test("A seated leg reaches the named point of the other thigh and returns", async () => {
    const { body, seat } = ankleCrossFixture();
    const context = afterSeating(body, seat, "slump");
    const phases: NonNullable<ReturnType<typeof AutoMovieMotionHumanPhases.of<never>>["value"]> = requireMotionValue(AutoMovieMotionHumanPhases.of(context, {
      approach: 0.85,
      hold: 0.3,
      release: 0.85,
    }));
    const target: IAutoMovieMotionFrameTargetSegment = {
      type: "segment",
      link: "leftUpperLeg",
      share: 1,
    };
    const options = {
      type: "ankleCross",
      phases,
      side: "right",
      target,
      contact: "contact",
      release: "release",
      back: "end",
    } as const;
    const cross = requireMotionValue(AutoMovieMotionHumanReach.leg(context, options));
    const motion: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
      phases,
      base: AutoMovieMotionHumanBase.entered(context, { phases }),
      parts: [cross],
    }));
    const read = AutoMovieMotionHumanEvaluator.prepareRead(body, motion);
    const display = AutoMovieMotionHumanPosture.prepareDisplay(body);
    function at(time: number): IAutoMovieResolvedBones {
      return body.poseResolution.resolveMap(
        display(read(time, [], undefined, context.entry.posture)),
      );
    }
    const contact: number = phases.time("contact");
    const release: number = phases.time("release");
    const initial = at(0);
    const station = initial[AutoMovieEngineBoneIndex.leftLowerLeg]!.worldPosition;
    const right: number = AutoMovieEngineBoneIndex.rightFoot;
    const left: number = AutoMovieEngineBoneIndex.leftFoot;
    const rest = context.entry.feet;
    const landed = at(contact);
    const crossed: IAutoMovieVector3 = landed[right]!.worldPosition;
    assert.ok(Math.hypot(crossed.x - station.x, crossed.z - station.z) <=
        AutoMovieEngineFilmTolerance.SELF &&
        crossed.y > station.y, "the raised ankle reaches above the named thigh station");
    const gap = prepareThighGap(body);
    const distance = gap(landed);
    assert.ok(distance >= 0 && distance <= AutoMovieEngineFilmTolerance.REFINEMENT, "the raised ankle bears within a millimetre without penetrating the thigh");
    assert.ok(vclose(at((contact + release) / 2)[right]!.worldPosition, crossed, 1e-9), "the ankle rests on the thigh between the two events");
    const seatSocket = body.surfaces.sockets.seat;
    const seatPoint =
      AutoMovieEngineKinematics.prepareResolveAutoMovieHumanoidSurfacePoint(
        seatSocket,
      );
    const seatBone = AutoMovieEngineBoneIndex[seatSocket.bone];
    const initialSeat = seatPoint(initial[seatBone]!);
    for (const time of [release, contact / 2, contact, phases.end]) {
      const bones = at(time);
      assert.ok(vclose(
          bones[left]!.worldPosition,
          rest.left.ankle,
          AutoMovieEngineFilmTolerance.REFINEMENT,
        ), `the carrying foot stays planted at ${time} s`);
      assert.ok(vclose(
          seatPoint(bones[seatBone]!),
          initialSeat,
          AutoMovieEngineFilmTolerance.REFINEMENT,
        ), `the displayed seat socket stays on its support at ${time} s`);
    }
    assert.ok(vclose(
        at(phases.end)[right]!.worldPosition,
        rest.right.ankle,
        AutoMovieEngineFilmTolerance.REFINEMENT,
      ), "the returning ankle lands at its entry plant");
    assert.ok(motion.contacts.some(
        ({ kind, support }) =>
          kind === "bear" &&
          support.kind === "person" &&
          support.bone === target.link,
      ) &&
        motion.contacts.some(
          ({ part, start, end }) => part === "seat" && start === 0 && end === 1,
        ), "the hold identifies the other thigh and preserves the seat");
    const refused = readMotionFinding(
      AutoMovieMotionHumanReach.leg(motionActionContext(body, {}), options),
    );
    assert.ok(refused.kind === "base" && refused.path === "base", "the ankle cross requires a stationary seat with grounded feet");

    const entered = context.entry.pose.joints.find(({ bone }) => bone === "rightUpperLeg")!;
    const locked = (angle: number | null | undefined) => ({ minimum: angle ?? 0, maximum: angle ?? 0 });
    const constrained = AutoMovieMotionHumanBody.narrow(body, {
      rightUpperLeg: {
        flexion: locked(entered.flexion),
        abduction: locked(entered.abduction),
        twist: locked(entered.twist),
      },
    });
    const rejected = AutoMovieMotionHumanReach.leg({ ...context, body: constrained }, options);
    assert.equal(rejected.value, null);
    const unreachable = readMotionFinding(rejected);
    assert.ok(unreachable.kind === "reach" && unreachable.path === "target", "a hip locked at its entered angles cannot admit the crossing");
    assert.equal(unreachable.location?.filmTime, context.offset + contact);
  });
});

/**
 * A rectangular rigid collar passes a stationary head from above.
 *
 * Scenarios:
 * 1. The displayed carrying hand keeps its material grip over the pass. The
 *    collar moves along the neck axis and transfers to the neck at release.
 * 2. A width smaller than the displayed head refuses at preparation.
 * 3. A collider inside an otherwise adequate aperture blocks the pass.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Names the axial course, grip and wear windows, and the opening and sweep refusals.
 * @evidence contracts/development/testing.md#behavioral-verification Uses the public Reach command, its prop course and the displayed wrist on that same course.
 * @evidence contracts/development/testing.md#independent-expectations The neck centre is midway between the displayed throat and nape, and the material handle point is fixed in the prop frame.
 */
describe("reach closed collar", () => {
  function fixture(frame: IAutoMovieRigidTransform): IAutoMovieMotionHumanProp {
    const width: number = 0.34;
    const height: number = 0.32;
    const rim: number = 0.008;
    const hold: IAutoMovieAffordance = {
      id: "hold",
      kind: "handle",
      extent: null,
      grip: "power",
      symmetry: "round",
      aperture: 0.026,
      length: 0.10,
      frame: AutoMovieArchetypeFrame.facing(
        { x: -0.207, y: 0.058, z: 0.025 },
        { x: -1, y: 0.25, z: 0 },
        { x: 0, y: -0.35, z: -1 },
      ),
    };
    const opening: IAutoMovieAffordance = {
      id: "collar",
      kind: "aperture",
      extent: null,
      width,
      height,
      frame: {
        translation: { x: 0, y: 0, z: height / 2 },
        rotation: AutoMovieEngineQuaternion.prepareAxisAngle({ x: 1, y: 0, z: 0 })(
          -90,
        ),
        scale: { x: 1, y: 1, z: 1 },
      },
    };
    const shapes: IAutoMoviePhysicalShape[] = [
      {
        id: "bar",
        kind: "capsule",
        material: "plastic",
        radius: 0.013,
        halfLength: 0.05,
        transform: {
          position: hold.frame.translation,
          rotation: AutoMovieEngineMath.rotationBetween(
            { x: 0, y: 1, z: 0 },
            AutoMovieArchetypeFrame.axis(hold.frame, "x"),
          ),
        },
      },
    ];
    for (const sign of [-1, 1]) {
      shapes.push(
        box(
          `edge${sign}`,
          { x: sign * (width / 2 + rim), y: 0, z: 0 },
          { x: rim, y: rim, z: height / 2 + 2 * rim },
        ),
        box(
          `end${sign}`,
          { x: 0, y: 0, z: sign * (height / 2 + rim) },
          { x: width / 2, y: rim, z: rim },
        ),
      );
    }
    return {
      subject: "collar",
      frame,
      shapes,
      points: {},
      affordances: [hold, opening],
    };
  }

  function box(id: string, position: IAutoMovieVector3, halfExtents: IAutoMovieVector3): IAutoMoviePhysicalShape {
    return {
      id,
      kind: "box",
      material: "plastic",
      halfExtents,
      transform: { ...ORIGIN, position },
    };
  }

  function at(context: IAutoMovieMotionHumanActionContext, site: string): IAutoMovieRigidTransform {
    return requireMotionValue(AutoMovieMotionHumanFrame.prepareAt(context, { target: { type: "site", site } })(
      0,
    ));
  }

  function sample(frame: IAutoMovieRigidTransform): IAutoMovieMotionFrameSample {
    return {
      transform: frame,
      velocity: ORIGIN.position,
      angularVelocity: ORIGIN.position,
      acceleration: ORIGIN.position,
    };
  }

  function point(curve: IAutoMovieMotionHumanPreparedCurve, time: number): IAutoMovieVector3 {
    let segment: number = 0;
    while (segment + 1 < curve.times.length - 1 && time >= curve.times[segment + 1]!)
      ++segment;
    const elapsed: number = Math.min(time, curve.times[segment + 1]!) - curve.times[segment]!;
    function axis(channel: number): number {
      const stride: number = curve.degree + 1;
      const start: number = (segment * 3 + channel) * stride;
      let sum: number = 0;
      for (let power: number = curve.degree; power >= 0; --power)
        sum = sum * elapsed + curve.coefficients[start + power]!;
      return sum;
    }
    return { x: axis(0), y: axis(1), z: axis(2) };
  }

  test("A rectangular rigid collar passes a stationary head from above", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const rest: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
    );
    const neck: IAutoMovieVector3 = AutoMovieEngineVector3.prepareLerp(
      at(rest, "nape").position, at(rest, "throat").position,
    )(0.5);
    const up: IAutoMovieVector3 = AutoMovieEngineVector3.normalize(
      AutoMovieEngineVector3.subtract(at(rest, "crown").position, neck),
    );
    const rotation: IAutoMovieRigidTransform["rotation"] =
      AutoMovieEngineMath.rotationBetween({ x: 0, y: 1, z: 0 }, up);
    const collar: IAutoMovieMotionHumanProp = fixture({
      position: AutoMovieEngineVector3.addScaled(
        at(rest, "crown").position,
        up,
        0.066,
      ),
      rotation,
    });
    const raw: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
      {
        props: [collar],
        posture: rest.entry.posture,
        offset: 4,
      },
    );
    const stand: NonNullable<ReturnType<typeof AutoMovieMotionHumanPhases.of<never>>["value"]> = requireMotionValue(AutoMovieMotionHumanPhases.of(raw, { approach: 1, release: 0 }));
    const place: IAutoMovieMotionHumanPreparedPart = requireMotionValue(AutoMovieMotionHumanCustody.share(
      raw,
      {
        phases: stand,
        prop: collar.subject,
        frame: { type: "world", transform: ORIGIN },
        holders: [{ side: "right", site: "hold", start: "start" }],
        path: [{ time: "start", pose: collar.frame }],
      },
    ));
    const entry: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(
      raw,
      {
        phases: stand,
        base: AutoMovieMotionHumanBase.entered(raw, { phases: stand }),
        parts: [place],
      },
    ));
    const poseAt: ReturnType<typeof AutoMovieMotionHumanEvaluator.prepareRead> =
      AutoMovieMotionHumanEvaluator.prepareRead(body, entry);
    const start: IAutoMovieMotionHumanPosture = poseAt(
      0,
      entry.inputs.map(() => sample(collar.frame)),
      undefined,
      raw.entry.posture,
    );
    const context: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
      {
        posture: start,
        props: [collar],
        holds: { right: collar.subject },
        offset: 4,
      },
    );
    const request = {
      garment: collar.subject,
      limb: "head",
      opening: "collar",
      held: { hand: "right", site: "hold" },
    } as const;
    const measured = requireMotionValue(AutoMovieMotionHumanReach.measureThread(context, request));
    assert.ok(
      0 < measured.opening && measured.opening < measured.clear && measured.clear < measured.end,
    );
    const phases: IAutoMovieMotionHumanPhases<"start" | "end" | "approach" | "opening" | "clear"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
      phases: [
        { name: "approach", length: 1, fixed: true, event: false },
        { name: "opening", length: 1, fixed: true, event: false },
        { name: "clear", length: 1, fixed: true, event: false },
      ],
    }));
    const part: IAutoMovieMotionHumanPreparedPart = requireMotionValue(AutoMovieMotionHumanReach.thread(
      context,
      {
        ...request,
        phases,
        times: { opening: "opening", clear: "clear" },
      },
    ));
    assert.deepEqual(part.events, [
      { name: "collarOpening", time: 1 },
      { name: "collarClear", time: 2 },
      { name: "collarWorn", time: 3 },
    ]);
    assert.deepEqual(part.wears, [
      { prop: collar.subject, bone: "neck", start: 1 },
    ]);
    const motion: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(
      context,
      {
        phases,
        base: AutoMovieMotionHumanBase.entered(context, { phases }),
        parts: [part],
      },
    ));
    const course = motion.tracks.find((track) => track.type === "prop");
    assert.ok(course);
    const read = AutoMovieMotionHumanEvaluator.prepareRead(body, motion);
    const display = AutoMovieMotionHumanPosture.prepareDisplay(
      body,
      context.entry.pose,
    );
    const grip = requireMotionValue(requireMotionValue(AutoMovieMotionHumanGrip.prepareAt(context, {
      side: "right", target: { type: "site", entity: collar.subject, site: "hold" },
    }))(0));
    const hold: IAutoMovieAffordance = collar.affordances!.find(
      ({ id }) => id === "hold",
    )!;
    const bones = body.poseResolution.prepareBones(["rightHand"]);
    const crownKey: IAutoMovieVector3 = point(course.position, 1);
    for (const t of [1.5, 2.5, 1, 1.5]) {
      const position: IAutoMovieVector3 = point(course.position, t);
      const frame: IAutoMovieRigidTransform = { position, rotation };
      const expected: IAutoMovieVector3 = t >= 2
        ? neck
        : t === 1
          ? crownKey
          : AutoMovieEngineVector3.prepareLerp(crownKey, neck)(0.5);
      assert.ok(vclose(position, expected, 1e-9));
      const posture: IAutoMovieMotionHumanPosture = read(
        t,
        motion.inputs.map(() => sample(frame)),
        undefined,
        context.entry.posture,
      );
      const wrist = bones.map(
        display(posture),
      )[AutoMovieEngineBoneIndex.rightHand]!;
      const pad: IAutoMovieVector3 = AutoMovieEngineRigidTransform.preparePoint(
        AutoMovieEngineRigidTransform.bone(wrist),
      )(grip.goal.contact!);
      const mark: IAutoMovieVector3 = AutoMovieEngineRigidTransform.preparePoint(frame)(
        hold.frame.translation,
      );
      assert.ok(vclose(pad, mark, AutoMovieEngineFilmTolerance.SITE));
    }
    const tooNarrow: IAutoMovieMotionHumanProp = {
      ...collar,
      affordances: collar.affordances!.map((site) =>
        site.id === "collar" ? { ...site, width: 0.08 } : site,
      ),
    };
    const narrow: IAutoMovieMotionHumanActionContext = {
      ...context,
      prop: () => ({ prop: tooNarrow, frame: () => collar.frame }),
    };
    const refusal = readMotionFinding(
      AutoMovieMotionHumanReach.measureThread(narrow, request),
    );
    assert.equal(refusal.kind, "reach");
    assert.equal(refusal.path, "opening");

    const blocked: IAutoMovieMotionHumanProp = {
      ...collar,
      shapes: [
        ...collar.shapes!,
        box("obstruction", ORIGIN.position, { x: 0.03, y: 0.03, z: 0.03 }),
      ],
    };
    const obstructed: IAutoMovieMotionHumanActionContext = {
      ...context,
      prop: () => ({ prop: blocked, frame: () => collar.frame }),
    };
    const collision = readMotionFinding(
      AutoMovieMotionHumanReach.thread(obstructed, {
        ...request,
        phases,
        times: { opening: "opening", clear: "clear" },
      }),
    );
    assert.equal(collision.kind, "reach");
    assert.equal(collision.path, "reach");
    assert.equal(collision.value, collar.subject);
  });
});

/**
 * An arm goal's elbow follows its rule.
 *
 * On a trained m-average performer standing facing +Z, the right palm sent
 * to a world point 0.45 m ahead of the right shoulder at its height, laid
 * flat as a frame:
 *
 * 1. With no elbow, and with `strain`, the goal leaves the elbow to its least
 *    strain (`elbow: "strain"`).
 * 2. With `level`, the elbow is placed (`elbow: "placed"`) at the shoulder's
 *    height: a wrist at shoulder height leaves the elbow a circle about the
 *    level shoulder-to-wrist line, which crosses the shoulder's height.
 * 3. With `forearmLevel`, the elbow is placed at the wrist's height, which
 *    here is the shoulder's too.
 * 4. A leg's knee given a rule is refused with `parameter` on `knee`.
 *
 * @evidence contracts/development/common.md#meaningful-documentation The scenarios name each rule and the knee's refusal.
 * @evidence contracts/development/testing.md#behavioral-verification Reads the limb goals the reach trajectory builds for each rule.
 * @evidence contracts/development/testing.md#independent-expectations The level places are fixed by the circle's geometry for a wrist at the shoulder's height.
 */
describe("reach elbow", () => {
  test("An arm goal's elbow follows its rule", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const context: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
    );
    const demand = body.poseResolution.prepareBones([
      "rightUpperArm",
      "rightLowerArm",
      "rightHand",
    ]);
    const shoulder = demand.map(
      context.entry.pose,
    )[AutoMovieEngineBoneIndex.rightUpperArm]!.worldPosition;
    const phases: NonNullable<ReturnType<typeof AutoMovieMotionHumanPhases.of<never>>["value"]> = requireMotionValue(AutoMovieMotionHumanPhases.of(context, {
      approach: 1,
      hold: 0.5,
      release: 1,
    }));
    const base = AutoMovieMotionHumanBase.entered(context, { phases });
    const display = AutoMovieMotionHumanPosture.prepareDisplay(body);
    const rotation = AutoMovieEngineQuaternion.identity();
    function atContact(elbow?: IAutoMovieMotionHumanReach.IElbow) {
      const part: IAutoMovieMotionHumanPreparedPart = requireMotionValue(AutoMovieMotionHumanReach.arm(context, {
        phases,
        side: "right",
        stages: [
          {
            type: "goal",
            start: "contact",
            end: "release",
            touch: true,
            goal: {
              effector: { type: "hand", side: "right", surface: "wrist" },
              target: {
                type: "world",
                transform: {
                  position: { ...shoulder, z: shoulder.z + 0.45 },
                  rotation,
                },
              },
              align: "frame",
            },
          },
        ],
        ...(elbow === undefined ? {} : { elbow }),
      }));
      const motion: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
        phases,
        base,
        parts: [part],
      }));
      const read = AutoMovieMotionHumanEvaluator.prepareRead(body, motion);
      const bones = demand.map(
        display(
          read(phases.time("contact"), [], undefined, context.entry.posture),
        ),
      );
      return {
        elbow: bones[AutoMovieEngineBoneIndex.rightLowerArm]!.worldPosition,
        wrist: bones[AutoMovieEngineBoneIndex.rightHand]!.worldPosition,
        shoulder: bones[AutoMovieEngineBoneIndex.rightUpperArm]!.worldPosition,
      };
    }
    assert.ok(vclose(atContact().elbow, atContact({ type: "strain" }).elbow, 1e-9), "the default and least-strain elbow coincide");
    const level = atContact({ type: "level" });
    assert.ok(Math.abs(level.elbow.y - level.shoulder.y) < 1e-3, "level places the elbow at the shoulder's height");
    const forearm = atContact({ type: "forearmLevel" });
    assert.ok(Math.abs(forearm.elbow.y - forearm.wrist.y) < 1e-3, "forearmLevel places the elbow at the wrist's height");
    const refused: ReturnType<typeof readMotionFinding> = readMotionFinding(
      AutoMovieMotionHumanReach.leg(context, {
        phases,
        side: "right",
        knee: { type: "level" },
        stages: [
          {
            type: "goal",
            start: "contact",
            goal: {
              effector: { type: "foot", side: "right" },
              target: {
                type: "world",
                transform: {
                  position: { x: shoulder.x, y: 0.3, z: 0.4 },
                  rotation,
                },
              },
            },
          },
        ],
      }),
    );
    assert.ok(refused.kind === "parameter" && refused.axis === "knee", "a knee given an elbow rule is refused");
  });
});

/**
 * A raised knee goal hangs its shank at the stated fold.
 *
 * Scenarios:
 * 1. A knee goal a thigh ahead of the hip and level with it, with a fold of
 *    90 degrees and no pole, shows the knee on its goal and the ankle a shank
 *    plumb below it.
 * 2. A fold past the knee's flexion range is refused with `parameter` on
 *    `fold`.
 * 3. A fold on a leg that moves only its foot is refused with `parameter` on
 *    `fold`.
 *
 * @evidence contracts/development/common.md#meaningful-documentation The scenarios name the hanging shank and both refusals.
 * @evidence contracts/development/testing.md#behavioral-verification Reads the displayed knee and ankle through the public evaluator.
 * @evidence contracts/development/testing.md#independent-expectations A level thigh's right-angle fold hangs the shank plumb, a shank's length below the knee goal.
 */
describe("reach leg fold", () => {
  test("A check's raised knee hangs its shank", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const context: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
    );
    const demand = body.poseResolution.prepareBones([
      "rightUpperLeg",
      "rightLowerLeg",
      "rightFoot",
    ]);
    const hip: IAutoMovieVector3 = demand.map(
      context.entry.pose,
    )[AutoMovieEngineBoneIndex.rightUpperLeg]!.worldPosition;
    const phases: NonNullable<ReturnType<typeof AutoMovieMotionHumanPhases.of<never>>["value"]> = requireMotionValue(AutoMovieMotionHumanPhases.of(context, {
      approach: 1,
      hold: 0.5,
      release: 1,
    }));
    const base = AutoMovieMotionHumanBase.entered(context, { phases });
    const display = AutoMovieMotionHumanPosture.prepareDisplay(body);
    const knee: IAutoMovieVector3 = { ...hip, z: hip.z + body.measure.thigh };
    const part: IAutoMovieMotionHumanPreparedPart = requireMotionValue(AutoMovieMotionHumanReach.leg(context, {
      phases,
      side: "right",
      fold: 90,
      stages: [
        {
          type: "goal",
          start: "contact",
          end: "release",
          goal: {
            effector: { type: "knee", side: "right" },
            target: {
              type: "world",
              transform: { position: knee, rotation: IDENTITY },
            },
          },
        },
      ],
    }));
    const motion: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
      phases,
      base,
      parts: [part],
    }));
    const read = AutoMovieMotionHumanEvaluator.prepareRead(body, motion);
    const raised: IAutoMovieMotionHumanPosture =
      read(phases.time("contact"), [], undefined, context.entry.posture);
    const bones: IAutoMovieResolvedBones = demand.map(display(raised));
    const shown: IAutoMovieVector3 =
      bones[AutoMovieEngineBoneIndex.rightLowerLeg]!.worldPosition;
    const ankle: IAutoMovieVector3 =
      bones[AutoMovieEngineBoneIndex.rightFoot]!.worldPosition;
    const limit: number = AutoMovieEngineFilmTolerance.SITE;
    const gap: number = AutoMovieEngineVector3.distance(shown, knee);
    assert.ok(
      gap <= limit,
      `the knee stands on its goal (gap ${gap} m, limit ${limit} m): ${JSON.stringify({
        hip, knee, shown, ankle, shank: body.measure.shank, goal: raised.limbs.rightLeg,
      })}`,
    );
    const hung: number = AutoMovieEngineVector3.distance(ankle, {
      ...knee,
      y: knee.y - body.measure.shank,
    });
    assert.ok(hung <= limit, `the ankle hangs a shank plumb below the knee (gap ${hung} m, limit ${limit} m)`);

    const flexion: number =
      AutoMovieMotionHumanLimits.of(context).joints.rightLowerLeg!.flexion!.maximum;
    const past: ReturnType<typeof readMotionFinding> = readMotionFinding(
      AutoMovieMotionHumanReach.leg(context, {
        phases,
        side: "right",
        fold: flexion + 1,
        stages: [
          {
            type: "goal",
            start: "contact",
            goal: {
              effector: { type: "knee", side: "right" },
              target: {
                type: "world",
                transform: { position: knee, rotation: IDENTITY },
              },
            },
          },
        ],
      }),
    );
    assert.ok(past.kind === "parameter" && past.axis === "fold", "a fold past the knee's range is refused");
    const footOnly: ReturnType<typeof readMotionFinding> = readMotionFinding(
      AutoMovieMotionHumanReach.leg(context, {
        phases,
        side: "right",
        fold: 90,
        stages: [
          {
            type: "goal",
            start: "contact",
            goal: {
              effector: { type: "foot", side: "right" },
              target: {
                type: "world",
                transform: {
                  position: { x: hip.x, y: 0.3, z: 0.4 },
                  rotation: IDENTITY,
                },
              },
            },
          },
        ],
      }),
    );
    assert.ok(footOnly.kind === "parameter" && footOnly.axis === "fold", "a fold with no knee or shin stage is refused");
  });
});

/** Exercise hand and held-prop reaches and their public input refusals. */
describe("reach face", () => {
  const ARRIVE: number = 2;

  const LEAVE: number = 4;

  const UP: IAutoMovieVector3 = { x: 0, y: 1, z: 0 };

  /**
   * Display the hand's anatomical contact at the face on the authored clock.
   *
   * Scenarios:
   * 1. The index tip touches the nose and the opposite palm covers a cheek.
   * 2. A wipe crosses the mouth in both directions and returns to its centre.
   * 3. Omitting release leaves the palm at the face through the last active sample.
   * 4. A backwards read preserves the same wrist and head at the same second.
   */
  async function checkHandContacts(): Promise<void> {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const context: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
    );
    const phases: Phases = facePhases(context);
    const cases: readonly IHandCase[] = [
      {
        contact: "touch",
        region: "nose",
        side: "right",
        surface: "indexTipRight",
      },
      { contact: "cover", region: "cheekLeft", side: "left", surface: "palmLeft" },
      { contact: "wipe", region: "mouth", side: "right", surface: "palmRight" },
    ];
    for (const { surface, ...act } of cases) {
      const part: IAutoMovieMotionHumanPreparedPart = requireMotionValue(AutoMovieMotionHumanReach.face(
        context,
        {
          ...act,
          phases,
          start: "arrive",
          ...(act.contact === "cover" ? {} : { end: "leave" as const }),
        },
      ));
      const shown: Display = prepareShown(context, phases, part);
      const bearing = part.contacts.find(
        (window) => window.part === `${act.side}Hand`,
      );
      const finish: number = act.contact === "cover" ? phases.end : LEAVE;
      assert.ok(bearing !== undefined &&
          nclose(bearing.start * phases.end, ARRIVE) &&
          nclose(bearing.end * phases.end, finish) &&
          bearing.support.kind === "person" &&
          "region" in bearing.support &&
          bearing.support.region === act.region &&
          part.events.some((event) => event.name === "arrive" && nclose(event.time, ARRIVE)), `${act.contact} records the authored window and arrival`);
      const entered: IAutoMovieResolvedBones = shown(0);
      const arrived: IAutoMovieResolvedBones = shown(ARRIVE);
      const lastActive: number = finish === phases.end ? finish - 1e-6 : finish;
      const final: IAutoMovieResolvedBones = shown(lastActive);
      assert.ok(gap(body, entered, surface, act.region) > 0.05, `${act.contact} starts away from the target`);
      for (const [sample, seconds] of [
        [arrived, ARRIVE],
        [final, lastActive],
      ] as const) {
        const error: number = act.contact === "touch"
          ? gap(body, sample, surface, act.region)
          : Math.max(
              tangentGap(body, sample, surface, act.region),
              palmGap(body, sample, surface, act.region),
            );
        assert.ok(error <= AutoMovieEngineFilmTolerance.SELF, `${act.contact} reaches the site's skin at ${seconds} s (${error} m)`);
      }
      if (act.contact === "cover")
        assert.ok(!qclose(
            bone(arrived, "head").worldRotation,
            bone(entered, "head").worldRotation,
            0.001,
          ), "the head flexes as the cover arrives");
      if (act.contact === "wipe") {
        const first: IAutoMovieResolvedBones = shown(
          ARRIVE + (LEAVE - ARRIVE) / 4,
        );
        const second: IAutoMovieResolvedBones = shown(
          LEAVE - (LEAVE - ARRIVE) / 4,
        );
        // The performer faces +Z. The one-cycle wipe is on opposite sides of the
        // mouth at its two quarter points. Its outward normal gap stays at skin.
        const a: IAutoMovieVector3 = relativeSite(
          body,
          first,
          surface,
          act.region,
        );
        const b: IAutoMovieVector3 = relativeSite(
          body,
          second,
          surface,
          act.region,
        );
        const lift: number = Math.max(
          palmGap(body, first, surface, act.region),
          palmGap(body, second, surface, act.region),
        );
        assert.ok(a.x * b.x < 0 &&
            Math.min(Math.abs(a.x), Math.abs(b.x)) > AutoMovieEngineFilmTolerance.SITE &&
            lift <= AutoMovieEngineFilmTolerance.SELF, `the two halves wipe opposite sides without lifting off the tangent plane (${lift} m)`);
      }
      const wrist = `${act.side}Hand` as const;
      shown(0);
      const replay: IAutoMovieResolvedBones = shown(ARRIVE);
      assert.ok(vclose(bone(arrived, wrist).worldPosition, bone(replay, wrist).worldPosition) &&
          qclose(bone(arrived, wrist).worldRotation, bone(replay, wrist).worldRotation) &&
          qclose(bone(arrived, "head").worldRotation, bone(replay, "head").worldRotation), `${act.contact} replays after a backward read`);
    }
  }

  /**
   * Preserve the material contact of a cup and a phone in their acquired grips.
   *
   * Scenarios:
   * 1. The lip lies on the round cup's rim at contact and while the head tips.
   * 2. The phone's off-axis screen point meets the right ear.
   * 3. Custody continues for both props, and shuffling reads preserves the pose.
   */
  async function checkHeldContacts(): Promise<void> {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const radius: number = 0.035;
    const rimHeight: number = 0.055;
    const graspAngle: number = (20 * Math.PI) / 180;
    const cupAxis: IAutoMovieVector3 = {
      x: -Math.sin(graspAngle),
      y: 0,
      z: Math.cos(graspAngle),
    };
    const cupRotation: IAutoMovieQuaternion = AutoMovieEngineQuaternion.multiply(
      AutoMovieEngineQuaternion.prepareAxisAngle(UP)(-20),
      AutoMovieEngineQuaternion.prepareAxisAngle({ x: 1, y: 0, z: 0 })(90),
    );
    const grip: IAutoMovieVector3 = body.surfaces.sockets.gripRight.point;
    const rimCentre: IAutoMovieVector3 = {
      x: grip.x,
      y: grip.y - 0.2 * body.measure.hand + radius,
      z: grip.z + 0.4 * body.measure.hand,
    };
    const cup: IAutoMovieRigidTransform = {
      position: AutoMovieEngineVector3.subtract(
        rimCentre,
        AutoMovieEngineVector3.scale(cupAxis, rimHeight),
      ),
      rotation: cupRotation,
    };
    const phone: IAutoMovieRigidTransform = {
      position: ZERO,
      rotation: IDENTITY,
    };
    const palm: IAutoMovieVector3 = body.surfaces.sockets.palmRight.point;
    const screen: IAutoMovieVector3 = {
      x: palm.x,
      y: palm.y - 0.025,
      z: palm.z + 0.006,
    };
    const fixtures: readonly IHeldCase[] = [
      {
        contact: "drink",
        region: "mouth",
        site: "lip",
        point: { x: 0, y: rimHeight, z: radius },
        normal: IDENTITY,
        carried: cup,
      },
      {
        contact: "phone",
        region: "earRight",
        site: "screen",
        point: screen,
        normal: AutoMovieEngineQuaternion.prepareAxisAngle({ x: 1, y: 0, z: 0 })(
          180,
        ),
        carried: phone,
      },
    ];
    for (const fixture of fixtures) {
      const context: IAutoMovieMotionHumanActionContext = motionActionContext(
        body,
        {},
        {
          offset: 12,
          props: [heldProp(fixture.site, fixture.point, fixture.normal)],
          holds: { right: "prop" },
          carried: { right: fixture.carried },
          ...(fixture.contact === "drink"
            ? { uses: { right: { tip: "lip", at: "mouth", line: "square" } } }
            : {}),
        },
      );
      const phases: Phases = facePhases(context);
      const part: IAutoMovieMotionHumanPreparedPart = requireMotionValue(AutoMovieMotionHumanReach.face(
        context,
        {
          phases,
          start: "arrive",
          end: "leave",
          side: "right",
          region: fixture.region,
          contact: fixture.contact,
          prop: "prop",
        },
      ));
      assert.ok(part.holds.some(
          (hold) => hold.side === "right" && hold.prop === "prop" && nclose(hold.start, 0),
        ), `${fixture.contact} keeps its acquired right-hand grip`);
      const shown: Display = prepareShown(context, phases, part);
      const arrival: IAutoMovieResolvedBones = shown(ARRIVE);
      if (fixture.contact === "drink")
        assert.ok(!qclose(
            bone(arrival, "head").worldRotation,
            bone(shown(LEAVE), "head").worldRotation,
            0.001,
          ), "the head tilts after the cup arrives");
      for (const t of [LEAVE, ARRIVE, (ARRIVE + LEAVE) / 2, ARRIVE]) {
        const bones: IAutoMovieResolvedBones = shown(t);
        const wrist: IAutoMovieResolvedBone = bone(bones, "rightHand");
        const at: IAutoMovieVector3 = site(body, bones, fixture.region);
        // Transform the target into the prop frame with the fixed entry grip.
        // The minimum distance to a circle is hypot(radial error, axial error).
        const inHand: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
          AutoMovieEngineQuaternion.inverse(wrist.worldRotation),
          AutoMovieEngineVector3.subtract(at, wrist.worldPosition),
        );
        const local: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
          AutoMovieEngineQuaternion.inverse(fixture.carried.rotation),
          AutoMovieEngineVector3.subtract(inHand, fixture.carried.position),
        );
        const distance: number = fixture.contact === "drink"
          ? Math.hypot(Math.hypot(local.x, local.z) - radius, local.y - rimHeight)
          : AutoMovieEngineVector3.distance(local, screen);
        assert.ok(distance <= AutoMovieEngineFilmTolerance.SITE, `${fixture.contact} material contact at ${t} s`);
        if (t === ARRIVE)
          assert.ok(vclose(wrist.worldPosition, bone(arrival, "rightHand").worldPosition) &&
              qclose(wrist.worldRotation, bone(arrival, "rightHand").worldRotation), `${fixture.contact} wrist replays`);
      }
    }
  }

  /**
   * Refuse inputs adjacent to supported reach and custody combinations.
   *
   * Scenarios:
   * 1. A phone to a cheek and a fingertip to the sternum refuse on region.
   * 2. Reversing the interval and collapsing a wipe refuse on end.
   * 3. An empty hand, a cup gripped for transport alone, and a held phone with
   *    a missing screen report typed affordance refusals.
   */
  async function checkRefusals(): Promise<void> {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const context: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
    );
    const phases: Phases = facePhases(context);
    const refuse = (
      overrides: Partial<IAutoMovieMotionHumanReach.IFace<Instant>>,
      input: IAutoMovieMotionHumanActionContext = context,
    ): IAutoMovieMotionError =>
      readMotionFinding(AutoMovieMotionHumanReach.face(input, {
          phases,
          start: "arrive",
          end: "leave",
          side: "right",
          region: "nose",
          contact: "touch",
          ...overrides,
        }));
    assert.deepEqual(refuse({ contact: "phone", region: "cheekRight" })?.axis, "region", "a phone needs an ear");
    assert.deepEqual(refuse({ region: "sternum" })?.axis, "region", "the sternum is below the face");
    assert.deepEqual(refuse({ end: "start" })?.axis, "end", "release before arrival");
    assert.deepEqual(refuse({ contact: "wipe", end: "arrive" })?.axis, "end", "a wipe needs positive time");
    const call = { contact: "phone", region: "earRight", prop: "prop" } as const;
    assert.deepEqual(refuse(call)?.kind, "affordance", "an empty hand cannot present a phone");

    const held: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
      {
        props: [heldProp("lip", ZERO, IDENTITY)],
        holds: { right: "prop" },
        carried: { right: { position: ZERO, rotation: IDENTITY } },
      },
    );
    assert.deepEqual(refuse({ contact: "drink", region: "mouth", prop: "prop" }, held)?.axis, "prop", "a drinking grip needs a mouth use");
    assert.deepEqual(refuse(call, held)?.axis, "point", "the phone's site must exist");
  }

  type Instant = "start" | "approach" | "arrive" | "leave" | "end";

  type Phases = IAutoMovieMotionHumanPhases<Instant>;

  type Display = (t: number) => IAutoMovieResolvedBones;

  interface IHandCase extends Pick<
    IAutoMovieMotionHumanReach.IFace<Instant>,
    "region" | "side" | "contact"
  > {
    surface: AutoMovieHumanoidRegion;
  }

  interface IHeldCase extends Pick<
    IAutoMovieMotionHumanReach.IFace<Instant>,
    "region" | "contact"
  > {
    site: string;
    point: IAutoMovieVector3;
    normal: IAutoMovieQuaternion;
    carried: IAutoMovieRigidTransform;
  }

  function facePhases(context: IAutoMovieMotionHumanActionContext): Phases {
    return requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
      phases: [
        { name: "approach", length: ARRIVE, fixed: true, event: false },
        { name: "arrive", length: LEAVE - ARRIVE, fixed: true },
        { name: "leave", length: 2, fixed: true },
      ],
    }));
  }

  function prepareShown(
    context: IAutoMovieMotionHumanActionContext,
    phases: Phases,
    part: IAutoMovieMotionHumanPreparedPart,
  ): Display {
    const { body, entry } = context;
    const motion: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
      phases,
      base: preparedMotion.part(),
      parts: [part],
    }));
    const read = AutoMovieMotionHumanEvaluator.prepareRead(body, motion);
    const pose = AutoMovieMotionHumanPosture.prepareDisplay(body);
    return (t: number): IAutoMovieResolvedBones => {
      const posture: IAutoMovieMotionHumanPosture = read(
        t,
        [],
        undefined,
        entry.posture,
      );
      return body.poseResolution.resolveMap(pose(posture));
    };
  }

  function bone(
    bones: IAutoMovieResolvedBones,
    name: keyof typeof AutoMovieEngineBoneIndex,
  ): IAutoMovieResolvedBone {
    return bones[AutoMovieEngineBoneIndex[name]]!;
  }

  function site(
    body: IAutoMovieMotionHumanBody,
    bones: IAutoMovieResolvedBones,
    region: AutoMovieHumanoidRegion,
  ): IAutoMovieVector3 {
    const frame = body.surfaces.regions[region];
    const at: IAutoMovieResolvedBone = bone(bones, frame.bone);
    return AutoMovieEngineVector3.add(
      at.worldPosition,
      AutoMovieEngineQuaternion.rotateVector(at.worldRotation, frame.point),
    );
  }

  function relativeSite(
    body: IAutoMovieMotionHumanBody,
    bones: IAutoMovieResolvedBones,
    hand: AutoMovieHumanoidRegion,
    face: AutoMovieHumanoidRegion,
  ): IAutoMovieVector3 {
    return AutoMovieEngineVector3.subtract(
      site(body, bones, hand),
      site(body, bones, face),
    );
  }

  function gap(
    body: IAutoMovieMotionHumanBody,
    bones: IAutoMovieResolvedBones,
    hand: AutoMovieHumanoidRegion,
    face: AutoMovieHumanoidRegion,
  ): number {
    return AutoMovieEngineVector3.length(relativeSite(body, bones, hand, face));
  }

  /** Compare the nominal effector and the target only along the face tangent. */
  function tangentGap(
    body: IAutoMovieMotionHumanBody,
    bones: IAutoMovieResolvedBones,
    hand: AutoMovieHumanoidRegion,
    face: AutoMovieHumanoidRegion,
  ): number {
    return AutoMovieEngineVector3.length(tangentOffset(body, bones, hand, face));
  }

  /** Read the physical palm at the effector's projection on the target plane. */
  function palmGap(
    body: IAutoMovieMotionHumanBody,
    bones: IAutoMovieResolvedBones,
    hand: AutoMovieHumanoidRegion,
    face: AutoMovieHumanoidRegion,
  ): number {
    const name = body.surfaces.regions[hand].bone;
    const wrist: IAutoMovieResolvedBone = bone(bones, name);
    const place = AutoMovieEngineRigidTransform.prepareCompose({
      position: wrist.worldPosition,
      rotation: wrist.worldRotation,
    });
    const point: IAutoMovieVector3 = AutoMovieEngineVector3.add(
      site(body, bones, face),
      tangentOffset(body, bones, hand, face),
    );
    let distance: number = Infinity;
    for (const segment of body.colliders.segments) {
      if (segment.bone !== name) continue;
      const pose: IAutoMovieRigidTransform = place({
        position: segment.offset,
        rotation: segment.rotation,
      });
      for (const shape of segment.shapes)
        distance = Math.min(
          distance,
          AutoMovieEnginePhysics.preparePhysicalShapeSegmentDistance(shape)(pose)(point, point),
        );
    }
    return Math.abs(distance);
  }

  /** The measured displacement along the face, independent of collider depth. */
  function tangentOffset(
    body: IAutoMovieMotionHumanBody,
    bones: IAutoMovieResolvedBones,
    hand: AutoMovieHumanoidRegion,
    face: AutoMovieHumanoidRegion,
  ): IAutoMovieVector3 {
    const frame = body.surfaces.regions[face];
    const axis: IAutoMovieVector3 = AutoMovieEngineVector3.normalize(
      AutoMovieEngineQuaternion.rotateVector(
        bone(bones, frame.bone).worldRotation,
        frame.normal,
      ),
    );
    const gap: IAutoMovieVector3 = relativeSite(body, bones, hand, face);
    return AutoMovieEngineVector3.subtract(
      gap,
      AutoMovieEngineVector3.scale(axis, AutoMovieEngineVector3.dot(gap, axis)),
    );
  }

  function heldProp(
    id: string,
    translation: IAutoMovieVector3,
    rotation: IAutoMovieQuaternion,
  ): IAutoMovieMotionHumanProp {
    return {
      subject: "prop",
      frame: { position: ZERO, rotation: IDENTITY },
      points: {},
      affordances: [testAffordance(id, "surface", translation, rotation)],
    };
  }

  test("Exercise hand and held-prop reaches and their public input refusals", async () => {
    await checkHandContacts();
    await checkHeldContacts();
    await checkRefusals();
  });
});

/**
 * An arm's `keep` holds its whole trajectory out of a kept partner: the
 * planner lays the partner's segments on every goal it plans and keeps the
 * arm the kept clearance out of them, past them by no more than the skin its
 * trajectory admits (`AutoMovieEngineFilmTolerance.SELF`).
 *
 * A right hand reaches a point half a metre ahead of the shoulder and a hand
 * span below it, while a second standing performer stands 0.3 m to the right
 * of the shoulder and 0.3 m ahead, in the arm's straight path:
 *
 * 1. Without `keep`, the arm passes through the partner: its least distance
 *    over the act is below 0.
 * 2. With `keep` on the partner and a clearance of 0.05 m, the arm's least
 *    distance to the partner, sampled at 30 Hz over the whole act, is at least
 *    the clearance less the admitted skin, less the probes' spacing (`PROBE`).
 * 3. The kept arm still arrives: its palm at the contact lies within 2 cm of
 *    the plain arm's (the planner's 1 cm on each), so the keep changes the
 *    route, not the reach.
 *
 * @evidence contracts/development/common.md#meaningful-documentation The scenarios name the crossing without keep, the clearance with it and the unchanged arrival.
 * @evidence contracts/development/testing.md#behavioral-verification Plans both arms through Reach.arm and Authoring.act and measures the planned postures with Clearance.query.
 * @evidence contracts/development/testing.md#independent-expectations The bound is the stated clearance less the audit's skin, read from their owners, not a recorded distance.
 */
describe("reach keep", () => {
  /*
   * How near two arrivals at one goal lie, metres: the 1 cm the planner holds a
   * goal to, twice, one per plan.
   */
  const ARRIVAL: number = 0.02;

  /*
   * The arm's bones measured against the partner.
   */
  const ARM: readonly AutoMovieHumanoidBone[] = [
    "rightUpperArm",
    "rightLowerArm",
    "rightHand",
  ];

  /*
   * The kept clearance, metres.
   */
  const CLEARANCE: number = 0.05;

  /*
   * How much nearer the exact convex distance may read than the planner's
   * probes, metres: the planner reads the arm by surface probes, so the exact
   * distance between two probes may lie up to their sag nearer, under 5 mm on
   * the arm's capsules.
   */
  const PROBE: number = 0.005;

  test("An arm's `keep` holds its whole trajectory out of a kept partner: the planner lays the partner's segments on every goal it plans and keeps the arm the kept clearance out of them, past them by no more than the skin its trajectory admits (`AutoMovieEngineFilmTolerance.SELF`)", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const stand = prepareStandPosture(body);
    const rest = stand({ x: 0, y: 0, z: 0 }, 0);
    const restPose = motionActionContext(body, {}, { posture: rest }).entry.pose;
    const shoulder = body.poseResolution.prepareBones(["rightUpperArm"])
      .map(restPose)[AutoMovieEngineBoneIndex.rightUpperArm]!.worldPosition;
    const partner = stand({ x: shoulder.x - 0.3, y: 0, z: 0.3 }, 0);
    const target: IAutoMovieMotionFrameTarget = {
      type: "world",
      transform: {
        position: { x: shoulder.x, y: shoulder.y - 0.15, z: shoulder.z + 0.5 },
        rotation: AutoMovieEngineQuaternion.identity(),
      },
    };
    const context: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
      {
        posture: rest,
        partners: [
          {
            subject: "b",
            body,
            plan: { end: 2, events: [], contacts: [], posture: () => partner },
          },
        ],
      },
    );
    const phases: IAutoMovieMotionHumanPhases = requireMotionValue(AutoMovieMotionHumanPhases.of(
      context,
      { approach: 0.8, hold: 0.4 },
    ));
    const arm: IAutoMovieMotionHumanReach.IArm<string> = {
      phases,
      side: "right",
      stages: [
        {
          type: "goal",
          goal: { effector: { type: "hand", side: "right" }, target },
          start: "contact",
          end: "end",
        },
      ],
      start: "start",
    };
    type ReadPosture = (time: number) => IAutoMovieMotionHumanPosture;
    function planned(
      props: IAutoMovieMotionHumanReach.IArm<string>,
    ): ReadPosture {
      const motion: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
        phases,
        base: AutoMovieMotionHumanBase.entered(context, { phases }),
        parts: [requireMotionValue(AutoMovieMotionHumanReach.arm(context, props))],
      }));
      const read = AutoMovieMotionHumanEvaluator.prepareRead(body, motion);
      return (time) => read(time, [], undefined, rest);
    }
    const query = AutoMovieMotionHumanClearance.prepareQuery(context, {
      parts: ARM,
      subjects: [{ type: "performer", subject: "b" }],
    });
    function least(plan: ReadPosture): number {
      let out: number = Infinity;
      const frames: number = Math.round(phases.end * 30);
      for (let k: number = 0; k <= frames; ++k) {
        const seconds: number = (k * phases.end) / frames;
        for (const distance of requireMotionValue(query(plan(seconds), seconds)))
          out = Math.min(out, distance.distance);
      }
      return out;
    }
    const plain: ReadPosture = planned(arm);
    const kept: ReadPosture = planned({
      ...arm,
      keep: {
        subjects: [{ type: "performer", subject: "b" }],
        clearance: CLEARANCE,
      },
    });
    assert.ok(least(plain) < 0, "without keep the arm passes through the partner");
    assert.ok(least(kept) >= CLEARANCE - AutoMovieEngineFilmTolerance.SELF - PROBE, "with keep the arm stays the clearance out of the partner, less the admitted skin");
    const contact: number = phases.time("contact");
    const hand = prepareFrameRead(body, "right", "palm", "relaxed");
    const display = AutoMovieMotionHumanPosture.prepareDisplay(body);
    const demand = body.poseResolution.prepareBones(hand.requiredBones());
    const palm = (plan: ReadPosture): IAutoMovieVector3 =>
      hand.read(demand.map(display(plan(contact)))).point;
    assert.ok(AutoMovieEngineVector3.distance(palm(plain), palm(kept)) < ARRIVAL, "the kept arm's palm arrives where the plain arm's does at the contact");
  });
});

/**
 * A level leg-reach correction moves only as far as the target needs.
 *
 * Scenarios:
 * 1. A target past the right leg's horizontal range moves the root forward
 *    by the excess reach and keeps the opposite ankle at its entry plant.
 * 2. The root returns to its entered place by the explicit return instant.
 * 3. A knee placed at a reachable point leaves the supporting ankle planted.
 */
describe("reach leg shift", () => {
  test("A level leg-reach correction moves only as far as the target needs", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const context: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
    );
    const phases: NonNullable<ReturnType<typeof AutoMovieMotionHumanPhases.of<never>>["value"]> = requireMotionValue(AutoMovieMotionHumanPhases.of(context, {
      approach: 1,
      hold: 0.5,
      release: 1,
    }));
    const bones: IAutoMovieResolvedBones = body.poseResolution.resolveMap(
      context.entry.pose,
    );
    const hip: IAutoMovieVector3 = bones[AutoMovieEngineBoneIndex.rightUpperLeg]!.worldPosition;
    const { left, right }: typeof context.entry.feet = context.entry.feet;
    const reach: number = body.measure.thigh + body.measure.shank;
    const height: number = right.ankle.y + 0.12;
    const span: number = Math.sqrt(reach ** 2 - (hip.y - height) ** 2);
    const extra: number = 0.04;
    const ankle: IAutoMovieVector3 = {
      ...hip,
      y: height,
      z: hip.z + span + extra,
    };
    const sole = body.surfaces.sockets.soleRight;
    const up: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
      right.rotation,
      sole.normal,
    );
    const forward: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
      right.rotation,
      sole.forward ?? { x: 0, y: 0, z: 1 },
    );
    const across: IAutoMovieVector3 = AutoMovieEngineVector3.normalize(
      AutoMovieEngineVector3.cross(up, forward),
    );
    const rotation: IAutoMovieQuaternion = AutoMovieEngineMath.quaternionFromBasis(
      across,
      up,
      AutoMovieEngineVector3.cross(across, up),
    );
    const base: IAutoMovieMotionHumanPreparedPart = AutoMovieMotionHumanBase.entered(
      context,
      { phases },
    );
    const part: IAutoMovieMotionHumanPreparedPart = requireMotionValue(AutoMovieMotionHumanReach.leg(
      context,
      {
        phases,
        side: "right",
        shift: true,
        stages: [
          {
            type: "goal",
            start: "contact",
            end: "release",
            touch: true,
            goal: {
              effector: { type: "foot", side: "right", point: "sole" },
              align: "frame",
              target: {
                type: "world",
                transform: {
                  position: AutoMovieEngineVector3.add(
                    ankle,
                    AutoMovieEngineQuaternion.rotateVector(
                      right.rotation,
                      sole.point,
                    ),
                  ),
                  rotation,
                },
              },
            },
          },
        ],
        back: "end",
      },
    ));
    const motion: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(
      context,
      { phases, base, parts: [part] },
    ));
    const read = AutoMovieMotionHumanEvaluator.prepareRead(body, motion);
    const display = AutoMovieMotionHumanPosture.prepareDisplay(body);
    const contact: IAutoMovieMotionHumanPosture = read(
      phases.time("contact"),
      [],
      undefined,
      context.entry.posture,
    );
    const displayed: IAutoMovieResolvedBones = body.poseResolution.resolveMap(
      display(contact),
    );
    const tolerance: number = 2 * AutoMovieEngineFilmTolerance.REFINEMENT;
    assert.ok(vclose(
        contact.root,
        { ...context.entry.posture.root, z: context.entry.posture.root.z + extra },
        tolerance,
      ), "the root shifts by the horizontal reach excess");
    assert.ok(vclose(
        displayed[AutoMovieEngineBoneIndex.leftFoot]!.worldPosition,
        left.ankle,
        tolerance,
      ), "the opposite ankle keeps its original plant");
    assert.ok(motion.contacts.some(({ part, kind, start, end }) =>
        part === "leftFoot" && kind === "plant" && start === 0 && end === 1,
      ), "the prepared course retains the opposite plant window");
    assert.ok(vclose(
        displayed[AutoMovieEngineBoneIndex.rightFoot]!.worldPosition,
        ankle,
        tolerance,
      ), "the reaching ankle arrives at the goal");
    const returned: IAutoMovieMotionHumanPosture = read(
      AutoMovieEngineMath.adjacentFloat64(phases.end, false),
      [],
      undefined,
      context.entry.posture,
    );
    assert.ok(nclose(returned.root.z, context.entry.posture.root.z, tolerance), "the explicit return restores the entered root");

    const knee: IAutoMovieVector3 = {
      ...hip,
      y: hip.y - body.measure.thigh * Math.cos(Math.PI / 6),
      z: hip.z + body.measure.thigh * Math.sin(Math.PI / 6),
    };
    const folded: IAutoMovieMotionHumanPreparedPart = requireMotionValue(AutoMovieMotionHumanReach.leg(context, {
      phases,
      side: "right",
      stages: [
        {
          type: "goal",
          start: "contact",
          end: "release",
          touch: true,
          goal: {
            effector: { type: "knee", side: "right" },
            target: {
              type: "world",
              transform: {
                position: knee,
                rotation: AutoMovieEngineQuaternion.identity(),
              },
            },
          },
        },
      ],
      back: "end",
    }));
    const foldedMotion: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
      phases,
      base,
      parts: [folded],
    }));
    const readFolded = AutoMovieMotionHumanEvaluator.prepareRead(
      body,
      foldedMotion,
    );
    const foldedPose: IAutoMovieResolvedBones = body.poseResolution.resolveMap(
      display(
        readFolded(phases.time("contact"), [], undefined, context.entry.posture),
      ),
    );
    assert.ok(vclose(foldedPose[AutoMovieEngineBoneIndex.rightLowerLeg]!.worldPosition, knee, tolerance) &&
        vclose(foldedPose[AutoMovieEngineBoneIndex.leftFoot]!.worldPosition, left.ankle, tolerance), "a knee lands at the authored point with the other leg planted");
  });
});

/**
 * A target's distance from a limb's reach, before any posing.
 *
 * On a trained m-average performer standing facing +Z, with the right
 * shoulder's place read by forward kinematics of the entry pose:
 *
 * Scenarios:
 *
 * 1. A target 0.3 m straight ahead of the shoulder reads that distance; the
 *    reach is the arm with its elbow flexed 30 degrees (the default margin)
 *    plus the palm's distance from the wrist; the slack is their difference,
 *    positive, and neither a lean nor a step is needed.
 * 2. The travel is the palm's straight-line distance from where the entry
 *    pose holds it to the target.
 * 3. A margin of 0.9 of the arm makes the reach 0.9 arm's lengths plus the
 *    palm's distance.
 * 4. A target 1.15 reaches ahead is beyond reach: the lean is the least that
 *    brings it back within reach (the tipped shoulder lies the reach from
 *    it), at most the default 45 degrees, and the step is 0.
 * 5. A target three reaches ahead needs more than the lean: the lean is 45
 *    degrees and the step is what is left beyond reach there.
 * 6. A glove worn on the right hand with its origin at the wrist adds no
 *    extent to the reach, and its travel runs from the wrist.
 * 7. A leg leans nothing: its step is the whole shortfall.
 *
 * @evidence contracts/development/common.md#meaningful-documentation The scenarios name the distance, the reach, the margin, the travel, the lean, the step and the leg.
 * @evidence contracts/development/testing.md#behavioral-verification Measures world targets placed off the shoulder and the hip through the owner.
 * @evidence contracts/development/testing.md#independent-expectations The reach is the law of cosines by hand, and the lean is checked by rotating the shoulder about the hips.
 */
describe("reach measure", () => {
  test("A target's distance from a limb's reach, before any posing", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const posture: IAutoMovieMotionHumanPosture = {
      root: { x: 0, y: body.measure.hipHeight, z: 0 },
      yaw: 0,
      pitch: 0,
      roll: 0,
      joints: {},
      limbs: {},
    };
    const context: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
      { posture },
    );
    const bones: IAutoMovieResolvedBones = body.poseResolution.prepareBones([
      "hips",
      "rightUpperArm",
      "rightHand",
      "rightUpperLeg",
    ]).map(context.entry.pose);
    const shoulder: IAutoMovieVector3 =
      bones[AutoMovieEngineBoneIndex.rightUpperArm]!.worldPosition;
    const upper: number = body.measure.upperArm;
    const fore: number = body.measure.forearm;
    const palm: number = AutoMovieEngineVector3.length(
      body.surfaces.sockets.palmRight.point,
    );
    const bent: number = Math.sqrt(
      upper * upper + fore * fore + 2 * upper * fore * Math.cos(Math.PI / 6),
    );
    function world(point: IAutoMovieVector3): IAutoMovieMotionFrameTarget {
      return {
        type: "world",
        transform: {
          position: point,
          rotation: AutoMovieEngineQuaternion.identity(),
        },
      };
    }
    function ahead(distance: number): IAutoMovieVector3 {
      return { x: shoulder.x, y: shoulder.y, z: shoulder.z + distance };
    }

    const near: IAutoMovieMotionHumanReach.IMeasured =
      requireMotionValue(AutoMovieMotionHumanReach.prepareMeasure(context, {
        limb: "rightArm",
        side: "right",
        target: world(ahead(0.3)),
      })(0));
    assert.ok(nclose(near.distance, 0.3) &&
        nclose(near.reach, bent + palm) &&
        nclose(near.slack, bent + palm - 0.3) &&
        near.lean === 0 &&
        near.step === 0, "a near target reads its distance, the bent arm's reach and no recourse");
    const held: IAutoMovieVector3 = AutoMovieMotionHumanHandFrame.prepareOf(
      body,
      "right",
      "palm",
    )(bones).point;
    assert.ok(nclose(
        near.travel,
        AutoMovieEngineVector3.length(
          AutoMovieEngineVector3.subtract(ahead(0.3), held),
        ),
      ), "the travel is the palm's distance from its entry place");
    const shared: IAutoMovieMotionHumanReach.IMeasured =
      requireMotionValue(AutoMovieMotionHumanReach.prepareMeasure(context, {
        limb: "rightArm",
        side: "right",
        target: world(ahead(0.3)),
        margin: { type: "share", share: 0.9 },
      })(0));
    assert.ok(nclose(shared.reach, 0.9 * (upper + fore) + palm), "a share margin reaches that share of the arm");

    // With the goal's alignment, the palm's goal lays the wrist behind it as
    // the target's frame turns the hand, so the wrist is judged against the
    // bent arm alone, and a half turn of the same point's frame moves it.
    const laid: IAutoMovieMotionHumanReach.IMeasured =
      requireMotionValue(AutoMovieMotionHumanReach.prepareMeasure(context, {
        limb: "rightArm",
        side: "right",
        target: world(ahead(0.3)),
        align: "contact",
      })(0));
    assert.ok(nclose(laid.reach, bent) && nclose(laid.slack, bent - laid.distance),
      "an aligned palm is judged at its wrist against the bent arm");
    const turned: IAutoMovieMotionHumanReach.IMeasured =
      requireMotionValue(AutoMovieMotionHumanReach.prepareMeasure(context, {
        limb: "rightArm",
        side: "right",
        target: {
          type: "world",
          transform: { position: ahead(0.3), rotation: { x: 1, y: 0, z: 0, w: 0 } },
        },
        align: "contact",
      })(0));
    assert.ok(!nclose(turned.distance, laid.distance, 1e-3),
      "the target's turn moves the wrist its aligned goal lays");

    const reach: number = bent + palm;
    const measureAhead: ReturnType<typeof AutoMovieMotionHumanReach.prepareMeasurePoint> =
      AutoMovieMotionHumanReach.prepareMeasurePoint(context, {
        limb: "rightArm",
        side: "right",
      });
    const leaning: IAutoMovieMotionHumanReach.IMeasured = requireMotionValue(measureAhead(
      ahead(1.15 * reach),
    ));
    const pivot: IAutoMovieVector3 =
      bones[AutoMovieEngineBoneIndex.hips]!.worldPosition;
    const lever: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(
      shoulder,
      pivot,
    );
    const pitch: (degrees: number) => IAutoMovieQuaternion =
      AutoMovieEngineQuaternion.prepareAxisAngle({ x: 1, y: 0, z: 0 });
    function tippedDistance(distance: number, degrees: number): number {
      const tipped: IAutoMovieVector3 = AutoMovieEngineVector3.add(
        pivot,
        AutoMovieEngineQuaternion.rotateVector(pitch(degrees), lever),
      );
      return AutoMovieEngineVector3.distance(ahead(distance), tipped);
    }
    assert.ok(leaning.slack < 0 &&
        leaning.lean > 0 &&
        leaning.lean <= 45 &&
        leaning.step === 0 &&
        nclose(tippedDistance(1.15 * reach, leaning.lean), reach, 0.0002), "a lean closes a target just beyond reach, with no step");
    const stepping: IAutoMovieMotionHumanReach.IMeasured = requireMotionValue(measureAhead(
      ahead(3 * reach),
    ));
    assert.ok(stepping.lean === 45 &&
        stepping.step > 0 &&
        nclose(stepping.step, tippedDistance(3 * reach, 45) - reach), "a far target leans the limit and steps the rest");

    const wrist: IAutoMovieResolvedBone = bones[AutoMovieEngineBoneIndex.rightHand]!;
    const gloved: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
      {
        posture,
        pose: context.entry.pose,
        props: [
          {
            subject: "glove",
            frame: {
              position: wrist.worldPosition,
              rotation: wrist.worldRotation,
            },
            points: {},
            worn: {
              subject: "a",
              bone: "rightHand",
              offset: {
                position: { x: 0, y: 0, z: 0 },
                rotation: AutoMovieEngineQuaternion.identity(),
              },
            },
          },
        ],
      },
    );
    const worn: IAutoMovieMotionHumanReach.IMeasured =
      requireMotionValue(AutoMovieMotionHumanReach.prepareMeasure(gloved, {
        limb: "rightArm",
        side: "right",
        target: world(ahead(0.3)),
        effector: { type: "worn", prop: "glove" },
      })(0));
    assert.ok(nclose(worn.reach, bent) &&
        nclose(
          worn.travel,
          AutoMovieEngineVector3.length(
            AutoMovieEngineVector3.subtract(ahead(0.3), wrist.worldPosition),
          ),
        ), "a worn point at the wrist travels from the wrist and adds no extent");

    const hip: IAutoMovieVector3 =
      bones[AutoMovieEngineBoneIndex.rightUpperLeg]!.worldPosition;
    const leg: IAutoMovieMotionHumanReach.IMeasured =
      requireMotionValue(AutoMovieMotionHumanReach.prepareMeasure(context, {
        limb: "rightLeg",
        side: "right",
        target: world({ x: hip.x, y: hip.y, z: hip.z + 3 }),
      })(0));
    assert.ok(leg.slack < 0 && leg.lean === 0 && nclose(leg.step, -leg.slack), "a leg leans nothing and steps the whole shortfall");
  });
});

/**
 * Pin the displayed meeting surfaces and contact clock of a two-handed reach.
 *
 * Scenarios:
 * 1. On a 1.5 s clock, the two palms, two index tips, and a palm and dorsum
 *    meet at the given site and stay there until release.
 * 2. An omitted release holds through the final second. The other variants
 *    return to the displayed entry. Reverse reads perform no additional fits.
 * 3. A simultaneous release, an unreachable site and an occupied hand refuse
 *    on their respective input axes.
 *
 */
describe("reach meet", () => {
  type Instant = "start" | "approach" | "arrive" | "separate" | "end";

  interface IWitness {
    contact: IAutoMovieMotionHumanReach.IMeet["contact"];
    left: IAutoMovieHumanoidSurfaces.IFrame;
    right: IAutoMovieHumanoidSurfaces.IFrame;
    release: boolean;
  }

  /** Place a measured surface on its displayed bone. */
  function surface(
    bones: IAutoMovieResolvedBones,
    frame: IAutoMovieHumanoidSurfaces.IFrame,
  ): IAutoMovieVector3 {
    const bone: IAutoMovieResolvedBone = bones[AutoMovieEngineBoneIndex[frame.bone]]!;
    return AutoMovieEngineVector3.add(
      bone.worldPosition,
      AutoMovieEngineQuaternion.rotateVector(bone.worldRotation, frame.point),
    );
  }

  test("Pin the displayed meeting surfaces and contact clock of a two-handed reach", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const work: IAutoMovieMotionHumanWork[] = [];
    const context: IAutoMovieMotionHumanActionContext = {
      ...motionActionContext(body, {}),
      work: (item: IAutoMovieMotionHumanWork): void => {
        work.push(item);
      },
    };
    const phases: IAutoMovieMotionHumanPhases<Instant> =
      requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
        phases: [
          { name: "approach", length: 0.5, fixed: true, event: false },
          { name: "arrive", length: 0.5, fixed: true },
          { name: "separate", length: 0.5, fixed: true },
        ],
      }));
    const entry: IAutoMovieResolvedBones = body.poseResolution.resolveMap(
      context.entry.pose,
    );
    const left: IAutoMovieVector3 =
      entry[AutoMovieEngineBoneIndex.leftUpperArm]!.worldPosition;
    const right: IAutoMovieVector3 =
      entry[AutoMovieEngineBoneIndex.rightUpperArm]!.worldPosition;
    const centre: IAutoMovieVector3 =
      AutoMovieEngineVector3.prepareLerp(left, right)(0.5);
    const position: IAutoMovieVector3 = AutoMovieEngineVector3.add(centre, {
      x: 0,
      y: -0.16,
      z: 0.39,
    });
    const site: IAutoMovieMotionFrameTargetWorld = {
      type: "world",
      transform: { position, rotation: { x: 0, y: 0, z: 0, w: 1 } },
    };
    const { sockets, regions } = body.surfaces;
    const cases: readonly IWitness[] = [
      {
        contact: "palms",
        left: sockets.palmLeft,
        right: sockets.palmRight,
        release: true,
      },
      {
        contact: "fingertips",
        left: regions.indexTipLeft,
        right: regions.indexTipRight,
        release: true,
      },
      {
        contact: "clasp",
        left: regions.handBackLeft,
        right: sockets.palmRight,
        release: false,
      },
    ];
    for (const witness of cases) {
      const { contact, release } = witness;
      const last: number = release ? 1 : 1.5;
      const before: number = work.length;
      const part: IAutoMovieMotionHumanPreparedPart =
        requireMotionValue(AutoMovieMotionHumanReach.meet(context, {
          phases,
          site,
          contact,
          times: {
            contact: "arrive",
            ...(release ? { release: "separate" } : {}),
          },
        }));
      const fitted: number = work.length - before;
      assert.ok(fitted >= 4, `${contact} fits both arms during preparation`);
      assert.deepEqual(part.defaults.map((use) => use.key), ["contact.touch", "reach.margin"], `${contact} reports both contact defaults`);
      const window = part.contacts[0]!;
      assert.ok(part.contacts.length === 1 &&
          window.part === "rightHand" &&
          window.load === 0 &&
          window.support.kind === "person" &&
          window.support.subject === context.subject &&
          window.support.type === "region" &&
          window.support.region ===
            (contact === "palms" ? "palmLeft"
              : contact === "fingertips" ? "indexTipLeft" : "handBackLeft") &&
          nclose(window.start * phases.end, 0.5) &&
          nclose(window.end * phases.end, last), `${contact} bears on the other hand over the authored window`);
      const motion: IAutoMovieMotionHumanPrepared =
        requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
          phases,
          base: preparedMotion.part(),
          parts: [part],
          decisive: "contact",
        }));
      assert.ok(motion.events.some((event) => event.name === "contact" && nclose(event.time, 0.5)) &&
          motion.events.some((event) => event.name === "release" && nclose(event.time, 1)) === release, `${contact} publishes its contact and any explicit release`);
      const read: ReturnType<typeof AutoMovieMotionHumanEvaluator.prepareRead> =
        AutoMovieMotionHumanEvaluator.prepareRead(body, motion);
      const display: ReturnType<typeof AutoMovieMotionHumanPosture.prepareDisplay> =
        AutoMovieMotionHumanPosture.prepareDisplay(body);
      function shown(t: number): IAutoMovieResolvedBones {
        const posture: IAutoMovieMotionHumanPosture = read(
          t,
          [],
          undefined,
          context.entry.posture,
        );
        return body.poseResolution.resolveMap(display(posture));
      }
      const tolerance: number = 1e-6;
      for (const t of [last, 0.5, (last + 0.5) / 2, 0.5]) {
        const bones: IAutoMovieResolvedBones = shown(t);
        const a: IAutoMovieVector3 = surface(bones, witness.left);
        const b: IAutoMovieVector3 = surface(bones, witness.right);
        assert.ok(AutoMovieEngineVector3.distance(a, position) <= tolerance &&
            AutoMovieEngineVector3.distance(b, position) <= tolerance &&
            AutoMovieEngineVector3.distance(a, b) <= tolerance, `${contact} at ${t} s displays both surfaces on the shared point`);
      }
      const start: IAutoMovieResolvedBones = shown(0);
      const end: IAutoMovieResolvedBones | undefined = release
        ? shown(1.5)
        : undefined;
      for (const frame of [witness.left, witness.right]) {
        const rest: IAutoMovieVector3 = surface(entry, frame);
        assert.ok(vclose(surface(start, frame), rest, tolerance) &&
            (end === undefined
              ? AutoMovieEngineVector3.distance(rest, position) > tolerance
              : vclose(surface(end, frame), rest, tolerance)), `${contact} starts at rest and retracts only on release`);
      }
      assert.deepEqual(work.length - before, fitted, `${contact} sampling adds no fits or searches`);
    }

    const request: IAutoMovieMotionHumanReach.IMeet<Instant> = {
      phases,
      site,
      contact: "palms",
      times: { contact: "arrive", release: "separate" },
    };
    const same: ReturnType<typeof readMotionFinding> = readMotionFinding(
      AutoMovieMotionHumanReach.meet(context, {
        ...request,
        times: { ...request.times, release: "arrive" },
      }),
    );
    const far: ReturnType<typeof readMotionFinding> = readMotionFinding(
      AutoMovieMotionHumanReach.meet(context, {
        ...request,
        site: {
          ...site,
          transform: { ...site.transform, position: { ...position, z: 10 } },
        },
      }),
    );
    const held: ReturnType<typeof readMotionFinding> = readMotionFinding(
      AutoMovieMotionHumanReach.meet(
        { ...context, entry: { ...context.entry, holds: { left: "cup" } } },
        request,
      ),
    );
    assert.deepEqual([same.kind, same.axis], ["parameter", "times"], "simultaneous release");
    assert.deepEqual([far.kind, far.axis], ["reach", "site"], "unreachable site");
    assert.deepEqual([held.kind, held.axis], ["affordance", "contact"], "occupied hand");
  });
});

/**
 * A held necklace clears the crown and transfers to the recipient at release.
 *
 * Scenarios:
 * 1. The displayed ribbon and the two holding hands clear the head. The
 *    assistant lets go before seating, while the carrying grip keeps its bar.
 * 2. The ribbon seats at the nape and keeps that position when wear takes over.
 * 3. A loop whose aperture equals the recipient's head radius is refused.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Describes the held passage, the change of carrier and the aperture boundary.
 * @evidence contracts/development/testing.md#behavioral-verification Observe placed bones and prop geometry through the public performance reader.
 * @evidence contracts/development/testing.md#independent-expectations Use the two material bars, displayed head colliders, receiving nape and published film tolerances.
 */
describe("reach neck loop", () => {
  function atBones(
    body: IAutoMovieMotionHumanBody,
    bones: IAutoMovieResolvedBones,
    include: (segment: IAutoMovieMotionHumanColliders.ISegment) => boolean,
  ): IPlacedShape[] {
    return body.colliders.segments.filter(include).flatMap((segment) => {
      const pose: IAutoMovieRigidTransform = prepareSegmentPose(segment)(bones);
      return segment.shapes.map((shape): IPlacedShape => ({ pose, shape }));
    });
  }

  function prepareSegmentPose({ bone, offset, rotation }: IAutoMovieMotionHumanColliders.ISegment): (
    bones: IAutoMovieResolvedBones,
  ) => IAutoMovieRigidTransform {
    const index: number = AutoMovieEngineBoneIndex[bone as AutoMovieHumanoidBone];
    const local: IAutoMovieRigidTransform = { position: offset, rotation };
    return (bones: IAutoMovieResolvedBones): IAutoMovieRigidTransform =>
      AutoMovieEngineRigidTransform.prepareCompose(
        AutoMovieEngineRigidTransform.bone(bones[index]!),
      )(local);
  }

  function isDigit(bone: string, side: AutoMovieHumanSide): boolean {
    return bone.startsWith(side) && /^(Thumb|Index|Middle|Ring|Little)/.test(bone.slice(side.length));
  }

  interface IPlacedShape {
    pose: IAutoMovieRigidTransform;
    shape: IAutoMoviePhysicalShape;
  }

  const DRESSER: string = "dresser";

  test("A held necklace clears the crown and transfers to the recipient at release", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const recipient: IAutoMovieMotionHumanBody = await humanFixtureBody(
      "f-small",
    );
    const position: IAutoMovieVector3 = { x: 0, y: -0.1, z: 0.4 };
    const partner = motionActionContext(recipient, {}, { at: position });
    const crown: IAutoMovieRigidTransform = requireMotionValue(AutoMovieMotionHumanFrame.prepareAt(partner, { target: { type: "site", site: "crown" } })(
      0,
    ));
    const prop: IAutoMovieMotionHumanProp =
      wardrobeTemplatePlanFixtures.stagedWardrobeNeckLoop(crown);
    const params = {
      type: "neckLoop",
      prop: prop.subject,
      partner: "recipient",
    } as const;
    const staged = motionActionContext(body, params, {
      subject: DRESSER,
      props: [prop],
    });
    const close: IAutoMovieMotionHumanPhases<"start" | "end" | "close"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(staged, {
      phases: [{ name: "close", length: 1, fixed: true, event: false }],
    }));
    const bearing: IAutoMovieMotionHumanPreparedPart = requireMotionValue(AutoMovieMotionHumanCustody.share(staged, {
      phases: close,
      prop: prop.subject,
      frame: { type: "world", transform: ORIGIN },
      holders: [
        { side: "left", site: "holdLeft", start: "start" },
        { side: "right", site: "holdRight", start: "start" },
      ],
      path: [{ time: "start", pose: prop.frame }],
    }));
    const held: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(
      staged,
      {
        phases: close,
        base: AutoMovieMotionHumanBase.entered(staged, { phases: close }),
        parts: [bearing],
      },
    ));
    const posture = AutoMovieMotionHumanEvaluator.prepareRead(body, held)(
      0,
      held.inputs.map(() => ({
        transform: prop.frame,
        velocity: ZERO,
        angularVelocity: ZERO,
        acceleration: ZERO,
      })),
      undefined,
      staged.entry.posture,
    );
    function entry(loop: IAutoMovieMotionHumanProp): IAutoMovieMotionHumanActionContext {
      return motionActionContext(body, params, {
        subject: DRESSER,
        props: [loop],
        posture,
        holds: { left: loop.subject, right: loop.subject },
        partners: [
          {
            subject: params.partner,
            body: recipient,
            plan: syntheticHumanPlan({
              duration: 3,
              posture: partner.entry.posture,
            }),
          },
        ],
      });
    }
    const context: IAutoMovieMotionHumanActionContext = entry(prop);
    const narrow: IAutoMovieMotionHumanProp = {
      ...prop,
      affordances: prop.affordances!.map((site) =>
        site.id === "opening"
          ? { ...site, width: 2 * recipient.measure.headRadius }
          : site,
      ),
    };
    const refusal = readMotionFinding(
      AutoMovieMotionHumanReach.measureOverHead(entry(narrow), params),
    );
    assert.equal(refusal.kind, "affordance");
    assert.equal(refusal.path, "opening");

    const phases: IAutoMovieMotionHumanPhases<"start" | "end" | "lift" | "lifted" | "placed" | "release"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
      phases: [
        { name: "lift", length: 1, fixed: true, event: false },
        { name: "lifted", length: 1, fixed: true, event: false },
        { name: "placed", length: 0.25, fixed: true, event: false },
        { name: "release", length: 0.5, fixed: true, event: false },
      ],
    }));
    const motion: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(
      context,
      {
        phases,
        base: AutoMovieMotionHumanBase.entered(context, { phases }),
        parts: [
          requireMotionValue(AutoMovieMotionHumanReach.overHead(context, {
            ...params,
            phases,
            times: { lifted: "lifted", placed: "placed", release: "release" },
          })),
        ],
      },
    ));

    const film: AutoMovieMotionHumanPerformance = new AutoMovieMotionHumanPerformance({
      seed: "seat a staged neck ribbon",
      performers: [
        {
          subject: DRESSER, body, at: ZERO, yaw: 0,
          proficiency: { type: "level", level: "trained" },
        },
        {
          subject: params.partner, body: recipient, at: position, yaw: 0,
          proficiency: { type: "level", level: "trained" },
        },
      ],
      props: [prop],
      composition: AutoMovieMotionHumanChain.subject(DRESSER).play({
        name: "place-ribbon", params: {},
        template: (): IAutoMovieMotionHumanPrepared => motion,
      }).node,
    });
    for (const [name, time] of [["lifted", 1], ["placed", 2], ["release", 2.25]] as const)
      assert.equal(motion.events.find((event) => event.name === name)?.time, time);
    const assistRelease = motion.events.find(
      ({ name }) => name === "assistRelease",
    );
    assert.ok(assistRelease && assistRelease.time > 1 && assistRelease.time < 2);
    for (const [hand, site, end] of [
      ["leftHand", "holdLeft", assistRelease.time],
      ["rightHand", "holdRight", 2.25],
    ] as const) {
      const grip = motion.contacts.find(({ part }) => part === hand);
      assert.ok(grip?.support.kind === "prop");
      assert.equal(grip.support.subject, prop.subject);
      assert.equal(grip.support.point, site);
      assert.equal(grip.start, 0);
      assert.equal(grip.end, end / motion.end);
    }
    assert.deepEqual(motion.wears, [
      {
        prop: prop.subject,
        wearer: params.partner,
        bone: recipient.surfaces.regions.sternum.bone,
        start: 2.25 / motion.end,
      },
    ]);
    const show: (t: number) => IAutoMovieRigidTransform = film.prop(prop.subject);
    const dresser: (t: number) => IAutoMovieResolvedBones = film.bones(DRESSER);
    const head: IAutoMovieResolvedBones = film.bones(params.partner)(0);
    const nape: IAutoMovieRigidTransform = requireMotionValue(AutoMovieMotionHumanFrame.prepareAt(partner, {
      target: { type: "site", site: "nape" },
    })(0));
    const wear: IAutoMovieVector3 = prop.affordances!
      .find(({ id }) => id === "wear")!.frame.translation;
    const errors: string[] = [];
    assert.ok(show(1).position.y > crown.position.y);
    for (const time of [2, 2.25, 2.5]) {
      const point: IAutoMovieVector3 = AutoMovieEngineRigidTransform.preparePoint(
        show(time),
      )(wear);
      const miss: number = AutoMovieEngineVector3.distance(point, nape.position);
      if (miss > AutoMovieEngineFilmTolerance.SITE)
        errors.push(`the wear socket misses the nape by ${miss} m at ${time} s`);
    }

    const headShapes: readonly IPlacedShape[] = atBones(
      recipient,
      head,
      ({ bone }) => bone === "head",
    );
    assert.ok(headShapes.length > 0, "the receiving head has collision geometry");
    const gaps = prop.shapes!.flatMap((shape) =>
      headShapes.map(({ pose, shape: skull }) => ({
        id: shape.id,
        pose,
        distance: AutoMovieEnginePhysics.preparePhysicalShapePairDistance(
          shape,
          skull,
        ),
      })),
    );
    const handles = [
      ["left", "holdLeft-bar"],
      ["right", "holdRight-bar"],
    ] as const;
    const hands = handles.map(
      ([side, handle]) => {
        const bar: IAutoMoviePhysicalShape = prop.shapes!.find(({ id }) => id === handle)!;
        const digits = body.colliders.segments
          .filter(({ bone }) => isDigit(bone, side))
          .flatMap((segment) => {
            const place: ReturnType<typeof prepareSegmentPose> = prepareSegmentPose(segment);
            return segment.shapes.map((shape) => ({
              place,
              contact: AutoMovieEnginePhysics.preparePhysicalShapePairDistance(bar, shape),
              clearance: headShapes.map(({ pose, shape: skull }) => ({
                pose,
                distance: AutoMovieEnginePhysics.preparePhysicalShapePairDistance(shape, skull),
              })),
            }));
          });
        return { side, handle, digits };
      },
    );
    for (const t of [
      0.5,
      1,
      (1 + assistRelease.time) / 2,
      assistRelease.time,
      (assistRelease.time + 2) / 2,
      2,
    ]) {
      const shown: IAutoMovieRigidTransform = show(t);
      for (const { id, pose, distance } of gaps) {
        const gap: number = distance(shown, pose);
        if (gap < -AutoMovieEngineFilmTolerance.RIGID) errors.push(`${id} enters the head by ${-gap} m at ${t} s`);
      }
      const bones: IAutoMovieResolvedBones = dresser(t);
      for (const { side, handle, digits } of hands) {
        if (side === "left" && t >= assistRelease.time) continue;
        let contact: number = Infinity;
        let clearance: number = Infinity;
        for (const digit of digits) {
          const pose: IAutoMovieRigidTransform = digit.place(bones);
          contact = Math.min(contact, digit.contact(shown, pose));
          for (const { pose: skull, distance } of digit.clearance)
            clearance = Math.min(clearance, distance(pose, skull));
        }
        if (contact > AutoMovieEngineFilmTolerance.SITE)
          errors.push(`${side} fingers miss ${handle} by ${contact} m at ${t} s`);
        if (clearance < -AutoMovieEngineFilmTolerance.SELF)
          errors.push(`${side} fingers enter the head by ${-clearance} m at ${t} s`);
      }
    }
    assert.deepEqual(errors, []);
  });
});

/**
 * A held helmet clears the crown and seats between its two side grips.
 *
 * Scenarios:
 * 1. The posed hands carry the shell from entry and keep their grips as it
 *    clears the crown, descends and seats.
 * 2. Wearing starts when both grips release at the authored cue.
 * 3. A reversed clock and a missing wear socket refuse.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Pin the two grip windows, the crown clearance and the refusal conditions.
 * @evidence contracts/development/testing.md#behavioral-verification Prepare the public overhead reach, then read the rigid course and the displayed head and hands at its cues and between them.
 * @evidence contracts/development/testing.md#independent-expectations Shell depth sets the crown clearance, the authored cues fix contact and wear, and the shell and grip geometry set the material and attitude bounds.
 */
describe("reach over head", () => {
  const { stagedWardrobeHelmet } = wardrobeTemplatePlanFixtures;

  /** Enter with both hands fitted to the helmet's side bars. */
  function heldHelmet(
    body: IAutoMovieMotionHumanBody,
    helmet: IAutoMovieMotionHumanProp,
  ): IAutoMovieMotionHumanActionContext {
    const context: IAutoMovieMotionHumanActionContext =
      motionActionContext(body, {}, { props: [helmet] });
    const phases: IAutoMovieMotionHumanPhases<"contact"> =
      requireMotionValue(AutoMovieMotionHumanPhases.of(context, {
        approach: 1,
        hold: 0.2,
        release: 0,
      }));
    const sides: readonly AutoMovieHumanSide[] = ["left", "right"];
    const part: IAutoMovieMotionHumanPreparedPart = requireMotionValue(AutoMovieMotionHumanCustody.share(context, {
      phases,
      prop: helmet.subject,
      frame: { type: "world", transform: ORIGIN },
      holders: sides.map((side) => ({
        side,
        site: side === "left" ? "brace" : "hold",
        start: "contact" as const,
      })),
      path: [{ time: "contact", pose: helmet.frame }],
    }));
    const motion: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(
      context,
      {
        phases,
        base: preparedMotion.part(),
        parts: [part],
      },
    ));
    const posture: IAutoMovieMotionHumanPosture = AutoMovieMotionHumanEvaluator.prepareRead(body, motion)(
      phases.time("contact"),
      motion.inputs.map(() => sample(helmet.frame)),
      undefined,
      context.entry.posture,
    );
    return motionActionContext(
      body,
      {},
      {
        posture,
        props: [helmet],
        holds: { right: helmet.subject, left: helmet.subject },
      },
    );
  }

  /** Decode the exposed polynomial segments at arbitrary seconds. */
  function readVector(
    curve: IAutoMovieMotionHumanPreparedCurve,
    t: number,
  ): { vector: IAutoMovieVector3; segment: number } {
    let segment: number = 0;
    while (segment + 1 < curve.times.length - 1 && t >= curve.times[segment + 1]!)
      ++segment;
    const elapsed: number = Math.min(t, curve.times[segment + 1]!) - curve.times[segment]!;
    const stride: number = curve.degree + 1;
    function axis(i: number): number {
      const start: number = (segment * 3 + i) * stride;
      let sum: number = 0;
      for (let power: number = curve.degree; power >= 0; --power)
        sum = sum * elapsed + curve.coefficients[start + power]!;
      return sum;
    }
    return { vector: { x: axis(0), y: axis(1), z: axis(2) }, segment };
  }

  function readCourseRotation(
    curve: IAutoMovieMotionHumanPreparedCurve,
    time: number,
  ): IAutoMovieRigidTransform["rotation"] {
    const { vector: { x, y, z }, segment } = readVector(curve, time);
    const [a, b, c, d] = curve.origins!.slice(segment * 4, (segment + 1) * 4);
    const angle: number = Math.hypot(x, y, z);
    const scale: number = angle === 0 ? 0.5 : Math.sin(angle / 2) / angle;
    return AutoMovieEngineQuaternion.multiply(
      { x: a!, y: b!, z: c!, w: d! },
      { x: scale * x, y: scale * y, z: scale * z, w: Math.cos(angle / 2) },
    );
  }

  /** Check the visible head and digit shapes against the actual rigid shell. */
  function checkMaterial(
    body: IAutoMovieMotionHumanBody,
    bones: IAutoMovieResolvedBones,
    helmet: IAutoMovieMotionHumanProp,
    frame: IAutoMovieRigidTransform,
  ): void {
    for (const segment of body.colliders.segments) {
      if (segment.bone !== "head" &&
          !/^(left|right)(Thumb|Index|Middle|Ring|Little)/.test(segment.bone))
        continue;
      const bone = bones[AutoMovieEngineBoneIndex[segment.bone as AutoMovieHumanoidBone]];
      if (bone === undefined) continue;
      const local = AutoMovieEngineRigidTransform.prepareCompose({
        position: bone.worldPosition, rotation: bone.worldRotation,
      })({ position: segment.offset, rotation: segment.rotation });
      for (const figure of segment.shapes)
        for (const shell of helmet.shapes ?? []) {
          const gap: number = AutoMovieEnginePhysics.preparePhysicalShapePairDistance(figure, shell)(
            local,
            frame,
          );
          assert.ok(
            gap >= -AutoMovieEngineFilmTolerance.RIGID,
            `${segment.bone} penetrates the shell by ${-gap} m`,
          );
        }
    }
  }

  function sample(transform: IAutoMovieRigidTransform): IAutoMovieMotionFrameSample {
    return {
      transform,
      velocity: ZERO,
      angularVelocity: ZERO,
      acceleration: ZERO,
    };
  }

  const UP: IAutoMovieVector3 = { x: 0, y: 1, z: 0 };

  test("A held helmet clears the crown and seats between its two side grips", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const origin = motionActionContext(body, {});
    const crown: IAutoMovieRigidTransform = requireMotionValue(AutoMovieMotionHumanFrame.prepareAt(origin, {
      target: { type: "site", site: "crown" },
    })(0));
    const helmet: IAutoMovieMotionHumanProp = stagedWardrobeHelmet(crown);
    const context: IAutoMovieMotionHumanActionContext = heldHelmet(body, helmet);
    const input = { prop: helmet.subject, wear: "wear" } as const;
    const measured = requireMotionValue(AutoMovieMotionHumanReach.measureOverHead(context, input));
    assert.ok(0 < measured.lifted && measured.lifted < measured.placed);
    assert.ok(measured.placed < measured.release);
    const phases: IAutoMovieMotionHumanPhases<"start" | "end" | "approach" | "above" | "seated" | "open"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
      phases: [
        { name: "approach", length: 2, fixed: true, event: false },
        { name: "above", length: 1, fixed: true, event: false },
        { name: "seated", length: 0.4, fixed: true, event: false },
        { name: "open", length: 0.6, fixed: true, event: false },
      ],
    }));
    const props = {
      ...input,
      phases,
      times: { lifted: "above", placed: "seated", release: "open" },
    } as const;
    const part: IAutoMovieMotionHumanPreparedPart = requireMotionValue(AutoMovieMotionHumanReach.overHead(
      context,
      props,
    ));
    assert.deepEqual(part.events, [
      { name: "lifted", time: 2 },
      { name: "placed", time: 3 },
      { name: "release", time: 3.4 },
    ]);
    assert.deepEqual(part.wears, [
      { prop: helmet.subject, bone: "head", start: 3.4 / phases.end },
    ]);
    const gripWindows = part.contacts.filter(({ kind }) => kind === "grip");
    assert.equal(gripWindows.length, 2);
    for (const side of ["left", "right"] as const)
      assert.ok(gripWindows.some(({ part, start, end }) =>
        part === `${side}Hand` && start === 0 && nclose(end * phases.end, 3.4),
      ));
    const motion: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
      phases,
      base: preparedMotion.part(),
      parts: [part],
    }));
    const course = motion.tracks.find((track) => track.type === "prop");
    assert.ok(course);
    const read = AutoMovieMotionHumanEvaluator.prepareRead(body, motion);
    const pose = AutoMovieMotionHumanPosture.prepareDisplay(body);
    const contacts = (["left", "right"] as const).map((side) => {
      const id: string = side === "left" ? "brace" : "hold";
      const site: IAutoMovieAffordance = helmet.affordances!.find((site) => site.id === id)!;
      const grip = requireMotionValue(requireMotionValue(AutoMovieMotionHumanGrip.prepareAt(context, {
        side, target: { type: "site", entity: helmet.subject, site: id },
      }))(0));
      const local: IAutoMovieRigidTransform = AutoMovieEngineRigidTransform.prepareRelative(
        helmet.frame,
      )({ position: grip.goal.point, rotation: grip.goal.rotation! });
      return { side, site, point: grip.goal.contact!, local };
    });
    const wear: IAutoMovieAffordance = helmet.affordances!.find(
      ({ id }) => id === "wear",
    )!;
    for (const time of [3, 2, 2.5, 3.2, 0, 3] as const) {
      const frame: IAutoMovieRigidTransform = {
        position: readVector(course.position, time).vector,
        rotation: readCourseRotation(course.rotation, time),
      };
      const surface = AutoMovieEngineRigidTransform.prepareCompose(frame)({
        position: wear.frame.translation,
        rotation: wear.frame.rotation,
      });
      const normal = AutoMovieEngineQuaternion.rotateVector(crown.rotation, UP);
      const gap = AutoMovieEngineVector3.subtract(
        surface.position,
        crown.position,
      );
      const height = AutoMovieEngineVector3.dot(gap, normal);
      if (time >= 3) {
        assert.ok(
          AutoMovieEngineVector3.length(gap) <= AutoMovieEngineFilmTolerance.SITE,
        );
        assert.ok(
          AutoMovieEngineQuaternion.angle(
            AutoMovieEngineQuaternion.multiply(crown.rotation, { x: 0, y: 0, z: 1, w: 0 }),
            surface.rotation,
          ) <= (AutoMovieEngineFilmTolerance.SITE_ATTITUDE * Math.PI) / 180,
        );
      } else if (time > 0) {
        // At the apex the rim is clear of the crown; halfway down, a stop
        // quintic has traversed exactly half its distance along the normal.
        const depth: number = 0.14 - 0.02 + AutoMovieEngineFilmTolerance.SITE;
        assert.ok(
          nclose(
            height,
            time === 2 ? depth : depth / 2,
            AutoMovieEngineFilmTolerance.RIGID,
          ),
        );
      }
      const bones = body.poseResolution.resolveMap(
        pose(
          read(
            time,
            motion.inputs.map(() => sample(frame)),
            undefined,
            context.entry.posture,
          ),
        ),
      );
      checkMaterial(body, bones, helmet, frame);
      for (const { side, site, point, local } of contacts) {
        const wrist: IAutoMovieResolvedBone = bones[AutoMovieEngineBoneIndex[`${side}Hand`]]!;
        const displayed = AutoMovieEngineRigidTransform.preparePoint({
          position: wrist.worldPosition, rotation: wrist.worldRotation,
        })(point);
        const wall = AutoMovieEngineRigidTransform.preparePoint(frame)(
          site.frame.translation,
        );
        assert.ok(
          AutoMovieEngineVector3.distance(displayed, wall) <= AutoMovieEngineFilmTolerance.SITE,
          `${side} grip misses ${site.id} at ${time} s`,
        );
        const attitude = AutoMovieEngineRigidTransform.prepareCompose(frame)(
          local,
        ).rotation;
        assert.ok(
          AutoMovieEngineQuaternion.angle(wrist.worldRotation, attitude) <=
            (AutoMovieEngineFilmTolerance.SITE_ATTITUDE * Math.PI) / 180,
          `${side} wrist turns away from ${site.id} at ${time} s`,
        );
      }
    }
    const reversed = readMotionFinding(
      AutoMovieMotionHumanReach.overHead(context, {
        ...props,
        times: { ...props.times, lifted: "seated" },
      }),
    );
    assert.equal(reversed.path, "times");
    const missing = readMotionFinding(
      AutoMovieMotionHumanReach.measureOverHead(context, {
        ...input,
        wear: "absent",
      }),
    );
    assert.equal(missing.kind, "affordance");
    assert.equal(missing.axis, "wear");
  });
});

/**
 * The pointing command aims the displayed index and releases the hand.
 *
 * Scenarios:
 * 1. The pointing phalanx follows the authored world target at the contact,
 *    and the wrist is back at the entry after the release.
 * 2. A target behind the shoulder's frontal plane is refused on the target.
 */
describe("reach point", () => {
  test("The pointing command aims the displayed index and releases the hand", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const context: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
    );
    const entered: IAutoMovieResolvedBones = body.poseResolution.resolveMap(
      context.entry.pose,
    );
    const shoulder: IAutoMovieVector3 =
      entered[AutoMovieEngineBoneIndex.rightUpperArm]!.worldPosition;
    const phases: NonNullable<ReturnType<typeof AutoMovieMotionHumanPhases.of<never>>["value"]> = requireMotionValue(AutoMovieMotionHumanPhases.of(context, {
      approach: 1,
      hold: 0.5,
      release: 1,
    }));
    const target: IAutoMovieMotionFrameTargetWorld = {
      type: "world",
      transform: {
        position: { ...shoulder, z: shoulder.z + 0.9 },
        rotation: AutoMovieEngineQuaternion.identity(),
      },
    };
    const part: IAutoMovieMotionHumanPreparedPart = requireMotionValue(AutoMovieMotionHumanReach.point(
      context,
      {
        phases,
        times: { point: "contact", relax: "release" },
        side: "right",
        target,
      },
    ));
    const motion: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(
      context,
      {
        phases,
        base: AutoMovieMotionHumanBase.entered(context, { phases }),
        parts: [part],
      },
    ));
    const still: IAutoMovieVector3 = { x: 0, y: 0, z: 0 };
    const sample: IAutoMovieMotionFrameSample = {
      transform: target.transform,
      velocity: still,
      angularVelocity: still,
      acceleration: still,
    };
    const read = AutoMovieMotionHumanEvaluator.prepareRead(body, motion);
    const display = AutoMovieMotionHumanPosture.prepareDisplay(body);
    function at(time: number): IAutoMovieResolvedBones {
      return body.poseResolution.resolveMap(
        display(read(time, [sample], undefined, context.entry.posture)),
      );
    }
    const pointing: IAutoMovieResolvedBones = at(phases.time("contact"));
    const knuckle: IAutoMovieVector3 =
      pointing[AutoMovieEngineBoneIndex.rightIndexProximal]!.worldPosition;
    const middle: IAutoMovieVector3 =
      pointing[AutoMovieEngineBoneIndex.rightIndexIntermediate]!.worldPosition;
    const direction: IAutoMovieVector3 = AutoMovieEngineVector3.normalize(
      AutoMovieEngineVector3.subtract(middle, knuckle),
    );
    const desired: IAutoMovieVector3 = AutoMovieEngineVector3.normalize(
      AutoMovieEngineVector3.subtract(target.transform.position, knuckle),
    );
    assert.ok(AutoMovieEngineVector3.dot(direction, desired) >=
        Math.cos(AutoMovieEngineFilmTolerance.REFINEMENT_ANGLE * Math.PI / 180), "the index phalanx points to the target");
    assert.ok(vclose(
        at(phases.time("release") + 0.1)[AutoMovieEngineBoneIndex.rightHand]!.worldPosition,
        entered[AutoMovieEngineBoneIndex.rightHand]!.worldPosition,
        AutoMovieEngineFilmTolerance.REFINEMENT,
      ), "the hand returns to its displayed entry place");
    const refused: ReturnType<typeof readMotionFinding> = readMotionFinding(
      AutoMovieMotionHumanReach.point(context, {
        phases,
        times: { point: "contact" },
        side: "right",
        target: {
          ...target,
          transform: {
            ...target.transform,
            position: { ...shoulder, z: shoulder.z - 0.3 },
          },
        },
      }),
    );
    assert.ok(refused.kind === "reach" && refused.axis === "target", "a point behind the shoulder is refused");
  });
});

/**
 * Reach is judged on the posture beneath a goal, not on the entry posture.
 *
 * On a trained m-average performer standing facing +Z, over a reach's phases
 * (0.8 s approach, 0.6 s hold, 0.8 s release), the right palm sent onto the
 * front of the right thigh just above the knee (a segment at 0.9 of the
 * thigh, its front face) from `contact` to `release`:
 *
 * 1. Standing, with `recourse: []`, the goal is refused with `reach` on
 *    `stages[0].goal.target`: the knee lies beyond the arm from an upright
 *    shoulder.
 * 2. With the act's own crouch to 100 degrees of knee flexion, the trunk
 *    inclined 30 degrees, from `start` to `end`, Reach refuses nothing on
 *    the same goal's reach with `recourse: []`: it judges the posture beneath.
 * 3. `Bearing.bear` on the same thigh at the crouch, with no recourse stated,
 *    climbs no recourse rung: a goal on the performer's own body climbs none.
 *
 * @evidence contracts/development/common.md#meaningful-documentation The scenarios name the standing refusal, the crouched admission and the bear case.
 * @evidence contracts/development/testing.md#behavioral-verification Composes acts through the owners and reads whether planning refuses.
 * @evidence contracts/development/testing.md#independent-expectations The knee's place below an upright shoulder exceeds an arm's length, and a 100-degree crouch lowers the shoulder toward it.
 */
describe("reach posture beneath", () => {
  test("Reach is judged on the posture beneath a goal, not on the entry posture", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const context: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
    );
    const phases: IAutoMovieMotionHumanPhases = requireMotionValue(AutoMovieMotionHumanPhases.of(
      context,
      { approach: 0.8, hold: 0.6, release: 0.8 },
    ));
    const thigh: IAutoMovieMotionFrameTarget = {
      type: "segment",
      link: "rightUpperLeg",
      share: 0.9,
      face: "front",
    };
    const crouch: IAutoMovieMotionHumanPreparedPart =
      requireMotionValue(AutoMovieMotionHumanTrunk.crouch(context, {
        phases,
        start: "start",
        end: "end",
        depth: { type: "knee", degrees: 100 },
        pitch: 30,
      }));
    const base = AutoMovieMotionHumanBase.entered(context, { phases });
    const upright = AutoMovieMotionHumanAuthoring.over(context, [base]);
    const lowered = AutoMovieMotionHumanAuthoring.over(context, [base, crouch]);
    function reach(owner: IAutoMovieMotionHumanActionContext): ReturnType<typeof AutoMovieMotionHumanReach.arm> {
      return AutoMovieMotionHumanReach.arm(owner, {
        phases,
        side: "right",
        stages: [
          {
            type: "goal",
            goal: { effector: { type: "hand", side: "right" }, target: thigh },
            start: "contact",
            end: "release",
          },
        ],
        start: "start",
        back: "end",
        recourse: [],
        shape: "flat",
      });
    }
    const denied: ReturnType<typeof readMotionFinding> = readMotionFinding(reach(upright));
    assert.ok(denied.kind === "reach" && denied.axis === "stages[0].goal.target", "standing, the thigh rest is refused");
    const admitted: IAutoMovieMotionHumanPreparedPart = requireMotionValue(reach(lowered));
    assert.ok(admitted.tracks.some(
        (track) => track.type === "limb" && track.limb === "rightArm",
      ), "the crouch brings the thigh within reach of the right hand");
    const bearing: IAutoMovieMotionHumanPreparedPart = requireMotionValue(AutoMovieMotionHumanBearing.bear(lowered, {
      phases,
      effector: { type: "hand", side: "right" },
      target: thigh,
      start: "contact",
      end: "release",
    }));
    assert.ok(bearing.contacts.some((contact) => contact.part === "rightHand"), "the own thigh can bear the right hand over the crouch");
  });
});

/**
 * The default recourse ladder lowers the body for a goal below the shoulder
 * and beyond the arm: the least upright crouch that sinks the shoulder within
 * reach, recruited from the reach's start and held to the return.
 *
 * On an m-average performer standing facing +Z, the right palm is sent to a
 * point 0.85 m below and 0.3 m ahead of the right shoulder, beyond the arm's
 * reach within its margin (`Reach.measure`), with the ladder left to the
 * default:
 *
 * 1. The part adds a crouch on the root, the trunk and the legs, and lists no
 *    lean: `lower` is the default ladder's first rung and closes the gap.
 * 2. The act's root at the contact has sunk by the closed-form drop: with the
 *    target's horizontal offset `h` and height `v_y` from the shoulder and the
 *    reach `R`, `d = -v_y - sqrt(R^2 - h^2)`, within 1 mm.
 *
 * @evidence contracts/development/common.md#meaningful-documentation The scenarios name the recruited crouch and its closed-form depth.
 * @evidence contracts/development/testing.md#behavioral-verification Composes Reach.arm's part into an act and reads the root off the plan's posture.
 * @evidence contracts/development/testing.md#independent-expectations The drop is the circle's closed form on the shoulder, the target and the measured reach, not a recorded value.
 */
describe("reach recourse lower", () => {
  test("The default recourse ladder lowers the body for a goal below the shoulder and beyond the arm: the least upright crouch that sinks the shoulder within reach, recruited from the reach's start and held to the return", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const context: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
    );
    const phases: NonNullable<ReturnType<typeof AutoMovieMotionHumanPhases.of<never>>["value"]> = requireMotionValue(AutoMovieMotionHumanPhases.of(context, {
      approach: 0.8,
      hold: 0.5,
      release: 0.8,
    }));
    const shoulder = body.poseResolution.prepareBones(["rightUpperArm"])
      .map(context.entry.pose)[AutoMovieEngineBoneIndex.rightUpperArm]!.worldPosition;
    const point: IAutoMovieVector3 = {
      x: shoulder.x,
      y: shoulder.y - 0.85,
      z: shoulder.z + 0.3,
    };
    const target: IAutoMovieMotionFrameTarget = {
      type: "world",
      transform: {
        position: point,
        rotation: AutoMovieEngineQuaternion.identity(),
      },
    };
    const props: IAutoMovieMotionHumanReach.IArm<string> = {
      phases,
      side: "right",
      stages: [
        {
          type: "goal",
          goal: {
            effector: { type: "hand", side: "right" },
            target,
            align: "contact",
          },
          start: "contact",
          end: "release",
        },
      ],
      start: "start",
      back: "end",
    };
    const part: IAutoMovieMotionHumanPreparedPart =
      requireMotionValue(AutoMovieMotionHumanReach.arm(context, props));
    assert.ok(part.tracks.some((track) => track.type === "root"), "the part recruits a root track for the crouch");
    const measured: IAutoMovieMotionHumanReach.IMeasured =
      requireMotionValue(AutoMovieMotionHumanReach.prepareMeasure(context, {
        limb: "rightArm",
        side: "right",
        target,
        effector: { type: "hand", side: "right" },
      })(phases.time("contact")));
    const across: number = (point.x - shoulder.x) ** 2 + (point.z - shoulder.z) ** 2;
    const drop: number =
      -(point.y - shoulder.y) - Math.sqrt(measured.reach ** 2 - across);
    const plan: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
      phases,
      base: AutoMovieMotionHumanBase.entered(context, { phases }),
      parts: [part],
    }));
    const read = AutoMovieMotionHumanEvaluator.prepareRead(body, plan);
    const atContact = read(
      phases.time("contact"),
      [],
      ["root"],
      context.entry.posture,
    );
    assert.ok(nclose(
        context.entry.posture.root.y - atContact.root.y,
        drop,
        1e-3,
      ) && nclose(atContact.pitch, context.entry.posture.pitch, 1e-6), "the root has sunk by the closed-form drop at the contact");
  });
});

/**
 * A redirect adds a minimum-jerk submovement from the old target to the new
 * to the ongoing reach.
 *
 * On a trained m-average performer standing facing +Z, whose posture so far
 * holds the right arm's goal with its palm contact at a fixed point, the reach
 * redirected at `contact` to a world point 0.2 m to the side and 0.1 m up:
 *
 * 1. Before the instant the goal is untouched.
 * 2. Half the stated 0.2 s later the goal has moved half the step (the
 *    minimum-jerk profile's midpoint), its bend with it.
 * 3. From the stated time on the goal has moved the whole step, from the old
 *    contact point to the new target, and stays there.
 * 4. With no time, the submovement takes 1.875 times the step over a daily
 *    reach's 0.55 m/s peak.
 * 5. The part is one `reach`-stage modifier on the right arm named
 *    `reach.redirect rightArm contact`.
 *
 * @evidence contracts/development/common.md#meaningful-documentation The scenarios name the onset, the midpoint, the end, the default time and the part's shape.
 * @evidence contracts/development/testing.md#behavioral-verification Prepares and writes the owner's modifier on a posture carrying an arm goal.
 * @evidence contracts/development/testing.md#independent-expectations The step is the new point less the old contact by hand, and the minimum-jerk midpoint is one half by symmetry.
 */
describe("reach redirect", () => {
  test("A redirect adds a minimum-jerk submovement from the old target to the new to the ongoing reach", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const context: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
    );
    const phases: IAutoMovieMotionHumanPhases = requireMotionValue(AutoMovieMotionHumanPhases.of(
      context,
      { approach: 0.5, hold: 1.0, release: 0.5 },
    ));
    const old = { x: -0.2, y: 1.2, z: 0.4 };
    const step = { x: -0.2, y: 0.1, z: 0 };
    const aim = AutoMovieEngineVector3.add(old, step);
    const held = preparedMotion.part({
      tracks: [
        {
          type: "limb",
          limb: "rightArm",
          start: 0,
          end: phases.end,
          position: preparedCurve.held(old.x, old.y, old.z),
          rotation: preparedCurve.yaw(phases.end, 0),
          swivel: preparedCurve.held(0),
          twist: preparedCurve.held(0),
        },
      ],
    });
    const owner = AutoMovieMotionHumanAuthoring.over(context, [held]);
    function redirect(duration?: number) {
      const part: IAutoMovieMotionHumanPreparedPart = requireMotionValue(AutoMovieMotionHumanReach.redirect(owner, {
        phases,
        limb: "rightArm",
        side: "right",
        time: "contact",
        target: {
          type: "world",
          transform: {
            position: aim,
            rotation: AutoMovieEngineQuaternion.identity(),
          },
        },
        ...(duration === undefined ? {} : { duration }),
      }));
      const track = part.tracks[0];
      if (part.tracks.length !== 1 || track?.type !== "limb" || track.limb !== "rightArm")
        throw new Error("Redirect must move only the right arm");
      return {
        start: track.start,
        end: track.end,
        position: prepareReadPreparedVector(track.position),
      };
    }
    const at = phases.time("contact");
    const timed = redirect(0.2);
    assert.ok(timed.start === at && timed.end === phases.end && vclose(timed.position(at), old), "the redirect opens at the named instant from the held wrist and continues through the act");
    const halfway = AutoMovieEngineVector3.add(
      old,
      AutoMovieEngineVector3.scale(step, 0.5),
    );
    assert.ok(vclose(timed.position(at + 0.1), halfway), "half the time gives half the displacement");
    assert.ok(vclose(timed.position(at + 0.2), aim) && vclose(timed.position(at + 0.6), aim), "the whole displacement is held after arrival");
    const naturalDuration = 1.875 * Math.hypot(step.x, step.y) / 0.55;
    const untimed = redirect();
    assert.ok(vclose(untimed.position(at + naturalDuration / 2), halfway) &&
        nclose(untimed.position(at + naturalDuration).x, aim.x), "the unstated duration uses the daily reach speed");
  });
});

/**
 * A single capture transfers a rigid collar from the neck to a free hand.
 *
 * Scenarios:
 * 1. The collar is stationary while the hand approaches, retains its pose
 *    at capture and rises along the neck axis without re-seating in the hand.
 * 2. The displayed wear reader closes at the capture despite the prop's
 *    original wear declaration, and the hand retains custody afterwards.
 * 3. A different displayed wearing bone or an undersized aperture refuses.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Describes the capture boundary, motion and refusal.
 * @evidence contracts/development/testing.md#behavioral-verification Calls public Reach.thread in a scene with a real wear-to-grip transfer and observes the public prop and bone poses.
 * @evidence contracts/development/testing.md#independent-expectations The collar ascends along the displayed neck-to-crown line and preserves the offset measured at capture.
 */
describe("reach remove closed collar", () => {
  function rigidCollar(frame: IAutoMovieRigidTransform): IAutoMovieMotionHumanProp {
    const width: number = 0.34;
    const height: number = 0.32;
    const rim: number = 0.008;
    const handle: IAutoMovieAffordance = {
      id: "handle",
      kind: "handle",
      extent: null,
      grip: "power",
      symmetry: "round",
      aperture: 0.026,
      length: 0.1,
      frame: AutoMovieArchetypeFrame.facing(
        { x: -0.207, y: 0.058, z: 0.025 },
        { x: -1, y: 0.25, z: 0 },
        { x: 0, y: -0.35, z: -1 },
      ),
    };
    const opening: IAutoMovieAffordance = {
      id: "opening",
      kind: "aperture",
      extent: null,
      width,
      height,
      frame: {
        translation: { x: 0, y: 0, z: height / 2 },
        rotation: AutoMovieEngineQuaternion.prepareAxisAngle({ x: 1, y: 0, z: 0 })(
          -90,
        ),
        scale: { x: 1, y: 1, z: 1 },
      },
    };
    const shapes: IAutoMoviePhysicalShape[] = [
      {
        id: "bar",
        kind: "capsule",
        material: "plastic",
        radius: 0.013,
        halfLength: 0.05,
        transform: {
          position: handle.frame.translation,
          rotation: AutoMovieEngineMath.rotationBetween(
            { x: 0, y: 1, z: 0 },
            AutoMovieArchetypeFrame.axis(handle.frame, "x"),
          ),
        },
      },
    ];
    for (const sign of [-1, 1]) {
      shapes.push(
        box(
          `edge${sign}`,
          { x: sign * (width / 2 + rim), y: 0, z: 0 },
          { x: rim, y: rim, z: height / 2 + 2 * rim },
        ),
        box(
          `end${sign}`,
          { x: 0, y: 0, z: sign * (height / 2 + rim) },
          { x: width / 2, y: rim, z: rim },
        ),
      );
    }
    return {
      subject: COLLAR,
      frame,
      shapes,
      points: {},
      affordances: [handle, opening],
    };
  }

  function box(id: string, position: IAutoMovieVector3, halfExtents: IAutoMovieVector3): IAutoMoviePhysicalShape {
    return {
      id,
      kind: "box",
      material: "plastic",
      halfExtents,
      transform: { ...ORIGIN, position },
    };
  }

  function region(context: IAutoMovieMotionHumanActionContext, site: string): IAutoMovieVector3 {
    return requireMotionValue(AutoMovieMotionHumanFrame.prepareAt(context, { target: { type: "site", site } })(
      0,
    )).position;
  }

  const ACTOR: string = "actor";

  const COLLAR: string = "collar";

  test("A single capture transfers a rigid collar from the neck to a free hand", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const rest: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
      { subject: ACTOR },
    );
    const neck: IAutoMovieVector3 = AutoMovieEngineVector3.prepareLerp(
      region(rest, "nape"), region(rest, "throat"),
    )(0.5);
    const crown: IAutoMovieVector3 = region(rest, "crown");
    const up: IAutoMovieVector3 = AutoMovieEngineVector3.normalize(
      AutoMovieEngineVector3.subtract(crown, neck),
    );
    const frame: IAutoMovieRigidTransform = {
      position: neck,
      rotation: AutoMovieEngineMath.rotationBetween({ x: 0, y: 1, z: 0 }, up),
    };
    const neckBone = body.poseResolution.prepareBones(["neck"]).map(
      rest.entry.pose,
    )[AutoMovieEngineBoneIndex.neck]!;
    const prop: IAutoMovieMotionHumanProp = {
      ...rigidCollar(frame),
      worn: { subject: ACTOR, bone: "neck", offset: AutoMovieEngineRigidTransform.prepareRelative(
        AutoMovieEngineRigidTransform.bone(neckBone),
      )(frame) },
    };
    const request = {
      garment: COLLAR,
      limb: "head",
      opening: "opening",
      direction: "off",
      held: { hand: "right", site: "handle" },
    } as const;
    const observation: { reader?: IAutoMovieMotionHumanPropReader } = {};
    const film = new AutoMovieMotionHumanPerformance({
      seed: "remove rigid collar",
      performers: [{ subject: ACTOR, body, at: ORIGIN.position, yaw: 0, proficiency: { type: "level", level: "trained" } }],
      props: [prop],
      composition: AutoMovieMotionHumanChain.subject(ACTOR).play({
        name: "remove", anchor: "remove", params: {},
        template: (context: IAutoMovieMotionHumanActionContext): IAutoMovieMotionHumanPrepared => {
          const measure = requireMotionValue(AutoMovieMotionHumanReach.measureThread(context, request));
          assert.ok(measure.opening > 0 && measure.clear > measure.opening && measure.end > measure.clear);
          const phases: IAutoMovieMotionHumanPhases<"start" | "end" | "approach" | "capture" | "clear"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, { phases: [
            { name: "approach", length: 1, fixed: true, event: false },
            { name: "capture", length: 1, fixed: true, event: false },
            { name: "clear", length: 1, fixed: true, event: false },
          ] }));
          const removed: IAutoMovieMotionHumanPreparedPart = requireMotionValue(AutoMovieMotionHumanReach.thread(context, {
            ...request, phases, times: { opening: "capture", clear: "clear" },
          }));
          return requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
            phases, base: AutoMovieMotionHumanBase.entered(context, { phases }), parts: [removed],
          }));
        },
      }).play({
        name: "observe-custody", params: {},
        template: (context: IAutoMovieMotionHumanActionContext): IAutoMovieMotionHumanPrepared => {
          observation.reader = context.prop(COLLAR);
          return preparedMotion.of([]);
        },
      }).node,
    });
    const history: IAutoMovieMotionHumanPropReader | undefined = observation.reader;
    assert.ok(history);
    const captured: number = requireHumanValidation(film.time({ of: "remove", event: "grip" }));
    const cleared: number = requireHumanValidation(film.time({ of: "remove", event: "collarClear" }));
    const read = film.prop(COLLAR);
    const wrist = film.preparePerformer(ACTOR).prepareBones(["rightHand"]);
    assert.deepEqual(history.wearerAt?.(captured - 1e-5), {
      subject: ACTOR,
      bone: "neck",
    });
    assert.deepEqual(history.wearerAt?.(captured), {
      subject: ACTOR,
      bone: "neck",
    });
    assert.equal(history.holderAt?.(captured), undefined);
    assert.equal(history.wearerAt?.(captured + 1e-5), undefined);
    assert.deepEqual(history.holderAt?.(captured + 1e-5), {
      subject: ACTOR,
      side: "right",
    });
    assert.ok(
      vclose(read(captured - 1e-5).position, read(captured + 1e-5).position, 1e-4),
    );
    assert.ok(
      vclose(read(captured).position, neck, AutoMovieEngineFilmTolerance.SITE),
    );
    const capture = AutoMovieEngineRigidTransform.prepareRelative(AutoMovieEngineRigidTransform.bone(
      wrist(captured)[AutoMovieEngineBoneIndex.rightHand]!,
    ))(read(captured));
    const final: IAutoMovieRigidTransform = read(cleared);
    const rise: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(
      final.position,
      read(captured).position,
    );
    const height: number = AutoMovieEngineVector3.dot(rise, up);
    assert.ok(
      height > AutoMovieEngineVector3.distance(crown, neck) - AutoMovieEngineFilmTolerance.SITE,
    );
    assert.ok(
      vclose(
        rise,
        AutoMovieEngineVector3.scale(up, height),
        AutoMovieEngineFilmTolerance.SITE,
      ),
    );
    // A stop-to-stop minimum-jerk segment has share 10u^3 - 15u^4 + 6u^5.
    // State the quarter, midpoint and three-quarter values independently. Take
    // them out of sequence and read the midpoint again after the late values.
    const path = AutoMovieEngineVector3.prepareLerp(
      read(captured).position,
      final.position,
    );
    const angularTolerance: number =
      1 - Math.cos(AutoMovieEngineFilmTolerance.SITE_ATTITUDE * Math.PI / 360);
    for (const [phase, share] of [
      [1, 1],
      [0.5, 0.5],
      [0.25, 53 / 512],
      [0.75, 459 / 512],
      [0.5, 0.5],
      [1.25, 1],
    ] as const) {
      const time: number = captured + phase * (cleared - captured);
      const shown: IAutoMovieRigidTransform = read(time);
      const expected: IAutoMovieVector3 = path(share);
      assert.ok(
        vclose(shown.position, expected, AutoMovieEngineFilmTolerance.SITE),
        `collar at ${time} s misses its axial path by ${AutoMovieEngineVector3.distance(shown.position, expected) * 1000} mm`,
      );
      const hand: IAutoMovieRigidTransform = AutoMovieEngineRigidTransform.bone(
        wrist(time)[AutoMovieEngineBoneIndex.rightHand]!,
      );
      const relative: IAutoMovieRigidTransform = AutoMovieEngineRigidTransform.prepareRelative(hand)(
        shown,
      );
      assert.ok(
        vclose(
          capture.position,
          relative.position,
          AutoMovieEngineFilmTolerance.SITE,
        ),
        `the collar slips in the hand at ${time} s`,
      );
      assert.ok(
        qclose(frame.rotation, shown.rotation, angularTolerance),
        `the collar tilts off its starting attitude at ${time} s`,
      );
      assert.ok(
        qclose(capture.rotation, relative.rotation, angularTolerance),
        `the grip changes its material attitude at ${time} s`,
      );
    }
    const removal = film.segments(ACTOR)[0]!.motion;
    assert.equal(removal.holds.filter((held) => held.prop === COLLAR).length, 1);
    assert.equal(removal.wears.length, 0);

    const wrong: IAutoMovieMotionHumanActionContext = {
      ...rest,
      prop: () => ({
        ...history,
        wearerAt: () => ({ subject: ACTOR, bone: "head" }),
      }),
    };
    const wrongBone = readMotionFinding(
      AutoMovieMotionHumanReach.measureThread(wrong, request),
    );
    assert.equal(wrongBone.path, "opening");
    const narrow: IAutoMovieMotionHumanActionContext = {
      ...rest,
      prop: () => ({
        ...history,
        prop: {
          ...prop,
          affordances: prop.affordances!.map(
            (site: IAutoMovieAffordance): IAutoMovieAffordance =>
              site.id === "opening" ? { ...site, width: 0.08 } : site,
          ),
        },
      }),
    };
    const tooSmall = readMotionFinding(
      AutoMovieMotionHumanReach.measureThread(narrow, request),
    );
    assert.equal(tooSmall.kind, "reach");
  });
});

/**
 * Both free hands close on the displayed helmet at the wear boundary.
 *
 * Scenarios:
 * 1. Both carrying contacts start together and the displayed prop lifts from
 *    its contact with the crown, maintaining its attitude and fitted grips.
 * 2. The shell and digits clear, and both grips keep one shell after the
 *    independent course ends.
 * 3. Stale wear, an out-of-order clock, and an obstructed shell refuse.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Identifies the two material sites, the wear transition and the retained carry.
 * @evidence contracts/development/testing.md#behavioral-verification Use the public reach in a real film and observe both displayed grips, the prop and the wear history.
 * @evidence contracts/development/testing.md#independent-expectations The authored clock gives one capture instant, the measured seat axis fixes the translation, and displayed solids and retained hand offsets bound the gaps.
 */
describe("reach remove helmet", () => {
  /** Compare each displayed head or digit collider against the actual shell. */
  function checkClearance(
    body: IAutoMovieMotionHumanBody,
    bones: IAutoMovieResolvedBones,
    helmet: IAutoMovieMotionHumanProp,
    shell: IAutoMovieRigidTransform,
    captured: boolean,
    lifted: boolean,
  ): void {
    const nearest: Record<AutoMovieHumanSide, number> = {
      left: Infinity,
      right: Infinity,
    };
    for (const segment of body.colliders.segments) {
      const { bone }: IAutoMovieMotionHumanColliders.ISegment = segment;
      const head: boolean = bone === "head";
      if (!head && !/^(left|right)(Thumb|Index|Middle|Ring|Little)/.test(bone))
        continue;
      const side: AutoMovieHumanSide = bone.startsWith("left") ? "left" : "right";
      const frame: IAutoMovieRigidTransform = AutoMovieEngineRigidTransform.prepareCompose(
        AutoMovieEngineRigidTransform.bone(bones[AutoMovieEngineBoneIndex[bone as AutoMovieHumanoidBone]]!),
      )({ position: segment.offset, rotation: segment.rotation });
      for (const shape of segment.shapes)
        for (const rigid of helmet.shapes!) {
          const gap: number = AutoMovieEnginePhysics.preparePhysicalShapePairDistance(shape, rigid)(
            frame,
            shell,
          );
          const bound: number = head && lifted
            ? 0
            : -AutoMovieEngineFilmTolerance.RIGID;
          assert.ok(gap >= bound, `${bone} and ${rigid.id} have gap ${gap} m`);
          if (head && captured && rigid.id === "shell")
            assert.ok(Math.abs(gap) <= 1e-6, `the shell starts against the crown, gap ${gap} m`);
          if (!head && rigid.id === (side === "left" ? "brace-bar" : "hold-bar"))
            nearest[side] = Math.min(nearest[side], gap);
        }
    }
    for (const [side, site] of SIDES)
      assert.ok(nearest[side] <= SITE, `${side} digits miss ${site} by ${nearest[side]} m`);
  }

  const ACTOR: string = "wearer";

  const SITE: number = AutoMovieEngineFilmTolerance.SITE;

  const SIDES: readonly (readonly [AutoMovieHumanSide, string])[] = [
    ["left", "brace"],
    ["right", "hold"],
  ];

  test("Both free hands close on the displayed helmet at the wear boundary", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const entry: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
      { subject: ACTOR },
    );
    const crown: IAutoMovieRigidTransform = requireMotionValue(AutoMovieMotionHumanFrame.prepareAt(entry, {
      target: { type: "site", site: "crown" },
    })(0));
    const stage: IAutoMovieMotionHumanProp = wardrobeTemplatePlanFixtures.stagedWardrobeHelmet(
      crown,
    );
    const wear = stage.affordances!.find(({ id }): boolean => id === "wear")!;
    const seated: IAutoMovieRigidTransform = AutoMovieEngineRigidTransform.prepareParent({
      position: wear.frame.translation,
      rotation: wear.frame.rotation,
    })({
      position: crown.position,
      rotation: AutoMovieEngineQuaternion.multiply(crown.rotation, { x: 0, y: 0, z: 1, w: 0 }),
    });
    const head = body.poseResolution.prepareBones(["head"]).map(
      entry.entry.pose,
    )[AutoMovieEngineBoneIndex.head]!;
    const helmet: IAutoMovieMotionHumanProp = {
      ...stage,
      worn: {
        subject: ACTOR,
        bone: "head",
        offset: AutoMovieEngineRigidTransform.prepareRelative(
          AutoMovieEngineRigidTransform.bone(head),
        )(seated),
      },
    };
    const input = {
      prop: helmet.subject,
      wear: "wear",
      direction: "off",
    } as const;
    const observations: {
      reader?: IAutoMovieMotionHumanPropReader;
      holds?: IAutoMovieMotionHumanActionContext["entry"]["holds"];
    } = {};
    const work: IAutoMovieMotionHumanWork[] = [];
    function place(prop: IAutoMovieMotionHumanProp): AutoMovieMotionHumanPerformance {
      return new AutoMovieMotionHumanPerformance({
        seed: "remove a staged helmet",
        performers: [{
          subject: ACTOR, body, at: ZERO, yaw: 0,
          proficiency: { type: "level", level: "trained" },
        }],
        props: [prop],
        composition: AutoMovieMotionHumanChain.subject(ACTOR).play({
          name: "remove-helmet", anchor: "remove-helmet", params: {},
          template: (base: IAutoMovieMotionHumanActionContext): IAutoMovieMotionHumanPrepared => {
            const context: IAutoMovieMotionHumanActionContext = {
              ...base, work: (item: IAutoMovieMotionHumanWork): void => { work.push(item); },
            };
            const measured = requireMotionValue(AutoMovieMotionHumanReach.measureOverHead(context, input));
            assert.ok(0 < measured.placed && measured.placed < measured.lifted);
            assert.ok(measured.lifted < measured.release);
            const phases: IAutoMovieMotionHumanPhases<"start" | "end" | "approach" | "capture" | "clear" | "carry"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
              phases: [
                { name: "approach", length: 1, fixed: true, event: false },
                { name: "capture", length: 1, fixed: true, event: false },
                { name: "clear", length: 0.5, fixed: true, event: false },
                { name: "carry", length: 0.5, fixed: true, event: false },
              ],
            }));
            const props = { ...input, phases, times: { placed: "capture", lifted: "clear", release: "carry" } } as const;
            const reversed = readMotionFinding(
              AutoMovieMotionHumanReach.overHead(context, {
                ...props, times: { ...props.times, lifted: "capture" },
              }),
            );
            assert.equal(reversed.axis, "times");

            const beforePreparation: number = work.length;
            const removal: IAutoMovieMotionHumanPreparedPart = requireMotionValue(AutoMovieMotionHumanReach.overHead(context, props));
            const prepared: readonly IAutoMovieMotionHumanWork[] = work.slice(beforePreparation);
            assert.equal(prepared.filter(({ operation }): boolean => operation === "fitHumanLimb").length, 8);
            assert.equal(prepared.filter(({ operation }): boolean => operation === "closeHumanGrip").length, 2);
            return requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
              phases, base: AutoMovieMotionHumanBase.entered(context, { phases }), parts: [removal],
            }));
          },
        }).play({
          name: "observe-carried-helmet", params: {},
          template: (context: IAutoMovieMotionHumanActionContext): IAutoMovieMotionHumanPrepared => {
            observations.reader = context.prop(helmet.subject);
            observations.holds = context.entry.holds;
            const stale = readMotionFinding(
              AutoMovieMotionHumanReach.measureOverHead({
                ...context, entry: { ...context.entry, holds: {} },
              }, input),
            );
            assert.equal(stale.axis, "wear");
            return preparedMotion.of([]);
          },
        }).node,
      });
    }

    const blocked: IAutoMoviePhysicalShape = {
      kind: "sphere",
      id: "blocked-cavity",
      material: "plastic",
      radius: 0.05,
      transform: {
        position: wear.frame.translation,
        rotation: stage.frame.rotation,
      },
    };
    const collider: IAutoMovieMotionHumanColliders.ISegment = body.colliders.segments.find(
      ({ bone }): boolean => bone === "head",
    )!;
    const headFrame: IAutoMovieRigidTransform = AutoMovieEngineRigidTransform.prepareCompose(
      AutoMovieEngineRigidTransform.bone(head),
    )({ position: collider.offset, rotation: collider.rotation });
    assert.ok(collider.shapes.some((shape): boolean =>
      AutoMovieEnginePhysics.preparePhysicalShapePairDistance(shape, blocked)(headFrame, seated) <
        -AutoMovieEngineFilmTolerance.RIGID,
    ), "the obstructing insert intersects the displayed head at the fitted seat");
    const obstructed = captureRefusal(isHumanMotionAbort, () =>
      place({ ...helmet, shapes: [...helmet.shapes!, blocked] }),
    );
    assert.equal(obstructed?.kind, "reach", obstructed?.message);
    assert.equal(obstructed?.axis, "prop");

    const film: AutoMovieMotionHumanPerformance = place(helmet);
    const action: string = "remove-helmet";
    const capture: number = requireHumanValidation(film.time({ of: action, event: "capture" }));
    const clear: number = requireHumanValidation(film.time({ of: action, event: "lifted" }));
    const carried: number = requireHumanValidation(film.time({ of: action, event: "carried" }));
    assert.equal(capture, 1);
    assert.equal(clear, 2);
    assert.equal(carried, 2.5);
    const segment = film.segments(ACTOR).find(
      ({ name }): boolean => name === action,
    )!;
    assert.deepEqual(segment.motion.wears, []);
    const grips = segment.motion.contacts.filter(
      (contact): contact is IAutoMovieMotionHumanPreparedContact & { support: { kind: "prop" } } =>
        contact.kind === "grip" && contact.support.kind === "prop" && contact.support.subject === helmet.subject,
    );
    assert.equal(grips.length, 2);
    for (const [side, site] of SIDES) {
      const grip = grips.find(({ part }): boolean => part === `${side}Hand`);
      assert.ok(grip);
      assert.equal(segment.offset + grip.start * segment.motion.end, capture);
      assert.equal(grip.support.point, site);
      assert.equal(grip.support.carries, true);
      assert.equal(observations.holds?.[side], helmet.subject);
    }

    const before: number = capture - 1e-5;
    const after: number = capture + 1e-5;
    const reader: IAutoMovieMotionHumanPropReader | undefined = observations.reader;
    assert.ok(reader);
    assert.deepEqual(reader.wearerAt?.(before), { subject: ACTOR, bone: "head" });
    assert.equal(reader.wearerAt?.(capture), undefined);
    assert.equal(reader.wearerAt?.(after), undefined);
    assert.equal(reader.holderAt?.(after)?.subject, ACTOR);
    assert.equal(reader.holderAt?.(segment.end + 1e-5)?.subject, ACTOR);

    const prepared: number = work.length;
    assert.ok(prepared > 0);
    const show: (t: number) => IAutoMovieRigidTransform = film.prop(
      helmet.subject,
    );
    const bones: (t: number) => IAutoMovieResolvedBones = film.bones(ACTOR);
    const registered: IAutoMovieRigidTransform = show(capture);
    assert.ok(vclose(registered.position, seated.position, SITE));
    assert.ok(qclose(registered.rotation, seated.rotation, 1e-6));
    assert.ok(vclose(show(before).position, registered.position, 1e-6));
    assert.ok(vclose(show(after).position, registered.position, 1e-6));
    const raised: IAutoMovieRigidTransform = show(clear);
    const up: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
      crown.rotation,
      { x: 0, y: 1, z: 0 },
    );
    const rise: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(
      raised.position,
      registered.position,
    );
    const height: number = AutoMovieEngineVector3.dot(rise, up);
    assert.ok(height >= 0.12, "the helmet's 12 cm cavity clears the crown");
    assert.ok(vclose(rise, AutoMovieEngineVector3.scale(up, height), SITE));
    const mid: number = (capture + clear) / 2;
    assert.ok(
      vclose(
        show(mid).position,
        AutoMovieEngineVector3.prepareLerp(registered.position, raised.position)(
          0.5,
        ),
        1e-6,
      ),
    );

    const closing: IAutoMovieResolvedBones = bones(capture);
    const local = SIDES.map(([side, id]) => {
      const site = helmet.affordances!.find((site): boolean => site.id === id)!;
      const wrist: IAutoMovieRigidTransform = AutoMovieEngineRigidTransform.bone(
        closing[AutoMovieEngineBoneIndex[`${side}Hand`]]!,
      );
      const wall: IAutoMovieVector3 = AutoMovieEngineRigidTransform.preparePoint(registered)(
        site.frame.translation,
      );
      return {
        side,
        id,
        point: AutoMovieEngineRigidTransform.prepareLocalPoint(wrist)(wall),
        site: site.frame.translation,
        rotation: AutoMovieEngineRigidTransform.prepareRelative(registered)(wrist).rotation,
      };
    });
    for (const t of [
      segment.end + 1e-5,
      mid,
      capture,
      clear,
      capture + 0.25,
      carried,
      mid,
    ]) {
      const shell: IAutoMovieRigidTransform = show(t);
      const shown: IAutoMovieResolvedBones = bones(t);
      assert.ok(qclose(shell.rotation, seated.rotation, 1e-6));
      if (t >= clear) assert.ok(vclose(shell.position, raised.position, SITE));
      for (const { side, id, point, site, rotation } of local) {
        const wrist: IAutoMovieRigidTransform = AutoMovieEngineRigidTransform.bone(
          shown[AutoMovieEngineBoneIndex[`${side}Hand`]]!,
        );
        const material: IAutoMovieVector3 = AutoMovieEngineRigidTransform.preparePoint(shell)(
          site,
        );
        const hand: IAutoMovieVector3 = AutoMovieEngineRigidTransform.preparePoint(wrist)(
          point,
        );
        assert.ok(
          vclose(material, hand, SITE),
          `${side} grip slips off ${id} at ${t} s`,
        );
        assert.ok(
          AutoMovieEngineQuaternion.angle(
            wrist.rotation, AutoMovieEngineQuaternion.multiply(shell.rotation, rotation),
          ) * 180 / Math.PI <= AutoMovieEngineFilmTolerance.SITE_ATTITUDE,
          `${side} grip turns away from ${id} at ${t} s`,
        );
      }
      checkClearance(body, shown, helmet, shell, t === capture, t >= clear);
    }
    assert.equal(work.length, prepared);
  });
});

/**
 * A prepared strike places its contact, wind-up and follow-through at the
 * prescribed keys and carries its hand attitude separately from position.
 *
 * Scenarios:
 *
 * 1. A target within reach takes one right arm track and meets the fist at
 *    the fixed contact time, with the fist's normal along +Y. No lean or step
 *    is needed. The wrist reaches 5 m/s along +Z at contact. It gains and
 *    loses speed with minimum-jerk profiles. The wind-up and follow-through
 *    distances are half the drive speed times their durations.
 * 2. A wound hand turns by the attitude channel's gain while its fist stays
 *    on the target. The part reports the coordination draws.
 * 3. An impact at 0.78 of peak meets the contact at 5 m/s after a 5 / 0.78 m/s
 *    peak. Its wind-up and follow-through keys bound one minimum-jerk stroke.
 *    Both profiles stop 0.1 m past contact and drift less than 1 micrometre
 *    in the first millisecond of the return.
 * 4. A zero stated speed and an oversized follow-through give typed
 *    parameter refusals on their respective inputs.
 *
 * @evidence contracts/development/common.md#meaningful-documentation The scenarios identify the scope of the prepared keys, contact, attitude and refusals and record the open speed-profile obligation.
 * @evidence contracts/development/testing.md#behavioral-verification Reads the public reach measurement and strike part on a stored body.
 * @evidence contracts/development/testing.md#independent-expectations Derives the tangent and boundary displacements from the requested drive and the travel equations, and places the fist from the rig's socket.
 */
describe("reach strike", () => {
  function strikeLimb(
    part: IAutoMovieMotionHumanPreparedPart,
  ): IAutoMovieMotionHumanPreparedLimb {
    const track = part.tracks[0];
    if (track?.type !== "limb") throw new Error("Expected a strike limb track");
    return track;
  }

  function positionCoefficient(
    limb: IAutoMovieMotionHumanPreparedLimb,
    key: number,
    power: 0 | 1,
  ): IAutoMovieVector3 {
    const { coefficients, degree } = limb.position;
    const stride: number = degree + 1;
    const offset: number = 3 * key * stride + power;
    return {
      x: coefficients[offset]!,
      y: coefficients[offset + stride]!,
      z: coefficients[offset + 2 * stride]!,
    };
  }

  function preparePosition(
    limb: IAutoMovieMotionHumanPreparedLimb,
  ): (t: number) => IAutoMovieVector3 {
    const { times, degree, coefficients } = limb.position;
    const segment: (t: number) => number = AutoMovieEngineKeyframeSearch.prepareSegment(
      times.length,
      (index: number): number => times[index]!,
      "next",
    );
    const stride: number = degree + 1;
    return (t: number): IAutoMovieVector3 => {
      const key: number = segment(t);
      const local: number = t - times[key]!;
      const first: number = 3 * key * stride;
      function component(axis: number): number {
        const offset: number = first + axis * stride;
        let value: number = coefficients[offset + degree]!;
        for (let power: number = degree - 1; power >= 0; --power)
          value = local * value + coefficients[offset + power]!;
        return value;
      }
      return { x: component(0), y: component(1), z: component(2) };
    };
  }

  function velocityAt(
    position: (t: number) => IAutoMovieVector3,
    t: number,
  ): IAutoMovieVector3 {
    const h: number = 1e-5;
    return AutoMovieEngineVector3.scale(
      AutoMovieEngineVector3.subtract(position(t + h), position(t - h)),
      1 / (2 * h),
    );
  }

  function rotationAtKey(
    limb: IAutoMovieMotionHumanPreparedLimb,
    key: number,
  ): IAutoMovieQuaternion {
    const origins: readonly number[] = limb.rotation.origins!;
    const offset: number = 4 * key;
    return {
      x: origins[offset]!,
      y: origins[offset + 1]!,
      z: origins[offset + 2]!,
      w: origins[offset + 3]!,
    };
  }

  function fistPoint(
    wrist: IAutoMovieVector3,
    rotation: IAutoMovieQuaternion,
    offset: IAutoMovieVector3,
  ): IAutoMovieVector3 {
    return AutoMovieEngineVector3.add(
      wrist,
      AutoMovieEngineQuaternion.rotateVector(rotation, offset),
    );
  }

  test("A prepared strike places its contact, wind-up and follow-through at the prescribed keys and carries its hand attitude separately from position", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const context: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
      {
        posture: {
          root: { x: 0, y: 0, z: 0 },
          yaw: 0,
          pitch: 0,
          roll: 0,
          joints: {},
          limbs: {},
        },
      },
    );
    const phases: IAutoMovieMotionHumanPhases<"start" | "end" | "approach" | "contact" | "release"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
      phases: [
        { name: "approach", length: 0.4, fixed: true, event: false },
        { name: "contact", length: 0.3, fixed: true, event: false },
        { name: "release", length: 0.4, fixed: true, event: false },
      ],
    }));
    const at: number = phases.time("contact");
    const start: number = phases.time("start");
    const end: number = phases.time("end");
    const shoulder: IAutoMovieVector3 = body.poseResolution
      .prepareBones(["rightUpperArm"])
      .map(context.entry.pose)[AutoMovieEngineBoneIndex.rightUpperArm]!
      .worldPosition;
    const armLength: number = body.measure.upperArm + body.measure.forearm;
    const target: IAutoMovieMotionFrameTargetWorld = {
      type: "world",
      transform: {
        position: {
          x: shoulder.x - 0.21 * armLength,
          y: shoulder.y - 0.28 * armLength,
          z: shoulder.z + 0.65 * armLength,
        },
        rotation: AutoMovieEngineQuaternion.identity(),
      },
    };
    const speed: number = 5;
    const props: IAutoMovieMotionHumanReach.IStrike<string> = {
      phases,
      limb: "rightArm",
      side: "right",
      goal: {
        effector: { type: "hand", side: "right", surface: "fist" },
        target,
        align: "frame",
      },
      drive: { type: "speed", speed },
      through: { x: 0, y: 0, z: 1 },
      follow: 0.1,
      start: "start",
      time: "contact",
      end: "end",
    };
    const part: IAutoMovieMotionHumanPreparedPart =
      requireMotionValue(AutoMovieMotionHumanReach.strike(context, props));
    const limb: IAutoMovieMotionHumanPreparedLimb = strikeLimb(part);
    const hit: number = limb.position.times.indexOf(at);
    const { point: fistOffset, normal: fistNormal } =
      body.surfaces.sockets.fistRight;
    const reach: IAutoMovieMotionHumanReach.IMeasured =
      requireMotionValue(AutoMovieMotionHumanReach.prepareMeasure(context, {
        limb: props.limb,
        side: props.side,
        target,
        effector: props.goal.effector,
      })(at));
    const fall: number = (2 * props.follow) / speed;
    const duration: number = at - start;
    const coordinated: IAutoMovieMotionHumanVariation.ICoordinated = requireMotionValue(AutoMovieMotionHumanVariation.coordination(context, {
      segments: 3,
      duration,
    }));
    const travel: number = AutoMovieEngineVector3.distance(
      AutoMovieMotionHumanHandFrame.prepareOfPose(body, "right", "fist")(
        context.entry.pose,
      ).point,
      target.transform.position,
    );
    assert.ok(part.tracks.length === 1 &&
        limb.limb === "rightArm" &&
        at === 0.4 &&
        hit > 0 &&
        limb.rotation.times[hit] === at &&
        limb.position.times.at(-1) === end &&
        reach.lean === 0 &&
        reach.step === 0 &&
        part.events.length === 1 &&
        part.events[0]!.name === "contact" &&
        nclose(part.events[0]!.time, at), "one right arm track hits at 0.4 seconds without lean or step");
    const contact: IAutoMovieVector3 = positionCoefficient(limb, hit, 0);
    const rotation: IAutoMovieQuaternion = rotationAtKey(limb, hit);
    assert.ok(vclose(
        fistPoint(contact, rotation, fistOffset),
        target.transform.position,
      ) &&
        vclose(AutoMovieEngineQuaternion.rotateVector(rotation, fistNormal), {
          x: 0,
          y: 1,
          z: 0,
        }), "the fist sits on the target with its normal along +Y");
    const windup: number =
      Math.min(duration / 2, travel / speed) * coordinated.gains[0]!;
    const stopped: IAutoMovieVector3 = { x: 0, y: 0, z: 0 };
    // Pass keys refine the drive's last stretch before the contact, so the
    // wind-up key is found by its second.
    const ready: number = limb.position.times.findIndex(
      (time: number): boolean => nclose(time, at - windup),
    );
    assert.ok(ready >= 0 &&
        ready < hit &&
        vclose(
          AutoMovieEngineVector3.subtract(
            positionCoefficient(limb, ready, 0),
            contact,
          ),
          { x: 0, y: 0, z: -(speed * windup) / 2 },
        ) &&
        vclose(positionCoefficient(limb, ready, 1), stopped) &&
        nclose(limb.position.times[hit + 1]!, at + fall) &&
        vclose(
          AutoMovieEngineVector3.subtract(
            positionCoefficient(limb, hit + 1, 0),
            contact,
          ),
          { x: 0, y: 0, z: props.follow },
        ) &&
        vclose(positionCoefficient(limb, hit + 1, 1), stopped), "the wind-up and follow-through stop on the drive line");
    const quarterShare: number = 53 / 512;
    const wrist: (t: number) => IAutoMovieVector3 = preparePosition(limb);
    assert.ok(vclose(velocityAt(wrist, at), { x: 0, y: 0, z: speed }, 1e-3) &&
        vclose(
          velocityAt(wrist, at - (3 * windup) / 4),
          { x: 0, y: 0, z: speed * quarterShare },
          1e-3,
        ) &&
        vclose(
          velocityAt(wrist, at + fall / 4),
          { x: 0, y: 0, z: speed * (1 - quarterShare) },
          1e-3,
        ), "the wrist hits at 5 m/s along +Z and gains and loses speed on minimum-jerk profiles");

    const chamber: IAutoMovieVector3 = AutoMovieEngineVector3.add(
      fistPoint(positionCoefficient(limb, ready, 0), rotationAtKey(limb, ready), fistOffset),
      { x: -0.05 * armLength, y: 0.035 * armLength, z: 0 },
    );
    const curved: IAutoMovieMotionHumanPreparedLimb = strikeLimb(
      requireMotionValue(AutoMovieMotionHumanReach.strike(context, {
        ...props,
        windup: {
          target: { type: "world", transform: { ...target.transform, position: chamber } },
        },
      })),
    );
    const curvedReady: number = curved.position.times.indexOf(limb.position.times[ready]!);
    const curvedHit: number = curved.position.times.indexOf(at);
    assert.ok(curvedReady >= 0 && curvedHit > curvedReady);
    assert.ok(vclose(fistPoint(
      positionCoefficient(curved, curvedReady, 0),
      rotationAtKey(curved, curvedReady),
      fistOffset,
    ), chamber));
    assert.ok(vclose(fistPoint(
      positionCoefficient(curved, curvedHit, 0),
      rotationAtKey(curved, curvedHit),
      fistOffset,
    ), target.transform.position));
    assert.ok(vclose(velocityAt(preparePosition(curved), at), { x: 0, y: 0, z: speed }, 1e-3));

    const turned: IAutoMovieQuaternion =
      AutoMovieEngineQuaternion.prepareAxisAngle({ x: 1, y: 0, z: 0 })(30);
    const wound: IAutoMovieMotionHumanPreparedLimb = strikeLimb(
      requireMotionValue(AutoMovieMotionHumanReach.strike(context, {
        ...props,
        windup: { rotation: turned },
      })),
    );
    const woundHit: number = wound.position.times.indexOf(at);
    const expected: IAutoMovieQuaternion = AutoMovieEngineQuaternion.prepareSlerp(
      turned,
      rotation,
    )(coordinated.gains[2]!);
    const woundRotation: IAutoMovieQuaternion = rotationAtKey(wound, woundHit);
    const woundContact: IAutoMovieVector3 = positionCoefficient(
      wound,
      woundHit,
      0,
    );
    assert.ok(woundHit > 0 &&
        wound.rotation.times[woundHit] === at &&
        qclose(woundRotation, expected, 1e-9) &&
        vclose(
          fistPoint(woundContact, woundRotation, fistOffset),
          target.transform.position,
          1e-9,
        ) &&
        coordinated.uses.every((use) =>
          part.variations.some((reported) => reported.key === use.key),
        ), "the attitude gain turns the hand while the fist stays on the target");

    const impact: number = 0.78;
    // The longer run starts near the shoulder's Z plane. Keep the folded wrist
    // outboard and high enough for the fist-up attitude at that first key.
    const landedTarget: IAutoMovieMotionFrameTargetWorld = {
      type: "world",
      transform: {
        position: {
          x: shoulder.x - 0.39 * armLength,
          y: shoulder.y - 0.088 * armLength,
          z: target.transform.position.z,
        },
        rotation: target.transform.rotation,
      },
    };
    const landing: IAutoMovieMotionHumanPreparedLimb = strikeLimb(
      requireMotionValue(AutoMovieMotionHumanReach.strike(context, {
        ...props,
        impact,
        goal: { ...props.goal, target: landedTarget },
      })),
    );
    const landedHit: number = landing.position.times.indexOf(at);
    const fraction: number = (1 + Math.sqrt(1 - Math.sqrt(impact))) / 2;
    const covered: number =
      fraction ** 3 * (10 - 15 * fraction + 6 * fraction ** 2);
    const distance: number = props.follow / (1 - covered);
    const transit: number = (1.875 * distance * impact) / speed;
    const peakAt: number = at + (0.5 - fraction) * transit;
    const stop: number = at + (1 - fraction) * transit;
    const landedContact: IAutoMovieVector3 = positionCoefficient(
      landing,
      landedHit,
      0,
    );
    // Pass keys refine the drive's last stretch before the contact, so the
    // drive's start key is found by its second, as the wind-up's is above.
    const driven: number = landing.position.times.findIndex(
      (time: number): boolean => nclose(time, at - fraction * transit),
    );
    assert.ok(landedHit > 0 &&
        driven >= 0 &&
        driven < landedHit &&
        landing.rotation.times[landedHit] === at &&
        vclose(
          fistPoint(landedContact, rotationAtKey(landing, landedHit), fistOffset),
          landedTarget.transform.position,
        ) &&
        nclose(
          landing.position.times[landedHit + 1]!,
          at + (1 - fraction) * transit,
        ) &&
        vclose(
          AutoMovieEngineVector3.subtract(
            positionCoefficient(landing, driven, 0),
            landedContact,
          ),
          { x: 0, y: 0, z: -distance * covered },
        ) &&
        vclose(
          AutoMovieEngineVector3.subtract(
            positionCoefficient(landing, landedHit + 1, 0),
            landedContact,
          ),
          { x: 0, y: 0, z: props.follow },
        ) &&
        vclose(positionCoefficient(landing, landedHit + 1, 1), stopped), "the impact share places the two boundary keys around the exact hit");
    const aroundPeak: number = transit / 10;
    const landedWrist: (t: number) => IAutoMovieVector3 = preparePosition(
      landing,
    );
    assert.ok(vclose(velocityAt(landedWrist, at), { x: 0, y: 0, z: speed }, 1e-3) &&
        vclose(
          velocityAt(landedWrist, peakAt),
          { x: 0, y: 0, z: speed / impact },
          1e-3,
        ) &&
        velocityAt(landedWrist, peakAt - aroundPeak).z < speed / impact &&
        velocityAt(landedWrist, peakAt + aroundPeak).z < speed / impact, "the past-peak wrist reaches 5 m/s along +Z after its 5 / 0.78 m/s peak");
    assert.ok(AutoMovieEngineVector3.distance(wrist(at + fall), wrist(at + fall + 1e-3)) <
        1e-6 &&
        AutoMovieEngineVector3.distance(landedWrist(stop), landedWrist(stop + 1e-3)) <
          1e-6, "after each stop the wrist drifts less than one micrometre in one millisecond");
    const speedRefusal: ReturnType<typeof readMotionFinding> = readMotionFinding(
      AutoMovieMotionHumanReach.strike(context, {
          ...props,
          drive: { type: "speed", speed: 0 },
        }),
    );
    const followRefusal: ReturnType<typeof readMotionFinding> = readMotionFinding(
      AutoMovieMotionHumanReach.strike(context, { ...props, follow: 5 }),
    );
    assert.ok(speedRefusal?.kind === "parameter" && speedRefusal.axis === "drive.speed", "zero drive speed is refused");
    assert.ok(followRefusal?.kind === "parameter" && followRefusal.axis === "follow", "a follow-through beyond the return is refused");
  });
});

/**
 * A staged sleeve passes the hand through the aperture in either direction.
 *
 * Scenarios:
 * 1. A rigid sleeve aligns the displayed grip at the cue in either direction.
 * 2. Reversed cues, unknown openings and unsupported footwear entry refuse.
 * 3. A soft sleeve cannot use its rigid rest aperture as a passage target.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Names the staged passes and the conditions that refuse.
 * @evidence contracts/development/testing.md#behavioral-verification Exercises measurement and preparation through Reach against typed garment fixtures.
 * @evidence contracts/development/testing.md#independent-expectations Reads the displayed grip against the jacket's local opening plane and places the soft rim away from that plane.
 */
describe("reach thread", () => {
  test("A staged sleeve passes the hand through the aperture in either direction", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const context: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
    );
    const posed = body.poseResolution.resolveMap(context.entry.pose);
    const shoulder = AutoMovieEngineVector3.prepareLerp(
      posed[AutoMovieEngineBoneIndex.leftUpperArm]!.worldPosition,
      posed[AutoMovieEngineBoneIndex.rightUpperArm]!.worldPosition,
    )(0.5);
    const model = requireArchetypeFixture(AutoMovieArchetypeStageJacket.create({
      id: "jacket",
      width: 0.39,
      depth: 0.3,
      sleeveWidth: 0.19,
      sleeveLength: 0.04,
      length: 0.48,
      zipTravel: 0.15,
    }));
    const jacket: IAutoMovieMotionHumanProp = AutoMovieMotionHumanObject.prop(
      "jacket",
      model,
      {
        at: { x: shoulder.x, y: shoulder.y - 0.085, z: shoulder.z + 0.1 },
        yaw: 0,
      },
    );
    const entry: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
      {
        props: [jacket],
      },
    );
    const opening: IAutoMovieAffordance = model.affordance("leftSleeveOpening");
    const aperture = AutoMovieEngineRigidTransform.prepareCompose(jacket.frame)({
      position: opening.frame.translation,
      rotation: opening.frame.rotation,
    });
    const relative = AutoMovieEngineRigidTransform.prepareRelative(aperture);
    const display = AutoMovieMotionHumanPosture.prepareDisplay(body);
    for (const direction of ["on", "off"] as const) {
      const input = {
        limb: "leftArm",
        garment: jacket.subject,
        opening: opening.id,
        direction,
      } as const;
      const measured = requireMotionValue(AutoMovieMotionHumanReach.measureThread(entry, input));
      assert.ok(0 < measured.opening && measured.opening < measured.clear);
      assert.ok(measured.clear < measured.end);
      const phases: IAutoMovieMotionHumanPhases<"start" | "end" | "approach" | "opening" | "clear"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(entry, {
        phases: [
          {
            name: "approach",
            length: 2 * measured.opening,
            fixed: true,
            event: false,
          },
          {
            name: "opening",
            length: 2 * (measured.clear - measured.opening),
            fixed: true,
            event: false,
          },
          {
            name: "clear",
            length: measured.end - measured.clear,
            fixed: true,
            event: false,
          },
        ],
      }));
      const props = {
        ...input,
        phases,
        times: { opening: "opening", clear: "clear" },
      } as const;
      const part: IAutoMovieMotionHumanPreparedPart = requireMotionValue(AutoMovieMotionHumanReach.thread(
        entry,
        props,
      ));
      const start: number = phases.time("opening");
      const clear: number = phases.time("clear");
      assert.deepEqual(part.events, [
        { name: "opening", time: start },
        { name: "clear", time: clear },
      ]);
      const motion: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(
        entry,
        {
          phases,
          base: preparedMotion.part(),
          parts: [part],
        },
      ));
      const read = AutoMovieMotionHumanEvaluator.prepareRead(body, motion);
      const gripPoint = (wrist: IAutoMovieResolvedBone): IAutoMovieVector3 => {
        const point: IAutoMovieVector3 = AutoMovieEngineRigidTransform.preparePoint({
          position: wrist.worldPosition, rotation: wrist.worldRotation,
        })(body.surfaces.sockets.gripLeft.point);
        return relative({
          position: point,
          rotation: wrist.worldRotation,
        }).position;
      };
      const grip = (time: number): IAutoMovieVector3 => {
        const bones = body.poseResolution.resolveMap(
          display(read(time, [], undefined, entry.entry.posture)),
        );
        return gripPoint(bones[AutoMovieEngineBoneIndex.leftHand]!);
      };
      const crossing: IAutoMovieVector3 = grip(start);
      const passed: IAutoMovieVector3 = grip(clear);
      assert.ok(
        Math.abs(crossing.z) <= AutoMovieEngineFilmTolerance.SITE,
        `the posed ${direction} grip misses the opening plane by ${crossing.z} m`,
      );
      assert.ok(Math.abs(crossing.x) < opening.width! / 2);
      assert.ok(0 < crossing.y && crossing.y < opening.height!);
      assert.ok((direction === "on" ? -passed.z : passed.z) > 0.02);
      assert.ok(
        AutoMovieEngineVector3.distance(
          grip(0), gripPoint(posed[AutoMovieEngineBoneIndex.leftHand]!),
        ) <= AutoMovieEngineFilmTolerance.SITE,
        "the approach starts at the displayed entry grip",
      );
      assert.ok(nclose(grip(start).z, crossing.z));
      const badClock = readMotionFinding(
        AutoMovieMotionHumanReach.thread(entry, {
          ...props,
          times: { opening: "clear", clear: "opening" },
        }),
      );
      assert.equal(badClock.path, "times");
      const missing = readMotionFinding(
        AutoMovieMotionHumanReach.measureThread(entry, {
          ...input,
          opening: "missing",
        }),
      );
      assert.equal(missing.kind, "affordance");
      assert.equal(missing.path, "opening");
    }
    const standing = readMotionFinding(
      AutoMovieMotionHumanReach.measureThread(entry, {
        limb: "leftLeg",
        garment: jacket.subject,
        opening: "opening",
        direction: "off",
      }),
    );
    assert.equal(standing.kind, "base");
    assert.equal(standing.path, "base");

    const cloth: IAutoMovieMotionHumanProp = {
      ...jacket,
      soft: {
        type: "indexed-cloth",
        version: 1,
        id: "displaced-rim",
        units: "meter",
        rest: [2, 0, 0, 2, 0.2, 0, 2, 0.2, 0.2],
        mass: [0.01, 0.01, 0.01],
        indices: [0, 1, 2],
        rims: { [opening.id]: 0 },
        solver: {
          fixedStepDuration: 1 / 60,
          gravity: { x: 0, y: 0, z: 0 },
          drag: 0,
          iterations: 2,
          stretchCompliance: 0.001,
          referenceSpeed: 0.025,
          maxSteps: 180,
        },
        anchors: [],
        states: [],
        colliders: [],
        wind: null,
        selfCollision: false,
      },
    };
    const softEntry: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
      { props: [cloth], posture: entry.entry.posture, pose: entry.entry.pose },
    );
    const input = {
      limb: "leftArm",
      garment: cloth.subject,
      opening: opening.id,
    } as const;
    const phases: IAutoMovieMotionHumanPhases<"start" | "end" | "approach" | "opening" | "clear"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(softEntry, {
      phases: [
        { name: "approach", length: 1, fixed: true, event: false },
        { name: "opening", length: 1, fixed: true, event: false },
        { name: "clear", length: 1, fixed: true, event: false },
      ],
    }));
    for (const prepare of [
      () => AutoMovieMotionHumanReach.measureThread(softEntry, input),
      () =>
        AutoMovieMotionHumanReach.thread(softEntry, {
          ...input,
          phases,
          times: { opening: "opening", clear: "clear" },
        }),
    ]) {
      const refusal = readMotionFinding(prepare());
      assert.equal(refusal.kind, "affordance");
      assert.equal(refusal.path, "opening");
      assert.equal(refusal.value, opening.id);
    }
  });
});

/**
 * Pin the seated exchange to the caller's clock and retain its two supports.
 *
 * Scenarios:
 * 1. Begin with the displayed fingers touching the rear pull's solid.
 *    Check the natural clock and extend approach and insertion independently.
 * 2. The heel moves from above the opening to its seat as custody changes.
 * 3. The pelvis and opposite foot keep their supports through insertion.
 * 4. Seeking through the prepared passage does not read the entry shoe again.
 *    The retreat starts on the hand pose at the custody transfer.
 * 5. An entry hold on another site, or a hand holding another prop, refuses.
 *
 * The cases share one staged entry and one prepared passage.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Describe the held entry, independently placed passage and supports that stay planted.
 * @evidence contracts/development/testing.md#behavioral-verification Prepare the timed passage on a seated entry and resolve the displayed bones and shoe displacement.
 * @evidence contracts/development/testing.md#independent-expectations The pull collider checks closure, the clock fixes custody transfer, and the aperture and heel seat define the displayed clearance.
 */
describe("reach thread footwear", () => {
  /** Resolve a body socket on the bone it rides. */
  function socketPoint(
    socket: IAutoMovieHumanoidSurfaces.IFrame,
    bones: IAutoMovieResolvedBones,
  ): IAutoMovieVector3 {
    return AutoMovieEngineKinematics.prepareResolveAutoMovieHumanoidSurfacePoint(socket)(
      bones[AutoMovieEngineBoneIndex[socket.bone]]!,
    );
  }

  /** Run an async preparation once and share its result across the cases. */
  function once<T>(prepare: () => Promise<T>): () => Promise<T> {
    let pending: Promise<T> | undefined;
    return (): Promise<T> => (pending ??= prepare());
  }

  /** The seated entry, its held shoe and the thread request, staged once. */
  const stage = once(async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const fixture = footwearEntryFixture(body);
    const input = {
      limb: "rightLeg",
      garment: fixture.shoe.subject,
      opening: "opening",
      held: { hand: "left", site: "hold" },
    } as const;
    return { body, ...fixture, input };
  });

  /** The passage's natural clock, measured once. */
  const measure = once(async () => {
    const { entry, input } = await stage();
    return requireMotionValue(AutoMovieMotionHumanReach.measureThread(entry, input));
  });

  test("An entry hold on another site or of another prop is refused", async () => {
    const { entry, input } = await stage();
    for (const selected of [{ site: "heelLeft" }, {}]) {
      const declined = AutoMovieMotionHumanReach.measureThread(
        { ...entry, entry: { ...entry.entry, holdSites: { left: selected } } }, input,
      );
      assert.equal(declined.value, null);
      const finding = readMotionFinding(declined);
      assert.deepEqual([finding.kind, finding.path], ["parameter", "site"]);
    }
    const declined = AutoMovieMotionHumanReach.measureThread({
      ...entry,
      entry: { ...entry.entry, holds: { left: "other" }, holdSites: { left: { site: "heelLeft" } } },
    }, input);
    assert.equal(declined.value, null);
    const finding = readMotionFinding(declined);
    assert.deepEqual([finding.kind, finding.path], ["affordance", "prop"]);
  });

  test("The passage's natural clock opens, clears and ends at its measured seconds", async () => {
    const measured = await measure();
    assert.ok(nclose(measured.opening, 1.796));
    assert.ok(nclose(measured.clear, 2.3));
    assert.ok(nclose(measured.end, 3.64));
  });

  /** The passage on an extended clock, prepared once, counting entry shoe reads. */
  const passage = once(async () => {
    const { body, entry, shoe, held, input } = await stage();
    const measured = await measure();
    const phases: IAutoMovieMotionHumanPhases<"start" | "end" | "approach" | "insert" | "seated"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(entry, {
      phases: [
        {
          name: "approach",
          length: 1.2 * measured.opening,
          fixed: true,
          event: false,
        },
        {
          name: "insert",
          length: 1.4 * (measured.clear - measured.opening),
          fixed: true,
          event: false,
        },
        {
          name: "seated",
          length: measured.end - measured.clear,
          fixed: true,
          event: false,
        },
      ],
    }));
    const counter = { frames: 0 };
    const settled: IAutoMovieMotionHumanActionContext = {
      ...entry,
      settled: true as const,
      prop: (subject): IAutoMovieMotionHumanPropReader => {
        const reader: IAutoMovieMotionHumanPropReader = entry.prop(subject);
        return {
          ...reader,
          frame: (second): IAutoMovieRigidTransform => {
            ++counter.frames;
            return reader.frame(second);
          },
        };
      },
    };
    const part = requireMotionValue(AutoMovieMotionHumanReach.thread(settled, {
      ...input,
      phases,
      times: { opening: "insert", clear: "seated" },
    }));
    const motion: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(settled, {
      phases,
      base: part,
      parts: [],
    }));
    const read = AutoMovieMotionHumanEvaluator.prepareRead(body, motion);
    const prepared: number = counter.frames;
    const display = motionActionContext.prepareDisplay(body);
    const sockets = body.surfaces.sockets;
    return {
      shoe,
      sockets,
      phases,
      part,
      motion,
      display,
      counter,
      prepared,
      opening: phases.time("insert"),
      clear: phases.time("seated"),
      before: body.poseResolution.resolveMap(entry.entry.pose),
      grip: part.contacts.find(({ kind, support }) =>
        kind === "grip" && support.kind === "prop" && support.subject === shoe.subject),
      gripFrame: (bones: IAutoMovieResolvedBones): IAutoMovieRigidTransform => ({
        position: socketPoint(sockets.gripLeft, bones),
        rotation: bones[AutoMovieEngineBoneIndex.leftHand]!.worldRotation,
      }),
      readBones: (time: number): IAutoMovieResolvedBones =>
        display(read(time, [], undefined, held)).bones,
    };
  });

  test("Approach and insertion extend independently, and the plan keeps custody, seat and plant windows", async () => {
    const { shoe, phases, part, grip, opening, clear } = await passage();
    assert.equal(
      part.events.find(({ name }) => name === "opening")?.time,
      opening,
    );
    assert.equal(part.events.find(({ name }) => name === "clear")?.time, clear);
    assert.ok(nclose(part.wears[0]!.start * phases.end, clear));
    assert.equal(part.wears[0]!.bone, "rightFoot");
    assert.equal(part.wears[0]!.prop, shoe.subject);
    assert.ok(
      part.contacts.some(
        ({ kind, start, end }) => kind === "seat" && start === 0 && end === 1,
      ),
    );
    assert.ok(part.contacts.some(({ part, kind, start, end }) =>
      part === "leftFoot" && kind === "plant" && start === 0 && end === 1));

    assert.ok(grip?.inHand);
    assert.equal(grip.part, "leftHand");
    assert.equal(grip.start, 0);
    assert.ok(nclose(grip.end * phases.end, clear));
  });

  test("The seat, heel and ball keep their supports through insertion and recovery", async () => {
    const { sockets, phases, motion, display, before, readBones, opening, clear } =
      await passage();
    const supports = [sockets.seat, sockets.heelLeft, sockets.ballLeft];
    const supported = supports.map((socket) => socketPoint(socket, before));
    // Check both the heel and ball through the change of pelvic pitch and
    // while the other foot leaves the floor. The same seat socket must bear
    // throughout, including during the recovery after custody changes.
    const supportTimes: readonly number[] = [
      0,
      opening / 2,
      opening,
      (opening + clear) / 2,
      clear,
      (clear + phases.end) / 2,
      phases.end,
    ];
    for (const time of [phases.end, ...supportTimes, opening]) {
      const bones: IAutoMovieResolvedBones = readBones(time);
      for (const [i, socket] of supports.entries()) {
        const error: number = AutoMovieEngineVector3.distance(
          socketPoint(socket, bones),
          supported[i]!,
        );
        const within: boolean =
          error <= (i === 0 ? AutoMovieEngineFilmTolerance.SITE : AutoMovieEngineFilmTolerance.SLIP);
        let detail: string = "";
        if (!within && socket === sockets.heelLeft) {
          const track = motion.tracks.find(({ type }) => type === "posture");
          const open = track?.type === "posture" ? track.read(time) : undefined;
          const foot = (sample: IAutoMovieResolvedBones) => ({
            ankle: AutoMovieEngineRigidTransform.bone(
              sample[AutoMovieEngineBoneIndex.leftFoot]!,
            ),
            heel: socketPoint(sockets.heelLeft, sample),
            ball: socketPoint(sockets.ballLeft, sample),
          });
          detail = `\n${JSON.stringify({
          entered: foot(before),
          displayed: foot(bones),
          supportGoal: open?.limbs.leftLeg ?? null,
          cold: open === undefined ? null : foot(display(open).bones),
        })}`;
        }
        assert.ok(
          within,
          `${socket.bone} moved ${error} m off its support at ${time} s${detail}`,
        );
      }
    }
  });

  test("The heel moves from above the opening to its seat as custody changes", async () => {
    const { shoe, sockets, grip, before, gripFrame, readBones, opening, clear } =
      await passage();
    const displacement = grip!.inHand!;
    const heldOffset = AutoMovieEngineRigidTransform.prepareRelative(gripFrame(before))(
      shoe.frame,
    );
    const sites = shoe.affordances!;
    const apertureHeight: number = sites.find(
      ({ id }) => id === "opening",
    )!.frame.translation.y;
    const heelSeatHeight: number = sites.find(
      ({ id }) => id === "wear",
    )!.frame.translation.y;
    for (const time of [opening, clear]) {
      const bones: IAutoMovieResolvedBones = readBones(time);
      const hand = gripFrame(bones);
      const shifted = AutoMovieEngineRigidTransform.prepareCompose(hand)(
        displacement(time / clear, hand),
      );
      const shell = AutoMovieEngineRigidTransform.prepareCompose(shifted)(
        heldOffset,
      );
      const heel = AutoMovieEngineRigidTransform.prepareRelative(shell)({
        position: socketPoint(sockets.heelRight, bones),
        rotation: shell.rotation,
      }).position;
      if (time === opening) assert.ok(heel.y > apertureHeight);
      else assert.ok(nclose(heel.y, heelSeatHeight, AutoMovieEngineFilmTolerance.SITE));
    }
  });

  test("The retreat starts on the hand pose at the custody transfer, and seeking reads no entry shoe", async () => {
    const { gripFrame, readBones, clear, counter, prepared } = await passage();
    assert.ok(prepared > 0);
    const release = gripFrame(readBones(clear));
    for (const time of [clear + 1e-6, clear - 1e-6]) {
      const hand = gripFrame(readBones(time));
      assert.ok(
        AutoMovieEngineVector3.distance(hand.position, release.position) <=
          AutoMovieEngineFilmTolerance.SITE,
      );
      assert.ok(
        AutoMovieEngineQuaternion.angle(hand.rotation, release.rotation) <=
          (AutoMovieEngineFilmTolerance.SITE_ATTITUDE * Math.PI) / 180,
      );
    }
    assert.equal(counter.frames, prepared);
  });
});

/**
 * The posed free hand crosses an independently held and flexing glove cuff.
 *
 * Scenarios:
 * 1. The displayed palm takes the cuff centre at its off-grid film cue and
 *    the digits' posed solids enter the common chamber.
 * 2. The holder keeps its cloth pin and the wearer's two feet stay planted.
 * 3. An otherwise equivalent cuff with too little room refuses.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Names the cuff cue, material and capture of the hand.
 * @evidence contracts/development/testing.md#behavioral-verification Composes Reach and a separate material solve through Performance, then reads displayed palm, finger solids and cloth.
 * @evidence contracts/development/testing.md#independent-expectations Uses the fixture's known plane and material walls plus posed segment distances without calling Reach's measurements.
 */
describe("reach thread glove", () => {
  const rotation = { x: 0, y: 0, z: 0, w: 1 };

  const origin: IAutoMovieVector3 = { x: 0, y: 0, z: 0 };

  const ready: number = 0.37 + 0.62;

  const opening: number = ready + 0.23;

  const clear: number = opening + 0.28;

  const end: number = clear + 0.12;

  const chamber: number = 0.26;

  const vector: typeof AutoMovieEngineVector3 = AutoMovieEngineVector3;

  function perform(
    wearer: IAutoMovieMotionHumanPerformer,
    { glove, holder, guide }: IGloveFixture,
    source?: AutoMovieMotionHumanPerformance,
  ): AutoMovieMotionHumanPerformance {
    const particles = source === undefined ? undefined : requireMotionValue(source.soft(glove.subject));
    function stopped(context: IAutoMovieMotionHumanActionContext, length: number): IAutoMovieMotionHumanPrepared {
      const phases: IAutoMovieMotionHumanPhases<"start" | "end" | "wait"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
        phases: [{ name: "wait", length, fixed: true, event: false }],
      }));
      return requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
        phases,
        base: AutoMovieMotionHumanBase.entered(context, { phases }),
        parts: [],
      }));
    }
    return new AutoMovieMotionHumanPerformance({
      seed: "glove", performers: [wearer, holder], props: [glove, guide],
      composition: AutoMovieEngineComposition.parallel(
        AutoMovieMotionHumanChain.subject(holder.subject).play({
          name: "hold", params: {}, template: (context): IAutoMovieMotionHumanPrepared => stopped(context, end),
        }).node,
        AutoMovieMotionHumanChain.subject(wearer.subject).play({
          name: "wait", params: {}, template: (context): IAutoMovieMotionHumanPrepared => stopped(context, 0.37),
        }).play({
          name: "insert", params: {},
          template(context: IAutoMovieMotionHumanActionContext) {
            const phases: IAutoMovieMotionHumanPhases<"start" | "end" | "approach" | "ready" | "opening" | "clear"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
              phases: [
                { name: "approach", length: 0.62, fixed: true, event: false },
                { name: "ready", length: 0.23, fixed: true, event: false },
                { name: "opening", length: 0.28, fixed: true, event: false },
                { name: "clear", length: 0.12, fixed: true, event: false },
              ],
            }));
            const part = particles === undefined ? undefined : AutoMovieMotionHumanReach.thread(context, {
                phases, times: { opening: "opening", clear: "clear" },
                limb: "leftArm", garment: glove.subject, opening: "cuff",
                material: { ready: "ready", end: source!.end, glove: { particles } },
            });
            const motion: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
              phases, base: AutoMovieMotionHumanBase.entered(context, { phases }),
              parts: part?.value == null ? [] : [part.value],
            }));
            return part?.success === false ? { ...part, value: motion } : motion;
          },
        }).node,
      ),
    });
  }

  /** The common chamber terminates at five separate, closed digit pockets. */
  function fixture(
    wearer: IAutoMovieMotionHumanPerformer,
    grip: IAutoMovieVector3,
    centre: IAutoMovieVector3,
    breadth: number,
    thickness: number,
  ): IGloveFixture {
    const width: number = 11;
    const height: number = 3;
    const nodes: IAutoMovieVector3[] = [];
    const indices: number[] = [];
    function point(x: number, y: number, z: number): number {
      return nodes.push({
        x: centre.x + breadth * (2 * x / width - 1),
        y: centre.y + thickness * (2 * y / height - 1),
        z: centre.z + z,
      }) - 1;
    }
    function face(a: number, b: number, c: number, d: number): void {
      indices.push(a, b, c, a, c, d);
    }
    const boundary: [number, number][] = [];
    for (let x: number = 0; x < width; ++x) boundary.push([x, 0]);
    for (let y: number = 0; y < height; ++y) boundary.push([width, y]);
    for (let x: number = width; x > 0; --x) boundary.push([x, height]);
    for (let y: number = height; y > 0; --y) boundary.push([0, y]);
    const cuff: number[] = boundary.map(([x, y]): number => point(x, y, 0));
    const seam: number[] = boundary.map(([x, y]): number =>
      point(x, y, chamber / 2),
    );
    const front: number[][] = Array.from(
      { length: height + 1 },
      (_, y): number[] =>
        Array.from({ length: width + 1 }, (_, x): number => point(x, y, chamber)),
    );
    const outer: number[] = boundary.map(([x, y]): number => front[y]![x]!);
    for (const [i, first] of cuff.entries()) {
      const next: number = (i + 1) % cuff.length;
      face(first, cuff[next]!, seam[next]!, seam[i]!);
      face(seam[i]!, seam[next]!, outer[next]!, outer[i]!);
    }
    for (let y: number = 0; y < height; ++y)
      for (let x: number = 0; x < width; ++x) {
        const ring: number[] = [
          front[y]![x]!,
          front[y]![x + 1]!,
          front[y + 1]![x + 1]!,
          front[y + 1]![x]!,
        ];
        if ((y !== 1 || ![1, 3, 5, 7].includes(x)) && (y !== 0 || x !== 9)) {
          const [a, b, c, d] = ring;
          face(a!, b!, c!, d!);
          continue;
        }
        const tip: number[] = [[x, y], [x + 1, y], [x + 1, y + 1], [x, y + 1]].map(
          ([column, row]): number =>
            point(column!, row!, chamber + (y === 0 ? 0.037 : 0.058)),
        );
        for (const [i, first] of ring.entries()) {
          const next: number = (i + 1) % ring.length;
          face(first, ring[next]!, tip[next]!, tip[i]!);
        }
        const [a, b, c, d] = tip;
        face(a!, b!, c!, d!);
      }

    const pick: number = cuff[width]!;
    const ear: number = cuff[width + height]!;
    const marker: IAutoMovieVector3 = nodes[pick]!;
    const corner: IAutoMovieVector3 = nodes[ear]!;
    const holder: IAutoMovieMotionHumanPerformer = {
      ...wearer,
      subject: "holder",
      at: vector.subtract(marker, grip),
    };
    const guide: IAutoMovieMotionHumanProp = {
      subject: "cuff-guide",
      frame: { position: corner, rotation },
      points: {},
      motion(t: number): IAutoMovieRigidTransform {
        return {
          position: {
            ...corner,
            y: corner.y - Math.min(thickness * 0.22, 0.028) * (t / end),
          },
          rotation,
        };
      },
    };
    const anchors: IAutoMovieSoftAnchor[] = nodes.map((_, particle): IAutoMovieSoftAnchor => {
      if (particle === pick) return {
        id: "holding-hand", particle, position: null,
        binding: { kind: "actor-bone", actor: holder.subject, bone: "rightHand", offset: wearer.body.surfaces.sockets.gripRight.point },
      };
      if (particle === ear) return {
        id: "flexing-cuff", particle, position: null,
        binding: { kind: "node", node: guide.subject, offset: origin },
      };
      return { id: `staging-${particle}`, particle, position: null };
    });
    const glove: IAutoMovieMotionHumanProp = {
      subject: "glove",
      frame: { position: origin, rotation },
      points: {},
      soft: {
        type: "indexed-cloth",
        version: 1,
        id: "glove-fabric",
        units: "meter",
        rest: nodes.flatMap(({ x, y, z }): number[] => [x, y, z]),
        mass: nodes.map((): number => 0.004),
        indices,
        rims: { cuff: pick },
        anchors,
        states: [],
        colliders: [],
        wind: null,
        selfCollision: false,
        solver: {
          fixedStepDuration: 0.04,
          gravity: { x: 0, y: -2, z: 0 },
          drag: 0.06,
          iterations: 4,
          stretchCompliance: 0.004,
          referenceSpeed: 0.025,
          maxSteps: 64,
        },
      },
    };
    return { glove, holder, guide, marker };
  }

  function socket(
    bones: IAutoMovieResolvedBones,
    bone: AutoMovieHumanoidBone,
    point: IAutoMovieVector3,
  ): IAutoMovieVector3 {
    return AutoMovieEngineRigidTransform.preparePoint(
      AutoMovieEngineRigidTransform.bone(bones[AutoMovieEngineBoneIndex[bone]]!),
    )(point);
  }

  interface IGloveFixture {
    glove: IAutoMovieMotionHumanProp;
    holder: IAutoMovieMotionHumanPerformer;
    guide: IAutoMovieMotionHumanProp;
    marker: IAutoMovieVector3;
  }

  test("The posed free hand crosses an independently held and flexing glove cuff", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const wearer: IAutoMovieMotionHumanPerformer = {
      body,
      subject: "wearer",
      at: origin,
      yaw: 0,
      proficiency: { type: "level", level: "trained" },
    };
    const rest = new AutoMovieMotionHumanPerformance({
      seed: "glove",
      performers: [wearer],
      props: [],
      composition: { type: "sequence", parts: [] },
    });
    const bones: IAutoMovieResolvedBones = rest.bones(wearer.subject)(0);
    const shoulder: IAutoMovieVector3 = bones[AutoMovieEngineBoneIndex.leftUpperArm]!.worldPosition;
    const centre: IAutoMovieVector3 = {
      x: shoulder.x + 0.09,
      y: shoulder.y - 0.3,
      z: shoulder.z + 0.34,
    };
    const grip: IAutoMovieVector3 = socket(
      bones,
      "rightHand",
      body.surfaces.sockets.gripRight.point,
    );
    const garment: IGloveFixture = fixture(wearer, grip, centre, 0.137, 0.116);
    const source: AutoMovieMotionHumanPerformance = perform(wearer, garment);
    const displayed: AutoMovieMotionHumanPerformance = perform(
      wearer,
      garment,
      source,
    );
    const cloth: (t: number) => IAutoMovieVector3[] =
      requireMotionValue(displayed.softRim(garment.glove.subject, "cuff"));
    const original: typeof cloth =
      requireMotionValue(source.softRim(garment.glove.subject, "cuff"));
    const show = displayed.bones(wearer.subject);
    const hold = displayed.bones(garment.holder.subject);
    const skin: IAutoMovieVector3 = body.surfaces.sockets.palmLeft.point;
    const tolerance: number = AutoMovieEngineFilmTolerance.SITE;
    const crossing: IAutoMovieVector3 = socket(show(opening), "leftHand", skin);
    const outline: IAutoMoviePlanarPoint = AutoMovieEnginePlanarGeometry.outlineCentroid(
      cloth(opening),
    );
    const findings: string[] = [];
    if (!vclose(crossing, { ...outline, z: centre.z }, tolerance))
      findings.push(`the palm missed the off-grid cuff centre by ${vector.distance(crossing, { ...outline, z: centre.z })} m`);
    const cuffShift: number = Math.max(
      ...cloth(opening).map((point, index) => vector.distance(point, cloth(0)[index]!)),
    );
    if (cuffShift < 0.015) findings.push(`the simulated cuff flexed by only ${cuffShift} m`);

    const supported: readonly AutoMovieHumanoidBone[] = ["leftFoot", "rightFoot"];
    const digits = body.colliders.segments.filter(({ bone }) =>
      /^left(?:Hand|Thumb|Index|Middle|Ring|Little)/.test(bone),
    );
    const prepared = digits.flatMap(({ bone, shapes, offset, rotation }) =>
      shapes.map((shape) => ({
        bone: bone as AutoMovieHumanoidBone,
        bounds: AutoMovieEnginePhysics.preparePhysicalShapeBounds(shape),
        distance: AutoMovieEnginePhysics.preparePhysicalShapeSegmentDistance(
          shape,
        ),
        local: { position: offset, rotation },
      })),
    );
    assert.ok(prepared.some(({ bone }) => bone === "leftThumbDistal"));
    assert.ok(prepared.some(({ bone }) => bone === "leftLittleDistal"));
    const heldAt: IAutoMovieVector3 = garment.marker;
    const leftWall: number = centre.x - 0.137;
    const rightWall: number = centre.x + 0.137;
    for (const time of [ready, opening, clear, end]) {
      const rim: IAutoMovieVector3[] = cloth(time);
      const shown: IAutoMovieResolvedBones = show(time);
      for (const bone of supported) {
        const index: number = AutoMovieEngineBoneIndex[bone];
        if (!vclose(shown[index]!.worldPosition, bones[index]!.worldPosition, tolerance))
          findings.push(`${bone} lost its support at ${time} s`);
      }
      const holding: IAutoMovieVector3 = socket(
        hold(time),
        "rightHand",
        body.surfaces.sockets.gripRight.point,
      );
      if (!vclose(rim[0]!, holding, tolerance) || !vclose(holding, heldAt, tolerance))
        findings.push(`the independent holding hand lost its cuff point at ${time} s`);
      if (rim.some((point, i) => !vclose(point, original(time)[i]!, tolerance)))
        findings.push(`the wearer changed the independently solved cuff at ${time} s`);
      for (const piece of prepared) {
        const frame: IAutoMovieRigidTransform = AutoMovieEngineRigidTransform.bone(
          shown[AutoMovieEngineBoneIndex[piece.bone]]!,
        );
        const pose: IAutoMovieRigidTransform = AutoMovieEngineRigidTransform.prepareCompose(frame)(
          piece.local,
        );
        const distance = piece.distance(pose);
        for (const [index, point] of rim.entries()) {
          const gap: number = distance(point, rim[(index + 1) % rim.length]!);
          if (gap < tolerance) findings.push(`${piece.bone} has only ${gap} m clearance at ${time} s`);
        }
        const { min, max } = piece.bounds(pose);
        if (time === ready && max.z >= centre.z)
          findings.push(`${piece.bone} reached the cuff before insertion`);
        if (time >= clear && (min.z <= centre.z || max.z >= centre.z + chamber ||
            min.x <= leftWall || max.x >= rightWall ||
            min.y <= centre.y - 0.116 || max.y >= centre.y + 0.116))
          findings.push(`${piece.bone} was outside the common fabric chamber at ${time} s`);
      }
    }
    assert.deepEqual(findings, []);

    const narrow: IGloveFixture = fixture(wearer, grip, centre, 0.022, 0.018);
    const tight: AutoMovieMotionHumanPerformance = perform(wearer, narrow);
    assert.ok(perform(wearer, narrow, tight).errors.some((error): boolean =>
      error.kind === "affordance" &&
      error.axis === "opening" && error.reason.includes("clearance")));
  });
});

/**
 * A patterned glove admits its own displayed tips through five separate mouths.
 *
 * Scenarios:
 * 1. Each distal solid settles in its own open-ended passage's closed tip.
 * 2. Substituting another digit's entrance is refused.
 * 3. A cloth wall crossing a settled tip between authored cues is refused.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Names the actual tip, swapped opening and moving wall outcomes.
 * @evidence contracts/development/testing.md#behavioral-verification Threads through the public action, evaluates the displayed joints and exercises two typed refusals.
 * @evidence contracts/development/testing.md#independent-expectations Known rectangular walls and sphere bounds determine each settled tip's location without reading the passage's measurements.
 */
describe("reach thread glove stalls", () => {
  type Digit = keyof IAutoMovieMotionHumanReach.IThreadGloveStalls;

  type Distal = `left${Capitalize<Digit>}Distal`;

  const LANES: readonly ILane[] = [
    { digit: "thumb", bone: "leftThumbDistal", x: -0.075 },
    { digit: "index", bone: "leftIndexDistal", x: -0.0375 },
    { digit: "middle", bone: "leftMiddleDistal", x: 0 },
    { digit: "ring", bone: "leftRingDistal", x: 0.0375 },
    { digit: "little", bone: "leftLittleDistal", x: 0.075 },
  ];

  const BALL: number = 0.002;

  const WIDTH: number = 0.015;

  const HEIGHT: number = 0.025;

  const MOUTH: number = 0.115;

  const END: number = 0.175;

  const STEP: number = 0.04;

  const v: typeof AutoMovieEngineVector3 = AutoMovieEngineVector3;

  /** Small, separated spheres make the independent rectangular oracle exact. */
  function withSmallColliders(
    body: IAutoMovieMotionHumanBody,
    posture: IAutoMovieMotionHumanPosture,
    palm: IAutoMovieVector3,
  ): IAutoMovieMotionHumanBody {
    const joints: IAutoMovieMotionHumanPosture["joints"] = { ...posture.joints };
    for (const { bone } of LANES) {
      joints[bone] = [0, 0, 0];
      if (bone === "leftThumbDistal") {
        joints.leftThumbMetacarpal = [-25, 0, 0];
        joints.leftThumbProximal = [0, 0, 0];
      } else {
        const digit = bone.slice(
          4,
          -"Distal".length,
        ) as "Index" | "Middle" | "Ring" | "Little";
        joints[`left${digit}Proximal`] = [0, 0, 0];
        joints[`left${digit}Intermediate`] = [0, 0, 0];
      }
    }
    const { bones: map } = motionActionContext.prepareDisplay(body)({
      ...posture,
      joints,
    });
    const wrist = AutoMovieEngineRigidTransform.bone(
      map[AutoMovieEngineBoneIndex.leftHand]!,
    );
    const point = AutoMovieEngineRigidTransform.preparePoint(wrist);
    const segments: IAutoMovieMotionHumanColliders.ISegment[] = [
      sphere("leftHand", palm, 0.012),
      sphere("leftLowerArm", ZERO, 0.012),
    ];
    for (const { bone, x } of LANES) {
      const frame = AutoMovieEngineRigidTransform.bone(
        map[AutoMovieEngineBoneIndex[bone]]!,
      );
      const world = point(v.add(palm, { x: 0.095, y: 0, z: -x }));
      const local = AutoMovieEngineRigidTransform.prepareRelative(frame)({
        ...ORIGIN,
        position: world,
      });
      segments.push(sphere(bone, local.position, BALL));
    }
    return {
      ...body,
      colliders: {
        bones: [...body.colliders.bones],
        segments: [
          ...body.colliders.segments.filter(({ bone }): boolean =>
            !/^left(?:Hand|LowerArm|Thumb|Index|Middle|Ring|Little)/.test(bone)),
          ...segments,
        ],
      },
    };
  }

  function sphere(
    bone: AutoMovieHumanoidBone,
    offset: IAutoMovieVector3,
    radius: number,
  ): IAutoMovieMotionHumanColliders.ISegment {
    return {
      bone,
      offset,
      rotation: ORIGIN.rotation,
      shapes: [
        {
          kind: "sphere",
          id: bone,
          material: "skin",
          transform: ORIGIN,
          radius,
        },
      ],
    };
  }

  /** Build a chamber with oriented rectangular pocket seams on its front face. */
  function fixture(centre: IAutoMovieVector3): IFabric {
    const x: number[] = [
      -0.12,
      ...LANES.flatMap((lane): number[] => [lane.x - WIDTH, lane.x + WIDTH]),
      0.12,
    ];
    const y: readonly number[] = [-0.09, -HEIGHT, HEIGHT, 0.09];
    const points: IAutoMovieVector3[] = [];
    const indices: number[] = [];
    function point(column: number, row: number, depth: number): number {
      return points.push({ x: centre.x + x[column]!, y: centre.y + y[row]!, z: centre.z + depth }) - 1;
    }
    function face(a: number, b: number, c: number, d: number): void {
      indices.push(a, b, c, a, c, d);
    }
    const edge: [number, number][] = [];
    const right: number = x.length - 1;
    const top: number = y.length - 1;
    for (let i: number = 0; i < right; ++i) edge.push([i, 0]);
    for (let i: number = 0; i < top; ++i) edge.push([right, i]);
    for (let i: number = right; i > 0; --i) edge.push([i, top]);
    for (let i: number = top; i > 0; --i) edge.push([0, i]);
    const cuff: number[] = edge.map(([i, j]): number => point(i, j, 0));
    const front: number[][] = y.map((_, j): number[] =>
      x.map((_, i): number => point(i, j, MOUTH)),
    );
    const outline: number[] = edge.map(([i, j]): number => front[j]![i]!);
    for (let i: number = 0; i < cuff.length; ++i) {
      const next: number = (i + 1) % cuff.length;
      face(cuff[i]!, cuff[next]!, outline[next]!, outline[i]!);
    }
    const stalls: Record<Digit, readonly number[]> = {
      thumb: [],
      index: [],
      middle: [],
      ring: [],
      little: [],
    };
    let middleTip: readonly number[] = [];
    for (let j: number = 0; j < top; ++j)
      for (let i: number = 0; i < right; ++i) {
        const ring: number[] = [
          front[j]![i]!,
          front[j]![i + 1]!,
          front[j + 1]![i + 1]!,
          front[j + 1]![i]!,
        ];
        const lane: ILane | undefined = j === 1 && i % 2 === 1
          ? LANES[(i - 1) / 2]
          : undefined;
        if (lane === undefined) {
          face(ring[0]!, ring[1]!, ring[2]!, ring[3]!);
          continue;
        }
        stalls[lane.digit] = ring;
        const tip: number[] = [
          point(i, j, END),
          point(i + 1, j, END),
          point(i + 1, j + 1, END),
          point(i, j + 1, END),
        ];
        if (lane.digit === "middle") middleTip = tip;
        for (let at: number = 0; at < 4; ++at) {
          const next: number = (at + 1) % 4;
          face(ring[at]!, ring[next]!, tip[next]!, tip[at]!);
        }
        face(tip[0]!, tip[1]!, tip[2]!, tip[3]!);
      }
    const rest: number[] = points.flatMap(({ x, y, z }): number[] => [x, y, z]);
    const marker: number = cuff[0]!;
    return {
      stalls,
      middleTip,
      particles: (): readonly number[] => rest,
      prop: {
        subject: "glove",
        frame: ORIGIN,
        points: {},
        soft: {
          type: "indexed-cloth",
          version: 1,
          id: "five-stalls",
          units: "meter",
          rest,
          mass: points.map((): number => 0.004),
          indices,
          rims: { cuff: marker },
          anchors: [
            {
              id: "holder",
              particle: marker,
              position: null,
              binding: {
                kind: "actor-bone",
                actor: "holder",
                bone: "rightHand",
                offset: ZERO,
              },
            },
          ],
          states: [],
          colliders: [],
          wind: null,
          selfCollision: false,
          solver: {
            fixedStepDuration: STEP,
            gravity: ZERO,
            drag: 0.06,
            iterations: 4,
            stretchCompliance: 0.004,
            referenceSpeed: 0.025,
            maxSteps: 64,
          },
        },
      },
    };
  }

  interface ILane {
    digit: Digit;
    bone: Distal;
    x: number;
  }

  interface IFabric {
    prop: IAutoMovieMotionHumanProp;
    stalls: IAutoMovieMotionHumanReach.IThreadGloveStalls;
    middleTip: readonly number[];
    particles: (t: number) => readonly number[];
  }

  test("A patterned glove admits its own displayed tips through five separate mouths", async () => {
    const canonical: IAutoMovieMotionHumanBody = await humanFixtureBody(
      "m-average",
    );
    const entry = motionActionContext(canonical, {});
    const hand = canonical.surfaces.sockets.palmLeft.point;
    const body: IAutoMovieMotionHumanBody = withSmallColliders(
      canonical,
      entry.entry.posture,
      hand,
    );
    const shoulder = canonical.poseResolution.resolveMap(entry.entry.pose)[
      AutoMovieEngineBoneIndex.leftUpperArm
    ]!.worldPosition;
    const centre: IAutoMovieVector3 = {
      x: shoulder.x + 0.09,
      y: shoulder.y - 0.30,
      z: shoulder.z + 0.34,
    };
    const fabric: IFabric = fixture(centre);
    const context = motionActionContext(
      body,
      {},
      {
        posture: entry.entry.posture,
        pose: entry.entry.pose,
        props: [fabric.prop],
      },
    );
    const phases: IAutoMovieMotionHumanPhases<"start" | "end" | "approach" | "ready" | "opening" | "clear"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
      phases: [
        { name: "approach", length: 0.70, fixed: true, event: false },
        { name: "ready", length: 0.40, fixed: true, event: false },
        { name: "opening", length: 0.45, fixed: true, event: false },
        { name: "clear", length: 0.22, fixed: true, event: false },
      ],
    }));
    function thread(
      stalls: IAutoMovieMotionHumanReach.IThreadGloveStalls,
      particles: (t: number) => readonly number[],
    ): ReturnType<typeof AutoMovieMotionHumanReach.thread> {
      return AutoMovieMotionHumanReach.thread(context, {
        phases,
        times: { opening: "opening", clear: "clear" },
        limb: "leftArm",
        garment: fabric.prop.subject,
        opening: "cuff",
        material: {
          ready: "ready",
          end: phases.end,
          glove: { particles, stalls },
        },
      });
    }
    const prepared: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
      phases,
      base: AutoMovieMotionHumanBase.entered(context, { phases }),
      parts: [requireMotionValue(thread(fabric.stalls, fabric.particles))],
    }));
    const read = AutoMovieMotionHumanEvaluator.prepareRead(body, prepared);
    const display = motionActionContext.prepareDisplay(body);
    for (const time of [phases.time("clear"), phases.end]) {
      const { bones } = display(read(time, [], undefined, entry.entry.posture));
      for (const lane of LANES) {
        const definition = body.colliders.segments.find(
          ({ bone }): boolean => bone === lane.bone,
        )!;
        const frame = AutoMovieEngineRigidTransform.bone(
          bones[AutoMovieEngineBoneIndex[lane.bone]]!,
        );
        const point = AutoMovieEngineRigidTransform.preparePoint(frame)(
          definition.offset,
        );
        assert.ok(
          Math.abs(point.x - centre.x - lane.x) + BALL < WIDTH,
          `${lane.digit} crosses a lateral wall`,
        );
        assert.ok(
          Math.abs(point.y - centre.y) + BALL < HEIGHT,
          `${lane.digit} crosses a vertical wall`,
        );
        assert.ok(
          point.z - BALL > centre.z + MOUTH,
          `${lane.digit} did not pass its mouth`,
        );
        assert.ok(
          point.z + BALL < centre.z + END,
          `${lane.digit} reaches its tip wall`,
        );
      }
    }
    const swapped = readMotionFinding(
      thread(
          {
            ...fabric.stalls,
            index: fabric.stalls.ring,
            ring: fabric.stalls.index,
          },
          fabric.particles,
      ),
    );
    assert.equal(swapped.kind, "affordance");
    assert.equal(swapped.axis, "opening");
    const obstructed = readMotionFinding(
      thread(fabric.stalls, (t): readonly number[] => {
          const drop: number = Math.max(0, 1 - Math.abs(t - 41 * STEP) / STEP);
          const positions: number[] = [...fabric.particles(t)];
          for (const vertex of fabric.middleTip) {
            const z: number = 3 * vertex + 2;
            positions[z] = positions[z]! - (END - MOUTH) * drop;
          }
          return positions;
      }),
    );
    assert.equal(obstructed.kind, "affordance");
    assert.equal(obstructed.axis, "opening");
  });
});

/**
 * An independently held opening moves across the sleeve passage's own clock.
 *
 * Scenarios:
 * 1. A wearer enters at a nonzero film offset and the displayed hand crosses
 *    a held material rim deformed by its moving edge at the off-grid cue.
 * 2. The rim keeps its grip vertex on the holder's displayed hand.
 * 3. A physical rim too narrow for the hand refuses before playback.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Names the posed passage and its refusal.
 * @evidence contracts/development/testing.md#behavioral-verification Composes Reach through Performance and compares the displayed hand with the simulated hole at the film cue.
 * @evidence contracts/development/testing.md#independent-expectations Uses the fixture's known plane, physical triangles and fixed hand attachment rather than the planner's opening measurement.
 */
describe("reach thread material", () => {
  /** Read the displayed grip socket independently of the Reach target. */
  function grip(bones: IAutoMovieResolvedBones, body: IAutoMovieMotionHumanBody, side: "left" | "right"): IAutoMovieVector3 {
    const hand = bones[side === "left"
      ? AutoMovieEngineBoneIndex.leftHand
      : AutoMovieEngineBoneIndex.rightHand]!;
    const point: IAutoMovieVector3 = body.surfaces.sockets[side === "left"
      ? "gripLeft"
      : "gripRight"].point;
    return AutoMovieEngineRigidTransform.preparePoint(AutoMovieEngineRigidTransform.bone(hand))(
      point,
    );
  }

  interface IMaterialFixture {
    prop: IAutoMovieMotionHumanProp;
    holder: IAutoMovieMotionHumanPerformer;
    guide: IAutoMovieMotionHumanProp;
  }

  test("An independently held opening moves across the sleeve passage's own clock", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const origin: IAutoMovieVector3 = { x: 0, y: 0, z: 0 };
    const wearer: IAutoMovieMotionHumanPerformer = {
      subject: "wearer",
      body,
      at: origin,
      yaw: 0,
      proficiency: { type: "level", level: "trained" },
    };
    const rest: AutoMovieMotionHumanPerformance = new AutoMovieMotionHumanPerformance(
      {
        seed: "sleeve",
        performers: [wearer],
        props: [],
        composition: { type: "sequence", parts: [] },
      },
    );
    const restBones: IAutoMovieResolvedBones = rest.bones(wearer.subject)(0);
    const shoulder: IAutoMovieVector3 = restBones[AutoMovieEngineBoneIndex.leftUpperArm]!.worldPosition;
    const centre: IAutoMovieVector3 = {
      x: shoulder.x + 0.07,
      y: shoulder.y - 0.24,
      z: shoulder.z + 0.29,
    };
    const offset: number = 0.45;
    const crossing: number = offset + 0.53 + 0.21;
    const end: number = offset + 0.53 + 0.21 + 0.24;

    function fixture(width: number, height: number): IMaterialFixture {
      const positions: IAutoMovieVector3[] = [1, 1.55].flatMap(
        (scale: number): IAutoMovieVector3[] => [
          {
            x: centre.x - scale * width,
            y: centre.y - scale * height,
            z: centre.z,
          },
          {
            x: centre.x + scale * width,
            y: centre.y - scale * height,
            z: centre.z,
          },
          {
            x: centre.x + scale * width,
            y: centre.y + scale * height,
            z: centre.z,
          },
          {
            x: centre.x - scale * width,
            y: centre.y + scale * height,
            z: centre.z,
          },
        ],
      );
      const point: IAutoMovieVector3 = positions[1]!;
      const at: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(
        point,
        grip(restBones, body, "right"),
      );
      const holder: IAutoMovieMotionHumanPerformer = {
        ...wearer,
        at,
        subject: "holder",
      };
      const corner: IAutoMovieVector3 = positions[3]!;
      const guide: IAutoMovieMotionHumanProp = {
        subject: "seam-guide",
        frame: { position: corner, rotation: { ...origin, w: 1 } },
        points: {},
        motion: (t: number): IAutoMovieRigidTransform => ({
          position: {
            ...corner,
            y: corner.y - height * 0.85 * Math.min(1, t / end),
          },
          rotation: { ...origin, w: 1 },
        }),
      };
      const anchors: IAutoMovieSoftAnchor[] = positions.map((_, particle: number): IAutoMovieSoftAnchor => {
        if (particle === 1) return {
          id: "holding-hand", particle, position: null,
          binding: { kind: "actor-bone", actor: holder.subject, bone: "rightHand", offset: body.surfaces.sockets.gripRight.point },
        };
        if (particle === 3) return {
          id: "moving-seam", particle, position: null,
          binding: { kind: "node", node: guide.subject, offset: origin },
        };
        return { id: `staging-${particle}`, particle, position: null };
      });
      const prop: IAutoMovieMotionHumanProp = {
        subject: "sleeve",
        frame: { position: origin, rotation: { ...origin, w: 1 } },
        points: {},
        soft: {
          type: "indexed-cloth",
          version: 1,
          id: "sleeve-ring",
          units: "meter",
          rest: positions.flatMap(({ x, y, z }): number[] => [x, y, z]),
          mass: positions.map((): number => 0.015),
          indices: [
            0, 4, 5, 0, 5, 1, 1, 5, 6, 1, 6, 2, 2, 6, 7, 2, 7, 3, 3, 7, 4, 3, 4, 0,
          ],
          rims: { sleeve: 1 },
          anchors,
          states: [],
          colliders: [],
          wind: null,
          selfCollision: false,
          solver: {
            fixedStepDuration: 0.04,
            gravity: { x: 0, y: -2, z: 0 },
            drag: 0.06,
            iterations: 4,
            stretchCompliance: 0.006,
            referenceSpeed: 0.025,
            maxSteps: 64,
          },
        },
      };
      return { prop, holder, guide };
    }

    function place(
      { prop, holder, guide }: IMaterialFixture,
      source?: AutoMovieMotionHumanPerformance,
    ): AutoMovieMotionHumanPerformance {
      const rim: ((t: number) => IAutoMovieVector3[]) | undefined =
        source === undefined ? undefined : requireMotionValue(source.softRim(prop.subject, "sleeve"));
      const wait = (context: IAutoMovieMotionHumanActionContext, length: number): IAutoMovieMotionHumanPrepared => {
        const phases: IAutoMovieMotionHumanPhases<"start" | "end" | "wait"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
          phases: [{ name: "wait", length, fixed: true, event: false }],
        }));
        return requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
          phases,
          base: AutoMovieMotionHumanBase.entered(context, { phases }),
          parts: [],
        }));
      };
      return new AutoMovieMotionHumanPerformance({
        seed: "sleeve", performers: [wearer, holder], props: [prop, guide],
        composition: AutoMovieEngineComposition.parallel(
          AutoMovieMotionHumanChain.subject(holder.subject).play({
            name: "keep", params: {},
            template: (context: IAutoMovieMotionHumanActionContext): IAutoMovieMotionHumanPrepared => wait(context, end),
          }).node,
          AutoMovieMotionHumanChain.subject(wearer.subject).play({
            name: "before", params: {},
            template: (context: IAutoMovieMotionHumanActionContext): IAutoMovieMotionHumanPrepared => wait(context, offset),
          }).play({
            name: "pass", params: {},
            template(context: IAutoMovieMotionHumanActionContext) {
              const phases: IAutoMovieMotionHumanPhases<"start" | "end" | "approach" | "ready" | "opening" | "clear"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
                phases: [
                  { name: "approach", length: 0.53, fixed: true, event: false },
                  { name: "ready", length: 0.21, fixed: true, event: false },
                  { name: "opening", length: 0.24, fixed: true, event: false },
                  { name: "clear", length: 0.05, fixed: true, event: false },
                ],
              }));
              const part = rim === undefined ? undefined : AutoMovieMotionHumanReach.thread(context, {
                  phases, times: { opening: "opening", clear: "clear" },
                  limb: "leftArm", garment: prop.subject, opening: "sleeve",
                  material: { ready: "ready", end: source!.end, read: rim },
              });
              const motion: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
                phases, base: AutoMovieMotionHumanBase.entered(context, { phases }),
                parts: part?.value == null ? [] : [part.value],
              }));
              return part?.success === false ? { ...part, value: motion } : motion;
            },
          }).node,
        ),
      });
    }

    const garment: IMaterialFixture = fixture(0.14, 0.10);
    const staged = place(garment);
    const source: (t: number) => IAutoMovieVector3[] =
      requireMotionValue(staged.softRim(garment.prop.subject, "sleeve"));
    const played: AutoMovieMotionHumanPerformance = place(garment, staged);
    const rim: typeof source = requireMotionValue(played.softRim(garment.prop.subject, "sleeve"));
    const show = played.bones(wearer.subject);
    const land: IAutoMovieVector3 = grip(show(crossing), body, "left");
    const points: IAutoMovieVector3[] = rim(crossing);
    const initial: IAutoMovieVector3[] = rim(0);
    const centroid: IAutoMoviePlanarPoint = AutoMovieEnginePlanarGeometry.outlineCentroid(
      points,
    );
    const early: IAutoMoviePlanarPoint = AutoMovieEnginePlanarGeometry.outlineCentroid(
      rim(crossing - offset),
    );
    const tolerance: number = AutoMovieEngineFilmTolerance.SITE;
    const findings: string[] = [];
    const change: number = Math.max(
      ...points.map((point, index) => AutoMovieEngineVector3.distance(point, initial[index]!)),
    );
    if (change < 0.04) findings.push(`material vertex travel was only ${change} m`);
    const separation: number = Math.hypot(
      centroid.x - early.x,
      centroid.y - early.y,
    );
    if (separation <= tolerance) findings.push(`action and film clocks separate the rim by only ${separation} m`);
    const miss: number = AutoMovieEngineVector3.distance(land, {
      ...centroid,
      z: centre.z,
    });
    if (miss > tolerance) findings.push(`posed grip missed the material centre by ${miss} m`);
    const before: number = grip(show(offset + 0.53), body, "left").z - centre.z;
    const after: number = grip(show(end), body, "left").z - centre.z;
    if (before >= -0.05 || after <= 0.05) findings.push(`posed grip spans ${before} to ${after} m from the plane`);
    const holding = played.bones(garment.holder.subject);
    for (const time of [end, crossing, offset + 0.53]) {
      const boundary: IAutoMovieVector3[] = rim(time);
      const placed: readonly IAutoMovieVector3[] = source(time);
      if (!vclose(boundary[0]!, grip(holding(time), body, "right"), tolerance))
        findings.push(`holding hand lost material contact at ${time} s`);
      const bones: IAutoMovieResolvedBones = show(time);
      const wrist: IAutoMovieVector3 = bones[AutoMovieEngineBoneIndex.leftHand]!.worldPosition;
      const elbow: IAutoMovieVector3 = bones[AutoMovieEngineBoneIndex.leftLowerArm]!.worldPosition;
      const finger: IAutoMovieVector3 = bones[AutoMovieEngineBoneIndex.leftMiddleDistal]!.worldPosition;
      for (const [i, first] of boundary.entries()) {
        if (!vclose(first, placed[i]!, tolerance)) findings.push(`material vertex ${i} changed at ${time} s`);
        const last: IAutoMovieVector3 = boundary[(i + 1) % boundary.length]!;
        const give: number = AutoMovieEngineFilmTolerance.RIGID;
        const forearm: number = AutoMovieEngineMath.segmentSegmentDistance(
          elbow,
          wrist,
          first,
          last,
        );
        const hand: number = AutoMovieEngineMath.segmentSegmentDistance(
          wrist,
          finger,
          first,
          last,
        );
        if (forearm < body.measure.forearmRadius - give) findings.push(`forearm clearance ${forearm} m at ${time} s`);
        if (hand < body.measure.handBreadth / 2 - give) findings.push(`hand clearance ${hand} m at ${time} s`);
      }
    }
    assert.deepEqual(findings, []);

    const narrow: IMaterialFixture = fixture(0.025, 0.018);
    const tight = place(narrow);
    assert.ok(place(narrow, tight).errors.some((error): boolean =>
      error.kind === "affordance" &&
      error.axis === "opening" && typeof error.value === "number"));
  });
});

/**
 * A seated wearer threads the full foot into one independently held cloth sock.
 *
 * Scenarios:
 * 1. A tapered, closed toe chamber admits a seated toe-first pass at exact film cues.
 * 2. The heel finishes inside the shell, with the opposite foot and seat retained.
 * 3. The flexing cuff particle stays pinned to the assistant's displayed grip.
 * 4. The same cuff narrowed across the foot, or closed by a shallow toe cap, refuses.
 * 5. The pin transfers at the terminal pose and stays in the ankle frame as the holder withdraws.
 * 6. A translated wearer takes the same native pin at the terminal pose, carries it on the exact film cue and clears the displayed cloth at reordered film times.
 * 7. Off-step transfers, acceleration, an incompatible receiving pose and a physical replacement of the wearer refuse preparation.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Names the supported body, cuff, heel and closed chamber outcomes.
 * @evidence contracts/development/testing.md#behavioral-verification Drives Reach.thread through a prepared Performance and reads its public bones, particles and cuff.
 * @evidence contracts/development/testing.md#independent-expectations Compares measured bone sockets and native shape bounds against the actual placed rim and the sewn fixture's side surfaces.
 */
describe("reach thread sock", () => {
  /** Prepare the limb's fixed shape geometry before reading displayed poses. */
  function prepareClothClearanceSegments(
    body: IAutoMovieMotionHumanBody,
  ): ISockClearanceSegment[] {
    return body.colliders.segments.flatMap(
      ({ bone, offset, rotation, shapes }): ISockClearanceSegment[] => {
        if (bone !== "leftLowerLeg" && bone !== "leftFoot" && bone !== "leftToes")
          return [];
        return [
          {
            bone,
            index: AutoMovieEngineBoneIndex[bone],
            local: { position: offset, rotation },
            shapes: shapes.map((shape) => AutoMovieEnginePhysics.prepareShapeContact(shape)),
          },
        ];
      },
    );
  }

  /** Compare native shin, foot and toe solids with each displayed material face. */
  function verifyClothClearance(
    particles: readonly number[],
    indices: readonly number[],
    posed: IAutoMovieResolvedBones,
    segments: readonly ISockClearanceSegment[],
    time: number,
    findings: string[],
  ): void {
    const solids = segments.flatMap(({ bone, index, local, shapes }) => {
      const pose: IAutoMovieRigidTransform = AutoMovieEngineRigidTransform.prepareCompose(
        AutoMovieEngineRigidTransform.bone(posed[index]!),
      )(local);
      return shapes.map((geometry) => ({
        bone,
        pose,
        geometry,
        bounds: geometry.bounds(pose),
      }));
    });
    const skin: number = AutoMovieEngineFilmTolerance.REFINEMENT / 2;
    for (let face: number = 0; face < indices.length; face += 3) {
      const vertices: IAutoMovieVector3[] = indices.slice(face, face + 3).map(
        (particle): IAutoMovieVector3 => ({
          x: particles[3 * particle]!,
          y: particles[3 * particle + 1]!,
          z: particles[3 * particle + 2]!,
        }),
      );
      const centre: IAutoMovieVector3 = vector.mean(vertices);
      const [a, b, c] = vertices;
      const normal: IAutoMovieVector3 = vector.normalize(
        vector.cross(vector.subtract(b!, a!), vector.subtract(c!, a!)),
      );
      const prism = AutoMovieEnginePhysicalHullFaces.build(
        vertices.flatMap((point): IAutoMovieVector3[] => {
          const local: IAutoMovieVector3 = vector.subtract(point, centre);
          return [
            vector.addScaled(local, normal, skin),
            vector.addScaled(local, normal, -skin),
          ];
        }),
      );
      const cloth = AutoMovieEnginePhysics.prepareShapeContact({
        id: "cuff-face",
        material: "cloth",
        kind: "hull",
        transform: { position: origin, rotation: identity },
        points: prism.vertices,
        hull: { ...prism, buried: 0 },
      });
      const facePose: IAutoMovieRigidTransform = {
        position: centre,
        rotation: identity,
      };
      const faceBounds: IAutoMoviePropBox = cloth.bounds(facePose);
      for (const { bone, pose, geometry, bounds } of solids) {
        const distance: number = AutoMovieEnginePhysics.readShapePairContact(
          geometry,
          cloth,
          pose,
          facePose,
          [bounds, faceBounds],
        ).distance;
        if (distance <= 0) findings.push(`${bone} overlaps cloth face ${face / 3} at ${time} s by ${-distance} m`);
      }
    }
  }

  /** The sewn box sections taper monotonically toward the closed toe end. */
  function withinRings({ min, max }: IAutoMoviePropBox, rings: readonly ISockRing[]): boolean {
    const next: number = rings.findIndex(({ depth }): boolean => depth >= max.z);
    if (min.z <= 0 || next <= 0) return false;
    const before: ISockRing = rings[next - 1]!;
    const after: ISockRing = rings[next]!;
    const share: number = (max.z - before.depth) / (after.depth - before.depth);
    const width: number = before.width + share * (after.width - before.width);
    const height: number = before.height + share * (after.height - before.height);
    return min.x > -width && max.x < width && min.y > -height && max.y < height;
  }

  function socket(bones: IAutoMovieResolvedBones, body: IAutoMovieMotionHumanBody, name: AutoMovieHumanoidSocket): IAutoMovieVector3 {
    const site = body.surfaces.sockets[name];
    return AutoMovieEngineRigidTransform.preparePoint(
      AutoMovieEngineRigidTransform.bone(bones[AutoMovieEngineBoneIndex[site.bone]]!),
    )(site.point);
  }

  interface ISockClearanceSegment {
    bone: string;
    index: number;
    local: IAutoMovieRigidTransform;
    shapes: readonly ReturnType<typeof AutoMovieEnginePhysics.prepareShapeContact>[];
  }

  interface ISockFixture {
    helper: IAutoMovieMotionHumanPerformer;
    guide: IAutoMovieMotionHumanProp;
    sock: IAutoMovieMotionHumanProp;
  }

  interface ISockRing {
    depth: number;
    width: number;
    height: number;
  }

  const vector: typeof AutoMovieEngineVector3 = AutoMovieEngineVector3;

  const origin: IAutoMovieVector3 = { x: 0, y: 0, z: 0 };

  const identity: IAutoMovieRigidTransform["rotation"] = { ...origin, w: 1 };

  test("A seated wearer threads the full foot into one independently held cloth sock", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const wearer: IAutoMovieMotionHumanPerformer = {
      subject: "wearer",
      body,
      at: origin,
      yaw: 0,
      proficiency: { type: "level", level: "trained" },
    };
    const sit = {
      name: "seat",
      params: {},
      template(context: IAutoMovieMotionHumanActionContext): IAutoMovieMotionHumanPrepared {
        const measured = requireMotionValue(AutoMovieMotionHumanBase.prepareSeating(context, {
          seat: {
            at: {
              x: 0,
              y: body.measure.ankleHeight + body.measure.shank - body.measure.thighRadius,
              z: body.rest[AutoMovieEngineBoneIndex.leftFoot]!.z - 0.1,
            },
            yaw: 0,
            depth: 0.45,
          },
        }));
        const phases: IAutoMovieMotionHumanPhases<"start" | "end" | "sitting"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
          phases: [
            { name: "sitting", length: measured.end, fixed: true, event: false },
          ],
        }));
        return requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
          phases,
          base: measured.part,
          parts: [],
        }));
      },
    };
    const neutral: AutoMovieMotionHumanPerformance = new AutoMovieMotionHumanPerformance(
      {
        seed: "held sock",
        performers: [wearer],
        props: [],
        composition: AutoMovieMotionHumanChain.subject(wearer.subject).play(sit).node,
      },
    );
    const start: number = neutral.end;
    const seated: IAutoMovieResolvedBones = neutral.bones(wearer.subject)(start);
    const hip: IAutoMovieVector3 = seated[AutoMovieEngineBoneIndex.leftUpperLeg]!.worldPosition;
    const knee: IAutoMovieVector3 = seated[AutoMovieEngineBoneIndex.leftLowerLeg]!.worldPosition;
    const ankle: IAutoMovieVector3 = seated[AutoMovieEngineBoneIndex.leftFoot]!.worldPosition;
    const radius: number = (vector.distance(hip, knee) + vector.distance(knee, ankle)) * 0.91;
    const lift: number = 0.19;
    const forward: number = Math.sqrt(
      radius ** 2 - (ankle.y + lift - hip.y) ** 2 - (ankle.x - hip.x) ** 2,
    );
    const finalAnkle: IAutoMovieVector3 = {
      x: ankle.x,
      y: ankle.y + lift,
      z: hip.z + forward,
    };
    const finalToe: IAutoMovieVector3 = vector.add(
      finalAnkle,
      vector.subtract(socket(seated, body, "toeLeft"), ankle),
    );
    const tilt: number = 7.5;
    const rotation = AutoMovieEngineQuaternion.prepareAxisAngle({ x: 1, y: 0, z: 0 })(
      tilt,
    );
    const axis: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
      rotation,
      { x: 0, y: 0, z: 1 },
    );
    const centre: IAutoMovieVector3 = vector.addScaled(
      finalToe,
      axis,
      -0.88 * body.measure.footLength,
    );
    const frame: IAutoMovieRigidTransform = { position: centre, rotation };
    const project: ReturnType<typeof AutoMovieEngineRigidTransform.prepareLocalPoint> =
      AutoMovieEngineRigidTransform.prepareLocalPoint(frame);
    const relative: ReturnType<typeof AutoMovieEngineRigidTransform.prepareRelative> =
      AutoMovieEngineRigidTransform.prepareRelative(frame);
    const place: ReturnType<typeof AutoMovieEngineRigidTransform.preparePoint> =
      AutoMovieEngineRigidTransform.preparePoint(frame);
    const ready: number = 0.8;
    const opening: number = ready + 0.32;
    const clear: number = opening + 0.49;
    const dt: number = 0.04;
    const end: number = Math.ceil((start + clear + 0.17) / dt) * dt;
    const dwell: number = end - start - clear;
    const transportDuration: number = 1.2;
    const speed: number = 0.015625;
    const grip: IAutoMovieVector3 = socket(
      neutral.bones(wearer.subject)(0),
      body,
      "gripRight",
    );
    const rings: readonly ISockRing[] = [
      { depth: 0, width: 0.132, height: 0.203 },
      { depth: 0.11, width: 0.131, height: 0.20 },
      { depth: 0.25, width: 0.118, height: 0.162 },
      { depth: 0.348, width: 0.085, height: 0.12 },
    ];

    function sew(sections: readonly ISockRing[]): ISockFixture {
      const positions: IAutoMovieVector3[] = sections.flatMap(
        ({ depth: z, width, height }): IAutoMovieVector3[] => [
          place({ x: -width, y: -height, z }),
          place({ x: width, y: -height, z }),
          place({ x: width, y: height, z }),
          place({ x: -width, y: height, z }),
        ],
      );
      const indices: number[] = [];
      for (let ring: number = 0; ring < sections.length - 1; ++ring) {
        for (let vertex: number = 0; vertex < 4; ++vertex) {
          const a: number = 4 * ring + vertex;
          const b: number = 4 * ring + (vertex + 1) % 4;
          indices.push(a, b, b + 4, a, b + 4, a + 4);
        }
      }
      const cap: number = positions.length - 4;
      indices.push(cap, cap + 1, cap + 2, cap, cap + 2, cap + 3);
      const marker: IAutoMovieVector3 = positions[2]!;
      const helper: IAutoMovieMotionHumanPerformer = {
        ...wearer,
        subject: "holder",
        at: vector.subtract(marker, grip),
      };
      const corner: IAutoMovieVector3 = positions[3]!;
      const guide: IAutoMovieMotionHumanProp = {
        subject: "fabric-guide",
        frame: { position: corner, rotation: identity },
        points: {},
        motion(time: number): IAutoMovieRigidTransform {
          const push: number = 0.007 * Math.min(1, Math.max(0, (time - start) / clear));
          return {
            position: place({ ...project(corner), y: sections[0]!.height - push }),
            rotation: identity,
          };
        },
      };
      const anchors: IAutoMovieSoftAnchor[] = positions.map((_, particle): IAutoMovieSoftAnchor => ({
        id: `seam-${particle}`, particle, position: null,
        ...(particle === 2 ? {
          binding: { kind: "actor-bone", actor: helper.subject, bone: "rightHand", offset: body.surfaces.sockets.gripRight.point },
        } : particle === 3 ? {
          binding: { kind: "node", node: guide.subject, offset: origin },
        } : {}),
      }));
      return {
        helper,
        guide,
        sock: {
          subject: "sock",
          frame: { position: origin, rotation: identity },
          points: {},
          soft: {
            type: "indexed-cloth",
            version: 1,
            id: "knit-sock",
            units: "meter",
            rest: positions.flatMap(vector.toTuple),
            mass: positions.map((): number => 0.004),
            indices,
            rims: { cuff: 2 },
            anchors,
            states: [],
            colliders: [],
            wind: null,
            selfCollision: false,
            solver: {
              fixedStepDuration: dt,
              gravity: { x: 0, y: -2, z: 0 },
              drag: 0.06,
              iterations: 4,
              stretchCompliance: 0.004,
              referenceSpeed: 0.025,
              maxSteps: 256,
            },
          },
        },
      };
    }

    function perform(
      { helper, guide, sock }: ISockFixture,
      source?: AutoMovieMotionHumanPerformance,
      withdraw: boolean = false,
      transport?: "linear" | "accelerating" | "jump",
    ): AutoMovieMotionHumanPerformance {
      const particles = source === undefined ? undefined : requireMotionValue(source.soft(sock.subject));
      const holding = AutoMovieMotionHumanChain.subject(helper.subject).play({
        name: "hold",
        params: {},
        template(context: IAutoMovieMotionHumanActionContext): IAutoMovieMotionHumanPrepared {
          const phases: IAutoMovieMotionHumanPhases<"start" | "end" | "hold"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
            phases: [{ name: "hold", length: end, fixed: true, event: false }],
          }));
          return requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
            phases,
            base: AutoMovieMotionHumanBase.entered(context, { phases }),
            parts: [],
          }));
        },
      });
      const helperTrack = withdraw
        ? holding.play({
            name: "withdraw",
            params: {},
            template(context: IAutoMovieMotionHumanActionContext): IAutoMovieMotionHumanPrepared {
              const phases: IAutoMovieMotionHumanPhases<"start" | "end" | "withdraw" | "point"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
                phases: [
                  { name: "withdraw", length: 1, fixed: true, event: false },
                  { name: "point", length: 0.2, fixed: true, event: false },
                ],
              }));
              const shoulder: IAutoMovieVector3 = vector.add(
                helper.at,
                neutral.bones(wearer.subject)(0)[AutoMovieEngineBoneIndex.rightUpperArm]!.worldPosition,
              );
              const raised: IAutoMovieMotionHumanPreparedPart = requireMotionValue(AutoMovieMotionHumanReach.point(context, {
                phases,
                times: { point: "point" },
                side: "right",
                target: {
                  type: "world",
                  transform: {
                    position: { ...shoulder, z: shoulder.z + 0.9 },
                    rotation: identity,
                  },
                },
              }));
              return requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
                phases,
                base: AutoMovieMotionHumanBase.entered(context, { phases }),
                parts: [raised],
              }));
            },
          })
        : holding;
      const threading = AutoMovieMotionHumanChain.subject(wearer.subject).play(sit).play({
        name: "thread", params: {},
        template(context: IAutoMovieMotionHumanActionContext) {
          const phases: IAutoMovieMotionHumanPhases<"start" | "end" | "approach" | "ready" | "opening" | "clear"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
            phases: [
              { name: "approach", length: ready, fixed: true, event: false },
              { name: "ready", length: opening - ready, fixed: true, event: false },
              { name: "opening", length: clear - opening, fixed: true, event: false },
              { name: "clear", length: dwell, fixed: true, event: false },
            ],
          }));
          const part = particles === undefined ? undefined : AutoMovieMotionHumanReach.thread(context, {
              phases, times: { opening: "opening", clear: "clear" }, limb: "leftLeg",
              garment: sock.subject, opening: "cuff",
              material: { ready: "ready", end: source!.end, sock: { particles } },
          });
          const motion: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
            phases, base: AutoMovieMotionHumanBase.entered(context, { phases }),
            parts: part?.value == null ? [] : [part.value],
          }));
          return part?.success === false ? { ...part, value: motion } : motion;
        },
      });
      const wearerTrack = transport === undefined ? threading : threading.until({ type: "share", ratio: 1 }).play({
        name: "transport", anchor: "wearing", params: {},
        template(context: IAutoMovieMotionHumanActionContext): IAutoMovieMotionHumanPrepared {
          const phases: IAutoMovieMotionHumanPhases<"start" | "end" | "carry"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
            phases: [{ name: "carry", length: transportDuration, fixed: true }],
          }));
          const entered = AutoMovieMotionHumanBase.entered(context, { phases });
          return requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
            phases, parts: [],
            accepts: { thread: [{ kind: "inertialize", window: { start: 1, end: 1 }, entry: 0, blend: 0 }] },
            base: {
              ...entered,
              contacts: [],
              tracks: entered.tracks.map((track) => {
                if (track.type !== "root") return track;
                const [x, y, z] = track.position.coefficients;
                return {
                  ...track,
                  position: {
                    times: [0, phases.end], width: 3,
                    ...(transport === "accelerating"
                      ? { degree: 3, coefficients: [x!, 0, speed / phases.end, 0, y!, 0, 0, 0, z!, 0, 0, 0] }
                      : { degree: 1, coefficients: [x! + (transport === "jump" ? 0.05 : 0), speed, y!, 0, z!, 0] }),
                  },
                };
              }),
            },
          }));
        },
      });
      return new AutoMovieMotionHumanPerformance({
        seed: "held sock",
        performers: [wearer, helper],
        props: [sock, guide],
        composition: AutoMovieEngineComposition.parallel(
          helperTrack.node,
          wearerTrack.node,
        ),
      });
    }

    const findings: string[] = [];
    const narrow: ISockFixture = sew([
      { ...rings[0]!, width: 0.022 },
      ...rings.slice(1),
    ]);
    const shallow: ISockFixture = sew(rings.slice(0, 2));
    for (const [name, variant] of [
      ["narrow cuff", narrow],
      ["shallow toe cap", shallow],
    ] as const) {
      const staged: AutoMovieMotionHumanPerformance = perform(variant);
      try {
        perform(variant, staged);
        findings.push(`the ${name} admitted the passage`);
      } catch (error) {
        if (!(isHumanMotionAbort(error)) || error.kind !== "affordance" ||
            error.axis !== "opening" || !error.reason.includes("clearance"))
          findings.push(`the ${name} refused for a different cause: ${String(error)}`);
      }
    }

    const garment: ISockFixture = sew(rings);
    const before: AutoMovieMotionHumanPerformance = perform(garment);
    let film: AutoMovieMotionHumanPerformance;
    try {
      film = perform(garment, before);
    } catch (error) {
      const fitted: unknown = isHumanMotionAbort(error)
        ? error.value
        : undefined;
      throw new Error(
        [...findings, String(error), JSON.stringify({ hip, knee, ankle, finalAnkle, centre, fitted })].join(
          "\n",
        ),
        { cause: error },
      );
    }
    const show = film.bones(wearer.subject);
    const holder = film.bones(garment.helper.subject);
    const read = requireMotionValue(film.soft(garment.sock.subject));
    const source = requireMotionValue(before.soft(garment.sock.subject));
    const readRim: (t: number) => IAutoMovieVector3[] =
      requireMotionValue(film.softRim(garment.sock.subject, "cuff"));
    const site: number = AutoMovieEngineFilmTolerance.SITE;
    const footShapes = body.colliders.segments.flatMap(
      ({ bone, offset, rotation, shapes }) => {
        if (bone !== "leftFoot" && bone !== "leftToes") return [];
        const index: number = AutoMovieEngineBoneIndex[bone];
        return shapes.map((shape) => ({
          bone,
          index,
          local: { position: offset, rotation },
          bounds: AutoMovieEnginePhysics.preparePhysicalShapeBounds(shape),
          clearance: AutoMovieEnginePhysics.preparePhysicalShapeSegmentDistance(
            shape,
          ),
        }));
      },
    );
    const samples: number[] = [
      start,
      start + ready,
      start + opening,
      start + clear,
      end,
    ];
    for (let i: number = 1; i < 48; ++i) samples.push(start + (end - start) * i / 48);
    for (const time of samples) {
      const posed: IAutoMovieResolvedBones = show(time);
      const toe: IAutoMovieVector3 = project(socket(posed, body, "toeLeft"));
      const heel: IAutoMovieVector3 = project(socket(posed, body, "heelLeft"));
      const rim: IAutoMovieVector3[] = readRim(time);
      const cloth: readonly number[] = read(time);
      const prior: readonly number[] = source(time);
      if (!vclose(socket(posed, body, "seat"), socket(seated, body, "seat"), site) ||
          !vclose(socket(posed, body, "heelRight"), socket(seated, body, "heelRight"), site) ||
          !vclose(socket(posed, body, "toeRight"), socket(seated, body, "toeRight"), site))
        findings.push(`the seat or opposite foot moved at ${time} s`);
      if (!vclose(rim[0]!, socket(holder(time), body, "gripRight"), site) ||
          !cloth.every((value, index): boolean => nclose(value, prior[index]!, site)))
        findings.push(`the wearer changed the separately pinned cloth at ${time} s`);
      if (time === start + ready && (heel.z >= 0 || toe.z >= 0))
        findings.push("the foot entered before the ready cue");
      if (time === start + opening && (!nclose(toe.z, 0, site) || heel.z >= -site ||
          !AutoMovieEnginePlanarGeometry.pointInPolygon(toe, rim.map(project))))
        findings.push("the toe did not cross the held cuff before the heel");
      if (time >= start + clear && (heel.z <= 0 || toe.z >= rings[rings.length - 1]!.depth))
        findings.push(`the heel or toe is outside the sock chamber at ${time} s`);
      for (const piece of footShapes) {
        const bone: IAutoMovieRigidTransform = AutoMovieEngineRigidTransform.bone(
          posed[piece.index]!,
        );
        const pose: IAutoMovieRigidTransform = AutoMovieEngineRigidTransform.prepareCompose(bone)(
          piece.local,
        );
        const clearance = piece.clearance(pose);
        if (rim.some((point, index): boolean => clearance(point, rim[(index + 1) % rim.length]!) <= 0))
          findings.push(`${piece.bone} intersects the actual cuff at ${time} s`);
        const box: IAutoMoviePropBox = piece.bounds(relative(pose));
        if (time >= start + clear && !withinRings(box, rings))
          findings.push(`${piece.bone} is outside a sewn chamber wall at ${time} s`);
      }
    }
    const seam: number = 9;
    if (Math.abs(read(start)[seam + 1]! - read(end)[seam + 1]!) <= AutoMovieEngineFilmTolerance.REFINEMENT)
      findings.push("the guided cuff corner did not deform the material during the action");

    const domain: IAutoMovieMotionHumanProp.ISoftDomain | undefined = garment.sock.soft;
    assert.ok(domain !== undefined && !("lattice" in domain));
    const transferTime: number = film.end;
    const transferred: AutoMovieMotionHumanPerformance = perform(
      {
        ...garment,
        sock: {
          ...garment.sock,
          soft: {
            ...domain,
            cuffHandoff: {
              at: transferTime,
              rim: "cuff",
              anchors: ["seam-2"],
              wearer: wearer.subject,
              side: "left",
            },
          },
        },
      },
      before,
      true,
    );
    const transferredBones = transferred.bones(wearer.subject);
    const transferredHolder = transferred.bones(garment.helper.subject);
    const transferredCloth = requireMotionValue(transferred.soft(garment.sock.subject));
    const transferredRim: typeof readRim =
      requireMotionValue(transferred.softRim(garment.sock.subject, "cuff"));
    const beforeRelease: readonly number[] = read(transferTime);
    const transferTolerance: number = AutoMovieEngineFilmTolerance.REFINEMENT;
    const incomingPin: IAutoMovieVector3 = readRim(transferTime)[0]!;
    const incomingFoot: IAutoMovieRigidTransform = AutoMovieEngineRigidTransform.bone(
      show(transferTime)[AutoMovieEngineBoneIndex.leftFoot]!,
    );
    const offset: IAutoMovieVector3 = AutoMovieEngineRigidTransform.prepareLocalPoint(incomingFoot)(
      incomingPin,
    );
    const heldTime: number = transferred.end;
    if (vector.distance(socket(transferredHolder(heldTime), body, "gripRight"), incomingPin) <= 2 * site)
      findings.push("the assistant did not leave the cuff after ownership changed");
    const outOfOrder: readonly number[] = [
      heldTime,
      transferTime,
      transferTime - domain.solver.fixedStepDuration / 2,
      heldTime,
    ];
    const clearanceSegments = prepareClothClearanceSegments(body);
    for (const time of outOfOrder) {
      const particles: readonly number[] = transferredCloth(time);
      const previous: readonly number[] = time < transferTime
        ? read(time)
        : beforeRelease;
      if (!particles.every((value, index): boolean => nclose(value, previous[index]!, transferTolerance)))
        findings.push(`the material moved across the ownership seam at ${time} s`);
      if (time < transferTime) continue;
      const posed: IAutoMovieResolvedBones = transferredBones(time);
      const foot: IAutoMovieRigidTransform = AutoMovieEngineRigidTransform.bone(
        posed[AutoMovieEngineBoneIndex.leftFoot]!,
      );
      const expected: IAutoMovieVector3 = AutoMovieEngineRigidTransform.preparePoint(foot)(
        offset,
      );
      if (!vclose(transferredRim(time)[0]!, expected, transferTolerance) ||
          !vclose(socket(posed, body, "heelLeft"), socket(show(transferTime), body, "heelLeft"), transferTolerance))
        findings.push(`the cuff or heel did not hold the placed ankle frame at ${time} s`);
      verifyClothClearance(
        particles,
        domain.indices,
        posed,
        clearanceSegments,
        time,
        findings,
      );
    }

    const carryCue = { of: "wearing", event: "carry" } as const;
    const cuff = (at: IAutoMovieMotionHumanProp.ICuffHandoff["at"]): ISockFixture => ({
      ...garment,
      sock: {
        ...garment.sock,
        soft: {
          ...domain,
          cuffHandoff: {
            at,
            rim: "cuff",
            anchors: ["seam-2"],
            wearer: wearer.subject,
            side: "left",
            motion: "constant-velocity",
          },
        },
      },
    });
    const moving: AutoMovieMotionHumanPerformance = perform(
      cuff(carryCue),
      before,
      true,
      "linear",
    );
    assert.equal(moving.time(carryCue), transferTime);
    const movingBones = moving.bones(wearer.subject);
    const movingHolder = moving.bones(garment.helper.subject);
    const movingCloth = requireMotionValue(moving.soft(garment.sock.subject));
    const movingRim: typeof readRim = requireMotionValue(moving.softRim(garment.sock.subject, "cuff"));
    const exactPin: IAutoMovieVector3 = movingRim(transferTime)[0]!;
    const holdingHand = moving.preparePerformer(garment.helper.subject).prepareBones(
      ["rightHand"],
    );
    const heldAtSeam: IAutoMovieVector3 = socket(
      holdingHand(transferTime),
      body,
      "gripRight",
    );
    if (!vector.equals(exactPin, heldAtSeam) || !vector.equals(exactPin, transferredRim(transferTime)[0]!))
      findings.push(`the translating seam changed the holder's exact first native target: ${JSON.stringify({ exactPin, heldAtSeam, stationaryPin: transferredRim(transferTime)[0] })}`);
    const finalCloth: readonly number[] = movingCloth(moving.end);
    const filmTimes: number[] = [
      moving.end,
      transferTime,
      transferTime - dt / 2,
      transferTime + dt / 2,
    ];
    for (let frame: number = 1; frame / 24 < moving.end - transferTime; ++frame)
      filmTimes.push(transferTime + frame / 24);
    filmTimes.push(moving.end, transferTime, moving.end);
    for (const time of filmTimes) {
      const particles: readonly number[] = movingCloth(time);
      const posed: IAutoMovieResolvedBones = movingBones(time);
      const pin: IAutoMovieVector3 = movingRim(time)[0]!;
      const hand: IAutoMovieVector3 = socket(
        movingHolder(time),
        body,
        "gripRight",
      );
      if (time <= transferTime && (!particles.every((value, i): boolean => nclose(value, read(time)[i]!, transferTolerance)) ||
          !vclose(pin, hand, transferTolerance)))
        findings.push(`the translating transfer altered the incoming material at ${time} s`);
      if (time < transferTime) continue;
      const foot: IAutoMovieRigidTransform = AutoMovieEngineRigidTransform.bone(
        posed[AutoMovieEngineBoneIndex.leftFoot]!,
      );
      const displacement: IAutoMovieVector3 = {
        x: speed * (time - transferTime),
        y: 0,
        z: 0,
      };
      if (!vclose(foot.position, vector.add(incomingFoot.position, displacement), transferTolerance) ||
          !qclose(foot.rotation, incomingFoot.rotation) ||
          !vclose(pin, vector.add(incomingPin, displacement), transferTolerance) ||
          !vclose(pin, AutoMovieEngineRigidTransform.preparePoint(foot)(offset), transferTolerance))
        findings.push(`the native cuff did not follow the translated displayed ankle at ${time} s`);
      if (time === moving.end && (vector.distance(pin, hand) <= 2 * site ||
          !particles.every((value, i): boolean => nclose(value, finalCloth[i]!, transferTolerance))))
        findings.push("the withdrawing holder retained the cuff or a repeated seek changed the native cloth");
      verifyClothClearance(
        particles,
        domain.indices,
        posed,
        clearanceSegments,
        time,
        findings,
      );
    }
    const refused = (axis: string, reason: string): ((error: unknown) => boolean) =>
      (error): boolean => isHumanMotionAbort(error) &&
        error.kind === "affordance" && error.axis === `sock.soft.cuffHandoff.${axis}` && error.reason.includes(reason);
    assert.throws(
      () =>
        perform(cuff({ ...carryCue, offset: dt / 2 }), undefined, true, "linear"),
      refused("at", "native cloth step"),
    );
    assert.throws(
      () => perform(cuff(carryCue), undefined, true, "accelerating"),
      refused("wearer", "constant-velocity display"),
    );
    assert.throws(
      () => perform(cuff(carryCue), undefined, true, "jump"),
      refused("at", "incoming ankle"),
    );
    const simulation = await moving.simulate(
      { start: transferTime + 0.2, end: transferTime + 0.4, subjects: [wearer.subject], released: [wearer.subject] },
      { kind: "simulated" },
    );
    assert.equal(simulation.success, false);
    if (!simulation.success) {
      const error = simulation.errors[0];
      assert.ok(error?.kind === "affordance" && error.axis === "window" && error.reason.includes("trajectory carrying sock"));
    }
    assert.equal(simulation.value, moving);
    assert.deepEqual(findings, []);
  });
});

/**
 * A seated foot passes the waistband and its own cuff on the held cloth.
 *
 * Scenarios:
 * 1. A deformed pair of shorts accepts one foot while the other foot and seat
 *    stay in place. The heel and toe cross the two material planes in order.
 * 2. The waistband vertex stays on the assistant's actual gripping hand.
 * 3. The same garment with a cuff narrower than the foot refuses passage.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Names both physical openings and the retained support.
 * @evidence contracts/development/testing.md#behavioral-verification Reads displayed garment and bones through Performance.
 * @evidence contracts/development/testing.md#independent-expectations Uses the sewn fixture's planes, surface loops and posed sockets without reading the fitted track.
 */
describe("reach thread trousers", () => {
  function socket(
    bones: IAutoMovieResolvedBones,
    body: IAutoMovieMotionHumanBody,
    name: AutoMovieHumanoidSocket,
  ): IAutoMovieVector3 {
    const site = body.surfaces.sockets[name];
    const bone = bones[AutoMovieEngineBoneIndex[site.bone]]!;
    return AutoMovieEngineRigidTransform.preparePoint(AutoMovieEngineRigidTransform.bone(bone))(
      site.point,
    );
  }

  interface ITrouserFixture {
    holder: IAutoMovieMotionHumanPerformer;
    guide: IAutoMovieMotionHumanProp;
    prop: IAutoMovieMotionHumanProp;
  }

  const IDENTITY: IAutoMovieRigidTransform["rotation"] = { ...ZERO, w: 1 };

  test("A seated foot passes the waistband and its own cuff on the held cloth", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const wearer: IAutoMovieMotionHumanPerformer = {
      subject: "wearer",
      body,
      at: ZERO,
      yaw: 0,
      proficiency: { type: "level", level: "trained" },
    };
    const sit = {
      name: "seat",
      params: {},
      template(context: IAutoMovieMotionHumanActionContext): IAutoMovieMotionHumanPrepared {
        const measured = requireMotionValue(AutoMovieMotionHumanBase.prepareSeating(context, {
          seat: {
            at: {
              x: 0,
              y: body.measure.ankleHeight + body.measure.shank - body.measure.thighRadius,
              z: body.rest[AutoMovieEngineBoneIndex.leftFoot]!.z - 0.1,
            },
            yaw: 0,
            depth: 0.45,
          },
        }));
        const phases: IAutoMovieMotionHumanPhases<"start" | "end" | "sitting"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
          phases: [
            { name: "sitting", length: measured.end, fixed: true, event: false },
          ],
        }));
        return requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
          phases,
          base: measured.part,
          parts: [],
        }));
      },
    };
    const seatedFilm: AutoMovieMotionHumanPerformance = new AutoMovieMotionHumanPerformance(
      {
        seed: "held shorts",
        performers: [wearer],
        props: [],
        composition: AutoMovieMotionHumanChain.subject(wearer.subject).play(sit).node,
      },
    );
    const start: number = seatedFilm.end;
    const rest: IAutoMovieResolvedBones = seatedFilm.bones(wearer.subject)(start);
    const centre: IAutoMovieVector3 = AutoMovieEngineVector3.mean([
      socket(rest, body, "heelLeft"),
      socket(rest, body, "toeLeft"),
    ]);
    const hip: IAutoMovieVector3 = rest[AutoMovieEngineBoneIndex.leftUpperLeg]!.worldPosition;
    const knee: IAutoMovieVector3 = rest[AutoMovieEngineBoneIndex.leftLowerLeg]!.worldPosition;
    const ankle: IAutoMovieVector3 = rest[AutoMovieEngineBoneIndex.leftFoot]!.worldPosition;
    const vector: typeof AutoMovieEngineVector3 = AutoMovieEngineVector3;
    const thigh: number = vector.distance(hip, knee);
    const shank: number = vector.distance(knee, ankle);
    const length: number = thigh + shank;
    const rimHalf: number = 0.165;
    const footTop: number = Math.max(...body.colliders.segments
      .filter(({ bone }): boolean => bone === "leftFoot" || bone === "leftToes")
      .flatMap(({ bone, offset, rotation, shapes }): number[] => {
        const displayed = rest[AutoMovieEngineBoneIndex[bone as AutoMovieHumanoidBone]]!;
        const frame: IAutoMovieRigidTransform = AutoMovieEngineRigidTransform.prepareCompose(
          AutoMovieEngineRigidTransform.bone(displayed),
        )({ position: offset, rotation });
        return shapes.map((shape): number => AutoMovieEnginePhysics.preparePhysicalShapeBounds(shape)(frame).max.y);
      }));
    const lift: number = Math.max(
      0.24,
      footTop + rimHalf - centre.y + AutoMovieEngineFilmTolerance.SITE,
    );
    // Keep the final ankle inside the measured reach. The material's upper
    // waist leaves room for the shin to rise above the cuff.
    const span: number = length * 0.89;
    const finalAnkle: IAutoMovieVector3 = {
      ...ankle,
      y: ankle.y + lift,
      z: hip.z + Math.sqrt(span ** 2 - (ankle.y + lift - hip.y) ** 2 - (ankle.x - hip.x) ** 2),
    };
    const axis: IAutoMovieVector3 = { x: 0, y: 0, z: 1 };
    const up: IAutoMovieVector3 = { x: 0, y: 1, z: 0 };
    const cuffPlane: IAutoMovieVector3 = vector.addScaled(
      vector.add(finalAnkle, vector.subtract(centre, ankle)),
      axis,
      -body.measure.footLength * 0.56,
    );
    const waistPlane: IAutoMovieVector3 = vector.addScaled(
      cuffPlane,
      axis,
      -0.085,
    );
    const ready: number = 0.65;
    const opening: number = ready + 0.31;
    const crossing: number = opening + 0.34;
    const finish: number = crossing + 0.34;
    const end: number = start + finish + 0.09;
    const neutral: AutoMovieMotionHumanPerformance = new AutoMovieMotionHumanPerformance(
      {
        seed: "held shorts",
        performers: [wearer],
        props: [],
        composition: { type: "sequence", parts: [] },
      },
    );
    const restGrip: IAutoMovieVector3 = socket(
      neutral.bones(wearer.subject)(0),
      body,
      "gripRight",
    );

    function fixture(cuffHalf: number): ITrouserFixture {
      const x: number = centre.x + rimHalf;
      const point = (at: IAutoMovieVector3, width: number, height: number): IAutoMovieVector3 =>
        ({ ...vector.addScaled(at, up, height), x: width });
      const ring = (at: IAutoMovieVector3, upperRoom: number): IAutoMovieVector3[] => [
        point(at, x - 2 * rimHalf, -rimHalf),
        point(at, x, -rimHalf),
        point(at, x + 2 * rimHalf, -rimHalf),
        point(at, x + 2 * rimHalf, rimHalf + upperRoom),
        point(at, x, rimHalf + upperRoom),
        point(at, x - 2 * rimHalf, rimHalf + upperRoom),
      ];
      const split: IAutoMovieVector3 = vector.mean([waistPlane, cuffPlane]);
      const waistRoom: number = body.measure.thighRadius + (3 * body.measure.ankleHeight) / 4;
      // Keep the held upper waistband open through its fold. The fabric then
      // tapers to the original cuff as the shin comes down toward the foot.
      const positions: IAutoMovieVector3[] = [
        ...ring(waistPlane, waistRoom),
        ...ring(split, waistRoom),
      ];
      const legs: readonly [number, number][] = [
        [centre.x, cuffHalf],
        [centre.x + 2 * rimHalf + 0.035, rimHalf],
      ];
      // Carry the remaining headroom down the upper taper. Changing the cuff
      // symmetrically leaves the staged crossing and cuff plane fixed.
      const cuffHeight: number = rimHalf + body.measure.footBreadth / 3;
      for (const [centreX, half] of legs)
        positions.push(
          point(cuffPlane, centreX - half, -cuffHeight),
          point(cuffPlane, centreX + half, -cuffHeight),
          point(cuffPlane, centreX + half, cuffHeight),
          point(cuffPlane, centreX - half, cuffHeight),
        );
      const indices: number[] = [];
      function sew(first: readonly number[], next: readonly number[]): void {
        for (const [i, vertex] of first.entries()) {
          const after: number = (i + 1) % first.length;
          indices.push(
            vertex,
            first[after]!,
            next[after]!,
            vertex,
            next[after]!,
            next[i]!,
          );
        }
      }
      sew([0, 1, 2, 3, 4, 5], [6, 7, 8, 9, 10, 11]);
      sew([6, 7, 10, 11], [12, 13, 14, 15]);
      sew([7, 8, 9, 10], [16, 17, 18, 19]);
      const holding: IAutoMovieVector3 = positions[5]!;
      const holder: IAutoMovieMotionHumanPerformer = {
        ...wearer,
        subject: "helper",
        at: AutoMovieEngineVector3.subtract(holding, restGrip),
      };
      const seam: IAutoMovieVector3 = positions[15]!;
      const guide: IAutoMovieMotionHumanProp = {
        subject: "cuff-guide",
        frame: { position: seam, rotation: IDENTITY },
        points: {},
        motion: (t: number): IAutoMovieRigidTransform => ({
          position: vector.addScaled(
            seam,
            up,
            0.05 * Math.min(1, Math.max(0, (t - start) / (ready + 0.5))),
          ),
          rotation: IDENTITY,
        }),
      };
      const anchors: IAutoMovieSoftAnchor[] = positions.map((_, particle: number): IAutoMovieSoftAnchor => ({
        id: `seam-${particle}`, particle, position: null,
        ...(particle === 5 ? {
          binding: { kind: "actor-bone", actor: holder.subject, bone: "rightHand", offset: body.surfaces.sockets.gripRight.point },
        } : particle === 15 ? {
          binding: { kind: "node", node: guide.subject, offset: ZERO },
        } : {}),
      }));
      return {
        holder,
        guide,
        prop: {
          subject: "shorts",
          frame: { position: ZERO, rotation: IDENTITY },
          points: {},
          soft: {
            type: "indexed-cloth",
            version: 1,
            id: "shorts",
            units: "meter",
            rest: positions.flatMap(({ x, y, z }): number[] => [x, y, z]),
            mass: positions.map((): number => 0.015),
            indices,
            anchors,
            rims: { waist: 5, leftCuff: 12, rightCuff: 16 },
            states: [],
            colliders: [],
            wind: null,
            selfCollision: false,
            solver: {
              fixedStepDuration: 0.04,
              gravity: { x: 0, y: -2, z: 0 },
              drag: 0.06,
              iterations: 4,
              stretchCompliance: 0.006,
              referenceSpeed: 0.025,
              maxSteps: 256,
            },
          },
        },
      };
    }

    function play(
      { holder, prop, guide }: ITrouserFixture,
      source?: AutoMovieMotionHumanPerformance,
    ): AutoMovieMotionHumanPerformance {
      return new AutoMovieMotionHumanPerformance({
        seed: "held shorts", performers: [wearer, holder], props: [prop, guide],
        composition: AutoMovieEngineComposition.parallel(
          AutoMovieMotionHumanChain.subject(holder.subject).play({
            name: "hold", params: {},
            template(context: IAutoMovieMotionHumanActionContext): IAutoMovieMotionHumanPrepared {
              const phases: IAutoMovieMotionHumanPhases<"start" | "end" | "hold"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
                phases: [{ name: "hold", length: end, fixed: true, event: false }],
              }));
              return requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
                phases, base: AutoMovieMotionHumanBase.entered(context, { phases }), parts: [],
              }));
            },
          }).node,
          AutoMovieMotionHumanChain.subject(wearer.subject).play(sit).play({
            name: "thread", params: {},
            template(context: IAutoMovieMotionHumanActionContext) {
              const phases: IAutoMovieMotionHumanPhases<"start" | "end" | "approach" | "ready" | "opening" | "cuff" | "clear"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
                phases: [
                  { name: "approach", length: ready, fixed: true, event: false },
                  { name: "ready", length: opening - ready, fixed: true, event: false },
                  { name: "opening", length: crossing - opening, fixed: true, event: false },
                  { name: "cuff", length: finish - crossing, fixed: true, event: false },
                  { name: "clear", length: 0.09, fixed: true, event: false },
                ],
              }));
              const part = source === undefined ? undefined : AutoMovieMotionHumanReach.thread(context, {
                  phases, times: { opening: "opening", clear: "clear" }, limb: "leftLeg",
                  garment: prop.subject, opening: "waist",
                  material: {
                    ready: "ready", end: source.end,
                    trouser: {
                      cuff: "leftCuff", crossing: "cuff", particles: requireMotionValue(source.soft(prop.subject)),
                    },
                  },
              });
              const motion: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
                phases, base: AutoMovieMotionHumanBase.entered(context, { phases }),
                parts: part?.value == null ? [] : [part.value],
              }));
              return part?.success === false ? { ...part, value: motion } : motion;
            },
          }).node,
        ),
      });
    }

    const shorts: ITrouserFixture = fixture(rimHalf);
    const film: AutoMovieMotionHumanPerformance = play(shorts, play(shorts));
    const show = film.bones(wearer.subject);
    const guide = film.bones(shorts.holder.subject);
    const waistRim: (t: number) => IAutoMovieVector3[] =
      requireMotionValue(film.softRim(shorts.prop.subject, "waist"));
    const cuffRim: typeof waistRim = requireMotionValue(film.softRim(shorts.prop.subject, "leftCuff"));
    const cloth = shorts.prop.soft;
    assert.ok(cloth !== undefined && !("lattice" in cloth));
    const readCloth = requireMotionValue(film.soft(shorts.prop.subject));
    const leg = body.colliders.segments
      .filter(({ bone }): boolean => bone === "leftLowerLeg" || bone === "leftFoot" || bone === "leftToes")
      .map(({ bone, offset, rotation, shapes }) => ({
        bone: bone as AutoMovieHumanoidBone,
        local: { position: offset, rotation },
        distances: shapes.map(AutoMovieEnginePhysics.preparePhysicalShapeSegmentDistance),
      }));
    const target: number = AutoMovieEngineFilmTolerance.SITE;
    const check: string[] = [];
    const before: IAutoMovieResolvedBones = show(start + ready);
    const after: IAutoMovieResolvedBones = show(start + finish);
    const signed = (point: IAutoMovieVector3, plane: IAutoMovieVector3): number =>
      vector.dot(vector.subtract(point, plane), axis);
    if (signed(socket(before, body, "toeLeft"), waistPlane) >= 0) check.push("the toe crossed before ready");
    if (signed(socket(after, body, "heelLeft"), cuffPlane) <= 0) check.push("the heel did not clear the cuff");
    for (const [time, plane] of [
      [opening, waistPlane],
      [crossing, cuffPlane],
    ] as const) {
      const bones: IAutoMovieResolvedBones = show(start + time);
      const foot: IAutoMovieVector3 = AutoMovieEngineVector3.mean([
        socket(bones, body, "toeLeft"),
        socket(bones, body, "heelLeft"),
      ]);
      if (!nclose(signed(foot, plane), 0, target)) check.push(`foot centre misses its opening at ${time}`);
    }
    for (const time of [
      ready / 2,
      ready,
      opening,
      (opening + crossing) / 2,
      crossing,
      finish,
      finish + 0.09,
    ]) {
      const t: number = start + time;
      const bones: IAutoMovieResolvedBones = show(t);
      if (!vclose(socket(bones, body, "heelRight"), socket(rest, body, "heelRight"), target) ||
        !vclose(socket(bones, body, "seat"), socket(rest, body, "seat"), target))
        check.push(`the seated support moves at ${t}`);
      if (!vclose(waistRim(t)[0]!, socket(guide(t), body, "gripRight"), target))
        check.push(`the holder loses the waistband at ${t}`);
      const heel: IAutoMovieVector3 = socket(bones, body, "heelLeft");
      const toe: IAutoMovieVector3 = socket(bones, body, "toeLeft");
      for (const rim of [waistRim(t), cuffRim(t)]) {
        for (const [i, first] of rim.entries()) {
          const last: IAutoMovieVector3 = rim[(i + 1) % rim.length]!;
          const gap: number = AutoMovieEngineMath.segmentSegmentDistance(
            heel,
            toe,
            first,
            last,
          );
          if (gap < body.measure.footBreadth / 2 - AutoMovieEngineFilmTolerance.RIGID)
            check.push(`the displayed foot intersects a material rim at ${t}`);
        }
      }

      const positions: number[] = readCloth(t);
      const particles: IAutoMovieVector3[] = cloth.mass.map((_, index) => ({
        x: positions[index * 3]!,
        y: positions[index * 3 + 1]!,
        z: positions[index * 3 + 2]!,
      }));
      for (const segment of leg) {
        const displayed = bones[AutoMovieEngineBoneIndex[segment.bone]]!;
        const frame: IAutoMovieRigidTransform = AutoMovieEngineRigidTransform.prepareCompose(
          AutoMovieEngineRigidTransform.bone(displayed),
        )(segment.local);
        for (const prepareDistance of segment.distances) {
          const distance = prepareDistance(frame);
          for (let i: number = 0; i < cloth.indices.length; i += 3) {
            const a: IAutoMovieVector3 = particles[cloth.indices[i]!]!;
            const b: IAutoMovieVector3 = particles[cloth.indices[i + 1]!]!;
            const c: IAutoMovieVector3 = particles[cloth.indices[i + 2]!]!;
            const middle: IAutoMovieVector3 = vector.mean([a, b, c]);
            const gap: number = Math.min(
              distance(a, b),
              distance(b, c),
              distance(c, a),
              distance(middle, middle),
            );
            if (gap < -AutoMovieEngineFilmTolerance.RIGID)
              check.push(`${segment.bone} intersects displayed cloth face ${i / 3} at ${t} s`);
          }
        }
      }
    }
    if (!cuffRim(start + crossing).some((point, i) =>
      AutoMovieEngineVector3.distance(point, cuffRim(0)[i]!) > 0.03))
      check.push("the material cuff did not deform");
    assert.deepEqual(check, []);

    const narrow: ITrouserFixture = fixture(0.025);
    assert.ok(play(narrow, play(narrow)).errors.some((error): boolean =>
      error.kind === "affordance" && error.axis === "opening"));
  });
});

/**
 * A `trace` stage carries the arm's effector along a path, joined to the goal
 * stage that brings it onto the path's start.
 *
 * On an m-average performer standing facing +Z, the right palm is sent to the
 * start of an L-shaped path (0.15 m along +X, then 0.1 m along +Z) lying in a
 * level frame 0.3 m below and 0.3 m ahead of the right shoulder, settles,
 * traces the path over 1.2 s and returns:
 *
 * Scenarios:
 *
 * 1. The part reports the path's timing defaults (`trace.velocity`,
 *    `trace.acceleration`, `contact.touch`) and the pass's drawn size
 *    (`trace.amplitude`).
 * 2. The palm is on the path's start when the trace opens and on its end, at
 *    the drawn size, when it closes: the end is the start plus the size times
 *    the path's span in the frame's XZ plane, at the start's height. At an
 *    interior key the palm keeps the preceding goal's downward alignment.
 * 3. A trace window shorter than the path's time-optimal timing is refused
 *    with `parameter` on `stages[1].end`.
 * 4. A trace with no effector on it and no goal stage before it is refused
 *    with `parameter` on `stages[0].effector`.
 *
 * @evidence contracts/development/common.md#meaningful-documentation The scenarios name the reported defaults, the path's two ends and the two refusals.
 * @evidence contracts/development/testing.md#behavioral-verification Reads the Reach.arm limb track and typed refusals on a stored body.
 * @evidence contracts/development/testing.md#independent-expectations The ends are the path's own points scaled by the size the part reports, compared with the prepared wrist position composed with the palm socket.
 */
describe("reach trace", () => {
  /*
   * The act's phases, each held at its authored length: the reach onto the
   * path, a settle, the trace over `trace` seconds and the return.
   */
  function laid(
    context: IAutoMovieMotionHumanActionContext,
    trace: number,
  ): IAutoMovieMotionHumanPhases<
    "reach" | "settle" | "trace" | "back" | "start" | "end"
  > {
    return requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
      phases: [
        { name: "reach", length: 0.6, fixed: true, event: false },
        { name: "settle", length: 0.1, fixed: true },
        { name: "trace", length: trace, fixed: true },
        { name: "back", length: 0.6, fixed: true },
      ],
    }));
  }

  test("A `trace` stage carries the arm's effector along a path, joined to the goal stage that brings it onto the path's start", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const context: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
      {
        posture: {
          root: { x: 0, y: body.measure.hipHeight, z: 0 },
          yaw: 0,
          pitch: 0,
          roll: 0,
          joints: {},
          limbs: {},
        },
      },
    );
    const phases = laid(context, 1.2);
    const shoulder: IAutoMovieVector3 = body.poseResolution
      .prepareBones(["rightUpperArm"])
      .map(context.entry.pose)[AutoMovieEngineBoneIndex.rightUpperArm]!
      .worldPosition;
    const origin: IAutoMovieVector3 = {
      x: shoulder.x,
      y: shoulder.y - 0.3,
      z: shoulder.z + 0.3,
    };
    const frame: IAutoMovieMotionFrameTarget = {
      type: "world",
      transform: {
        position: origin,
        rotation: AutoMovieEngineQuaternion.identity(),
      },
    };
    const path: IAutoMovieMotionHumanTrace.IPath = {
      type: "polyline",
      points: [
        { x: 0, y: 0, z: 0 },
        { x: 0.15, y: 0, z: 0 },
        { x: 0.15, y: 0, z: 0.1 },
      ],
    };
    const props: IAutoMovieMotionHumanReach.IArm<string> = {
      phases,
      side: "right",
      stages: [
        {
          type: "goal",
          goal: {
            effector: { type: "hand", side: "right" },
            target: requireMotionValue(AutoMovieMotionHumanTrace.start(context, { path, frame })),
            align: "contact",
          },
          start: "settle",
          touch: true,
        },
        { type: "trace", path, frame, start: "trace", end: "back" },
      ],
      start: "start",
      back: "end",
    };
    const part: IAutoMovieMotionHumanPreparedPart =
      requireMotionValue(AutoMovieMotionHumanReach.arm(context, props));
    const size: number | undefined = part.variations.find(
      (use) => use.key === "trace.amplitude",
    )?.value;
    assert.ok(["trace.velocity", "trace.acceleration", "contact.touch"].every((key) =>
        part.defaults.some((use) => use.key === key),
      ) && size !== undefined, "the part reports the path's timing defaults and the pass's size");

    const track = part.tracks.find(
      (track) => track.type === "limb" && track.limb === "rightArm",
    );
    if (track?.type !== "limb") throw new Error("Expected a right arm trace track");
    const limb: IAutoMovieMotionHumanPreparedLimb = track;
    const socket = body.surfaces.sockets.palmRight;
    const stride: number = limb.position.degree + 1;
    function rotationAtKey(key: number): IAutoMovieQuaternion {
      const [x, y, z, w] = limb.rotation.origins!.slice(4 * key, 4 * key + 4);
      return { x: x!, y: y!, z: z!, w: w! };
    }
    function palmAtKey(key: number): IAutoMovieVector3 {
      const offset: number = 3 * key * stride;
      const coefficients: readonly number[] = limb.position.coefficients;
      return AutoMovieEngineVector3.add(
        {
          x: coefficients[offset]!,
          y: coefficients[offset + stride]!,
          z: coefficients[offset + 2 * stride]!,
        },
        AutoMovieEngineQuaternion.rotateVector(rotationAtKey(key), socket.point),
      );
    }
    const open: number = phases.time("trace");
    const close: number = phases.time("back");
    const first: number = limb.position.times.indexOf(open);
    const lastKey: number = limb.position.times.indexOf(close);
    const traceFrame: ReturnType<typeof AutoMovieMotionHumanFrame.prepareAt> =
      AutoMovieMotionHumanFrame.prepareAt(context, { target: frame });
    const start: IAutoMovieVector3 = requireMotionValue(traceFrame(open)).position;
    const last: IAutoMovieVector3 = path.points[path.points.length - 1]!;
    const end: IAutoMovieVector3 = {
      x: start.x + size! * last.x,
      y: start.y,
      z: start.z + size! * last.z,
    };
    assert.ok(first >= 0 &&
        lastKey > first + 1 &&
        AutoMovieEngineVector3.distance(palmAtKey(first), start) < 1e-6 &&
        AutoMovieEngineVector3.distance(palmAtKey(lastKey), end) < 1e-6, "the palm is on the path's start when the trace opens and on its drawn end when it closes");
    assert.ok(AutoMovieEngineQuaternion.rotateVector(
        rotationAtKey(first + 1),
        socket.normal,
      ).y < -0.999, "the trace inherits the preceding goal's palm-down alignment");

    const hurried = laid(context, 0.02);
    const shortWindow: ReturnType<typeof readMotionFinding> = readMotionFinding(
      AutoMovieMotionHumanReach.arm(context, { ...props, phases: hurried }),
    );
    const missingEffector: ReturnType<typeof readMotionFinding> = readMotionFinding(
      AutoMovieMotionHumanReach.arm(context, {
          ...props,
          stages: [{ type: "trace", path, frame, start: "trace", end: "back" }],
        }),
    );
    assert.ok(shortWindow.kind === "parameter" && shortWindow.axis === "stages[1].end", "a window shorter than the path's timing is refused");
    assert.ok(missingEffector.kind === "parameter" &&
        missingEffector.axis === "stages[0].effector", "a trace with no effector is refused");
  });
});

/**
 * A resting right palm reaches around a still partner from behind, stays on
 * the chest until release and returns through the same flank. A missing
 * partner and an unsupported clasp give typed input refusals.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Names the staged hold, withdrawal and refused inputs.
 * @evidence contracts/development/testing.md#behavioral-verification Calls Reach.wrap directly and samples the placed part through the public evaluator.
 * @evidence contracts/development/testing.md#independent-expectations Places the partner's named chest site from its independent entry bones and compares it with the actor's displayed palm.
 */
describe("reach wrap", () => {
  test("A resting right palm reaches around a still partner from behind, stays on the chest until release and returns through the same flank", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const other: IAutoMovieMotionHumanBody = await humanFixtureBody("f-small");
    const partner = motionActionContext(other, {}, { subject: "partner" });
    const context = motionActionContext(
      body,
      {},
      {
        offset: 3,
        at: { x: 0, y: 0, z: -0.28 },
        partners: [
          {
            subject: partner.subject,
            body: other,
            plan: {
              end: 10,
              events: [],
              contacts: [],
              posture: () => partner.entry.posture,
            },
          },
        ],
      },
    );
    const work: IAutoMovieMotionHumanWork[] = [];
    const samples: number[] = [];
    const measured: IAutoMovieMotionHumanActionContext = {
      ...context,
      work: (item): void => {
        work.push(item);
      },
      performer(subject): IAutoMovieMotionHumanPerformerReader {
        const read = context.performer(subject);
        return {
          ...read,
          prepareBones(requested) {
            const bones = read.prepareBones(requested);
            return (time): IAutoMovieResolvedBones => {
              samples.push(time);
              return bones(time);
            };
          },
        };
      },
    };
    const phases: IAutoMovieMotionHumanPhases<"start" | "end" | "advance" | "embrace" | "release"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(measured, {
      phases: [
        { name: "advance", length: 1, fixed: true },
        { name: "embrace", length: 1, fixed: true },
        { name: "release", length: 1, fixed: true },
      ],
    }));
    const props = {
      phases,
      time: "embrace",
      end: "release",
      sides: ["right"],
      partner: partner.subject,
    } as const satisfies IAutoMovieMotionHumanReach.IWrap<string>;
    const part: IAutoMovieMotionHumanPreparedPart = requireMotionValue(AutoMovieMotionHumanReach.wrap(
      measured,
      props,
    ));
    assert.deepEqual(work.filter(({ command }) => command === "AutoMovieMotionHumanReach.wrap").length, 3, "entry, flank and contact are each fitted once");
    assert.deepEqual(part.events, [
      { name: "embrace", time: 1 },
    ], "arrival on the authored local clock");
    assert.deepEqual(part.contacts, [
        {
          part: "rightHand",
          region: "palmRight",
          kind: "bear",
          load: 0,
          start: 1 / 3,
          end: 2 / 3,
          support: {
            kind: "person",
            type: "region",
            subject: "partner",
            region: "chestRight",
          },
        },
      ], "unloaded palm contact on the independent chest");
    const placed: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(measured, {
      phases,
      base: AutoMovieMotionHumanBase.entered(measured, { phases }),
      parts: [part],
    }));
    const read = AutoMovieMotionHumanEvaluator.prepareRead(body, placed);
    const display = AutoMovieMotionHumanPosture.prepareDisplay(body);
    const palm = body.surfaces.sockets.palmRight;
    const demand = body.poseResolution.prepareBones([palm.bone, "rightLowerArm"]);
    const palmPoint = AutoMovieEngineKinematics.prepareResolveAutoMovieHumanoidSurfacePoint(
      palm,
    );
    const chest = other.surfaces.regions.chestRight;
    const partnerBones = other.poseResolution.prepareBones([chest.bone]).map(
      partner.entry.pose,
    );
    const site = AutoMovieEngineKinematics.prepareResolveAutoMovieHumanoidSurfacePoint(chest)(
      partnerBones[AutoMovieEngineBoneIndex[chest.bone]]!,
    );
    const previousFitCount: number = work.length;
    const previousReadCount: number = samples.length;
    const start = demand.map(context.entry.pose);
    const at = (time: number): IAutoMovieResolvedBones => demand.map(
      display(read(time, [], undefined, context.entry.posture)),
    );
    for (const time of [1.75, 1, 1.25, 2, 1]) {
      const bones = at(time);
      const gap = AutoMovieEngineVector3.distance(
        palmPoint(bones[AutoMovieEngineBoneIndex[palm.bone]]!),
        site,
      );
      assert.ok(gap <= AutoMovieEngineFilmTolerance.SITE, `displayed palm remains on the chest at ${time} s (${gap} m)`);
      assert.ok(bones[AutoMovieEngineBoneIndex.rightLowerArm]!.worldPosition.x < site.x, `the right forearm leads around the right flank at ${time} s`);
    }
    const flank = at(0.5)[AutoMovieEngineBoneIndex.rightHand]!.worldPosition;
    const withdrawal = at(2.5)[AutoMovieEngineBoneIndex.rightHand]!.worldPosition;
    assert.ok(nclose(AutoMovieEngineVector3.distance(flank, withdrawal), 0), "withdrawal retraces the flank");
    const returned = at(3 - 1e-6);
    assert.ok(AutoMovieEngineVector3.distance(
      start[AutoMovieEngineBoneIndex.rightHand]!.worldPosition,
      returned[AutoMovieEngineBoneIndex.rightHand]!.worldPosition,
    ) <= AutoMovieEngineFilmTolerance.SITE, "the wrist returns to its displayed entry");
    assert.deepEqual([work.length, samples.length], [previousFitCount, previousReadCount], "replay repeats no fits or partner reads");
    assert.ok(samples.includes(4) && samples.every((time) => time >= 3), "the independently placed partner is read in film seconds");

    const missing: ReturnType<typeof readMotionFinding> = readMotionFinding(
      AutoMovieMotionHumanReach.wrap(measured, { ...props, partner: "missing" }),
    );
    assert.deepEqual({ kind: missing.kind, axis: missing.axis }, { kind: "participant", axis: "partner" }, "missing partner");
    const clasp: ReturnType<typeof readMotionFinding> = readMotionFinding(
      AutoMovieMotionHumanReach.wrap(measured, { ...props, hands: "clasp" }),
    );
    assert.deepEqual({ kind: clasp.kind, axis: clasp.axis }, { kind: "parameter", axis: "hands" }, "unsupported clasp");
  });
});

/**
 * `humanArmCarryCarried` writes an arm planned once over its span
 * (`AutoMovieMotionHumanArmPlanned.planned`, the sampled path refined by
 * sequential convex optimisation) and, off the span, the joint-space carry from
 * its rest by its weight; composed into an action, the plan is made when the
 * action is (`prepare`) and the off-span carry is solved at knots when the
 * action is prepared (`ready`).
 *
 * The average man stands still for 2 s, his right arm hanging abducted 15
 * degrees; his right hand reaches from where it hangs to 0.25 m up and 0.25 m
 * forward over 0.2 to 0.8 s, holds there to 1.4 s and returns by 1.8 s.
 *
 * Scenarios:
 *
 * 1. Over the hold the hand lies on its goal.
 * 2. Before the reach the arm keeps its rest angles' shoulder.
 * 3. Once the action is prepared the hold shows the same hand.
 *
 * The body is built whole (`humanFixtureBody`): the arm's plan reads the body's
 * pose rig, limb chains, ROM projection, collider bones and tangle model, and
 * the hand is read by resolving the whole posture.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Describes the timed reach, hold and return along with the shoulder before motion and the prepared hold sample.
 * @evidence contracts/development/testing.md#behavioral-verification Composes a carried arm on the stored body rig, then reads the produced posture and reads the resolved hand at three hold seconds and after preparation.
 * @evidence contracts/development/testing.md#independent-expectations The target is an authored offset of 0.25 m up and 0.25 m forward from the resting hand. The hold must reach that point within the fixture's tolerance, and the earlier shoulder must match the held angles.
 */
describe("compose arm carried", () => {
  /**
   * How near the held hand lies to its goal, metres: the arm's plan is solved to
   * a millimetre at its knots (`HUMAN_ARM_TRAJECTORY_TOLERANCE`), and the
   * displayed fit places the hand on the same goal.
   */
  const REACH: number = 1e-3;

  /**
   * The resting shoulder's abduction, degrees: enough to hold the upper arm off
   * the trunk's colliders, which a hanging arm at clinical zero touches.
   */
  const ABDUCTION: number = 15;

  test("`humanArmCarryCarried` writes an arm planned once over its span (`AutoMovieMotionHumanArmPlanned.planned`, the sampled path refined by sequential convex optimisation) and, off the span, the joint-space carry from its rest by its weight; composed into an action, the plan is made when the action is (`prepare`) and the off-span carry is solved at knots when the action is prepared (`ready`)", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    // The right arm hangs abducted clear of the trunk: an arm's plan leaves its
    // action only from outside every body.
    const standing: IAutoMovieMotionHumanPosture = {
      root: { x: 0, y: body.measure.hipHeight, z: 0 },
      yaw: 0,
      pitch: 0,
      roll: 0,
      joints: { rightUpperArm: [0, ABDUCTION, 0] },
      limbs: {},
    };
    const rest: IAutoMoviePose = prepareResolveHumanPosture(body)(standing).pose;
    const hang: IAutoMovieVector3 = preparePoseBones(body)(
      rest,
    )[AutoMovieEngineBoneIndex.rightHand]!.worldPosition;
    const angles: IAutoMovieMotionHumanArmAngles.IAngles =
      AutoMovieMotionHumanReach.prepareAngles("right")(rest);
    const point: IAutoMovieVector3 = {
      x: hang.x,
      y: hang.y + 0.25,
      z: hang.z + 0.25,
    };
    const goal: IAutoMovieHumanLimbGoal = {
      point,
      bend: AutoMovieMotionHumanBend.prepareHang(body, "right")(standing),
    };
    const clock: IAutoMovieMotionClock = linearMotionClock(2, [
      { name: "reach", time: 0.2 },
      { name: "ready", time: 0.8 },
      { name: "relax", time: 1.4 },
      { name: "back", time: 1.8 },
    ]);
    const plan: IAutoMovieMotionHumanActionPlan = requireMotionValue(composeMotionHumanAction({
      base: syntheticHumanPlan({ duration: 2, posture: standing }),
      clock,
      primitives: [
        humanArmCarryCarried({
          body,
          side: "right",
          start: 0,
          end: 2,
          rest: angles,
          span: { start: 0.2, ready: 0.8, relax: 1.4, end: 1.8 },
          weight: clock.envelope(["reach", "ready"], ["relax", "back"]),
          goal: (): IAutoMovieHumanLimbGoal => goal,
        }),
      ],
    }));
    const bones = preparePoseBones(body, ["rightHand"]);
    const resolve = prepareResolveHumanPosture(body);
    function hand(seconds: number, current = plan): IAutoMovieVector3 {
      const pose = resolve(current.posture(seconds)).pose;
      return bones(pose)[AutoMovieEngineBoneIndex.rightHand]!.worldPosition;
    }

    // 1. The hold.
    assert.ok([0.9, 1.1, 1.3].every((t: number): boolean =>
        vclose(hand(t), point, REACH),
      ), "the held hand lies on its goal");

    // 2. Before the reach.
    assert.deepEqual(plan.posture(0.1).joints.rightUpperArm, angles.upper, "the shoulder rests before the reach");

    // 3. Prepared.
    const prepared: IAutoMovieMotionHumanActionPlan = requireMotionValue(plan.prepare!());
    assert.ok(vclose(hand(1.1, prepared), point, REACH), "the prepared hold shows the same hand");
  });
});

/**
 * A planned arm leaves its rest with the hand the action is entered with: at
 * the span's first instant the plan reads and plays the fingers of the entry
 * pose its rest angles come from, not the hand the action shapes later.
 *
 * The average man enters with his right hand closed in a fist, the right arm
 * hanging abducted 15 degrees; the action's own posture gives that hand no
 * finger state, so its base hand is the resolved standing posture's. The right
 * hand reaches 0.25 m up and 0.25 m forward over 0.2 to 0.8 s, holds to 1.4 s
 * and returns by 1.8 s.
 *
 * Scenarios:
 *
 * 1. At the span's first instant, 0.2 s, every right finger joint the action shows
 *    is the entry fist's.
 * 2. On the hold, 1.1 s, every right finger joint is the action's own base hand's.
 */
describe("compose arm entry fingers", () => {
  /**
   * The resting shoulder's abduction, degrees: enough to hold the upper arm off
   * the trunk's colliders, as `test_motions_compose_arm_carried` hangs it.
   */
  const ABDUCTION: number = 15;

  test("A planned arm leaves its rest with the hand the action is entered with: at the span's first instant the plan reads and plays the fingers of the entry pose its rest angles come from, not the hand the action shapes later", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const standing: IAutoMovieMotionHumanPosture = {
      root: { x: 0, y: body.measure.hipHeight, z: 0 },
      yaw: 0,
      pitch: 0,
      roll: 0,
      joints: { rightUpperArm: [0, ABDUCTION, 0] },
      limbs: {},
    };
    // The pose the action is entered from: the same stance with a fist.
    const entry: IAutoMoviePose = prepareResolveHumanPosture(body)({
      ...standing,
      joints: { ...standing.joints, ...HumanHandShape("right", "fist") },
    }).pose;
    const readAngles = AutoMovieMotionHumanReach.prepareAngles("right");
    const rest: IAutoMovieMotionHumanArmAngles.IAngles =
      readAngles(entry);
    const own: IAutoMovieMotionHumanArmAngles.IAngles =
      readAngles(prepareResolveHumanPosture(body)(standing).pose);
    const hang: IAutoMovieVector3 = preparePoseBones(body)(
      entry,
    )[AutoMovieEngineBoneIndex.rightHand]!.worldPosition;
    const goal: IAutoMovieHumanLimbGoal = {
      point: { x: hang.x, y: hang.y + 0.25, z: hang.z + 0.25 },
      bend: AutoMovieMotionHumanBend.prepareHang(body, "right")(standing),
    };
    const clock: IAutoMovieMotionClock = linearMotionClock(2, [
      { name: "reach", time: 0.2 },
      { name: "ready", time: 0.8 },
      { name: "relax", time: 1.4 },
      { name: "back", time: 1.8 },
    ]);
    const plan: IAutoMovieMotionHumanActionPlan = requireMotionValue(composeMotionHumanAction({
      base: syntheticHumanPlan({ duration: 2, posture: standing }),
      clock,
      primitives: [
        humanArmCarryCarried({
          body,
          side: "right",
          start: 0,
          end: 2,
          rest,
          span: { start: 0.2, ready: 0.8, relax: 1.4, end: 1.8 },
          weight: clock.envelope(["reach", "ready"], ["relax", "back"]),
          goal: (): IAutoMovieHumanLimbGoal => goal,
        }),
      ],
    }));
    // Whether every finger joint the posture writes at a second is the hand's.
    function shows(
      seconds: number,
      hand: IAutoMovieMotionHumanArmAngles.IAngles["fingers"],
    ): boolean {
      const joints: IAutoMovieMotionHumanPosture["joints"] =
        plan.posture(seconds).joints;
      const bones: AutoMovieHumanoidBone[] = Object.keys(
        hand ?? {},
      ) as AutoMovieHumanoidBone[];
      return (
        bones.length !== 0 &&
        bones.every((bone: AutoMovieHumanoidBone): boolean => {
          const shown: readonly number[] | undefined = joints[bone];
          const asked: readonly number[] = hand![bone]!;
          return (
            shown !== undefined &&
            shown.every((v: number, i: number): boolean =>
              nclose(v, asked[i]!, 1e-9),
            )
          );
        })
      );
    }

    // 1. The entry's fist at the first instant.
    assert.ok(shows(0.2, rest.fingers), "the first instant shows the entry's fist");

    // 2. The action's own hand on the hold.
    assert.ok(shows(1.1, own.fingers) && !shows(1.1, rest.fingers), "the hold shows the action's own hand");
  });
});

/**
 * A fixed wrist reach fits its authored keys once and replays them by action
 * seconds.
 *
 * Scenarios:
 *
 * 1. The right hand reaches a world wrist key, holds it, and returns to its
 *    posed entry wrist. Preparation reports four key fits.
 * 2. Repeated, reverse and shuffled reads reproduce the displayed elbow and
 *    wrist without another reported fit.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Names the fixed wrist, the key admission and the repeated reads.
 * @evidence contracts/development/testing.md#behavioral-verification Prepares one reach part and observes the displayed arm and the public work observer.
 * @evidence contracts/development/testing.md#independent-expectations The authored wrist and the stored entry pose provide the two endpoint positions independently of the prepared limb track.
 */
describe("compose bend default replay", () => {
  /** Displayed endpoints of the forearm, world metres. */
  interface IArm {
    elbow: IAutoMovieVector3;
    wrist: IAutoMovieVector3;
  }

  test("A fixed wrist reach fits its authored keys once and replays them by action seconds", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const entryContext = motionActionContext(body, {});
    const { entry } = entryContext;
    const armBones = body.poseResolution.prepareBones([
      "rightUpperArm",
      "rightLowerArm",
      "rightHand",
    ]);
    const bones: IAutoMovieResolvedBones = armBones.map(entry.pose);
    const shoulder: IAutoMovieVector3 =
      bones[AutoMovieEngineBoneIndex.rightUpperArm]!.worldPosition;
    const entryWrist: IAutoMovieVector3 =
      bones[AutoMovieEngineBoneIndex.rightHand]!.worldPosition;
    const goal: IAutoMovieVector3 = {
      x: shoulder.x,
      y: shoulder.y - 0.25,
      z: shoulder.z + 0.35,
    };
    let fits: number = 0;
    const context: IAutoMovieMotionHumanActionContext = {
      ...entryContext,
      work: (done: IAutoMovieMotionHumanWork): void => {
        if (
          done.kind === "fit" &&
          done.command === "AutoMovieMotionHumanReach.arm"
        )
          ++fits;
      },
    };
    const phases: NonNullable<ReturnType<typeof AutoMovieMotionHumanPhases.of<never>>["value"]> = requireMotionValue(AutoMovieMotionHumanPhases.of(context, {
      approach: 0.6,
      hold: 0.5,
      release: 0.6,
    }));
    const part: IAutoMovieMotionHumanPreparedPart = requireMotionValue(AutoMovieMotionHumanReach.arm(context, {
      phases,
      side: "right",
      elbow: { type: "strain" },
      stages: [
        {
          type: "goal",
          start: "contact",
          end: "release",
          goal: {
            effector: { type: "hand", side: "right", surface: "wrist" },
            target: {
              type: "world",
              transform: {
                position: goal,
                rotation: AutoMovieEngineQuaternion.identity(),
              },
            },
            align: "contact",
          },
        },
      ],
      back: "end",
    }));
    const motion: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
      phases,
      base: AutoMovieMotionHumanBase.entered(context, { phases }),
      parts: [part],
    }));
    assert.deepEqual(fits, 4, "fits at start, contact, release and end");

    const read = AutoMovieMotionHumanEvaluator.prepareRead(body, motion);
    const display = AutoMovieMotionHumanPosture.prepareDisplay(body);
    function armAt(t: number): IArm {
      const shown: IAutoMovieResolvedBones = armBones.map(
        display(read(t, [], undefined, entry.posture)),
      );
      return {
        elbow: shown[AutoMovieEngineBoneIndex.rightLowerArm]!.worldPosition,
        wrist: shown[AutoMovieEngineBoneIndex.rightHand]!.worldPosition,
      };
    }
    const contact: number = phases.time("contact");
    const release: number = phases.time("release");
    const times: readonly number[] = [0, contact, release, motion.end];
    const forward: readonly IArm[] = times.map(armAt);
    assert.ok(vclose(forward[0]!.wrist, entryWrist, 0.01) &&
        vclose(forward[1]!.wrist, goal, 0.01) &&
        vclose(forward[2]!.wrist, goal, 0.01) &&
        vclose(forward[3]!.wrist, entryWrist, 0.01), "the wrist holds its world goal and returns to its entry");
    assert.ok([3, 2, 1, 0, 1, 3, 0, 2, 1].every((i: number): boolean => {
        const actual: IArm = armAt(times[i]!);
        const expected: IArm = forward[i]!;
        return (
          vclose(actual.elbow, expected.elbow, 1e-9) &&
          vclose(actual.wrist, expected.wrist, 1e-9)
        );
      }), "reverse and shuffled reads reproduce the elbow and the wrist");
    assert.deepEqual(fits, 4, "reading the motion fits no further keys");
  });
});

/**
 * Two-arm playback reads prepared keys without reporting any fit or solve.
 *
 * Scenarios:
 *
 * 1. Prepare a two-palm meeting in front of a standing body.
 * 2. Sample between keys and revisit an earlier instant with no new work.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Identifies the operation counted during preparation and the interval sampled during playback.
 * @evidence contracts/development/testing.md#behavioral-verification Builds and reads the meeting through the public authoring and evaluator entries using the action context's work observer.
 * @evidence contracts/development/testing.md#independent-expectations Both arms need a key fit to approach the shared site. Prepared playback reports zero work even when the reader revisits an earlier time.
 */
describe("posture two arm prepared playback", () => {
  test("Two-arm playback reads prepared keys without reporting any fit or solve", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const work: IAutoMovieMotionHumanWork[] = [];
    const context: IAutoMovieMotionHumanActionContext = {
      ...motionActionContext(body, {}),
      work: (item: IAutoMovieMotionHumanWork): void => {
        work.push(item);
      },
    };
    type Instant = "approach" | "arrive" | "separate";
    const phases: IAutoMovieMotionHumanPhases<Instant> =
      requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
        phases: [
          { name: "approach", length: 0.5, fixed: true, event: false },
          { name: "arrive", length: 0.5, fixed: true },
          { name: "separate", length: 0.5, fixed: true },
        ],
      }));
    const entry: IAutoMovieResolvedBones = body.poseResolution.resolveMap(
      context.entry.pose,
    );
    const left: IAutoMovieResolvedBone =
      entry[AutoMovieEngineBoneIndex.leftUpperArm]!;
    const right: IAutoMovieResolvedBone =
      entry[AutoMovieEngineBoneIndex.rightUpperArm]!;
    const motion: IAutoMovieMotionHumanPrepared =
      requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
        phases,
        base: preparedMotion.part(),
        parts: [
          requireMotionValue(AutoMovieMotionHumanReach.meet(context, {
            phases,
            site: {
              type: "world",
              transform: {
                position: {
                  x: (left.worldPosition.x + right.worldPosition.x) / 2,
                  y: (left.worldPosition.y + right.worldPosition.y) / 2 - 0.16,
                  z: (left.worldPosition.z + right.worldPosition.z) / 2 + 0.39,
                },
                rotation: { x: 0, y: 0, z: 0, w: 1 },
              },
            },
            contact: "palms",
            times: { contact: "arrive", release: "separate" },
          })),
        ],
        decisive: "contact",
      }));
    const fitted: number = work.filter(
      (item: IAutoMovieMotionHumanWork): boolean =>
        item.command === "AutoMovieMotionHumanReach.meet" && item.kind === "fit",
    ).length;
    assert.ok(fitted >= 2, "both arms fitted during preparation");

    const read: ReturnType<typeof AutoMovieMotionHumanEvaluator.prepareRead> =
      AutoMovieMotionHumanEvaluator.prepareRead(body, motion);
    const preparedWork: number = work.length;
    for (const seconds of [0.25, 0.75, 1.25, 0.25])
      read(seconds, [], undefined, context.entry.posture);
    assert.deepEqual(work.length, preparedWork, "interior samples add no work");
  });
});
