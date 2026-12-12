import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieKeyframe,
  IAutoMovieMotion,
  IAutoMovieRetargetContactProps,
  IAutoMovieRigidTransform,
  IAutoMovieSkeleton,
} from "@automovie/interface";

import {
  AutoMovieEngineMotionRetargeting,
  type IAutoMovieEngineMotionRetargetChains as Chains,
} from "../index";
import { hasViolation } from "../internal/test/archetypes/hasViolation";
import {
  retargetValidationFixture,
} from "../internal/test/engine/retargetValidationFixture";

function frame(x: number, y: number, z: number): IAutoMovieRigidTransform {
  return { position: { x, y, z }, rotation: { x: 0, y: 0, z: 0, w: 1 } };
}

const { motion, skeleton } = retargetValidationFixture;

describe("AutoMovieEngineMotionRetargeting.retargetChains", (): void => {
  /**
   * Pins four independent foot plants under pelvis travel.
   *
   * Scenarios:
   * 1. A moving pelvis passes over four bent legs whose source feet stand still.
   * 2. A backwards read preserves every world-space foot anchor.
   * 3. An unknown chain bone refuses before sampling.
   */
  test("pins four independent foot plants under pelvis travel", (): void => {
    const bones: Chains.IBone[] = [
      { id: "body", parent: null, rest: frame(0, 1, 0) },
    ];
    const chains: Chains.IChain[] = [];
    for (const [i, x, z] of [
      [0, -1, -1],
      [1, 1, -1],
      [2, -1, 1],
      [3, 1, 1],
    ] as const) {
      const ids = ["hip", "knee", "toe"].map((part) => part + i);
      bones.push(
        { id: ids[0]!, parent: "body", rest: frame(x, 0, z) },
        { id: ids[1]!, parent: ids[0]!, rest: frame(0.3, -0.5, 0) },
        { id: ids[2]!, parent: ids[1]!, rest: frame(-0.3, -0.5, 0) },
      );
      chains.push({ name: "leg" + i, source: ids, target: ids });
    }
    const names = chains.map((c) => c.name);
    const props: Chains.IProps = {
      source: bones,
      target: bones,
      chains,
      duration: 1,
      rate: 4,
      operations: [
        { type: "pelvis", source: "body", target: "body" },
        { type: "fk" },
        { type: "ik", chains: names },
        { type: "plant", chains: names, speed: 1e-8, blend: 0 },
      ],
      pose: (t) => ({
        bones: bones.map((bone, i) =>
          i === 0
            ? frame(t * 0.1, 1, 0)
            : bone.parent === "body"
              ? frame(bone.rest.position.x - t * 0.1, 0, bone.rest.position.z)
              : bone.rest,
        ),
      }),
    };
    const result = AutoMovieEngineMotionRetargeting.retargetChains(props);
    if (!result.success) throw new Error(result.errors.map(({ fix }) => fix).join(" "));
    assert.ok(result.value);
    if (result.value.plants.length !== 4)
      throw new Error("Expected four held feet.");
    for (const t of [0.83, 0.15, 1]) {
      const pose = result.value.at(t);
      for (let leg = 0; leg < 4; ++leg) {
        let x = pose.bones[0]!.position.x,
          y = 1,
          angle = 0;
        for (const local of pose.bones.slice(1 + 3 * leg, 4 + 3 * leg)) {
          x +=
            Math.cos(angle) * local.position.x -
            Math.sin(angle) * local.position.y;
          y +=
            Math.sin(angle) * local.position.x +
            Math.cos(angle) * local.position.y;
          angle += 2 * Math.atan2(local.rotation.z, local.rotation.w);
        }
        if (Math.hypot(x - (leg % 2 ? 1 : -1), y) > 0.001)
          throw new Error("A planted toe moved by more than one millimetre.");
      }
    }
    const invalid = AutoMovieEngineMotionRetargeting.retargetChains({
      ...props,
      chains: [{ name: "leg", source: ["missing"], target: ["body"] }],
    });
    if (invalid.success || invalid.errors[0]!.cause !== "chains")
      throw new Error("Unknown bone admitted.");
  });
});

describe("AutoMovieEngineMotionRetargeting.retargetHumanoidMotion", (): void => {
  /**
   * Retargeting admits only motion already valid in its declared source rig.
   *
   * Scenarios:
   *
   * 1. A source-valid clip reaches target conversion with successful validation and
   *    the requested target identity.
   * 2. A pose accepted by the target's wider ROM is still refused when it exceeds
   *    the source rig's authored ROM.
   * 3. A clip with a reversed source clock is refused at its source-motion path
   *    before conversion can relabel it as target motion.
   * 4. Enabled contacts reject negative tolerance and reversed or out-of-clip hand
   *    windows by their own paths; disabled contacts ignore unused policy and
   *    zero tolerance/single-frame windows remain valid.
   *
   * @evidence contracts/development/testing.md#behavioral-verification Calls public retarget admission and checks returned motion identity or null plus field-located source ROM, clock and contact-policy errors; invalid tolerance/window values cannot silently remove stance.
   * @evidence contracts/development/testing.md#independent-expectations Source flexion bound 30 admits20 and refuses60 despite target bound180; duration1 admits inclusive [0,1] contact bounds and zero tolerance, while reversed/outside/nonfinite values have no valid source-clock meaning.
   * @evidence contracts/development/common.md#meaningful-documentation An admissible source converts, while source range and clock defects refuse before target fitting. Enabled contact rules also exercise invalid tolerances, ground and intervals.
   */
  test("retargeting admits only motion already valid in its declared source rig", (): void => {
    const source: IAutoMovieSkeleton = skeleton("source-rig", 30);
    const target: IAutoMovieSkeleton = skeleton("target-rig", 180);

    const accepted: ReturnType<
      typeof AutoMovieEngineMotionRetargeting.retargetHumanoidMotion
    > = AutoMovieEngineMotionRetargeting.retargetHumanoidMotion({
      motion: motion(20),
      source,
      target,
      contacts: { enabled: false },
    });
    assert.ok(accepted.success && accepted.value !== null);
    assert.equal(accepted.value.motion.skeleton, "target-rig", "source-valid motion reaches target conversion");

    const sourceRomFailure: ReturnType<
      typeof AutoMovieEngineMotionRetargeting.retargetHumanoidMotion
    > = AutoMovieEngineMotionRetargeting.retargetHumanoidMotion({
      motion: motion(60),
      source,
      target,
      contacts: { enabled: false },
    });
    assert.deepEqual({
        refused: !sourceRomFailure.success && sourceRomFailure.value === null,
        located: hasViolation(
          sourceRomFailure,
          "rom",
          "$input.motion.keyframes[0].pose.joints[0].flexion",
        ),
      }, { refused: true, located: true }, "source ROM failure is not laundered through a wider target ROM");

    const sourceClockFailure: ReturnType<
      typeof AutoMovieEngineMotionRetargeting.retargetHumanoidMotion
    > = AutoMovieEngineMotionRetargeting.retargetHumanoidMotion({
      motion: motion(20, [0.75, 0.5]),
      source,
      target,
      contacts: { enabled: false },
    });
    assert.deepEqual({
        refused: !sourceClockFailure.success && sourceClockFailure.value === null,
        located: hasViolation(
          sourceClockFailure,
          "temporal",
          "$input.motion.keyframes[1].time",
        ),
      }, { refused: true, located: true }, "source temporal failure remains located on the source clip");
    const hand: NonNullable<IAutoMovieRetargetContactProps["hands"]>[number] = {
      hand: "leftHand",
      upper: "leftUpperArm",
      lower: "leftLowerArm",
      start: 0,
      end: 1,
    };
    const cases: {
      contacts: IAutoMovieRetargetContactProps;
      path: string;
      kind: "range" | "temporal";
    }[] = [
      {
        contacts: { tolerance: -0.01 },
        path: "$input.contacts.tolerance",
        kind: "range",
      },
      ...[-0.01, 1.01].map((start: number): (typeof cases)[number] => ({
        contacts: { hands: [{ ...hand, start }] },
        path: "$input.contacts.hands[0].start",
        kind: "range",
      })),
      ...[-0.01, 1.01].map((end: number): (typeof cases)[number] => ({
        contacts: { hands: [{ ...hand, end }] },
        path: "$input.contacts.hands[0].end",
        kind: "range",
      })),
      {
        contacts: { hands: [{ ...hand, start: 0.8, end: 0.2 }] },
        path: "$input.contacts.hands[0].end",
        kind: "temporal",
      },
    ];
    for (const entry of cases) {
      const result: ReturnType<
        typeof AutoMovieEngineMotionRetargeting.retargetHumanoidMotion
      > = AutoMovieEngineMotionRetargeting.retargetHumanoidMotion({
        motion: motion(20),
        source,
        target,
        contacts: entry.contacts,
      });
      assert.deepEqual({
          nullMotion: !result.success && result.value === null,
          located: hasViolation(result, entry.kind, entry.path),
        }, { nullMotion: true, located: true }, `contact policy refuses ${entry.path}`);
    }
    for (const contacts of [
      { enabled: false, tolerance: -1, hands: [{ ...hand, start: -1 }] },
      { tolerance: 0, groundY: 0, hands: [{ ...hand, start: 1, end: 1 }] },
    ])
      assert.ok(AutoMovieEngineMotionRetargeting.retargetHumanoidMotion({
            motion: motion(20),
            source,
            target,
            contacts,
          }).success, "unused disabled policy and inclusive zero-tolerance boundary remain valid");
  });

  /**
   * Retarget admission collects sparse articulated keys and explicit requirements.
   *
   * Scenarios:
   *
   * 1. The last of 33 keys adds the left upper arm. Explicit head and right hand
   *    requirements appear once each and all missing target bones sort by name.
   * 2. One collection read plus two source clock reads and two per adjacent pair
   *    bound the native keyframe list reads before the target refusal.
   * 3. A later call with neither the last joint nor the explicit requirements can
   *    retarget onto the same target rig.
   *
   * @evidence contracts/development/testing.md#behavioral-verification Calls the public retarget operation with a typed sparse source, counts reads of its stable keyframe list, and observes ordered target findings and successful conversion on a subsequent clip.
   * @evidence contracts/development/testing.md#independent-expectations The target only contains hips and spine. Head and right hand are explicit requirements, and only the last source key contains the left upper arm. Source clock validation reads the list twice and twice per adjacent pair, leaving one list read for collecting the required bones.
   * @evidence contracts/development/common.md#meaningful-documentation Specifies the sparse joint, explicit requirements, expected public refusal order and an independent call without the requirements.
   */
  test("retarget admission collects sparse articulated keys and explicit requirements", (): void => {
    const source: IAutoMovieSkeleton = skeleton("source-rig", 30);
    const arm: IAutoMovieSkeleton["bones"][number] = source.bones[1]!;
    source.bones.push({ ...arm, bone: "head" }, { ...arm, bone: "rightHand" });
    const target: IAutoMovieSkeleton = skeleton("target-rig", 180);
    target.bones[1] = { ...target.bones[1]!, bone: "spine" };

    const clip: IAutoMovieMotion = motion(
      0,
      Array.from(
        { length: 33 },
        (_value: unknown, index: number): number => index / 32,
      ),
    );
    for (const keyframe of clip.keyframes.slice(0, -1)) keyframe.pose.joints = [];

    let reads: number = 0;
    const counted: IAutoMovieMotion = {
      ...clip,
      get keyframes(): IAutoMovieKeyframe[] {
        ++reads;
        return clip.keyframes;
      },
    };
    const refused: ReturnType<
      typeof AutoMovieEngineMotionRetargeting.retargetHumanoidMotion
    > = AutoMovieEngineMotionRetargeting.retargetHumanoidMotion({
      motion: counted,
      source,
      target,
      requiredBones: ["rightHand", "head", "rightHand"],
      contacts: { enabled: false },
    });
    if (refused.success)
      throw new Error("Expected missing target joints.");
    assert.deepEqual(refused.errors
        .map((violation): string => violation.path)
        .filter((path: string): boolean => path.startsWith("$input.target.bones[")), [
        '$input.target.bones["head"]',
        '$input.target.bones["leftUpperArm"]',
        '$input.target.bones["rightHand"]',
      ], "late and explicit requirements are reported once in canonical order");
    assert.ok(reads <= 1 + 2 * clip.keyframes.length, `one required-bone collection read (${reads} total keyframe list reads)`);

    clip.keyframes.at(-1)!.pose.joints = [];
    const accepted: ReturnType<
      typeof AutoMovieEngineMotionRetargeting.retargetHumanoidMotion
    > = AutoMovieEngineMotionRetargeting.retargetHumanoidMotion({
      motion: clip,
      source,
      target,
      contacts: { enabled: false },
    });
    assert.ok(accepted.success && accepted.value !== null);
    assert.equal(accepted.value.motion.skeleton, "target-rig", "a new call has no leftover bone requirements");
  });
});
