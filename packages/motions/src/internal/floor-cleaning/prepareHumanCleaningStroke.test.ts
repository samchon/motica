import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieMotionHumanBody, IAutoMovieQuaternion, IAutoMovieRigidTransform } from "@automovie/interface";

import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";
import { readMotionFinding } from "../test/motions/readMotionFinding";
import type { AutoMovieMotionHumanUtensilTasks } from "../../tasks/AutoMovieMotionHumanUtensilTasks";
import { prepareHumanCleaningStroke } from "./prepareHumanCleaningStroke";

const IDENTITY: IAutoMovieQuaternion = { x: 0, y: 0, z: 0, w: 1 };

describe("prepareHumanCleaningStroke", () => {
  test("refuses non-positive stroke or recovery seconds and missing handle custody", async (): Promise<void> => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const origin: IAutoMovieRigidTransform = { position: { x: 0, y: 0, z: 0.4 }, rotation: IDENTITY };
    const params: AutoMovieMotionHumanUtensilTasks.IFloorStroke = {
      tool: "vacuum",
      frame: { type: "world", transform: origin },
      ready: { position: { x: 0, y: 0, z: 0 }, rotation: IDENTITY },
      far: { position: { x: 0, y: 0, z: 0.25 }, rotation: IDENTITY },
      recovered: { position: { x: 0, y: 0, z: 0 }, rotation: IDENTITY },
      strokeSeconds: 0.5,
      recoverSeconds: 0.5,
    };

    for (const axis of ["strokeSeconds", "recoverSeconds"] as const) {
      const finding: ReturnType<typeof readMotionFinding> = readMotionFinding(
        prepareHumanCleaningStroke(
          motionActionContext(body, { ...params, [axis]: 0 }),
          "vacuum",
          "forward",
          [{ side: "right", site: "handle" }],
        ),
      );
      assert.deepEqual([finding.kind, finding.axis], ["parameter", axis]);
    }

    const custody: ReturnType<typeof readMotionFinding> = readMotionFinding(
      prepareHumanCleaningStroke(
        motionActionContext(body, params, {
          props: [{ subject: "vacuum", frame: origin, points: {}, affordances: [] }],
        }),
        "vacuum",
        "forward",
        [{ side: "right", site: "handle" }],
      ),
    );
    assert.equal(custody.kind, "affordance");
  });
});
