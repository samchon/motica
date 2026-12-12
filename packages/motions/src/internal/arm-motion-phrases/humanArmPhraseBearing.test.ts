import type { IAutoMovieMotionHumanPhases } from "@automovie/interface";
import { requireMotionValue } from "../test/motions/requireMotionValue";
import { nclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieMotionHumanBody } from "@automovie/interface";

import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";
import { prepareAuthoredHumanPhaseSequenceResult } from "../phase-clock/prepareAuthoredHumanPhaseSequenceResult";
import { humanArmPhraseBearing } from "./humanArmPhraseBearing";

const BODY: Promise<IAutoMovieMotionHumanBody> = humanFixtureBody("m-average");

describe("humanArmPhraseBearing", () => {
  test("returns empty without a contact and converts named clock instants into duration shares when contact is stated", async () => {
    const body: IAutoMovieMotionHumanBody = await BODY;
    const phases: IAutoMovieMotionHumanPhases<"start" | "end" | "reach" | "hold" | "drop"> = requireMotionValue(prepareAuthoredHumanPhaseSequenceResult(motionActionContext(body, {}), {
      phases: [
        { name: "reach", length: 0.4, fixed: true, event: false },
        { name: "hold", length: 1.2, fixed: true },
        { name: "drop", length: 0.4, fixed: true },
      ],
    }));
    assert.deepEqual(
      humanArmPhraseBearing({ clock: phases.clock, side: "left" }, "hold", "drop"),
      [],
    );

    const windows = humanArmPhraseBearing(
      {
        clock: phases.clock,
        side: "right",
        contact: { kind: "plant", support: { kind: "prop", subject: "table" } },
      },
      "hold",
      "drop",
    );
    assert.equal(windows.length, 1);
    assert.equal(windows[0]!.part, "rightHand");
    assert.equal(windows[0]!.kind, "plant");
    // hold opens at 0.4 / 2.0 = 0.2, drop opens at 1.6 / 2.0 = 0.8.
    assert.ok(nclose(windows[0]!.start, 0.2, 1e-12));
    assert.ok(nclose(windows[0]!.end, 0.8, 1e-12));
    assert.deepEqual(windows[0]!.support, { kind: "prop", subject: "table" });
  });
});
