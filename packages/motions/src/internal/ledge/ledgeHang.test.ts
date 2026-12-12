import { nclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanPrepared,
} from "@automovie/interface";

import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";
import { prepareLedgeFixtureGrips } from "../test/motions/prepareLedgeFixtureGrips";
import { requireMotionValue } from "../test/motions/requireMotionValue";
import type { AutoMovieMotionHumanLedge } from "../../climbing/AutoMovieMotionHumanLedge";
import { ledgeHang } from "./ledgeHang";

describe("ledgeHang", async (): Promise<void> => {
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
        joints: { leftUpperArm: [170, 0, 0], rightUpperArm: [170, 0, 0] },
        limbs: {},
      },
    },
  );
  const grips: AutoMovieMotionHumanLedge.ITargets =
    prepareLedgeFixtureGrips(body, hangEntry.entry.pose)();

  test("maintains bilateral rim grips for the authored hold and declares ledge continuation cuts", (): void => {
    const prepared: IAutoMovieMotionHumanPrepared = requireMotionValue(ledgeHang({
      ...hangEntry,
      params: { grips, hold: 1.4 },
    }));
    assert.ok(nclose(prepared.end, 1.4, 1e-12));
    assert.deepEqual(prepared.ends, { kind: "hanging" });
    assert.equal(prepared.family, "ledgeHang");
    assert.equal(prepared.decisive, "hanging");
    assert.equal(prepared.contacts.length, 2);
    for (const target of ["ledgeShimmy", "mantle", "climbUp", "dropDown"]) {
      assert.ok(target in prepared.interrupts, `missing cut target ${target}`);
    }
  });

  test("refuses a non-hanging entry or non-positive hold duration", (): void => {
    const standing: ReturnType<typeof ledgeHang> = ledgeHang(motionActionContext(body, { grips, hold: 1 }));
    assert.ok(!standing.success);
    assert.equal(standing.value, null);
    assert.equal(standing.errors.length, 1);
    const base: IAutoMovieMotionError = standing.errors[0]!;
    assert.deepEqual([base.kind, base.path, base.value], ["base", "base", "standing"]);

    const empty: ReturnType<typeof ledgeHang> = ledgeHang({
      ...hangEntry,
      subject: "climber",
      offset: 2.5,
      params: { grips, hold: 0 },
    });
    assert.ok(!empty.success);
    assert.equal(empty.value, null);
    assert.equal(empty.errors.length, 1);
    const clock: IAutoMovieMotionError = empty.errors[0]!;
    assert.deepEqual([clock.kind, clock.path, clock.reason], ["parameter", "phases", "the phases have no length at all"]);
    assert.deepEqual(clock.location, { subject: "climber", filmTime: 2.5 });
  });
});
