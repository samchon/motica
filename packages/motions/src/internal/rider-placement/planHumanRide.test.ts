import { requireMotionValue } from "../test/motions/requireMotionValue";
import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBase,
  IAutoMovieMotionHumanPreparedTrack,
  IAutoMovieMotionHumanPropReader,
  IAutoMovieRigidTransform,
} from "@automovie/interface";
import assert from "node:assert/strict";
import { test } from "vitest";

import { AutoMovieMotionHumanPhases } from "../../authoring/AutoMovieMotionHumanPhases";
import { toHumanMotionError } from "../human-refusal-diagnostics/toHumanMotionError";
import { baseRide } from "../base/baseRide";
import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";
import { planHumanRide } from "./planHumanRide";

/** The moving site is declared by its reader, with no rigid point at rest. */
test("reads the deck on its film clock and forwards independent foot findings", async (): Promise<void> => {
  const base: IAutoMovieMotionHumanActionContext =
    motionActionContext(await humanFixtureBody("m-average"), {}, { offset: 4 });
  const first: IAutoMovieMotionError = toHumanMotionError({
    kind: "affordance", axis: "feet.left", value: "left",
    reason: "The left pad has no frame.", fix: "Provide the left pad.",
  }, 4);
  const second: IAutoMovieMotionError = { ...first, axis: "feet.right", path: "feet.right", value: "right" };
  const warning: IAutoMovieMotionError = { ...first, severity: "warning", reason: "The deck is near its limit." };
  const notices: IAutoMovieMotionError[] = [];
  function frame(t: number): IAutoMovieRigidTransform {
    return { position: { x: t, y: 0, z: 0 }, rotation: { x: 0, y: 0, z: 0, w: 1 } };
  }
  const reader: IAutoMovieMotionHumanPropReader = {
    prop: { subject: "deck", points: {}, frame: frame(0) },
    frame,
    prepareSite(id: string): ReturnType<NonNullable<IAutoMovieMotionHumanPropReader["prepareSite"]>> {
      return (t: number): ReturnType<ReturnType<NonNullable<IAutoMovieMotionHumanPropReader["prepareSite"]>>> =>
        id === "deck"
          ? { success: true, value: frame(t), warnings: [warning] }
          : { success: false, value: null, errors: [id === "left" ? first : second] };
    },
  };
  const context: IAutoMovieMotionHumanActionContext = {
    ...base,
    prop: (): IAutoMovieMotionHumanPropReader => reader,
    notice: (finding: IAutoMovieMotionError): void => { notices.push(finding); },
  };
  const ride: IAutoMovieMotionHumanBase.IRide<string> = {
    phases: requireMotionValue(AutoMovieMotionHumanPhases.of(context, { approach: 1, hold: 1, release: 1 })),
    site: { type: "site", site: "deck", entity: "deck" },
    posture: "stand",
    share: 0,
  };
  const planned: ReturnType<typeof planHumanRide> = planHumanRide(context, ride);
  assert.ok(planned.success);
  assert.deepEqual(planned.warnings, [warning]);
  assert.equal(planned.value.posture(0.5).root.x, context.entry.posture.root.x + 0.5);
  assert.deepEqual(notices, [warning]);
  const declined: ReturnType<typeof planHumanRide> = planHumanRide(context, {
    ...ride,
    feet: {
      left: { ...ride.site, site: "left" },
      right: { ...ride.site, site: "right" },
    },
  });
  assert.ok(!declined.success);
  assert.equal(declined.value, null);
  assert.deepEqual(declined.errors, [first, second]);
});

test("retains the displayed deck without certifying a blocked opening or double-counting a shared foot frame", async (): Promise<void> => {
  const context: IAutoMovieMotionHumanActionContext =
    motionActionContext(await humanFixtureBody("m-average"), {}, { offset: 4 });
  const blocked: IAutoMovieMotionError = toHumanMotionError({
    kind: "affordance", axis: "deck", value: 0.25,
    reason: "The deck stopped at its travel limit.",
    fix: "Shorten the requested travel.",
  }, 4.5);
  const notices: IAutoMovieMotionError[] = [];
  function frame(t: number): IAutoMovieRigidTransform {
    return { position: { x: t, y: 0, z: 0 }, rotation: { x: 0, y: 0, z: 0, w: 1 } };
  }
  const shared: number[] = [];
  const reader: IAutoMovieMotionHumanPropReader = {
    prop: { subject: "deck", points: {}, frame: frame(0) },
    frame,
    prepareSite: (): ReturnType<NonNullable<IAutoMovieMotionHumanPropReader["prepareSite"]>> =>
      (t: number): ReturnType<ReturnType<NonNullable<IAutoMovieMotionHumanPropReader["prepareSite"]>>> =>
        ({ success: false, value: frame(t), errors: [blocked] }),
    prepareSites: (ids: readonly string[]): ReturnType<NonNullable<IAutoMovieMotionHumanPropReader["prepareSites"]>> => {
      assert.deepEqual(ids, ["left", "right"]);
      return (t: number): ReturnType<ReturnType<NonNullable<IAutoMovieMotionHumanPropReader["prepareSites"]>>> => {
        shared.push(t);
        return t === 4
          ? { success: true, value: [frame(3), frame(5)] }
          : { success: false, value: [frame(3.25), frame(5.25)], errors: [blocked] };
      };
    },
  };
  const placed: IAutoMovieMotionHumanActionContext = {
    ...context,
    prop: (): IAutoMovieMotionHumanPropReader => reader,
    notice: (issue: IAutoMovieMotionError): void => { notices.push(issue); },
  };
  const ride: IAutoMovieMotionHumanBase.IRide<string> = {
    phases: requireMotionValue(AutoMovieMotionHumanPhases.of(placed, { approach: 1, hold: 1, release: 1 })),
    site: { type: "site", entity: "deck", site: "centre" },
    posture: "stand",
    share: 0,
  };
  const partial: ReturnType<typeof baseRide> = baseRide(placed, ride);
  assert.ok(!partial.success);
  assert.equal(partial.errors[0], blocked);
  assert.ok(partial.value !== null);
  // Lowering pairs one displayed posture with its goal track.
  assert.deepEqual(partial.value.tracks.map(
    (track: IAutoMovieMotionHumanPreparedTrack): string => track.type,
  ), ["posture", "goals"]);
  const displayed: IAutoMovieMotionHumanPreparedTrack = partial.value.tracks[0]!;
  assert.ok(displayed.type === "posture");
  assert.deepEqual(displayed.read(0).root, context.entry.posture.root);
  assert.deepEqual(partial.value.contacts, []);
  const plan: ReturnType<typeof planHumanRide> = planHumanRide(placed, {
    ...ride,
    feet: { left: { ...ride.site, site: "left" }, right: { ...ride.site, site: "right" } },
  });
  assert.ok(plan.success);
  assert.equal(plan.value.posture(0.5).root.x, context.entry.posture.root.x + 0.25);
  assert.deepEqual(notices, [blocked]);
  assert.deepEqual(shared, [4, 4.5]);
});
