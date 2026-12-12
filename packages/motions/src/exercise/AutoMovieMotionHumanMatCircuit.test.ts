import assert from "node:assert/strict";
import { test } from "vitest";
import { AutoMovieArchetypeBarbell, AutoMovieArchetypeBench } from "@automovie/archetypes";
import { nclose } from "@automovie/config";
import type {
  IAutoMovieMotionFrameTarget,
  IAutoMovieMotionHumanConditioning,
  IAutoMovieMotionHumanGymMachine,
  IAutoMovieMotionHumanPrepared,
  IAutoMovieQuaternion,
} from "@automovie/interface";

import { AutoMovieMotionHumanMat, AutoMovieMotionHumanObject } from "../index";
import { MAT_POSES } from "../internal/exercise-floor/MAT_POSES";
import { humanFixtureBody } from "../internal/test/motions/humanFixtureBody";
import { motionActionContext } from "../internal/test/motions/motionActionContext";
import { requireArchetypeFixture } from "../internal/test/requireArchetypeFixture";
import { readMotionFinding } from "../internal/test/motions/readMotionFinding";
import { requireMotionValue } from "../internal/test/motions/requireMotionValue";

/**
 * The burpee transfers bearing before flight and the press works a real shaft on a real bench.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Names both weight-bearing configurations and distinct terminal cues.
 * @evidence contracts/development/testing.md#behavioral-verification Calls the two public templates with measured floor stations and constructed equipment.
 * @evidence contracts/development/testing.md#independent-expectations The setup predicts the authored contact and flight seconds independently of the prepared paths.
 */
test("Burpee and loaded bench movements publish the ordered supports", async () => {
  const body = await humanFixtureBody("m-average");
  const at = (x: number, z: number): IAutoMovieMotionFrameTarget => ({ type: "surface", under: { x, y: 0, z } });
  const burpee: IAutoMovieMotionHumanConditioning.IBurpee = {
    count: 1,
    palms: { left: at(0.21, 0.51), right: at(-0.21, 0.51) },
    toes: { left: at(0.13, -0.96), right: at(-0.13, -0.96) },
    floor: at(0, 0.24), footLift: 0.08,
    crouch: MAT_POSES.crouch, plank: MAT_POSES.plank, bottom: MAT_POSES.bottom,
    timing: { enter: 0.45, stretch: 0.30, lower: 0.25, hold: 0.12, press: 0.25, tuck: 0.30, drive: 0.25, fly: 0.24, absorb: 0.18, return: 0.21 },
  };
  const cues = (plan: IAutoMovieMotionHumanPrepared, name: string): number => plan.events.find((cue) => cue.name === name)!.time;
  const bodyweight: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanMat.burpee(motionActionContext(body, burpee)));
  const chest: number = cues(bodyweight, "chest1");
  assert.ok(nclose(chest, 1, 1e-12));
  assert.ok(bodyweight.contacts.some(({ part, start, end }) =>
    part === "chest" && nclose(start * bodyweight.end, chest, 1e-12) &&
      nclose((end - start) * bodyweight.end, burpee.timing.hold, 1e-12),
  ));
  assert.ok(nclose(cues(bodyweight, "landed1") - cues(bodyweight, "takeoff1"), burpee.timing.fly, 1e-12));

  const benchModel = requireArchetypeFixture(AutoMovieArchetypeBench.create({ kind: "flat" }));
  const barModel = requireArchetypeFixture(AutoMovieArchetypeBarbell.create({ kind: "womens", load: 0 }));
  const bench = AutoMovieMotionHumanObject.prop("bench", benchModel, { at: { x: 0, y: 0, z: -0.56 }, yaw: 0, fixed: true });
  const bar = AutoMovieMotionHumanObject.prop("bar", barModel, { at: { x: 0, y: 0.84, z: 0.28 }, yaw: 0 });
  const turn: IAutoMovieQuaternion = { x: 0, y: 0, z: 0, w: 1 };
  const press: IAutoMovieMotionHumanGymMachine.IBenchPress = {
    count: 1, on: { kind: "prop", subject: "bench", point: "surface" },
    prop: "bar", lead: "left", supportGrip: "gripRight", frame: { type: "link", link: "chest" },
    chest: { position: { x: 0, y: 0, z: 0.10 }, rotation: turn },
    lockout: { position: { x: 0, y: 0.06, z: 0.50 }, rotation: turn },
    enter: 2.1, lower: 0.75, hold: 0.25, press: 0.65,
  };
  const context = motionActionContext(body, press, { props: [bench, bar], holds: { left: "bar" } });
  const loaded: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanMat.benchPress(context));
  assert.ok(nclose(cues(loaded, "press1") - cues(loaded, "chest1"), press.hold, 1e-12));
  assert.equal(loaded.decisive, "locked");
  assert.ok(loaded.contacts.some(({ part, support }) => part === "back" && support.kind === "prop" && support.subject === "bench"));
  assert.ok(loaded.contacts.some(({ part, support }) => part === "rightHand" && support.kind === "prop" && support.subject === "bar"));
  assert.equal(readMotionFinding(AutoMovieMotionHumanMat.benchPress({ ...context, params: { ...press, hold: 0 } }))?.path, "hold");
});
