import { nclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieMotionError,
  IAutoMovieMotionEvent,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanPrepared,
} from "@automovie/interface";

import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";
import { prepareLedgeFixtureGrips } from "../test/motions/prepareLedgeFixtureGrips";
import { requireMotionValue } from "../test/motions/requireMotionValue";
import type { AutoMovieMotionHumanLedge } from "../../climbing/AutoMovieMotionHumanLedge";
import { ledgeShimmy } from "./ledgeShimmy";

describe("ledgeShimmy", async (): Promise<void> => {
  const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
  const hangEntry = motionActionContext(
    body,
    {},
    {
      base: { kind: "hanging" },
      supports: [],
      posture: {
        root: { x: 0, y: 0.2, z: 0 },
        yaw: 0,
        pitch: 0,
        roll: 0,
        joints: { leftUpperArm: [160, 0, 0], rightUpperArm: [160, 0, 0] },
        limbs: {},
      },
    },
  );
  const rim: ReturnType<typeof prepareLedgeFixtureGrips> =
    prepareLedgeFixtureGrips(body, hangEntry.entry.pose);
  const grips: AutoMovieMotionHumanLedge.ITargets = rim();

  test("sequences staggered lead and follow grip releases and arrivals on the authored clock", (): void => {
    const prepared: IAutoMovieMotionHumanPrepared = requireMotionValue(ledgeShimmy({
      ...hangEntry,
      params: {
        grips,
        next: rim(0.08),
        lead: "left",
        shift: 0.2,
        leadReach: 0.3,
        transfer: 0.2,
        followReach: 0.3,
        hold: 0.25,
      },
    }));

    assert.ok(nclose(prepared.end, 1.25, 1e-12));
    assert.deepEqual(prepared.ends, { kind: "hanging" });
    assert.equal(prepared.family, "ledgeShimmy");
    assert.equal(prepared.decisive, "arrived");
    const eventTime = (name: string): number | undefined =>
      prepared.events.find((e: IAutoMovieMotionEvent): boolean => e.name === name)?.time;
    assert.ok(nclose(eventTime("leadRelease")!, 0.2, 1e-12));
    assert.ok(nclose(eventTime("leadGrip")!, 0.5, 1e-12));
    assert.ok(nclose(eventTime("followRelease")!, 0.7, 1e-12));
    assert.ok(nclose(eventTime("arrived")!, 1.0, 1e-12));
    assert.equal(prepared.contacts.length, 4);
  });

  test("reports the original entry and support-window findings", (): void => {
    const params: AutoMovieMotionHumanLedge.IShimmy = {
      grips,
      next: grips,
      lead: "left",
      shift: 0.2,
      leadReach: 0.3,
      transfer: 0.2,
      followReach: 0.3,
      hold: 0.2,
    };
    const standing: ReturnType<typeof ledgeShimmy> = ledgeShimmy(motionActionContext(body, params));
    assert.ok(!standing.success);
    assert.equal(standing.value, null);
    assert.equal(standing.errors.length, 1);
    const base: IAutoMovieMotionError = standing.errors[0]!;
    assert.deepEqual([base.kind, base.path, base.value], ["base", "base", "standing"]);

    const collapsed: ReturnType<typeof ledgeShimmy> = ledgeShimmy({ ...hangEntry, params: { ...params, shift: 0 } });
    assert.ok(!collapsed.success);
    assert.equal(collapsed.value, null);
    assert.equal(collapsed.errors.length, 1);
    const support: IAutoMovieMotionError = collapsed.errors[0]!;
    assert.deepEqual([support.kind, support.path, support.value], ["parameter", "contacts[0].end", 0]);
  });
});
