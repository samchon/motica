import { AutoMovieEngineQuaternion } from "@automovie/engine";
import type {
  IAutoMovieMotionError,
  IAutoMovieMotionEvent,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanContactWindow,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPrepared,
  IAutoMovieQuaternion,
} from "@automovie/interface";
import assert from "node:assert/strict";
import { test } from "vitest";

import { AutoMovieMotionHumanAuthoring } from "../authoring/AutoMovieMotionHumanAuthoring";
import { AutoMovieMotionHumanFlight } from "../authoring/AutoMovieMotionHumanFlight";
import { AutoMovieMotionHumanPhases } from "../authoring/AutoMovieMotionHumanPhases";
import { humanFixtureBody } from "../internal/test/motions/humanFixtureBody";
import { motionActionContext } from "../internal/test/motions/motionActionContext";
import { readMotionFinding } from "../internal/test/motions/readMotionFinding";
import { requireMotionValue } from "../internal/test/motions/requireMotionValue";
import { AutoMovieMotionHumanSport } from "./AutoMovieMotionHumanSport";

/**
 * The high jump owns the one-foot departure, bar and back-first mat reception.
 *
 * @evidence contracts/development/common.md#meaningful-documentation The plan fixture names the last foot, bar and material mat and fixes the projected flight length.
 * @evidence contracts/development/testing.md#behavioral-verification Observes the public commands called by the template and the resulting action clock.
 * @evidence contracts/development/testing.md#independent-expectations The reception starts on the measured descent after the authored plant, and its command requires the back as the first part to touch.
 */
test("composes a one-foot Fosbury takeoff and a checked back landing", async (): Promise<void> => {
  const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
  const params: AutoMovieMotionHumanSport.IFosburyFlop = {
    takeoffFoot: "right",
    push: 0.25,
    velocity: { x: 3, y: 3, z: 0 },
    twists: 0.5,
    bar: "bar",
    mat: { type: "site", entity: "mat", site: "top" },
    frequency: 5,
    travel: 0.3,
    absorb: 0.25,
  };
  const standing: IAutoMovieMotionHumanActionContext = motionActionContext(body, {});
  const joints: IAutoMovieMotionHumanPosture["joints"] = {};
  for (const { bone, flexion, abduction, twist } of standing.entry.pose.joints)
    joints[bone] = [flexion ?? 0, abduction ?? 0, twist ?? 0];
  joints.leftUpperLeg = [30, 0, 0];
  joints.leftLowerLeg = [75, 0, 0];
  const rotation: IAutoMovieQuaternion = AutoMovieEngineQuaternion.identity();
  type Context = IAutoMovieMotionHumanActionContext<AutoMovieMotionHumanSport.IFosburyFlop>;
  const bound: Context = motionActionContext(body, params, {
    posture: { ...standing.entry.posture, joints, limbs: {} },
    supports: [{ part: "rightFoot", kind: "plant", support: { kind: "ground" } }],
    props: [
      {
        subject: params.bar,
        fixed: true,
        frame: { position: { x: 1.1, y: 0.4, z: 0 }, rotation },
        points: {},
        shapes: [{
          id: "bar",
          kind: "box",
          material: "bar",
          halfExtents: { x: 0.015, y: 0.015, z: 2 },
          transform: { position: { x: 0, y: 0, z: 0 }, rotation },
        }],
      },
      {
        subject: "mat",
        frame: { position: { x: 2.5, y: 0.35, z: 0 }, rotation },
        points: {},
        affordances: [{
          id: "top",
          kind: "surface",
          width: 2.2,
          depth: 2.2,
          extent: null,
          frame: {
            translation: { x: 0, y: 0, z: 0 },
            rotation,
            scale: { x: 1, y: 1, z: 1 },
          },
        }],
      },
    ],
  });
  const context: Context = {
    ...bound,
    entry: {
      ...bound.entry,
      feet: {
        ...bound.entry.feet,
        left: { ...bound.entry.feet.left, planted: false },
      },
    },
  };
  const phases: ReturnType<typeof AutoMovieMotionHumanPhases.sequence<"push">> =
    AutoMovieMotionHumanPhases.sequence(context, {
      phases: [{ name: "push", length: params.push, fixed: true, event: false }],
    });
  const departure: ReturnType<typeof AutoMovieMotionHumanFlight.takeoff> =
    AutoMovieMotionHumanFlight.takeoff(context, {
      phases, start: "start", time: "end", feet: "right", velocity: params.velocity,
    });
  const launched: IAutoMovieMotionHumanActionContext = AutoMovieMotionHumanAuthoring.over(
    context, [requireMotionValue(departure)],
  );
  const measured: ReturnType<typeof AutoMovieMotionHumanFlight.measureRotate> =
    AutoMovieMotionHumanFlight.measureRotate(launched, {
      release: params.push,
      somersaults: 0.25,
      twists: 0.5,
      shape: "arch",
      velocity: params.velocity,
      land: params.mat,
      landing: "body",
      landingPlacement: "height",
    });
  const arrival: number = params.push + requireMotionValue(measured).duration;
  const plan: IAutoMovieMotionHumanPrepared = requireMotionValue(
    AutoMovieMotionHumanSport.fosburyFlop(context),
  );
  assert.deepEqual(
    plan.contacts.map(({ part, kind }: IAutoMovieMotionHumanContactWindow): string[] => [part, kind]),
    [["rightFoot", "plant"], ["rightFoot", "pivot"], ["back", "lie"]],
  );
  assert.equal(plan.events.find(({ name }: IAutoMovieMotionEvent): boolean => name === "takeoff")?.time, params.push);
  assert.equal(plan.contacts[1]!.end, params.push / plan.end);
  const back: IAutoMovieMotionHumanContactWindow = plan.contacts[2]!;
  const touchdown: number | undefined = plan.events.find(({ name }: IAutoMovieMotionEvent): boolean => name === "touchdown")?.time;
  assert.ok(touchdown !== undefined && touchdown > params.push && touchdown <= arrival);
  assert.ok(back.material !== undefined && Math.abs(back.material.clearance) < 0.0001);
  assert.equal(back.start, touchdown / plan.end);
  assert.equal(plan.decisive, "touchdown");
  assert.equal(plan.ends?.kind, "lying");
  assert.equal(plan.end, arrival + params.absorb);

  const blocked: ReturnType<typeof AutoMovieMotionHumanSport.fosburyFlop> =
    AutoMovieMotionHumanSport.fosburyFlop({ ...context, params: { ...params, bar: "absent" } });
  const obstacle: IAutoMovieMotionError = readMotionFinding(blocked);
  assert.equal(obstacle.axis, "obstacle");
  assert.equal(obstacle.value, "absent");
  assert.ok(blocked.value !== null);
  assert.equal(blocked.value.end, arrival);
  assert.equal(blocked.value.ends?.kind, "airborne");
  assert.equal(blocked.value.decisive, undefined);
  assert.ok(!blocked.value.events.some(({ name }: IAutoMovieMotionEvent): boolean => name === "touchdown"));
  assert.ok(!blocked.value.contacts.some(({ kind }: IAutoMovieMotionHumanContactWindow): boolean => kind === "lie"));
  const finding: IAutoMovieMotionError = readMotionFinding(AutoMovieMotionHumanSport.fosburyFlop({
    ...context, params: { ...params, push: 0 },
  }));
  assert.equal(finding.path, "push");
});
