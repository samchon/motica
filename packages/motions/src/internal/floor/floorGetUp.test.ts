import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanLieDown,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPrepared,
  IAutoMovieMotionHumanPreparedPosture,
} from "@automovie/interface";

import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";
import { AutoMovieMotionHumanFloor } from "../../floor/AutoMovieMotionHumanFloor";
import { requireMotionValue } from "../test/motions/requireMotionValue";

describe("floorGetUp", () => {
  test("rises from a face-down pose past the roll, palms first, and ends standing", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const lying: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanFloor.lieDown(
      motionActionContext<IAutoMovieMotionHumanLieDown.IParams>(
        body,
        { kind: "prone", hold: 0.75 },
        { seed: "prone-floor-plan" },
      ),
    ));
    const base = lying.tracks.find(
      (track): track is IAutoMovieMotionHumanPreparedPosture => track.type === "posture" && !track.over,
    );
    assert.ok(base);
    const terminal: IAutoMovieMotionHumanPosture = base.read(base.end);
    const rise: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanFloor.getUp(
      motionActionContext(body, {}, { posture: terminal, base: { kind: "lying" }, supports: [] }),
    ));
    assert.deepEqual(
      rise.events.map(({ name }) => name).filter((name) => name !== "start" && name !== "end"),
      ["palmsDown", "handsAndKnees", "halfKneeling", "standing"],
    );
    assert.equal(rise.ends?.kind, "standing");
    assert.equal(rise.decisive, "standing");
  });
});
