import assert from "node:assert/strict";
import { describe, test } from "vitest";
import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineFilmTolerance,
  AutoMovieEngineMath,
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieMotionFrameTarget,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanEffectorGoal,
  IAutoMovieMotionHumanPhases,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionHumanReach,
  IAutoMovieMotionHumanReachGoalStage,
  IAutoMovieVector3,
} from "@automovie/interface";

import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";
import { preparedCurve } from "../test/motions/preparedCurve";
import { preparedMotion } from "../test/motions/preparedMotion";
import { AutoMovieMotionHumanAuthoring } from "../../authoring/AutoMovieMotionHumanAuthoring";
import { AutoMovieMotionHumanBase } from "../../authoring/AutoMovieMotionHumanBase";
import { AutoMovieMotionHumanPhases } from "../../authoring/AutoMovieMotionHumanPhases";
import { AutoMovieMotionHumanReach } from "../../authoring/AutoMovieMotionHumanReach";
import { AutoMovieMotionHumanEvaluator } from "../../perform/AutoMovieMotionHumanEvaluator";
import { AutoMovieMotionHumanPosture } from "../../posture/AutoMovieMotionHumanPosture";
import { prepareFrame } from "../hand-placement/human-hand/prepareFrame";
import { prepareFrameRead } from "../hand-placement/human-hand/prepareFrameRead";
import { reachArm } from "./reachArm";
import { readMotionFinding } from "../test/motions/readMotionFinding";
import { requireMotionValue } from "../test/motions/requireMotionValue";

/** How near the palm lands and the wrist returns, metres. */
const NEAR: number = 0.01;

/** A world target at a point, unturned. */
function world(point: IAutoMovieVector3): IAutoMovieMotionFrameTarget {
  return {
    type: "world",
    transform: { position: point, rotation: AutoMovieEngineQuaternion.identity() },
  };
}

describe("reachArm", async () => {
  const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
  const context: IAutoMovieMotionHumanActionContext = motionActionContext(body, {});
  const phases: IAutoMovieMotionHumanPhases = requireMotionValue(AutoMovieMotionHumanPhases.of(context, {
    approach: 0.6,
    hold: 0.5,
    release: 0.6,
  }));
  const demand = body.poseResolution.prepareBones(["rightUpperArm", "rightHand"]);
  const bones = demand.map(context.entry.pose);
  const shoulder: IAutoMovieVector3 =
    bones[AutoMovieEngineBoneIndex.rightUpperArm]!.worldPosition;
  // 0.3 m below and 0.45 m ahead of the right shoulder.
  const point: IAutoMovieVector3 = {
    x: shoulder.x,
    y: shoulder.y - 0.3,
    z: shoulder.z + 0.45,
  };
  const goal: IAutoMovieMotionHumanEffectorGoal = {
    effector: { type: "hand", side: "right" },
    target: world(point),
    align: "contact",
  };
  const props: IAutoMovieMotionHumanReach.IArm<string> = {
    phases,
    side: "right",
    stages: [{ type: "goal", goal, start: "contact", end: "release" }],
    start: "start",
    back: "end",
  };
  const base = AutoMovieMotionHumanBase.entered(context, { phases });
  const display = AutoMovieMotionHumanPosture.prepareDisplay(body);
  const last: number = phases.end * (1 - Number.EPSILON);

  /** The posture a composed act of the part reads at a second. */
  function sampled(part: IAutoMovieMotionHumanPreparedPart): (time: number) => IAutoMovieMotionHumanPosture {
    const read = AutoMovieMotionHumanEvaluator.prepareRead(
      body,
      requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, { phases, base, parts: [part] })),
    );
    return (time: number) => read(time, [], undefined, context.entry.posture);
  }

  /** The goal 1.3 reaches ahead of the shoulder. */
  function far(): IAutoMovieMotionHumanEffectorGoal {
    const reach: number = requireMotionValue(AutoMovieMotionHumanReach.prepareMeasure(context, {
      limb: "rightArm",
      side: "right",
      target: world(point),
    })(0)).reach;
    return {
      ...goal,
      target: world({ x: shoulder.x, y: shoulder.y, z: shoulder.z + 1.3 * reach }),
    };
  }

  test("writes the arm alone and reports its margin, scatter and shape", () => {
    const part: IAutoMovieMotionHumanPreparedPart = requireMotionValue(reachArm(context, props));
    assert.equal(part.tracks.length, 1);
    const track = part.tracks[0]!;
    assert.ok(track.type === "limb" && track.limb === "rightArm");
    assert.ok(part.defaults.some((use) => use.key === "reach.margin"));
    // A goal with no positional tolerance draws no endpoint scatter.
    assert.ok(!(part.variations ?? []).some((use) => use.key.includes("scatter")));
    const toleranced: IAutoMovieMotionHumanPreparedPart = requireMotionValue(reachArm(context, {
      ...props,
      stages: [
        {
          type: "goal",
          goal: { ...goal, tolerance: { position: { type: "ball", radius: 0.01 } } },
          start: "contact",
          end: "release",
        },
      ],
    }));
    assert.ok(
      (toleranced.variations ?? []).some((use) => use.key.startsWith("reach.hand.scatter")),
    );
    // A named shape adds the right hand's fingers and nothing of the left.
    const shaped: IAutoMovieMotionHumanPreparedPart = requireMotionValue(reachArm(context, { ...props, shape: "flat" }));
    assert.ok(
      shaped.tracks.some((t) => t.type === "joint" && t.bone.startsWith("rightIndex")),
    );
    assert.ok(shaped.tracks.every((t) => t.type !== "joint" || t.bone.startsWith("right")));
  });

  test("lays the palm on the point at the contact and hangs the arm again by the end", () => {
    const read: ReturnType<typeof sampled> = sampled(requireMotionValue(reachArm(context, props)));
    // The palm is read off the displayed pose, never off the part's own goal.
    const surface = prepareFrame(body, "right", "palm", "relaxed");
    const palm: IAutoMovieVector3 = surface(demand.map(display(read(phases.time("contact"))))).point;
    assert.ok(AutoMovieEngineVector3.distance(palm, point) < NEAR);
    const wrist: IAutoMovieVector3 =
      demand.map(display(read(last)))[AutoMovieEngineBoneIndex.rightHand]!.worldPosition;
    const hung: IAutoMovieVector3 = bones[AutoMovieEngineBoneIndex.rightHand]!.worldPosition;
    assert.ok(AutoMovieEngineVector3.distance(wrist, hung) < NEAR);
  });

  test("leans over a stage beyond reach and refuses it without the recourse", () => {
    const beyond: IAutoMovieMotionHumanEffectorGoal = far();
    const leaned = sampled(
      requireMotionValue(reachArm(context, {
        ...props,
        stages: [{ type: "goal", goal: beyond, start: "contact", end: "release" }],
        recourse: ["lean"],
      })),
    );
    const advanced = (time: number): number =>
      demand.map(display(leaned(time)))[AutoMovieEngineBoneIndex.rightUpperArm]!.worldPosition.z;
    // The lean brings the shoulder toward the goal over the hold and back by the end.
    assert.ok(advanced(phases.time("contact")) > shoulder.z);
    assert.ok(advanced(phases.time("release")) > shoulder.z);
    assert.ok(Math.abs(advanced(last) - shoulder.z) < NEAR);

    const refusal: ReturnType<typeof readMotionFinding> = readMotionFinding(
      reachArm(context, {
          ...props,
          stages: [{ type: "goal", goal: beyond, start: "contact", end: "release" }],
          recourse: [],
        }),
    );
    assert.equal(refusal.kind, "reach");
    assert.equal(refusal.axis, "stages[0].goal.target");
  });

  test("recruits recourse for a between-stroke whose turning endpoint lies beyond reach", () => {
    const beyond: IAutoMovieMotionHumanEffectorGoal = far();
    const strokeStage: IAutoMovieMotionHumanReach.IStage<string> = {
      type: "stroke",
      stroke: { type: "between", from: goal, to: beyond },
      effector: goal.effector,
      count: 2,
      start: "contact",
      end: "release",
    };
    const leaned = sampled(
      requireMotionValue(reachArm(context, {
        ...props,
        stages: [strokeStage],
        recourse: ["rise", "lean"],
      })),
    );
    const advanced = (time: number): number =>
      demand.map(display(leaned(time)))[AutoMovieEngineBoneIndex.rightUpperArm]!.worldPosition.z;
    assert.ok(advanced(phases.time("contact")) > shoulder.z);
    assert.ok(advanced(phases.time("release")) > shoulder.z);
    assert.ok(Math.abs(advanced(last) - shoulder.z) < NEAR);

    const refusal: ReturnType<typeof readMotionFinding> = readMotionFinding(
      reachArm(context, {
          ...props,
          stages: [strokeStage],
          recourse: [],
        }),
    );
    assert.equal(refusal.kind, "reach");
    assert.equal(refusal.axis, "stages[0].stroke.to.target");
  });

  test("refuses no stages and stages out of clock order", () => {
    for (const stages of [
      [],
      [
        { type: "goal", goal, start: "release" },
        { type: "goal", goal, start: "contact" },
      ],
    ] as IAutoMovieMotionHumanReach.IArm<string>["stages"][]) {
      const refusal: ReturnType<typeof readMotionFinding> = readMotionFinding(
        reachArm(context, { ...props, stages }),
      );
      assert.equal(refusal.kind, "parameter");
      assert.equal(refusal.axis, "stages");
    }
  });

  describe("a touching stage", () => {
    const tolerant: IAutoMovieMotionHumanEffectorGoal = {
      ...goal,
      tolerance: { position: { type: "ball", radius: 0.01 } },
    };
    const surface = prepareFrameRead(body, "right", "palm", "relaxed");
    const palmDemand = body.poseResolution.prepareBones(surface.requiredBones());

    /** The arm part of one toleranced stage, touching or not. */
    function arm(touch: boolean): IAutoMovieMotionHumanPreparedPart {
      return requireMotionValue(reachArm(context, {
        ...props,
        stages: [
          {
            type: "goal",
            goal: tolerant,
            start: "contact",
            end: "release",
            ...(touch ? { touch: true as const } : {}),
          },
        ],
      }));
    }

    test("is met exactly where a plain goal draws its scatter", () => {
      const plain: IAutoMovieMotionHumanPreparedPart = arm(false);
      const touching: IAutoMovieMotionHumanPreparedPart = arm(true);
      const scatters = (part: IAutoMovieMotionHumanPreparedPart): boolean =>
        (part.variations ?? []).some((use) => use.key.startsWith("reach.hand.scatter"));
      assert.ok(scatters(plain));
      assert.ok(!scatters(touching));
      assert.ok(touching.defaults.some((use) => use.key === "contact.touch"));
      // Within 1 mm, far inside the 1 cm ball the plain goal may use.
      const palm = surface.read(
        palmDemand.map(display(sampled(touching)(phases.time("contact")))),
      );
      assert.ok(AutoMovieEngineVector3.distance(palm.point, point) < 0.001);
    });

    test("reaches a fixed last-key contact from the outgoing translated trunk", () => {
      const contact = surface.read(
        palmDemand.map(display(sampled(arm(true))(phases.time("contact")))),
      );
      // The trunk slides 1 m along +X over the act.
      const outbound: IAutoMovieMotionHumanPreparedPart = preparedMotion.part({
        tracks: [
          {
            type: "root",
            blend: "add",
            start: 0,
            end: phases.end,
            position: preparedCurve.line(phases.end, [0, 0, 0], [1, 0, 0]),
            rotation: preparedCurve.yaw(phases.end, 0),
          },
        ],
      });
      const terminal: IAutoMovieVector3 = AutoMovieEngineVector3.add(contact.point, {
        x: 1,
        y: 0,
        z: 0,
      });
      const stage: IAutoMovieMotionHumanReachGoalStage = {
        type: "goal",
        start: "end",
        touch: true,
        fixedWrist: true,
        goal: {
          effector: { type: "hand", side: "right", surface: "palm" },
          target: {
            type: "world",
            transform: {
              position: terminal,
              rotation: AutoMovieEngineMath.quaternionFromBasis(
                AutoMovieEngineVector3.cross(contact.normal, contact.forward),
                contact.normal,
                contact.forward,
              ),
            },
          },
          freedom: { type: "fixed" },
          margin: { type: "share", share: 1 },
        },
      };
      const fixed: IAutoMovieMotionHumanPreparedPart = requireMotionValue(reachArm(
        AutoMovieMotionHumanAuthoring.over(context, [outbound]),
        { phases, side: "right", start: "start", recourse: [], stages: [stage] },
      ));
      const read = AutoMovieMotionHumanEvaluator.prepareRead(
        body,
        requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, { phases, base: outbound, parts: [fixed] })),
      );
      const palm = surface.read(
        palmDemand.map(
          display(
            read(
              AutoMovieEngineMath.adjacentFloat64(phases.end, false),
              [],
              undefined,
              context.entry.posture,
            ),
          ),
        ),
      );
      const limit: number = AutoMovieEngineFilmTolerance.REFINEMENT;
      assert.ok(AutoMovieEngineVector3.distance(palm.point, terminal) <= limit);
      assert.ok(AutoMovieEngineVector3.distance(palm.normal, contact.normal) <= limit);
      assert.ok(AutoMovieEngineVector3.distance(palm.forward, contact.forward) <= limit);

      // A fixed contact cannot replace the continuous entry pose at its own start.
      const coincident: ReturnType<typeof readMotionFinding> = readMotionFinding(
        reachArm(context, {
            phases,
            side: "right",
            start: "start",
            recourse: [],
            stages: [{ ...stage, start: "start" }],
          }),
      );
      assert.equal(coincident.kind, "parameter");
      assert.equal(coincident.axis, "stages");
    });
  });
});
