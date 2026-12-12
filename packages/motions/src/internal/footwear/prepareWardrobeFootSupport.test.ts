import type { IAutoMovieMotionHumanPrepared } from "@automovie/interface";
import type { IAutoMovieMotionHumanPhases } from "@automovie/interface";
import { qclose, vclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineFilmTolerance,
  AutoMovieEngineKinematics,
  AutoMovieEngineQuaternion,
  AutoMovieEngineRigidTransform,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieHumanoidSurfaces,
  IAutoMovieMotionHumanActionPlan,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanHand,
  IAutoMovieMotionHumanPosture,
  IAutoMovieResolvedBones,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";
import {
  AutoMovieMotionHumanAuthoring,
  AutoMovieMotionHumanBase,
  AutoMovieMotionHumanEvaluator,
  AutoMovieMotionHumanPhases,
} from "../../index";
import { readMotionHumanHeld } from "../compose/motionHumanHeld";
import { planHumanAction } from "../action-preparation/planHumanAction";
import { prepareHumanPlan } from "../action-preparation/prepareHumanPlan";
import { prepareWardrobeFootBend } from "./prepareWardrobeFootBend";
import { prepareWardrobeFootPlacedBend } from "./prepareWardrobeFootPlacedBend";
import { prepareWardrobeFootSupport } from "./prepareWardrobeFootSupport";
import {
  prepareWardrobeFootHandEnvelope,
} from "./prepareWardrobeFootHandEnvelope";
import {
  prepareWardrobeFootPullRoll,
} from "./prepareWardrobeFootPullRoll";
import type { IWardrobeFootPassage } from "./IWardrobeFootPassage";
import { wardrobeFootPassage } from "./wardrobeFootPassage";
import { wardrobeFootPresentations } from "./wardrobeFootPresentations";
import { readWardrobeAffordance } from "../apparel/hands/readWardrobeAffordance";
import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { readMotionFinding } from "../test/motions/readMotionFinding";
import { requireMotionValue } from "../test/motions/requireMotionValue";
import { motionActionContext } from "../test/motions/motionActionContext";
import { wardrobeTemplatePlanFixtures } from "../test/motions/authoring/wardrobeTemplatePlanFixtures";
import { preparePlace as humanHandPreparePlace } from "../hand-placement/human-hand/preparePlace";

/** Read a material point in the displayed skeleton. */
function socketPoint(
  socket: IAutoMovieHumanoidSurfaces.IFrame,
): (bones: IAutoMovieResolvedBones) => IAutoMovieVector3 {
  const point = AutoMovieEngineKinematics.prepareResolveAutoMovieHumanoidSurfacePoint(
    socket,
  );
  const index: number = AutoMovieEngineBoneIndex[socket.bone];
  return (bones: IAutoMovieResolvedBones): IAutoMovieVector3 => point(
    bones[index]!,
  );
}

/**
 * Reproduce the placed footwear support read separately from its hand trajectory.
 *
 * Scenarios:
 * 1. Enter the stock seated cross-body donning from the displayed chair and shoe.
 * 2. Read the support during the approach at 1.0776 placed seconds, corresponding
 *    to .898 natural seconds, on the admitted presentation with the most pitch.
 * 3. At the placed opening at 2.1552 s, match the wrist solver's opposite thigh
 *    obstacle to the displayed bone. Read the poles prepared from that support,
 *    the toe passage and the seated heel in reverse order.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Names the isolated seated passage and the placed diagnostic instant.
 * @evidence contracts/development/testing.md#behavioral-verification Passes the actual lower-body plan through the prepared posture and goal tracks.
 * @evidence contracts/development/testing.md#independent-expectations Compares the displayed seat, ankle, heel and ball with their independently read entry positions.
 */
describe("prepareWardrobeFootSupport", () => {
  test("reproduces the placed footwear support apart from its hand trajectory", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const standing = motionActionContext(body, {});
    const down: IAutoMovieMotionHumanPhases<"start" | "end" | "lower" | "touch" | "settle"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(standing, {
      phases: [
        { name: "lower", length: 3.2, fixed: true, event: false },
        { name: "touch", length: 2.5, fixed: true, event: false },
        { name: "settle", length: 1, fixed: true, event: false },
      ],
    }));
    const sit: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(standing, {
      phases: down,
      base: requireMotionValue(AutoMovieMotionHumanBase.sitDown(standing, {
        phases: down,
        times: { contact: "touch", seated: "settle" },
        seat: {
          at: {
            x: 0,
            y: body.measure.ankleHeight + body.measure.shank - body.measure.thighRadius,
            z: body.rest[AutoMovieEngineBoneIndex.leftFoot]!.z - 0.1,
          },
          yaw: 0,
          depth: 0.45,
        },
      })),
      parts: [],
    }));
    assert.ok(sit.ends);
    const seated: IAutoMovieMotionHumanPosture =
      AutoMovieMotionHumanEvaluator.prepareRead(body, sit)(
        down.time("settle"),
        [],
        undefined,
        standing.entry.posture,
      );
    const { shoe, held } = wardrobeTemplatePlanFixtures.stagedWardrobeShoe(
      body,
      seated,
    );
    const context = {
      ...motionActionContext(body, { prop: shoe.subject }, {
        posture: held, base: sit.ends, props: [shoe], holds: { left: shoe.subject },
        supports: sit.contacts.filter(({ end }) => end === 1),
      }),
      settled: true as const,
    };
    const grip: NonNullable<ReturnType<typeof readMotionHumanHeld>["value"]> = requireMotionValue(
      readMotionHumanHeld(context, "left", shoe.subject),
    );
    const frame = AutoMovieEngineRigidTransform.prepareParent(grip.frame);
    const wrist = humanHandPreparePlace(body, "left", "grip");
    const wristOf = (shoe: IAutoMovieRigidTransform): IAutoMovieMotionHumanHand.IWrist => {
      const { position, rotation } = frame(shoe);
      return wrist(position, rotation);
    };
    const pull = requireMotionValue(readWardrobeAffordance(shoe, "hold", "handle"));
    const envelope = prepareWardrobeFootHandEnvelope(
      body,
      "left",
      context.entry.pose,
    );
    const passage = wardrobeFootPassage(context, "right", "left", false, {
      opening: requireMotionValue(readWardrobeAffordance(shoe, "opening", "aperture")),
      wear: requireMotionValue(readWardrobeAffordance(shoe, "wear", "socket")),
      pull,
      fingerHeight: (shoe, wrist) =>
        envelope.height(shoe, { position: wrist.point, rotation: wrist.rotation }),
      wrist: (shoe) => ({ success: true, value: { wrist: wristOf(shoe) } }),
      clearWrist: prepareWardrobeFootPullRoll(body, "right", pull),
    });
    const at: number = 0.898;
    let deepest: IWardrobeFootPassage | undefined;
    let pitch: number = -Infinity;
    for (const option of wardrobeFootPresentations("right", "left")) {
      const trial = passage.at(option);
      if (!trial.success) {
        assert.equal(readMotionFinding(trial).kind, "reach");
        continue;
      }
      const next: number = trial.value.plan.posture(at).pitch;
      if (next <= pitch) continue;
      deepest = trial.value;
      pitch = next;
    }
    assert.ok(deepest, "expected an admitted support and wrist geometry");
    const natural: IAutoMovieMotionHumanActionPlan = deepest.plan;
    const opening: number = 1.796;
    const clear: number = 2.3;
    const placedOpening: number = 1.2 * opening;
    const placedClear: number = placedOpening + 1.4 * (clear - opening);
    const end: number = placedClear + natural.end - clear;
    const phases: IAutoMovieMotionHumanPhases<"start" | "end" | "approach" | "insert" | "seated"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
      phases: [
        { name: "approach", length: placedOpening, fixed: true, event: false },
        {
          name: "insert",
          length: placedClear - placedOpening,
          fixed: true,
          event: false,
        },
        { name: "seated", length: natural.end - clear, fixed: true, event: false },
      ],
    }));
    const placed: IAutoMovieMotionHumanActionPlan = {
      ...natural,
      end,
      events: natural.events.map(({ name, time }) => ({
        name,
        time: time < opening
          ? 1.2 * time
          : time < clear
            ? placedOpening + 1.4 * (time - opening)
            : placedClear + time - clear,
      })),
      posture: (time: number): IAutoMovieMotionHumanPosture => {
        const t: number = time < placedOpening
          ? time / 1.2
          : time < placedClear
            ? opening + (time - placedOpening) / 1.4
            : clear + time - placedClear;
        const { limbs, digits: _digits, ...posture } = natural.posture(t);
        return {
          ...posture,
          limbs: { leftLeg: limbs.leftLeg!, rightLeg: limbs.rightLeg! },
        };
      },
    };
    const motion: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
      phases,
      base: prepareHumanPlan(planHumanAction(placed, context), {
        name: "thread.rightLeg",
        channels: ["root", "trunk", "leftLeg", "rightLeg", "leftArm", "rightArm"],
        start: 0,
        end,
      }),
      parts: [],
    }));
    const read = AutoMovieMotionHumanEvaluator.prepareRead(body, motion);
    const display = motionActionContext.prepareDisplay(body);
    const entry: IAutoMovieResolvedBones = body.poseResolution.resolveMap(
      context.entry.pose,
    );
    const t: number = 1.2 * at;
    const shown: IAutoMovieResolvedBones =
      display(read(t, [], undefined, held)).bones;
    const { seat, heelLeft, ballLeft } = body.surfaces.sockets;
    const { RIGID, SITE, SLIP } = AutoMovieEngineFilmTolerance;
    check(
      "support ankle",
      (bones) => bones[AutoMovieEngineBoneIndex.leftFoot]!.worldPosition,
      RIGID,
    );
    check("seat", socketPoint(seat), SITE);
    check("support heel", socketPoint(heelLeft), SLIP);
    check("support ball", socketPoint(ballLeft), SLIP);

    // This is the presentation whose opening seed reported left upper arm
    // against right upper leg. The neutral collider offset must ride the posed
    // thigh, including the actual working leg goal when the shoe opening arrives.
    const challenged: NonNullable<ReturnType<typeof passage.at>['value']> = requireMotionValue(passage.at({ knee: 86, abduction: 11, lean: "range" }));
    const hovered: IAutoMovieMotionHumanPosture = challenged.plan.posture(
      opening,
    );
    assert.ok(
      hovered.limbs.rightLeg!.point.y > challenged.worn.limbs.rightLeg!.point.y,
      "the pinned wrist arrives while the working leg is raised",
    );
    const thigh = body.colliders.segments.find(
      ({ bone }) => bone === "rightUpperLeg",
    )!;
    const visible = display(
      hovered,
    ).bones[AutoMovieEngineBoneIndex.rightUpperLeg]!;
    const expectedThigh: IAutoMovieRigidTransform = {
      position: AutoMovieEngineVector3.add(
        visible.worldPosition,
        AutoMovieEngineQuaternion.rotateVector(
          visible.worldRotation,
          thigh.offset,
        ),
      ),
      rotation: AutoMovieEngineQuaternion.multiply(
        visible.worldRotation,
        thigh.rotation,
      ),
    };
    const obstacle = prepareWardrobeFootSupport(body)(
      hovered,
    ).profile.find(({ bone }) => bone === "rightUpperLeg")!;
    assert.ok(vclose(obstacle.pose.position, expectedThigh.position));
    assert.ok(qclose(obstacle.pose.rotation, expectedThigh.rotation));

    const pin: IAutoMovieMotionHumanHand.IWrist =
      challenged.rolledWrist ?? wristOf(challenged.placed);
    const bind = prepareWardrobeFootPlacedBend(body, "left");
    const fit = bind(hovered);
    const transition: number =
      placedOpening + 1.4 * (challenged.transition - opening);
    const passing = bind(challenged.plan.posture(challenged.transition));
    const worn = bind(challenged.worn);
    const sliding: number = 1.6;
    const expected = {
      slide: fit(wristOf(challenged.beside)),
      opening: fit(pin),
      transition: passing(pin),
      clear: worn(pin),
    };
    const transport = entry[AutoMovieEngineBoneIndex.leftLowerArm]!.worldPosition;
    const bendAt = prepareWardrobeFootBend(
      [
        { time: sliding, bend: expected.slide },
        { time: placedOpening, bend: expected.opening },
        { time: transition, bend: expected.transition },
        { time: placedClear, bend: expected.clear },
      ],
      transport,
    );
    assert.ok(vclose(bendAt(placedClear), expected.clear));
    assert.ok(vclose(bendAt(transition), expected.transition));
    assert.ok(vclose(bendAt(placedOpening), expected.opening));
    assert.ok(vclose(bendAt(sliding), expected.slide));
    const quarter: number = placedOpening + (transition - placedOpening) / 4;
    const delta = AutoMovieEngineVector3.subtract(
      expected.transition,
      expected.opening,
    );
    assert.ok(
      vclose(
        bendAt(quarter),
        AutoMovieEngineVector3.addScaled(expected.opening, delta, 53 / 512),
      ),
    );
    assert.ok(vclose(bendAt(0), transport));
    assert.ok(vclose(bendAt(end), transport));
    bendAt(placedOpening).x += 1;
    assert.ok(vclose(bendAt(placedOpening), expected.opening));

    function check(
      label: string,
      point: (bones: IAutoMovieResolvedBones) => IAutoMovieVector3,
      tolerance: number,
    ): void {
      const anchor: IAutoMovieVector3 = point(entry);
      const error: number = AutoMovieEngineVector3.distance(point(shown), anchor);
      assert.ok(
        error <= tolerance,
        `${label} drifted ${error} m at ${t} s (limit ${tolerance} m)`,
      );
    }
  });
});
