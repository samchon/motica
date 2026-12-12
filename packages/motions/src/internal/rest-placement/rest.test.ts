import { nclose } from "@automovie/config";
import assert from "node:assert/strict";
import { test } from "vitest";
import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineFilmTolerance,
  AutoMovieEngineKinematics,
  AutoMovieEnginePhysics,
  AutoMovieEngineRigidTransform,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieHumanoidSurfaces,
  IAutoMovieMotionHumanColliders,
  IAutoMovieMotionHumanRest,
  IAutoMovieResolvedBone,
  IAutoMovieResolvedBones,
  IAutoMovieRigidTransform,
  IAutoMovieScheduleEntry,
} from "@automovie/interface";
import {
  AutoMovieMotionHumanChain,
  AutoMovieMotionHumanEveryday,
  AutoMovieMotionHumanPerformance,
  AutoMovieMotionHumanVerdicts,
} from "../../index";

import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";
import { requireMotionValue } from "../test/motions/requireMotionValue";
import { rest } from "./rest";
import { readMotionFinding } from "../test/motions/readMotionFinding";

test("keeps the supporting palm on whichever arm moves to the chin", async () => {
  const body = await humanFixtureBody("f-small");
  const { sockets, regions } = body.surfaces;
  const hold = 0.5;

  for (const { params, fist, palm, elbow } of [
    {
      params: { left: "elbowSupport", right: "chinRest" },
      fist: sockets.fistRight,
      palm: sockets.palmLeft,
      elbow: regions.elbowRight,
    },
    {
      params: { left: "chinRest", right: "elbowSupport" },
      fist: sockets.fistLeft,
      palm: sockets.palmRight,
      elbow: regions.elbowLeft,
    },
  ] as const) {
    const performance = new AutoMovieMotionHumanPerformance({
      seed: "thinking-rest",
      performers: [{
        subject: "a",
        body,
        at: { x: 0, y: 0, z: 0 },
        yaw: 0,
        proficiency: { type: "level", level: "trained" },
      }],
      composition: AutoMovieMotionHumanChain.subject("a").play({
        name: "rest",
        template: rest,
        params: { ...params, hold },
      }).node,
    });
    const [segment] = performance.segments("a");
    assert.ok(segment);
    const cue = segment.motion.events.find(({ name }) => name === "placed");
    assert.ok(cue !== undefined && cue.time > 0);
    const placed = segment.offset + cue.time;
    assert.ok(Math.abs(segment.end - placed - hold) <= 1e-9);

    const read = performance.bones("a");
    const partial = performance.preparePerformer("a").prepareBones([palm.bone]);
    const locations = [fist, regions.chin, palm, elbow].map(prepareLocation);
    const palmAt = prepareLocation(palm);
    const follower = palm.bone === "leftHand" ? "leftArm" : "rightArm";
    const { upper, lower, effector } = body.chains[follower]!.chain;
    function pointsAt(time: number) {
      const bones = read(time);
      return locations.map((location) => location(bones));
    }

    const times = [placed, placed + hold / 2, segment.end];
    const samples = times.map(pointsAt);
    for (const [fistAt, chinAt, palmAt, elbowAt] of samples) {
      assert.ok(
        AutoMovieEngineVector3.distance(fistAt!, chinAt!) <= AutoMovieEngineFilmTolerance.SITE,
        `${params.left}: the fist stays at the chin`,
      );
      assert.ok(
        AutoMovieEngineVector3.distance(palmAt!, elbowAt!) <= AutoMovieEngineFilmTolerance.SITE,
        `${params.left}: the palm stays at the moving elbow`,
      );
    }
    for (let index = times.length - 1; index >= 0; --index) {
      const time = times[index]!;
      assert.deepEqual(pointsAt(time), samples[index]);
      assert.deepEqual(palmAt(partial(time)), samples[index]![2]);
      const full = segment.composed.own(time).joints;
      const selected = segment.composed.own(time, [follower]).joints;
      for (const bone of [upper, lower, effector]) {
        assert.ok(full[bone]);
        assert.deepEqual(selected[bone], full[bone], `${follower} reads the driving arm`);
      }
    }
    assert.deepEqual(pointsAt(placed), samples[0]);
  }

  const failure: ReturnType<typeof readMotionFinding> = readMotionFinding(rest(motionActionContext<IAutoMovieMotionHumanRest.IParams>(body, {
    left: "elbowSupport",
    right: "side",
  })));
  assert.equal(failure.value, "elbowSupport");
});

test("lifts the wrists to either side before folding the arms, clear of each other", async () => {
  for (const name of ["m-average", "f-small"] as const) {
    const body = await humanFixtureBody(name);
    // A cut from a 0.3 s stand into crossed rest held 1.5 s.
    const take = new AutoMovieMotionHumanPerformance({
      seed: "rest-crossed",
      performers: [{
        subject: "a",
        body,
        at: { x: 0, y: 0, z: 0 },
        yaw: 0,
        proficiency: { type: "level", level: "trained" },
      }],
      props: [],
      composition: AutoMovieMotionHumanChain.subject("a")
        .play({ name: "stand", template: AutoMovieMotionHumanEveryday.stand, params: { hold: 0.3 } })
        .play({ name: "rest", template: rest, params: { left: "crossed", right: "crossed", hold: 1.5 } }).node,
    });
    const [stand, crossed] = take.segments("a");
    assert.ok(stand?.name === "stand" && crossed?.name === "rest");
    assert.ok(nclose(stand.end, 0.3) && nclose(crossed.entryTime, 0.3));
    // The rest's entry, with the cues its schedule lists.
    const { events } = take.schedule.entries.find(
      (entry): entry is IAutoMovieScheduleEntry & Required<Pick<IAutoMovieScheduleEntry, "events">> =>
        entry.index === crossed.entry && entry.events !== undefined,
    )!;
    const at = (event: string): number => events.find(({ name: e }) => e === event)!.time;
    const [lifted, placed, wrapped] = [at("lifted"), at("placed"), at("wrapped")];
    assert.ok(crossed.entryTime < lifted && lifted < placed && placed < wrapped && wrapped < crossed.end);
    assert.deepEqual(events.filter(({ name: e }) => e === "gripClosed").map(({ time }) => time), [wrapped]);
    assert.ok(nclose(crossed.end - placed, 1.5));

    // At the lift each wrist is on its own side and ahead of its forearm, the
    // right ahead of the left to pass over the left fingers.
    const bonesAt = take.bones("a");
    const lift = bonesAt(lifted);
    const x = (bone: "leftHand" | "rightHand" | "spine") => lift[AutoMovieEngineBoneIndex[bone]]!.worldPosition.x;
    const z = (bone: "leftHand" | "rightHand" | "leftLowerArm" | "rightLowerArm") =>
      lift[AutoMovieEngineBoneIndex[bone]]!.worldPosition.z;
    assert.ok(x("leftHand") > x("spine") && x("rightHand") < x("spine"));
    assert.ok(z("leftHand") > z("leftLowerArm") && z("rightHand") > z("rightLowerArm") && z("rightHand") > z("leftHand"));

    // Each palm, finger and forearm stays within the film's self-penetration
    // limit of the other arm and the thigh through the fold, wrap and hold.
    const first: number = Math.ceil(crossed.entryTime * 24);
    const times: number[] = [
      crossed.entryTime,
      (crossed.entryTime + lifted) / 2,
      lifted,
      (lifted + placed) / 2,
      ...Array.from({ length: Math.ceil(crossed.end * 24) - first }, (_, frame) => (first + frame) / 24),
      placed,
      (placed + wrapped) / 2,
      wrapped,
      crossed.end,
    ];
    for (const [from, to] of [
      ["leftMiddleDistal", "leftUpperLeg"],
      ["rightThumbDistal", "leftUpperArm"],
      ["leftLittleProximal", "rightHand"],
      ["leftLittleIntermediate", "rightLowerArm"],
      ["leftRingDistal", "rightLowerArm"],
      ["leftHand", "rightLowerArm"],
      ["rightHand", "leftLowerArm"],
      ["rightLowerArm", "leftLowerArm"],
    ] as const) {
      const [a, b] = [from, to].map((bone) => body.colliders.segments.find((segment) => segment.bone === bone)!);
      const pairs = a!.shapes.flatMap((p) => b!.shapes.map((q) => AutoMovieEnginePhysics.prepareShapePairContact(p, q)));
      for (const time of times) {
        const shown = bonesAt(time);
        const [pa, pb] = [
          colliderFrame(shown[AutoMovieEngineBoneIndex[from]]!, a!),
          colliderFrame(shown[AutoMovieEngineBoneIndex[to]]!, b!),
        ];
        const gap: number = Math.min(...pairs.map((pair) => pair(pa, pb).distance));
        assert.ok(gap >= -AutoMovieEngineFilmTolerance.SELF, `${name} ${from} to ${to} at ${time.toFixed(3)} s: ${(gap * 1000).toFixed(1)} mm`);
      }
    }
    const report = AutoMovieMotionHumanVerdicts.read(take, 24, {
      start: crossed.entryTime - 0.1,
      end: Math.min(take.end, crossed.end + 0.1),
    });
    assert.ok(report.clean, `${name}: ${AutoMovieMotionHumanVerdicts.describe(report)}`);
  }
});

/**
 * Pin parade rest's plan: the hands hang beside the thighs at `lowered`
 * before they are placed behind the back at `placed`, and the rest holds its
 * authored seconds from there, on a small and an average body.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Names parade rest's cues and its hold.
 * @evidence contracts/development/testing.md#behavioral-verification Calls the rest template from a standing entry and reads only the published cues and the plan's end.
 * @evidence contracts/development/testing.md#independent-expectations The cue order follows from the documented hanging pass and the hold from the authored seconds.
 */
test("lets the clasped hands hang at the sides before taking them behind the back", async () => {
  for (const name of ["m-average", "f-small"] as const) {
    const plan: NonNullable<ReturnType<typeof rest>["value"]> = requireMotionValue(rest(
      motionActionContext<IAutoMovieMotionHumanRest.IParams>(await humanFixtureBody(name), {
        left: "claspedBehind",
        right: "claspedBehind",
        hold: 1.5,
      }),
    ));
    function at(event: string): number {
      return plan.events.find(({ name: e }: typeof plan.events[number]): boolean => e === event)!.time;
    }
    const [lowered, placed] = [at("lowered"), at("placed")];
    assert.ok(0 < lowered && lowered < placed, `${name}: the hands hang before they are placed`);
    assert.ok(nclose(plan.end - placed, 1.5), `${name}: parade rest holds its 1.5 s`);
  }
});

/** Place a collider segment in the displayed frame of its bone. */
function colliderFrame(
  bone: IAutoMovieResolvedBone,
  segment: IAutoMovieMotionHumanColliders.ISegment,
): IAutoMovieRigidTransform {
  return AutoMovieEngineRigidTransform.prepareCompose({
    position: bone.worldPosition,
    rotation: bone.worldRotation,
  })({ position: segment.offset, rotation: segment.rotation });
}

/** Read a surface point on the displayed bones. */
function prepareLocation(surface: IAutoMovieHumanoidSurfaces.IFrame) {
  const locate = AutoMovieEngineKinematics.prepareResolveAutoMovieHumanoidSurfacePoint(surface);
  const index = AutoMovieEngineBoneIndex[surface.bone];
  return (bones: IAutoMovieResolvedBones) => locate(bones[index]!);
}
