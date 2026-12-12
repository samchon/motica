import type {
  AutoMovieHumanSide,
  IAutoMovieMotionError,
  IAutoMovieMotionEvent,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanPreparedContact,
  IAutoMovieMotionHumanDive,
  IAutoMovieMotionHumanPrepared,
} from "@automovie/interface";
import assert from "node:assert/strict";
import { test } from "vitest";

import { AutoMovieMotionHumanAuthoring } from "../authoring/AutoMovieMotionHumanAuthoring";
import { AutoMovieMotionHumanFlight } from "../authoring/AutoMovieMotionHumanFlight";
import { AutoMovieMotionHumanFoot } from "../authoring/AutoMovieMotionHumanFoot";
import { AutoMovieMotionHumanPhases } from "../authoring/AutoMovieMotionHumanPhases";
import { humanFixtureBody } from "../internal/test/motions/humanFixtureBody";
import { oneFootSportContext } from "../internal/test/motions/oneFootSportContext";
import { readMotionFinding } from "../internal/test/motions/readMotionFinding";
import { requireMotionValue } from "../internal/test/motions/requireMotionValue";
import { AutoMovieMotionHumanSport } from "./AutoMovieMotionHumanSport";

/**
 * Keeper dives and tackles hand measured flights to a grounded slide.
 *
 * @evidence contracts/development/common.md#meaningful-documentation The fixture distinguishes a rightward keeper dive and a forward left-hip tackle.
 * @evidence contracts/development/testing.md#behavioral-verification Both templates pass their named arrival and the prepared approach into the ground slide command.
 * @evidence contracts/development/testing.md#independent-expectations The authored push and measured flight join at 0.75 s, and ground support owns the ending base.
 */
test("assigns the correct side arrival to a keeper dive and hip arrival to a tackle", async (): Promise<void> => {
  const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
  const dive: IAutoMovieMotionHumanDive.IGoalkeeperDive = {
    side: "right", feet: "left", push: 0.25,
    velocity: { x: -2, y: 1.8, z: 0 }, friction: 0.5, settle: 0.75,
  };
  const tackle: IAutoMovieMotionHumanDive.ISlidingTackle = {
    ...dive, side: "left", feet: "right", lean: 0.125,
    velocity: { x: 0, y: 1, z: 2 },
  };
  const diving: IAutoMovieMotionHumanActionContext<typeof dive> = oneFootSportContext(body, dive, "left");
  const tackling: IAutoMovieMotionHumanActionContext<typeof tackle> = oneFootSportContext(body, tackle, "right");
  const finding: IAutoMovieMotionError = readMotionFinding(AutoMovieMotionHumanSport.goalkeeperDive({
    ...diving, params: { ...dive, side: "left" },
  }));
  assert.equal(finding.path, "velocity");
  check(diving, "left", requireMotionValue(AutoMovieMotionHumanSport.goalkeeperDive(diving)));
  check(tackling, "right", requireMotionValue(AutoMovieMotionHumanSport.slidingTackle(tackling)));

  function check(
    context: IAutoMovieMotionHumanActionContext<typeof dive | typeof tackle>,
    foot: AutoMovieHumanSide,
    plan: IAutoMovieMotionHumanPrepared,
  ): void {
    const hip: boolean = "lean" in context.params;
    const phases: NonNullable<ReturnType<typeof AutoMovieMotionHumanPhases.sequenceResult<"push" | "release">>["value"]> =
      requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
        phases: [
          { name: "push", length: 0.25, fixed: true, event: false },
          { name: "release", length: 0.75, fixed: true, event: false },
        ],
      }));
    const push: ReturnType<typeof AutoMovieMotionHumanFlight.takeoff> =
      AutoMovieMotionHumanFlight.takeoff(context, {
        phases, start: "start", time: "release", feet: foot, arms: !hip, velocity: context.params.velocity,
      });
    const under: IAutoMovieMotionHumanActionContext =
      AutoMovieMotionHumanAuthoring.over(context, [requireMotionValue(push)]);
    const measured: ReturnType<typeof AutoMovieMotionHumanFlight.measureRotate> =
      AutoMovieMotionHumanFlight.measureRotate(under, {
        release: 0.25,
        axis: hip ? "transverse" : "sagittal",
        somersaults: -0.25,
        twists: hip ? 0.125 : 0,
        shape: "straight",
        velocity: context.params.velocity,
        land: AutoMovieMotionHumanFoot.entryContact(context, foot).target,
        landing: "body",
        landingPlacement: "height",
      });
    const touchdown: number = 0.25 + requireMotionValue(measured).duration;
    assert.equal(plan.contacts[0]?.part, `${foot}Foot`);
    assert.equal(plan.contacts[1]?.kind, "pivot");
    const bearing: IAutoMovieMotionHumanPreparedContact | undefined =
      plan.contacts.find((contact: IAutoMovieMotionHumanPreparedContact): boolean => contact.kind === "bear");
    assert.ok(bearing?.material !== undefined);
    assert.ok(hip
      ? bearing.region === "hipLeft" || bearing.part === "leftUpperLeg"
      : bearing.region === "hipRight" || bearing.part === "chest" || bearing.part === "rightUpperLeg" ||
        bearing.part === "rightUpperArm" || bearing.part === "rightLowerArm");
    assert.ok(Math.abs(bearing.start * plan.end - touchdown) <= 1e-12);
    for (const name of ["touchdown", "slide"]) {
      const time: number | undefined = plan.events.find((event: IAutoMovieMotionEvent): boolean => event.name === name)?.time;
      assert.ok(time !== undefined && Math.abs(time - touchdown) <= 1e-12);
    }
    assert.equal(plan.decisive, "touchdown");
    assert.equal(plan.ends?.kind, "lying");
  }
});
