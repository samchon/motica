import type { IAutoMovieMotionHumanPhases } from "@automovie/interface";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { nclose, vclose } from "@automovie/config";
import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineMotionHydrodynamics,
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieIntegrateMotionTrajectory,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanSwimImmersed,
  IAutoMovieMotionHumanWater,
  IAutoMovieQuaternion,
  IAutoMovieResolvedBone,
  IAutoMovieResolvedBones,
  IAutoMovieVector3,
} from "@automovie/interface";

import {
  AutoMovieMotionHumanAuthoring,
  AutoMovieMotionHumanEvaluator,
  AutoMovieMotionHumanPhases,
  AutoMovieMotionHumanPosture,
  AutoMovieMotionHumanWater,
} from "../index";
import { humanFixtureBody } from "../internal/test/motions/humanFixtureBody";
import {
  motionActionContext,
} from "../internal/test/motions/motionActionContext";
import { requireMotionValue } from "../internal/test/motions/requireMotionValue";
import { readMotionFinding } from "../internal/test/motions/readMotionFinding";

/**
 * Pin the buoyant trim and travel of an immersed body at yaw 90.
 *
 * Scenarios:
 * 1. Keep a still supine body in place. Its displayed segments displace its
 *    mass in water under the equivalent-sphere model.
 * 2. Glide head first along -X under the constant immersed resistance.
 * 3. Move the displayed hips on +X from rest. Retain the trim and phase
 *    displacement at twice the stroke's duration.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Names the support, heading and retiming checks.
 * @evidence contracts/development/testing.md#behavioral-verification Uses the Water base, public Evaluator and displayed bone positions.
 * @evidence contracts/development/testing.md#independent-expectations The spherical-cap formula and Archimedes' principle determine displacement and trim. Constant quadratic drag sets the glide; time rescaling leaves the stroke equation's distances unchanged.
 */
describe("perform human water immersed", () => {
  test("Pin the buoyant trim and travel of an immersed body at yaw 90", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const volumes: readonly number[] = body.profile.segments.map(
      AutoMovieEngineMotionHydrodynamics.volume,
    );
    const volume: number = volumes.reduce(
      (sum: number, v: number): number => sum + v,
      0,
    );
    const density: number = (2 * body.profile.mass) / volume;
    const water: IAutoMovieMotionHumanWater = { surface: 0.6, density };
    const display = AutoMovieMotionHumanPosture.prepareDisplay(body);
    const duration: number = 1.35;
    const speed: number = 1.2;
    const still = prepareRead({ water, duration });
    const origin: IAutoMovieVector3 = still(0, []).root;
    assert(
      vclose(still(duration, []).root, origin, 1e-9),
      "a still float holds its root",
    );

    const bones: IAutoMovieResolvedBones = body.poseResolution.resolveMap(
      display(still(0, [])),
    );
    let displaced: number = 0;
    let area: number = 0;
    for (const [index, segment] of body.massModel.segments.entries()) {
      const volume: number = volumes[index]!;
      if (volume === 0) continue;
      const bone = bones[AutoMovieEngineBoneIndex[segment.bone]]!;
      const centre: number = bone.worldPosition.y +
        AutoMovieEngineQuaternion.rotateVector(bone.worldRotation, segment.point).y;
      const radius: number = Math.cbrt((3 * volume) / (4 * Math.PI));
      const cap: number = Math.min(
        2 * radius,
        Math.max(0, water.surface - centre + radius),
      );
      const submerged: number = (Math.PI * cap ** 2 * (3 * radius - cap)) / 3;
      displaced += submerged;
      area += (Math.PI * radius ** 2 * submerged) / volume;
    }
    assert(
      nclose(density * displaced, body.profile.mass, 0.02 * body.profile.mass),
    );
    const drag: number = (0.5 * density * 0.47 * area) / body.profile.mass;
    const glide = prepareRead({ water, duration, speed });
    for (const time of [duration, 0, duration / 4, duration / 2, duration / 4]) {
      const travel: number = Math.log1p(drag * speed * time) / drag;
      assert(
        vclose(glide(time, []).root, { ...origin, x: origin.x - travel }, 1e-5),
        `head-first glide at ${time} s`,
      );
    }

    const hips = body.poseResolution.prepareBones([
      "leftUpperLeg",
      "rightUpperLeg",
    ]);
    const fast = prepareRead({ water, duration, stroke: "breaststroke" });
    const slow = prepareRead({
      water,
      duration: 2 * duration,
      stroke: "breaststroke",
    });
    const first: IAutoMovieVector3 = hipAt(fast, 0);
    assert(
      vclose(hipAt(fast, duration / 120), first, 1e-5),
      "the stroke starts from rest",
    );
    const travel: number[] = [0.75, 0.5, 0.25, 0.75].map(
      (phase: number): number => {
        const observed: IAutoMovieVector3 = hipAt(fast, phase * duration);
        assert(
          nclose(observed.y, first.y, 1e-5) && nclose(observed.z, first.z, 1e-5),
          `stroke phase ${phase} holds trim and heading`,
        );
        assert(
          vclose(observed, hipAt(slow, phase * 2 * duration), 1e-5),
          `stroke phase ${phase} retains its displacement when retimed`,
        );
        return observed.x - first.x;
      },
    );
    assert(
      travel.some((distance: number): boolean => Math.abs(distance) > 1e-3),
      "the stroke drives a nonzero displacement",
    );

    function prepareRead(
      params: IAutoMovieMotionHumanSwimImmersed,
    ): ReturnType<typeof AutoMovieMotionHumanEvaluator.prepareRead> {
      const posture: IAutoMovieMotionHumanPosture = {
        root: { x: 1, y: 0.4, z: 3 },
        yaw: 90,
        pitch: params.stroke === undefined ? -90 : 90,
        roll: 0,
        joints: body.relaxed,
        limbs: {},
      };
      const context = motionActionContext(body, params, {
        posture,
        base: { kind: "immersed" },
        supports: [],
      });
      const phases: IAutoMovieMotionHumanPhases<"start" | "end" | "water"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
        phases: [
          { name: "water", length: params.duration, fixed: true, event: false },
        ],
      }));
      return AutoMovieMotionHumanEvaluator.prepareRead(
        body,
        requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
          phases,
          base: requireMotionValue(AutoMovieMotionHumanWater.prepareImmersed(context)),
          parts: [],
        })),
      );
    }

    function hipAt(read: ReturnType<typeof prepareRead>, t: number): IAutoMovieVector3 {
      const bones: IAutoMovieResolvedBones = hips.map(display(read(t, [])));
      return AutoMovieEngineVector3.scale(
        AutoMovieEngineVector3.add(
          bones[AutoMovieEngineBoneIndex.leftUpperLeg]!.worldPosition,
          bones[AutoMovieEngineBoneIndex.rightUpperLeg]!.worldPosition,
        ),
        0.5,
      );
    }
  });
});

describe("perform human water", () => {
  const RADIUS: number = 0.1;

  const VOLUME: number = (4 / 3) * Math.PI * RADIUS ** 3;

  const AREA: number = Math.PI * RADIUS ** 2;

  const DENSITY: number = 1000;

  const GRAVITY: number = 9.80665;

  const SPHERE_DRAG: number = 0.47;

  const IDENTITY: IAutoMovieQuaternion = { x: 0, y: 0, z: 0, w: 1 };

  const ZERO: IAutoMovieVector3 = { x: 0, y: 0, z: 0 };

  const HEADING: IAutoMovieVector3 = { x: 1, y: 0, z: 0 };

  const WATER: IAutoMovieMotionHumanWater = { surface: 0 };

  /** Replace the fixture's load-bearing volume with one sphere on a hand. */
  function sphere(
    body: IAutoMovieMotionHumanBody,
    mass: number,
  ): IAutoMovieMotionHumanBody {
    const inertia: IAutoMovieVector3 = { x: 1, y: 1, z: 1 };
    return {
      ...body,
      profile: {
        ...body.profile,
        mass,
        centerOfMass: ZERO,
        joints: [],
        collisionExclusions: [],
        segments: [
          {
            bone: "leftHand",
            neutral: { position: ZERO, rotation: IDENTITY },
            mass,
            centerOfMass: ZERO,
            inertia,
            inertiaRotation: IDENTITY,
            shapes: [
              {
                id: "ball",
                material: body.profile.materials[0]!.id,
                transform: { position: ZERO, rotation: IDENTITY },
                kind: "sphere",
                radius: RADIUS,
              },
            ],
          },
        ],
      },
      massModel: {
        mass,
        segments: [
          {
            bone: "leftHand",
            mass,
            point: ZERO,
            inertia,
            axes: IDENTITY,
          },
        ],
      },
    };
  }

  /** Bind the hand and sole heights before moving the hand along the heading. */
  function preparePosed(
    height: number,
    footHeight: number = -1,
  ): (x?: number) => IAutoMovieResolvedBones {
    const handSlot: number = AutoMovieEngineBoneIndex.leftHand;
    const footSlot: number = AutoMovieEngineBoneIndex.leftFoot;
    const foot: IAutoMovieResolvedBone = {
      bone: "leftFoot",
      localRotation: IDENTITY,
      worldPosition: { x: 0, y: footHeight, z: 0 },
      worldRotation: IDENTITY,
    };
    return (x: number = 0): IAutoMovieResolvedBones => {
      const bones: (IAutoMovieResolvedBone | undefined)[] = [];
      bones[handSlot] = {
        bone: "leftHand",
        localRotation: IDENTITY,
        worldPosition: { x, y: height, z: 0 },
        worldRotation: IDENTITY,
      };
      bones[footSlot] = foot;
      return bones;
    };
  }

  /** Move the hand backward with stops, then hold it for the coast. */
  function preparePull(
    height: number,
    duration: number,
  ): (t: number) => IAutoMovieResolvedBones {
    const inversePullDuration: number = 3 / duration;
    const pose: ReturnType<typeof preparePosed> = preparePosed(height);
    return (t: number): IAutoMovieResolvedBones => {
      const u: number = Math.min(t * inversePullDuration, 1);
      return pose(-0.25 * u * u * (3 - 2 * u));
    };
  }

  /**
   * Verify the public force, trim and stroke readers on one spherical segment.
   *
   * Scenarios:
   *
   * 1. Read a dry sphere, a quarter-diameter cap and a half-submerged sphere.
   * 2. Add fin drag face-on. Read edgewise motion and a dry fin.
   * 3. Read signed trim offsets for half displacement and refuse excess weight.
   * 4. Pull through water and through air. Compare the held tail with quadratic
   *    coasting and compare distance and speed on two stroke clocks.
   * 5. Refuse a stroke with zero duration.
   *
   * @evidence contracts/development/common.md#meaningful-documentation The one-sphere model fixes measurable force, trim, stroke and coast conditions in SI units.
   * @evidence contracts/development/testing.md#behavioral-verification Calls prepareForces, prepareFloat and prepareStroke on a typed one-segment fixture and reads their public outputs.
   * @evidence contracts/development/testing.md#independent-expectations The spherical-cap polynomial yields immersion fractions 0, 5/32 and 1/2. Archimedes gives the trim and its sink limit. The ODE dv/dt = -k v² gives the held-tail oracle. Doubling the stroke's duration halves speed at corresponding distances.
   */
  test("Verify the public force, trim and stroke readers on one spherical segment", async () => {
    const fixture: IAutoMovieMotionHumanBody =
      await humanFixtureBody("m-average");
    const body: IAutoMovieMotionHumanBody = sphere(fixture, 4);
    const forces: ReturnType<typeof AutoMovieMotionHumanWater.prepareForces> =
      AutoMovieMotionHumanWater.prepareForces(body, WATER);

    // JoltPhysics 7f019b736a52c6ab2585583d588308cd50615292,
    // Jolt/Physics/Collision/Shape/SphereShape.cpp, SphereShape::GetSubmergedVolume.
    for (const [height, immersed] of [
      [0, 1 / 2],
      [2 * RADIUS, 0],
      [RADIUS / 2, 5 / 32],
    ] as const) {
      const sum: IAutoMovieMotionHumanWater.ISum = forces(
        preparePosed(height)(),
        HEADING,
      );
      assert.ok(nclose(sum.volume, VOLUME, 1e-12) &&
          nclose(sum.submerged, immersed * VOLUME, 1e-12) &&
          vclose(
            sum.buoyancy,
            { ...ZERO, y: DENSITY * GRAVITY * immersed * VOLUME },
            1e-9,
          ) &&
          vclose(
            sum.drag,
            { ...ZERO, x: -0.5 * DENSITY * SPHERE_DRAG * AREA * immersed },
            1e-9,
          ), `immersed fraction at height ${height}`);
    }

    const fins: number = 0.02;
    const finned: ReturnType<typeof AutoMovieMotionHumanWater.prepareForces> =
      AutoMovieMotionHumanWater.prepareForces(body, { ...WATER, fins });
    const sinking: IAutoMovieVector3 = { x: 0, y: -2, z: 0 };
    const wet: IAutoMovieResolvedBones = preparePosed(-1)();
    const plainDrag: IAutoMovieVector3 = forces(wet, sinking).drag;
    const finForce: number = 0.5 * DENSITY * 1.17 * fins * 2 ** 2;
    assert.ok(vclose(
        finned(wet, sinking).drag,
        { ...plainDrag, y: plainDrag.y + finForce },
        1e-9,
      ), "submerged face-on fin drag");
    assert.ok(vclose(finned(wet, HEADING).drag, forces(wet, HEADING).drag, 1e-12) &&
        vclose(finned(preparePosed(-1, 1)(), sinking).drag, plainDrag, 1e-12), "edgewise or dry fin");

    const surface: number = 0.25;
    const density: number = 800;
    const water: IAutoMovieMotionHumanWater = { surface, density };
    const trim: ReturnType<typeof AutoMovieMotionHumanWater.prepareFloat> =
      AutoMovieMotionHumanWater.prepareFloat(
        sphere(fixture, (density * VOLUME) / 2),
        water,
      );
    const raised: IAutoMovieResolvedBones = preparePosed(1)();
    const down: number = requireMotionValue(trim(raised));
    const up: number = requireMotionValue(trim(wet));
    assert.ok(nclose(down, surface - 1, 1e-6) &&
        nclose(up, surface + 1, 1e-6), "half displacement meets weight at the authored plane");
    const unfloated: ReturnType<typeof trim> = AutoMovieMotionHumanWater.prepareFloat(
        sphere(fixture, 2 * density * VOLUME),
        water,
      )(raised);
    assert.equal(unfloated.value, null, "full displacement cannot support twice the water mass");
    assert.equal(readMotionFinding(unfloated).axis, "water.density");

    const stroke: ReturnType<typeof AutoMovieMotionHumanWater.prepareStroke> =
      AutoMovieMotionHumanWater.prepareStroke(body, WATER);
    const wetStroke: IAutoMovieIntegrateMotionTrajectory.ITrajectory = requireMotionValue(stroke({
      direction: HEADING,
      duration: 1,
      bonesAt: preparePull(-1, 1),
    }));
    const slowStroke: IAutoMovieIntegrateMotionTrajectory.ITrajectory = requireMotionValue(stroke({
      direction: HEADING,
      duration: 2,
      bonesAt: preparePull(-1, 2),
    }));
    const dryStroke: IAutoMovieIntegrateMotionTrajectory.ITrajectory = requireMotionValue(stroke({
      direction: HEADING,
      duration: 1,
      bonesAt: preparePull(1, 1),
    }));
    const finish: IAutoMovieIntegrateMotionTrajectory.IState = wetStroke.at(1);
    const coast: IAutoMovieIntegrateMotionTrajectory.IState = wetStroke.at(0.5);
    const slow: IAutoMovieIntegrateMotionTrajectory.IState = slowStroke.at(2);
    const dry: IAutoMovieIntegrateMotionTrajectory.IState = dryStroke.at(1);
    const speed: number = coast.x[1]!;
    // rowingphysics 409967820baefdd22ec6b9d77e39120f45385802,
    // rowingphysics/row_functions.py, drag_eq with constantdrag=1.
    const k: number = (0.5 * DENSITY * SPHERE_DRAG * AREA) / body.profile.mass;
    assert.ok(speed > 0 && nclose(dry.x[0]!, 0, 1e-12) && nclose(dry.x[1]!, 0, 1e-12), "a backward pull accelerates forward only under water");
    assert.ok(nclose(finish.x[1]!, speed / (1 + k * speed * 0.5), 1e-6) &&
        nclose(finish.x[0]! - coast.x[0]!, Math.log1p(k * speed * 0.5) / k, 1e-6), "the held tail coasts under quadratic drag");
    assert.ok(slowStroke.end === 2 &&
        nclose(slow.x[0]!, finish.x[0]!, 1e-6) &&
        nclose(slow.x[1]!, finish.x[1]! / 2, 1e-6), "duration rescales the speed on the stroke clock");
    const refusal = readMotionFinding(stroke({ direction: HEADING, duration: 0, bonesAt: preparePull(-1, 1) }));
    assert.ok(
        refusal.kind === "parameter" &&
        refusal.axis === "duration", "a stroke needs a positive duration");
  });
});
