import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieMotionError, IAutoMovieMotionHumanBody, IAutoMovieRigidTransform } from "@automovie/interface";
import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";
import type { AutoMovieMotionHumanBalanceWalk } from "../../exercise/AutoMovieMotionHumanBalanceWalk";
import { prepareAuthoredBalanceWalk } from "./prepareAuthoredBalanceWalk";
import { readMotionFinding } from "../test/motions/readMotionFinding";

describe("prepareAuthoredBalanceWalk", (): void => {
  test("refuses a zero-length phase clock and undeclared beam props", async (): Promise<void> => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const stepTarget: IAutoMovieRigidTransform = {
      position: { x: 0, y: 0.2, z: 0.4 },
      rotation: { x: 0, y: 0, z: 0, w: 1 },
    };

    const timing: IAutoMovieMotionError = readMotionFinding(prepareAuthoredBalanceWalk(
          motionActionContext<AutoMovieMotionHumanBalanceWalk.Params>(body, {
            type: "footwork",
            on: "beam",
            phases: [{ name: "step", length: 0 }],
            steps: [
              {
                side: "left",
                leave: "start",
                time: "end",
                target: stepTarget,
              },
            ],
          }),
        ));
    assert.deepEqual([timing.kind, timing.axis], ["parameter", "phases"]);

    const missing: ReturnType<typeof prepareAuthoredBalanceWalk> = prepareAuthoredBalanceWalk(
      motionActionContext<AutoMovieMotionHumanBalanceWalk.Params>(body, {
        type: "footwork",
        on: "beam",
        phases: [{ name: "step", length: 0.8 }],
        steps: [
          { side: "left", leave: "start", time: "end", target: stepTarget },
        ],
      }),
    );
    const finding: IAutoMovieMotionError = readMotionFinding(missing);
    assert.equal(missing.value, null);
    assert.deepEqual([finding.kind, finding.axis, finding.value], ["affordance", "prop", "beam"]);
  });
});
