import { nclose } from "@automovie/config";
import type {
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanPrepared,
  IAutoMovieMotionHumanProp,
  IAutoMovieMotionHumanPushPull,
} from "@automovie/interface";
import assert from "node:assert/strict";
import { describe, test } from "vitest";

import {
  AutoMovieMotionHumanPropActs,
} from "../index";
import { drivenCarrierFixture } from "../internal/test/motions/authoring/drivenCarrierFixture";
import { humanFixtureBody } from "../internal/test/motions/humanFixtureBody";
import { motionActionContext } from "../internal/test/motions/motionActionContext";
import { readMotionFinding } from "../internal/test/motions/readMotionFinding";
import { requireMotionValue } from "../internal/test/motions/requireMotionValue";

describe("AutoMovieMotionHumanPropActs.pushPull", () => {
  test("names the missing cue input or incompatible mode", async () => {
    const performer: IAutoMovieMotionHumanBody =
      await humanFixtureBody("m-average");
    const cases: [IAutoMovieMotionHumanPushPull.IParams, string][] = [
      [{ prop: "crate", way: "drag", moves: false, duration: 2 }, "way"],
      [{ prop: "crate", way: "push", moves: false, duration: 0 }, "duration"],
      [{ prop: "crate", way: "push", moves: false }, "duration"],
      [{ prop: "crate", way: "push" }, "to"],
      [{ prop: "crate", way: "drag", to: { x: 0, y: 0, z: -2 } }, "to"],
    ];
    for (const [params, axis] of cases) {
      const finding: ReturnType<typeof readMotionFinding> = readMotionFinding(AutoMovieMotionHumanPropActs.pushPull(
        motionActionContext(performer, params),
      ));
      assert.deepEqual([finding.kind, finding.axis], ["parameter", axis]);
    }
  });

  test("admits an unbounded dwell but requires a separate release and return", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const prop: IAutoMovieMotionHumanProp = drivenCarrierFixture(body);
    const params: IAutoMovieMotionHumanPushPull.IParams = {
      prop: prop.subject, way: "push", moves: false, load: "light", duration: Infinity,
    };
    const missing: ReturnType<typeof AutoMovieMotionHumanPropActs.pushPull> =
      AutoMovieMotionHumanPropActs.pushPull(motionActionContext(body, params));
    assert.ok(!missing.success);
    assert.equal(missing.value, null);
    assert.equal(missing.errors[0]!.kind, "affordance");
    assert.equal(missing.errors[0]!.axis, "prop");
    assert.equal(missing.errors[0]!.value, prop.subject);
    for (const duration of [Infinity, Number.MAX_VALUE]) {
      const result: ReturnType<typeof AutoMovieMotionHumanPropActs.pushPull> =
        AutoMovieMotionHumanPropActs.pushPull(
          motionActionContext(body, { ...params, duration }, { props: [prop] }),
        );
      assert.ok(!result.success);
      assert.equal(result.value, null);
      assert.equal(result.errors[0]!.kind, "parameter");
      assert.equal(result.errors[0]!.axis, "duration");
      assert.equal(result.errors[0]!.value, duration);
    }
  });

  test("holds two flat palms for the authored dwell while retaining both plants and leaving the prop at rest", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const prop: IAutoMovieMotionHumanProp = drivenCarrierFixture(body);
    const duration: number = 1.37;
    const plan: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanPropActs.pushPull(
      motionActionContext<IAutoMovieMotionHumanPushPull.IParams>(
        body,
        { prop: prop.subject, way: "push", moves: false, load: "light", duration },
        { props: [prop], offset: 0.8, tempo: 1.2 },
      ),
    ));
    const press: number = event(plan, "press");
    const release: number = event(plan, "release");
    assert.ok(press > 0 && release < plan.end, "approach and return surround the dwell");
    assert.ok(nclose(release - press, duration, 1e-12), "dwell in seconds");
    assert.equal(plan.decisive, "press");
    for (const side of ["left", "right"] as const) {
      const bearing = plan.contacts.find(({ part }) => part === `${side}Hand`);
      assert.ok(bearing !== undefined && bearing.kind === "bear");
      assert.deepEqual(bearing.support, {
        kind: "prop",
        subject: prop.subject,
        point: side,
        carries: false,
      });
      assert.ok(nclose(bearing.start * plan.end, press, 1e-12));
      assert.ok(nclose(bearing.end * plan.end, release, 1e-12));
      assert.ok(plan.contacts.some(({ part, kind, start, end }) =>
        part === `${side}Foot` && kind === "plant" && start === 0 && end === 1));
    }
    assert.equal(plan.holds.length, 0);
    assert.ok(plan.tracks.every(({ type }) => type !== "prop"));
  });

  test("transports the entered rearward load through the walking base with both handles gripped until release", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const front: IAutoMovieMotionHumanProp = drivenCarrierFixture(body);
    const rear: IAutoMovieMotionHumanProp = {
      ...front,
      frame: {
        position: { x: 0, y: body.measure.waistHeight, z: -0.15 },
        rotation: front.frame.rotation,
      },
    };
    const plan: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanPropActs.pushPull(
      motionActionContext<IAutoMovieMotionHumanPushPull.IParams>(
        body,
        { prop: rear.subject, way: "drag", to: { x: 0, y: 0, z: 1 }, load: "light" },
        { props: [rear] },
      ),
    ));
    const roll: number = event(plan, "roll");
    const release: number = event(plan, "release");
    assert.ok(roll < release);
    const route: (typeof plan.tracks)[number] | undefined = plan.tracks.find((track) => track.type === "prop" && track.prop === rear.subject);
    assert.ok(route?.type === "prop");
    assert.deepEqual(plan.inputs.find(({ name }) => name === route.input)?.target, { type: "root" });
    for (const side of ["left", "right"] as const) {
      const grip = plan.contacts.find(({ part }) => part === `${side}Hand`);
      assert.ok(grip?.kind === "grip" && grip.support.kind === "prop");
      assert.equal(grip.support.point, side);
      assert.ok(nclose(grip.start * plan.end, roll, 1e-12));
      assert.ok(nclose(grip.end * plan.end, release, 1e-12));
    }
    assert.equal(plan.holds.length, 0);
  });
});

function event(plan: IAutoMovieMotionHumanPrepared, name: string): number {
  const found = plan.events.find((candidate) => candidate.name === name);
  assert.ok(found !== undefined, `expected ${name} cue`);
  return found.time;
}
