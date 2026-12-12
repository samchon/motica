import type { IAutoMovieMotionHumanPhases } from "@automovie/interface";
import { requireMotionValue } from "../test/motions/requireMotionValue";
import { readMotionFinding } from "../test/motions/readMotionFinding";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieMotionHumanBody } from "@automovie/interface";

import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";
import { prepareAuthoredHumanPhaseSequenceResult } from "../phase-clock/prepareAuthoredHumanPhaseSequenceResult";
import { prepareHumanBalanceLeanInto } from "./prepareHumanBalanceLeanInto";

const BODY: Promise<IAutoMovieMotionHumanBody> = humanFixtureBody("m-average");
const ID = { x: 0, y: 0, z: 0, w: 1 } as const;

describe("prepareHumanBalanceLeanInto", () => {
  test("refuses a force whose required lean exceeds the 0.4 m balance range and prepares tracks for admissible forces", async () => {
    const body: IAutoMovieMotionHumanBody = await BODY;
    const context = motionActionContext(body, {});
    const phases: IAutoMovieMotionHumanPhases<"start" | "end" | "hold"> = requireMotionValue(prepareAuthoredHumanPhaseSequenceResult(context, {
      phases: [{ name: "hold", length: 1, fixed: true, event: false }],
    }));

    // Huge 1000 N lateral force at y = 1.2 m needs > 1.5 m shift -> refused as base/force.
    const refused: ReturnType<typeof prepareHumanBalanceLeanInto> = prepareHumanBalanceLeanInto(context, {
          phases,
          start: "start",
          end: "end",
          force: {
            type: "force",
            newtons: { x: 0, y: 0, z: 1000 },
            at: { type: "world", transform: { position: { x: 0, y: 1.2, z: 0 }, rotation: ID } },
          },
        });
    const finding: ReturnType<typeof readMotionFinding> = readMotionFinding(refused);
    assert.equal(refused.value, null);
    assert.deepEqual([finding.kind, finding.axis], ["base", "force"]);

    // Modest 80 N force produces root tracks by default and trunk tracks when by === "trunk".
    const rootPart: NonNullable<ReturnType<typeof prepareHumanBalanceLeanInto>["value"]> = requireMotionValue(prepareHumanBalanceLeanInto(context, {
      phases,
      start: "start",
      end: "end",
      force: {
        type: "force",
        newtons: { x: 0, y: 0, z: 80 },
        at: { type: "world", transform: { position: { x: 0, y: 1.2, z: 0 }, rotation: ID } },
      },
    }));
    assert.ok(rootPart.tracks.some((track) => track.type === "root"));

    const trunkPart: NonNullable<ReturnType<typeof prepareHumanBalanceLeanInto>["value"]> = requireMotionValue(prepareHumanBalanceLeanInto(context, {
      phases,
      start: "start",
      end: "end",
      by: "trunk",
      force: {
        type: "force",
        newtons: { x: 0, y: 0, z: 80 },
        at: { type: "world", transform: { position: { x: 0, y: 1.2, z: 0 }, rotation: ID } },
      },
    }));
    assert.ok(
      trunkPart.tracks.some(
        (track) =>
          track.type === "joint" &&
          (track.bone === "spine" ||
            track.bone === "chest" ||
            track.bone === "upperChest"),
      ),
    );
  });
});
