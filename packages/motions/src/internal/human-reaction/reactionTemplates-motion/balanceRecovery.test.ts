import type { IAutoMovieMotionError } from "@automovie/interface";
import { readMotionFinding } from "../../test/motions/readMotionFinding";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieMotionHumanPrepared } from "@automovie/interface";

import { humanFixtureBody } from "../../test/motions/humanFixtureBody";
import { motionActionContext } from "../../test/motions/motionActionContext";
import type { AutoMovieMotionHumanReaction } from "../../../reaction/AutoMovieMotionHumanReaction";
import { balanceRecovery } from "./balanceRecovery";
import { requireMotionValue } from "../../test/motions/requireMotionValue";

describe("balanceRecovery", () => {
  test("absorbs a mild standing disturbance at fixed wait + recover seconds with 'disturbed' decisive", async () => {
    const body = await humanFixtureBody("m-average");
    const prepared: IAutoMovieMotionHumanPrepared = requireMotionValue(balanceRecovery(
      motionActionContext<AutoMovieMotionHumanReaction.IBalanceRecovery>(body, {
        impulse: { x: 4, y: 0, z: 4 },
        wait: 0.25,
        recover: 0.85,
      }),
    ));

    assert.ok(Math.abs(prepared.end - 1.1) <= 1e-12);
    assert.equal(prepared.decisive, "disturbed");
    assert.ok(
      prepared.events.some((e) => e.name === "disturbed" && Math.abs(e.time - 0.25) <= 1e-12),
    );
  });

  test("refuses non-standing bases, non-positive recovery times, and impulses beyond capture range", async () => {
    const body = await humanFixtureBody("m-average");
    const params: AutoMovieMotionHumanReaction.IBalanceRecovery = {
      impulse: { x: 4, y: 0, z: 0 },
      wait: 0.2,
      recover: 0.8,
    };

    {
      const finding: IAutoMovieMotionError = readMotionFinding(balanceRecovery(
          motionActionContext(body, params, { base: { kind: "seated" } }),
        ));
      assert.ok(finding.kind === "base");
    }
    {
      const finding: IAutoMovieMotionError = readMotionFinding(balanceRecovery(
          motionActionContext(body, { ...params, recover: 0 }),
        ));
      assert.ok(finding.kind === "parameter" &&
        finding.axis === "recover");
    }
    assert.equal(readMotionFinding(balanceRecovery(
          motionActionContext(body, {
            impulse: { x: 5000, y: 0, z: 0 },
            wait: 0.2,
            recover: 0.8,
          }),
        )).domain, "motion");
  });
});
