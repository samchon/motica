import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";
import { readMotionFinding } from "../test/motions/readMotionFinding";
import type { AutoMovieMotionHumanCarrying } from "../../carrying/AutoMovieMotionHumanCarrying";
import { carryingCarry } from "./carryingCarry";

const PARAMS: AutoMovieMotionHumanCarrying.IParams = {
  type: "box",
  prop: "crate",
  leftSite: "leftHandle",
  rightSite: "rightHandle",
  to: { x: 0, y: 0, z: 1.5 },
  arrival: {
    position: { x: 0, y: 0.95, z: 1.85 },
    rotation: { x: 0, y: 0, z: 0, w: 1 },
  },
};

describe("carryingCarry", () => {
  test("refuses non-standing entries and undeclared or unheld rigid props", async () => {
    const body: Awaited<ReturnType<typeof humanFixtureBody>> = await humanFixtureBody("m-average");

    const seated: ReturnType<typeof readMotionFinding> = readMotionFinding(carryingCarry(
      motionActionContext<AutoMovieMotionHumanCarrying.IParams>(body, PARAMS, {
        base: { kind: "seated" },
      }),
    ));
    assert.equal(seated.kind, "base");

    const noSite: ReturnType<typeof readMotionFinding> = readMotionFinding(
      carryingCarry(
          motionActionContext<AutoMovieMotionHumanCarrying.IParams>(
            body,
            PARAMS,
            {
              props: [
                {
                  subject: "crate",
                  frame: {
                    position: { x: 0, y: 0.95, z: 0.35 },
                    rotation: { x: 0, y: 0, z: 0, w: 1 },
                  },
                  points: {},
                  affordances: [],
                },
              ],
            },
          ),
      ),
    );
    assert.deepEqual([noSite.kind, noSite.axis], ["affordance", "holders[0].site"]);
  });
});
