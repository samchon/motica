import assert from "node:assert/strict";
import { test } from "vitest";
import { AutoMovieEngineBoneIndex } from "@automovie/engine";
import type { IAutoMovieMotionHumanBody } from "@automovie/interface";

import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import type { IKeyed } from "./IKeyed";
import type { IViaPoints } from "./IViaPoints";
import { requireMotionValue } from "../test/motions/requireMotionValue";
import { admitRanges } from "./admitRanges";
import { prepareViaPoints } from "./prepareViaPoints";
import { readMotionFinding } from "../test/motions/readMotionFinding";

test("admits a joint at its range end and reports the key outside its override", async () => {
  const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
  const bones: IAutoMovieMotionHumanBody["bones"][number][] = [...body.bones];
  bones[AutoMovieEngineBoneIndex.head] = {
    ...bones[AutoMovieEngineBoneIndex.head]!,
    constraint: { flexion: { min: -9, max: 17 }, abduction: null, twist: null },
  };
  const limited: IAutoMovieMotionHumanBody = { ...body, bones };
  const times: readonly number[] = [0, 1];
  const keyed: readonly IKeyed<string>[] = [{ time: "opening" }, { time: "closing" }];
  function path(final: number): IViaPoints {
    return requireMotionValue(prepareViaPoints(
      times,
      [[0, 0, 0, 0, 0, 0, -9, 0, 0], [0, 0, 0, 0, 0, 0, final, 0, 0]],
      ["stop", "stop"],
    ));
  }
  assert.ok(admitRanges(limited, times, path(17), ["head"], keyed).success);
  const error: ReturnType<typeof readMotionFinding> = readMotionFinding(admitRanges(limited, times, path(18), ["head"], keyed));
  assert.equal(error.kind, "parameter");
  assert.equal(error.axis, "keys[1].posture");
  assert.equal(error.value, "closing");
  assert.deepEqual(error.feasible, { kind: "range", minimum: -9, maximum: 17, unit: "degrees" });
});
