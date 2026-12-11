import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanDuck,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanPhases,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionHumanPreparedTrack,
} from "@automovie/interface";

import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";
import { AutoMovieMotionHumanPhases } from "../../authoring/AutoMovieMotionHumanPhases";
import { requireMotionValue } from "../test/motions/requireMotionValue";
import { duckUnder } from "./duckUnder";

describe("duckUnder", async (): Promise<void> => {
  const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
  const context: IAutoMovieMotionHumanActionContext = motionActionContext(body, {});
  const phases: IAutoMovieMotionHumanPhases = requireMotionValue(AutoMovieMotionHumanPhases.of(context, {
    approach: 0.6,
    hold: 0.5,
    release: 0.4,
  }));
  function under(
    height: number,
    extra: Pick<IAutoMovieMotionHumanDuck.IUnder<string>, "margin" | "lead"> = { margin: 0.05, lead: 0.2 },
  ): IAutoMovieMotionHumanPreparedPart {
    return requireMotionValue(duckUnder(context, {
      phases,
      start: "contact",
      end: "release",
      edge: { type: "world", transform: { position: { x: 0, y: height, z: 0 }, rotation: { x: 1, y: 0, z: 0, w: 0 } } },
      ...extra,
    }));
  }
  function types(part: IAutoMovieMotionHumanPreparedPart): string[] {
    return part.tracks.map((track: IAutoMovieMotionHumanPreparedTrack): string => (track.type === "joint" ? track.bone : track.type === "limb" ? track.limb : track.type));

  }

  test("reports both blocked keys on the film clock without publishing tracks", (): void => {
    const result: ReturnType<typeof duckUnder> = duckUnder(context, {
      phases,
      start: "contact",
      end: "release",
      edge: { type: "world", transform: { position: { x: 0, y: 0.05, z: 0 }, rotation: { x: 1, y: 0, z: 0, w: 0 } } },
      lead: 0,
    });
    assert.ok(!result.success);
    assert.equal(result.value, null);
    assert.deepEqual(
      result.errors.map((finding: IAutoMovieMotionError): readonly [string, number | undefined] =>
        [finding.axis, finding.location?.filmTime]),
      [["edge", context.offset + phases.time("contact")], ["edge", context.offset + phases.time("release")]],
    );
  });

  test("bows the spine, neck and head over the window widened by the lead", (): void => {
    const part: IAutoMovieMotionHumanPreparedPart = under(1.6);
    assert.deepEqual(types(part), ["spine", "chest", "upperChest", "neck", "head"]);
    for (const track of part.tracks) {
      assert.equal(track.start, phases.time("contact") - 0.2);
      assert.equal(track.end, Math.min(phases.end, phases.time("release") + 0.2));
    }
  });

  test("adds the root and both legs only when the duck drops the hips", (): void => {
    assert.deepEqual(types(under(1.0)).slice(5), ["root", "leftLeg", "rightLeg"]);
  });

  test("cites the shared margin and lead only when the caller gives none", (): void => {
    assert.equal(under(1.6).defaults.length, 0);
    assert.equal(under(1.6, {}).defaults.length, 2);
  });
});
