import type { IAutoMovieMotionHumanPhases } from "@automovie/interface";
import type { IAutoMovieMotionError } from "@automovie/interface";
import { requireMotionValue } from "../test/motions/requireMotionValue";
import { readMotionFinding } from "../test/motions/readMotionFinding";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieMotionHumanBody } from "@automovie/interface";

import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";
import { syntheticHumanPlan } from "../test/motions/synthetic/syntheticHumanPlan";

import { AutoMovieMotionHumanPhases } from "../../authoring/AutoMovieMotionHumanPhases";
import { prepareStandPosture } from "../locomotion/prepareStandPosture";
import { prepareBaseLap } from "./prepareBaseLap";
import { planSitOnLap } from "./planSitOnLap";

describe("prepareBaseLap", () => {
  function hostPartner(body: IAutoMovieMotionHumanBody, hipY: number) {
    const stand = prepareStandPosture(body)({ x: 0, y: 0, z: 0 }, 0);
    return {
      subject: "host",
      body,
      plan: syntheticHumanPlan({
        duration: 8,
        posture: {
          ...stand,
          root: { x: 0, y: hipY - body.measure.hipHeight, z: 0 },
          joints: {
            ...stand.joints,
            leftUpperLeg: [90, 0, 0] as const,
            rightUpperLeg: [90, 0, 0] as const,
            leftLowerLeg: [90, 0, 0] as const,
            rightLowerLeg: [90, 0, 0] as const,
          },
          limbs: {},
        },
      }),
    };
  }

  test("admits matching bilateral lap instants and refuses non-positive or mismatched seated times", async () => {
    const body = await humanFixtureBody("m-average");
    const context = motionActionContext(
      body,
      {},
      {
        at: { x: 0, y: 0, z: 0.55 },
        partners: [hostPartner(body, 0.36)],
      },
    );
    const reference: NonNullable<ReturnType<typeof planSitOnLap>["value"]> = requireMotionValue(planSitOnLap({
      ...context,
      params: { partner: "host", hold: 0.5 },
    }));
    const seated: number = reference.events.find((e: typeof reference.events[number]): boolean => e.name === "seated")!.time;
    const phases: IAutoMovieMotionHumanPhases<"start" | "end" | "lead" | "seated" | "wrongSeated"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
      phases: [
        { name: "lead", length: seated, fixed: true, event: false },
        { name: "seated", length: 0.2, fixed: true },
        { name: "wrongSeated", length: reference.end - seated - 0.2, fixed: true },
      ],
    }));

    const prepared: NonNullable<ReturnType<typeof prepareBaseLap>["value"]> = requireMotionValue(prepareBaseLap(context, {
      phases,
      partner: "host",
      times: { seated: "seated" },
    }));
    assert.equal(
      prepared.contacts.filter((c: typeof prepared.contacts[number]): boolean => c.part === "seat").length,
      2,
    );

    {
      const finding: IAutoMovieMotionError = readMotionFinding(prepareBaseLap(context, {
          phases,
          partner: "host",
          times: { seated: "start" },
        }));
      assert.ok(finding.axis === "seated");
    }

    {
      const finding: IAutoMovieMotionError = readMotionFinding(prepareBaseLap(context, {
          phases,
          partner: "host",
          times: { seated: "wrongSeated" },
        }));
      assert.ok(finding.axis === "seated");
    }
  });
});
