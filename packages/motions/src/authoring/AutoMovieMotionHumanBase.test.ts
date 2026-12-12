import assert from "node:assert/strict";
import { describe, test } from "vitest";
import {
  AutoMovieArchetypeLadder,
  AutoMovieArchetypeSwing,
  AutoMovieArchetypeTree,
} from "@automovie/archetypes";
import { nclose, vclose } from "@automovie/config";
import {
  AutoMovieEngineAnkleDorsiflexion,
  AutoMovieEngineBoneIndex,
  AutoMovieEngineFilmTolerance,
  AutoMovieEngineGravity,
  AutoMovieEngineKinematics,
  AutoMovieEngineMath,
  AutoMovieEngineMotionCycle,
  AutoMovieEngineMotionFrame,
  AutoMovieEngineQuaternion,
  AutoMovieEngineRomTolerance,
  AutoMovieEngineText,
  AutoMovieEngineTransform,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  AutoMovieHumanoidBone,
  AutoMovieHumanoidSocket,
  IAutoMovieAffordance,
  IAutoMovieHumanoidSurfaces,
  IAutoMovieJointPose,
  IAutoMovieMotionCycle,
  IAutoMovieMotionEntityReader,
  IAutoMovieMotionError,
  IAutoMovieMotionEvent,
  IAutoMovieMotionFrameSample,
  IAutoMovieMotionFrameTarget,
  IAutoMovieMotionFrameTargetSite,
  IAutoMovieMotionFrameTargetWorld,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBase,
  IAutoMovieMotionHumanBaseClimbBranches,
  IAutoMovieMotionHumanBaseClimbHands,
  IAutoMovieMotionHumanBaseClimbLadder,
  IAutoMovieMotionHumanBaseClimbRope,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanContactWindow,
  IAutoMovieMotionHumanEntryState,
  IAutoMovieMotionHumanExerciseKey,
  IAutoMovieMotionHumanHand,
  IAutoMovieMotionHumanLogRoll,
  IAutoMovieMotionHumanPhases,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPrepared,
  IAutoMovieMotionHumanPreparedContact,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionHumanProp,
  IAutoMovieMotionHumanPropReader,
  IAutoMovieMotionHumanRopeClimb,
  IAutoMovieMotionHumanRopeDescend,
  IAutoMovieMotionHumanRopeSwing,
  IAutoMovieMotionHumanSeated,
  IAutoMovieMotionHumanSegment,
  IAutoMovieMotionHumanSupport,
  IAutoMovieMotionHumanSwim,
  IAutoMovieMotionHumanVariation,
  IAutoMovieMotionHumanVerdicts,
  IAutoMoviePose,
  IAutoMovieQuaternion,
  IAutoMovieResolvedBone,
  IAutoMovieResolvedBones,
  IAutoMovieResult,
  IAutoMovieRigidTransform,
  IAutoMovieScheduleCue,
  IAutoMovieSkeletonPoseResolution,
  IAutoMovieVector3,
} from "@automovie/interface";

import { requireArchetypeFixture } from "../internal/test/requireArchetypeFixture";
import {
  AutoMovieMotionHumanAuthoring,
  AutoMovieMotionHumanBalance,
  AutoMovieMotionHumanChain,
  AutoMovieMotionHumanEvaluator,
  AutoMovieMotionHumanFrame,
  AutoMovieMotionHumanHandFrame,
  AutoMovieMotionHumanObject,
  AutoMovieMotionHumanPerformance,
  AutoMovieMotionHumanPose,
  AutoMovieMotionHumanPosture,
  AutoMovieMotionHumanVerdicts,
} from "../index";
import {
  humanPostureHeading,
} from "../internal/body-kinematics/humanPostureHeading";
import {
  prepareHumanCollidersLowest,
} from "../internal/collider-placement/bounds/prepareHumanCollidersLowest";
import {
  prepareStandPosture,
} from "../internal/locomotion/prepareStandPosture";
import { humanRopeRope } from "../internal/locomotion/traversal/humanRopeRope";
import {
  prepareHumanRootTrack,
} from "../internal/prepared-tracks/prepareHumanRootTrack";
import { IDENTITY } from "../internal/reference-frames/IDENTITY";
import { ZERO } from "../internal/reference-frames/ZERO";
import { humanFrameTurn } from "../internal/reference-frames/humanFrameTurn";
import { ropeFixture } from "../internal/test/motions/authoring/ropeFixture";
import { readMotionFinding } from "../internal/test/motions/readMotionFinding";
import { requireMotionValue } from "../internal/test/motions/requireMotionValue";
import { humanFixtureBody } from "../internal/test/motions/humanFixtureBody";
import {
  motionActionContext,
} from "../internal/test/motions/motionActionContext";
import { preparedMotion } from "../internal/test/motions/preparedMotion";
import { testAffordance } from "../internal/test/motions/testAffordance";
import { variationBand } from "../internal/test/motions/variationBand";
import { AutoMovieMotionHumanBase } from "./AutoMovieMotionHumanBase";
import { AutoMovieMotionHumanDefaults } from "./AutoMovieMotionHumanDefaults";
import { AutoMovieMotionHumanPhases } from "./AutoMovieMotionHumanPhases";

function motionFindingPair(result: IAutoMovieResult<unknown, IAutoMovieMotionError>): readonly [string, string] {
  const found = readMotionFinding(result);
  return [found.kind, found.path];
}

/**
 * The base commands hold the base an act was entered on for the act's
 * phases, and refuse an act whose entry is on another base.
 *
 * Scenarios, on the average man and the smallest woman:
 *
 * 1. `entered` lasts the phases' duration, returns the entry posture itself
 *    at every second and reports the entry's supports over the whole act.
 * 2. `stand` lasts the phases' duration, keeps the entry heading, plants
 *    both feet over the whole act, and moves with the performer: standing
 *    1 m left and 2 m ahead moves its root by exactly that.
 * 3. Reads repeated, out of order and shuffled give the same posture at the
 *    same second.
 * 4. Each of `stand`, `seat`, `kneel` and `lie` on an entry of another base
 *    is refused as `base` on axis `base`, with the one base it accepts as the
 *    alternative and a one-sentence fix; each accepts its own base.
 * 5. `settle` holds the entry until it opens, reaches the posture placed by
 *    its frame (a quarter turn and a translation, computed by hand) when it
 *    closes, passes its one via point at the window's middle, leaves the
 *    entry at rest, and refuses a window that closes before it opens.
 * 6. `settle` preserves its incoming world velocity at the opening, and a
 *    moving platform carries the reached posture without pulling a body at
 *    rest when the window opens.
 *
 * @evidence contracts/development/common.md#meaningful-documentation The scenarios name each held property and each refused entry.
 * @evidence contracts/development/testing.md#behavioral-verification Builds bases on typed synthetic contexts and reads the plans and refusals.
 * @evidence contracts/development/testing.md#independent-expectations Durations come from the phases, the translation from the two stand points, and the accepted base from the command called.
 */
describe("base", () => {
  test("The base commands hold the base an act was entered on for the act's phases, and refuse an act whose entry is on another base", async () => {
    for (const name of ["m-average", "f-small"] as const) {
      const body = await humanFixtureBody(name);
      const context: IAutoMovieMotionHumanActionContext = motionActionContext(
        body,
        {},
        { yaw: 30 },
      );
      const phases: IAutoMovieMotionHumanPhases = requireMotionValue(AutoMovieMotionHumanPhases.of(
        context,
        { approach: 0.5, hold: 0.3 },
      ));

      function observe(
        base: IAutoMovieMotionHumanPreparedPart,
        owner = context,
        supplied?: (time: number) => IAutoMovieMotionFrameSample,
      ) {
        const motion: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(owner, {
          phases,
          base,
          parts: [],
        }));
        const read = AutoMovieMotionHumanEvaluator.prepareRead(body, motion);
        const frames: Array<(t: number) => IAutoMovieMotionFrameSample> = motion.inputs.map(
          (input: typeof motion.inputs[number]): ((t: number) => IAutoMovieMotionFrameSample) => {
            if (supplied !== undefined) return supplied;
            const frame: ReturnType<typeof AutoMovieMotionHumanFrame.prepareSample> =
              AutoMovieMotionHumanFrame.prepareSample(owner, input);
            return (t: number): IAutoMovieMotionFrameSample => requireMotionValue(frame(t));
          },
        );
        return {
          end: motion.end,
          contacts: motion.contacts,
          posture: (time: number) =>
            read(
              time,
              frames.map((frame) => frame(time)),
              undefined,
              owner.entry.posture,
            ),
        };
      }

      // 1. The entered base.
      const entered = observe(
        AutoMovieMotionHumanBase.entered(context, { phases }),
      );
      assert.ok(nclose(entered.end, phases.end), `${name}: the entered base lasts the phases`);
      assert.ok([0, phases.end / 2, phases.end].every(
          (s: number): boolean => vclose(entered.posture(s).root, context.entry.posture.root) && nclose(entered.posture(s).yaw, context.entry.posture.yaw),
        ), `${name}: the entered base holds the entry posture`);
      assert.deepEqual(entered.contacts.map((c) => [c.part, c.start, c.end]), context.entry.supports.map((s) => [s.part, 0, 1]), `${name}: the entered base stands on the entry's supports`);

      // 2. The standing base.
      const stood: ReturnType<typeof observe> = observe(requireMotionValue(AutoMovieMotionHumanBase.stand(context, { phases })));
      assert.ok(nclose(stood.end, phases.end), `${name}: the standing base lasts the phases`);
      assert.ok(nclose(stood.posture(0).yaw, 30), `${name}: the standing base keeps the entry heading`);
      assert.deepEqual(stood.contacts.map((c) => [c.part, c.kind, c.start, c.end]), [
          ["leftFoot", "plant", 0, 1],
          ["rightFoot", "plant", 0, 1],
        ], `${name}: the standing base plants both feet throughout`);
      const offset: IAutoMovieVector3 = { x: 1, y: 0, z: 2 };
      const translated = motionActionContext(body, {}, { yaw: 30, at: offset });
      const moved: ReturnType<typeof observe> = observe(
        requireMotionValue(AutoMovieMotionHumanBase.stand(translated, { phases })),
        translated,
      );
      const here: IAutoMovieVector3 = stood.posture(0).root;
      assert.ok(vclose(moved.posture(0).root, {
          x: here.x + offset.x,
          y: here.y + offset.y,
          z: here.z + offset.z,
        }), `${name}: the standing base moves with the performer`);

      // 3. Pure sampling.
      const seconds: number[] = [0.7, 0.1, 0.4, 0.1, 0.7];
      const reads: IAutoMovieMotionHumanPosture[] = seconds.map((s: number) =>
        stood.posture(s),
      );
      assert.ok(JSON.stringify(reads[0]) === JSON.stringify(reads[4]) &&
          JSON.stringify(reads[1]) === JSON.stringify(reads[3]), `${name}: repeated and shuffled reads agree`);

      // 4. Refusals and acceptance.
      function on(kind: IAutoMovieMotionHumanBase.Kind): IAutoMovieMotionHumanActionContext {
        const base: IAutoMovieMotionHumanBase =
          kind === "seated" ? { kind: "seated" } : { kind };
        return { ...context, entry: { ...context.entry, base } };
      }
      const commands = [
        ["stand", "standing", AutoMovieMotionHumanBase.stand],
        ["seat", "seated", AutoMovieMotionHumanBase.seat],
        ["kneel", "kneeling", AutoMovieMotionHumanBase.kneel],
        ["lie", "lying", AutoMovieMotionHumanBase.lie],
      ] as const;
      // 5. Settling into a posture expressed in a frame.
      const frame: IAutoMovieRigidTransform = {
        position: { x: 2, y: 0.5, z: -1 },
        rotation: { x: 0, y: Math.SQRT1_2, z: 0, w: Math.SQRT1_2 },
      };
      const posture: IAutoMovieMotionHumanPosture = {
        ...context.entry.posture,
        root: { x: 0.1, y: 0.9, z: 0.2 },
        yaw: 10,
        pitch: 0,
        roll: 0,
      };
      const over: IAutoMovieVector3 = { x: 1, y: 2.5, z: 0 };
      const settling = requireMotionValue(AutoMovieMotionHumanBase.settle(context, {
        phases,
        posture,
        frame: { type: "world", transform: frame },
        via: [
          {
            type: "world",
            transform: { position: over, rotation: { x: 0, y: 0, z: 0, w: 1 } },
          },
        ],
        start: "start",
        end: "contact",
      }));
      const settled = observe(settling);
      const opening: number = phases.time("start");
      const closing: number = phases.time("contact");
      assert.ok(vclose(settled.posture(opening).root, context.entry.posture.root), `${name}: settle holds the entry before it opens`);
      // A quarter turn about +Y carries the local root (0.1, 0.9, 0.2) to
      // (0.2, 0.9, -0.1); the frame then adds its position, and the heading
      // adds 90 degrees to the posture's 10.
      const landed: IAutoMovieMotionHumanPosture = settled.posture(closing);
      assert.ok(vclose(landed.root, { x: 2.2, y: 1.4, z: -1.1 }) &&
          nclose(landed.yaw, 100, 1e-6), `${name}: settle reaches the posture in its frame`);
      assert.ok(vclose(settled.posture((opening + closing) / 2).root, over), `${name}: settle passes the via point at its knot`);
      const path = settling.tracks.find(
        (track) => track.type === "root" && track.input === "settle",
      );
      assert.ok(path?.type === "root" && path.position.degree > 0 &&
          [0, 1, 2].every((axis) =>
            nclose(path.position.coefficients[axis * (path.position.degree + 1) + 1]!, 0, 1e-12),
          ), `${name}: settle leaves the entry at rest`);
      const refusedSettle = AutoMovieMotionHumanBase.settle(context, {
          phases,
          posture,
          frame: { type: "world", transform: frame },
          start: "contact",
          end: "start",
        });
      assert.equal(refusedSettle.success, false);
      assert.equal(refusedSettle.value, null);
      const backwards = refusedSettle.errors[0];
      assert.ok(backwards !== undefined &&
          backwards.kind === "parameter" &&
          backwards.axis === "to" &&
          !backwards.fix.includes(". "), `${name}: settle refuses a window that closes before it opens`);

      // The first coefficient after the constant is the root's exact entry
      // derivative. The unit world frame makes the track axes the world axes.
      const velocity = 0.8;
      const carried = motionActionContext(
        body,
        {},
        {
          yaw: 30,
          velocity: { x: velocity, y: 0, z: 0 },
        },
      );
      const incoming = requireMotionValue(AutoMovieMotionHumanBase.settle(carried, {
        phases,
        posture,
        frame: {
          type: "world",
          transform: {
            position: { x: 0, y: 0, z: 0 },
            rotation: { x: 0, y: 0, z: 0, w: 1 },
          },
        },
        start: "start",
        end: "contact",
      }));
      const root = incoming.tracks.find(
        (track) => track.type === "root" && track.input !== undefined,
      );
      assert.ok(root?.type === "root" && root.position.degree > 0 &&
          nclose(root.position.coefficients[1]!, velocity, 1e-9), `${name}: the set-down inherits the incoming world velocity`);

      // The platform translates at constant speed in world X. Its analytical
      // frame and rates are the same ones supplied to the prepared evaluator.
      const still = { x: 0, y: 0, z: 0 };
      const platformFrame = (time: number): IAutoMovieRigidTransform => ({
        ...frame,
        position: { ...frame.position, x: frame.position.x + velocity * time },
      });
      const sample = (time: number): IAutoMovieMotionFrameSample => ({
        transform: platformFrame(time),
        velocity: { x: velocity, y: 0, z: 0 },
        angularVelocity: still,
        acceleration: still,
      });
      const platform = motionActionContext(
        body,
        {},
        {
          yaw: 30,
          props: [
            { subject: "platform", points: {}, frame, motion: platformFrame },
          ],
        },
      );
      const setDown = observe(
        requireMotionValue(AutoMovieMotionHumanBase.settle(platform, {
          phases,
          posture,
          frame: { type: "root", entity: "platform" },
          start: "start",
          end: "contact",
        })),
        platform,
        sample,
      );
      assert.ok(vclose(setDown.posture(1e-5).root, platform.entry.posture.root, 1e-7), `${name}: the moving platform does not pull the root at the opening`);
      for (const time of [closing, phases.end - 1 / 120])
        assert.ok(vclose(setDown.posture(time).root, { x: 2.2 + velocity * time, y: 1.4, z: -1.1 }), `${name}: the landed posture rides the moving platform at ${time} s`);

      for (const [command, accepted, build] of commands) {
        const other: IAutoMovieMotionHumanBase.Kind =
          accepted === "standing" ? "seated" : "standing";
        const found: IAutoMovieMotionError = readMotionFinding(
          build(on(other), { phases }),
        );
        assert.ok(found !== null &&
            found.kind === "base" &&
            found.axis === "base" &&
            found.value === other &&
            JSON.stringify(found.feasible) ===
              JSON.stringify({ kind: "alternatives", values: [accepted] }) &&
            found.fix.length > 0 &&
            !found.fix.includes(". "), `${name}: ${command} refuses an entry ${other}`);
        assert.ok(nclose(
            observe(requireMotionValue(build(on(accepted), { phases })), on(accepted)).end,
            phases.end,
          ), `${name}: ${command} accepts an entry ${accepted}`);
      }
    }
  });
});

/**
 * Verify the grounded brace at its set key and during the hold.
 *
 * Scenarios:
 * 1. At 0.8 s the rear foot lands and broadens the support polygon.
 * 2. After landing, the centre of mass stays over the widened support.
 * 3. A single pad cannot supply two palm bearings.
 *
 */
describe("base brace", () => {
  test("Verify the grounded brace at its set key and during the hold", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const context: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
    );
    const phases: IAutoMovieMotionHumanPhases<"start" | "end" | "prepare" | "hold"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
      phases: [
        { name: "prepare", length: 0.8, fixed: true, event: false },
        { name: "hold", length: 0.7, fixed: true, event: false },
      ],
    }));
    const base: IAutoMovieMotionHumanPreparedPart = requireMotionValue(AutoMovieMotionHumanBase.brace(context, {
      phases,
      time: "hold",
    }));
    const motion: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
      phases,
      base,
      parts: [],
    }));
    assert.equal(motion.events.find(({ name }) => name === "set")?.time, 0.8);
    assert.ok(motion.contacts.some(({ kind, start, end }) =>
      kind === "plant" && nclose(start * motion.end, 0.8) && end === 1,
    ));

    const read = AutoMovieMotionHumanEvaluator.prepareRead(body, motion);
    const support = AutoMovieMotionHumanBalance.prepareSupport(context);
    const centre = AutoMovieMotionHumanBalance.prepareCentre(context);
    const hull = AutoMovieEngineMath.prepareConvexHull2D();
    const entry: IAutoMovieMotionHumanPosture = context.entry.posture;
    const initial: number = width(support({ posture: entry }).points);
    const display = AutoMovieMotionHumanPosture.prepareDisplay(body);
    const sternum = body.surfaces.regions.sternum;
    const point = AutoMovieEngineKinematics.prepareResolveAutoMovieHumanoidSurfacePoint(
      sternum,
    );
    const palms = (["left", "right"] as const).map((side) =>
      AutoMovieMotionHumanHandFrame.prepareOfPose(body, side, "palm", "flat"),
    );
    const advance: number = 0.55 * (body.measure.upperArm + body.measure.forearm);
    // The isolated evaluator uses a half-open interval for its tracks.
    for (const t of [0.8, 1.15, motion.end - 1e-6]) {
      const posture: IAutoMovieMotionHumanPosture = read(t, [], undefined, entry);
      const points: readonly IAutoMovieVector3[] = support({ posture }).points;
      assert.ok(posture.root.y < entry.root.y, `pelvis lowers at ${t} s`);
      assert.ok(width(points) > initial);
      assert.ok(
        AutoMovieEngineMath.preparePointInHull(hull(points))(
          centre({ posture }).centre,
        ),
      );
      const pose = display(posture);
      const chest = point(
        body.poseResolution.resolveMap(pose)[AutoMovieEngineBoneIndex[sternum.bone]]!,
      );
      for (const palm of palms)
        assert.ok(nclose(palm(pose).point.z - chest.z, advance, AutoMovieEngineFilmTolerance.SITE));
    }

    const refusal = readMotionFinding(
      AutoMovieMotionHumanBase.brace(context, {
        phases,
        time: "hold",
        palms: {
          left: { prop: "wall", site: "pad" },
          right: { prop: "wall", site: "pad" },
        },
      }),
    );
    assert.equal(refusal.kind, "parameter");
    assert.equal(refusal.axis, "palms");

    function width(points: readonly IAutoMovieVector3[]): number {
      const across: number[] = points.map(({ x }) => x);
      return Math.max(...across) - Math.min(...across);
    }
  });
});

/**
 * Verify loaded palm bearings on independently named wall surfaces over a brace.
 *
 * Scenarios:
 * 1. Both soles keep the lowered stagger while both palms hold their own wall
 *    pads from set through the hold, with each palm bearing its distal arm mass.
 * 2. A point-only pad or a fixture without a stationary interval refuses.
 */
describe("base brace bearing", () => {
  test("Verify loaded palm bearings on independently named wall surfaces over a brace", async () => {
    const body = await humanFixtureBody("m-average");
    const entry = motionActionContext(body, {});
    const set: number = 0.8;
    const phases: IAutoMovieMotionHumanPhases<"start" | "end" | "approach" | "hold"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(entry, {
      phases: [
        { name: "approach", length: set, fixed: true, event: false },
        { name: "hold", length: 0.7, fixed: true, event: false },
      ],
    }));
    const base: IAutoMovieMotionHumanPreparedPart = requireMotionValue(
      AutoMovieMotionHumanBase.brace(entry, { phases, time: "hold" }),
    );
    const bare: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(entry, {
      phases,
      base,
      parts: [],
    }));
    const braced = AutoMovieMotionHumanEvaluator.prepareRead(body, bare)(
      set,
      [],
      undefined,
      entry.entry.posture,
    );
    const display = AutoMovieMotionHumanPosture.prepareDisplay(
      body,
      entry.entry.pose,
    );
    const bracedBones = body.poseResolution.resolveMap(display(braced));
    const sternum = body.surfaces.regions.sternum;
    const chest: IAutoMovieVector3 = AutoMovieEngineKinematics
      .prepareResolveAutoMovieHumanoidSurfacePoint(sternum)(
        bracedBones[AutoMovieEngineBoneIndex[sternum.bone]]!,
      );

    // The wall stands 25 mm ahead of the brace's raised palms at the set key.
    const depth: number =
      chest.z + 0.55 * (body.measure.upperArm + body.measure.forearm) + 0.025;
    const normal: IAutoMovieVector3 = { x: 0, y: 0, z: -1 };
    const sides: readonly AutoMovieHumanSide[] = ["left", "right"];
    const padSize: number = 0.16;
    const pads = sides.map((side) => ({
      side,
      id: `${side}Pad`,
      point: {
        x: chest.x + (side === "left" ? 1 : -1) * body.measure.shoulderHalfWidth,
        y: chest.y,
        z: depth,
      },
    }));
    const wall: IAutoMovieMotionHumanProp = {
      subject: "wall",
      fixed: true,
      frame: {
        position: { x: 0, y: 0, z: 0 },
        rotation: { x: 0, y: 0, z: 0, w: 1 },
      },
      points: Object.fromEntries(pads.map(({ id, point }) => [id, { point, normal }])),
      affordances: pads.map(({ id, point }) => ({
        id,
        kind: "surface",
        extent: null,
        width: padSize,
        depth: padSize,
        // +X points up along the wall and +Y points out toward the performer.
        frame: AutoMovieEngineTransform.of(point, { x: -0.5, y: -0.5, z: 0.5, w: 0.5 }),
      })),
    };
    const targets: NonNullable<IAutoMovieMotionHumanBase.IBrace["palms"]> = {
      left: { prop: wall.subject, site: "leftPad" },
      right: { prop: wall.subject, site: "rightPad" },
    };
    const context: IAutoMovieMotionHumanActionContext = onStage(wall, true);
    const supported: IAutoMovieMotionHumanPreparedPart = requireMotionValue(AutoMovieMotionHumanBase.brace(context, {
      phases,
      time: "hold",
      palms: targets,
    }));
    const motion: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
      phases,
      base: supported,
      parts: [],
    }));
    assert.ok(
      nclose(motion.events.find(({ name }) => name === "set")!.time, set),
    );
    const plants = motion.contacts.filter(({ kind }) => kind === "plant");
    for (const side of sides)
      assert.ok(plants.some(({ part, support, start, end }) =>
        part === `${side}Foot` && support.kind === "ground" &&
        start <= set / motion.end && end === 1,
      ));
    const bearings = motion.contacts.filter(({ kind }) => kind === "bear");
    assert.equal(bearings.length, pads.length);
    for (const { side, id } of pads) {
      const window = bearings.find(({ part }) => part === `${side}Hand`);
      assert.ok(window);
      assert.deepEqual(window.support, {
        kind: "prop",
        subject: wall.subject,
        point: id,
        carries: false,
      });
      assert.ok(nclose(window.start * motion.end, set));
      assert.equal(window.end, 1);
      assert.ok(window.material);
      assert.equal(window.material.bone, `${side}Hand`);
      assert.ok(window.material.clearance >= -AutoMovieEngineFilmTolerance.RIGID);
      assert.ok(window.material.clearance <= AutoMovieEngineFilmTolerance.SITE);
      assert.ok(Math.abs(window.material.point.x) <= padSize / 2);
      assert.ok(Math.abs(window.material.point.z) <= padSize / 2);
      const mass = body.massModel.segments
        .filter(({ bone }) => bone === `${side}LowerArm` || bone === `${side}Hand`)
        .reduce((sum, segment) => sum + segment.mass, 0);
      assert.ok(nclose(window.load ?? -1, mass / body.massModel.mass, 1e-12));
    }

    const inputs: ReturnType<typeof AutoMovieMotionHumanFrame.prepareSample>[] = motion.inputs.map(
      (input: typeof motion.inputs[number]): ReturnType<typeof AutoMovieMotionHumanFrame.prepareSample> =>
        AutoMovieMotionHumanFrame.prepareSample(context, input),
    );
    const read = AutoMovieMotionHumanEvaluator.prepareRead(body, motion);
    const support = AutoMovieMotionHumanBalance.prepareSupport(context);
    const centre = AutoMovieMotionHumanBalance.prepareCentre(context);
    const hull = AutoMovieEngineMath.prepareConvexHull2D();
    const soles = [body.surfaces.sockets.soleLeft, body.surfaces.sockets.soleRight]
      .map((site) => ({
        index: AutoMovieEngineBoneIndex[site.bone],
        point: AutoMovieEngineKinematics.prepareResolveAutoMovieHumanoidSurfacePoint(site),
      }));
    const palms = pads.map(({ side, point }) => ({
      side,
      point,
      read: AutoMovieMotionHumanHandFrame.prepareOfPose(
        body,
        side,
        "palm",
        "flat",
      ),
    }));
    const opposed: number = -Math.cos(
      (AutoMovieEngineFilmTolerance.SITE_ATTITUDE * Math.PI) / 180,
    );
    for (const t of [set, (set + motion.end) / 2, motion.end - 1e-6]) {
      const posture: IAutoMovieMotionHumanPosture = read(
        t,
        inputs.map((sample: typeof inputs[number]): IAutoMovieMotionFrameSample => requireMotionValue(sample(t))),
        undefined,
        context.entry.posture,
      );
      assert.ok(
        posture.root.y < context.entry.posture.root.y,
        `pelvis lowers at ${t} s`,
      );
      assert.ok(AutoMovieEngineMath.preparePointInHull(
        hull(support({ posture }).points),
      )(centre({ posture }).centre));
      const pose: IAutoMoviePose = display(posture);
      const bones = body.poseResolution.resolveMap(pose);
      for (const { index, point } of soles) {
        assert.ok(
          vclose(
            point(bones[index]!),
            point(bracedBones[index]!),
            AutoMovieEngineFilmTolerance.SLIP,
          ),
        );
      }
      for (const palm of palms) {
        const shown: IAutoMovieMotionHumanHand.IFrame = palm.read(pose);
        const gap: number = Math.hypot(
          shown.point.x - palm.point.x,
          shown.point.y - palm.point.y,
        );
        assert.ok(
          gap <= AutoMovieEngineFilmTolerance.SITE,
          `${palm.side} palm bears on its pad at ${t} s (gap ${gap} m)`,
        );
        assert.ok(AutoMovieEngineVector3.dot(shown.normal, normal) <= opposed);
        assert.ok(Math.abs(shown.point.x - palm.point.x) <= padSize / 2);
        assert.ok(Math.abs(shown.point.y - palm.point.y) <= padSize / 2);
        assert.ok(
          shown.point.z - palm.point.z <= AutoMovieEngineFilmTolerance.RIGID,
        );
      }
    }

    const pointOnly: IAutoMovieMotionHumanProp = {
      ...wall,
      affordances: wall.affordances!.map((pad) =>
        pad.id === targets.left.site
          ? { id: pad.id, kind: "surface", extent: null, frame: pad.frame }
          : pad,
      ),
    };
    for (const refused of [onStage(pointOnly, true), onStage(wall, false)]) {
      const refusal = readMotionFinding(
        AutoMovieMotionHumanBase.brace(refused, {
          phases,
          time: "hold",
          palms: targets,
        }),
      );
      assert.equal(refusal.kind, "affordance");
      assert.equal(refusal.axis, "palms.left");
    }

    function onStage(
      fixture: IAutoMovieMotionHumanProp,
      stationary: boolean,
    ): IAutoMovieMotionHumanActionContext {
      const placed: IAutoMovieMotionHumanActionContext = motionActionContext(
        body,
        {},
        {
          posture: entry.entry.posture,
          pose: entry.entry.pose,
          props: [fixture],
        },
      );
      return {
        ...placed,
        prop: (subject) => ({
          ...placed.prop(subject),
          restsThrough: (end) => stationary && end <= set + 0.7,
        }),
      };
    }
  });
});

/**
 * Pin the shared refusal path of the course and its measurement.
 *
 * Scenarios:
 * 1. A zero rung count is refused before any ladder geometry is read.
 * 2. An access direction that disagrees with the count is refused at binding.
 * 3. A ladder with a single free hand or a rope with no fixed line refuses.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Names the parameter and affordance refusals.
 * @evidence contracts/development/testing.md#behavioral-verification Uses the public course and measurement calls with typed input.
 * @evidence contracts/development/testing.md#independent-expectations Checks each refusal kind and axis from the course contract before geometry is read.
 */
describe("base climb course admission", () => {
  test("Pin the shared refusal path of the course and its measurement", async () => {
    const body = await humanFixtureBody("m-average");
    const context = motionActionContext(body, {});
    const phases: IAutoMovieMotionHumanPhases<"start" | "end" | "course"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
      phases: [{ name: "course", length: 8, fixed: true, event: false }],
    }));
    const route = {
      type: "ladder",
      ladder: "ladder",
      rungs: 0,
      landing: { prop: "loft", point: "edge", direction: "up" },
    } as const;
    check({ route }, "parameter", "route.rungs");
    check(
      { route: { ...route, rungs: -2 } },
      "parameter",
      "route.landing.direction",
    );
    check(
      { route: { ...route, rungs: 1 }, hands: ["left"] },
      "affordance",
      "hands",
    );
    check(
      {
        route: {
          type: "rope",
          line: { type: "site", entity: "rope", site: "line" },
          rise: 1,
        },
      },
      "affordance",
      "route.line",
    );

    function check(
      props: IAutoMovieMotionHumanBase.IMeasureClimb,
      kind: "parameter" | "affordance",
      axis: string,
    ): void {
      const measure = AutoMovieMotionHumanBase.measureClimb(context, props);
      assert.ok(!measure.success);
      assert.equal(measure.errors[0]!.kind, kind);
      assert.equal(measure.errors[0]!.axis, axis);
      const refuse = readMotionFinding(AutoMovieMotionHumanBase.climb(context, {
          ...props,
          phases,
          start: "start",
          end: "end",
        }));
      assert.equal(refuse?.kind, kind);
      assert.equal(refuse?.path, axis);
      assert.equal(refuse?.value, measure.errors[0]!.value);
    }
  });
});

/**
 * Descend from the displayed holds of a fixed ladder without an upper landing.
 *
 * Scenarios:
 * 1. Each grip mode ascends one rung, then descends using the same entry bars.
 *    Each transfer leaves three contacts, and both feet settle on the floor.
 * 2. Measurement and placement agree on the minimum seconds. A shorter
 *    window, an extra rung or a missing entered grip refuses.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Describes the grip modes, physical handoff, terminal stance and refusal boundaries.
 * @evidence contracts/development/testing.md#behavioral-verification Places two public Base.climb commands in one performance and checks displayed bones, contact windows and public refusals.
 * @evidence contracts/development/testing.md#independent-expectations The ladder's lower foothold has one rung beneath it, the four-beat pattern preserves three contacts, and the floor fixes the terminal sole heights.
 */
describe("base climb descent", () => {
  /** Place one climb within its measured window and a short terminal hold. */
  function climb(
    context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanBaseClimbLadder>,
  ): IAutoMovieMotionHumanPrepared {
    const route: IAutoMovieMotionHumanBaseClimbLadder = context.params;
    const measure = AutoMovieMotionHumanBase.measureClimb(context, { route });
    assert.ok(measure.success && measure.value !== null, measure.success ? undefined : measure.errors[0]!.reason);
    const phases: IAutoMovieMotionHumanPhases<"start" | "end" | "course" | "settled"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
      phases: [
        { name: "course", length: measure.value.duration, fixed: true },
        { name: "settled", length: 0.1, fixed: true },
      ],
    }));
    return requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
      phases,
      base: requireMotionValue(AutoMovieMotionHumanBase.climb(context, {
        route,
        phases,
        start: "course",
        end: "settled",
      })),
      parts: [],
    }));
  }

  /** Read the exact second of one declared course event. */
  function cue(motion: IAutoMovieMotionHumanPrepared, name: string): number {
    const event: IAutoMovieMotionEvent | undefined = motion.events.find(
      (one): boolean => one.name === name,
    );
    assert.ok(event, name);
    return event.time;
  }

  /** A valid ladder cannot supply the opening frame of an absent landing. */
  test("reports the absent upper landing before placing the first ladder transfer", async (): Promise<void> => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const ladder: IAutoMovieMotionHumanProp = AutoMovieMotionHumanObject.prop(
      "ladder",
      requireArchetypeFixture(AutoMovieArchetypeLadder.create({
        kind: "fixed", rungs: 5, spacing: 0.3, width: 0.41, rungDiameter: 0.03,
      })),
      { at: { x: 0, y: 0, z: 0.35 }, yaw: 180, fixed: true },
    );
    const context: IAutoMovieMotionHumanActionContext = motionActionContext(body, {}, {
      offset: 2,
      props: [ladder],
    });
    const measured: ReturnType<typeof AutoMovieMotionHumanBase.measureClimb> =
      AutoMovieMotionHumanBase.measureClimb(context, {
        route: {
          type: "ladder", ladder: "ladder", rungs: 2,
          landing: { prop: "loft", point: "edge", direction: "up" },
        },
      });
    assert.equal(measured.success, false);
    assert.equal(measured.value, null);
    const finding: IAutoMovieMotionError = readMotionFinding(measured);
    assert.deepEqual(
      [finding.kind, finding.axis, finding.value, finding.location?.filmTime],
      ["affordance", "prop", "loft", 2],
    );
  });

  test("Descend from the displayed holds of a fixed ladder without an upper landing", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const subject: string = "climber";
    const ladder: IAutoMovieMotionHumanProp = AutoMovieMotionHumanObject.prop(
      "ladder",
      requireArchetypeFixture(AutoMovieArchetypeLadder.create({
        kind: "fixed",
        rungs: 5,
        spacing: 0.3,
        width: 0.41,
        rungDiameter: 0.03,
      })),
      { at: { x: 0, y: 0, z: 0.35 }, yaw: 180, fixed: true },
    );
    for (const grips of ["rungs", "rails"] as const) {
      const down: IAutoMovieMotionHumanBaseClimbLadder = {
        type: "ladder",
        ladder: ladder.subject,
        grips,
        rungs: -1,
      };
      const take: AutoMovieMotionHumanPerformance = new AutoMovieMotionHumanPerformance({
        seed: "ladder-descent",
        performers: [
          {
            subject,
            body,
            at: { x: 0, y: 0, z: 0 },
            yaw: 0,
            proficiency: { type: "level", level: "trained" },
          },
        ],
        props: [ladder],
        composition: AutoMovieMotionHumanChain.subject(subject)
          .play({ name: "ascend", params: { ...down, rungs: 1 }, template: climb })
          .play({ name: "descend", params: down, template: climb }).node,
      });
      const [up, descent]: readonly IAutoMovieMotionHumanSegment[] = take.segments(
        subject,
      );
      assert.ok(up && descent);
      const { context, motion }: IAutoMovieMotionHumanSegment = descent;
      const initial: readonly IAutoMovieMotionHumanPreparedContact[] = motion.contacts.filter(
        ({ start }): boolean => start === 0,
      );
      assert.equal(initial.length, 4);
      for (const { part, support } of initial) {
        const inherited: IAutoMovieMotionHumanPreparedContact | undefined = up.motion.contacts.find(
          (hold): boolean => hold.part === part && hold.end === 1,
        );
        assert.deepEqual(support, inherited?.support);
      }

      const shown: ReturnType<typeof take.bones> = take.bones(subject);
      for (const part of [
        "leftFoot",
        "rightFoot",
        "leftHand",
        "rightHand",
      ] as const) {
        const index: number = AutoMovieEngineBoneIndex[part];
        assert.ok(AutoMovieEngineVector3.distance(
          shown(up.end - 1e-5)[index]!.worldPosition,
          shown(up.end + 1e-5)[index]!.worldPosition,
        ) <= AutoMovieEngineFilmTolerance.JUMP, part);
        const release: number = cue(motion, `${part}Release1`);
        const placed: number = cue(motion, `${part}Contact1`);
        assert.ok(release < placed);
        const middle: number = (release + placed) / (2 * motion.end);
        const support: readonly IAutoMovieMotionHumanPreparedContact[] = motion.contacts.filter(
          ({ start, end }): boolean => start <= middle && middle < end,
        );
        assert.equal(support.length, 3);
        assert.ok(support.every((one): boolean => one.part !== part));
      }
      assert.equal(motion.ends?.kind, "standing");
      const terminal: readonly IAutoMovieMotionHumanPreparedContact[] = motion.contacts.filter(
        ({ end }): boolean => end === 1,
      );
      assert.deepEqual(
        terminal.map(({ part }) => part).sort((a, b) => a.localeCompare(b)),
        ["leftFoot", "rightFoot"],
      );
      assert.ok(
        terminal.every(({ support }): boolean => support.kind === "ground"),
      );
      assert.ok(cue(motion, "ground") <= cue(motion, "handsOff"));
      for (const name of [
        "heelLeft",
        "ballLeft",
        "heelRight",
        "ballRight",
      ] as const) {
        const socket = body.surfaces.sockets[name];
        const at: IAutoMovieVector3 = AutoMovieEngineKinematics.prepareResolveAutoMovieHumanoidSurfacePoint(socket)(
          shown(take.end)[AutoMovieEngineBoneIndex[socket.bone]]!,
        );
        assert.ok(
          Math.abs(at.y) <= AutoMovieEngineFilmTolerance.SITE,
          `${name} stands at ${at.y} m`,
        );
      }

      const measure = AutoMovieMotionHumanBase.measureClimb(context, {
        route: down,
      });
      assert.ok(measure.success && measure.value !== null, measure.success ? undefined : measure.errors[0]!.reason);
      const short: IAutoMovieMotionHumanPhases<"start" | "end" | "short"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
        phases: [{ name: "short", length: measure.value.duration / 2, fixed: true }],
      }));
      const refusal = readMotionFinding(AutoMovieMotionHumanBase.climb(context, {
            route: down,
            phases: short,
            start: "start",
            end: "end",
          }));
      assert.equal(refusal?.path, "end");
      assert.ok(refusal.feasible?.kind === "range" &&
        Math.abs((refusal.feasible.minimum ?? 0) - measure.value.duration) <= 1e-9);
      const beyond = AutoMovieMotionHumanBase.measureClimb(context, {
        route: { ...down, rungs: -2 },
      });
      assert.ok(!beyond.success && beyond.errors[0]!.axis === "route.rungs");
      assert.ok(beyond.value !== null);
      assert.equal(beyond.value.moves, 4);
      assert.ok(beyond.value.duration < measure.value.duration);
      const partial: ReturnType<typeof AutoMovieMotionHumanBase.climb> = AutoMovieMotionHumanBase.climb(context, {
        route: { ...down, rungs: -2 },
        phases: requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
          phases: [{ name: "course", length: measure.value.duration, fixed: true }],
        })),
        start: "start",
        end: "end",
      });
      assert.ok(!partial.success && partial.value !== null);
      assert.equal(partial.value.ends, undefined);
      assert.ok(nclose(partial.value.end, beyond.value.duration, 1e-9));
      assert.ok(partial.value.contacts.some(
        (contact: IAutoMovieMotionHumanPreparedPart["contacts"][number]): boolean => contact.end === 1,
      ));
      assert.ok(partial.value.events.every(
        ({ name }: IAutoMovieMotionEvent): boolean => name !== "handsOff" && name !== "ground" && !/Contact2$|Release2$/.test(name),
      ));
      const from = context.entry.from;
      assert.ok(from);
      const missing = AutoMovieMotionHumanBase.measureClimb(
        {
          ...context,
          entry: {
            ...context.entry,
            from: {
              ...from,
              motion: {
                ...from.motion,
                contacts: from.motion.contacts.filter(
                  ({ part }): boolean => part !== "leftHand",
                ),
              },
            },
          },
        },
        { route: down },
      );
      assert.ok(!missing.success && missing.errors[0]!.axis === "base");

    }
  });
});

/**
 * Pin rung and rail grips on the fixed material of an authored climb.
 *
 * Scenarios:
 * 1. With the same one-rung climb and no upper landing, the two grip choices
 *    hold their own material and alternate hands and feet with three contacts
 *    throughout the four movement beats. Both routes end in a hang.
 * 2. Rail grip targets replay after out-of-order reads. A missing rail refuses
 *    the rail route while the same ladder still admits rung grips.
 * 3. A rail-grip climb to a fixed landing keeps both hands on rails through
 *    the transfer and ends standing on that landing.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Names both grip sequences, a missing rail, a landing transfer and replay.
 * @evidence contracts/development/testing.md#behavioral-verification Evaluates prepared Base climb plans on physical ladder and landing fixtures.
 * @evidence contracts/development/testing.md#independent-expectations The fixture's material cylinders define the grip axes. A four-beat climb moves one of four limbs at a time after the initial grip, and the rail-only transfer declares no hand grip on a rung.
 */
describe("base climb grips", () => {
  function cue(motion: IAutoMovieMotionHumanPrepared, name: string): number {
    const time: number | undefined = motion.events.find(
      (event) => event.name === name,
    )?.time;
    assert.ok(time !== undefined, name);
    return time;
  }

  test("Pin rung and rail grips on the fixed material of an authored climb", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const ladder: IAutoMovieMotionHumanProp = AutoMovieMotionHumanObject.prop(
      "ladder",
      requireArchetypeFixture(AutoMovieArchetypeLadder.create({
        kind: "fixed",
        rungs: 5,
        spacing: 0.3,
        width: 0.41,
        rungDiameter: 0.03,
      })),
      { at: { x: 0, y: 0, z: 0.35 }, yaw: 180, fixed: true },
    );
    const context: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
      { props: [ladder] },
    );
    const display: ReturnType<typeof AutoMovieMotionHumanPosture.prepareDisplay> =
      AutoMovieMotionHumanPosture.prepareDisplay(body);
    for (const grips of ["rungs", "rails"] as const) {
      const route: IAutoMovieMotionHumanBaseClimbLadder = {
        type: "ladder",
        ladder: "ladder",
        rungs: 1,
        grips,
      };
      const motion: IAutoMovieMotionHumanPrepared = placed(context, route);
      assert.equal(motion.ends?.kind, "hanging");
      const read: ReturnType<typeof AutoMovieMotionHumanEvaluator.prepareRead> =
        AutoMovieMotionHumanEvaluator.prepareRead(body, motion);
      for (const limb of [
        "rightHand",
        "rightFoot",
        "leftHand",
        "leftFoot",
      ] as const) {
        const release: number = cue(motion, `${limb}Release1`);
        const arrival: number = cue(motion, `${limb}Contact1`);
        assert.ok(release < arrival);
        const middle: number = (release + arrival) / 2;
        const share: number = middle / motion.end;
        const carrying: IAutoMovieMotionHumanPreparedContact[] = motion.contacts.filter(
          ({ start, end }) => start <= share && share < end,
        );
        assert.equal(carrying.length, 3);
        assert.ok(carrying.every(({ part }) => part !== limb));

        const before: IAutoMovieResolvedBones = bones(middle);
        bones(release);
        const replay: IAutoMovieResolvedBones = bones(middle);
        for (const contact of carrying) {
          if (contact.kind !== "grip") continue;
          assert.equal(contact.support.kind, "prop");
          if (contact.support.kind !== "prop") continue;
          assert.equal(contact.support.subject, "ladder");
          const site: string = contact.support.point!.split("@")[0]!;
          assert.match(site, grips === "rails" ? /Rail$/ : /^rung\d+$/);
          const affordance: IAutoMovieAffordance = ladder.affordances!.find(
            ({ id }) => id === site,
          )!;
          const center: IAutoMovieVector3 = AutoMovieEngineVector3.add(
            ladder.frame.position,
            AutoMovieEngineQuaternion.rotateVector(
              ladder.frame.rotation,
              affordance.frame.translation,
            ),
          );
          const axis: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
            AutoMovieEngineQuaternion.multiply(
              ladder.frame.rotation,
              affordance.frame.rotation,
            ),
            { x: 1, y: 0, z: 0 },
          );
          const socket = body.surfaces.sockets[contact.part === "leftHand"
            ? "gripLeft"
            : "gripRight"];
          const point = AutoMovieEngineKinematics.prepareResolveAutoMovieHumanoidSurfacePlace(
            socket,
          );
          const index: number = AutoMovieEngineBoneIndex[socket.bone];
          const shown: IAutoMovieVector3 = point(before[index]!).point;
          const distance: number = AutoMovieEngineVector3.length(
            AutoMovieEngineVector3.cross(
              AutoMovieEngineVector3.subtract(shown, center),
              axis,
            ),
          );
          if (distance > 0.01) {
            const authored = motion.tracks.find((track) => track.type === "posture")?.read(
              middle,
            );
            const side = contact.part === "leftHand" ? "left" : "right";
            assert.fail(`${contact.part} at ${site} is ${distance} m from its bar during ${limb} at ${middle} s: ${JSON.stringify({
            center, axis, shown,
            root: authored?.root,
            goal: authored?.limbs[`${side}Arm`],
            shoulder: before[AutoMovieEngineBoneIndex[`${side}UpperArm`]]!.worldPosition,
            elbow: before[AutoMovieEngineBoneIndex[`${side}LowerArm`]]!.worldPosition,
            wrist: before[index]!.worldPosition,
            rotation: before[index]!.worldRotation,
            reach: body.measure.upperArm + body.measure.forearm,
          })}`);
          }
          assert.ok(vclose(shown, point(replay[index]!).point, 1e-9));
        }
      }

      function bones(t: number): IAutoMovieResolvedBones {
        return body.poseResolution.resolveMap(
          display(read(t, [], undefined, context.entry.posture)),
        );
      }
    }

    const missing: IAutoMovieMotionHumanProp = {
      ...ladder,
      affordances: ladder.affordances!.filter(({ id }) => id !== "leftRail"),
    };
    const oneRail: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
      { props: [missing] },
    );
    const route: IAutoMovieMotionHumanBaseClimbLadder = {
      type: "ladder",
      ladder: "ladder",
      rungs: 1,
      grips: "rails",
    };
    const refusal = AutoMovieMotionHumanBase.measureClimb(oneRail, { route });
    assert.ok(!refusal.success);
    assert.equal(refusal.errors[0]!.axis, "route.grips");
    assert.ok(
      AutoMovieMotionHumanBase.measureClimb(oneRail, { route: { ...route, grips: "rungs" } }).success,
    );

    const loft: IAutoMovieMotionHumanProp = AutoMovieMotionHumanObject.prop(
      "loft",
      {
        affordances: [
          testAffordance("edge", "surface", { x: 0, y: 0, z: 0 }, undefined, {
            width: 0.8,
            depth: 0.8,
          }),
        ],
      },
      { at: { x: 0, y: 0.9, z: 0.8 }, yaw: 0, fixed: true },
    );
    const access: IAutoMovieMotionHumanPrepared = placed(
      motionActionContext(body, {}, { props: [ladder, loft] }),
      { ...route, rungs: 2, landing: { prop: "loft", point: "edge" } },
    );
    const handholds: IAutoMovieMotionHumanPreparedContact[] =
      access.contacts.filter(({ kind }) => kind === "grip");
    assert.ok(handholds.length >= 2);
    assert.ok(
      handholds.every(
        ({ support }) => support.kind === "prop" && /Rail:/.test(support.point ?? ""),
      ),
    );
    const transfer: number = cue(access, "leftLanding") / access.end;
    assert.equal(
      handholds.filter(({ start, end }) => start <= transfer && transfer < end).length,
      2,
    );
    assert.equal(access.ends?.kind, "standing");

    function placed(
      at: IAutoMovieMotionHumanActionContext,
      route: IAutoMovieMotionHumanBaseClimbLadder,
    ): IAutoMovieMotionHumanPrepared {
      const measure = AutoMovieMotionHumanBase.measureClimb(at, { route });
      assert.ok(measure.success && measure.value !== null, measure.success ? undefined : measure.errors[0]!.reason);
      const phases: IAutoMovieMotionHumanPhases<"start" | "end" | "move"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(at, {
        phases: [
          {
            name: "move",
            length: measure.value.duration + 0.5,
            fixed: true,
            event: false,
          },
        ],
      }));
      return requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(at, {
        phases,
        base: requireMotionValue(AutoMovieMotionHumanBase.climb(at, {
          route,
          phases,
          start: "move",
          end: "end",
        })),
        parts: [],
      }));
    }
  });
});

/**
 * Transfer the displayed support between two stationary overhead holds.
 *
 * Scenarios:
 * 1. Start on the right grip and finish one measured move on the left. Place
 *    the transfer between a nonzero lead-in and a terminal hold.
 * 2. Both grips meet the material sites at the transfer. The first remains
 *    fixed throughout the swing, and reverse reads give the same root.
 * 3. A missing first grip or a raised, nonlevel second hold refuses.
 */
describe("base climb hands", () => {
  test("Transfer the displayed support between two stationary overhead holds", async () => {
    const body = await humanFixtureBody("m-average");
    const standing = motionActionContext(body, {});
    const posture: IAutoMovieMotionHumanPosture = {
      ...standing.entry.posture,
      root: { x: 0, y: 1, z: 0 },
      joints: {
        ...standing.entry.posture.joints,
        // The raised bearing arm folds toward the centre line so the next
        // station also lies within reach of the other shoulder.
        rightUpperArm: [118, 18, 0],
        leftUpperArm: [108, 0, 0],
        rightLowerArm: [94, 0, 0],
        leftLowerArm: [75, 0, 0],
      },
      limbs: {},
    };
    const display = motionActionContext.prepareDisplay(body);
    const entry = display(posture).bones;
    const fixtureGrip = AutoMovieMotionHumanObject.prepareGrip(body, { side: "right" })(
      entry,
    );
    const spacing: IAutoMovieVector3 = { x: 0.22, y: 0, z: 0 };
    const first: IAutoMovieVector3 = fixtureGrip.position;
    const second: IAutoMovieVector3 = AutoMovieEngineVector3.add(first, spacing);
    const nextShoulder: IAutoMovieVector3 = AutoMovieEngineVector3.add(
      entry[AutoMovieEngineBoneIndex.leftUpperArm]!.worldPosition,
      spacing,
    );
    const socket = body.surfaces.sockets.gripLeft.point;
    // On this level bar the left grip's local +Z points along world +X.
    // A quarter-turn about +Y maps its wrist-to-socket offset to (z, y, -x).
    const nextWrist: IAutoMovieVector3 = {
      x: second.x - socket.z,
      y: second.y - socket.y,
      z: second.z + socket.x,
    };
    assert.ok(
      AutoMovieEngineVector3.distance(nextShoulder, nextWrist) <
        body.measure.upperArm + body.measure.forearm,
      "the terminal wrist lies within the opposite shoulder's reach",
    );
    const rail: IAutoMovieMotionHumanProp = {
      subject: "bars",
      frame: {
        position: { x: 0, y: 0, z: 0 },
        rotation: { x: 0, y: 0, z: 0, w: 1 },
      },
      points: {
        first: { point: first, normal: { x: 0, y: 1, z: 0 } },
        second: { point: second, normal: { x: 0, y: 1, z: 0 } },
        raised: {
          point: { ...second, y: second.y + 0.1 },
          normal: { x: 0, y: 1, z: 0 },
        },
      },
      fixed: true,
    };
    const hanging = motionActionContext(
      body,
      {},
      {
        posture,
        offset: 2,
        base: { kind: "hanging" },
        props: [rail],
        supports: [],
      },
    );
    const previous: IAutoMovieMotionHumanPrepared = {
      end: 1,
      interrupts: {},
      tracks: [],
      inputs: [],
      events: [],
      claims: [],
      defaults: [],
      variations: [],
      holds: [],
      wears: [],
      mounts: [],
      drives: [],
      launches: [],
      cues: [],
      weapons: [],
      limits: [],
      forces: [],
      flights: 0,
      ends: { kind: "hanging" },
      contacts: [
        {
          part: "rightHand",
          kind: "grip",
          start: 0,
          end: 1,
          support: {
            kind: "prop",
            subject: "bars",
            point: "first",
            carries: false,
          },
        },
      ],
    };
    const context: typeof hanging = {
      ...hanging,
      entry: {
        ...hanging.entry,
        from: {
          name: "climbLadder",
          family: "climbLadder",
          params: {},
          motion: previous,
          offset: 1,
          share: 1,
        },
      },
    };
    const route: IAutoMovieMotionHumanBaseClimbHands = {
      type: "hands",
      holds: [
        { type: "site", entity: "bars", site: "first" },
        { type: "site", entity: "bars", site: "second" },
      ],
    };
    const measured = AutoMovieMotionHumanBase.measureClimb(context, { route });
    assert.ok(measured.success && measured.value !== null, measured.success ? undefined : measured.errors[0]!.reason);
    assert.equal(measured.value.moves, 1);
    const lead: number = 0.2;
    const course: number = 1.25 * measured.value.duration;
    const phases: IAutoMovieMotionHumanPhases<"start" | "end" | "begin" | "transfer" | "settle"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
      phases: [
        { name: "begin", length: lead, fixed: true, event: false },
        { name: "transfer", length: course, fixed: true, event: false },
        { name: "settle", length: 0.2, fixed: true, event: false },
      ],
    }));
    const put = { route, phases, start: "transfer", end: "settle" } as const;
    const part = requireMotionValue(AutoMovieMotionHumanBase.climb(context, put));
    const transfer: number = lead + course;
    assert.equal(part.ends?.kind, "hanging");
    assert.ok(
      nclose(
        part.events.find(({ name }) => name === "release1")!.time,
        transfer,
        1e-9,
      ),
    );
    assert.ok(
      nclose(
        part.events.find(({ name }) => name === "grasp2")!.time,
        transfer,
        1e-9,
      ),
    );
    assert.deepEqual(
      part.contacts.map(({ part: side, support }) => [
        side,
        support.kind === "prop" && support.point,
      ]),
      [
        ["rightHand", "first"],
        ["leftHand", "second"],
      ],
    );
    const [outgoing, incoming] = part.contacts;
    assert.ok(nclose(outgoing!.end * phases.end, transfer, 1e-9));
    assert.ok(nclose(incoming!.start * phases.end, transfer, 1e-9));
    assert.equal(outgoing!.start, 0);
    assert.equal(incoming!.end, 1);

    const motion: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(
      context,
      { phases, base: part, parts: [] },
    ));
    const readPose = AutoMovieMotionHumanEvaluator.prepareRead(body, motion);
    const read = (t: number): IAutoMovieMotionHumanPosture =>
      readPose(t, [], undefined, context.entry.posture);
    const grip = (side: AutoMovieHumanSide, t: number): IAutoMovieRigidTransform =>
      AutoMovieMotionHumanObject.prepareGrip(body, { side })(
        display(read(t)).bones,
      );
    const mid: number = lead + course / 2;
    const firstRead: IAutoMovieMotionHumanPosture = read(mid);
    const terminal: IAutoMovieMotionHumanPosture = read(transfer);
    assert.ok(vclose(read(lead).root, posture.root, 1e-9));
    assert.ok(
      vclose(
        terminal.root,
        AutoMovieEngineVector3.add(posture.root, spacing),
        1e-9,
      ),
    );
    assert.ok(firstRead.root.y < terminal.root.y);
    assert.ok(
      vclose(
        grip("right", mid).position,
        first,
        AutoMovieEngineFilmTolerance.SITE,
      ),
    );
    assert.ok(
      vclose(
        grip("left", transfer).position,
        second,
        AutoMovieEngineFilmTolerance.SITE,
      ),
    );
    assert.ok(vclose(read(mid).root, firstRead.root, 1e-9));
    assert.ok(
      AutoMovieEngineQuaternion.angle(grip("right", lead).rotation, fixtureGrip.rotation) <=
        AutoMovieEngineFilmTolerance.SITE_ATTITUDE * AutoMovieEngineQuaternion.DEG2RAD,
    );

    const refusal = readMotionFinding(AutoMovieMotionHumanBase.climb(hanging, put));
    assert.equal(refusal?.path, "route.holds[0]");
    const raised = AutoMovieMotionHumanBase.measureClimb(context, {
      route: {
        ...route,
        holds: [route.holds[0]!, { type: "site", entity: "bars", site: "raised" }],
      },
    });
    assert.ok(!raised.success);
    assert.equal(raised.errors[0]!.axis, "route.holds[1]");
    const absent: ReturnType<typeof AutoMovieMotionHumanBase.measureClimb> =
      AutoMovieMotionHumanBase.measureClimb(context, {
        route: {
          ...route,
          holds: [
            { type: "site", entity: context.subject, site: "first" },
            { type: "site", entity: context.subject, site: "second" },
          ],
        },
      });
    assert.equal(absent.success, false);
    assert.equal(absent.value, null);
    assert.deepEqual(
      absent.errors.map((error: IAutoMovieMotionError): string => error.axis),
      ["route.holds[0]", "route.holds[1]"],
    );
  });
});

/**
 * Two hands change vertical stations with a continuous bearing grip.
 *
 * Scenarios:
 * 1. The grip sockets advance by the signed rise and the lock finishes around the line.
 * 2. Each fixed grip spans the other moving hand's release from the line.
 * 3. The same contacts admit a signed descent back to the opening stations.
 *
 * @evidence contracts/development/common.md#meaningful-documentation States the transfer and terminal support contracts.
 * @evidence contracts/development/testing.md#behavioral-verification Reads public Base, Authoring and Evaluator results from a typed fixed line and posed entry.
 * @evidence contracts/development/testing.md#independent-expectations Compares the path and terminal sockets to a fixed authored line and checks the unchanged hand throughout the other's measured release.
 */
describe("base climb rope bilateral", () => {
  test("Two hands change vertical stations with a continuous bearing grip", async () => {
    const { at, route, placed, continued, check, locked, tolerance } = await ropeFixture();
    const both = placed(at, route);
    const moves = check(both, ["left", "right"], route.rise);
    assert.ok(moves.length > 0);
    for (const move of moves) {
      const { hand, time } = move;
      assert.ok(
        both.active(hand === "leftHand" ? "rightHand" : "leftHand", time),
      );
      locked(both, move);
    }
    const initialLock: number = both.events.find(
      ({ name }) => name === "lock",
    )!.time;
    const firstRegrip: number = Math.min(...moves.map(({ time }) => time));
    const firstLocked: IAutoMovieResolvedBones = both.bones(initialLock);
    const raised: IAutoMovieResolvedBones = both.bones(firstRegrip);
    for (const toe of [AutoMovieEngineBoneIndex.leftToes, AutoMovieEngineBoneIndex.rightToes])
      assert.ok(nclose(raised[toe]!.worldPosition.y - firstLocked[toe]!.worldPosition.y, route.rise, 2 * tolerance));

    const down = placed(continued(both), { ...route, rise: -route.rise });
    const downMoves = check(down, ["left", "right"], -route.rise);
    assert.ok(downMoves.length > 0);
    for (const { hand, time } of downMoves)
      assert.ok(down.active(hand === "leftHand" ? "rightHand" : "leftHand", time));
  });
});

/**
 * A straight, fixed incline is outside the vertical rope course.
 *
 * Scenarios:
 * 1. An entered hanging pose and its fixed bar tip together, carrying the
 *    displayed hand sockets and the opposite sides of the foot lock.
 * 2. A short move in either direction fails at the line's orientation in
 *    both measurement and placement, even with room at each end.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Names the support state, geometry and rejection boundary.
 * @evidence contracts/development/testing.md#behavioral-verification Stages the displayed hanging entry through Base and reads the same refusal from the public measuring and placing commands.
 * @evidence contracts/development/testing.md#independent-expectations Rotates the fixture's centreline and the displayed entry by a known angle, then measures actual socket positions, the foot straddle and the requested end stations against that line.
 */
describe("base climb rope refuses incline", () => {
  test("A straight, fixed incline is outside the vertical rope course", async () => {
    const { at, body, rope, line, route, placed, continued, grip, tolerance } =
      await ropeFixture();
    const { entry }: IAutoMovieMotionHumanActionContext = continued(
      placed(at, route),
    );
    const pitch: number = 4;
    const turn: IAutoMovieQuaternion = AutoMovieEngineQuaternion.prepareAxisAngle({
      x: 1,
      y: 0,
      z: 0,
    })(pitch);
    const guide: IAutoMovieVector3 = {
      x: 0,
      y: Math.cos((pitch * Math.PI) / 180),
      z: Math.sin((pitch * Math.PI) / 180),
    };
    const tilted: IAutoMovieMotionHumanProp = {
      ...rope,
      frame: { position: tipped(rope.frame.position), rotation: turn },
    };
    const root: IAutoMoviePose["root"] = entry.pose.root;
    assert.ok(root !== null);
    const pose: IAutoMoviePose = {
      ...entry.pose,
      root: {
        ...root,
        translation: tipped(root.translation),
        rotation: AutoMovieEngineQuaternion.multiply(turn, root.rotation),
      },
    };
    const hanging: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
      {
        props: [tilted],
        base: entry.base,
        supports: entry.supports,
        pose,
        posture: {
          ...entry.posture,
          root: tipped(entry.posture.root),
          pitch: entry.posture.pitch + pitch,
          limbs: {},
        },
      },
    );
    const bones: IAutoMovieResolvedBones = body.poseResolution.resolveMap(
      hanging.entry.pose,
    );
    const hands: readonly IAutoMovieVector3[] = [
      grip("left", bones),
      grip("right", bones),
    ];
    const left: IAutoMovieVector3 =
      bones[AutoMovieEngineBoneIndex.leftToes]!.worldPosition;
    const right: IAutoMovieVector3 =
      bones[AutoMovieEngineBoneIndex.rightToes]!.worldPosition;
    const lock: IAutoMovieVector3 = AutoMovieEngineVector3.prepareLerp(
      left, right,
    )(0.5);
    assert.ok(left.x > line.x && right.x < line.x);
    const sockets: readonly IAutoMovieVector3[] = [...hands, lock];
    for (const socket of sockets)
      assert.ok(vclose(
        socket, AutoMovieEngineVector3.addScaled(line, guide, station(socket)),
        tolerance,
      ));
    for (const part of [
      "leftHand",
      "rightHand",
      "leftFoot",
      "rightFoot",
    ] as const) {
      assert.ok(entry.supports.some(
        (contact) => contact.part === part && contact.support.kind === "prop" &&
          contact.support.subject === tilted.subject &&
          contact.support.affordance === route.line.site,
      ));
    }

    const phases: IAutoMovieMotionHumanPhases<"start" | "end" | "course"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(hanging, {
      phases: [{ name: "course", length: 7, fixed: true, event: false }],
    }));
    const halfLength: number = tilted.affordances![0]!.length! / 2;
    for (const rise of [-route.rise, route.rise]) {
      for (const socket of [...hands, left, right])
        assert.ok(Math.abs(station(socket) + rise / guide.y) < halfLength);
      const climb: IAutoMovieMotionHumanBaseClimbRope = { ...route, rise };
      const measured = AutoMovieMotionHumanBase.measureClimb(hanging, {
        route: climb,
      });
      assert.ok(!measured.success);
      assert.equal(measured.errors[0]!.kind, "affordance");
      assert.equal(measured.errors[0]!.axis, "route.line");
      assert.equal(measured.errors[0]!.reason, "the named bar is not vertical");
      const placed = readMotionFinding(AutoMovieMotionHumanBase.climb(hanging, {
          route: climb,
          phases,
          start: "start",
          end: "end",
      }));
      assert.deepEqual([placed.kind, placed.path, placed.reason],
        [measured.errors[0]!.kind, measured.errors[0]!.axis, measured.errors[0]!.reason]);
    }

    function tipped(point: IAutoMovieVector3): IAutoMovieVector3 {
      return AutoMovieEngineVector3.add(
        line,
        AutoMovieEngineQuaternion.rotateVector(
          turn,
          AutoMovieEngineVector3.subtract(point, line),
        ),
      );
    }

    function station(point: IAutoMovieVector3): number {
      return AutoMovieEngineVector3.dot(
        AutoMovieEngineVector3.subtract(point, line),
        guide,
      );
    }
  });
});

/**
 * A solo hand changes signed rope stations on a stationary foot lock.
 *
 * Scenarios:
 * 1. The right hand ascends and descends while the feet bear on its release.
 * 2. A hanging entry cannot lower the lock past the bottom of the fixture.
 *
 * @evidence contracts/development/common.md#meaningful-documentation States the single-hand transfer, terminal support and bottom refusal.
 * @evidence contracts/development/testing.md#behavioral-verification Reads the public placement and actual posed grips and feet in both directions.
 * @evidence contracts/development/testing.md#independent-expectations Uses fixed authored line geometry, signed travel and simultaneous measured foot plants during a grip gap.
 */
describe("base climb rope single", () => {
  test("A solo hand changes signed rope stations on a stationary foot lock", async () => {
    const { at, route, placed, continued, check, locked, grip, tolerance } = await ropeFixture();
    const lone = placed(at, route, ["right"]);
    const loneMoves = check(lone, ["right"], route.rise);
    assert.ok(loneMoves.length > 0);
    for (const move of loneMoves) locked(lone, move);
    const follow: IAutoMovieMotionHumanActionContext = continued(lone);
    const descent = placed(follow, { ...route, rise: -route.rise }, ["right"]);
    const downMoves = check(descent, ["right"], -route.rise);
    assert.ok(downMoves.length > 0);
    for (const move of downMoves) locked(descent, move);
    assert.ok(
      vclose(
        grip("right", descent.bones(0)),
        grip("right", lone.bones(lone.end)),
        tolerance,
      ),
    );
    assert.ok(
      vclose(
        grip("right", descent.bones(descent.end)),
        grip(
          "right",
          lone.bones(
            lone.contacts.find(({ kind }) => kind === "grip")!.start * lone.end,
          ),
        ),
        tolerance,
      ),
    );
    const tooLow = AutoMovieMotionHumanBase.measureClimb(follow, {
      route: { ...route, rise: -2 },
      hands: ["right"],
    });
    assert.ok(!tooLow.success);
    assert.equal(tooLow.errors[0]!.axis, "route.rise");
    assert.equal(tooLow.errors[0]!.kind, "reach");
  });
});

/**
 * A placed upright rope ascent supplies a hanging entry to the next action.
 *
 * Scenarios:
 * 1. A short ascent ends with both displayed grips on the fixed line and the feet above the floor.
 * 2. The next action inherits the hanging base on the same pose boundary.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Names the displayed support and the chained entry.
 * @evidence contracts/development/testing.md#behavioral-verification Places the rope template and its continuation through public Chain and Performance.
 * @evidence contracts/development/testing.md#independent-expectations Compares posed hand sockets and elevated feet to the fixture before inspecting the consumed entry base.
 */
describe("base climb rope template entry", () => {
  test("A placed upright rope ascent supplies a hanging entry to the next action", async () => {
    const { body, rope, line, grip, tolerance } = await ropeFixture();
    const subject: string = "climber";
    const params: IAutoMovieMotionHumanRopeClimb = {
      kind: "climb",
      rope: rope.subject,
      line: "line",
      rise: 0.04,
    };
    const take: AutoMovieMotionHumanPerformance = new AutoMovieMotionHumanPerformance({
      seed: "rope-entry",
      performers: [{
        subject, body, at: { x: 0, y: 0, z: 0 }, yaw: 0,
        proficiency: { type: "level", level: "trained" },
      }],
      props: [rope],
      composition: AutoMovieMotionHumanChain.subject(subject).play({
        name: "rope", params, template: humanRopeRope,
      }).play({
        name: "continue", params: {},
        template(context: IAutoMovieMotionHumanActionContext): IAutoMovieMotionHumanPrepared {
          const phases: IAutoMovieMotionHumanPhases<"start" | "end" | "continue"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
            phases: [{ name: "continue", length: 0.2, fixed: true, event: false }],
          }));
          return requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
            phases, base: AutoMovieMotionHumanBase.entered(context, { phases }), parts: [],
          }));
        },
      }).node,
    });
    const [, following] = take.segments(subject);
    assert.ok(following !== undefined);
    const shown: IAutoMovieResolvedBones = take.bones(subject)(following.offset);
    for (const side of ["left", "right"] as const) {
      const hand: IAutoMovieVector3 = grip(side, shown);
      assert.ok(Math.hypot(hand.x - line.x, hand.z - line.z) <= tolerance);
      assert.ok(
        shown[AutoMovieEngineBoneIndex[`${side}Toes`]]!.worldPosition.y > tolerance,
      );
    }
    assert.equal(following.context.entry.base.kind, "hanging");
  });
});

/**
 * A climber that enters on a translating vertical bar keeps its material support.
 *
 * Scenarios:
 * 1. The rendered hand and feet follow the same material stations in a delayed,
 *    stretched one-hand course and its held tail, including the hand's regrip.
 * 2. An opaque moving bar or a floor entry cannot certify the carried course.
 * 3. A zero rise has no course, and a non-horizontal velocity cannot define an anchor.
 *
 * @evidence contracts/development/common.md#meaningful-documentation States the moving support and admission boundaries.
 * @evidence contracts/development/testing.md#behavioral-verification Places a new climb after a prepared hanging pose and reads actual bones and prop placement from public Performance.
 * @evidence contracts/development/testing.md#independent-expectations Calculates the material sockets from the declared world speed and actual film offset, across held and released intervals.
 */
describe("base climb rope translation", () => {
  test("A climber that enters on a translating vertical bar keeps its material support", async () => {
    const { at, body, rope, line, route, placed, continued, grip, tolerance } = await ropeFixture();
    const entry = continued(placed(at, route, ["right"])).entry;
    const rate = { x: 0.09, y: 0, z: -0.04 };
    const motion: IAutoMovieMotionHumanProp.IMotion = requireMotionValue(AutoMovieMotionHumanBase.ropeTranslation({
      frame: rope.frame,
      velocity: rate,
    }));
    const rail: IAutoMovieMotionHumanProp = { ...rope, motion };
    const climb = { route, hands: ["right"] as const };
    const missing = AutoMovieMotionHumanBase.measureClimb(
      motionActionContext(
        body,
        {},
        {
          base: entry.base,
          pose: entry.pose,
          posture: entry.posture,
          supports: entry.supports,
          props: [{ ...rail, motion: (t) => motion(t) }],
        },
      ),
      climb,
    );
    assert.ok(!missing.success);
    assert.equal(missing.errors[0]!.axis, "route.line");
    const boarding = AutoMovieMotionHumanBase.measureClimb(
      motionActionContext(body, {}, { props: [rail] }),
      climb,
    );
    assert.ok(!boarding.success);
    assert.equal(boarding.errors[0]!.axis, "base");
    const unheld = AutoMovieMotionHumanBase.measureClimb(
      motionActionContext(
        body,
        {},
        {
          base: entry.base,
          pose: entry.pose,
          posture: entry.posture,
          supports: entry.supports.filter(({ part }) => part !== "rightHand"),
          props: [rail],
        },
      ),
      climb,
    );
    assert.ok(!unheld.success);
    assert.equal(unheld.errors[0]!.axis, "route.line");
    const stillRise = AutoMovieMotionHumanBase.measureClimb(at, {
      ...climb,
      route: { ...route, rise: 0 },
    });
    assert.ok(!stillRise.success);
    assert.equal(stillRise.errors[0]!.axis, "route.rise");
    for (const velocity of [{ ...rate, y: 0.1 }])
      assert.deepEqual(
        motionFindingPair(AutoMovieMotionHumanBase.ropeTranslation({ frame: rope.frame, velocity })),
        ["parameter", "velocity"],
      );

    const subject = "climber";
    const lead = 0.4;
    const delay = 0.35;
    const tail = 0.6;
    const root = entry.pose.root;
    assert.ok(root !== null);
    const take = new AutoMovieMotionHumanPerformance({
      seed: "rope-translation",
      performers: [{ subject, body, at: { x: 0, y: 0, z: 0 }, yaw: 0, proficiency: { type: "level", level: "trained" } }],
      props: [rail],
      composition: AutoMovieMotionHumanChain.subject(subject).play({
        name: "held-entry", params: {},
        template(context: IAutoMovieMotionHumanActionContext): IAutoMovieMotionHumanPrepared {
          const phases: IAutoMovieMotionHumanPhases<"start" | "end" | "hold"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
            phases: [{ name: "hold", length: lead, fixed: true, event: false }],
          }));
          const pose = AutoMovieMotionHumanBase.entered({ ...context, entry }, { phases });
          const translation = prepareHumanRootTrack({
            start: 0, end: lead,
            position: [0, lead].map((time) => ({
              type: "velocity", time, velocity: rate,
              value: AutoMovieEngineVector3.addScaled(root.translation, rate, time),
            })),
            rotation: [{ type: "stop", time: 0, value: root.rotation }],
          });
          return requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
            phases,
            base: preparedMotion.part({
              tracks: [translation, ...pose.tracks.filter(({ type }) => type !== "root")],
              contacts: pose.contacts, ends: { kind: "hanging" },
            }),
            parts: [],
          }));
        },
      }).play({
        name: "change-station", params: {},
        template(context: IAutoMovieMotionHumanActionContext): IAutoMovieMotionHumanPrepared {
          const sized = AutoMovieMotionHumanBase.measureClimb(context, climb);
          assert.ok(sized.success && sized.value !== null, sized.success ? undefined : sized.errors[0]!.reason);
          const phases: IAutoMovieMotionHumanPhases<"start" | "end" | "wait" | "climb" | "hold"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
            phases: [
              { name: "wait", length: delay, fixed: true, event: false },
              { name: "climb", length: 1.3 * sized.value.duration, fixed: true, event: false },
              { name: "hold", length: tail, fixed: true, event: false },
            ],
          }));
          return requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
            phases,
            base: requireMotionValue(AutoMovieMotionHumanBase.climb(context, { ...climb, phases, start: "climb", end: "hold" })),
            parts: [],
          }));
        },
      }).node,
    });
    const [, change] = take.segments(subject);
    assert.ok(change !== undefined);
    const { offset, motion: display } = change;
    assert.ok(nclose(offset, lead, tolerance));
    assert.equal(change.context.entry.base.kind, "hanging");
    const shown = take.bones(subject);
    const bar: (t: number) => IAutoMovieRigidTransform = take.prop(rope.subject);
    const hands = display.contacts.filter(({ part }) => part === "rightHand");
    assert.ok(hands.length > 1);
    const failures: string[] = [];
    let previous: IAutoMovieMotionHumanPreparedContact | undefined;
    for (const contact of hands) {
      const begin = contact.start * display.end;
      const finish = contact.end * display.end;
      const station = socket("rightHand", begin);
      check(
        Math.hypot(station.x - line.x, station.z - line.z) <= tolerance,
        `the hand takes the line at ${begin} s`,
      );
      for (const u of [0.13, 0.38, 0.79]) {
        const time = begin + (finish - begin) * u;
        check(
          vclose(socket("rightHand", time), station, tolerance),
          `the grip holds its material station at ${time} s`,
        );
      }
      if (previous !== undefined) {
        const leaves = previous.end;
        const release = leaves * display.end;
        const t = (release + begin) / 2;
        const hand = socket("rightHand", t);
        check(
          release < begin && Math.hypot(hand.x - line.x, hand.z - line.z) > tolerance,
          `the hand releases and clears the line at ${t} s`,
        );
        for (const foot of ["leftFoot", "rightFoot"] as const) {
          const windows = display.contacts.filter(({ part }) => part === foot);
          // Support may end on the key where the hand closes. It must cover
          // the whole release gap up to that transfer.
          if (!windows.some(({ start, end }) => start <= leaves && contact.start <= end))
            failures.push(`${foot} does not cover release [${leaves}, ${contact.start}) with ${JSON.stringify(windows.map(({ start, end }) => [start, end]))}`);
          check(
            vclose(
              socket(foot, (3 * release + begin) / 4),
              socket(foot, (release + 3 * begin) / 4),
              tolerance,
            ),
            `${foot} holds its material station from ${release} s until ${begin} s`,
          );
        }
      }
      previous = contact;
    }
    const heldAt = display.end - tail / 8;
    const first = socket("rightHand", delay / 2);
    const last = socket("rightHand", heldAt);
    check(
      nclose(last.y - first.y, route.rise, tolerance),
      `the terminal station rises by the authored ${route.rise} m, measured ${last.y - first.y} m`,
    );
    for (const part of ["rightHand", "leftFoot", "rightFoot"] as const)
      check(vclose(socket(part, heldAt), socket(part, display.end - tail / 2), tolerance),
        `${part} follows the bar through the authored tail`);
    assert.deepEqual(failures, []);

    function check(condition: boolean, message: string): void {
      if (!condition) failures.push(message);
    }

    function socket(part: "rightHand" | "leftFoot" | "rightFoot", time: number): IAutoMovieVector3 {
      const film = offset + time;
      const pose = shown(film);
      const point = part === "rightHand" ? grip("right", pose) :
        pose[AutoMovieEngineBoneIndex[part === "leftFoot" ? "leftToes" : "rightToes"]]!.worldPosition;
      const prop = bar(film);
      check(
        vclose(
          prop.position,
          AutoMovieEngineVector3.addScaled(rope.frame.position, rate, film),
          tolerance,
        ),
        `the bar follows its authored translation at film second ${film}`,
      );
      return AutoMovieEngineVector3.subtract(point, prop.position);
    }
  });
});

/**
 * Pin the supporting branch across two consecutive prepared climbs.
 *
 * Scenarios:
 * 1. The ascent ends on two distinct placements on the lowest oak branch.
 *    Descent holds those plants while both grips move to the same branch,
 *    then ends on the floor.
 * 2. Different branches, a non-branch site on the oak, and a different tree
 *    refuse descent through the public course measurement.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Names the handoff, the floor outcome and three invalid support identities.
 * @evidence contracts/development/testing.md#behavioral-verification Places consecutive public base courses in one performance, reads the four displayed limb contacts at the descent's folded transfer, and tests changed branches of its actual descent entry with the public measurement.
 * @evidence contracts/development/testing.md#independent-expectations The fixture fixes the branch crown and grip axis in world space. The folded descent holds each displayed toe at its entry placement and meets the separate grip stations on the branch axis within the film contact tolerance.
 */
describe("base climb tree round trip", () => {
  /** Compose one fixed window around the public climb base. */
  function climb(
    context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanBaseClimbBranches>,
  ): IAutoMovieMotionHumanPrepared {
    const phases: IAutoMovieMotionHumanPhases<"start" | "end" | "course"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
      phases: [{ name: "course", length: 8, fixed: true, event: false }],
    }));
    return requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
      phases,
      base: requireMotionValue(AutoMovieMotionHumanBase.climb(context, {
        route: context.params,
        phases,
        start: "start",
        end: "end",
      })),
      parts: [],
    }));
  }

  /** Read the plants carried from the end of a prepared course. */
  function terminalPlants(
    motion: IAutoMovieMotionHumanPrepared,
  ): IAutoMovieMotionHumanPreparedContact[] {
    return motion.contacts.filter(
      ({ kind, end }): boolean => kind === "plant" && end === 1,
    );
  }

  test("Pin the supporting branch across two consecutive prepared climbs", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const tree: IAutoMovieMotionHumanProp = AutoMovieMotionHumanObject.prop(
      "oak",
      requireArchetypeFixture(AutoMovieArchetypeTree.create({
        kind: "whiteOak",
        dbh: 1,
        branches: 1,
        branchHeight: 1.4,
        branchDiameter: 0.18,
      })),
      { at: { x: 0, y: 0, z: 0.8 }, yaw: 180, fixed: true },
    );
    const subject: string = "climber";
    const down: IAutoMovieMotionHumanBaseClimbBranches = {
      type: "branches",
      tree: tree.subject,
      to: "ground",
    };
    const take: AutoMovieMotionHumanPerformance = new AutoMovieMotionHumanPerformance({
      seed: "tree-round-trip",
      performers: [{
        subject,
        body,
        // The branch runs along -Z. Face across it from -X so the left foot
        // is out along the branch and the first grip is in front of the body.
        at: { x: -body.measure.hand - body.measure.footLength / 2, y: 0, z: 0 },
        yaw: 90,
        proficiency: { type: "level", level: "trained" },
      }],
      props: [tree, { ...tree, subject: "other-oak" }],
      composition: AutoMovieMotionHumanChain.subject(subject)
        .play({ name: "ascendTree", params: { ...down, to: 0 }, template: climb })
        .play({ name: "descendTree", params: down, template: climb }).node,
    });
    const [ascent, descent]: ReturnType<typeof take.segments> = take.segments(
      subject,
    );
    assert.ok(ascent && descent);
    const branch: IAutoMovieMotionHumanPreparedContact[] = terminalPlants(
      ascent.motion,
    );
    assert.deepEqual(
      branch.map(({ part }) => part).sort((a, b): number => a.localeCompare(b)),
      ["leftFoot", "rightFoot"],
    );
    for (const { support } of branch) {
      assert.ok(support.kind === "prop" && support.point !== undefined);
      assert.equal(support.subject, tree.subject);
      assert.equal(support.affordance, "branch0");
    }
    assert.notDeepEqual(branch[0]!.support, branch[1]!.support);
    for (const { part, support } of branch)
      assert.deepEqual(descent.context.entry.supports.find((plant) => plant.part === part)?.support, support);
    const bones: ReturnType<typeof body.poseResolution.resolveMap> =
      body.poseResolution.resolveMap(descent.context.entry.pose);
    const left: IAutoMovieVector3 =
      bones[AutoMovieEngineBoneIndex.leftToes]!.worldPosition;
    const right: IAutoMovieVector3 =
      bones[AutoMovieEngineBoneIndex.rightToes]!.worldPosition;
    for (const point of [left, right])
      assert.ok(
        Math.hypot(point.x, point.y - 1.49) <= AutoMovieEngineFilmTolerance.SELF,
        "each terminal toe bears on the branch crown",
      );
    assert.ok(left.z < right.z, "the left plant lies farther out on the branch");

    const transfer: number | undefined = descent.motion.events.find(
      ({ name }): boolean => name === "stand0Feet",
    )?.time;
    assert.ok(transfer !== undefined, "descent reaches its folded transfer");
    const share: number = transfer / descent.motion.end;
    const active: readonly IAutoMovieMotionHumanPreparedContact[] =
      descent.motion.contacts.filter(
        ({ start, end }): boolean => start <= share && share <= end,
      );
    const transferBones: IAutoMovieResolvedBones = body.poseResolution.resolveMap(
      take.pose(subject)(descent.offset + transfer),
    );
    // The branch starts at z = 0.3 and runs toward -Z, 1.4 m above ground.
    // The left grip lies 0.45 m from the trunk face and the right lies 0.15 m out.
    for (const [side, entered, gripZ] of [
      ["left", left, -0.15],
      ["right", right, 0.15],
    ] as const) {
      const foot: IAutoMovieMotionHumanPreparedContact = branch.find(
        ({ part }): boolean => part === `${side}Foot`,
      )!;
      const placed: IAutoMovieMotionHumanPreparedContact | undefined = active.find(
        ({ part, kind }): boolean => part === `${side}Foot` && kind === "plant",
      );
      assert.deepEqual(placed?.support, foot.support);
      assert.ok(
        active.some(
          ({ part, kind, support }): boolean =>
            part === `${side}Hand` &&
            kind === "grip" &&
            support.kind === "prop" &&
            support.subject === tree.subject,
        ),
      );
      const toe: IAutoMovieVector3 =
        transferBones[AutoMovieEngineBoneIndex[`${side}Toes`]]!.worldPosition;
      const grip: IAutoMovieVector3 = AutoMovieMotionHumanObject.prepareGrip(
        body,
        { side },
      )(transferBones).position;
      const toeMiss: number = AutoMovieEngineVector3.distance(toe, entered);
      const gripMiss: number = AutoMovieEngineVector3.distance(grip, {
        x: 0,
        y: 1.4,
        z: gripZ,
      });
      assert.ok(
        toeMiss <= AutoMovieEngineFilmTolerance.SELF,
        `${side} toe misses its retained branch placement by ${toeMiss} m`,
      );
      assert.ok(
        gripMiss <= AutoMovieEngineFilmTolerance.SELF,
        `${side} grip misses its branch station by ${gripMiss} m`,
      );
    }

    const floor: IAutoMovieMotionHumanPreparedContact[] = terminalPlants(
      descent.motion,
    );
    assert.deepEqual(
      floor.map(({ part }) => part).sort((a, b): number => a.localeCompare(b)),
      ["leftFoot", "rightFoot"],
    );
    assert.ok(floor.every(({ support }) => support.kind === "ground"));
    assert.equal(descent.motion.ends?.kind, "standing");

    const context: IAutoMovieMotionHumanActionContext = descent.context;
    const changed: IAutoMovieMotionHumanEntryState["supports"] = context.entry.supports;
    function useOtherSite(
      part: IAutoMovieMotionHumanEntryState.ISupport,
      affordance: string,
    ): IAutoMovieMotionHumanEntryState.ISupport {
      return part.support.kind === "prop"
        ? { ...part, support: { ...part.support, affordance } }
        : part;
    }
    refuses(
      down,
      changed.map((part) =>
        part.part === "rightFoot" ? useOtherSite(part, "branch1") : part,
      ),
    );
    refuses(
      down,
      changed.map((part) => useOtherSite(part, "seat0")),
    );
    refuses({ ...down, tree: "other-oak" }, changed);

    /** Measure against the exact prepared entry with the specified support change. */
    function refuses(
      route: IAutoMovieMotionHumanBaseClimbBranches,
      supports: IAutoMovieMotionHumanEntryState["supports"],
    ): void {
      const measured = AutoMovieMotionHumanBase.measureClimb(
        { ...context, entry: { ...context.entry, supports } },
        { route },
      );
      assert.ok(!measured.success);
      assert.equal(measured.errors[0]!.kind, "affordance");
      assert.equal(measured.errors[0]!.axis, "route.to");
    }
  });
});

/**
 * A fixed rail catches the left palm on the incoming drift, brakes the body
 * about the rail and holds the palm through the end.
 *
 * @evidence contracts/development/testing.md#behavioral-verification Uses the
 * public Base command and evaluator on an in-memory airborne body and rail.
 * @evidence contracts/development/testing.md#independent-expectations Reads
 * root position from a linear approach and an analytic circular brake, and
 * separates off-site, non-tangential, moving-rail and invalid-clock refusals.
 */
describe("base coast rail", () => {
  function checkRefusal(
    kind: IAutoMovieMotionError["kind"],
    axis: string,
    run: () => ReturnType<typeof AutoMovieMotionHumanBase.coast>,
  ): void {
    const error: IAutoMovieMotionError = readMotionFinding(run());
    assert.equal(error.kind, kind);
    assert.equal(error.axis, axis);
  }

  test("A fixed rail catches the left palm on the incoming drift, brakes the body about the rail and holds the palm through the end", async () => {
    const body = await humanFixtureBody("m-average");
    const entry = motionActionContext(body, {});
    const root = { x: 0, y: 2, z: 0 };
    const posture = { ...entry.entry.posture, root, limbs: {} };
    const display = motionActionContext.prepareDisplay(body);
    const surface = body.surfaces.regions.palmLeft;
    const palmOf = AutoMovieEngineKinematics.prepareResolveAutoMovieHumanoidSurfacePoint(
      surface,
    );
    const palmIndex = AutoMovieEngineBoneIndex[surface.bone];
    const palm = palmOf(display(posture).bones[palmIndex]!);
    const radial = AutoMovieEngineVector3.subtract(root, palm);
    const angularRate = 0.5;
    const velocity = {
      x: 0,
      y: -angularRate * radial.z,
      z: angularRate * radial.y,
    };
    const arrival = 0.5;
    const length = 0.75;
    const stopped = arrival + length;
    const rail = AutoMovieEngineVector3.add(
      palm,
      AutoMovieEngineVector3.scale(velocity, arrival),
    );
    const caught: IAutoMovieMotionHumanBase.ICoastCatch<"arrival" | "rest"> = {
      holds: [
        {
          effector: { type: "hand", side: "left" },
          target: { type: "site", entity: "rail", site: "grip" },
        },
      ],
      start: "arrival",
      end: "rest",
    };
    const context = occurrence(velocity, rail);
    const phases: IAutoMovieMotionHumanPhases<"start" | "end" | "drift" | "arrival" | "rest"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
      phases: [
        { name: "drift", length: arrival, fixed: true, event: false },
        { name: "arrival", length, fixed: true, event: false },
        { name: "rest", length: 0.25, fixed: true, event: false },
      ],
    }));
    const base: IAutoMovieMotionHumanPreparedPart = requireMotionValue(AutoMovieMotionHumanBase.coast(context, {
      phases,
      catch: caught,
    }));
    assert.equal(base.ends?.kind, "hanging");
    assert.deepEqual(base.events, [
      { name: "catch", time: arrival },
      { name: "stopped", time: stopped },
    ]);
    assert.deepEqual(base.contacts, [
      {
        part: "leftHand",
        region: "palmLeft",
        kind: "grip",
        start: arrival / phases.end,
        end: 1,
        support: { kind: "prop", subject: "rail", point: "grip" },
      },
    ]);

    const plan: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
      phases,
      base,
      parts: [],
    }));
    const read = AutoMovieMotionHumanEvaluator.prepareRead(body, plan);
    for (const time of [1.4, arrival, 0.17, 0.89, stopped, 1.4]) {
      const current = read(time, [], undefined, context.entry.posture);
      if (time < arrival) {
        const expected = AutoMovieEngineVector3.add(
          root,
          AutoMovieEngineVector3.scale(velocity, time),
        );
        assert.ok(vclose(current.root, expected, 1e-8), "the approach is linear");
        continue;
      }
      const elapsed = Math.min(time - arrival, length);
      const angle = angularRate * elapsed * (1 - elapsed / (2 * length));
      const expected = {
        x: rail.x + radial.x,
        y: rail.y + radial.y * Math.cos(angle) - radial.z * Math.sin(angle),
        z: rail.z + radial.y * Math.sin(angle) + radial.z * Math.cos(angle),
      };
      assert.ok(
        vclose(current.root, expected, 1e-8),
        "the hinge brakes to its terminal pose",
      );
      assert.ok(
        vclose(palmOf(display(current).bones[palmIndex]!), rail, 1e-8),
        "the displayed palm stays on the rail",
      );
    }

    checkRefusal("parameter", "catch.end", () =>
      AutoMovieMotionHumanBase.coast(context, {
        phases,
        catch: { ...caught, end: "arrival" },
      }),
    );
    const movingRail: ReturnType<typeof AutoMovieMotionHumanBase.coast> = AutoMovieMotionHumanBase.coast(occurrence(velocity, rail, true), {
      phases,
      catch: caught,
    });
    checkRefusal("affordance", "catch.holds", () => movingRail);
    assert.ok(!movingRail.success && movingRail.value !== null);
    assert.equal(movingRail.value.end, arrival);
    assert.equal(movingRail.value.ends?.kind, "airborne");
    assert.deepEqual(movingRail.value.contacts, []);
    checkRefusal("reach", "catch.holds", () =>
      AutoMovieMotionHumanBase.coast(
        occurrence(velocity, { ...rail, y: rail.y + 0.03 }),
        {
          phases,
          catch: caught,
        },
      ),
    );
    checkRefusal("parameter", "catch.velocity", () =>
      AutoMovieMotionHumanBase.coast(
        occurrence(
          { ...velocity, x: 0.1 },
          { ...rail, x: rail.x + 0.1 * arrival },
        ),
        { phases, catch: caught },
      ),
    );

    function occurrence(
      linear: IAutoMovieVector3,
      position: IAutoMovieVector3,
      moves: boolean = false,
    ): IAutoMovieMotionHumanActionContext {
      const frame = { position, rotation: { x: 0, y: 0, z: 0, w: 1 } };
      return motionActionContext(
        body,
        {},
        {
          posture,
          base: { kind: "airborne" },
          supports: [],
          velocity: linear,
          props: [
            {
              subject: "rail",
              frame,
              fixed: !moves,
              ...(moves ? { motion: () => frame } : {}),
              points: {
                grip: {
                  point: { x: 0, y: 0, z: 0 },
                  normal: { x: 0, y: 1, z: 0 },
                },
              },
            },
          ],
        },
      );
    }
  });
});

/**
 * Pin the vertical dip and the two displayed plants.
 *
 * Scenarios:
 * 1. A 10 cm dip reaches its deepest key and returns to the entry height.
 * 2. Both ankles retain their entry positions at and between the keys.
 * 3. A dip of twice the hip height refuses before sampling.
 */
describe("base dip", () => {
  test("Pin the vertical dip and the two displayed plants", async () => {
    const body = await humanFixtureBody("m-average");
    const context = motionActionContext(body, {});
    const phases: IAutoMovieMotionHumanPhases<"start" | "end" | "down" | "up" | "rest"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
      phases: [
        { name: "down", length: 0.5, fixed: true, event: false },
        { name: "up", length: 0.5, fixed: true, event: false },
        { name: "rest", length: 0.5, fixed: true, event: false },
      ],
    }));
    const times = { start: "down", deepest: "up", end: "rest" } as const;
    const motion: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
      phases,
      base: AutoMovieMotionHumanBase.dip(context, { phases, times, depth: 0.1 }),
      parts: [],
    }));
    const read = AutoMovieMotionHumanEvaluator.prepareRead(body, motion);
    const display = AutoMovieMotionHumanPosture.prepareDisplay(body);
    const feet = body.poseResolution.prepareBones(["leftFoot", "rightFoot"]);
    const entry = context.entry.posture;
    for (const [time, depth] of [
      [0.75, 0.05],
      [0.5, 0.1],
      [1.25, 0],
      [0.25, 0.05],
    ] as const) {
      const posture = read(time, [], undefined, entry);
      assert.ok(
        nclose(posture.root.y, entry.root.y - depth, 1e-8),
        `depth at ${time} s`,
      );
      const shown = feet.map(display(posture));
      for (const side of ["left", "right"] as const)
        assert.ok(vclose(
          shown[AutoMovieEngineBoneIndex[`${side}Foot`]]!.worldPosition,
          context.entry.feet[side].ankle,
          AutoMovieEngineFilmTolerance.SITE,
        ));
    }
    assert.equal(motion.events.find(({ name }) => name === "deepest")?.time, 0.5);
    assert.equal(motion.events.find(({ name }) => name === "upright")?.time, 1);
    const refused: ReturnType<typeof AutoMovieMotionHumanBase.dip> =
      AutoMovieMotionHumanBase.dip(context, {
        phases,
        times,
        depth: 2 * body.measure.hipHeight,
      });
    assert.equal(refused.value, null);
    assert.deepEqual(motionFindingPair(refused), ["reach", "depth"]);
    assert.equal(readMotionFinding(refused).location?.filmTime, context.offset + 0.5);
  });
});

/**
 * Fit and retain a displayed heel on a tilted, fixed face above the floor.
 *
 * Scenarios:
 * 1. The heel reaches the face and opposes its outward normal through the
 *    published window, while the opposite foot stays planted. The toe joint
 *    remains separated from the station.
 * 2. A target without a finite face, a moving fixture, a replacement heel
 *    placement and an inherited heel with incorrect attitude each refuse.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Names the retained heel, opposite floor plant and unsupported targets.
 * @evidence contracts/development/testing.md#behavioral-verification Calls the public stance entry, composes its prepared part and measures the displayed anatomical socket, normal and toe bone.
 * @evidence contracts/development/testing.md#independent-expectations A separately posed ankle defines a reachable nonhorizontal face. Scene geometry, the ground foot's entry point and the engine film tolerances give the expectations.
 */
describe("base elevated heel", () => {
  test("Fit and retain a displayed heel on a tilted, fixed face above the floor", async () => {
    const body = await humanFixtureBody("m-average");
    const standing = motionActionContext(body, {});
    const raised: IAutoMovieMotionHumanPosture = {
      ...standing.entry.posture,
      limbs: {},
      joints: {
        ...Object.fromEntries(
          standing.entry.pose.joints.map(
            ({ bone, flexion, abduction, twist }: IAutoMovieJointPose) =>
              [bone, [flexion ?? 0, abduction ?? 0, twist ?? 0]] as const,
          ),
        ),
        leftUpperLeg: [35, 0, 0],
        leftLowerLeg: [55, 0, 0],
        leftFoot: [-6, 0, 0],
      },
    };
    const display = AutoMovieMotionHumanPosture.prepareDisplay(
      body,
      standing.entry.pose,
    );
    const heel = surface(body.surfaces.sockets.heelLeft);
    const floor = surface(body.surfaces.sockets.heelRight);
    const raisedPose = display(raised);
    const entryHeel = heel(raisedPose);
    const support = heel(
      display({
        ...raised,
        joints: { ...raised.joints, leftFoot: [6, 0, 0] },
      }),
    );
    const up: IAutoMovieVector3 = { x: 0, y: 1, z: 0 };
    const outward = AutoMovieEngineVector3.scale(support.normal, -1);
    const opposition = -Math.cos(
      AutoMovieEngineFilmTolerance.SITE_ATTITUDE * Math.PI / 180,
    );
    assert.ok(support.point.y > 0.025, "the station is elevated");
    const entryAlignment = AutoMovieEngineVector3.dot(entryHeel.normal, outward);
    assert.ok(
      entryAlignment > opposition,
      `the entry heel requires an attitude adjustment (normal dot ${entryAlignment})`,
    );
    const fixture: IAutoMovieMotionHumanProp = {
      subject: "heelPad",
      fixed: true,
      frame: {
        position: { x: 0, y: 0, z: 0 },
        rotation: AutoMovieEngineQuaternion.identity(),
      },
      points: { face: { point: support.point, normal: outward } },
      affordances: [
        {
          id: "face",
          kind: "surface",
          width: 0.06,
          depth: 0.06,
          extent: null,
          frame: AutoMovieEngineTransform.of(
            support.point,
            AutoMovieEngineMath.rotationBetween(up, outward),
          ),
        },
      ],
    };
    const contact: IAutoMovieMotionHumanSupport.IContact = {
      part: "leftFoot",
      kind: "bear",
      socket: "heel",
      target: { kind: "prop", subject: fixture.subject, point: "face" },
    };
    const planted: IAutoMovieMotionHumanSupport.IContact = {
      part: "rightFoot",
      kind: "bear",
    };
    const stances: readonly IAutoMovieMotionHumanSupport.IStance[] = [
      { contacts: [planted, contact], duration: 0.5, event: "set" },
      { contacts: [planted, contact], duration: 0.5 },
    ];
    const context = scene(fixture);
    const base = requireMotionValue(AutoMovieMotionHumanBase.support(context, { stances }));
    assert.deepEqual(
      base.contacts.find(({ part }) => part === "leftFoot"),
      {
        part: "leftFoot",
        kind: "plant",
        socket: "heel",
        start: 0.5,
        end: 1,
        support: { kind: "prop", subject: "heelPad", point: "face" },
      },
    );
    const phases: IAutoMovieMotionHumanPhases<"start" | "end" | "stance"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
      phases: [{ name: "stance", length: 1, fixed: true, event: false }],
    }));
    const plan: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
      phases,
      base,
      parts: [],
    }));
    const read = AutoMovieMotionHumanEvaluator.prepareRead(body, plan);
    const floorEntry = floor(raisedPose).point;
    for (let frame = 24; frame >= 12; --frame) {
      const time = frame / 24;
      const pose = display(read(time, [], undefined, context.entry.posture));
      const shownHeel = heel(pose);
      const shownToe = body.poseResolution.resolveMap(
        pose,
      )[AutoMovieEngineBoneIndex.leftToes]!;
      assert.ok(AutoMovieEngineVector3.distance(shownHeel.point, support.point) <=
        AutoMovieEngineFilmTolerance.SITE, `heel on the fixture at ${time} s`);
      assert.ok(
        AutoMovieEngineVector3.dot(shownHeel.normal, outward) <= opposition,
        `heel opposes the fixture normal at ${time} s`,
      );
      assert.ok(
        AutoMovieEngineVector3.distance(shownToe.worldPosition, support.point) > 0.05,
        `toe joint is clear of the heel station at ${time} s`,
      );
      assert.ok(AutoMovieEngineVector3.distance(floor(pose).point, floorEntry) <=
        AutoMovieEngineFilmTolerance.SLIP, `opposite floor foot holds at ${time} s`);
    }

    const moving: IAutoMovieMotionHumanProp = {
      ...fixture,
      motion: (time) => ({ ...fixture.frame, position: { x: time, y: 0, z: 0 } }),
    };
    for (const unsuitable of [{ ...fixture, affordances: [] }, moving]) {
      const refusal = readMotionFinding(AutoMovieMotionHumanBase.support(scene(unsuitable), { stances }));
      assert.equal(refusal?.kind, "affordance");
      assert.equal(refusal?.path, "stances.heel");
    }
    const replacement = readMotionFinding(AutoMovieMotionHumanBase.support(context, {
        stances: [
          stances[0]!,
          { contacts: [planted, { ...contact, step: true }] },
        ],
      }));
    assert.equal(replacement?.kind, "parameter");
    assert.equal(replacement?.path, "stances.heel");

    const inheritedFace: IAutoMovieMotionHumanProp = {
      ...fixture,
      affordances: fixture.affordances!.map((face) => ({
        ...face,
        frame: { ...face.frame, translation: entryHeel.point },
      })),
    };
    const inherited = readMotionFinding(AutoMovieMotionHumanBase.support(scene(inheritedFace, true), { stances }));
    assert.equal(inherited?.kind, "reach");
    assert.equal(inherited?.path, "stances.heel");

    function surface(site: IAutoMovieHumanoidSurfaces.IFrame):
        (pose: IAutoMoviePose) => IAutoMovieHumanoidSurfaces.IPlaceResult {
      const index = AutoMovieEngineBoneIndex[site.bone];
      const place = AutoMovieEngineKinematics.prepareResolveAutoMovieHumanoidSurfacePointNormal(
        site,
      );
      return (pose) => place(body.poseResolution.resolveMap(pose)[index]!);
    }

    function scene(
      prop: IAutoMovieMotionHumanProp,
      inherited: boolean = false,
    ): IAutoMovieMotionHumanActionContext {
      const staged = motionActionContext(
        body,
        {},
        {
          props: [prop],
          posture: raised,
          pose: raisedPose,
          supports: [
            { part: "rightFoot", kind: "plant", support: { kind: "ground" } },
            {
              part: "leftFoot",
              kind: "plant",
              support: inherited
                ? { kind: "prop", subject: prop.subject, point: "face" }
                : { kind: "ground" },
            },
          ],
        },
      );
      return {
        ...staged,
        prop: (subject) => ({
          ...staged.prop(subject),
          restsThrough: (time) => prop.motion === undefined && time <= 1,
        }),
      };
    }
  });
});

/**
 * Read an authored wire route through the public base and evaluator.
 *
 * Scenarios:
 * 1. Unequal chords and a repeated waypoint share one distance clock. The
 *    action holds its entry before the window and its endpoint afterward.
 * 2. The heel rises while the ball holds its place at takeoff; the turn
 *    begins after the release and aligns with the horizontal travel.
 * 3. Both feet reach the floor and hold while the root rests after landing.
 * 4. A one-point route, a reversed window and an off-height landing refuse
 *    at their respective inputs.
 */
describe("base fly", () => {
  test("Read an authored wire route through the public base and evaluator", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const standing: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
    );
    const origin: IAutoMovieVector3 = standing.entry.posture.root;
    const airborne: IAutoMovieMotionHumanActionContext = {
      ...standing,
      entry: {
        ...standing.entry,
        base: { kind: "airborne" },
        feet: {
          left: { ...standing.entry.feet.left, planted: false },
          right: { ...standing.entry.feet.right, planted: false },
        },
        supports: [],
      },
    };
    const phases: IAutoMovieMotionHumanPhases<"start" | "end" | "hold" | "flight" | "rest"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(standing, {
      phases: [
        { name: "hold", length: 0.25, fixed: true },
        { name: "flight", length: 2, fixed: true },
        { name: "rest", length: 0.25, fixed: true },
      ],
    }));
    const corner: IAutoMovieVector3 = { ...origin, y: origin.y + 1 };
    const end: IAutoMovieVector3 = { ...corner, x: origin.x + 3 };
    const flight = {
      phases,
      route: [origin, corner, corner, end],
      start: "flight",
      end: "rest",
    } satisfies IAutoMovieMotionHumanBase.IFly<"start" | "hold" | "flight" | "rest" | "end">;
    const air: IAutoMovieMotionHumanPrepared = plan(airborne, flight);
    const airAt = prepareRead(air);
    assert.deepEqual([air.ends?.kind, air.contacts], ["airborne", []], "airborne base and no invented contacts");
    const positions: readonly (readonly [number, IAutoMovieVector3])[] = [
      [2.375, end],
      [0.125, origin],
      [1.25, { ...corner, x: origin.x + 1 }],
      [0.75, { ...origin, y: origin.y + 0.4140625 }],
      [0.25, origin],
      [1.75, { ...corner, x: origin.x + 2.5859375 }],
    ];
    for (const [time, point] of positions)
      assert.ok(vclose(airAt(time).root, point, AutoMovieEngineFilmTolerance.REFINEMENT), `root follows the single distance clock at ${time}s`);

    const lift: IAutoMovieMotionHumanPrepared = plan(standing, {
      ...flight,
      route: [origin, { ...origin, x: origin.x + 1, y: origin.y + 5 }],
    });
    const liftAt = prepareRead(lift);
    const departure: number = event(lift, "release");
    assert.ok(foot(liftAt(departure - 1e-6), "heelLeft").y > foot(liftAt(0.25), "heelLeft").y + 0.001 &&
        vclose(foot(liftAt(departure - 1e-6), "ballLeft"), foot(liftAt(0.25), "ballLeft"), AutoMovieEngineFilmTolerance.SITE), "the heel pivots up under a planted ball before release");
    assert.ok(nclose(liftAt(departure - 1e-6).yaw, 0, 1e-5) &&
        nclose(liftAt(0.75).yaw, 90, 1e-5), "heading stays on the plant and turns in the air");

    const target: IAutoMovieVector3 = { ...origin, z: origin.z + 0.5 };
    const landed: IAutoMovieMotionHumanPrepared = plan(airborne, {
      ...flight,
      route: [origin, corner, target],
      land: true,
    });
    const landAt = prepareRead(landed);
    const touch: number = event(landed, "land");
    assert.deepEqual(landed.ends?.kind, "standing", "landing changes the carried base to standing");
    assert.deepEqual(landed.contacts.map(({ part }) => part), ["leftFoot", "rightFoot"], "an airborne entry adds only the two landing contacts");
    assert.ok(landed.contacts.every(
        ({ start, end }) => nclose(start * landed.end, touch, 1e-12) && end === 1,
      ), "both plants hold from landing through the end");
    const touchPose: IAutoMovieMotionHumanPosture = landAt(touch);
    const heldPose: IAutoMovieMotionHumanPosture = landAt(2.375);
    assert.ok(vclose(touchPose.root, target, AutoMovieEngineFilmTolerance.REFINEMENT) &&
        vclose(heldPose.root, target, AutoMovieEngineFilmTolerance.REFINEMENT), "the root rests at the exact route endpoint at landing");
    for (const socket of ["ballLeft", "ballRight"] as const) {
      const placed: IAutoMovieVector3 = foot(touchPose, socket);
      assert.ok(nclose(placed.y, 0, AutoMovieEngineFilmTolerance.SITE) &&
          vclose(foot(heldPose, socket), placed, AutoMovieEngineFilmTolerance.SITE), `${socket} touches the floor and stays there`);
    }

    assert.deepEqual(refusal({ ...flight, route: [origin] }), [
      "parameter",
      "route",
    ], "one point");
    assert.deepEqual(refusal({ ...flight, start: "rest", end: "flight" }), ["parameter", "end"], "reversed window");
    assert.deepEqual(refusal({ ...flight, land: true }), ["parameter", "land"], "off-height landing");

    function plan<Instant extends string>(
      context: IAutoMovieMotionHumanActionContext,
      props: IAutoMovieMotionHumanBase.IFly<Instant>,
    ): IAutoMovieMotionHumanPrepared {
      return requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
        phases: props.phases,
        base: AutoMovieMotionHumanBase.fly(context, props),
        parts: [],
      }));
    }
    function prepareRead(
      prepared: IAutoMovieMotionHumanPrepared,
    ): (time: number) => IAutoMovieMotionHumanPosture {
      const read = AutoMovieMotionHumanEvaluator.prepareRead(body, prepared);
      return (time) => read(time, [], undefined, standing.entry.posture);
    }
    function event(prepared: IAutoMovieMotionHumanPrepared, name: string): number {
      return prepared.events.find((item) => item.name === name)!.time;
    }
    function foot(
      posture: IAutoMovieMotionHumanPosture,
      name: "ballLeft" | "ballRight" | "heelLeft",
    ): IAutoMovieVector3 {
      const site: IAutoMovieHumanoidSurfaces.IFrame = body.surfaces.sockets[name];
      const display = AutoMovieMotionHumanPosture.prepareDisplay(body);
      const demand = body.poseResolution.prepareBones([site.bone]);
      const bone: IAutoMovieResolvedBone = demand.map(
        display(posture),
      )[AutoMovieEngineBoneIndex[site.bone]]!;
      return AutoMovieEngineVector3.add(
        bone.worldPosition,
        AutoMovieEngineQuaternion.rotateVector(bone.worldRotation, site.point),
      );
    }
    function refusal<Instant extends string>(
      props: IAutoMovieMotionHumanBase.IFly<Instant>,
    ): readonly (string | undefined)[] {
      const result: ReturnType<typeof AutoMovieMotionHumanBase.fly> =
        AutoMovieMotionHumanBase.fly(airborne, props);
      assert.equal(result.value, null);
      return motionFindingPair(result);
    }
  });
});

/**
 * Read authored footfall times, sole geometry and stance in a box step.
 *
 * Scenarios:
 * 1. Four relative marks make a box step that plants each foot at its
 *    authored landing and holds it there while the other foot travels.
 * 2. At mid-swing the sole clears its starting level by the authored lift.
 *    Reverse-order reads give the same placement, and the whole take is audited.
 * 3. The right heel clears the ground on descent and holds after landing.
 *    The returning left foot joins its planted contact without a jump.
 * 4. The airborne left ankle stays within its unloaded range on the return.
 * 5. Reversed footfalls and a distant footfall refuse at their authored keys.
 * 6. Weight keys with no footfall shift the hips half the way to the right
 *    ankle, then to the left, and back to centre, both balls held and no
 *    higher than standing; a share past the ankle refuses.
 */
describe("base footwork", () => {
  function socketAt(
    body: IAutoMovieMotionHumanBody,
    side: AutoMovieHumanSide,
    point: "ball" | "heel" | "toe",
  ): IPosePoint {
    const suffix: "Left" | "Right" = side === "left" ? "Left" : "Right";
    const name: AutoMovieHumanoidSocket = `${point}${suffix}`;
    const socket = body.surfaces.sockets[name];
    const resolved = body.poseResolution.prepareBones([socket.bone]);
    const index: number = AutoMovieEngineBoneIndex[socket.bone];
    return (pose: IAutoMoviePose): IAutoMovieVector3 => {
      const bones: IAutoMovieResolvedBones = resolved.map(pose);
      return AutoMovieEngineVector3.add(
        bones[index]!.worldPosition,
        AutoMovieEngineQuaternion.rotateVector(
          bones[index]!.worldRotation,
          socket.point,
        ),
      );
    };
  }

  function target(position: IAutoMovieVector3): IAutoMovieMotionFrameTargetWorld {
    return {
      type: "world",
      transform: { position, rotation: AutoMovieEngineQuaternion.identity() },
    };
  }

  type IPosePoint = (pose: IAutoMoviePose) => IAutoMovieVector3;

  interface IMark {
    time: number;
    ball(pose: IAutoMoviePose): IAutoMovieVector3;
    point: IAutoMovieVector3;
  }

  const LIFT: number = 0.035;

  test("Read authored footfall times, sole geometry and stance in a box step", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const left: IPosePoint = socketAt(body, "left", "ball");
    const leftHeel: IPosePoint = socketAt(body, "left", "heel");
    const leftToe: IPosePoint = socketAt(body, "left", "toe");
    const right: IPosePoint = socketAt(body, "right", "ball");
    const rightHeel: IPosePoint = socketAt(body, "right", "heel");
    const context: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
    );
    const leftEntry: IAutoMovieVector3 = left(context.entry.pose);
    const rightEntry: IAutoMovieVector3 = right(context.entry.pose);
    const leftForward: IAutoMovieVector3 = {
      ...leftEntry,
      z: leftEntry.z + 0.12,
    };
    const rightForward: IAutoMovieVector3 = {
      ...rightEntry,
      x: rightEntry.x - 0.07,
      z: rightEntry.z + 0.12,
    };
    const rightBack: IAutoMovieVector3 = { ...rightForward, z: rightEntry.z };
    const footprint: readonly IAutoMovieMotionHumanBase.IFootfall<string>[] = [
      { side: "left", time: "first", target: target(leftForward) },
      { side: "right", time: "second", target: target(rightForward) },
      { side: "left", time: "third", target: target(leftEntry) },
      { side: "right", time: "fourth", target: target(rightBack) },
    ];
    function props(occurrence: IAutoMovieMotionHumanActionContext): IAutoMovieMotionHumanBase.IFootwork<string> {
      return {
        phases: requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(occurrence, {
          phases: [
            { name: "travel", length: 0.75, fixed: true },
            { name: "first", length: 0.75, fixed: true },
            { name: "second", length: 0.75, fixed: true },
            { name: "third", length: 0.75, fixed: true },
            { name: "fourth", length: 0.5, fixed: true },
          ],
        })),
        start: "start",
        end: "fourth",
        steps: footprint,
        lift: LIFT,
      };
    }
    function template(occurrence: IAutoMovieMotionHumanActionContext): IAutoMovieMotionHumanPrepared {
      const plan: IAutoMovieMotionHumanBase.IFootwork<string> = props(occurrence);
      return requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(occurrence, {
        phases: plan.phases,
        base: requireMotionValue(AutoMovieMotionHumanBase.footwork(occurrence, plan)),
        parts: [],
      }));
    }
    const take: AutoMovieMotionHumanPerformance = new AutoMovieMotionHumanPerformance({
      seed: "box-footwork",
      performers: [{ subject: "a", body, at: { x: 0, y: 0, z: 0 }, yaw: 0, proficiency: { type: "level", level: "trained" } }],
      composition: AutoMovieMotionHumanChain.subject("a").play({ name: "box-footwork", anchor: "steps", template, params: {} }).node,
    });
    const pose: (t: number) => IAutoMoviePose = take.pose("a");
    const tolerance: number = AutoMovieEngineFilmTolerance.SITE;
    const marks: readonly IMark[] = [
      { time: 0.75, ball: left, point: leftForward },
      { time: 1.50, ball: right, point: rightForward },
      { time: 2.25, ball: left, point: leftEntry },
      { time: 3.00, ball: right, point: rightBack },
    ];
    for (const [i, mark] of [...marks.entries()].reverse()) {
      assert.ok(nclose(requireMotionValue(take.time({ of: "steps", event: `footfall${i + 1}` })), mark.time, 1e-12) &&
          vclose(mark.ball(pose(mark.time + 0.28)), mark.point, tolerance) &&
          vclose(mark.ball(pose(mark.time)), mark.point, tolerance), `footfall ${i + 1} lands by its event and stays planted`);
    }
    const between: IAutoMoviePose = pose(0.375);
    const soleHeight = (posed: IAutoMoviePose): number =>
      Math.min(leftHeel(posed).y, left(posed).y, leftToe(posed).y);
    const leftRise: number = soleHeight(between) - soleHeight(context.entry.pose);
    const leftBallRise: number = left(between).y - leftEntry.y;
    const rightDrift: number = AutoMovieEngineVector3.distance(
      right(between),
      rightEntry,
    );
    assert.ok(nclose(leftRise, LIFT, tolerance) && rightDrift <= tolerance, `only the swinging foot lifts at mid-swing (left sole rise ${leftRise} m, left ball rise ${leftBallRise} m, right ball drift ${rightDrift} m)`);
    const landingHeel: IAutoMovieVector3 = rightHeel(pose(1.5));
    const descent: number = 17 / 12;
    const nominalRise: number = LIFT * Math.sin(Math.PI * (descent - 0.75) / 0.75);
    assert.ok(rightHeel(pose(descent)).y >= landingHeel.y + nominalRise - tolerance &&
        vclose(rightHeel(pose(23 / 12)), landingHeel, tolerance), "the right heel clears the floor on approach and holds through the left swing");
    const returnSwing: IAutoMoviePose = pose(23 / 12);
    const leftAnkle: IAutoMoviePose["joints"][number] | undefined =
      returnSwing.joints.find((joint) => joint.bone === "leftFoot");
    assert.ok(leftAnkle !== undefined &&
        (leftAnkle.flexion ?? 0) <= AutoMovieEngineAnkleDorsiflexion.unloaded + AutoMovieEngineFilmTolerance.RANGE, "the returning left foot stays within unloaded dorsiflexion");
    const nearLanding: IAutoMoviePose = pose(2.2495);
    const landed: IAutoMoviePose = pose(2.25);
    assert.ok(vclose(left(nearLanding), left(landed), tolerance) &&
        vclose(leftHeel(nearLanding), leftHeel(landed), tolerance), "the last fraction of the left swing joins its planted foot");
    const report: IAutoMovieMotionHumanVerdicts.IReport =
      AutoMovieMotionHumanVerdicts.read(take, 24);
    assert.ok(report.clean, `box step audit ${AutoMovieMotionHumanVerdicts.describe(report)}`);

    const plan: IAutoMovieMotionHumanBase.IFootwork<string> = props(context);
    assert.deepEqual(motionFindingPair(AutoMovieMotionHumanBase.footwork(context, {
          ...plan,
          steps: [footprint[1]!, footprint[0]!],
        })), ["parameter", "steps[1].time"], "reversed footfalls refuse on the offending instant");
    assert.deepEqual(motionFindingPair(AutoMovieMotionHumanBase.footwork(context, {
          ...plan,
          steps: [
            {
              ...footprint[0]!,
              target: target({ ...leftForward, x: leftEntry.x + 5 }),
            },
          ],
        })), ["reach", "steps[0].target"], "a footfall beyond both legs' reach refuses on the target");

    // A hand that holds a prop at the entry keeps it: the footwork leaves
    // that arm and hand to the custody that holds them (#4987).
    const holding: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
      { holds: { right: "cup" } },
    );
    const stepped: IAutoMovieMotionHumanPreparedPart =
      requireMotionValue(AutoMovieMotionHumanBase.footwork(holding, props(holding)));
    const owned: readonly string[] = stepped.tracks.flatMap((track) =>
      track.type === "joint" ? [track.bone] : [],
    );
    assert.ok(owned.length > 0 &&
        owned.every((bone: string): boolean => !/^right(UpperArm|LowerArm|Hand|Thumb|Index|Middle|Ring|Little)/.test(bone)), `the holding right arm and hand stay with custody: ${owned.join(", ")}`);
  });

  test("Shift the hips over planted feet without a step", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const left: IPosePoint = socketAt(body, "left", "ball");
    const right: IPosePoint = socketAt(body, "right", "ball");
    const context: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
    );
    const phases: IAutoMovieMotionHumanPhases<"start" | "end" | "toRight" | "toLeft" | "centred"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
      phases: [
        { name: "toRight", length: 0.5, fixed: true },
        { name: "toLeft", length: 1, fixed: true },
        { name: "centred", length: 0.5, fixed: true },
      ],
    }));
    const SHARE: number = 0.5;
    const plan: IAutoMovieMotionHumanBase.IFootwork<string> = {
      phases,
      start: "start",
      end: "end",
      steps: [],
      weight: [
        { time: "toLeft", side: "right", share: SHARE },
        { time: "centred", side: "left", share: SHARE },
        { time: "end", side: "left", share: 0 },
      ],
    };
    const motion: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
      phases,
      base: requireMotionValue(AutoMovieMotionHumanBase.footwork(context, plan)),
      parts: [],
    }));
    const read = AutoMovieMotionHumanEvaluator.prepareRead(body, motion);
    const display = AutoMovieMotionHumanPosture.prepareDisplay(body);
    const at = (time: number): IAutoMovieMotionHumanPosture =>
      read(time, [], undefined, context.entry.posture);
    const entry: IAutoMovieVector3 = at(0).root;
    const { left: leftFoot, right: rightFoot } = context.entry.feet;
    // Half the way from the feet's centre to one ankle is a quarter of the
    // ankle-to-ankle span.
    const across: IAutoMovieVector3 = {
      x: (SHARE * (rightFoot.ankle.x - leftFoot.ankle.x)) / 2,
      y: 0,
      z: (SHARE * (rightFoot.ankle.z - leftFoot.ankle.z)) / 2,
    };
    const tolerance: number = AutoMovieEngineFilmTolerance.SITE;
    const shift = (time: number): IAutoMovieVector3 => {
      const root: IAutoMovieVector3 = at(time).root;
      return { x: root.x - entry.x, y: 0, z: root.z - entry.z };
    };
    const balls = (time: number): boolean => {
      const pose: IAutoMoviePose = display(at(time));
      return vclose(left(pose), left(context.entry.pose), tolerance) &&
        vclose(right(pose), right(context.entry.pose), tolerance);
    };
    assert.ok(vclose(shift(phases.time("toLeft")), across, tolerance) &&
        vclose(shift(phases.time("centred")), AutoMovieEngineVector3.scale(across, -1), tolerance) &&
        vclose(shift(phases.end), ZERO, tolerance) &&
        at(phases.time("toLeft")).root.y <= entry.y + tolerance, "the hips reach each shift and come back centred, no higher than they stood");
    assert.ok([0.25, 0.5, 1, 1.5, 1.75, 2].every(balls), "both balls stay where they stood throughout");
    assert.deepEqual(motion.events.filter(({ name }) => name.startsWith("footfall")), [], "a shift publishes no footfall");
    assert.deepEqual(motionFindingPair(AutoMovieMotionHumanBase.footwork(context, {
          ...plan,
          weight: [{ time: "toLeft", side: "right", share: 1.5 }],
        })), ["parameter", "weight[0].share"], "a share past the ankle refuses");
  });
});

/**
 * Pin the glide over a deck's accelerating sites and a straight runner path.
 *
 * Scenarios:
 * 1. The deck translates as x = 0.2t² and rolls the body by atan(0.4/g).
 *    Both displayed ankles follow their separate deck sites.
 * 2. Two worn runner sites cover two metres on the authored route.
 * 3. A curved edge follows its path and banks toward the inside.
 * 4. A speed cap below the mean speed refuses.
 */
describe("base glide", () => {
  test("Pin the glide over a deck's accelerating sites and a straight runner path", async () => {
    const body = await humanFixtureBody("m-average");
    const opening = motionActionContext(body, {});
    const display = AutoMovieMotionHumanPosture.prepareDisplay(body);
    const soles = {
      left: body.surfaces.sockets.soleLeft,
      right: body.surfaces.sockets.soleRight,
    };
    const bones = body.poseResolution.prepareBones([
      soles.left.bone,
      soles.right.bone,
    ]);
    const solePoints = {
      left: AutoMovieEngineKinematics.prepareResolveAutoMovieHumanoidSurfacePoint(
        soles.left,
      ),
      right: AutoMovieEngineKinematics.prepareResolveAutoMovieHumanoidSurfacePoint(
        soles.right,
      ),
    };
    const rotation = { x: 0, y: 0, z: 0, w: 1 };
    const feet = opening.entry.feet;
    const stance: Record<"left" | "right", IAutoMovieVector3> = {
      left: { ...feet.left.ankle, y: 0 },
      right: { ...feet.right.ankle, y: 0 },
    };
    function frame(t: number): IAutoMovieRigidTransform {
      return { position: { x: 0.2 * t * t, y: 0, z: 0 }, rotation };
    }
    const deck: IAutoMovieMotionHumanProp = {
      subject: "deck",
      frame: frame(0),
      motion: frame,
      points: Object.fromEntries(
        (["left", "right"] as const).map((side) => [
          side,
          { point: stance[side], normal: { x: 0, y: 1, z: 0 } },
        ]),
      ),
    };
    const context = motionActionContext(
      body,
      {},
      { props: [deck], posture: opening.entry.posture },
    );
    const phases: IAutoMovieMotionHumanPhases<"start" | "end" | "glide"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
      phases: [{ name: "glide", length: 2, fixed: true, event: false }],
    }));
    const moving = prepare(context, {
      type: "deck",
      feet: {
        left: { type: "site", entity: "deck", site: "left" },
        right: { type: "site", entity: "deck", site: "right" },
      },
    });
    for (const t of [1.5, 0.3, 1.5]) {
      const posture = moving(t);
      assert.ok(
        nclose(posture.root.x - context.entry.posture.root.x, 0.2 * t * t, 1e-8),
      );
      assert.ok(
        nclose(
          posture.roll,
          -Math.atan(0.4 / AutoMovieEngineGravity.STANDARD) * 180 / Math.PI,
          1e-4,
        ),
      );
      const shown = bones.map(display(posture));
      for (const side of ["left", "right"] as const) {
        const sole = solePoints[side](
          shown[AutoMovieEngineBoneIndex[soles[side].bone]]!,
        );
        assert.ok(
          vclose(
            sole,
            { ...stance[side], x: stance[side].x + 0.2 * t * t },
            AutoMovieEngineFilmTolerance.SITE,
          ),
        );
      }
    }
    const worn = motionActionContext(
      body,
      {},
      {
        subject: "skater",
        posture: opening.entry.posture,
        props: (["left", "right"] as const).map(
          (side): IAutoMovieMotionHumanProp => ({
            subject: side,
            frame: frame(0),
            points: {},
            worn: { subject: "skater", bone: `${side}Foot`, offset: frame(0) },
            affordances: [
              {
                id: "blade",
                kind: "surface",
                extent: null,
                frame: AutoMovieEngineTransform.of(
                  AutoMovieEngineQuaternion.rotateVector(
                    AutoMovieEngineQuaternion.inverse(feet[side].rotation),
                    { x: 0, y: -feet[side].ankle.y, z: 0 },
                  ),
                  rotation,
                ),
              },
            ],
          }),
        ),
      },
    );
    const centre: IAutoMovieVector3 = {
      x: (feet.left.ankle.x + feet.right.ankle.x) / 2,
      y: 0,
      z: (feet.left.ankle.z + feet.right.ankle.z) / 2,
    };
    const runner = {
      type: "runner",
      feet: {
        left: { type: "site", entity: "left", site: "blade" },
        right: { type: "site", entity: "right", site: "blade" },
      },
      path: [{ ...centre, z: centre.z + 2 }],
      speed: 1.1,
      start: "start",
      end: "end",
    } as const;
    assert.ok(
      nclose(
        prepare(worn, runner)(1).root.z - worn.entry.posture.root.z,
        1,
        AutoMovieEngineFilmTolerance.SITE,
      ),
    );
    const carved = prepare(worn, {
      ...runner,
      type: "edge",
      path: [
        { ...centre, z: centre.z + 1 },
        { ...centre, x: centre.x + 1, z: centre.z + 1 },
      ],
      speed: 1.5,
    })(1);
    assert.ok(nclose(carved.yaw, 45, 0.5));
    assert.ok(carved.roll < -20, "the edge banks into the +X turn");
    const refused = readMotionFinding(AutoMovieMotionHumanBase.glide(worn, {
      phases, on: { ...runner, speed: 0.5 }, crouch: 15,
    }));
    assert.equal(refused?.kind, "parameter");
    assert.equal(refused?.axis, "on.speed");

    function prepare(
      context: typeof opening,
      on: IAutoMovieMotionHumanBase.IGlideOn<string>,
    ): (t: number) => IAutoMovieMotionHumanPosture {
      const prepared: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
        phases,
        base: requireMotionValue(AutoMovieMotionHumanBase.glide<string>(context, {
          phases,
          on,
          crouch: 15,
        })),
        parts: [],
      }));
      const read = AutoMovieMotionHumanEvaluator.prepareRead(body, prepared);
      return (t: number) => read(t, [], undefined, context.entry.posture);
    }
  });
});

/**
 * A hang carries the body from stance to stance on the act's clock: each
 * stance's holds bear from its instant, the last stance holds until the
 * phases' end, and malformed stances are refused before any solve.
 *
 * An m-average performer stands at the origin facing +Z before a fixed
 * ladder 0.3 m ahead whose rungs are bar affordances: the foot rung at 0.3 m
 * and the hand rungs at 1.4 m and 1.7 m, each hold a fixed offset along its
 * rung from the middle.
 *
 * Scenarios:
 *
 * 1. Two stances (both hands on the 1.4 m rung and both feet on the foot rung
 *    at `on`; the right hand moved to the 1.7 m rung at `up`) give a plan as
 *    long as the phases, ending 0.5 s after `up`.
 * 2. The left hand grips its rung and both feet stand on theirs from `on` to
 *    the end; the right hand leaves the low rung at `on` (the move into the
 *    next stance opens there) and grips the high rung by `up`.
 * 3. The left toes stand on their rung point within 1 cm at `on` and at the
 *    end, and each wrist lies within 12 cm, a palm's length, of its hold.
 * 4. No stance is refused on `stances`.
 * 5. A stance whose instant does not fall after the one before is refused on
 *    `stances[1].at`.
 * 6. A stance with no hold is refused on `stances[0].holds`.
 * 7. A hold on the performer's own body is refused on
 *    `stances[0].holds[0].target`.
 *
 * @evidence contracts/development/common.md#meaningful-documentation The scenarios name the stance clock, the windows and every refusal axis.
 * @evidence contracts/development/testing.md#behavioral-verification Plans hangs through the base owner on a typed ladder prop and reads the plan's duration and windows.
 * @evidence contracts/development/testing.md#independent-expectations The duration is the phases' own, the windows' shares are the stance instants over that duration, and each refusal axis is the props path at fault.
 */
describe("base hang", () => {
  test("A hang carries the body from stance to stance on the act's clock: each stance's holds bear from its instant, the last stance holds until the phases' end, and malformed stances are refused before any solve", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    // Each rung is a level bar affordance along the ladder's +X, its +Y up.
    const rung = (id: string, y: number): IAutoMovieAffordance => ({
      id,
      kind: "bar",
      extent: null,
      width: 0.5,
      frame: {
        translation: { x: 0, y, z: 0 },
        rotation: { x: 0, y: 0, z: 0, w: 1 },
        scale: { x: 1, y: 1, z: 1 },
      },
    });
    const ladder: IAutoMovieMotionHumanProp = {
      subject: "ladder",
      frame: {
        position: { x: 0, y: 0, z: 0.3 },
        rotation: { x: 0, y: 0, z: 0, w: 1 },
      },
      points: {},
      fixed: true,
      affordances: [rung("rung1", 0.3), rung("rung4", 1.4), rung("rung5", 1.7)],
    };
    const placed: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
      { props: [ladder] },
    );
    // The ladder stands still, so a rung's world frame is the ladder's frame
    // translated to the rung (both rotations are the identity).
    const context: IAutoMovieMotionHumanActionContext = {
      ...placed,
      prop: (name: string): IAutoMovieMotionHumanPropReader => ({
        ...placed.prop(name),
        prepareSite: (id: string) => (): IAutoMovieResult<IAutoMovieRigidTransform, IAutoMovieMotionError> => ({
          success: true,
          value: {
          position: AutoMovieEngineVector3.add(
            ladder.frame.position,
            ladder.affordances!.find(
              (a: IAutoMovieAffordance): boolean => a.id === id,
            )!.frame.translation,
          ),
          rotation: { x: 0, y: 0, z: 0, w: 1 },
          },
        }),
      }),
    };
    const phases: IAutoMovieMotionHumanPhases<
      "start" | "climb" | "on" | "up" | "end"
    > = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
      phases: [
        { name: "climb", length: 1 },
        { name: "on", length: 1 },
        { name: "up", length: 0.5 },
      ],
    }));
    // A hold `across` metres along its rung from the middle, toward the
    // performer's left (+X) when positive.
    const hold = (
      effector: IAutoMovieMotionHumanBase.IHoldEffector,
      site: string,
      across: number,
    ): IAutoMovieMotionHumanBase.IHold => ({
      effector,
      target: {
        type: "offset",
        of: { type: "site", entity: "ladder", site },
        transform: {
          position: { x: across, y: 0, z: 0 },
          rotation: { x: 0, y: 0, z: 0, w: 1 },
        },
      },
    });
    const feet: IAutoMovieMotionHumanBase.IHold[] = [
      hold({ type: "foot", side: "left" }, "rung1", 0.12),
      hold({ type: "foot", side: "right" }, "rung1", -0.12),
    ];
    const on: IAutoMovieMotionHumanBase.IHangStance<string> = {
      time: "on",
      holds: [
        hold({ type: "hand", side: "left" }, "rung4", 0.2),
        hold({ type: "hand", side: "right" }, "rung4", -0.2),
        ...feet,
      ],
    };
    const up: IAutoMovieMotionHumanBase.IHangStance<string> = {
      time: "up",
      holds: [
        hold({ type: "hand", side: "left" }, "rung4", 0.2),
        hold({ type: "hand", side: "right" }, "rung5", -0.2),
        ...feet,
      ],
    };

    const base = requireMotionValue(AutoMovieMotionHumanBase.hang(context, {
      phases,
      stances: [on, up],
    }));
    const plan: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
      phases,
      base,
      parts: [],
    }));
    const read = AutoMovieMotionHumanEvaluator.prepareRead(body, plan);
    const display = AutoMovieMotionHumanPosture.prepareDisplay(body);
    const native = base.tracks.find((track) => track.type === "posture");
    if (native?.type !== "posture") throw new Error("Hang must supply its authored posture");
    const readTerminal = native.read;
    // The placed tracks own [0, end). The native posture also defines the
    // terminal stance that follows the final active frame.
    assert.ok(nclose(plan.end, phases.end, 1e-9) &&
        phases.end - phases.time("up") > 0, "the hang lasts the phases, its last stance held 0.5 s past up");
    const windows = (
      part: IAutoMovieMotionHumanPreparedContact["part"],
    ): IAutoMovieMotionHumanPreparedContact[] =>
      plan.contacts.filter(
        (w: IAutoMovieMotionHumanPreparedContact): boolean => w.part === part,
      );
    const share = (instant: "on" | "up"): number =>
      phases.time(instant) / phases.end;
    function onSite(
      w: IAutoMovieMotionHumanPreparedContact,
      site: string,
    ): boolean {
      return (
        w.support.kind === "prop" &&
        w.support.subject === "ladder" &&
        w.support.point?.startsWith(site + "@") === true
      );
    }
    assert.ok(windows("leftHand").some(
        (w: IAutoMovieMotionHumanPreparedContact): boolean =>
          onSite(w, "rung4") &&
          w.kind === "grip" &&
          nclose(w.start, share("on"), 1e-9) &&
          w.end === 1,
      ) &&
        (["leftFoot", "rightFoot"] as const).every((part: "leftFoot" | "rightFoot"): boolean =>
          windows(part).some(
            (w: IAutoMovieMotionHumanPreparedContact): boolean =>
              onSite(w, "rung1") && nclose(w.start, share("on"), 1e-9) && w.end === 1,
          ),
        ), "the left hand grips its rung and the feet stand on theirs from on to the end");
    assert.ok(windows("rightHand").some(
        (w: IAutoMovieMotionHumanPreparedContact): boolean =>
          onSite(w, "rung4") && nclose(w.end, share("on"), 1e-9),
      ) &&
        windows("rightHand").some(
          (w: IAutoMovieMotionHumanPreparedContact): boolean =>
            onSite(w, "rung5") &&
            w.kind === "grip" &&
            w.start > share("on") &&
            w.start <= share("up") &&
            w.end === 1,
        ), "the right hand leaves the low rung at on and grips the high one by up");

    // The support law sets a foot's toes and a hand's palm on the hold; the
    // wrist then lies about a palm's length from it.
    const demand = body.poseResolution.prepareBones([
      "leftToes",
      "leftHand",
      "rightHand",
    ]);
    function joint(
      seconds: number,
      bone: "leftToes" | "leftHand" | "rightHand",
    ): IAutoMovieVector3 {
      const posture = seconds === plan.end
        ? readTerminal(seconds)
        : read(seconds, [], undefined, context.entry.posture);
      return demand.map(
        display(posture),
      )[AutoMovieEngineBoneIndex[bone]]!.worldPosition;
    }
    for (const time of [phases.time("on"), plan.end - 1 / 120, plan.end]) {
      const toes = joint(time, "leftToes");
      assert.ok(vclose(toes, { x: 0.12, y: 0.3, z: 0.3 }, 0.01), `the left toes stand on the rung at ${time} s, displayed at ${JSON.stringify(toes)}`);
    }
    assert.ok(AutoMovieEngineVector3.distance(joint(phases.time("on"), "leftHand"), {
        x: 0.2,
        y: 1.4,
        z: 0.3,
      }) < 0.12 &&
        AutoMovieEngineVector3.distance(joint(plan.end, "rightHand"), {
          x: -0.2,
          y: 1.7,
          z: 0.3,
        }) < 0.12, "each wrist lies within a palm's length of its hold");
    function refused(
      stances: readonly IAutoMovieMotionHumanBase.IHangStance<string>[],
      axis: string,
    ): boolean {
      const error = readMotionFinding(AutoMovieMotionHumanBase.hang(context, { phases, stances }));
      return error.kind === "parameter" && error.axis === axis;
    }
    assert.ok(refused([], "stances"), "no stance is refused");
    assert.ok(refused([up, on], "stances[1].at"), "an instant out of order is refused");
    assert.ok(refused([{ time: "on", holds: [] }], "stances[0].holds"), "a stance with no hold is refused");
    assert.ok(refused(
        [
          {
            time: "on",
            holds: [
              {
                effector: { type: "hand", side: "left" },
                target: { type: "site", site: "chest" },
              },
            ],
          },
        ],
        "stances[0].holds[0].target",
      ), "a hold on the performer's own body is refused");
  });
});

/**
 * A hold that states a friction bears only inside its friction cone: while it
 * carries the body before any grip, the line from its effector to the hips
 * may lean off the hold's outward normal by at most `atan(friction)`.
 *
 * An m-average performer stands at the origin facing +Z before a fixed wall
 * 0.4 m ahead whose face is an affordance facing the performer (-Z). Its left
 * foot steps onto the face 0.5 m up while the right foot stays on the floor,
 * a wall step: the line from the planted toes up and back to the hips leans
 * well over 45 degrees off the face's normal, since the hips stand higher above
 * the wall foot than they stand back from the wall.
 *
 * Scenarios:
 *
 * 1. With a friction of 1000 (a cone of 89.94 degrees) the wall step is
 *    planned.
 * 2. With a friction of 0.1 (a cone of 5.7 degrees) it is refused as a `base`
 *    refusal on `stances[1].holds[0].friction`, feasible from the lean's
 *    tangent up. The floor holds state no friction and are not checked.
 *
 * @evidence contracts/development/common.md#meaningful-documentation The scenarios name the staged wall, the cone each friction gives and the refusal axis.
 * @evidence contracts/development/testing.md#behavioral-verification Plans the hang through the base owner on a typed wall prop and reads its refusal.
 * @evidence contracts/development/testing.md#independent-expectations The cones are atan of the stated frictions, and the wall step's lean exceeds the narrow cone and lies inside the wide one by the staging's geometry.
 */
describe("base hang friction", () => {
  test("A hold that states a friction bears only inside its friction cone: while it carries the body before any grip, the line from its effector to the hips may lean off the hold's outward normal by at most `atan(friction)`", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const face: IAutoMovieAffordance = {
      id: "face",
      kind: "surface",
      extent: null,
      width: 2,
      frame: {
        translation: { x: 0, y: 0, z: 0 },
        rotation: { x: 0, y: 0, z: 0, w: 1 },
        scale: { x: 1, y: 1, z: 1 },
      },
    };
    const wall: IAutoMovieMotionHumanProp = {
      subject: "wall",
      frame: {
        position: { x: 0, y: 0, z: 0.4 },
        rotation: { x: 0, y: 0, z: 0, w: 1 },
      },
      points: {},
      fixed: true,
      affordances: [face],
    };
    const placed: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
      { props: [wall] },
    );
    const context: IAutoMovieMotionHumanActionContext = {
      ...placed,
      prop: (name: string): IAutoMovieMotionHumanPropReader => ({
        ...placed.prop(name),
        prepareSite: () => (): IAutoMovieResult<IAutoMovieRigidTransform, IAutoMovieMotionError> => ({ success: true, value: wall.frame }),
      }),
    };
    // Each phase opens at the instant it is named by: the feet are set by 0.4 s
    // and the wall step taken by 1 s, then held 0.4 s.
    const phases: IAutoMovieMotionHumanPhases<
      "start" | "opening" | "set" | "step" | "end"
    > = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
      phases: [
        { name: "opening", length: 0.4, event: false },
        { name: "set", length: 0.6 },
        { name: "step", length: 0.4 },
      ],
    }));
    // The face's outward normal is -Z: +Y turned -90 degrees about +X.
    const half: number = Math.SQRT1_2;
    function wallStep(
      friction: number,
    ): IAutoMovieMotionHumanBase.IHangStance<string>[] {
      const floor = (side: "left" | "right"): IAutoMovieMotionHumanBase.IHold => ({
        effector: { type: "foot", side },
        target: {
          type: "surface",
          under: { x: side === "left" ? 0.1 : -0.1, y: 0, z: 0.1 },
        },
      });
      return [
        { time: "set", holds: [floor("left"), floor("right")] },
        {
          time: "step",
          holds: [
            {
              effector: { type: "foot", side: "left" },
              target: {
                type: "offset",
                of: { type: "site", entity: "wall", site: "face" },
                transform: {
                  position: AutoMovieEngineVector3.add(
                    { x: 0.1, y: 0.5, z: 0 },
                    { x: 0, y: 0, z: -0.03 },
                  ),
                  rotation: { x: -half, y: 0, z: 0, w: half },
                },
              },
              friction,
            },
            floor("right"),
          ],
        },
      ];
    }
    assert.ok(requireMotionValue(AutoMovieMotionHumanBase.hang(context, { phases, stances: wallStep(1000) }))
        .tracks.length > 0, "a wide cone admits the wall step");
    const error = readMotionFinding(AutoMovieMotionHumanBase.hang(context, { phases, stances: wallStep(0.1) }));
    assert.ok(error.kind === "base" &&
        error.axis === "stances[1].holds[0].friction" &&
        error.feasible?.kind === "range" &&
        error.feasible.minimum !== null &&
        error.feasible.minimum > 0.1, "a narrow cone refuses it on the hold's friction");
  });
});

/**
 * A hang's hold may bear on a frame offset from the floor under a point: an
 * inclined plate above the floor, such as a starting block's face when no block
 * is staged. The plate is read once, at the act's start, its origin the contact
 * point and its +Y the normal the foot presses against.
 *
 * An m-average performer stands at the origin facing +Z. One stance at `on`
 * holds the left foot on a plate 0.3 m ahead of the left ankle and 0.12 m up,
 * tilted 30° back toward the performer, and the right foot on the floor under
 * where it stands.
 *
 * Scenarios:
 *
 * 1. The left foot's contact window bears on the ground from `on` to the end, as
 *    the right foot's does.
 * 2. The left toes reach the plate within 1 cm and its normal within 12°, both at
 *    `on` and at the end. The right toes stay over their floor point.
 * 3. The plate is fixed: the left toes stand at the same place at `on` and at the
 *    end within the same centimetre.
 *
 * @evidence contracts/development/common.md#meaningful-documentation The scenarios name the plate, the windows and the placement bound.
 * @evidence contracts/development/testing.md#behavioral-verification Plans the hang through the public base owner and reads its contact windows and posed toes.
 * @evidence contracts/development/testing.md#independent-expectations The expected places are the plate frame's origin and the floor point, and the windows' shares are the stance instant over the phases' duration.
 */
describe("base hang surface", () => {
  test("A hang's hold may bear on a frame offset from the floor under a point: an inclined plate above the floor, such as a starting block's face when no block is staged", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const context: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
    );
    const phases: IAutoMovieMotionHumanPhases<"start" | "end" | "reach" | "on"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
      phases: [
        { name: "reach", length: 1, event: false },
        { name: "on", length: 0.5, still: true },
      ],
    }));
    const left: IAutoMovieVector3 = context.entry.feet.left.ankle;
    const right: IAutoMovieVector3 = context.entry.feet.right.ankle;
    // A turn about +X by -30 degrees tilts the plate's +Y back toward -Z.
    const half: number = (-30 * Math.PI) / 360;
    const tilt: IAutoMovieQuaternion = {
      x: Math.sin(half),
      y: 0,
      z: 0,
      w: Math.cos(half),
    };
    const plateUnder: IAutoMovieVector3 = { x: left.x, y: 0, z: left.z + 0.3 };
    const plate: IAutoMovieVector3 = { ...plateUnder, y: 0.12 };
    const holds: IAutoMovieMotionHumanBase.IHold[] = [
      {
        effector: { type: "foot", side: "left" },
        target: {
          type: "offset",
          of: { type: "surface", under: plateUnder },
          transform: { position: { x: 0, y: plate.y, z: 0 }, rotation: tilt },
        },
        step: true,
      },
      {
        effector: { type: "foot", side: "right" },
        target: { type: "surface", under: { x: right.x, y: 0, z: right.z } },
      },
    ];
    const base = requireMotionValue(AutoMovieMotionHumanBase.hang(context, {
      phases,
      stances: [{ time: "on", holds }],
    }));
    const plan: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
      phases,
      base,
      parts: [],
    }));
    const read = AutoMovieMotionHumanEvaluator.prepareRead(body, plan);
    const display = AutoMovieMotionHumanPosture.prepareDisplay(body);
    const native = base.tracks.find((track) => track.type === "posture");
    if (native?.type !== "posture") throw new Error("Hang must supply its authored posture");
    // The placed tracks own [0, end). The native posture also defines the
    // terminal stance that follows the final active frame.
    const on: number = phases.time("on");
    const share: number = on / phases.end;
    const windows = (
      part: "leftFoot" | "rightFoot",
    ): IAutoMovieMotionHumanPreparedContact[] =>
      plan.contacts.filter(
        (w: IAutoMovieMotionHumanPreparedContact): boolean => w.part === part,
      );
    assert.ok((["leftFoot", "rightFoot"] as const).every((part) =>
        windows(part).some(
          (w) =>
            w.support.kind === "ground" &&
            Math.abs(w.start - share) <= 1e-9 &&
            w.end === 1,
        ),
      ), "both feet bear on the ground from on to the end");
    const demand = body.poseResolution.prepareBones(["leftToes", "rightToes"]);
    const toes = (time: number, side: "left" | "right"): IAutoMovieRigidTransform => {
      const posture = time === plan.end
        ? native.read(time)
        : read(time, [], undefined, context.entry.posture);
      const bone = demand.map(
        display(posture),
      )[AutoMovieEngineBoneIndex[`${side}Toes`]]!;
      return { position: bone.worldPosition, rotation: bone.worldRotation };
    };
    const floor: IAutoMovieVector3 = { x: right.x, y: 0, z: right.z };
    const normal: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
      tilt,
      { x: 0, y: 1, z: 0 },
    );
    const localUp: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
      AutoMovieEngineQuaternion.inverse(toes(0, "left").rotation),
      { x: 0, y: 1, z: 0 },
    );
    const positions = [on, phases.end - 1 / 120, phases.end].map((t: number) => {
      const raised: IAutoMovieRigidTransform = toes(t, "left");
      const level: IAutoMovieVector3 = toes(t, "right").position;
      return {
        raised: AutoMovieEngineVector3.distance(raised.position, plate),
        level: Math.hypot(level.x - floor.x, level.z - floor.z),
        alignment: AutoMovieEngineVector3.dot(
          normal,
          AutoMovieEngineQuaternion.rotateVector(raised.rotation, localUp),
        ),
      };
    });
    assert.ok(positions.every(
        ({ raised, level, alignment }) =>
          raised <= 0.01 && level <= 0.01 && alignment >= Math.cos(Math.PI / 15),
      ), `the left toes align to the plate and the right stay over the floor point (${JSON.stringify(positions)})`);
    assert.ok(AutoMovieEngineVector3.distance(
        toes(on, "left").position,
        toes(phases.end, "left").position,
      ) <= 0.01, "the plate stays where it was read");
  });
});

/**
 * A standing performer moves the forearm onto a vertical wall 12 mm beyond
 * its entry point while both soles stay planted.
 *
 * Scenarios:
 * 1. The displayed forearm reaches the wall to 5 mm, both soles stay at
 *    their entry points, and the centre of mass projects inside the soles and
 *    forearm contact hull. Sampling the held brace in reverse is repeatable.
 * 2. The keyed part retains the wall's window and opening/closing events,
 *    and the older stance overload still places both feet on the ground.
 * 3. A gap in all contacts, duplicate posture instants and a reversed
 *    contact window report their exact public refusal axes.
 * 4. A hop of 0.18 s declared as a flight leaves the push and lands into the
 *    absorption: between them the root's height is the ballistic arc of
 *    standard gravity to 1 nm, `g T² / 8` above its chord halfway, and its
 *    travel across the floor never leaves the take-off's and the landing's
 *    span. The feet's windows close at the take-off and open at the landing.
 * 5. A level stance admits a planted compression before take-off. A stop
 *    inside the flight, a contact bearing through it, a flight that lands
 *    before it leaves and an undeclared gap are refused on their exact axes.
 */
describe("base keyed support", () => {
  function surface(
    body: IAutoMovieMotionHumanBody,
    frame: IAutoMovieHumanoidSurfaces.IFrame,
  ): (pose: IAutoMoviePose) => IAutoMovieHumanoidSurfaces.IPlaceResult {
    const read = body.poseResolution.prepareBones([frame.bone]);
    const place = AutoMovieEngineKinematics.prepareResolveAutoMovieHumanoidSurfacePlace(
      frame,
    );
    const index = AutoMovieEngineBoneIndex[frame.bone];
    return (pose: IAutoMoviePose) => place(read.map(pose)[index]!);
  }

  function plane(
    position: IAutoMovieVector3,
    normal: IAutoMovieVector3,
  ): IAutoMovieMotionFrameTargetWorld {
    return {
      type: "world",
      transform: {
        position,
        rotation: AutoMovieEngineMath.rotationBetween(UP, normal),
      },
    };
  }

  const UP: IAutoMovieVector3 = { x: 0, y: 1, z: 0 };

  test("A standing performer moves the forearm onto a vertical wall 12 mm beyond its entry point while both soles stay planted", async () => {
    const body = await humanFixtureBody("m-average");
    const context = motionActionContext(body, {});
    const phases: IAutoMovieMotionHumanPhases<"start" | "end" | "brace" | "hold"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
      phases: [
        { name: "brace", length: 1, still: true },
        { name: "hold", length: 1, still: true },
      ],
    }));
    const { regions, sockets } = body.surfaces;
    const left = surface(body, sockets.soleLeft);
    const right = surface(body, sockets.soleRight);
    const forearm = surface(body, regions.forearmLeft);
    const leftEntry = left(context.entry.pose).point;
    const rightEntry = right(context.entry.pose).point;
    const armEntry = forearm(context.entry.pose);
    const wallNormal = AutoMovieEngineVector3.normalize({
      x: -armEntry.normal.x,
      y: 0,
      z: -armEntry.normal.z,
    });
    const wallPoint = AutoMovieEngineVector3.subtract(
      armEntry.point,
      AutoMovieEngineVector3.scale(wallNormal, 0.012),
    );
    const feet: readonly IAutoMovieMotionHumanBase.ISupportContact<
      "start" | "brace" | "hold" | "end"
    >[] = [
      { effector: { type: "foot", side: "left" }, target: plane(leftEntry, UP) },
      { effector: { type: "foot", side: "right" }, target: plane(rightEntry, UP) },
    ];
    const base = requireMotionValue(AutoMovieMotionHumanBase.support(context, {
      phases,
      contacts: [
        ...feet,
        {
          effector: { type: "forearm", side: "left" },
          target: plane(wallPoint, wallNormal),
        },
      ],
      balance: "static",
      ends: "leaning",
    }));
    assert.deepEqual(base.contacts.find((contact) => contact.part === "leftLowerArm"), {
        part: "leftLowerArm",
        region: "forearmLeft",
        kind: "bear",
        start: 0,
        end: 1,
        support: { kind: "ground" },
      }, "forearm contact bears for the full brace");
    assert.deepEqual(base.events.filter(({ name }) => name.startsWith("support3.")), [
        { name: "support3.start", time: 0 },
        { name: "support3.end", time: 2 },
      ], "named contact instants are local seconds");
    assert.deepEqual(base.ends?.kind, "leaning", "authored ending base");

    const plan: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
      phases,
      base,
      parts: [],
    }));
    const read = AutoMovieMotionHumanEvaluator.prepareRead(body, plan);
    const display = AutoMovieMotionHumanPosture.prepareDisplay(body);
    const supports = AutoMovieMotionHumanBalance.prepareSupport(context);
    const centre = AutoMovieMotionHumanBalance.prepareCentre(context);
    const hull = AutoMovieEngineMath.prepareConvexHull2D();
    for (const time of [1.5, 0.25]) {
      const posture = read(time, [], undefined, context.entry.posture);
      const pose = display(posture);
      const arm = forearm(pose);
      assert.ok(vclose(arm.point, wallPoint, 0.005), "forearm meets the vertical wall");
      assert.ok(vclose(left(pose).point, leftEntry, 0.005) &&
        vclose(right(pose).point, rightEntry, 0.005), "both sole points remain planted");
      const polygon = hull([...supports({ posture }).points, wallPoint]);
      assert.ok(AutoMovieEngineMath.preparePointInHull(polygon)(
          centre({ posture }).centre,
        ), "centre of mass lies over the supports");
    }

    const legacy = requireMotionValue(AutoMovieMotionHumanBase.support(context, {
      stances: [
        {
          contacts: [
            { part: "leftFoot", kind: "bear" },
            { part: "rightFoot", kind: "bear" },
          ],
          duration: 0.5,
          event: "stood",
        },
      ],
    }));
    assert.ok((["leftFoot", "rightFoot"] as const).every((part) =>
        legacy.contacts.some((contact) =>
          contact.part === part && contact.support.kind === "ground",
        ),
      ), "legacy stance emits both ground contacts");
    assert.deepEqual(legacy.events.find(({ name }) => name === "stood")?.time, legacy.end, "legacy stance arrives at its own end");

    assert.deepEqual(motionFindingPair(AutoMovieMotionHumanBase.support(context, {
          phases,
          contacts: [{ ...feet[0]!, end: "hold" }],
        })), ["parameter", "contacts"], "missing support interval");
    const preference = { yaw: 0, pitch: 0, roll: 0, lift: 0, joints: {} };
    assert.deepEqual(motionFindingPair(AutoMovieMotionHumanBase.support(context, {
          phases,
          contacts: feet,
          keys: [
            { time: "hold", posture: preference },
            { time: "hold", posture: preference },
          ],
        })), ["parameter", "keys[1].time"], "duplicate instant");
    assert.deepEqual(motionFindingPair(AutoMovieMotionHumanBase.support(context, {
          phases,
          contacts: [{ ...feet[0]!, start: "hold", end: "start" }],
        })), ["parameter", "contacts[0].end"], "reversed contact window");
  });

  test("retains a fitted support stance before a later contact misses", async (): Promise<void> => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const context: IAutoMovieMotionHumanActionContext = motionActionContext(body, {});
    const feet: readonly IAutoMovieMotionHumanSupport.IContact[] = [
      { part: "leftFoot", kind: "bear" },
      { part: "rightFoot", kind: "bear" },
    ];
    const outcome: ReturnType<typeof AutoMovieMotionHumanBase.support> =
      AutoMovieMotionHumanBase.support(context, {
        stances: [
          { contacts: feet, duration: 0.5, event: "settled" },
          {
            contacts: [
              ...feet,
              {
                part: "rightHand",
                kind: "grip",
                target: { kind: "point", frame: "world", at: { x: 0, y: 3, z: 0 } },
              },
            ],
            duration: 0.5,
            event: "gripped",
          },
        ],
      });
    assert.ok(!outcome.success && outcome.value !== null);
    assert.deepEqual(motionFindingPair(outcome), ["reach", "stances"]);
    assert.equal(outcome.value.end, 0.5);
    assert.deepEqual(outcome.value.events, [{ name: "settled", time: 0.5 }]);
    assert.deepEqual(outcome.value.contacts.map(({ part }) => part), ["leftFoot", "rightFoot"]);
  });

  test("reports independent contact findings at their own film seconds", async () => {
    const body = await humanFixtureBody("m-average");
    const context = motionActionContext(body, {}, { offset: 3 });
    const phases: IAutoMovieMotionHumanPhases<"start" | "end" | "brace" | "hold"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
      phases: [
        { name: "brace", length: 1, fixed: true },
        { name: "hold", length: 1, fixed: true },
      ],
    }));
    const target = plane(ZERO, UP);
    const invalid = AutoMovieMotionHumanBase.support(context, {
      phases,
      contacts: [
        { effector: { type: "foot", side: "left" }, target, start: "hold", end: "start" },
        { effector: { type: "foot", side: "right" }, target, start: "hold", lift: -0.01 },
      ],
    });
    assert.equal(invalid.success, false);
    assert.equal(invalid.value, null);
    assert.deepEqual(invalid.errors.map(({ path, location }) => [path, location?.filmTime]), [
      ["contacts[0].end", 3],
      ["contacts[1].lift", 4],
    ], "independent contact findings survive with their own film times");
  });

  test("A standing performer hops 0.18 s on the spot: the root leaves the push on the ballistic arc and sinks into the absorption", async () => {
    const body = await humanFixtureBody("m-average");
    const context = motionActionContext(body, {});
    const phases: IAutoMovieMotionHumanPhases<"start" | "end" | "dip" | "push" | "rise" | "fall" | "absorb" | "recover"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
      phases: [
        { name: "dip", length: 0.3, fixed: true },
        { name: "push", length: 0.2, fixed: true },
        { name: "rise", length: 0.09, fixed: true },
        { name: "fall", length: 0.09, fixed: true },
        { name: "absorb", length: 0.2, fixed: true },
        { name: "recover", length: 0.3, fixed: true },
      ],
    }));
    type Instant = "start" | "dip" | "push" | "rise" | "fall" | "absorb" | "recover" | "end";
    const { sockets } = body.surfaces;
    const leftEntry = surface(body, sockets.soleLeft)(context.entry.pose).point;
    const rightEntry = surface(body, sockets.soleRight)(context.entry.pose).point;
    const feet = (start: Instant, end: Instant): IAutoMovieMotionHumanBase.ISupportContact<Instant>[] => [
      { effector: { type: "foot", side: "left" }, target: plane(leftEntry, UP), start, end },
      { effector: { type: "foot", side: "right" }, target: plane(rightEntry, UP), start, end },
    ];
    const upright: IAutoMovieMotionHumanExerciseKey.IKey = { yaw: 0, pitch: 0, roll: 0, lift: 0, joints: {} };
    const crouch: IAutoMovieMotionHumanExerciseKey.IKey = {
      yaw: 0, pitch: 20, roll: 0, lift: 0,
      joints: {
        leftUpperLeg: [60, 0, 0], rightUpperLeg: [60, 0, 0],
        leftLowerLeg: [90, 0, 0], rightLowerLeg: [90, 0, 0],
        leftFoot: [30, 0, 0], rightFoot: [30, 0, 0],
      },
    };
    const tucked: IAutoMovieMotionHumanExerciseKey.IKey = {
      ...upright,
      joints: {
        leftUpperLeg: [20, 0, 0], rightUpperLeg: [20, 0, 0],
        leftLowerLeg: [30, 0, 0], rightLowerLeg: [30, 0, 0],
      },
    };
    const hop: IAutoMovieMotionHumanBase.ISupport<Instant> = {
      phases,
      contacts: [...feet("start", "rise"), ...feet("absorb", "end")],
      keys: [
        { time: "push", posture: crouch },
        { time: "rise", posture: upright },
        { time: "fall", posture: tucked },
        { time: "absorb", posture: upright },
        { time: "recover", posture: crouch },
        { time: "end", posture: upright },
      ],
      flights: [{ start: "rise", end: "absorb" }],
      balance: "free",
    };
    const base = requireMotionValue(AutoMovieMotionHumanBase.support(context, hop));
    const leaves = phases.time("rise");
    const lands = phases.time("absorb");
    assert.deepEqual(
      base.events.filter(({ name }) => name === "support1.end" || name === "support3.start"),
      [{ name: "support1.end", time: leaves }, { name: "support3.start", time: lands }],
      "the feet leave at the take-off and bear again from the landing",
    );
    const plan: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, { phases, base, parts: [] }));
    const read = AutoMovieMotionHumanEvaluator.prepareRead(body, plan);
    const root = (time: number): IAutoMovieVector3 =>
      read(time, [], undefined, context.entry.posture).root;
    const from = root(leaves);
    const to = root(lands);
    const T = lands - leaves;
    const g = AutoMovieEngineGravity.STANDARD;
    const arc = (tau: number): number => from.y + ((to.y - from.y) * tau) / T + (g / 2) * tau * (T - tau);
    for (let i = 1; i < 8; ++i) {
      const tau = (T * i) / 8;
      const at = root(leaves + tau);
      assert.ok(nclose(at.y, arc(tau), 1e-9), `the root flies the ballistic arc at ${tau.toFixed(4)} s (${at.y} against ${arc(tau)})`);
      for (const axis of ["x", "z"] as const)
        assert.ok(
          Math.min(from[axis], to[axis]) - 1e-12 <= at[axis] &&
          at[axis] <= Math.max(from[axis], to[axis]) + 1e-12,
          `the root's ${axis} stays between its take-off and landing at ${tau.toFixed(4)} s`,
        );
    }
    assert.ok(nclose(root(leaves + T / 2).y - (from.y + to.y) / 2, (g * T * T) / 8, 1e-9), "the hop apexes g T² / 8 above its chord");
    assert.ok(root(phases.time("push")).y < from.y && root(phases.time("recover")).y < to.y, "the push rises into the take-off and the absorption sinks from the landing");

    const levelPush: IAutoMovieMotionHumanPreparedPart =
      requireMotionValue(AutoMovieMotionHumanBase.support(context, {
        ...hop,
        keys: hop.keys!.map((key) =>
          key.time === "push" ? { ...key, posture: upright } : key,
        ),
      }));
    const levelPlan: IAutoMovieMotionHumanPrepared =
      requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, { phases, base: levelPush, parts: [] }));
    const levelRead: ReturnType<typeof AutoMovieMotionHumanEvaluator.prepareRead> =
      AutoMovieMotionHumanEvaluator.prepareRead(body, levelPlan);
    const levelRoot = (time: number): IAutoMovieVector3 =>
      levelRead(time, [], undefined, context.entry.posture).root;
    const push: number = phases.time("push");
    const bottom: number = push + (leaves - push) / 2;
    const launch: number = (levelRoot(lands).y - levelRoot(leaves).y) / T + g * T / 2;
    assert.ok(
      nclose(levelRoot(bottom).y, levelRoot(leaves).y - launch * (leaves - bottom) / 2, 1e-9),
      "a level key leaves a planted push whose depth comes from the ballistic launch rate",
    );
    assert.deepEqual(motionFindingPair(AutoMovieMotionHumanBase.support(context, {
          ...hop,
          keys: hop.keys!.map((key) => key.time === "fall" ? { ...key, stop: true } : key),
        })), ["parameter", "keys[2].stop"], "a body in flight cannot come to rest");
    assert.deepEqual(motionFindingPair(AutoMovieMotionHumanBase.support(context, { ...hop, contacts: feet("start", "end") })), ["parameter", "flights[0]"], "a contact bearing through the flight");
    assert.deepEqual(motionFindingPair(AutoMovieMotionHumanBase.support(context, { ...hop, flights: [{ start: "absorb", end: "rise" }] })), ["parameter", "flights[0]"], "a flight that lands before it takes off");
    assert.deepEqual(motionFindingPair(AutoMovieMotionHumanBase.support(context, { ...hop, flights: [] })), ["parameter", "contacts"], "an undeclared gap in the supports");
  });
});

/**
 * Verify authored knee landings and the native descent measure.
 *
 * Scenarios:
 * 1. A left-leading half kneel touches at 1.25 s and holds through settling.
 * 2. A right-leading two-knee descent touches in order at 1.25 and 2.1 s.
 * 3. A second knee needs a distinct landing. Unsupported floor hands refuse.
 */
describe("base kneel", () => {
  test("Verify authored knee landings and the native descent measure", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const context: IAutoMovieMotionHumanActionContext = {
      ...motionActionContext(body, {}),
      settled: true,
    };
    const phases: IAutoMovieMotionHumanPhases<"start" | "end" | "approach" | "first" | "last"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
      phases: [
        { name: "approach", length: 1.25, fixed: true, event: false },
        { name: "first", length: 0.85, fixed: true, event: false },
        { name: "last", length: 0.5, fixed: true, event: false },
      ],
    }));
    const times = { contact: "first", settled: "last" } as const;
    for (const knees of ["one", "both"] as const) {
      const lead = knees === "one" ? "left" : "right";
      const motion: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
        phases,
        base: requireMotionValue(AutoMovieMotionHumanBase.kneelDown(context, {
          phases,
          times,
          knees,
          lead,
        })),
        parts: [],
      }));
      assert.equal(motion.ends?.kind, "kneeling");
      assert.equal(
        motion.events.find(({ name }) => name === "kneeContact")?.time,
        1.25,
      );
      const bearing: readonly IAutoMovieMotionHumanPreparedContact[] =
        motion.contacts.filter(
          ({ part, kind }) => kind === "bear" && part.endsWith("LowerLeg"),
        );
      contact(`${lead}LowerLeg`, 1.25);
      if (knees === "both") {
        assert.ok(
          nclose(
            motion.events.find(({ name }) => name === "secondKnee")!.time,
            2.1,
          ),
        );
        contact("leftLowerLeg", 2.1);
      } else {
        assert.ok(bearing.every(({ part }) => part === "leftLowerLeg"));
        assert.ok(motion.events.every(({ name }) => name !== "secondKnee"));
      }

      function contact(part: "leftLowerLeg" | "rightLowerLeg", time: number): void {
        const window = bearing.find((item) => item.part === part);
        assert.ok(window?.material);
        assert.ok(nclose(window.start * motion.end, time));
        assert.equal(window.end, 1);
        assert.equal(window.support.kind, "ground");
        assert.ok(
          Math.abs(window.material.clearance) <= AutoMovieEngineFilmTolerance.SITE,
        );
      }
    }

    const one: IAutoMovieMotionHumanBase.IKneelMeasure =
      requireMotionValue(AutoMovieMotionHumanBase.measureKneel(context, { knees: "one" }));
    const both: IAutoMovieMotionHumanBase.IKneelMeasure =
      requireMotionValue(AutoMovieMotionHumanBase.measureKneel(context, { knees: "both" }));
    assert.ok(one.descent > 0 && both.descent > one.descent);
    assert.ok(nclose(both.descent * both.contact, one.descent));
    assert.equal(one.contact, 1);
    assert.equal(both.second, 1);

    const blocked = readMotionFinding(AutoMovieMotionHumanBase.kneelDown(context, {
        phases,
        times: { ...times, settled: "first" },
        knees: "both",
      }));
    assert.equal(blocked?.kind, "parameter");
    assert.equal(blocked?.axis, "times");
    const floor = readMotionFinding(AutoMovieMotionHumanBase.kneelDown(context, {
        phases,
        times,
        knees: "one",
        hands: "floor",
      }));
    assert.equal(floor?.kind, "affordance");
    assert.equal(floor?.axis, "hands");
  });
});

/**
 * Verify an independently authored floor palm on a two-knee descent.
 *
 * Scenarios:
 * 1. Land both knees, then hinge and land one palm on its finite floor face.
 * 2. The displayed palm keeps its material place and attitude through the hold.
 * 3. An early arrival, point-only or raised site, and unsupported half kneel refuse.
 *
 * @evidence contracts/development/testing.md#behavioral-verification The in-memory stage drives public Base, Authoring and displayed pose readers.
 * @evidence contracts/development/testing.md#independent-expectations The named world face, authored times and independently displayed supports bound the event order, pad contact and retained plants.
 */
describe("base kneel floor palm", () => {
  test("Verify an independently authored floor palm on a two-knee descent", async () => {
    const body = await humanFixtureBody("m-average");
    // The pad sits forward and just inside the right knee's sagittal line.
    const point: IAutoMovieVector3 = { x: -0.065, y: 0, z: 0.16 };
    const rotation = AutoMovieEngineQuaternion.identity();
    const up: IAutoMovieVector3 = { x: 0, y: 1, z: 0 };
    const floor: IAutoMovieMotionHumanProp = {
      subject: "floorPad",
      fixed: true,
      frame: { position: { x: 0, y: 0, z: 0 }, rotation },
      points: { palm: { point, normal: up } },
      affordances: [
        {
          id: "palm",
          kind: "surface",
          extent: null,
          width: 0.22,
          depth: 0.22,
          frame: AutoMovieEngineTransform.of(point, rotation),
        },
      ],
    };
    const context: IAutoMovieMotionHumanActionContext = onStage(floor);
    const phases: IAutoMovieMotionHumanPhases<"start" | "end" | "approach" | "first" | "second" | "palm"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
      phases: [
        { name: "approach", length: 1.25, fixed: true, event: false },
        { name: "first", length: 0.85, fixed: true, event: false },
        { name: "second", length: 0.9, fixed: true, event: false },
        { name: "palm", length: 0.75, fixed: true, event: false },
      ],
    }));
    const times = { contact: "first", settled: "second" } as const;
    const palm = {
      side: "right",
      prop: floor.subject,
      site: "palm",
      arrival: "palm",
    } as const;
    const options = {
      phases,
      times,
      knees: "both",
      hands: "floor",
      palm,
    } as const;
    const motion: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
      phases,
      base: requireMotionValue(AutoMovieMotionHumanBase.kneelDown(context, options)),
      parts: [],
    }));
    const knee: number = phases.time("second");
    const arrival: number = phases.time("palm");
    for (const [name, time] of [
      ["kneeContact", phases.time("first")],
      ["secondKnee", knee],
      ["palmContact", arrival],
    ] as const)
      assert.ok(nclose(motion.events.find((event) => event.name === name)!.time, time));

    const window = motion.contacts.find(
      ({ part, kind }) => part === "rightHand" && kind === "bear",
    );
    assert.ok(window?.material);
    assert.ok(nclose(window.start * motion.end, arrival));
    assert.equal(window.end, 1);
    assert.deepEqual(window.support, {
      kind: "prop",
      subject: floor.subject,
      point: "palm",
      carries: false,
    });
    const { SITE, SITE_ATTITUDE, RIGID, SLIP } = AutoMovieEngineFilmTolerance;
    assert.ok(
      window.material.clearance >= -RIGID && window.material.clearance <= SITE,
    );
    for (const part of ["leftLowerLeg", "rightLowerLeg", "leftFoot", "rightFoot"] as const)
      assert.ok(motion.contacts.some((item) =>
        item.part === part && item.support.kind === "ground" &&
        item.start <= knee / motion.end && item.end === 1,
      ), `${part} retains its ground window`);

    const read = AutoMovieMotionHumanEvaluator.prepareRead(body, motion);
    const show = AutoMovieMotionHumanPosture.prepareDisplay(
      body,
      context.entry.pose,
    );
    const hand = AutoMovieMotionHumanHandFrame.prepareOfPose(
      body,
      "right",
      "palm",
      "flat",
    );
    const at = (t: number): IAutoMovieMotionHumanPosture => read(
      t,
      [],
      undefined,
      context.entry.posture,
    );
    const first = at(knee);
    const firstPose = show(first);
    assert.ok(hand(firstPose).point.y > SITE);
    assert.ok(
      vclose(hand(firstPose).point, hand(show(at(knee - 1e-6))).point, SLIP),
    );
    const support = body.poseResolution.prepareBones([
      "leftLowerLeg",
      "rightLowerLeg",
      "leftFoot",
      "rightFoot",
    ]);
    const reference = support.map(firstPose);
    const land = hand(show(at(arrival)));
    for (const t of [
      (knee + arrival) / 2,
      motion.end - 0.01,
      arrival,
      arrival + 0.2,
    ]) {
      const posture = at(t);
      const pose = show(posture);
      const bones = support.map(pose);
      for (const bone of [
        "leftLowerLeg",
        "rightLowerLeg",
        "leftFoot",
        "rightFoot",
      ] as const) {
        const index: number = AutoMovieEngineBoneIndex[bone];
        assert.ok(
          vclose(
            bones[index]!.worldPosition,
            reference[index]!.worldPosition,
            SLIP,
          ),
          `${bone} at ${t}`,
        );
        assert.ok(
          AutoMovieEngineQuaternion.angle(bones[index]!.worldRotation, reference[index]!.worldRotation) <= SITE_ATTITUDE * Math.PI / 180,
        );
      }
      if (t < arrival) {
        assert.ok(hand(pose).point.y > land.point.y + SITE);
        continue;
      }
      assert.ok(posture.pitch > first.pitch);
      const drawn = hand(pose);
      assert.ok(vclose(drawn.point, land.point, SLIP));
      assert.ok(
        Math.hypot(drawn.point.x - point.x, drawn.point.z - point.z) <= SITE,
      );
      assert.ok(
        AutoMovieEngineVector3.dot(drawn.normal, up) <= -Math.cos(SITE_ATTITUDE * Math.PI / 180),
      );
    }

    refuse(
      context,
      { ...options, palm: { ...palm, arrival: "second" } },
      "parameter",
      "palm.arrival",
    );
    refuse(context, { ...options, knees: "one" }, "affordance", "hands");
    const site = floor.affordances![0]!;
    refuse(
      onStage({ ...floor, affordances: [{ ...site, width: 0, depth: 0 }] }),
      options,
      "affordance",
      "palm.site",
    );
    refuse(
      onStage({
        ...floor,
        affordances: [
          {
            ...site,
            frame: AutoMovieEngineTransform.of({ ...point, y: 0.04 }, rotation),
          },
        ],
      }),
      options,
      "affordance",
      "palm.site",
    );

    function onStage(fixture: IAutoMovieMotionHumanProp): IAutoMovieMotionHumanActionContext {
      const entry = motionActionContext(body, {}, { props: [fixture] });
      return {
        ...entry,
        settled: true,
        prop: (subject) => ({ ...entry.prop(subject), restsThrough: () => true }),
      };
    }

    function refuse(
      entry: IAutoMovieMotionHumanActionContext,
      props: IAutoMovieMotionHumanBase.IKneelDown<"approach" | "first" | "second" | "palm" | "start" | "end">,
      kind: string,
      axis: string,
    ): void {
      const refusal = readMotionFinding(AutoMovieMotionHumanBase.kneelDown(entry, props));
      assert.equal(refusal?.kind, kind);
      assert.equal(refusal?.axis, axis);
    }
  });
});

/**
 * Verify a half-kneel rise from the displayed entry before and after a dwell.
 *
 * Scenarios:
 * 1. An entered left knee bears through the authored release, then both feet
 *    stand by the authored settling instant.
 * 2. A kneeling dwell keeps the pose and bearings and can lead into the rise.
 * 3. The standing entry, wrong knee, missing knee bearing, shifted pose,
 *    moving entry and moving carrier refuse.
 *
 * @evidence contracts/development/common.md#meaningful-documentation The cases name the knee release, retained supports and refused entries.
 * @evidence contracts/development/testing.md#behavioral-verification Prepare the descent, dwell and rise with the public base and authoring commands and observe displayed poses with the evaluator.
 * @evidence contracts/development/testing.md#independent-expectations Compare release and settlement to the authored clock, the opening to the displayed entry and the exit to the original standing pose within film tolerance.
 */
describe("base kneel rise", () => {
  function descend(context: IAutoMovieMotionHumanActionContext): IAutoMovieMotionHumanPrepared {
    const phases: IAutoMovieMotionHumanPhases<"start" | "end" | "approach" | "landed"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
      phases: [
        { name: "approach", length: 1.75, fixed: true, event: false },
        { name: "landed", length: 0.5, fixed: true, event: false },
      ],
    }));
    return requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
      phases,
      base: requireMotionValue(AutoMovieMotionHumanBase.kneelDown(context, {
        phases,
        times: { contact: "landed", settled: "landed" },
        knees: "one",
        lead: "left",
      })),
      parts: [],
    }));
  }

  function dwell(context: IAutoMovieMotionHumanActionContext): IAutoMovieMotionHumanPrepared {
    const phases: IAutoMovieMotionHumanPhases<"start" | "end" | "dwell"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
      phases: [{ name: "dwell", length: 0.75, fixed: true, event: false }],
    }));
    return requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
      phases,
      base: requireMotionValue(AutoMovieMotionHumanBase.kneel(context, { phases })),
      parts: [],
    }));
  }

  function rise(context: IAutoMovieMotionHumanActionContext): IAutoMovieMotionHumanPrepared {
    const props = riseProps(context);
    return requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
      phases: props.phases,
      base: requireMotionValue(AutoMovieMotionHumanBase.kneelDown(context, props)),
      parts: [],
    }));
  }

  function riseProps(
    context: IAutoMovieMotionHumanActionContext,
  ): IAutoMovieMotionHumanBase.IKneelDown<"hold" | "release" | "stood"> {
    return {
      phases: requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
        phases: [
          { name: "hold", length: 0.5, fixed: true, event: false },
          { name: "release", length: 1.75, fixed: true, event: false },
          { name: "stood", length: 0.5, fixed: true, event: false },
        ],
      })),
      times: { contact: "release", settled: "stood" },
      knees: "one",
      lead: "left",
      rise: true,
    };
  }

  test("Verify a half-kneel rise from the displayed entry before and after a dwell", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const subject: string = "actor";
    const take: AutoMovieMotionHumanPerformance = new AutoMovieMotionHumanPerformance({
      seed: "half-kneel-rise",
      performers: [{
        subject, body, at: { x: 1, y: 0, z: 2 }, yaw: 32,
        proficiency: { type: "level", level: "trained" },
      }],
      composition: AutoMovieMotionHumanChain.subject(subject)
        .play({ name: "halfKneelDescent", params: {}, template: descend })
        .play({ name: "kneelingDwell", params: {}, template: dwell })
        .play({ name: "halfKneelRise", params: {}, template: rise }).node,
    });
    const [descent, held, ascent] = take.segments(subject);
    assert.ok(descent && held && ascent);
    const standing: IAutoMovieMotionHumanActionContext = descent.context;
    const kneeling: IAutoMovieMotionHumanActionContext = held.context;
    const dwelled: IAutoMovieMotionHumanActionContext = ascent.context;
    assert.equal(dwelled.entry.from?.name, "kneelingDwell");

    const display = AutoMovieMotionHumanPosture.prepareDisplay(body);
    const landmarks = ["hips", "leftLowerLeg", "leftFoot", "rightFoot"] as const;
    const bones = body.poseResolution.prepareBones(landmarks);
    const stance: IAutoMovieResolvedBones = bones.map(standing.entry.pose);
    const { from: _previous, ...staged } = dwelled.entry;
    const noPredecessor: IAutoMovieMotionHumanActionContext = {
      ...dwelled,
      entry: staged,
    };
    checkRise(dwelled, ascent.motion);
    checkRise(kneeling, rise(kneeling));
    checkRise(noPredecessor, rise(noPredecessor));

    const props = riseProps(dwelled);
    const wrongBase = readMotionFinding(AutoMovieMotionHumanBase.kneelDown(standing, props));
    assert.equal(wrongBase?.kind, "base");
    assert.equal(wrongBase?.axis, "base");
    const root = dwelled.entry.pose.root;
    assert.ok(root);
    for (const prepare of [
      () =>
        AutoMovieMotionHumanBase.kneelDown(kneeling, { ...props, lead: "right" }),
      () =>
        AutoMovieMotionHumanBase.kneelDown(dwelled, { ...props, lead: "right" }),
      () =>
        AutoMovieMotionHumanBase.kneelDown(
          {
            ...dwelled,
            entry: {
              ...dwelled.entry,
              supports: dwelled.entry.supports.filter(
                ({ kind }) => kind === "plant",
              ),
            },
          },
          props,
        ),
      () =>
        AutoMovieMotionHumanBase.kneelDown(
          {
            ...dwelled,
            entry: {
              ...dwelled.entry,
              velocity: {
                ...dwelled.entry.velocity,
                linear: { x: 1, y: 0, z: 0 },
              },
            },
          },
          props,
        ),
      () =>
        AutoMovieMotionHumanBase.kneelDown(
          {
            ...dwelled,
            entry: {
              ...dwelled.entry,
              pose: {
                ...dwelled.entry.pose,
                root: {
                  ...root,
                  translation: {
                    ...root.translation,
                    x: root.translation.x + 0.02,
                  },
                },
              },
            },
          },
          props,
        ),
      () =>
        AutoMovieMotionHumanBase.kneelDown(
          {
            ...kneeling,
            carrier: {
              name: "moving-deck",
              support: { kind: "prop", subject: "deck" },
              posture: () => kneeling.entry.posture,
              frame: () => {
                throw new Error("refuse before reading the carrier");
              },
            },
          },
          props,
        ),
    ]) {
      const refusal = readMotionFinding(prepare());
      assert.equal(refusal?.kind, "affordance");
      assert.equal(refusal?.axis, "rise");
    }

    function checkRise(
      context: IAutoMovieMotionHumanActionContext,
      motion: IAutoMovieMotionHumanPrepared,
    ): void {
      assert.equal(motion.ends?.kind, "standing");
      assert.equal(
        motion.events.find(({ name }) => name === "kneeOff")?.time,
        0.5,
      );
      assert.equal(
        motion.events.find(({ name }) => name === "settled")?.time,
        2.25,
      );
      const bearing: IAutoMovieMotionHumanPreparedContact | undefined =
        motion.contacts.find(
          ({ part, kind }) => part === "leftLowerLeg" && kind === "bear",
        );
      assert.ok(bearing?.material);
      assert.equal(bearing.start, 0);
      assert.ok(nclose(bearing.end * motion.end, 0.5));
      assert.equal(bearing.support.kind, "ground");
      for (const part of ["leftFoot", "rightFoot"] as const)
        assert.ok(motion.contacts.some((window) =>
          window.part === part && window.kind === "plant" &&
          window.start * motion.end <= 2.25 && window.end === 1));

      const read = AutoMovieMotionHumanEvaluator.prepareRead(body, motion);
      const opening: IAutoMovieResolvedBones = bones.map(context.entry.pose);
      const contact: IAutoMovieResolvedBones = bones.map(display(read(0.5, [])));
      const middle: IAutoMovieResolvedBones = bones.map(display(read(1.5, [])));
      const closing: IAutoMovieResolvedBones = bones.map(display(read(2.25, [])));
      for (const bone of landmarks) {
        const i: number = AutoMovieEngineBoneIndex[bone];
        assert.ok(AutoMovieEngineVector3.distance(contact[i]!.worldPosition, opening[i]!.worldPosition) <=
          AutoMovieEngineFilmTolerance.SITE);
        assert.ok(AutoMovieEngineVector3.distance(closing[i]!.worldPosition, stance[i]!.worldPosition) <=
          AutoMovieEngineFilmTolerance.SITE);
      }
      assert.ok(middle[AutoMovieEngineBoneIndex.hips]!.worldPosition.y >
        opening[AutoMovieEngineBoneIndex.hips]!.worldPosition.y);
      assert.ok(middle[AutoMovieEngineBoneIndex.leftLowerLeg]!.worldPosition.y >
        opening[AutoMovieEngineBoneIndex.leftLowerLeg]!.worldPosition.y);
    }
  });
});

/**
 * The floor transition carries a standing body down through its route's floor
 * postures onto the floor and declares the base it ends on.
 *
 * On a trained m-average performer standing at the origin, over phases
 * `getDown` 1.2 s, `seatContact` 1.2 s, the position (0 s) and `settled`
 * 0.5 s:
 *
 * 1. Sitting then lying back (`sit`, `supine`): the base lasts the phases, ends
 *    lying, and from the arrival on the lowest displayed collider lies on the
 *    floor (y = 0).
 * 2. Sitting with the legs long (`sit`, `sitLong`) ends seated.
 * 3. An empty route and one that ends in a posture on the way (`kneel`) are
 *    refused on `route`.
 * 4. The plan's postures read forward and shuffled are identical.
 *
 * @evidence contracts/development/common.md#meaningful-documentation The scenarios name the route, the floor rest, the ending base, the refusals and the read order.
 * @evidence contracts/development/testing.md#behavioral-verification Builds the base through the owner and reads its duration, base, displayed colliders and refusals.
 * @evidence contracts/development/testing.md#independent-expectations The duration is the phases' sum, the floor is y = 0 measured on the posed colliders, and the ending base follows from the last posture's kind.
 */
describe("base lie down", () => {
  test("The floor transition carries a standing body down through its route's floor postures onto the floor and declares the base it ends on", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const context: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
    );
    function phased(last: string): IAutoMovieMotionHumanPhases<string> {
      return requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
        phases: [
          { name: "getDown", length: 1.2 },
          { name: "seatContact", length: 1.2 },
          { name: last, length: 0 },
          { name: "settled", length: 0.5, still: true },
        ],
      }));
    }
    function lain(
      last: IAutoMovieMotionHumanBase.FloorPosture,
    ) {
      const phases: IAutoMovieMotionHumanPhases<string> = phased(last);
      const base: IAutoMovieMotionHumanPreparedPart = requireMotionValue(AutoMovieMotionHumanBase.lieDown(context, {
        phases,
        start: "getDown",
        route: [
          { posture: "sit", time: "seatContact" },
          { posture: last, time: last },
        ],
      }));
      return {
        phases,
        motion: requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
          phases,
          base,
          parts: [],
        })),
      };
    }
    const { phases, motion: supine } = lain("supine");
    const read = AutoMovieMotionHumanEvaluator.prepareRead(body, supine);
    const native = supine.tracks.find((track) => track.type === "posture");
    if (native?.type !== "posture") throw new Error("Lie-down must supply its terminal posture");
    const posture = (time: number) => time === supine.end
      ? native.read(time)
      : read(time, [], undefined, context.entry.posture);
    const display = AutoMovieMotionHumanPosture.prepareDisplay(body);
    const lowest = prepareHumanCollidersLowest(body);
    assert.ok(nclose(supine.end, phases.end, 1e-12) &&
        supine.ends?.kind === "lying", "the base lasts the phases and ends lying");
    for (const time of [
      phases.time("supine"),
      phases.end - 1 / 120,
      phases.end,
    ]) {
      const height = lowest(
        body.poseResolution.resolveMap(display(posture(time))),
      );
      assert.ok(nclose(height, 0, 1e-6), `the lowest collider lies on the floor at ${time} s, height ${height} m`);
    }
    assert.deepEqual(lain("sitLong").motion.ends?.kind, "seated", "sitting with the legs long ends seated");

    function refused(result: ReturnType<typeof AutoMovieMotionHumanBase.lieDown>): boolean {
      const finding: IAutoMovieMotionError = readMotionFinding(result);
      return finding.kind === "parameter" && finding.axis === "route";
    }
    assert.ok(refused(
        AutoMovieMotionHumanBase.lieDown(context, {
          phases,
          start: "getDown",
          route: [],
        }),
      ) &&
        refused(
          AutoMovieMotionHumanBase.lieDown(context, {
            phases: phased("kneeContact"),
            start: "getDown",
            route: [
              { posture: "sit", time: "seatContact" },
              { posture: "kneel", time: "kneeContact" },
            ],
          }),
        ), "an empty route and one ending on the way are refused");

    const seconds: number[] = Array.from(
      { length: 8 },
      (_: unknown, i: number): number => (supine.end * i) / 7,
    );
    const forward: string[] = seconds.map((s: number): string =>
      JSON.stringify(posture(s)),
    );
    const shuffled: string[] = new Array<string>(seconds.length);
    for (let i: number = 0; i < seconds.length; ++i) {
      const j: number = (i * 3) % seconds.length;
      shuffled[j] = JSON.stringify(posture(seconds[j]!));
    }
    assert.deepEqual(shuffled, forward, "postures read in any order agree");
  });
});

/**
 * A log roll travels on the floor and ends on the intended side.
 *
 * Scenarios:
 * 1. A left half turn crosses the ellipse's half perimeter and ends prone.
 * 2. A rightward destination snaps to the nearest supine finish.
 * 3. A standing entry and a fractional half-turn count are refused.
 */
describe("base log roll", () => {
  test("A log roll travels on the floor and ends on the intended side", async () => {
    const body = await humanFixtureBody("m-average");
    const origin = { x: 0, y: 0, z: 0 };
    const standing = motionActionContext(body, {});
    const supine: IAutoMovieMotionHumanPosture = {
      ...standing.entry.posture,
      ...AutoMovieMotionHumanPose.lying({ yaw: 0, turn: 0 }),
      root: origin,
      limbs: {},
      joints: {},
    };
    const height: number = requireMotionValue(AutoMovieMotionHumanPose.prepareRest(standing, {
      support: { type: "surface", under: origin },
    }))(supine);
    const context = motionActionContext(
      body,
      {},
      {
        posture: { ...supine, root: { ...origin, y: height } },
        base: { kind: "lying" },
        supports: [{ part: "back", kind: "lie", support: { kind: "ground" } }],
      },
    );
    const display = AutoMovieMotionHumanPosture.prepareDisplay(body);
    const lowest = prepareHumanCollidersLowest(body);
    const entryPelvis = body.poseResolution.resolveMap(context.entry.pose)[
      AutoMovieEngineBoneIndex.hips
    ]!.worldPosition;
    const tolerance = AutoMovieEngineFilmTolerance.RIGID;

    // Integrate the true elliptical arc independently of the perimeter approximation.
    const a = body.measure.chestBreadth / 2;
    const b = body.measure.chestDepth / 2;
    const spacing = Math.PI / 128;
    let halfArc = 0;
    for (let i = 0; i < 128; ++i) {
      const t = (i + 0.5) * spacing;
      halfArc += spacing * Math.hypot(a * Math.sin(t), b * Math.cos(t));
    }
    const counted: IAutoMovieMotionHumanLogRoll = {
      type: "halfTurns",
      toward: "left",
      halfTurns: 1,
    };
    check(counted, halfArc, -1);
    check(
      {
        type: "to",
        toward: "right",
        to: { ...origin, x: entryPelvis.x - 1.25 * halfArc },
        end: "supine",
      },
      -2 * halfArc,
      1,
    );
    assert.equal(
      readMotionFinding(AutoMovieMotionHumanBase.prepareLogRoll(standing, counted)).kind,
      "base",
    );
    assert.equal(
      readMotionFinding(AutoMovieMotionHumanBase.prepareLogRoll(context, {
        ...counted,
        halfTurns: 1.5,
      })).axis,
      "halfTurns",
    );

    function check(
      props: IAutoMovieMotionHumanLogRoll,
      travel: number,
      faceUp: number,
    ): void {
      const { phases, base, part }: IAutoMovieMotionHumanLogRoll.IPrepared = requireMotionValue(AutoMovieMotionHumanBase.prepareLogRoll(
        context,
        props,
      ));
      const motion: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
        phases,
        base,
        parts: [part],
        decisive: "rolled",
      }));
      assert.equal(motion.ends?.kind, "lying");
      assert.deepEqual(
        motion.events.map(({ name }) => name),
        ["rolling", "rolled", "settled"],
      );
      const read = AutoMovieMotionHumanEvaluator.prepareRead(body, motion);
      const sample = (time: number) =>
        display(read(time, [], undefined, context.entry.posture));
      const last = phases.end - 1e-6;
      const end = sample(last);
      const bones = body.poseResolution.resolveMap(end);
      const pelvis = bones[AutoMovieEngineBoneIndex.hips]!.worldPosition;
      const outward = AutoMovieEngineQuaternion.rotateVector(end.root!.rotation, {
        x: 0,
        y: 0,
        z: 1,
      });
      let clearance = 0;
      for (let i = 0; i <= 20; ++i) {
        const shown = sample((last * i) / 20);
        clearance = Math.max(
          clearance,
          Math.abs(lowest(body.poseResolution.resolveMap(shown))),
        );
      }
      const along = pelvis.x - entryPelvis.x;
      const across = pelvis.z - entryPelvis.z;
      assert.ok(
        Math.abs(along - travel) <= tolerance &&
          Math.abs(across) <= tolerance &&
          faceUp * outward.y > 0.99 &&
          clearance <= tolerance,
        `expected travel ${travel} m toward ${props.toward}, got ${along} m along and ${across} m across, with ${clearance} m floor error and chest facing ${outward.y} up`,
      );
      assert.deepEqual(sample(last), end);
    }
  });
});

/**
 * Verify the hand target, body depth and phase placement of Base.lower.
 *
 * Scenarios:
 * 1. The automatic floor reach lowers the hips into a squat.
 * 2. A knee-high point is reached by stooping, with both feet bearing.
 * 3. The body holds outside the declared interval and refuses a reaching-hand brace.
 *
 */
describe("base lower", () => {
  /** Express the authored location as an upright world frame. */
  function goal(position: IAutoMovieVector3): IAutoMovieMotionFrameTargetWorld {
    return {
      type: "world",
      transform: { position, rotation: { x: 0, y: 0, z: 0, w: 1 } },
    };
  }

  test("Verify the hand target, body depth and phase placement of Base.lower", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const context: IAutoMovieMotionHumanActionContext = {
      ...motionActionContext(body, {}),
      settled: true,
    };
    const phases: IAutoMovieMotionHumanPhases<"start" | "end" | "before" | "down" | "up" | "after"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
      phases: [
        { name: "before", length: 0.25, fixed: true, event: false },
        { name: "down", length: 1.55, fixed: true, event: false },
        { name: "up", length: 1.35, fixed: true, event: false },
        { name: "after", length: 0.3, fixed: true, event: false },
      ],
    }));
    const times = { start: "down", deepest: "up", end: "after" } as const;
    const shoulder: IAutoMovieVector3 = body.rest[AutoMovieEngineBoneIndex.rightUpperArm]!;
    const foot: IAutoMovieVector3 = body.rest[AutoMovieEngineBoneIndex.rightFoot]!;
    const point: IAutoMovieVector3 = {
      x: shoulder.x,
      y: 0,
      z: foot.z + body.measure.footLength,
    };
    const low: IAutoMovieMotionHumanPosture = lower(point);
    const high: IAutoMovieMotionHumanPosture = lower({
      ...point,
      y: body.measure.ankleHeight + body.measure.shank,
    });
    assert.ok(low.root.y + 0.15 * body.measure.shank < high.root.y);

    const refused: IAutoMovieMotionError = readMotionFinding(
      AutoMovieMotionHumanBase.lower(context, {
        phases,
        times,
        goal: goal(point),
        hand: "right",
        brace: "right",
      }),
    );
    assert.equal(refused.kind, "parameter");
    assert.equal(refused.axis, "brace");

    function lower(position: IAutoMovieVector3): IAutoMovieMotionHumanPosture {
      const motion: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
        phases,
        base: requireMotionValue(AutoMovieMotionHumanBase.lower(context, {
          phases,
          times,
          goal: goal(position),
        })),
        parts: [],
      }));
      assert.ok(
        nclose(motion.events.find(({ name }) => name === "deepest")!.time, 1.8),
      );
      assert.ok(
        nclose(motion.events.find(({ name }) => name === "upright")!.time, 3.15),
      );
      for (const foot of ["leftFoot", "rightFoot"] as const)
        assert.ok(motion.contacts.some(({ part, kind, start, end }) =>
          part === foot && kind === "plant" && start === 0 && end === 1,
        ));

      const read = AutoMovieMotionHumanEvaluator.prepareRead(body, motion);
      const display = AutoMovieMotionHumanPosture.prepareDisplay(body);
      const palm = AutoMovieMotionHumanHandFrame.prepareOfPose(
        body,
        "right",
        "palm",
        "flat",
      );
      const entry: IAutoMovieMotionHumanPosture = context.entry.posture;
      const deepest: IAutoMovieMotionHumanPosture = read(
        1.8,
        [],
        undefined,
        entry,
      );
      assert.ok(
        AutoMovieEngineVector3.distance(palm(display(deepest)).point, position) <= AutoMovieEngineFilmTolerance.SITE,
      );
      assert.ok(
        vclose(
          read(0.1, [], undefined, entry).root,
          read(0.25, [], undefined, entry).root,
          1e-9,
        ),
      );
      assert.ok(
        vclose(
          read(3.15, [], undefined, entry).root,
          read(motion.end, [], undefined, entry).root,
          1e-9,
        ),
      );
      return deepest;
    }
  });
});

/**
 * Pin a lying body's gap to a posed partner.
 *
 * Scenarios:
 * 1. The root slides in the support plane and keeps the entry joint angles.
 * 2. The same gap is displayed at closure and through the partner's later turn.
 * 3. A partner whose region is too high makes the horizontal slide infeasible.
 */
describe("base nestle", () => {
  test("Pin a lying body's gap to a posed partner", async () => {
    const body = await humanFixtureBody("m-average");
    const display = AutoMovieMotionHumanPosture.prepareDisplay(body);
    const entry: IAutoMovieMotionHumanPosture = {
      root: { x: 0, y: 0, z: 0.4 },
      yaw: 0,
      pitch: 0,
      roll: 90,
      joints: {},
      limbs: {},
    };
    const sternum = body.surfaces.regions.sternum;
    const posed = body.poseResolution.prepareBones([sternum.bone]);
    const readRegion = AutoMovieEngineKinematics.prepareResolveAutoMovieHumanoidSurfacePointNormal(
      sternum,
    );
    const region = (posture: IAutoMovieMotionHumanPosture) =>
      readRegion(
        posed.map(display(posture))[AutoMovieEngineBoneIndex[sternum.bone]]!,
      );
    const options = (height: number): motionActionContext.IOptions => ({
      posture: entry,
      base: { kind: "lying" },
      supports: [{ part: "back", kind: "lie", support: { kind: "ground" } }],
      partners: [
        {
          subject: "partner",
          body,
          plan: { end: 3, events: [], contacts: [], posture: partner(height) },
        },
      ],
    });
    const context = motionActionContext(body, {}, options(0));
    const phases: IAutoMovieMotionHumanPhases<"start" | "end" | "approach" | "hold"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
      phases: [
        { name: "approach", length: 1, fixed: true, event: false },
        { name: "hold", length: 1, fixed: true, event: false },
      ],
    }));
    const props = {
      phases,
      partner: "partner",
      region: "sternum",
      partnerRegion: "sternum",
      gap: 0.04,
      start: "approach",
      end: "hold",
    } as const;
    const motion: ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> = AutoMovieMotionHumanAuthoring.prepareResult(context, {
      phases,
      base: AutoMovieMotionHumanBase.nestle(context, props),
      parts: [],
    });
    assert.ok(motion.success);
    const read: ReturnType<typeof AutoMovieMotionHumanEvaluator.prepareRead> = AutoMovieMotionHumanEvaluator.prepareRead(body, motion.value);
    const live: ReturnType<typeof AutoMovieMotionHumanFrame.prepareSample>[] = motion.value.inputs.map((input: typeof motion.value.inputs[number]): ReturnType<typeof AutoMovieMotionHumanFrame.prepareSample> =>
      AutoMovieMotionHumanFrame.prepareSample(context, input),
    );
    const readPartner = partner(0);
    const midway = read(0.5, [], undefined, entry);
    assert.ok(nclose(midway.root.y, entry.root.y, 1e-9));
    assert.ok(!nclose(midway.root.z, entry.root.z, 1e-3));
    for (const t of [1.75, 1, 1.25, 1.75]) {
      const theirs = region(readPartner(t));
      const target: IAutoMovieVector3 = AutoMovieEngineVector3.addScaled(
        theirs.point,
        theirs.normal,
        props.gap,
      );
      const posture = read(
        t,
        live.map((frame: typeof live[number]): IAutoMovieMotionFrameSample => requireMotionValue(frame(t))),
        undefined,
        entry,
      );
      assert.ok(
        vclose(region(posture).point, target, AutoMovieEngineFilmTolerance.SITE),
        `gap at ${t} s`,
      );
    }
    assert.equal(
      motion.value.contacts.find(({ support }: typeof motion.value.contacts[number]): boolean => support.kind === "person")?.start,
      0.5,
    );
    const refused: ReturnType<typeof AutoMovieMotionHumanBase.nestle> = AutoMovieMotionHumanBase.nestle(
      motionActionContext(body, {}, options(0.25)),
      props,
    );
    assert.ok(!refused.success);
    assert.equal(refused.errors[0]!.kind, "reach");
    assert.equal(refused.errors[0]!.axis, "region");
    assert.ok(refused.value !== null);
    assert.ok(refused.value.contacts.every(({ support }: IAutoMovieMotionHumanPreparedPart["contacts"][number]): boolean => support.kind !== "person"));

    function partner(height: number): (t: number) => IAutoMovieMotionHumanPosture {
      return (t: number): IAutoMovieMotionHumanPosture => ({
        ...entry,
        root: { x: 0.2 * Math.max(0, t - 1), y: height, z: 0 },
        yaw: 180 + 12 * Math.max(0, t - 1),
      });
    }
  });
});

/**
 * Exercises prepared base transitions with grounded, airborne, hanging, and
 * immersed entries through the public authoring and posture readers.
 *
 * Scenarios:
 *
 * 1. The nominal rise takes 2 s with seat release at 36%, and tempo scales
 *    the duration while preserving that share.
 * 2. Crawl descent bears on both lower legs before the named palm landing, then
 *    holds the lower posture. Prone descent and a collapsed phase are refused.
 * 3. A supported back slide follows Coulomb deceleration through its stop.
 *    A vertical tumble needs an exterior pivot on the declared surface.
 * 4. Free coast preserves all three velocity components with reverse reads.
 * 5. A one-hand fixed hinge reaches bottom at one and three quarter periods,
 *    keeps the displayed palm at the hinge, and signals the exact release.
 * 6. Front crawl begins at the displayed hips and travels one full surface
 *    cycle. Half a cycle and a waypoint off the path are refused.
 * 7. Lap seating rejects a zero descent clock, the actor as their own
 *    partner, and a standing partner with no horizontal thigh support.
 */
describe("base neutral", () => {
  function measureRise(standing: IAutoMovieMotionHumanActionContext): void {
    const nominal: IAutoMovieMotionHumanBase.IRiseMeasure = requireMotionValue(AutoMovieMotionHumanBase.measureRise(standing, {}));
    const slower: IAutoMovieMotionHumanBase.IRiseMeasure = requireMotionValue(AutoMovieMotionHumanBase.measureRise(
      motionActionContext(standing.body, {}, { tempo: 1.25 }),
      {},
    ));
    assert.ok(nclose(nominal.rise, 2));
    assert.ok(nclose(nominal.seatOff, 0.36));
    assert.ok(nclose(slower.rise, 2.5));
    assert.ok(nclose(slower.seatOff * slower.rise, 0.9));
  }

  function crawlDown(standing: IAutoMovieMotionHumanActionContext): void {
    const phases = transitionClock(standing);
    const props: IAutoMovieMotionHumanBase.ICrawlDown<
      "start" | "move" | "middle" | "settle" | "end"
    > = {
      phases,
      start: "move",
      palms: "middle",
      end: "settle",
      posture: "quadruped",
    };
    const part: IAutoMovieMotionHumanPreparedPart = requireMotionValue(AutoMovieMotionHumanBase.crawlDown(standing, props));
    assert.equal(part.ends?.kind, "crouched");
    assert.equal(event(part, "palms"), 0.75);
    assert.equal(event(part, "down"), 1.5);
    for (const side of ["left", "right"] as const) {
      const palm = part.contacts.find(({ part }) => part === `${side}Hand`);
      const lowerLeg = part.contacts.find(
        ({ part }) => part === `${side}LowerLeg`,
      );
      assert.ok(palm?.kind === "plant" && palm.support.kind === "ground");
      assert.ok(lowerLeg?.kind === "bear" && lowerLeg.support.kind === "ground");
      assert.ok(nclose(palm.start * phases.end, 0.75));
      assert.ok(
        0.25 < lowerLeg.start * phases.end && lowerLeg.start < palm.start,
      );
      assert.ok(
        lowerLeg.material && Math.abs(lowerLeg.material.clearance) < 0.005,
      );
      assert.equal(palm.end, 1);
      assert.equal(lowerLeg.end, 1);
    }

    const display = motionActionContext.prepareDisplay(standing.body);
    const read = prepareRead(standing, phases, part);
    const hips = (time: number): IAutoMovieVector3 =>
      display(read(time)).bones[AutoMovieEngineBoneIndex.hips]!.worldPosition;
    const first = hips(0.125);
    assert.ok(first.y - hips(1.5).y > standing.body.measure.shank / 2);
    assert.ok(vclose(hips(1.75), hips(1.5)));
    assert.ok(vclose(hips(0.125), first));
    assert.deepEqual(
      motionFindingPair(AutoMovieMotionHumanBase.crawlDown(standing, { ...props, posture: "prone" })),
      ["affordance", "posture"],
    );
    assert.deepEqual(
      motionFindingPair(AutoMovieMotionHumanBase.crawlDown(standing, { ...props, palms: "move" })),
      ["parameter", "palms"],
    );
  }

  function slideAndTumbleAdmission(
    standing: IAutoMovieMotionHumanActionContext,
  ): void {
    const back: IAutoMovieMotionHumanPosture = {
      ...standing.entry.posture,
      root: ZERO,
      pitch: -90,
      limbs: {},
    };
    const height: number = requireMotionValue(AutoMovieMotionHumanPose.prepareRest(standing, {
      support: { type: "world", transform: { position: ZERO, rotation: IDENTITY } },
    }))(back);
    const posture = { ...back, root: { ...ZERO, y: height } };
    const body = standing.body;
    const lying = motionActionContext(
      body,
      {},
      {
        posture,
        base: { kind: "lying" },
        supports: [{ part: "back", kind: "bear", support: { kind: "ground" } }],
      },
    );
    const phases = transitionClock(lying);
    const props: IAutoMovieMotionHumanBase.ISlide<
      "start" | "move" | "middle" | "settle" | "end"
    > = {
      phases,
      part: "back",
      start: "move",
      end: "settle",
      velocity: { x: 2, y: 0, z: 0 },
      friction: 0.5,
    };
    const part = requireMotionValue(AutoMovieMotionHumanBase.slide(lying, props));
    const acceleration = 0.5 * 9.80665;
    const stopAfter = 2 / acceleration;
    assert.equal(event(part, "slide"), 0.25);
    assert.ok(nclose(event(part, "stopped"), 0.25 + stopAfter));
    assert.equal(part.ends?.kind, "lying");
    assert.deepEqual(
      part.contacts.map(({ part, kind, start, end }) => ({
        part,
        kind,
        start,
        end,
      })),
      [{ part: "back", kind: "bear", start: 0, end: 1 }],
    );
    const read = prepareRead(lying, phases, part);
    const checkpoint = {
      x: 2 * 0.2 - acceleration * 0.2 ** 2 / 2,
      y: height,
      z: 0,
    };
    const stopped = { x: 2 ** 2 / (2 * acceleration), y: height, z: 0 };
    assert.ok(vclose(read(0.45).root, checkpoint));
    assert.ok(vclose(read(1.75).root, stopped));
    assert.ok(vclose(read(0.45).root, checkpoint));
    assert.ok(vclose(read(0.125).root, posture.root));
    assert.deepEqual(motionFindingPair(AutoMovieMotionHumanBase.slide(lying, {
        ...props,
        velocity: { x: 2, y: 0.1, z: 0 },
      })), ["parameter", "velocity"]);
    const unsupported = motionActionContext(
      body,
      {},
      {
        posture,
        base: { kind: "lying" },
        supports: [],
      },
    );
    assert.deepEqual(
      motionFindingPair(AutoMovieMotionHumanBase.tumble(unsupported, {
        phases,
        axis: "vertical",
        turns: 1,
        start: "move",
        end: "settle",
      })),
      ["reach", "on"],
    );
  }

  function coast(standing: IAutoMovieMotionHumanActionContext): void {
    const origin = { x: 0.4, y: 2, z: -0.5 };
    const airborne = motionActionContext(
      standing.body,
      {},
      {
        posture: { ...standing.entry.posture, root: origin, limbs: {} },
        base: { kind: "airborne" },
        supports: [],
        velocity: { x: 0.8, y: 0.25, z: -0.4 },
      },
    );
    const phases = transitionClock(airborne);
    const part: IAutoMovieMotionHumanPreparedPart = requireMotionValue(AutoMovieMotionHumanBase.coast(airborne, { phases }));
    assert.equal(part.ends?.kind, "airborne");
    assert.deepEqual(part.contacts, []);
    const read = prepareRead(airborne, phases, part);
    assert.ok(vclose(read(1.5).root, { x: 1.6, y: 2.375, z: -1.1 }));
    assert.ok(vclose(read(0.5).root, { x: 0.8, y: 2.125, z: -0.7 }));
    assert.ok(vclose(read(0).root, origin));
    assert.deepEqual(
      motionFindingPair(AutoMovieMotionHumanBase.coast(standing, { phases })),
      ["base", "base"],
    );
  }

  function swing(standing: IAutoMovieMotionHumanActionContext): void {
    const body = standing.body;
    const display = motionActionContext.prepareDisplay(body);
    const mass = AutoMovieEngineKinematics.prepareAutoMovieMassModel(
      body.massModel,
    );
    // The bar's axis passes through the closed hand's grip, inside the palm.
    const palm: IAutoMovieHumanoidSurfaces.IFrame = body.surfaces.sockets.gripLeft;
    const projectPalm = AutoMovieEngineKinematics.prepareResolveAutoMovieHumanoidSurfacePoint(
      palm,
    );
    const raised: IAutoMovieMotionHumanPosture = {
      ...standing.entry.posture,
      root: { x: 0, y: 2, z: 0 },
      yaw: 0,
      pitch: 0,
      roll: 0,
      joints: { ...standing.entry.posture.joints, leftUpperArm: [155, 0, 0] },
      limbs: {},
    };
    const raisedBones = display(raised).bones;
    const pivot = projectPalm(raisedBones[AutoMovieEngineBoneIndex[palm.bone]]!);
    const initialCentre = mass.pose(raisedBones).centre;
    assert.ok(initialCentre.y < pivot.y, "the bar is above the centre of mass");
    const opening = Math.atan2(
      pivot.z - initialCentre.z,
      pivot.y - initialCentre.y,
    );
    const amplitude = 20;
    const pitch = amplitude - opening / AutoMovieEngineQuaternion.DEG2RAD;
    const radians = pitch * AutoMovieEngineQuaternion.DEG2RAD;
    const y = raised.root.y - pivot.y;
    const z = raised.root.z - pivot.z;
    const posture: IAutoMovieMotionHumanPosture = {
      ...raised,
      pitch,
      root: {
        x: raised.root.x,
        y: pivot.y + y * Math.cos(radians) - z * Math.sin(radians),
        z: pivot.z + y * Math.sin(radians) + z * Math.cos(radians),
      },
    };
    const hanging = motionActionContext(
      body,
      {},
      {
        posture,
        base: { kind: "hanging" },
        props: [
          {
            subject: "bar",
            frame: { position: pivot, rotation: IDENTITY },
            points: { grip: { point: ZERO, normal: { x: 0, y: 1, z: 0 } } },
            fixed: true,
          },
        ],
        supports: [
          {
            part: "leftHand",
            kind: "grip",
            support: { kind: "prop", subject: "bar", point: "grip" },
          },
        ],
      },
    );
    const holds: readonly IAutoMovieMotionHumanBase.IHold[] = [
      {
        effector: { type: "hand", side: "left" },
        target: { type: "site", entity: "bar", site: "grip" },
      },
    ];
    const measured = AutoMovieMotionHumanBase.measureSwing(hanging, {
      holds,
      amplitude,
    });
    assert.ok(
      measured.success && measured.value !== null,
      "the displayed palm and its fixed bar admit a swing",
    );
    const { period, speed } = measured.value;
    assert.ok(period > 0 && speed > 0);
    const phases: IAutoMovieMotionHumanPhases<"start" | "end" | "cycle"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(hanging, {
      phases: [{ name: "cycle", length: period, fixed: true, event: false }],
    }));
    const part: IAutoMovieMotionHumanPreparedPart = requireMotionValue(AutoMovieMotionHumanBase.swing(hanging, {
      phases,
      holds,
      amplitude,
      start: "start",
      end: "end",
      release: true,
    }));
    assert.equal(part.ends?.kind, "airborne");
    assert.ok(nclose(event(part, "bottom1"), period / 4));
    assert.ok(nclose(event(part, "bottom2"), 3 * period / 4));
    assert.equal(event(part, "release"), period);
    const read = prepareRead(hanging, phases, part);
    const bottom = display(read(period / 4)).bones;
    const centre = mass.pose(bottom).centre;
    assert.ok(
      vclose(projectPalm(bottom[AutoMovieEngineBoneIndex[palm.bone]]!), pivot),
    );
    assert.ok(nclose(centre.z, pivot.z) && centre.y < pivot.y);
    const dt = 1e-4;
    const hips = (time: number): IAutoMovieVector3 =>
      display(read(time)).bones[AutoMovieEngineBoneIndex.hips]!.worldPosition;
    const before = hips(period / 4 - dt);
    const after = hips(period / 4 + dt);
    assert.ok(nclose(Math.hypot(
      after.x - before.x,
      after.y - before.y,
      after.z - before.z,
    ) / (2 * dt), speed, 1e-5));
  }

  function swimPath(standing: IAutoMovieMotionHumanActionContext): void {
    const body = standing.body;
    const display = motionActionContext.prepareDisplay(body);
    const hip = (posture: IAutoMovieMotionHumanPosture): IAutoMovieVector3 =>
      display(posture).bones[AutoMovieEngineBoneIndex.hips]!.worldPosition;
    const posture = { ...standing.entry.posture, root: ZERO, limbs: {} };
    const trial = motionActionContext(
      body,
      {},
      {
        posture,
        base: { kind: "immersed" },
        supports: [],
      },
    );
    const phases: IAutoMovieMotionHumanPhases<"start" | "end" | "stroke" | "settle"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(trial, {
      phases: [
        { name: "stroke", length: 1.4, fixed: true, event: false },
        { name: "settle", length: 0.4, fixed: true, event: false },
      ],
    }));
    const stroke = "frontCrawl";
    const water = 0;
    const depthReference = requireMotionValue(AutoMovieMotionHumanBase.swim(trial, {
      stroke,
      water,
      cycles: 1,
      phases,
      start: "start",
      end: "settle",
    }));
    const depth = hip(prepareRead(trial, phases, depthReference)(0)).y;
    const immersed = motionActionContext(
      body,
      {},
      {
        posture: { ...posture, root: { ...ZERO, y: depth - hip(posture).y } },
        base: { kind: "immersed" },
        supports: [],
      },
    );
    const origin = hip(immersed.entry.posture);
    assert.ok(Math.abs(origin.z - immersed.entry.posture.root.z) > 0.005);
    // This swimmer's crawl cycle, its seconds and the metres it covers, as the
    // occurrence's plan reports its draws; the path swim reads the same ones.
    const reference = requireMotionValue(AutoMovieMotionHumanBase.swim(immersed, {
      stroke,
      water,
      cycles: 1,
      phases,
      start: "start",
      end: "settle",
    }));
    function drawn(key: string): number {
      const use: IAutoMovieMotionHumanVariation.IUse | undefined =
        reference.variations.find(
          (u: IAutoMovieMotionHumanVariation.IUse): boolean => u.key === key,
        );
      assert.ok(use !== undefined, `the crawl reports ${key}`);
      return use!.value;
    }
    const period: number = drawn("swim.crawl.period");
    // The draw itself lies within the crawl's cited 1.4 s cycle and its 6 to
    // 2 % take-to-take scatter at this swimmer's timing skill.
    const [shortest, longest] = variationBand(immersed.skill.axes.timing, 1.4, 1.4, [0.06, 0.02]);
    assert.ok(shortest <= period && period <= longest, `the crawl's drawn ${period} s cycle lies within [${shortest}, ${longest}] s`);
    const length: number = drawn("swim.crawl.strokeLength");
    const middle = { ...origin, z: origin.z + length / 2 };
    const last = { ...origin, z: origin.z + length };
    const path = [middle, last];
    const measured = AutoMovieMotionHumanBase.measureSwim(immersed, {
      stroke,
      water,
      path,
    });
    if (!measured.success)
      assert.fail(measured.errors.map(({ kind, axis, reason, value }) =>
        `${kind}/${axis}: ${reason} (${JSON.stringify(value)})`,
      ).join(", "));
    assert.ok(measured.value !== null);
    assert.equal(measured.value.cycles, 1);
    assert.ok(nclose(measured.value.duration, period));
    const part = requireMotionValue(AutoMovieMotionHumanBase.swim(immersed, {
      stroke,
      water,
      path,
      phases,
      start: "start",
      end: "settle",
    }));
    assert.equal(part.ends?.kind, "immersed");
    assert.deepEqual(part.contacts, []);
    assert.equal(event(part, "stroke1"), 0);
    assert.ok(nclose(event(part, "relax"), period));
    const read = prepareRead(immersed, phases, part);
    assert.ok(
      vclose(hip(read(period + 0.2)), last, 0.005),
      "the hips hold the final waypoint",
    );
    assert.ok(
      vclose(hip(read(period)), last, 0.005),
      "the hips reach the final waypoint at relax",
    );
    assert.ok(
      vclose(hip(read(period / 2)), middle, 0.005),
      "the hips pass the middle waypoint",
    );
    assert.ok(
      vclose(hip(read(0)), origin, 0.005),
      "the hips enter without a position jump",
    );
    for (const [rejected, reason] of [
      [[middle], "whole number of stroke cycles"],
      [[{ ...middle, x: middle.x + 0.2 }, last], "waypoint 1 falls off"],
    ] as const) {
      const failure = AutoMovieMotionHumanBase.measureSwim(immersed, {
        stroke,
        water,
        path: rejected,
      });
      assert.ok(!failure.success);
      assert.equal(failure.errors[0]!.kind, "parameter");
      assert.equal(failure.errors[0]!.axis, "path");
      assert.ok(failure.errors[0]!.reason.includes(reason), failure.errors[0]!.reason);
    }
  }

  function lapAdmission(standing: IAutoMovieMotionHumanActionContext): void {
    const actor = motionActionContext(
      standing.body,
      {},
      {
        partners: [
          {
            subject: "partner",
            body: standing.body,
            plan: {
              end: 2,
              events: [],
              contacts: [],
              posture: () => standing.entry.posture,
              base: { kind: "standing" },
            },
          },
        ],
      },
    );
    const phases = transitionClock(actor);
    assert.deepEqual(
      motionFindingPair(AutoMovieMotionHumanBase.lap(actor, {
        phases,
        partner: "partner",
        times: { seated: "start" },
      })),
      ["parameter", "seated"],
    );
    assert.deepEqual(
      motionFindingPair(AutoMovieMotionHumanBase.lap(actor, {
        phases,
        partner: actor.subject,
        times: { seated: "settle" },
      })),
      ["parameter", "partner"],
    );
    assert.deepEqual(
      motionFindingPair(AutoMovieMotionHumanBase.lap(actor, {
        phases,
        partner: "partner",
        times: { seated: "settle" },
      })),
      ["base", "partner"],
    );
  }

  function transitionClock(context: IAutoMovieMotionHumanActionContext) {
    return requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
      phases: [
        { name: "wait", length: 0.25, fixed: true, event: false },
        { name: "move", length: 0.5, fixed: true, event: false },
        { name: "middle", length: 0.75, fixed: true, event: false },
        { name: "settle", length: 0.5, fixed: true, event: false },
      ],
    }));
  }

  function prepareRead(
    context: IAutoMovieMotionHumanActionContext,
    phases: IAutoMovieMotionHumanPhases<string>,
    base: IAutoMovieMotionHumanPreparedPart,
  ): (time: number) => IAutoMovieMotionHumanPosture {
    const motion: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
      phases,
      base,
      parts: [],
    }));
    const read = AutoMovieMotionHumanEvaluator.prepareRead(context.body, motion);
    return (time) => read(time, [], undefined, context.entry.posture);
  }

  function event(part: IAutoMovieMotionHumanPreparedPart, name: string): number {
    const reached = part.events.find((event) => event.name === name);
    assert.ok(reached, name);
    return reached.time;
  }

  test("Exercises prepared base transitions with grounded, airborne, hanging, and immersed entries through the public authoring and posture readers", async () => {
    const body = await humanFixtureBody("m-average");
    const standing = motionActionContext(body, {});
    measureRise(standing);
    crawlDown(standing);
    slideAndTumbleAdmission(standing);
    coast(standing);
    swing(standing);
    swimPath(standing);
    lapAdmission(standing);
  });
});

/**
 * `AutoMovieMotionHumanBase.ride` carries the entry posture on a moving site
 * and leans it against the site's horizontal acceleration.
 *
 * Scenarios:
 *
 * 1. A deck gliding at constant 2 m/s along +X carries the root with it: at 1.5 s
 *    it has moved 3 m, the heading unchanged, and no lean.
 * 2. A deck braking at 4.9 m/s² along -X (x = 2t - 2.45t²) leans the body forward
 *    toward -X by half of atan(4.9 / g) with share 0.5: the root turns about
 *    the deck's point, so its height drops by the pivot arm's 1 - cos of the
 *    lean, and the pitch-roll heading reports the lean.
 * 3. The plan records both feet planted on the deck's site for `stand`, and the
 *    seat for `seat`, over the whole act.
 * 4. A pitching, accelerating deck with zero balance share reads only the
 *    current second, even out of order. Half attitude response keeps half
 *    the pitch and full response keeps the body upright.
 * 5. Stride averaging levels the ride on a bobbing deck.
 * 6. Two foot sites carry the standing root at their midpoint.
 * 7. A seated ride refuses two foot sites.
 * 8. An omitted share applies and reports the default and reads the
 *    acceleration stencil in chronological order.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Names the motion, contacts, sampling and refusal cases.
 * @evidence contracts/development/testing.md#behavioral-verification Prepares and evaluates the public ride command against in-memory moving sites.
 * @evidence contracts/development/testing.md#independent-expectations Derives root displacement, pitch and acceleration lean from the carrier curves and records the exact seconds passed to each site reader.
 */
describe("base ride", () => {
  /*
   * A context whose prop `deck` moves along +X by `x(t)`, its tread at its
   * origin on the floor, read in film seconds from the action's start 0.
   */
  function deck(
    body: IAutoMovieMotionHumanBody,
    rest: IAutoMovieMotionHumanPosture,
    x: (t: number) => number,
  ): IAutoMovieMotionHumanActionContext<object> {
    const base: IAutoMovieMotionHumanActionContext<object> = motionActionContext(
      body,
      {},
      { subject: "a", posture: rest },
    );
    function frame(t: number): IAutoMovieRigidTransform {
      return {
        position: { x: x(t), y: 0, z: 0 },
        rotation: { x: 0, y: 0, z: 0, w: 1 },
      };
    }
    const reader: IAutoMovieMotionHumanPropReader = {
      prop: { subject: "deck", frame: frame(0), points: {} },
      frame,
      prepareSite: () => (t: number): IAutoMovieResult<IAutoMovieRigidTransform, IAutoMovieMotionError> => ({ success: true, value: frame(t) }),
    };
    return {
      ...base,
      offset: 0,
      prop: (): IAutoMovieMotionHumanPropReader => reader,
    };
  }

  const TREAD: IAutoMovieMotionFrameTargetSite = {
    type: "site",
    entity: "deck",
    site: "tread",
  };

  /*
   * A context whose prop `deck` has its sites where `frame` puts them at film
   * seconds from the action's start 0.
   */
  function moving(
    body: IAutoMovieMotionHumanBody,
    rest: IAutoMovieMotionHumanPosture,
    frame: (t: number, site: string) => IAutoMovieRigidTransform,
  ): IAutoMovieMotionHumanActionContext<object> {
    const reader: IAutoMovieMotionHumanPropReader = {
      prop: { subject: "deck", frame: frame(0, "tread"), points: {} },
      frame: (t: number): IAutoMovieRigidTransform => frame(t, "tread"),
      prepareSite: (site: string) => (t: number): IAutoMovieResult<IAutoMovieRigidTransform, IAutoMovieMotionError> => ({ success: true, value: frame(t, site) }),
    };
    return {
      ...motionActionContext(body, {}, { subject: "a", posture: rest }),
      offset: 0,
      prop: (): IAutoMovieMotionHumanPropReader => reader,
    };
  }

  /*
   * The context with an entity reader publishing a constant-period `stride`;
   * only `cycle` is read by the averaged base.
   */
  function withCycle(
    context: IAutoMovieMotionHumanActionContext<object>,
    period: number,
  ): IAutoMovieMotionHumanActionContext<object> {
    const cycle: IAutoMovieMotionCycle = {
      name: "stride",
      phase: (s: number): number => (s / period) % 1,
      count: (s: number): number => Math.floor(s / period),
      period: (): number => period,
      footfalls: (): readonly IAutoMovieMotionCycle.IFootfall[] => [],
    };
    return {
      ...context,
      entity: (): IAutoMovieMotionEntityReader =>
        ({
          cycle: (): IAutoMovieMotionCycle => cycle,
        }) as unknown as IAutoMovieMotionEntityReader,
    };
  }

  test("`AutoMovieMotionHumanBase.ride` carries the entry posture on a moving site and leans it against the site's horizontal acceleration", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const rest: IAutoMovieMotionHumanPosture = prepareStandPosture(body)(
      { x: 0, y: 0, z: 0 },
      0,
    );
    const phases: IAutoMovieMotionHumanPhases<"start" | "end" | "ride"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(
      motionActionContext(body, {}),
      {
        phases: [{ name: "ride", length: 2, fixed: true }],
      },
    ));
    function ride(context: IAutoMovieMotionHumanActionContext, props: IAutoMovieMotionHumanBase.IRide<string>) {
      const base: IAutoMovieMotionHumanPreparedPart = requireMotionValue(AutoMovieMotionHumanBase.ride(context, props));
      const motion: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
        phases,
        base,
        parts: [],
      }));
      const read = AutoMovieMotionHumanEvaluator.prepareRead(body, motion);
      return {
        contacts: motion.contacts,
        defaults: motion.defaults,
        posture: (time: number) => read(time, [], undefined, rest),
      };
    }
    const g: number = 9.80665;

    // 1. Gliding.
    const glide = ride(
      deck(body, rest, (t: number): number => 2 * t),
      {
        phases,
        site: { type: "site", entity: "deck", site: "tread" },
        posture: "stand",
        share: 1,
      },
    );
    const moved: IAutoMovieMotionHumanPosture = glide.posture(1.5);
    assert.ok(vclose(
        moved.root,
        { x: rest.root.x + 3, y: rest.root.y, z: rest.root.z },
        1e-6,
      ) &&
        nclose(moved.pitch, rest.pitch, 1e-6) &&
        nclose(moved.roll, rest.roll, 1e-6), "glide carries the root without lean");

    // 2. Braking.
    const brake = ride(
      deck(body, rest, (t: number): number => 2 * t - 2.45 * t * t),
      {
        phases,
        site: { type: "site", entity: "deck", site: "tread" },
        posture: "seat",
        share: 0.5,
      },
    );
    const leaned: IAutoMovieMotionHumanPosture = brake.posture(0.2);
    const lean: number = 0.5 * Math.atan(4.9 / g);
    const pivot: IAutoMovieVector3 = { x: 2 * 0.2 - 2.45 * 0.04, y: 0, z: 0 };
    const up: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
      humanPostureHeading(leaned),
      { x: 0, y: 1, z: 0 },
    );
    assert.ok(nclose(
        Math.hypot(leaned.root.x - pivot.x, leaned.root.y, leaned.root.z),
        Math.hypot(rest.root.x, rest.root.y, rest.root.z),
        1e-9,
      ) &&
        nclose(Math.acos(up.y), lean, 1e-6) &&
        up.x < 0, "braking leans forward about the deck's point");
    // 4. A pitching deck carries the body with half the deck's pitch.
    const attitudeReads: number[] = [];
    const pitch = AutoMovieEngineQuaternion.prepareAxisAngle({
      x: 1,
      y: 0,
      z: 0,
    });
    const pitchingContext: IAutoMovieMotionHumanActionContext = moving(
      body,
      rest,
      (t: number): IAutoMovieRigidTransform => {
        attitudeReads.push(t);
        return {
          position: { x: t * t, y: 0.1 * t * t, z: 0.3 * t },
          rotation: pitch(20 * t + 10 * t * t),
        };
      },
    );
    const pitching = ride(pitchingContext, {
      phases,
      site: TREAD,
      posture: "astride",
      share: 0,
      attitude: 0.5,
    });
    for (const t of [1, 0.35, 1]) {
      attitudeReads.length = 0;
      const posture: IAutoMovieMotionHumanPosture = pitching.posture(t);
      const up: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
        humanPostureHeading(posture),
        { x: 0, y: 1, z: 0 },
      );
      const radians: number = ((10 * t + 5 * t * t) * Math.PI) / 180;
      const cosine: number = Math.cos(radians);
      const sine: number = Math.sin(radians);
      assert.ok(vclose(up, { x: 0, y: cosine, z: sine }, 1e-9) &&
          vclose(
            posture.root,
            {
              x: t * t + rest.root.x,
              y: 0.1 * t * t + rest.root.y * cosine - rest.root.z * sine,
              z: 0.3 * t + rest.root.y * sine + rest.root.z * cosine,
            },
            1e-9,
          ), "half attitude response preserves half the live pitch about the moving site");
      assert.deepEqual(attitudeReads.length, 1, "zero balance share reads one carrier frame");
      assert.ok(nclose(attitudeReads[0]!, t, 1e-12), "the carrier frame is read at the current second");
    }
    assert.ok(pitching.contacts
        .map((c: IAutoMovieMotionHumanContactWindow): string => c.part)
        .join() === "seat,leftUpperLeg,rightUpperLeg", "the astride seat keeps both thigh contacts on the pitching deck");
    const levelled: IAutoMovieMotionHumanPosture = ride(pitchingContext, {
      phases,
      site: TREAD,
      posture: "astride",
      share: 0,
      attitude: 1,
    }).posture(1);
    const upright: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
      humanPostureHeading(levelled),
      { x: 0, y: 1, z: 0 },
    );
    assert.ok(vclose(upright, { x: 0, y: 1, z: 0 }, 1e-9), "full attitude response keeps the body upright");

    // 5. Averaged over the stride: a deck bobbing 0.1 sin(2πt/0.5) with a 0.5 s
    // stride carries the root level.
    const bobbing: IAutoMovieMotionHumanActionContext<object> = withCycle(
      moving(
        body,
        rest,
        (t: number): IAutoMovieRigidTransform => ({
          position: { x: 0, y: 0.1 * Math.sin((2 * Math.PI * t) / 0.5), z: 0 },
          rotation: { x: 0, y: 0, z: 0, w: 1 },
        }),
      ),
      0.5,
    );
    const level = ride(bobbing, {
      phases,
      site: TREAD,
      posture: "seat",
      share: 0,
      average: true,
    });
    assert.ok([0.1, 0.37, 0.9].every((s: number): boolean =>
        nclose(level.posture(s).root.y, rest.root.y, 1e-12),
      ), "the averaged site rides level over the stride");

    // 6. Two foot sites: the root rides their midpoint.
    const apart: IAutoMovieMotionHumanActionContext<object> = moving(
      body,
      rest,
      (t: number, site: string): IAutoMovieRigidTransform => ({
        position: { x: site === "left" ? 2 * t : 0, y: 0, z: 0 },
        rotation: { x: 0, y: 0, z: 0, w: 1 },
      }),
    );
    const roman = ride(apart, {
      phases,
      site: TREAD,
      posture: "stand",
      share: 0,
      feet: {
        left: { type: "site", entity: "deck", site: "left" },
        right: { type: "site", entity: "deck", site: "right" },
      },
    });
    const leftSupport: IAutoMovieMotionHumanContactWindow.ISupport =
      roman.contacts[0]!.support;
    assert.ok(nclose(roman.posture(1).root.x, rest.root.x + 1, 1e-9) &&
        leftSupport.kind === "prop" &&
        leftSupport.point === "left", "two moving foot sites carry the root at their midpoint");
    // 7. Foot sites need a standing body.
    const refusedFeet: IAutoMovieMotionError = readMotionFinding(
      AutoMovieMotionHumanBase.ride(apart, {
        phases,
        site: TREAD,
        posture: "seat",
        share: 0,
        feet: {
          left: { type: "site", entity: "deck", site: "left" },
          right: { type: "site", entity: "deck", site: "right" },
        },
      }),
    );
    assert.deepEqual([refusedFeet.kind, refusedFeet.axis], ["parameter", "feet"], "foot sites under a seat are refused");
    // 8. No share stated: the ride.leanShare default, its use reported.
    const defaultReads: number[] = [];
    const defaultedContext: IAutoMovieMotionHumanActionContext<object> = deck(
      body,
      rest,
      (t: number): number => {
        defaultReads.push(t);
        return 2 * t - 2.45 * t * t;
      },
    );
    const defaulted = ride(defaultedContext, {
      phases,
      site: TREAD,
      posture: "seat",
    });
    defaultReads.length = 0;
    const defaultedUp: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
      humanPostureHeading(defaulted.posture(0.2)),
      { x: 0, y: 1, z: 0 },
    );
    const leanShare: number = AutoMovieMotionHumanDefaults.number(
      defaultedContext,
      {
        key: "ride.leanShare",
      },
    ).value;
    assert.ok(defaulted.defaults?.length === 1 &&
        defaulted.defaults[0]!.key === "ride.leanShare" &&
        defaulted.defaults[0]!.value === leanShare &&
        nclose(Math.acos(defaultedUp.y), leanShare * Math.atan(4.9 / g), 1e-6), "an absent share reads ride.leanShare and reports it");
    const step: number = AutoMovieEngineMotionFrame.STEP;
    assert.ok(defaultReads.length === 3 &&
        [0.2 - step, 0.2, 0.2 + step].every(
          (time: number, i: number): boolean =>
            nclose(defaultReads[i]!, time, 1e-12),
        ), "default balance share reads the acceleration stencil in chronological order");
    // 3. Contacts.
    assert.ok(glide.contacts.length === 2 &&
        glide.contacts.every(
          (c: IAutoMovieMotionHumanContactWindow): boolean =>
            c.kind === "plant" && c.start === 0 && c.end === 1,
        ) &&
        brake.contacts.length === 1 &&
        brake.contacts[0]!.part === "seat" &&
        brake.contacts[0]!.support.kind === "prop", "contact windows on the deck");
  });
});

/**
 * Verify the public seat transitions on their authored clocks.
 *
 * Scenarios:
 * 1. A level chair takes the displayed seat bones on its fitted clock.
 *    A clock with no descent time refuses.
 * 2. A rise releases that seat at 0.9 s and reaches standing at 2.15 s.
 *    Standing and perched entries refuse on base. Missing armrests refuse
 *    on push.
 * 3. A scoot moves right by 5 cm while the seat bears across both events.
 * 4. A chair whose target changes at settlement uses the newly admitted arm
 *    and seat paths.
 *    Reversed events and excess planted reach are refused.
 *
 */
describe("base seat transitions", () => {
  /** A transition's named event, in action seconds. */
  function event(plan: IAutoMovieMotionHumanPrepared, name: string): number {
    const found = plan.events.find((entry): boolean => entry.name === name);
    assert.ok(found, name);
    return found.time;
  }

  /** The receiving seat's declared contact. */
  function seatWindow(
    plan: IAutoMovieMotionHumanPrepared,
  ): IAutoMovieMotionHumanPreparedContact {
    const found = plan.contacts.find(({ part }): boolean => part === "seat");
    assert.ok(found);
    assert.equal(found.kind, "seat");
    return found;
  }

  /** Verify a refusal at the authored input. */
  function refuses(
    kind: IAutoMovieMotionError["kind"],
    axis: string,
    task: () => IAutoMovieResult<unknown, IAutoMovieMotionError>,
  ): void {
    const refusal: IAutoMovieMotionError = readMotionFinding(task());
    assert.equal(refusal.kind, kind);
    assert.equal(refusal.axis, axis);
  }

  test("Verify the public seat transitions on their authored clocks", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const entry: IAutoMovieMotionHumanActionContext = motionActionContext(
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
    const measured = requireMotionValue(AutoMovieMotionHumanBase.prepareSeating(entry, { seat }));
    const down: IAutoMovieMotionHumanPhases<"start" | "end" | "lower" | "touch" | "settled"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(entry, {
      phases: [
        {
          name: "lower",
          length: measured.times.contact,
          fixed: true,
          event: false,
        },
        {
          name: "touch",
          length: measured.times.seated - measured.times.contact,
          fixed: true,
          event: false,
        },
        {
          name: "settled",
          length: measured.end - measured.times.seated,
          fixed: true,
          event: false,
        },
      ],
    }));
    const declined = AutoMovieMotionHumanBase.sitDown(entry, {
      phases: down,
      times: { seated: "lower" },
      seat,
    });
    assert.equal(declined.value, null);
    const finding = readMotionFinding(declined);
    assert.deepEqual([finding.kind, finding.path], ["parameter", "seated"]);
    const sitting: IAutoMovieMotionHumanPrepared =
      requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(entry, {
        phases: down,
        base: requireMotionValue(AutoMovieMotionHumanBase.sitDown(entry, {
          phases: down,
          times: { contact: "touch", seated: "settled" },
          seat,
        })),
        parts: [],
      }));
    const evaluate = AutoMovieMotionHumanEvaluator.prepareRead(body, sitting);
    const display = AutoMovieMotionHumanPosture.prepareDisplay(body);
    const seatFrame = body.surfaces.sockets.seat;
    const project =
      AutoMovieEngineKinematics.prepareResolveAutoMovieHumanoidSurfacePoint(
        seatFrame,
      );
    const bearing: IAutoMovieMotionHumanPreparedContact = seatWindow(sitting);
    const ended: IAutoMovieMotionHumanPrepared["ends"] = sitting.ends;
    assert.equal(ended?.kind, "seated");
    assert.ok(ended);
    assert.ok(nclose(event(sitting, "seatContact"), measured.times.contact));
    assert.ok(nclose(event(sitting, "seated"), measured.times.seated));
    assert.ok(nclose(bearing.start * sitting.end, measured.times.contact));
    const contact: IAutoMovieVector3 = socket(
      evaluate(measured.times.contact, [], undefined, entry.entry.posture),
    );
    assert.ok(nclose(contact.y, seat.at.y, AutoMovieEngineFilmTolerance.SITE));
    assert.ok(seat.at.z - seat.depth! < contact.z && contact.z < seat.at.z);

    const seated: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
      {
        posture: evaluate(sitting.end - 1e-6, [], undefined, entry.entry.posture),
        base: ended,
        supports: sitting.contacts.filter(({ end }): boolean => end === 1),
      },
    );
    const up: IAutoMovieMotionHumanPhases<"start" | "end" | "prepare" | "release" | "raised"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(seated, {
      phases: [
        { name: "prepare", length: 0.9, fixed: true, event: false },
        { name: "release", length: 1.25, fixed: true, event: false },
        { name: "raised", length: 0.35, fixed: true, event: false },
      ],
    }));
    const upTimes = { seatOff: "release", standing: "raised" } as const;
    const standing: IAutoMovieMotionHumanPrepared =
      requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(seated, {
        phases: up,
        base: requireMotionValue(AutoMovieMotionHumanBase.standUp(seated, {
          phases: up,
          times: upTimes,
        })),
        parts: [],
      }));
    assert.equal(standing.ends?.kind, "standing");
    assert.ok(nclose(event(standing, "seatOff"), 0.9));
    assert.ok(nclose(event(standing, "standing"), 2.15));
    const released: IAutoMovieMotionHumanPreparedContact = seatWindow(standing);
    assert.equal(released.start, 0);
    assert.ok(nclose(released.end * standing.end, 0.9));
    const readRise = AutoMovieMotionHumanEvaluator.prepareRead(body, standing);
    assert.ok(
      socket(readRise(standing.end - 1e-6, [], undefined, seated.entry.posture)).y >
        contact.y + 0.2,
      "the displayed seat bones rise clear of the chair",
    );
    for (const part of ["leftFoot", "rightFoot"] as const)
      assert.ok(
        standing.contacts.some(({ part: name, end, kind }): boolean =>
          name === part && end === 1 && kind === "plant",
        ),
      );
    refuses("base", "base", () =>
      AutoMovieMotionHumanBase.standUp(entry, { phases: up, times: upTimes }),
    );
    const perched: IAutoMovieMotionHumanActionContext = {
      ...seated,
      entry: {
        ...seated.entry,
        posture: {
          ...seated.entry.posture,
          root: {
            ...seated.entry.posture.root,
            y: seated.entry.posture.root.y + body.measure.shank,
          },
        },
        feet: {
          left: { ...seated.entry.feet.left, planted: false },
          right: { ...seated.entry.feet.right, planted: false },
        },
      },
    };
    const perchedFinding = readMotionFinding(AutoMovieMotionHumanBase.standUp(perched, { phases: up, times: upTimes }));
    assert.deepEqual([perchedFinding.kind, perchedFinding.path], ["base", "base"]);
    const missingArmrests = readMotionFinding(
      AutoMovieMotionHumanBase.standUp(seated, {
        phases: up,
        times: upTimes,
        push: "armrests",
      }),
    );
    assert.deepEqual([missingArmrests.kind, missingArmrests.path], ["affordance", "push"]);

    const across: IAutoMovieMotionHumanPhases<"start" | "end" | "ease" | "move" | "load"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(seated, {
      phases: [
        { name: "ease", length: 0.16, fixed: true, event: false },
        { name: "move", length: 0.55, fixed: true, event: false },
        { name: "load", length: 0.19, fixed: true, event: false },
      ],
    }));
    const acrossTimes = { seatOff: "move", seatContact: "load" } as const;
    const shifting: IAutoMovieMotionHumanPrepared =
      requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(seated, {
        phases: across,
        base: requireMotionValue(AutoMovieMotionHumanBase.scoot(seated, {
          phases: across,
          times: acrossTimes,
          by: 0.05,
        })),
        parts: [],
      }));
    assert.equal(shifting.ends, seated.entry.base);
    assert.ok(nclose(event(shifting, "seatOff"), 0.16));
    assert.ok(nclose(event(shifting, "seatContact"), 0.71));
    const slide: IAutoMovieMotionHumanPreparedContact = seatWindow(shifting);
    assert.equal(slide.start, 0);
    assert.equal(slide.end, 1);
    const read = AutoMovieMotionHumanEvaluator.prepareRead(body, shifting);
    const initial: IAutoMovieVector3 = socket(seated.entry.posture);
    const final: IAutoMovieVector3 = socket(
      read(shifting.end - 1e-6, [], undefined, seated.entry.posture),
    );
    assert.ok(
      nclose(final.x, initial.x - 0.05, AutoMovieEngineFilmTolerance.SITE),
    );
    assert.ok(nclose(final.y, initial.y, AutoMovieEngineFilmTolerance.SITE));
    const ordering = readMotionFinding(
      AutoMovieMotionHumanBase.scoot(seated, {
        phases: across,
        times: { seatOff: "load", seatContact: "move" },
        by: 0.05,
      }),
    );
    assert.deepEqual([ordering.kind, ordering.path], ["parameter", "at"]);
    const beyond = readMotionFinding(
      AutoMovieMotionHumanBase.scoot(seated, {
        phases: across,
        times: acrossTimes,
        by: body.measure.thigh,
      }),
    );
    assert.deepEqual([beyond.kind, beyond.path], ["parameter", "by"]);

    const correction: number = 0.015;
    const moved: IAutoMovieMotionHumanSeated.ISeat = {
      ...seat,
      at: { ...seat.at, z: seat.at.z + correction },
    };
    const stationary: AutoMovieMotionHumanPerformance = placed(moved);
    const corrected: AutoMovieMotionHumanPerformance = placed(seat);
    const settledBones: (t: number) => IAutoMovieResolvedBones =
      corrected.bones("sitter");
    const expectedBones: (t: number) => IAutoMovieResolvedBones =
      stationary.bones("sitter");
    assert.ok(nclose(corrected.end, stationary.end));
    const angleTolerance: number = (AutoMovieEngineRomTolerance * Math.PI) / 180;
    for (const t of [corrected.end, 0, measured.times.contact, corrected.end]) {
      const shown: IAutoMovieResolvedBones = settledBones(t);
      const expected: IAutoMovieResolvedBones = expectedBones(t);
      assert.equal(shown.length, expected.length);
      for (const [index, bone] of shown.entries()) {
        const target: IAutoMovieResolvedBone | undefined = expected[index];
        assert.equal(bone?.bone, target?.bone);
        if (bone === undefined || target === undefined) continue;
        assert.ok(
          AutoMovieEngineVector3.distance(bone.worldPosition, target.worldPosition) <=
            AutoMovieEngineFilmTolerance.REFINEMENT,
        );
        assert.ok(
          AutoMovieEngineQuaternion.angle(bone.worldRotation, target.worldRotation) <=
            angleTolerance,
        );
        assert.ok(
          AutoMovieEngineQuaternion.angle(bone.localRotation, target.localRotation) <=
            angleTolerance,
        );
      }
    }
    assert.ok(
      nclose(
        project(settledBones(corrected.end)[AutoMovieEngineBoneIndex[seatFrame.bone]]!).z,
        socket(measured.read(measured.end)).z + correction,
        AutoMovieEngineFilmTolerance.SITE,
      ),
    );

    function placed(
      provisional: IAutoMovieMotionHumanSeated.ISeat,
    ): AutoMovieMotionHumanPerformance {
      return new AutoMovieMotionHumanPerformance({
        seed: "seat settlement",
        performers: [{
          subject: "sitter",
          body,
          at: { x: 0, y: 0, z: 0 },
          yaw: 0,
          proficiency: { type: "level", level: "trained" },
        }],
        composition: AutoMovieMotionHumanChain.subject("sitter").play({
          name: "seat",
          params: {},
          template(context: IAutoMovieMotionHumanActionContext): IAutoMovieMotionHumanPrepared {
            const prepared = requireMotionValue(AutoMovieMotionHumanBase.prepareSeating(context, {
              seat: context.settled === true ? moved : provisional,
            }));
            return requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
              phases: requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
                phases: [{ name: "sit", length: prepared.end, fixed: true, event: false }],
              })),
              base: prepared.part,
              parts: [],
            }));
          },
        }).node,
      });
    }

    function socket(posture: IAutoMovieMotionHumanPosture): IAutoMovieVector3 {
      const pose: IAutoMoviePose = display(posture);
      return project(
        body.poseResolution.resolveMap(pose)[AutoMovieEngineBoneIndex[seatFrame.bone]]!,
      );
    }
  });
});

/**
 * Pin the seated contact under a moving carrier and the pump's turn timing.
 *
 * Scenarios:
 * 1. An ordinary seated entry bears on the stock seat with both feet flat.
 *    The seat moves while both displayed feet stay on the floor.
 * 2. After a nonzero film offset, the seat moves on film seconds and the knees
 *    alternate around action-local turn cues.
 * 3. A seat without a published cycle refuses a pump.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Covers the two clocks, the displayed seat and floor contacts, and the missing-cycle refusal.
 * @evidence contracts/development/testing.md#behavioral-verification Prepares the seated entry, ride and pump with the public base commands, then reads the stock body's displayed seat, knees and feet.
 * @evidence contracts/development/testing.md#independent-expectations The seat face and level floor set the entry supports. The authored cosine and placed film turn instants set the expected ride and pump.
 */
describe("base seated carrier", () => {
  test("Pin the seated contact under a moving carrier and the pump's turn timing", async () => {
    const body = await humanFixtureBody("m-average");
    const stood = motionActionContext(body, {});
    const display = AutoMovieMotionHumanPosture.prepareDisplay(body);
    const sites = body.surfaces.sockets;
    const { shank, thigh } = body.measure;
    const seat = { type: "site", entity: "swing", site: "seat" } as const;
    // With the thigh level and the shank vertical, the physical sole offset
    // and the seat socket's depth set the seat's height above the floor.
    const clearance: number = shank - sites.soleLeft.point.y + sites.seat.point.y;
    const model = AutoMovieArchetypeSwing.seat(
      requireArchetypeFixture(AutoMovieArchetypeSwing.create({ clearance, seatDepth: 0.22 }, 1)),
    );
    const affordance = model.affordance(seat.site);
    const depth: number = model.dimensions.depth!;
    const frontEdge: IAutoMovieVector3 = {
      x: 0,
      y: clearance,
      // The shallow seat ends about halfway from the hips to the knees.
      z:
        (stood.entry.feet.left.ankle.z + stood.entry.feet.right.ankle.z - thigh) /
        2,
    };
    const seating = requireMotionValue(AutoMovieMotionHumanBase.prepareSeating(
      stood,
      { seat: { at: frontEdge, yaw: 0, depth } },
      { contact: 3.2, seated: 5.7, end: 6.7 },
    ));
    const base = seating.part.ends;
    assert.equal(base?.kind, "seated");
    assert.ok(base);
    const seated: IAutoMovieMotionHumanPosture = seating.read(
      seating.times.seated,
    );
    const entryPose = display(seated);
    // Bake the entry so the ride has to carry the floor plants itself.
    const entry: IAutoMovieMotionHumanPosture = {
      ...seated,
      joints: Object.fromEntries(
        entryPose.joints.map(({ bone, flexion, abduction, twist }) => [
          bone,
          [flexion ?? 0, abduction ?? 0, twist ?? 0] as const,
        ]),
      ),
      limbs: {},
    };
    const footSites = [
      "heelLeft",
      "soleLeft",
      "ballLeft",
      "toeLeft",
      "heelRight",
      "soleRight",
      "ballRight",
      "toeRight",
    ] as const;
    const bones = body.poseResolution.prepareBones([
      sites.seat.bone,
      ...footSites.map((site) => sites[site].bone),
    ]);
    const projectSeat = AutoMovieEngineKinematics.prepareResolveAutoMovieHumanoidSurfacePoint(
      sites.seat,
    );
    const soles = footSites.map((id) => {
      const site: IAutoMovieHumanoidSurfaces.IFrame = sites[id];
      return {
        id,
        bone: AutoMovieEngineBoneIndex[site.bone],
        point: AutoMovieEngineKinematics.prepareResolveAutoMovieHumanoidSurfacePoint(
          site,
        ),
      };
    });
    const entering = bones.map(entryPose);
    const enteringSeat = seatPoint(entering);
    assert.ok(
      nclose(enteringSeat.y, frontEdge.y, AutoMovieEngineFilmTolerance.SITE),
      `the entering seat socket is on the seat face (${enteringSeat.y} m)`,
    );
    assert.ok(
      frontEdge.z - depth < enteringSeat.z && enteringSeat.z < frontEdge.z,
    );
    const enteringSoles = soles.map(({ id, bone, point }) => {
      const sole: IAutoMovieVector3 = point(entering[bone]!);
      assert.ok(
        nclose(sole.y, 0, AutoMovieEngineFilmTolerance.RIGID),
        `${id} enters on the floor (${sole.y} m)`,
      );
      return sole;
    });

    const carrierStart = 4;
    const offset = 4.25;
    const duration = 2.25;
    const pivot = AutoMovieEngineVector3.subtract(
      frontEdge,
      affordance.frame.translation,
    );
    const rotation = AutoMovieEngineQuaternion.identity();
    const openingShift = shift(offset);
    const cycle = AutoMovieEngineMotionCycle.prepareFromTime({
      name: "swing",
      start: carrierStart,
      frequency: 0.5,
    });
    assert.ok(cycle.success);
    const turns: Readonly<Partial<Record<string, number>>> = {
      turn1: 5,
      turn2: 6,
      turn3: 7,
    };
    const carrier: IAutoMovieMotionEntityReader = {
      entity: seat.entity,
      root: frame,
      site: (siteId) => {
        assert.equal(siteId, seat.site);
        return (film) => ({
          position: AutoMovieEngineVector3.add(
            frame(film).position,
            affordance.frame.translation,
          ),
          rotation,
        });
      },
      link: () => {
        throw new Error("The swing fixture has no rig links");
      },
      segment: () => {
        throw new Error("The swing fixture has no rig segments");
      },
      rate: () => () => null,
      cycle: (name) => name === "swing" ? cycle.value : undefined,
      instant: (name) => turns[name],
      claims: () => [],
      restsThrough: () => false,
    };
    const grounded = motionActionContext(
      body,
      {},
      {
        base,
        posture: entry,
        pose: entryPose,
        supports: seating.part.contacts.filter(
          ({ end, kind }): boolean => end === 1 && kind === "plant",
        ),
        offset,
        props: [
          {
            subject: seat.entity,
            frame: frame(offset),
            affordances: [affordance],
            points: {},
            motion: frame,
          },
        ],
      },
    );
    const phases: IAutoMovieMotionHumanPhases<"start" | "end" | "travel"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(grounded, {
      phases: [{ name: "travel", length: duration, fixed: true, event: false }],
    }));
    const ride: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(grounded, {
      phases,
      base: requireMotionValue(AutoMovieMotionHumanBase.ride(grounded, {
        phases,
        site: seat,
        posture: "seat",
        share: 0,
      })),
      parts: [],
    }));
    assert.equal(ride.ends?.kind, "seated");
    assert.ok(
      ride.contacts.some(
        ({ part, kind, start, end, support }): boolean =>
          part === "seat" &&
          kind === "seat" &&
          start === 0 &&
          end === 1 &&
          support.kind === "prop" &&
          support.subject === seat.entity &&
          support.point === seat.site,
      ),
      "the swing seat bears the rider throughout",
    );
    for (const part of ["leftFoot", "rightFoot"] as const)
      assert.ok(
        ride.contacts.some((contact) =>
          contact.part === part &&
          contact.kind === "plant" &&
          contact.support.kind === "ground" &&
          contact.start === 0 &&
          contact.end === 1,
        ),
        `${part} bears on the floor throughout`,
      );
    const riding = AutoMovieMotionHumanEvaluator.prepareRead(body, ride);
    for (const time of [0, 0.375, 0.75, 1.25, 1.75, 2.125]) {
      const posture = riding(time, [], undefined, entry);
      const shown = bones.map(display(posture));
      const delta = shift(offset + time) - openingShift;
      assert.ok(
        vclose(
          seatPoint(shown),
          { ...enteringSeat, z: enteringSeat.z + delta },
          AutoMovieEngineFilmTolerance.SITE,
        ),
        `the displayed rider sits on the moving seat at ${time}s`,
      );
      for (const [i, { id, bone, point }] of soles.entries()) {
        const sole = point(shown[bone]!);
        assert.ok(
          nclose(sole.y, 0, AutoMovieEngineFilmTolerance.RIGID),
          `${id} stays on the floor at ${time}s (${sole.y} m)`,
        );
        assert.ok(
          vclose(sole, enteringSoles[i]!, AutoMovieEngineFilmTolerance.SLIP),
          `${id} stays planted at ${time}s`,
        );
      }
    }

    const context: IAutoMovieMotionHumanActionContext = {
      ...grounded,
      entity(subject: string): IAutoMovieMotionEntityReader {
        assert.equal(subject, seat.entity);
        return carrier;
      },
    };
    const swing: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
      phases,
      base: AutoMovieMotionHumanBase.pump(context, {
        phases,
        seat,
        start: "start",
        end: "end",
        lean: 20,
      }),
      parts: [],
    }));
    assert.deepEqual(
      swing.events
        .filter(({ name }): boolean => name.startsWith("turn"))
        .map(({ name, time }) => ({ name, time })),
      [{ name: "turn1", time: 0.75 }, { name: "turn2", time: 1.75 }],
    );
    const pump = AutoMovieMotionHumanEvaluator.prepareRead(body, swing);
    assert.equal(swing.inputs.length, 1);
    const readSeat: ReturnType<typeof AutoMovieMotionHumanFrame.prepareSample> = AutoMovieMotionHumanFrame.prepareSample(
      context,
      swing.inputs[0]!,
    );
    assert.ok(vclose(requireMotionValue(readSeat(0)).transform.position, frontEdge, 1e-9));
    // A quarter second away from each turn is outside the knee transition.
    for (const [time, flexion] of [
      [0.5, 15],
      [1, 90],
      [2, 15],
    ] as const) {
      const film = offset + time;
      const posture: IAutoMovieMotionHumanPosture = pump(time, [requireMotionValue(readSeat(time))], undefined, entry);
      assert.ok(
        nclose(posture.root.z - entry.root.z, shift(film) - openingShift, 1e-9),
        `the pump follows the seat at film second ${film}`,
      );
      const pose = display(posture);
      for (const bone of ["leftLowerLeg", "rightLowerLeg"] as const) {
        const angle = pose.joints.find((joint) => joint.bone === bone)?.flexion;
        assert.ok(
          angle !== null &&
          angle !== undefined &&
          nclose(angle, flexion, AutoMovieEngineFilmTolerance.REFINEMENT_ANGLE),
          `${bone} shows ${flexion} degrees of flexion at action second ${time}`,
        );
      }
    }
    const refused: ReturnType<typeof AutoMovieMotionHumanBase.pump> =
      AutoMovieMotionHumanBase.pump(grounded, {
        phases,
        seat,
        start: "start",
        end: "end",
      });
    assert.equal(refused.value, null);
    assert.deepEqual(motionFindingPair(refused), ["participant", "seat"]);

    function seatPoint(shown: IAutoMovieResolvedBones): IAutoMovieVector3 {
      return projectSeat(shown[AutoMovieEngineBoneIndex[sites.seat.bone]]!);
    }

    // Six centimetres of travel over each half swing keeps the floor plants reachable.
    function shift(film: number): number {
      return -0.03 * Math.cos(Math.PI * (film - carrierStart));
    }

    function frame(film: number): IAutoMovieRigidTransform {
      return {
        position: { ...pivot, z: pivot.z + shift(film) - openingShift },
        rotation,
      };
    }
  });
});

/**
 * `AutoMovieMotionHumanBase.route` measures a walk or run to a floor frame, and
 * `travel` performs that same route between two instants of an act, standing
 * still before and at rest after.
 *
 * On a trained m-average performer standing at the origin facing +Z, with a 2 m
 * route to a frame turned 30° left, laid out as a still wait of 0.4 s, the
 * travel phase of the route's measured seconds and a still rest of 0.5 s:
 *
 * Scenarios:
 *
 * 1. Route and travel agree: the travel's `lastFootfall` event falls exactly
 *    `route.lastFootfall` after `from`, its `arrive` event exactly
 *    `route.duration` after `from`, and it has `route.steps` heel strikes.
 * 2. The act opens on the entry posture and the first step leaves from it (no pop
 *    at the start or at `from`); every sample before `from` is the entry
 *    exactly. From the arrival a quiet stand keeps the walk's last plants while
 *    the pelvis settles over the feet, as the entry's stand held it, within the
 *    stand's sway. Samples before 0 and after the duration clamp to the ends.
 * 3. Shifting `from` by a longer wait shifts the whole walk by the same seconds:
 *    postures at `from + s` and event seconds after `from` agree to binary64
 *    rounding for two waits (time-shift invariance).
 * 4. Translating the performer and the target by one floor vector translates every
 *    root by that vector and keeps every yaw (translation invariance).
 * 5. The arrival stands on the target: the final yaw is the target's heading and
 *    the ankles' midpoint stands on the target's floor point.
 * 6. Both feet bear from the act's start until the first toe-off and from the last
 *    heel strike to the act's end: a window open at the walk's start or end
 *    stays open to the act's.
 * 7. Pace orders the measured seconds of a 6 m route: slow > normal > fast and jog
 *    > run > sprint. A faster manner (`pace` 1.5) takes fewer seconds than a
 *    slower one (0.75). An empty
 *    `gait` walks as the pace does, a gait of a lower Froude number takes more
 *    seconds, and a gait with a running pace is refused with `parameter` (axis
 *    `gait`).
 * 8. `facing` toward a point keeps the chest on that point while the body walks
 *    sideways along it.
 * 9. Refusals: `base` (axis `base`) for a body entered seated; `parameter` (axis
 *    `from`) for a window 1 µs shorter than the route, with the latest opening
 *    second `to - seconds` as the feasible maximum, and no feasible value when
 *    even the act's start is too late; a window exactly the route's seconds is
 *    accepted.
 * 10. Sample order: samples read forward, backward and shuffled are
 *     identical.
 *
 * @evidence contracts/development/common.md#meaningful-documentation The scenarios name the agreement, the holds, the invariances, the arrival, the contact windows, the pace order, the facing, the refusals and sample order.
 * @evidence contracts/development/testing.md#behavioral-verification Calls the public route and travel owners and reads only the plans' postures, events, contact windows and refusals.
 * @evidence contracts/development/testing.md#independent-expectations Expectations are the route's own measure, exact time-shift and translation relations, the target frame's heading and position, and the documented pace order, never stored outputs.
 */
describe("base travel", () => {
  /** A grip without its prop cannot certify a walk or its custody windows. */
  test("reports an absent carried pole at the opening grip", async (): Promise<void> => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const context: IAutoMovieMotionHumanActionContext = motionActionContext(body, {}, {
      offset: 3,
      holds: { right: "pole" },
    });
    const routed: ReturnType<typeof AutoMovieMotionHumanBase.route> =
      AutoMovieMotionHumanBase.route(context, {
        target: frame({ x: 0, y: 0, z: 2 }, 0),
      });
    assert.equal(routed.success, false);
    assert.equal(routed.value, null);
    const finding: IAutoMovieMotionError = readMotionFinding(routed);
    assert.deepEqual(
      [finding.kind, finding.axis, finding.value, finding.location?.filmTime],
      ["affordance", "prop", "pole", 3],
    );
  });

  /** A slot can follow the complete speed marks before a refused stop. */
  test("retains walking steps through the last admitted station mark", async (): Promise<void> => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const context: IAutoMovieMotionHumanActionContext = motionActionContext(body, {}, { offset: 3 });
    // Accelerate at 1 m/s², coast for two seconds, then brake almost to rest.
    // These dyadic speeds exhaust the path exactly, leaving no stopping stretch.
    const residual: number = 1 / 65536;
    const distance: number = 3 - residual * residual / 2;
    const routed: ReturnType<typeof AutoMovieMotionHumanBase.route> =
      AutoMovieMotionHumanBase.route(context, {
        target: frame({ x: 0, y: 0, z: 6 }, 0),
        station: {
          formation: {
            blocks: [{ count: 1, layout: { kind: "line", files: 1, ranks: 1, spacing: { lateral: 1, depth: 1 } } }],
            frame: {
              kind: "path",
              start: 3,
              acceleration: 1,
              via: [{ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: distance }],
              speed: { marks: [{ time: 3, speed: 1 }, { time: 6, speed: residual }] },
            },
          },
          slot: 0,
          end: 10,
        },
      });
    assert.equal(routed.success, false);
    assert.equal(readMotionFinding(routed).axis, "frame.speed");
    assert.ok(routed.value !== null);
    assert.ok(routed.value.steps > 0);
    assert.ok(routed.value.duration > 0 && routed.value.duration <= 4 - residual);
    assert.ok(routed.value.lastFootfall <= routed.value.duration);
  });

  /** A timed station needs a real guide at its first sample, before any leg can play. */
  test("reports a missing formation guide at the route opening", async (): Promise<void> => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const context: IAutoMovieMotionHumanActionContext = motionActionContext(body, {}, { offset: 3 });
    const routed: ReturnType<typeof AutoMovieMotionHumanBase.route> =
      AutoMovieMotionHumanBase.route(context, {
        target: frame({ x: 0, y: 0, z: 2 }, 0),
        station: {
          formation: {
            blocks: [{ count: 1, layout: { kind: "line", files: 1, ranks: 1, spacing: { lateral: 1, depth: 1 } } }],
            frame: { kind: "guide", subject: "absent" },
          },
          slot: 0,
          end: 5,
        },
      });
    assert.equal(routed.success, false);
    assert.equal(routed.value, null);
    const finding: IAutoMovieMotionError = readMotionFinding(routed);
    assert.deepEqual(
      [finding.kind, finding.axis, finding.value, finding.location?.filmTime],
      ["participant", "performer", "absent", 3],
    );
  });

  /** The sampling step, seconds. */
  const STEP: number = 1 / 30;

  /** The still wait before the first step in the reference act, seconds. */
  const WAIT: number = 0.4;

  /** The still rest after the arrival in the reference act, seconds. */
  const REST: number = 0.5;

  interface TravelObservation {
    native(time: number): IAutoMovieMotionHumanPosture;
    duration: number;
    events: readonly IAutoMovieMotionEvent[];
    contacts: readonly IAutoMovieMotionHumanPreparedContact[];
    posture(time: number): {
      root: IAutoMovieVector3;
      yaw: number;
      leftAnkle: IAutoMovieVector3;
      rightAnkle: IAutoMovieVector3;
    };
  }

  /** A travel act and the second its first step opens. */
  interface IAct {
    /** The base plan. */
    plan: TravelObservation;

    /** The second `from` falls at. */
    from: number;
  }

  /**
   * Lay out a still wait, a travel phase and a still rest, and travel the route
   * over the travel phase.
   *
   * @param context The occurrence's context.
   * @param route The route.
   * @param length The travel phase's length, seconds.
   * @param wait The still wait before it, seconds.
   * @returns The plan and the opening second.
   */
  function prepareTravel(
    context: IAutoMovieMotionHumanActionContext,
    route: IAutoMovieMotionHumanBase.IRoute,
    length: number,
    wait: number,
  ) {
    const phases: IAutoMovieMotionHumanPhases<"start" | "end" | "wait" | "walk" | "rest"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
      phases: [
        { name: "wait", length: wait, still: true, event: false },
        { name: "walk", length, fixed: true },
        { name: "rest", length: REST, still: true },
      ],
    }));
    const result = AutoMovieMotionHumanBase.travel(context, {
      ...route,
      phases,
      start: "walk",
      end: "rest",
    });
    return { phases, result };
  }
  function travel(
    context: IAutoMovieMotionHumanActionContext,
    route: IAutoMovieMotionHumanBase.IRoute,
    length: number,
    wait: number,
  ): IAct {
    const { phases, result } = prepareTravel(context, route, length, wait);
    const base = requireMotionValue(result);
    const native = base.tracks.find((track) => track.type === "posture");
    if (native?.type !== "posture") throw new Error("Travel must supply its authored route");
    const motion: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
      phases,
      base,
      parts: [],
    }));
    const read = AutoMovieMotionHumanEvaluator.prepareRead(context.body, motion);
    const display = AutoMovieMotionHumanPosture.prepareDisplay(context.body);
    const feet = context.body.poseResolution.prepareBones([
      "leftFoot",
      "rightFoot",
    ]);
    return {
      plan: {
        duration: motion.end,
        native: native.read,
        events: base.events,
        contacts: motion.contacts,
        posture(time) {
          const posture = time >= motion.end
            ? native.read(time)
            : read(time, [], undefined, context.entry.posture);
          const bones = feet.map(display(posture));
          return {
            ...posture,
            leftAnkle: bones[AutoMovieEngineBoneIndex.leftFoot]!.worldPosition,
            rightAnkle: bones[AutoMovieEngineBoneIndex.rightFoot]!.worldPosition,
          };
        },
      },
      from: phases.time("walk"),
    };
  }

  /**
   * A world frame on the floor at a point, turned about +Y.
   *
   * @param position The point, metres.
   * @param heading Degrees about +Y, positive toward the performer's left.
   * @returns The frame target.
   */
  function frame(
    position: IAutoMovieVector3,
    heading: number,
  ): IAutoMovieMotionFrameTarget {
    const half: number = (heading * Math.PI) / 360;
    return {
      type: "world",
      transform: {
        position,
        rotation: { x: 0, y: Math.sin(half), z: 0, w: Math.cos(half) },
      },
    };
  }

  /**
   * The second a named event falls at.
   *
   * @param plan The plan.
   * @param name The event's name.
   * @returns Its second, or NaN when the plan has no such event.
   */
  function eventAt(plan: TravelObservation, name: string): number {
    return plan.events.find(
      (e) => e.name === name,
    )?.time ?? NaN;
  }

  /**
   * Whether a foot's plant window is open at a share of the plan.
   *
   * @param plan The plan.
   * @param side The foot.
   * @param share The share of the plan's duration.
   * @returns Whether a plant window of that foot contains the share.
   */
  function planted(
    plan: TravelObservation,
    side: "left" | "right",
    share: number,
  ): boolean {
    return plan.contacts.some(
      (window: IAutoMovieMotionHumanPreparedContact): boolean =>
        window.part === `${side}Foot` &&
        window.kind === "plant" &&
        share >= window.start &&
        share <= window.end,
    );
  }

  test("`AutoMovieMotionHumanBase.route` measures a walk or run to a floor frame, and `travel` performs that same route between two instants of an act, standing still before and at rest after", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const context: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
    );
    const target: IAutoMovieMotionFrameTarget = frame({ x: 0.6, y: 0, z: 2 }, 30);
    const route: IAutoMovieMotionHumanBase.IRoute = { target };
    const measured: IAutoMovieMotionHumanBase.IRouted =
      requireMotionValue(AutoMovieMotionHumanBase.route(context, route));
    const act: IAct = travel(context, route, measured.duration, WAIT);
    const { plan, from } = act;

    // 1: route and travel agree.
    assert.ok(nclose(eventAt(plan, "lastFootfall") - from, measured.lastFootfall, 1e-9), "the travel's last footfall falls the route's last footfall after from");
    assert.ok(nclose(eventAt(plan, "arrive") - from, measured.duration, 1e-9), "the travel arrives the route's seconds after from");
    assert.deepEqual(plan.events.filter((e) => /HeelStrike\d+$/.test(e.name)).length, measured.steps, "the travel makes the route's steps");

    // 2: still before from and after the arrival, clamped outside the act (the
    // opening on the entry is asserted last).
    const first: string = JSON.stringify(plan.posture(0));
    const arrival: number = from + measured.duration;
    const landed = plan.posture(arrival);
    let before: boolean = true;
    let kept: boolean = true;
    for (let t: number = 0; t <= plan.duration + 1e-12; t += STEP) {
      if (t < from) before &&= JSON.stringify(plan.posture(t)) === first;
      if (t >= arrival) {
        const p = plan.posture(t);
        // The stand keeps the walk's flat plants: its leg goals are those
        // placements, up to binary64 rounding.
        kept &&=
          vclose(p.leftAnkle, landed.leftAnkle, 1e-9) &&
          vclose(p.rightAnkle, landed.rightAnkle, 1e-9);
      }
    }
    assert.ok(before, "the body holds the entry until from");
    assert.ok(kept, "after the arrival the feet keep the walk's last plants");
    const settled = plan.posture(plan.duration);
    const feet: IAutoMovieVector3 = AutoMovieEngineVector3.prepareLerp(
      settled.leftAnkle,
      settled.rightAnkle,
    )(0.5);
    const entryFeet: IAutoMovieVector3 = AutoMovieEngineVector3.prepareLerp(
      context.entry.feet.left.ankle,
      context.entry.feet.right.ankle,
    )(0.5);
    const entryOffset: number = Math.hypot(
      context.entry.posture.root.x - entryFeet.x,
      context.entry.posture.root.z - entryFeet.z,
    );
    assert.ok(Math.hypot(settled.root.x - feet.x, settled.root.z - feet.z) <=
        entryOffset + 0.01, "the stand after the arrival settles the pelvis over the feet");
    assert.ok(JSON.stringify(plan.native(-0.25)) === JSON.stringify(plan.native(0)) &&
        JSON.stringify(plan.native(plan.duration + 0.25)) === JSON.stringify(plan.native(plan.duration)), "samples outside the act clamp to its ends");

    // 3: time-shift invariance.
    const later: IAct = travel(context, route, measured.duration, WAIT + 0.7);
    let shifted: boolean = true;
    for (let s: number = 0; s <= measured.duration; s += STEP) {
      const a = plan.posture(from + s);
      const b = later.plan.posture(later.from + s);
      // `(from + s) - from` differs from `s` by binary64 rounding (about
      // 1e-16 s); 1e-9 bounds what that moves a walk of about 1.5 m/s.
      shifted &&=
        vclose(a.root, b.root, 1e-9) &&
        nclose(a.yaw, b.yaw, 1e-9) &&
        vclose(a.leftAnkle, b.leftAnkle, 1e-9) &&
        vclose(a.rightAnkle, b.rightAnkle, 1e-9);
    }
    assert.ok(shifted, "a later from shifts the whole walk");
    assert.ok(plan.events.length === later.plan.events.length &&
        plan.events.every((e, i) =>
          nclose(
            e.time - from,
            later.plan.events[i]!.time - later.from,
            1e-9,
          ),
        ), "a later from shifts every event by the same seconds");

    // 4: translation invariance.
    const offset: IAutoMovieVector3 = { x: -1.3, y: 0, z: 2.1 };
    const moved: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
      { at: offset },
    );
    const movedRoute: IAutoMovieMotionHumanBase.IRoute = {
      target: frame({ x: 0.6 + offset.x, y: 0, z: 2 + offset.z }, 30),
    };
    const translated: IAct = travel(
      moved,
      movedRoute,
      requireMotionValue(AutoMovieMotionHumanBase.route(moved, movedRoute)).duration,
      WAIT,
    );
    let translates: boolean = nclose(
      translated.plan.duration,
      plan.duration,
      1e-9,
    );
    for (let t: number = 0; t <= plan.duration; t += STEP) {
      const a = plan.posture(t);
      const b = translated.plan.posture(t);
      // Positions near 2 m carry binary64 rounding of about 1e-15 m per
      // operation; 1e-7 m bounds the walk solver's accumulated rounding.
      translates &&=
        nclose(b.root.x - offset.x, a.root.x, 1e-7) &&
        nclose(b.root.y, a.root.y, 1e-7) &&
        nclose(b.root.z - offset.z, a.root.z, 1e-7) &&
        nclose(b.yaw, a.yaw, 1e-7);
    }
    assert.ok(translates, "translating the performer and the target translates the walk");

    // 5: the arrival stands on the target.
    const rest = plan.posture(plan.duration);
    assert.ok(nclose(rest.yaw, 30, 0.5), `the arrival faces 30 degrees, reading ${rest.yaw} degrees`);
    const ankles: IAutoMovieVector3 = AutoMovieEngineVector3.prepareLerp(
      rest.leftAnkle,
      rest.rightAnkle,
    )(0.5);
    assert.ok(nclose(ankles.x, 0.6, 1e-9) && nclose(ankles.z, 2, 1e-9), "the arrival stands the ankles' midpoint on the target's floor point");

    // 6: both feet bear before the first toe-off and after the last strike.
    const firstToeOff: number = Math.min(
      ...plan.events.filter((e) => /ToeOff\d+$/.test(e.name)).map((e) => e.time / plan.duration),
    );
    const lastStrike: number = Math.max(
      ...plan.events
        .filter((e) => /HeelStrike\d+$/.test(e.name))
        .map((e) => e.time / plan.duration),
    );
    assert.ok((["left", "right"] as const).every(
        (side) =>
          planted(plan, side, 0) && planted(plan, side, firstToeOff - 1e-6),
      ), "both feet bear from the act's start to the first toe-off");
    assert.ok((["left", "right"] as const).every(
        (side) =>
          planted(plan, side, lastStrike + 1e-6) && planted(plan, side, 1),
      ), "both feet bear from the last heel strike to the act's end");

    // 7: pace and manner order the measured seconds.
    const far: IAutoMovieMotionFrameTarget = frame({ x: 0, y: 0, z: 6 }, 0);
    const seconds = (props: Partial<IAutoMovieMotionHumanBase.IRoute>): number =>
      requireMotionValue(AutoMovieMotionHumanBase.route(context, { target: far, ...props })).duration;
    assert.ok(seconds({ pace: "slow" }) > seconds({ pace: "normal" }) &&
        seconds({ pace: "normal" }) > seconds({ pace: "fast" }), "a faster walking pace takes fewer seconds");
    assert.ok(seconds({ pace: "jog" }) > seconds({ pace: "run" }) &&
        seconds({ pace: "run" }) > seconds({ pace: "sprint" }), "a faster running pace takes fewer seconds");
    assert.ok(seconds({ manner: { pace: 1.5 } }) < seconds({ manner: { pace: 0.75 } }), "a faster manner takes fewer seconds");

    // 7, continued: a styled walk's gait laid over the pace's.
    assert.deepEqual(JSON.stringify(
        requireMotionValue(AutoMovieMotionHumanBase.route(context, { target: far, gait: {} })),
      ), JSON.stringify(requireMotionValue(AutoMovieMotionHumanBase.route(context, { target: far }))), "an empty gait walks as the pace does");
    assert.ok(seconds({ gait: { froude: 0.1 } }) > seconds({}), "a gait of a lower Froude number takes more seconds");
    assert.deepEqual(JSON.stringify(
        requireMotionValue(AutoMovieMotionHumanBase.route(context, {
          target: far,
          pace: "run",
          gait: {},
        })),
      ), JSON.stringify(
        requireMotionValue(AutoMovieMotionHumanBase.route(context, { target: far, pace: "run" })),
      ), "an empty gait runs as the running pace does");
    assert.ok(seconds({ pace: "run", gait: { froude: 0.6 } }) > seconds({ pace: "run" }), "a running gait of a lower Froude number takes more seconds");

    // 7, continued: the walk's own scales and its bounds.
    const steps = (props: Partial<IAutoMovieMotionHumanBase.IRoute>): number =>
      requireMotionValue(AutoMovieMotionHumanBase.route(context, { target: far, ...props })).steps;
    assert.ok(steps({ stride: 0.7 }) > steps({ stride: 1.2 }) &&
        steps({ pace: "run", stride: 0.7 }) > steps({ pace: "run", stride: 1.2 }), "a shorter stride takes more steps than a longer one, walking or running");
    for (const [axis, props] of [
      ["stride", { stride: 2 }],
      ["armSwing", { armSwing: 3 }],
      ["elbows", { elbows: 31 }],
    ] as const) {
      const out = AutoMovieMotionHumanBase.route(context, { target: far, ...props });
      assert.deepEqual(motionFindingPair(out), ["parameter", axis], `${axis} outside its range is refused on ${axis}`);
      assert.equal(out.value, null);
    }
    // The gait reads the beat track. An empty track leaves the ordinary clock.
    const tracks: string[] = [];
    const listening: IAutoMovieMotionHumanActionContext = {
      ...context,
      cue: (track: string) => {
        tracks.push(track);
        return { success: true, value: [] };
      },
    };
    const emptyBeat: Extract<ReturnType<typeof AutoMovieMotionHumanBase.route>, { success: true }>["value"] =
      requireMotionValue(AutoMovieMotionHumanBase.route(listening, {
        target: far,
        cadence: { cue: "drum" },
      }));
    const freeBeat: typeof emptyBeat =
      requireMotionValue(AutoMovieMotionHumanBase.route(listening, { target: far }));
    assert.ok(tracks.includes("drum") &&
        nclose(emptyBeat.duration, freeBeat.duration) &&
        emptyBeat.steps === freeBeat.steps, "an empty beat track keeps the gait's own clock");
    // A station and a moving prop are resolved through the staged readers.
    const guide: ReturnType<typeof AutoMovieMotionHumanBase.route> =
      AutoMovieMotionHumanBase.route(context, {
        target: far,
        station: {
          formation: {
            blocks: [{ count: 1, layout: { kind: "line", files: 1, ranks: 1, spacing: { lateral: 1, depth: 1 } } }],
            frame: { kind: "guide", subject: "missing-guide" },
          },
          slot: 0,
        },
      });
    assert.deepEqual(motionFindingPair(guide), ["parameter", "station.until"]);
    for (const [field, props] of [
      ["on", { on: { prop: "deck" } }],
      ["run on", { pace: "run", on: { prop: "deck" } }],
      ["walk with gait on", { gait: {}, on: { prop: "deck" } }],
    ] as const satisfies readonly (readonly [string, Partial<IAutoMovieMotionHumanBase.IRoute>])[]) {
      const missing: ReturnType<typeof AutoMovieMotionHumanBase.route> =
        AutoMovieMotionHumanBase.route(context, { target: far, ...props });
      assert.equal(missing.success, false, `a ${field} the stage lacks must decline the route`);
      assert.equal(missing.value, null);
      const finding: IAutoMovieMotionError = readMotionFinding(missing);
      assert.deepEqual(
        [finding.kind, finding.axis, finding.value, finding.location?.filmTime],
        ["affordance", "prop", "deck", context.offset],
        `a ${field} the stage lacks reports the missing required prop at entry`,
      );
    }

    // 8: facing toward a point while sidestepping.
    const point: IAutoMovieVector3 = { x: 0.6, y: 0, z: 40 };
    const sidestep: IAutoMovieMotionHumanBase.IRoute = {
      target: frame({ x: 1.2, y: 0, z: 0 }, 0),
      facing: frame(point, 0),
    };
    const side: IAct = travel(
      context,
      sidestep,
      requireMotionValue(AutoMovieMotionHumanBase.route(context, sidestep)).duration,
      WAIT,
    );
    let faces: boolean = true;
    for (let t: number = 0; t <= side.plan.duration; t += STEP) {
      const p = side.plan.posture(t);
      const bearing: number =
        (Math.atan2(point.x - p.root.x, point.z - p.root.z) * 180) / Math.PI;
      // The facing is read at each footprint and the root turns between them;
      // 2° bounds that interpolation for a point 40 m away.
      faces &&= Math.abs(p.yaw - bearing) <= 2;
    }
    assert.ok(faces, "the chest keeps facing the point");

    const fixedHeading: IAutoMovieMotionHumanBase.IRoute = {
      target: frame({ x: 1.2, y: 0, z: 0 }, 30),
      facing: { type: "yaw", yaw: 0 },
    };
    const arrivalHeading: IAct = travel(
      context,
      fixedHeading,
      requireMotionValue(AutoMovieMotionHumanBase.route(context, fixedHeading)).duration,
      WAIT,
    );
    const natural: IAutoMovieMotionHumanBase.IRoute = {
      ...fixedHeading,
      arrivalFacing: "path",
    };
    const naturalHeading: IAct = travel(
      context,
      natural,
      requireMotionValue(AutoMovieMotionHumanBase.route(context, natural)).duration,
      WAIT,
    );
    assert.ok(nclose(arrivalHeading.plan.posture(arrivalHeading.plan.duration).yaw, 30) &&
        nclose(naturalHeading.plan.posture(naturalHeading.plan.duration).yaw, 0), "the gait can sidestep at a fixed heading and choose its arrival separately");

    // 9: refusals.
    const seated: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
      { base: { kind: "seated" } },
    );
    const notStanding = prepareTravel(seated, route, measured.duration, WAIT).result;
    assert.deepEqual(motionFindingPair(notStanding), ["base", "base"], "a seated body is refused by base");
    const shortResult = prepareTravel(context, route, measured.duration - 1e-6, WAIT).result;
    assert.equal(shortResult.success, false);
    const short = shortResult.errors[0];
    const shortTo: number = WAIT + measured.duration - 1e-6;
    assert.ok(short?.kind === "parameter" &&
        short.axis === "from" &&
        short.feasible?.kind === "range" &&
        nclose(short.feasible.maximum ?? NaN, shortTo - measured.duration, 1e-9), "a window shorter than the route is refused on from");
    const hopelessResult = prepareTravel(context, route, measured.duration / 2, 0).result;
    assert.equal(hopelessResult.success, false);
    assert.equal(hopelessResult.value, null);
    const hopeless = hopelessResult.errors[0];
    assert.ok(hopeless?.kind === "parameter" &&
        hopeless.axis === "from" &&
        hopeless.feasible === null, "a window no opening second can fit has no feasible from");
    assert.equal(prepareTravel(context, route, measured.duration, WAIT).result.success, true,
      "a window exactly the route's seconds is accepted");

    // 10: sample order.
    const times: number[] = [];
    for (let t: number = 0; t <= plan.duration; t += STEP) times.push(t);
    const forward: string[] = times.map((t) => JSON.stringify(plan.posture(t)));
    const backward: string[] = [];
    for (let i: number = times.length - 1; i >= 0; --i)
      backward[i] = JSON.stringify(plan.posture(times[i]!));
    const shuffled: string[] = [];
    for (let k: number = 0; k < times.length; ++k) {
      const i: number = (k * 37) % times.length;
      shuffled[i] = JSON.stringify(plan.posture(times[i]!));
    }
    assert.deepEqual(backward, forward, "backward samples match");
    assert.deepEqual(shuffled, forward, "shuffled samples match");

    // 2, continued: the act opens on the entry, and the first step leaves from
    // it, so nothing pops at the act's start or at `from`.
    assert.ok(vclose(plan.posture(0).root, context.entry.posture.root, 1e-9) &&
        nclose(plan.posture(0).yaw, context.entry.posture.yaw, 1e-9), "the travel opens on the entry posture");
    assert.ok(vclose(plan.posture(from).root, context.entry.posture.root, 1e-9) &&
        vclose(
          plan.posture(from).leftAnkle,
          context.entry.feet.left.ankle,
          1e-9,
        ), "the first step leaves from the entry posture");
  });
});

/**
 * A travel that passes a frame at an instant (`ITravel.pass`) stands on that
 * frame at that instant, holding still on it from its first leg's arrival, and
 * walks on from it to its target; `route` with `pass` measures the same two
 * legs.
 *
 * On a trained m-average performer standing at the origin facing +Z, a route to
 * a frame 1.6 m ahead and 0.4 m to the left turned 20 degrees, passing a frame
 * 0.8 m ahead turned 10 degrees:
 *
 * Scenarios:
 *
 * 1. The route's legs: the first is the route to the passed frame alone, and the
 *    two sum to its `seconds`.
 * 2. Laid out as the first leg plus a hold of 0.3 s up to the passed instant and
 *    the second leg after it, the travel stands the ankles' midpoint on the
 *    passed frame's floor point at that instant, holds the very posture of the
 *    first leg's arrival over the hold, and arrives on the target's floor
 *    point.
 * 3. A passed instant earlier than the first leg's arrival is refused with
 *    `parameter` (axis `pass.at`).
 */
describe("base travel pass", () => {
  /** The still hold on the passed frame before walking on, seconds. */
  const HOLD: number = 0.3;

  /** A refused onward leg cannot keep the passed frame planted through the rest. */
  test("ends a refused onward route at the passed frame", async (): Promise<void> => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const context: IAutoMovieMotionHumanActionContext = motionActionContext(body, {});
    const pass: IAutoMovieMotionFrameTarget = frame({ x: 0, y: 0, z: 0.8 }, 10);
    const phases: IAutoMovieMotionHumanPhases<string> =
      requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
        phases: [
          { name: "walk", length: 4, fixed: true },
          { name: "on", length: 0.1, fixed: true },
          { name: "rest", length: 1, fixed: true },
        ],
      }));
    const travel: ReturnType<typeof AutoMovieMotionHumanBase.travel> =
      AutoMovieMotionHumanBase.travel(context, {
        target: frame({ x: 0, y: 0, z: 4 }, 10),
        phases,
        start: "walk",
        pass: { target: pass, time: "on" },
        end: "rest",
      });
    assert.deepEqual(motionFindingPair(travel), ["parameter", "to"]);
    assert.ok(travel.value !== null);
    assert.ok(travel.value.tracks.length > 0);
    for (const track of travel.value.tracks)
      if (track.type === "posture" || track.type === "goals")
        assert.equal(track.end, phases.time("on"));
    assert.ok(travel.value.contacts.length > 0);
    for (const contact of travel.value.contacts)
      assert.ok(contact.end <= phases.time("on") / phases.end);
    for (const event of travel.value.events) {
      assert.notEqual(event.name, "arrive");
      assert.ok(event.time <= phases.time("on"));
    }
  });

  /** A world frame on the floor at a point, turned about +Y by degrees. */
  function frame(
    position: IAutoMovieVector3,
    heading: number,
  ): IAutoMovieMotionFrameTarget {
    return {
      type: "world",
      transform: { position, rotation: humanFrameTurn(heading) },
    };
  }

  test("A travel that passes a frame at an instant (`ITravel.pass`) stands on that frame at that instant, holding still on it from its first leg's arrival, and walks on from it to its target; `route` with `pass` measures the same two legs", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const context: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
    );
    const passed: IAutoMovieVector3 = { x: 0, y: 0, z: 0.8 };
    const arrival: IAutoMovieVector3 = { x: 0.4, y: 0, z: 1.6 };
    const pass: IAutoMovieMotionFrameTarget = frame(passed, 10);
    const target: IAutoMovieMotionFrameTarget = frame(arrival, 20);

    // 1. The legs.
    const routed: IAutoMovieMotionHumanBase.IRouted =
      requireMotionValue(AutoMovieMotionHumanBase.route(context, { target, pass }));
    const alone: IAutoMovieMotionHumanBase.IRouted =
      requireMotionValue(AutoMovieMotionHumanBase.route(context, { target: pass }));
    const legs: readonly number[] = routed.legs ?? [];
    assert.ok(legs.length === 2 &&
        nclose(legs[0]!, alone.duration, 1e-9) &&
        nclose(legs[0]! + legs[1]!, routed.duration, 1e-9), `the first leg is the route to the passed frame (${legs[0]} s against ${alone.duration} s) and the legs sum to the route's ${routed.duration} s`);

    // 2. The travel.
    function planned(hold: number) {
      const phases: IAutoMovieMotionHumanPhases<"start" | "end" | "walk" | "on" | "rest"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
        phases: [
          { name: "walk", length: legs[0]! + hold, fixed: true },
          { name: "on", length: legs[1]!, fixed: true },
          { name: "rest", length: 0.4, still: true },
        ],
      }));
      return {
        phases,
        travel: AutoMovieMotionHumanBase.travel(context, {
          target,
          phases,
          start: "walk",
          end: "rest",
          pass: { target: pass, time: "on" },
        }),
      };
    }
    function laid(hold: number): {
      posture(time: number): IAutoMovieMotionHumanPosture;
      at: number;
      landed: number;
    } {
      const { phases, travel } = planned(hold);
      const motion: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
        phases,
        base: requireMotionValue(travel),
        parts: [],
      }));
      const read = AutoMovieMotionHumanEvaluator.prepareRead(body, motion);
      return {
        posture: (time) => read(time, [], undefined, context.entry.posture),
        at: phases.time("on"),
        landed: phases.time("walk") + legs[0]!,
      };
    }
    const { posture, at, landed } = laid(HOLD);
    const display = AutoMovieMotionHumanPosture.prepareDisplay(body);
    const ankles = body.poseResolution.prepareBones(["leftFoot", "rightFoot"]);
    function feet(sample: IAutoMovieMotionHumanPosture): IAutoMovieVector3 {
      const bones = ankles.map(display(sample));
      return AutoMovieEngineVector3.prepareLerp(
        bones[AutoMovieEngineBoneIndex.leftFoot]!.worldPosition,
        bones[AutoMovieEngineBoneIndex.rightFoot]!.worldPosition,
      )(0.5);
    }
    const standing: IAutoMovieMotionHumanPosture = posture(at);
    assert.ok(nclose(feet(standing).x, passed.x, 1e-9) &&
        nclose(feet(standing).z, passed.z, 1e-9), "at the passed instant the ankles' midpoint stands on the passed frame");
    assert.ok([0.25, 0.5, 0.75].every(
        (share: number): boolean =>
          JSON.stringify(posture(landed + share * HOLD)) ===
          JSON.stringify(posture(landed)),
      ), "the hold keeps the first leg's arrival");
    const end: IAutoMovieVector3 = feet(posture(at + legs[1]!));
    assert.ok(nclose(end.x, arrival.x, 1e-9) && nclose(end.z, arrival.z, 1e-9), "the second leg arrives on the target's floor point");

    // 3. Too early.
    const refusal = planned(-0.2).travel;
    assert.deepEqual(motionFindingPair(refusal), ["parameter", "pass.at"], "a passed instant before the first leg's arrival is refused on pass.at");
    assert.equal(refusal.value, null);
  });
});

/**
 * A prepared act with only an entered base holds the entry root and its plants.
 *
 * Scenarios:
 *
 * 1. At the middle of the one-second steady phase, the root is still at the
 *    entry position.
 * 2. The prepared act records steady as its decisive event and keeps both
 *    plant contacts.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Names the midpoint root, decisive event and two plant contacts of a base-only act.
 * @evidence contracts/development/testing.md#behavioral-verification Prepares a steady act with the entered base and no parts, reads its posture through the evaluator and inspects the act's events and contact windows.
 * @evidence contracts/development/testing.md#independent-expectations The initial standing posture supplies the unchanged root, checked within one micrometre. The phase name and the two standing foot plants determine the expected metadata.
 */
describe("prepared base", () => {
  test("A prepared act with only an entered base holds the entry root and its plants", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const context: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
    );
    const phases: IAutoMovieMotionHumanPhases<string> =
      requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
        phases: [{ name: "steady", length: 1, fixed: true }],
      }));
    const base: IAutoMovieMotionHumanPreparedPart =
      AutoMovieMotionHumanBase.entered(context, { phases });
    const motion: IAutoMovieMotionHumanPrepared =
      requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
        base,
        phases,
        parts: [],
        decisive: "steady",
      }));
    const read: ReturnType<typeof AutoMovieMotionHumanEvaluator.prepareRead> =
      AutoMovieMotionHumanEvaluator.prepareRead(body, motion);
    assert.ok(vclose(read(0.5, []).root, context.entry.posture.root, 1e-6), "the steady root stays at its entry position");
    assert.ok(motion.decisive === "steady" &&
        motion.events.some((event) => event.name === "steady") &&
        motion.contacts.length === 2 &&
        motion.contacts.every((contact) => contact.kind === "plant"), "the act retains its decisive event and two plant contacts");
  });
});

/**
 * One surface butterfly cycle at the measured V50 cadence.
 *
 * Scenarios:
 *
 * 1. Prepare at a declared water height. Read the eight arm and kick phase
 *    cues at the V50 means in Chollet et al. (2006), Tables 1 to 3.
 * 2. At each cue, check SWUM pelvis pitch, the water-relative hip pin and
 *    bilateral geometry. Each downbeat lowers both feet. The closing cue
 *    returns the hands to their entry positions.
 * 3. The next representable tempo above 1 is refused by measure and prepare.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Names the published timing case, bilateral geometry, water plane and tempo boundary.
 * @evidence contracts/development/testing.md#behavioral-verification Times and prepares through Base, samples through the evaluator and reads the clamped bones.
 * @evidence contracts/development/testing.md#independent-expectations Computes seconds from the published V50 cadence and arm-to-leg offsets. Derives pitch from the SWUM pelvis angles and hip height from the declared water plane and half the chest depth. Checks reflection, downward kicks and the closing seam on resolved bones.
 */
describe("swim butterfly", () => {
  /** Read a resolved bone's world position by its canonical index. */
  function point(
    bones: IAutoMovieResolvedBones,
    bone: AutoMovieHumanoidBone,
  ): IAutoMovieVector3 {
    return bones[AutoMovieEngineBoneIndex[bone]]!.worldPosition;
  }

  test("One surface butterfly cycle at the measured V50 cadence", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const water: number = 0.8;
    const context: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
      {
        posture: {
          root: { x: 0, y: water, z: 0 },
          yaw: 0,
          pitch: 90,
          roll: 0,
          joints: body.relaxed,
          limbs: {},
        },
        base: { kind: "immersed" },
        supports: [],
      },
    );
    const stroke: IAutoMovieMotionHumanBase.IMeasureSwim = {
      stroke: "butterfly",
      water,
      cycles: 1,
    };
    const seconds: number = 60 / 53.3;
    const measured: IAutoMovieMotionHumanBase.ISwimMeasure =
      AutoMovieMotionHumanBase.measureSwim(context, stroke);
    assert.ok(measured.success && measured.value !== null &&
        measured.value.cycles === 1 &&
        nclose(measured.value.duration, seconds, 1e-12), "the measured V50 cycle");
    const phases: IAutoMovieMotionHumanPhases<string> =
      requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
        phases: [
          { name: "swimming", length: seconds, fixed: true },
          // Keep the enclosing track active at the stroke's exact closing cue.
          { name: "settled", length: seconds, fixed: true },
        ],
      }));
    const request: IAutoMovieMotionHumanBase.ISwim<string> = {
      ...stroke,
      phases,
      start: "swimming",
      end: "settled",
    };
    const base: IAutoMovieMotionHumanPreparedPart =
      requireMotionValue(AutoMovieMotionHumanBase.swim(context, request));
    const motion: IAutoMovieMotionHumanPrepared =
      requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, { phases, base, parts: [] }));
    assert.ok(base.ends?.kind === "immersed" && motion.contacts.length === 0, "an immersed cycle carries no solid contacts");

    // Chollet's phase shares and the sagittal hip offsets in SWUM
    // butterfly/joint_motion.dat (segment 8, axis 2).
    const cues = [
      ["armEntry1", 0, 0],
      ["kickDown1_1", 0.01, 0],
      ["kickUp1_1", 0.263 - 0.081, 0],
      ["armPull1", 0.263, 0],
      ["kickDown2_1", 0.263 + 0.244 - 0.029, 0],
      ["armPush1", 0.263 + 0.244, 0],
      ["kickUp2_1", 0.263 + 0.244 + 0.221 - 0.024, -15],
      ["armRecovery1", 0.263 + 0.244 + 0.221, -8],
      ["relax", 1, 0],
    ] as const;
    assert.deepEqual(base.events.map(({ name }) => name), ["stroke1", ...cues.map(([name]) => name)], "named phase order");
    assert.ok(base.events[0]!.time === 0, "the first stroke opens at zero");

    const poseAt: ReturnType<typeof AutoMovieMotionHumanEvaluator.prepareRead> =
      AutoMovieMotionHumanEvaluator.prepareRead(body, motion);
    const display: ReturnType<typeof AutoMovieMotionHumanPosture.prepareDisplay> =
      AutoMovieMotionHumanPosture.prepareDisplay(body);
    const frames: IAutoMovieSkeletonPoseResolution.IBoneDemand =
      body.poseResolution.prepareBones([
        "leftUpperLeg",
        "rightUpperLeg",
        "leftFoot",
        "rightFoot",
        "leftHand",
        "rightHand",
      ]);
    const hipHeight: number = water - body.measure.chestDepth / 2;
    const bilateral = [
      ["leftHand", "rightHand"],
      ["leftFoot", "rightFoot"],
    ] as const;
    const samples: IAutoMovieResolvedBones[] = [];
    for (const [index, [name, share, pitchOffset]] of cues.entries()) {
      const time: number = share * seconds;
      assert.ok(nclose(base.events[index + 1]!.time, time, 1e-12), `${name} matches the V50 phase second`);
      const posture: IAutoMovieMotionHumanPosture = poseAt(time, []);
      assert.ok(nclose(posture.pitch, 90 + pitchOffset, 1e-9), `${name} uses the retimed SWUM pelvis pitch`);
      const bones: IAutoMovieResolvedBones = frames.map(display(posture));
      samples.push(bones);
      const leftHip: IAutoMovieVector3 = point(bones, "leftUpperLeg");
      const rightHip: IAutoMovieVector3 = point(bones, "rightUpperLeg");
      assert.ok(nclose((leftHip.y + rightHip.y) / 2, hipHeight, 1e-6), `${name} pins the hips at the declared water-relative depth`);
      for (const [left, right] of bilateral) {
        const a: IAutoMovieVector3 = point(bones, left);
        const b: IAutoMovieVector3 = point(bones, right);
        assert.ok(nclose(a.x, -b.x, 1e-5) &&
            nclose(a.y, b.y, 1e-5) &&
            nclose(a.z, b.z, 1e-5), `${name} mirrors ${left} and ${right}`);
      }
    }
    for (const side of ["leftFoot", "rightFoot"] as const)
      assert.ok(point(samples[1]!, side).y > point(samples[2]!, side).y &&
          point(samples[4]!, side).y > point(samples[6]!, side).y, `both downbeats lower ${side}`);
    for (const hand of ["leftHand", "rightHand"] as const) {
      const entry: IAutoMovieVector3 = point(samples[0]!, hand);
      const end: IAutoMovieVector3 = point(samples[samples.length - 1]!, hand);
      assert.ok(entry.z > point(samples[3]!, hand).z &&
          point(samples[3]!, hand).z > point(samples[5]!, hand).z &&
          nclose(entry.x, end.x, 1e-6) &&
          nclose(entry.y, end.y, 1e-6) &&
          nclose(entry.z, end.z, 1e-6), `${hand} passes backward through pull and push before returning`);
    }

    const adjacent: IAutoMovieMotionHumanActionContext = {
      ...context,
      tempo: 1 + Number.EPSILON,
    };
    const failure: IAutoMovieMotionHumanBase.ISwimMeasure =
      AutoMovieMotionHumanBase.measureSwim(adjacent, stroke);
    assert.ok(!failure.success &&
        failure.errors[0]!.kind === "parameter" &&
        failure.errors[0]!.axis === "tempo" &&
        failure.errors[0]!.feasible?.kind === "range" &&
        failure.errors[0]!.feasible.minimum === 1 &&
        failure.errors[0]!.feasible.maximum === 1, "the adjacent tempo is outside the measured support");
    assert.deepEqual(
      motionFindingPair(AutoMovieMotionHumanBase.swim(adjacent, request)),
      ["parameter", "tempo"],
      "swim reports the same tempo refusal",
    );
  });
});

/**
 * Travel one surface butterfly cycle along two water-relative waypoints.
 *
 * Scenarios:
 * 1. Measure and play the actual V50 cycle through both named waypoints.
 * 2. Keep the published cue times and reject points off the stroke heading.
 * 3. Refuse a pace adjacent to the single measured case.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Names the measured pace, water-relative waypoint placement and refusal domains.
 * @evidence contracts/development/testing.md#behavioral-verification Measures and prepares the public Base swim, then reads its displayed hip at shuffled times.
 * @evidence contracts/development/testing.md#independent-expectations Chollet et al. (2006), Table 1's V50 mean is 1.73 m/s at 53.3 cycles per minute. At each second the hip moves through the corresponding distance on that line.
 */
describe("swim butterfly path", () => {
  test("Travel one surface butterfly cycle along two water-relative waypoints", async () => {
    const body = await humanFixtureBody("m-average");
    const water: number = 0.8;
    const period: number = 60 / 53.3;
    const length: number = 1.73 * period;
    const start: IAutoMovieVector3 = {
      x: 0.4,
      y: water - body.measure.chestDepth / 2,
      z: 2,
    };
    const posture: IAutoMovieMotionHumanPosture = {
      root: start,
      yaw: 0,
      pitch: 90,
      roll: 0,
      joints: body.relaxed,
      limbs: {},
    };
    const hip = body.poseResolution.prepareBones(["hips"]);
    const display = AutoMovieMotionHumanPosture.prepareDisplay(body);
    const shown: IAutoMovieVector3 = hip.map(
      display(posture),
    )[AutoMovieEngineBoneIndex.hips]!.worldPosition;
    const context = motionActionContext(
      body,
      {},
      {
        posture: {
          ...posture,
          root: AutoMovieEngineVector3.add(
            posture.root,
            AutoMovieEngineVector3.subtract(start, shown),
          ),
        },
        base: { kind: "immersed" },
        supports: [],
      },
    );
    const middle: IAutoMovieVector3 = { ...start, z: start.z + length / 2 };
    const end: IAutoMovieVector3 = { ...start, z: start.z + length };
    const input: IAutoMovieMotionHumanBase.IMeasureSwim = {
      stroke: "butterfly",
      water,
      path: [middle, end],
    };
    const measured = AutoMovieMotionHumanBase.measureSwim(context, input);
    assert(measured.success && measured.value !== null, JSON.stringify(measured));
    assert.equal(measured.value.cycles, 1);
    assert(nclose(measured.value.duration, period, 1e-12));

    const phases: IAutoMovieMotionHumanPhases<"start" | "end" | "swim" | "settled"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
      phases: [
        { name: "swim", length: period, fixed: true },
        { name: "settled", length: 0.1, fixed: true },
      ],
    }));
    const base = requireMotionValue(AutoMovieMotionHumanBase.swim(context, {
      ...input,
      phases,
      start: "swim",
      end: "settled",
    }));
    const motion: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
      phases,
      base,
      parts: [],
    }));
    const poseAt = AutoMovieMotionHumanEvaluator.prepareRead(body, motion);
    for (const [time, expected] of [[period, end], [period / 2, middle], [0, start], [period / 2, middle]] as const)
      assert(vclose(hip.map(display(poseAt(time, [])))[AutoMovieEngineBoneIndex.hips]!.worldPosition, expected, 1e-6),
        `displayed hip at ${time} s`);
    assert(
      nclose(
        base.events.find(({ name }) => name === "armRecovery1")!.time,
        0.728 * period,
        1e-12,
      ),
    );
    assert.equal(base.ends?.kind, "immersed");
    assert.equal(base.contacts.length, 0);

    const offPath = AutoMovieMotionHumanBase.measureSwim(context, {
      ...input,
      path: [{ ...middle, x: middle.x + 0.05 }, end],
    });
    assert(!offPath.success && offPath.errors[0]!.axis === "path");
    const adjacent = AutoMovieMotionHumanBase.measureSwim(
      { ...context, tempo: 1 + Number.EPSILON },
      input,
    );
    assert(!adjacent.success && adjacent.errors[0]!.axis === "tempo");
  });
});

/**
 * Compose a two-count step-touch from the public beat and footfall commands.
 *
 * Scenarios:
 *
 * 1. A 120 BPM tempo lands the two feet on action seconds 0.5 and 1.
 * 2. An exact score lands on the same first beat and stretches the second to
 *    1.25 seconds. The score includes an earlier cue and a non-beat marker.
 * 3. Each foot stops bearing at its named departure and bears again at its
 *    landing. A departure equal to the landing refuses where the preceding
 *    half-beat departure is admitted.
 */
describe("exercise beat footwork plan", () => {
  function target(
    context: IAutoMovieMotionHumanActionContext,
    side: AutoMovieHumanSide,
  ): IAutoMovieMotionFrameTargetWorld {
    const { body, entry }: IAutoMovieMotionHumanActionContext = context;
    const socket = body.surfaces.sockets[side === "left"
      ? "ballLeft"
      : "ballRight"];
    const bone: IAutoMovieResolvedBone = body.poseResolution.resolveMap(
      entry.pose,
    )[AutoMovieEngineBoneIndex[socket.bone]]!;
    const ball: IAutoMovieVector3 = AutoMovieEngineVector3.add(
      bone.worldPosition,
      AutoMovieEngineQuaternion.rotateVector(bone.worldRotation, socket.point),
    );
    return {
      type: "world",
      transform: {
        position: { ...ball, x: ball.x - 0.045 },
        rotation: entry.feet[side].rotation,
      },
    };
  }

  type Instant = "start" | "end" | "ready" | "lift1" | "lift2" | "beat1" | "beat2" | "relax";

  interface IRow {
    source: IAutoMovieMotionHumanPhases.IBeatSource;
    second: number;
    leftLeaves: number;
  }

  const ROWS: readonly IRow[] = [
    {
      source: { type: "tempo", bpm: 120, offset: 0.5 },
      second: 1,
      leftLeaves: 0.75,
    },
    {
      source: { type: "cues", entity: "score", mode: "exact" },
      second: 1.25,
      leftLeaves: 0.875,
    },
  ];

  const EPSILON: number = 1e-12;

  test("Compose a two-count step-touch from the public beat and footfall commands", async () => {
    const body = await humanFixtureBody("m-average");
    const cues: readonly IAutoMovieScheduleCue[] = [
      { name: "beat", time: 9.75 },
      { name: "beat", time: 10.5 },
      { name: "accent", time: 10.75 },
      { name: "beat", time: 11.25 },
    ];
    const context: IAutoMovieMotionHumanActionContext = {
      ...motionActionContext(body, {}, { offset: 10 }),
      cue: () => ({ success: true, value: cues }),
    };

    for (const row of ROWS) {
      const clock = AutoMovieMotionHumanPhases.beats(context, {
        source: row.source,
        count: 2,
      });
      assert.ok(clock.success);
      const score: readonly number[] = clock.value.beats;
      const first: number = score[0]!;
      const second: number = score[1]!;
      const phases: IAutoMovieMotionHumanPhases<"start" | "end" | "ready" | "lift1" | "beat1" | "lift2" | "beat2" | "relax"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
        phases: [
          { name: "ready", length: { type: "at", time: first / 2 }, event: false },
          { name: "lift1", length: { type: "at", time: first }, event: false },
          { name: "beat1", length: { type: "at", time: (first + second) / 2 } },
          { name: "lift2", length: { type: "at", time: second }, event: false },
          { name: "beat2", length: 0.5, fixed: true },
        ],
        names: { beat2: "relax" },
      }));
      const props: IAutoMovieMotionHumanBase.IFootwork<Instant> = {
        phases,
        start: "start",
        end: "end",
        steps: [
          {
            side: "right",
            leave: "lift1",
            time: "beat1",
            target: target(context, "right"),
          },
          {
            side: "left",
            leave: "lift2",
            time: "beat2",
            target: target(context, "left"),
          },
        ],
        lift: 0.025,
      };
      const plan: IAutoMovieMotionHumanPrepared =
        requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
          phases,
          base: requireMotionValue(AutoMovieMotionHumanBase.footwork(context, props)),
          parts: [],
        }));
      for (const [name, time] of [
        ["beat1", 0.5],
        ["footfall1", 0.5],
        ["beat2", row.second],
        ["footfall2", row.second],
        ["relax", row.second],
      ] as const) {
        const event: IAutoMovieMotionEvent | undefined = plan.events.find(
          (candidate: IAutoMovieMotionEvent): boolean => candidate.name === name,
        );
        assert.ok(event !== undefined && nclose(event.time, time, EPSILON), `${row.source.type}: ${name} is on its beat`);
      }
      const finish: number = row.second + 0.5;
      assert.ok(nclose(plan.end, finish, EPSILON), `${row.source.type}: 0.5 s exit`);
      for (const [part, departure, landing] of [
        ["rightFoot", 0.25, 0.5],
        ["leftFoot", row.leftLeaves, row.second],
      ] as const) {
        const contacts: readonly IAutoMovieMotionHumanPreparedContact[] = plan.contacts.filter(
          (contact: IAutoMovieMotionHumanPreparedContact): boolean => contact.part === part,
        );
        assert.ok(contacts.length === 2 &&
            contacts.every((contact): boolean => contact.kind === "plant" && contact.support.kind === "ground") &&
            nclose(contacts[0]!.start, 0, EPSILON) &&
            nclose(contacts[0]!.end, departure / finish, EPSILON) &&
            nclose(contacts[1]!.start, landing / finish, EPSILON) &&
            nclose(contacts[1]!.end, 1, EPSILON), `${row.source.type}: ${part} bears before lift and after landing`);
      }
      const refusal = readMotionFinding(AutoMovieMotionHumanBase.footwork(context, {
            ...props,
            steps: [{ ...props.steps[0]!, leave: "beat1" }, props.steps[1]!],
          }));
      assert.deepEqual([refusal?.kind, refusal?.path], ["parameter", "steps[0].time"], `${row.source.type}: zero-length swing`);
    }
  });
});

/**
 * Both palms and the foot lock travel together on a fixed bar at a capped speed.
 *
 * Scenarios:
 * 1. Enter from a placed mount and observe the body and all four contacts on shuffled film samples.
 * 2. The slide keeps bearing without fixed grip custody and ends above the floor with a held successor.
 * 3. Missing or infeasible distance, zero speed and an unsupported entry are refused.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Names the admitted pose, sliding support, rate cap and refused boundaries.
 * @evidence contracts/development/testing.md#behavioral-verification Places the mount, typed slide and successor through public Chain and Performance and reads the displayed root, grip sockets and feet.
 * @evidence contracts/development/testing.md#independent-expectations Uses a fixed vertical world line and the closed-form stop-to-stop displacement, with an independently measured midpoint rate and terminal pose.
 */
describe("rope fast slide", () => {
  test("Both palms and the foot lock travel together on a fixed bar at a capped speed", async () => {
    const body = await humanFixtureBody("m-average");
    const line: IAutoMovieVector3 = { x: 0, y: 1.7, z: 0.28 };
    const rope: IAutoMovieMotionHumanProp = {
      subject: "rope",
      frame: {
        position: { x: 0, y: 0, z: 0 },
        rotation: AutoMovieEngineQuaternion.identity(),
      },
      points: {},
      fixed: true,
      affordances: [
        testAffordance(
          "line",
          "bar",
          line,
          AutoMovieEngineQuaternion.prepareAxisAngle({ x: 0, y: 0, z: 1 })(90),
          { length: 3.4 },
        ),
      ],
    };
    const subject: string = "climber";
    const distance: number = 0.06;
    const speed: number = 0.4;
    const params: IAutoMovieMotionHumanRopeDescend = {
      kind: "descend",
      rope: rope.subject,
      line: "line",
      style: "fastRope",
      speed,
      distance,
    };
    const take: AutoMovieMotionHumanPerformance = new AutoMovieMotionHumanPerformance({
      seed: "paired-slide",
      performers: [{
        subject, body, at: { x: 0, y: 0, z: 0 }, yaw: 0,
        proficiency: { type: "level", level: "trained" },
      }],
      props: [rope],
      composition: AutoMovieMotionHumanChain.subject(subject).play({
        name: "mount", params: {},
        template(context: IAutoMovieMotionHumanActionContext): IAutoMovieMotionHumanPrepared {
          const phases: IAutoMovieMotionHumanPhases<"start" | "end" | "course"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
            phases: [{ name: "course", length: 7, fixed: true, event: false }],
          }));
          return requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
            phases,
            base: requireMotionValue(AutoMovieMotionHumanBase.climb(context, {
              route: {
                type: "rope", line: { type: "site", entity: rope.subject, site: "line" }, rise: 0.16,
              },
              phases, start: "start", end: "end",
            })),
            parts: [],
          }));
        },
      }).play({ name: "slide", params, template: humanRopeRope }).play({
        name: "stop", params: {},
        template(context: IAutoMovieMotionHumanActionContext): IAutoMovieMotionHumanPrepared {
          const phases: IAutoMovieMotionHumanPhases<"start" | "end" | "hold"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
            phases: [{ name: "hold", length: 0.3, fixed: true, event: false }],
          }));
          return requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
            phases, base: AutoMovieMotionHumanBase.entered(context, { phases }), parts: [],
          }));
        },
      }).node,
    });

    const [mount, slide, next] = take.segments(subject);
    assert.ok(mount !== undefined && slide !== undefined && next !== undefined);
    const end: number = slide.motion.end;
    assert.ok(nclose(end, (15 * distance) / (8 * speed), 1e-9));
    assert.ok(nclose(next.offset, slide.offset + end, 1e-9));
    assert.equal(slide.context.entry.base.kind, "hanging");
    assert.equal(next.context.entry.base.kind, "hanging");
    assert.equal(slide.motion.contacts.length, 4);
    assert.deepEqual(
      slide.motion.contacts.map(({ part }) => part).sort(
        AutoMovieEngineText.compareCodeUnits,
      ),
      ["leftFoot", "leftHand", "rightFoot", "rightHand"],
    );
    assert.ok(slide.motion.contacts.every((contact): boolean =>
      contact.kind === "bear" && contact.start === 0 && contact.end === 1 &&
      contact.support.kind === "prop" && contact.support.subject === rope.subject &&
      contact.support.affordance === params.line && contact.support.point === undefined &&
      contact.support.carries === false,
    ));
    assert.equal(next.context.entry.supports.length, 4);
    assert.ok(
      next.context.entry.supports.every(({ kind }): boolean => kind === "bear"),
    );

    const bones: (t: number) => IAutoMovieResolvedBones = take.bones(subject);
    const pose: (t: number) => IAutoMoviePose = take.pose(subject);
    const left = AutoMovieMotionHumanObject.prepareGrip(body, { side: "left" });
    const right = AutoMovieMotionHumanObject.prepareGrip(body, { side: "right" });
    const opening: IAutoMovieVector3[] = stations(slide.offset);
    const tolerance: number = AutoMovieEngineFilmTolerance.SITE;
    const failures: string[] = [];
    for (const ratio of [0.8, 0.25, 1, 0.5, 0, 0.75, 0.25]) {
      const actual: IAutoMovieVector3[] = stations(slide.offset + ratio * end);
      const expected: number = distance * ratio ** 3 * (10 - 15 * ratio + 6 * ratio ** 2);
      for (let index: number = 0; index < actual.length; index++) {
        const from: IAutoMovieVector3 = opening[index]!;
        const goal: IAutoMovieVector3 = { ...from, y: from.y - expected };
        if (!vclose(actual[index]!, goal, 1e-6)) failures.push(`station ${index} at ${ratio} misses ${JSON.stringify(goal)}`);
      }
      for (const palm of actual.slice(1, 3))
        if (Math.hypot(palm.x - line.x, palm.z - line.z) > tolerance)
          failures.push(`a displayed grip misses the bar at ${ratio}`);
      const lock: IAutoMovieVector3 = AutoMovieEngineVector3.prepareLerp(actual[3]!, actual[4]!)(
        0.5,
      );
      if (Math.hypot(lock.x - line.x, lock.z - line.z) > tolerance)
        failures.push(`the foot lock misses the bar at ${ratio}`);
      if (!(actual[3]!.y > tolerance && actual[4]!.y > tolerance))
        failures.push(`a displayed foot reaches the floor at ${ratio}`);
    }
    assert.deepEqual(failures, []);
    const dt: number = end / 1000;
    const mid: number = slide.offset + end / 2;
    const measured: number = (stations(mid - dt)[0]!.y - stations(mid + dt)[0]!.y) / (2 * dt);
    assert.ok(nclose(measured, speed, 1e-5));
    assert.ok(
      AutoMovieEngineVector3.length(next.context.entry.velocity.linear) < 1e-4,
    );
    const terminal: IAutoMovieVector3[] = stations(next.offset);
    stations(next.offset + 0.2).forEach((point, index): void => {
      assert.ok(vclose(point, terminal[index]!, 1e-6));
    });

    for (const [changes, axis] of [
      [{ distance: undefined }, "distance"],
      [{ distance: 0 }, "distance"],
      [{ distance: 4 }, "distance"],
      [{ speed: 0 }, "speed"],
    ] as const)
      assert.equal(
        readMotionFinding(humanRopeRope({ ...slide.context, params: { ...params, ...changes } })).axis,
        axis,
      );
    assert.equal(
      readMotionFinding(humanRopeRope({ ...mount.context, params })).axis,
      "base",
    );

    function stations(t: number): IAutoMovieVector3[] {
      const frame: IAutoMovieResolvedBones = bones(t);
      return [
        pose(t).root!.translation,
        left(frame).position,
        right(frame).position,
        frame[AutoMovieEngineBoneIndex.leftToes]!.worldPosition,
        frame[AutoMovieEngineBoneIndex.rightToes]!.worldPosition,
      ];
    }
  });
});

/**
 * A held braking grip carries a simulated rope descent into a floor landing.
 *
 * Scenarios:
 * 1. An already held single-hand mount lowers each locked foot onto the floor.
 * 2. The grip stays on its material station until both floor plants take over.
 * 3. The following action enters standing with the same displayed feet.
 * 4. A zero lowering speed or using the single-hand entry for a fast-rope slide is refused.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Names the entry, material grip and standing handoff.
 * @evidence contracts/development/testing.md#behavioral-verification Places real mounting and rope actions through Chain and Performance and reads the displayed sockets and ground contacts.
 * @evidence contracts/development/testing.md#independent-expectations Uses an authored line and horizontal floor, the actual entering station and measured floor bearing at the next action.
 */
describe("rope rappel terminal descent", () => {
  test("A held braking grip carries a simulated rope descent into a floor landing", async () => {
    const body = await humanFixtureBody("m-average");
    const line: IAutoMovieVector3 = { x: 0, y: 1.7, z: 0.28 };
    const rope: IAutoMovieMotionHumanProp = {
      subject: "rope",
      frame: {
        position: { x: 0, y: 0, z: 0 },
        rotation: AutoMovieEngineQuaternion.identity(),
      },
      points: {},
      fixed: true,
      affordances: [
        testAffordance(
          "line",
          "bar",
          line,
          AutoMovieEngineQuaternion.prepareAxisAngle({ x: 0, y: 0, z: 1 })(90),
          { length: 3.4 },
        ),
      ],
    };
    const subject: string = "climber";
    const params: IAutoMovieMotionHumanRopeDescend = {
      kind: "descend",
      rope: rope.subject,
      line: "line",
      style: "rappel",
      speed: 0.35,
    };
    const take: AutoMovieMotionHumanPerformance = new AutoMovieMotionHumanPerformance({
      seed: "terminal-rope-descent",
      performers: [{
        subject, body, at: { x: 0, y: 0, z: 0 }, yaw: 0,
        proficiency: { type: "level", level: "trained" },
      }],
      props: [rope],
      composition: AutoMovieMotionHumanChain.subject(subject).play({
        name: "mount", params: {},
        template(context: IAutoMovieMotionHumanActionContext): IAutoMovieMotionHumanPrepared {
          const phases: IAutoMovieMotionHumanPhases<"start" | "end" | "course"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
            phases: [{ name: "course", length: 7, fixed: true, event: false }],
          }));
          return requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
            phases,
            base: requireMotionValue(AutoMovieMotionHumanBase.climb(context, {
              route: {
                type: "rope", line: { type: "site", entity: rope.subject, site: "line" },
                rise: 0.04,
              },
              phases, start: "start", end: "end", hands: ["right"],
            })),
            parts: [],
          }));
        },
      }).play({ name: "rappel", params, template: humanRopeRope }).play({
        name: "stand", params: {},
        template(context: IAutoMovieMotionHumanActionContext): IAutoMovieMotionHumanPrepared {
          const phases: IAutoMovieMotionHumanPhases<"start" | "end" | "stand"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
            phases: [{ name: "stand", length: 0.3, fixed: true, event: false }],
          }));
          return requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
            phases, base: AutoMovieMotionHumanBase.entered(context, { phases }), parts: [],
          }));
        },
      }).node,
    });
    const [, descent, next] = take.segments(subject);
    assert.ok(descent !== undefined && next !== undefined);
    assert.equal(descent.context.entry.base.kind, "hanging");
    assert.equal(next.context.entry.base.kind, "standing");
    assert.ok(
      next.context.entry.feet.left.planted && next.context.entry.feet.right.planted,
    );

    const pose: (t: number) => IAutoMovieResolvedBones = take.bones(subject);
    const grip = AutoMovieMotionHumanObject.prepareGrip(body, { side: "right" });
    const start: IAutoMovieResolvedBones = pose(descent.offset);
    const held: IAutoMovieVector3 = grip(start).position;
    const tolerance: number = AutoMovieEngineFilmTolerance.SITE;
    assert.ok(Math.hypot(held.x - line.x, held.z - line.z) <= tolerance);
    assert.ok(
      vclose(grip(pose(descent.offset - 0.02)).position, held, tolerance),
    );

    const { contacts, end } = descent.motion;
    const braking = contacts.filter(({ kind }) => kind === "grip");
    assert.equal(braking.length, 1);
    const brake = braking[0]!;
    assert.equal(brake.part, "rightHand");
    assert.equal(brake.start, 0);
    assert.ok(brake.end < 1);
    const release: number = brake.end * end;
    for (const ratio of [0.8, 0.2, 0.6, 0])
      assert.ok(vclose(grip(pose(descent.offset + ratio * release)).position, held, tolerance));

    const left = ground("left");
    const right = ground("right");
    assert.ok(
      0 < left.start && left.start < right.start && right.start < brake.end,
    );
    const failures: string[] = [];
    for (const side of ["left", "right"] as const) {
      const suffix: "Left" | "Right" = side === "left" ? "Left" : "Right";
      const readers = (["heel", "toe"] as const).map(readSocket);
      const planted: IAutoMovieMotionHumanPreparedContact = side === "left"
        ? left
        : right;
      assert.ok(planted.socket === "heel" || planted.socket === "ball");
      const pivot = readSocket(planted.socket);
      const earlier: IAutoMovieResolvedBones = pose(descent.offset - 0.02);
      const bearing: IAutoMovieResolvedBones = pose(
        descent.offset + end * (planted.start + brake.end) / 2,
      );
      const landed: IAutoMovieResolvedBones = pose(next.offset);
      const following: IAutoMovieResolvedBones = pose(next.offset + 0.2);
      const heights: number[] = readers.map((read): number => read(landed).y);
      if (Math.abs(Math.min(...heights)) > tolerance)
        failures.push(`${side} floor soles have heights ${heights.join(", ")} m`);
      for (const read of readers) {
        if (!(read(start).y > tolerance) || !vclose(read(earlier), read(start), tolerance))
          failures.push(`${side} sole changes its held entry: ${JSON.stringify([read(earlier), read(start)])}`);
      }
      const placed: IAutoMovieVector3 = pivot(bearing);
      const final: IAutoMovieVector3 = pivot(landed);
      if (Math.abs(placed.y) > tolerance || !vclose(placed, final, tolerance) || !vclose(pivot(following), final, tolerance))
        failures.push(`${side} bearing ${planted.socket} drifts: ${JSON.stringify([placed, final, pivot(following)])}`);

      function readSocket(part: "heel" | "ball" | "toe"): (bones: IAutoMovieResolvedBones) => IAutoMovieVector3 {
        const socket = body.surfaces.sockets[`${part}${suffix}`];
        const locate = AutoMovieEngineKinematics.prepareResolveAutoMovieHumanoidSurfacePoint(
          socket,
        );
        const index: number = AutoMovieEngineBoneIndex[socket.bone];
        return (bones: IAutoMovieResolvedBones): IAutoMovieVector3 => locate(
          bones[index]!,
        );
      }
    }
    assert.deepEqual(failures, []);
    assert.equal(
      readMotionFinding(humanRopeRope({ ...descent.context, params: { ...params, speed: 0 } })).axis,
      "speed",
    );
    assert.equal(
      readMotionFinding(humanRopeRope({
        ...descent.context,
        params: { ...params, style: "fastRope", distance: 0.04 },
      })).axis,
      "hands",
    );

    function ground(side: AutoMovieHumanSide): IAutoMovieMotionHumanPreparedContact {
      const window = contacts.find(({ part, support }) =>
        part === `${side}Foot` && support.kind === "ground");
      assert.ok(window !== undefined && window.end === 1);
      return window;
    }
  });
});

/**
 * A pendulum release onto a lowered platform keeps its physical event clock.
 *
 * Scenarios:
 *
 * 1. A landing at the pendulum's bottom-point tangent arrives on the vertical 0.32
 *    m drop, with the hands releasing at the analytical half-arc midpoint and
 *    the feet bearing only after touchdown.
 * 2. A different seed keeps those event times; the final pose stands on the staged
 *    platform.
 */
describe("rope swing", () => {
  test("A pendulum release onto a lowered platform keeps its physical event clock", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const params: IAutoMovieMotionHumanRopeSwing = {
      kind: "swing",
      rope: "rope",
      line: "line",
      landing: "landing",
      surface: "top",
    };
    const at: IAutoMovieVector3 = { x: 0, y: 0, z: 0 };
    const anchor: IAutoMovieVector3 = { ...at, y: 3.8, z: 0.9 };
    const entered: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanRopeSwing> =
      motionActionContext(body, params, { at });
    const hips: IAutoMovieVector3 = requireMotionValue(AutoMovieMotionHumanFrame.prepareAt(entered, {
      target: { type: "link", link: "hips" },
    })(0)).position;
    const g: number = AutoMovieEngineGravity.STANDARD;
    const radius: number = Math.hypot(anchor.z - hips.z, anchor.y - hips.y);
    const amplitude: number = Math.atan2(anchor.z - hips.z, anchor.y - hips.y);
    const release: number = (Math.PI / 2) * Math.sqrt(radius / g);
    const drop: number = 0.32;
    const flight: number = Math.sqrt((2 * drop) / g);
    const floor: number = anchor.y - radius - drop - body.measure.hipHeight;
    const landing: IAutoMovieVector3 = {
      x: 0,
      y: floor,
      z: anchor.z + amplitude * Math.sqrt(g * radius) * flight,
    };
    const rotation = AutoMovieEngineQuaternion.identity();
    const scale: IAutoMovieVector3 = { x: 1, y: 1, z: 1 };
    const props: IAutoMovieMotionHumanProp[] = [
      {
        subject: params.rope,
        fixed: true,
        frame: { position: at, rotation },
        points: {},
        affordances: [
          {
            id: params.line,
            kind: "bar",
            extent: null,
            length: anchor.y,
            frame: {
              translation: { ...anchor, y: anchor.y / 2 },
              rotation: AutoMovieEngineQuaternion.prepareAxisAngle({
                x: 0,
                y: 0,
                z: 1,
              })(90),
              scale,
            },
          },
        ],
      },
      {
        subject: params.landing,
        fixed: true,
        frame: { position: landing, rotation },
        points: {},
        affordances: [
          {
            id: params.surface,
            kind: "surface",
            extent: null,
            frame: { translation: at, rotation, scale },
          },
        ],
      },
    ];
    function swing(seed: string): IAutoMovieMotionHumanPrepared {
      return requireMotionValue(humanRopeRope(
        motionActionContext(body, params, { at, props, seed }),
      ));
    }
    const first: IAutoMovieMotionHumanPrepared = swing("first");
    const second: IAutoMovieMotionHumanPrepared = swing("second");
    function when(plan: IAutoMovieMotionHumanPrepared, name: string): number {
      return plan.events.find((event) => event.name === name)?.time ?? NaN;
    }
    assert.ok([first, second].every(
        (plan: IAutoMovieMotionHumanPrepared): boolean =>
          plan.events.length === 2 &&
          nclose(when(plan, "release"), release, 1e-9) &&
          nclose(when(plan, "touchdown"), release + flight, 1e-9),
      ), "release and touchdown keep the pendulum and flight clock for both seeds");
    assert.ok(first.contacts.filter(
        (contact) =>
          contact.kind === "grip" &&
          nclose(contact.end * first.end, release, 1e-9),
      ).length === 2 &&
        first.contacts.filter(
          (contact) =>
            contact.kind === "bear" &&
            nclose(contact.start * first.end, release + flight, 1e-9),
        ).length === 2, "the hands leave at release and the feet bear only at touchdown");
    const track = first.tracks.find(({ type }) => type === "posture");
    assert.ok(track?.type === "posture" &&
        vclose(
          track.read(first.end).root,
          motionActionContext(body, params, { at: landing }).entry.posture.root,
          1e-9,
        ), "the action finishes at the centre of the platform");
  });
});

/**
 * A surface swimmer keeps the waterline and continues from its displayed pose.
 *
 * Scenarios:
 *
 * 1. Crawl, tread, backstroke, breaststroke and float keep their cycle's
 *    neutral cadence for one and two cycles: the swimmer's drawn period for
 *    the crawl and the tread (`swim.crawl.period`, `swim.tread.period`, as the
 *    swim's plan reports it), the authored one for the others.
 * 2. Surface mode changes continue from the preceding stroke's displayed
 *    endpoint. Tread stands upright and breathes, crawl reaches its breath
 *    clearance, and crawl and backstroke roll into each other at the surface.
 * 3. Two consecutive crawl cycles agree with one continuous two-cycle swim.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Defines surface stroke clocks, continuity, upright breathing and split-cycle consistency.
 * @evidence contracts/development/testing.md#behavioral-verification Prepares isolated swim commands on a stored rig and feeds each preceding endpoint into the next command. Reads resolved bones at fixed seconds around cuts and cues.
 * @evidence contracts/development/testing.md#independent-expectations Reported drawn periods and authored periods fix neutral cadence. The water plane is 0.8 m, with mouth clearance of 50 mm in tread and 20 mm at the crawl cue. Split and continuous cycles must agree to 2 mm at sampled bones.
 */
describe("sport swim modes", () => {
  const WATER: number = 0.8;

  const SAMPLE: number = 1 / 240;

  interface IPreparedSwim {
    motion: IAutoMovieMotionHumanPrepared;
    posture(time: number): IAutoMovieMotionHumanPosture;
    bones(time: number): IAutoMovieResolvedBones;
  }

  function point(
    bones: IAutoMovieResolvedBones,
    bone: AutoMovieHumanoidBone,
  ): IAutoMovieVector3 {
    return bones[AutoMovieEngineBoneIndex[bone]]!.worldPosition;
  }

  function continuous(prior: IPreparedSwim, next: IPreparedSwim, label: string): void {
    const at: IAutoMovieResolvedBones = next.bones(0);
    for (const edge of [prior.bones(prior.motion.end - SAMPLE), next.bones(SAMPLE)])
      assert.ok((["hips", "leftHand", "rightHand"] as const).every(
          (bone) =>
            AutoMovieEngineVector3.distance(point(edge, bone), point(at, bone)) <
            (bone === "hips" ? 0.009 : 0.028),
        ), `${label} has no cut jump`);
  }

  test("A surface swimmer keeps the waterline and continues from its displayed pose", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const display: (posture: IAutoMovieMotionHumanPosture) => IAutoMoviePose =
      AutoMovieMotionHumanPosture.prepareDisplay(body);
    const context: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
      {
        posture: {
          root: { x: 0, y: WATER, z: -3 },
          yaw: 25,
          pitch: 0,
          roll: 0,
          joints: body.relaxed,
          limbs: {},
        },
        base: { kind: "immersed" },
        supports: [],
      },
    );

    // A crawl's and a tread's cycle is this swimmer's draw about its nominal
    // seconds, which the swim's plan reports; the other strokes keep theirs.
    const DRAWN: Partial<Record<IAutoMovieMotionHumanSwim.Kind, string>> = {
      frontCrawl: "swim.crawl.period",
      treadWater: "swim.tread.period",
    };
    function cycle(stroke: IAutoMovieMotionHumanSwim.Kind, nominal: number): number {
      const key: string | undefined = DRAWN[stroke];
      if (key === undefined) return nominal;
      // The clock spans the measured cycle; the period is the plan's report.
      const measured: IAutoMovieMotionHumanBase.ISwimMeasure =
        AutoMovieMotionHumanBase.measureSwim(context, {
          stroke,
          water: WATER,
          cycles: 1,
        });
      assert.ok(measured.success && measured.value !== null, `${stroke} measures one cycle`);
      const use: IAutoMovieMotionHumanVariation.IUse | undefined = prepare(
        context,
        stroke,
        1,
        measured.value.duration,
      ).motion.variations?.find(
        (u: IAutoMovieMotionHumanVariation.IUse): boolean => u.key === key,
      );
      assert.ok(use !== undefined, `${stroke} reports ${key}`);
      // The draw lies within the stroke's cited cycle and its 6 to 2 %
      // take-to-take scatter at this swimmer's timing skill.
      const [shortest, longest] = variationBand(context.skill.axes.timing, nominal, nominal, [0.06, 0.02]);
      assert.ok(shortest <= use!.value && use!.value <= longest, `${stroke}'s drawn ${use!.value} s cycle lies within [${shortest}, ${longest}] s`);
      return use!.value;
    }

    for (const [stroke, nominal] of [
      ["frontCrawl", 1.4],
      ["treadWater", 1],
      ["backstroke", 1.4],
      ["breaststroke", 1.35],
      ["float", 2],
    ] as const) {
      const duration: number = cycle(stroke, nominal);
      const once = AutoMovieMotionHumanBase.measureSwim(context, {
        stroke,
        water: WATER,
        cycles: 1,
      });
      const twice = AutoMovieMotionHumanBase.measureSwim(context, {
        stroke,
        water: WATER,
        cycles: 2,
      });
      assert.ok(once.success && once.value !== null &&
          twice.success && twice.value !== null &&
          nclose(once.value.duration, duration, 1e-12) &&
          nclose(twice.value.duration, 2 * duration, 1e-12), `${stroke} keeps its cycle's period for one and two cycles`);
    }

    for (const [before, firstDuration, after, secondDuration] of [
      ["frontCrawl", 1.4, "treadWater", 1],
      ["treadWater", 1, "float", 2],
      ["backstroke", 1.4, "treadWater", 1],
      ["breaststroke", 1.35, "treadWater", 1],
      ["treadWater", 1, "frontCrawl", 1.4],
      ["frontCrawl", 1.4, "backstroke", 1.4],
      ["backstroke", 1.4, "frontCrawl", 1.4],
    ] as const) {
      const prior = prepare(context, before, 1, cycle(before, firstDuration));
      const next = continueSwim(
        before,
        prior,
        after,
        cycle(after, secondDuration),
      );
      continuous(prior, next, `${before} to ${after}`);
      if (after === "treadWater") {
        const middle: IAutoMovieResolvedBones = next.bones(0.78);
        const later: IAutoMovieResolvedBones = next.bones(
          next.motion.end - SAMPLE,
        );
        const hips: IAutoMovieVector3 = point(middle, "hips");
        assert.ok(point(middle, "chest").y - hips.y > 0.3 &&
            nclose(mouth(middle), WATER + 0.05, 0.002) &&
            AutoMovieEngineVector3.distance(hips, point(later, "hips")) < 0.002, `${before} to upright breathing tread`);
      }
      if (after === "frontCrawl") breath(next);
      if (
        (before === "frontCrawl" && after === "backstroke") ||
        (before === "backstroke" && after === "frontCrawl")
      )
        for (let frame: number = 0; frame < 39; ++frame) {
          const bones: IAutoMovieResolvedBones = next.bones(frame / 60);
          const head = point(bones, "head").y;
          const chest = point(bones, "chest").y;
          const pelvis = point(bones, "hips").y;
          assert.ok(nclose(head, WATER, 0.19) && nclose(chest, pelvis, 0.14), `${before} to ${after} rolls on the surface at frame ${frame} (head ${head}, chest ${chest}, pelvis ${pelvis}, water ${WATER})`);
        }
    }

    const crawl: number = cycle("frontCrawl", 1.4);
    const first = prepare(context, "frontCrawl", 1, crawl);
    const second = continueSwim("frontCrawl", first, "frontCrawl", crawl);
    const longer = prepare(context, "frontCrawl", 2, 2 * crawl);
    continuous(first, second, "consecutive crawl cycles");
    breath(second);
    // The nominal 1.4 s cycle's sample seconds, at this swimmer's period.
    for (const time of [2.37, 1.65, 2.73, 1.4].map(
      (nominal: number): number => (nominal / 1.4) * crawl,
    )) {
      const split: IAutoMovieResolvedBones = second.bones(
        time - first.motion.end,
      );
      const combined: IAutoMovieResolvedBones = longer.bones(time);
      assert.ok((["hips", "chest", "leftHand", "rightFoot"] as const).every(
          (bone) =>
            AutoMovieEngineVector3.distance(point(split, bone), point(combined, bone)) < 0.002,
        ), `two crawls match one two-cycle swim at ${time} s`);
    }

    function prepare(
      entered: IAutoMovieMotionHumanActionContext,
      stroke: IAutoMovieMotionHumanSwim.Kind,
      cycles: number,
      duration: number,
    ): IPreparedSwim {
      const phases: IAutoMovieMotionHumanPhases<string> =
        requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(entered, {
          phases: [{ name: "swimming", length: duration, fixed: true }],
        }));
      const motion: IAutoMovieMotionHumanPrepared =
        requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(entered, {
          phases,
          base: requireMotionValue(AutoMovieMotionHumanBase.swim(entered, {
            stroke,
            water: WATER,
            cycles,
            phases,
            start: "swimming",
            end: "end",
          })),
          parts: [],
        }));
      const read: ReturnType<typeof AutoMovieMotionHumanEvaluator.prepareRead> =
        AutoMovieMotionHumanEvaluator.prepareRead(body, motion);
      function posture(time: number): IAutoMovieMotionHumanPosture {
        return read(time, [], undefined, entered.entry.posture);
      }
      return {
        motion,
        posture,
        bones: (time: number): IAutoMovieResolvedBones =>
          body.poseResolution.resolveMap(display(posture(time))),
      };
    }

    function continueSwim(
      before: IAutoMovieMotionHumanSwim.Kind,
      prior: IPreparedSwim,
      after: IAutoMovieMotionHumanSwim.Kind,
      duration: number,
    ): IPreparedSwim {
      // An isolated track owns [start, end). Take its outgoing pose just
      // inside the cut while keeping the incoming occurrence on the exact cut.
      const end: number = prior.motion.end;
      const posture: IAutoMovieMotionHumanPosture = prior.posture(
        end - Number.EPSILON * end,
      );
      return prepare(
        {
          ...context,
          entry: {
            ...context.entry,
            time: prior.motion.end,
            posture,
            pose: display(posture),
            from: {
              name: "swim",
              family: "swim",
              params: { kind: before },
              motion: prior.motion,
              offset: 0,
              share: 1,
            },
          },
          offset: prior.motion.end,
        },
        after,
        1,
        duration,
      );
    }

    function mouth(bones: IAutoMovieResolvedBones): number {
      const local = body.surfaces.regions.mouth;
      const frame: IAutoMovieResolvedBone = bones[AutoMovieEngineBoneIndex[local.bone]]!;
      return (
        frame.worldPosition.y +
        AutoMovieEngineQuaternion.rotateVector(frame.worldRotation, local.point).y
      );
    }

    function breath(swim: IPreparedSwim): void {
      const cue = swim.motion.events.find((event) => event.name === "breath1")!;
      const time: number = cue.time;
      assert.ok(nclose(mouth(swim.bones(time)), WATER + 0.02, 0.004), "the crawl's breathing cue reaches the plane's clearance");
    }
  });
});

/**
 * Surface swim commands preserve crawl coordination, breathing and tread cues.
 *
 * Scenarios:
 *
 * Each cycle lasts the swimmer's drawn period (`swim.crawl.period` or
 * `swim.tread.period`, about the nominal 1.4 s and 1 s), which the swim's plan
 * reports and its measure reads.
 *
 * 1. Two crawl cycles put the right entry one period in, the first breath at
 *    0.8 of a period and relaxation at two periods.
 * 2. At both sequencing endpoints, the left entry uses the propulsive
 *    phase minus the measured coordination index.
 * 3. Three tread cycles place the third cue two periods in and end at three.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Names the crawl coordination endpoints, breathing cue and tread clock.
 * @evidence contracts/development/testing.md#behavioral-verification Measures and prepares the two-cycle crawls and three-cycle tread through the public base commands.
 * @evidence contracts/development/testing.md#independent-expectations Each cue is a literal share of the reported period: breathing share 0.8 (1.12 s at the nominal 1.4 s), the 0.465 propulsive share minus the coordination index for the left entry, whole periods for entries, tread cycles and relaxation. The measure must equal the cycles times that period.
 */
describe("sport swim strokes", () => {
  function check(
    context: IAutoMovieMotionHumanActionContext,
    request: IAutoMovieMotionHumanBase.IMeasureSwim,
    key: string,
    cues: readonly (readonly [string, number])[],
    index?: number,
  ): void {
    const measured: IAutoMovieMotionHumanBase.ISwimMeasure =
      AutoMovieMotionHumanBase.measureSwim(context, request);
    assert.ok(measured.success && measured.value !== null, `${request.stroke} measures`);
    const phases: IAutoMovieMotionHumanPhases<string> =
      requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
        phases: [{ name: "swimming", length: measured.value.duration, fixed: true }],
      }));
    const swim: IAutoMovieMotionHumanPreparedPart = requireMotionValue(AutoMovieMotionHumanBase.swim(
      context,
      { ...request, phases, start: "swimming", end: "end" },
    ));
    const period: number | undefined = swim.variations.find(
      (variation) => variation.key === key,
    )?.value;
    assert.ok(period !== undefined, `${request.stroke} reports ${key}`);
    assert.ok(measured.value.cycles === request.cycles &&
        nclose(measured.value.duration, request.cycles! * period!, 1e-12), `${request.stroke} retains its drawn cadence`);
    for (const [name, share] of cues) {
      const cue = swim.events.find((event) => event.name === name);
      assert.ok(cue !== undefined && nclose(cue.time, share * period!, 1e-12), `${request.stroke} ${name} occurs ${share} of a period in`);
    }
    assert.ok(swim.contacts.length === 0, "surface swim has no ground contacts");
    if (index !== undefined)
      assert.ok(swim.variations.some(
          (variation) =>
            variation.key === "swim.crawl.coordination" &&
            nclose(variation.value, index, 1e-12),
        ), "the crawl reports its measured coordination index");
  }

  test("Surface swim commands preserve crawl coordination, breathing and tread cues", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const context: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
      {
        posture: {
          root: { x: 0, y: 0.8, z: 0 },
          yaw: 0,
          pitch: 0,
          roll: 0,
          joints: body.relaxed,
          limbs: {},
        },
        base: { kind: "immersed" },
        supports: [],
      },
    );

    for (const [sequencing, index] of [
      [0, -0.0607],
      [1, -0.0176],
    ] as const) {
      check(
        {
          ...context,
          skill: { ...context.skill, axes: { ...context.skill.axes, sequencing } },
        },
        { stroke: "frontCrawl", water: 0.8, cycles: 2 },
        "swim.crawl.period",
        [
          ["entryRight2", 1],
          ["entryLeft1", 0.465 - index],
          ["breath1", 0.8],
          ["relax", 2],
        ],
        index,
      );
    }
    check(
      context,
      { stroke: "treadWater", water: 0.8, cycles: 3 },
      "swim.tread.period",
      [
        ["cycle3", 2],
        ["relax", 3],
      ],
    );
  });
});
