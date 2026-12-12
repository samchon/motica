import type { IAutoMovieMotionError, IAutoMovieMotionClock } from "@automovie/interface";
import assert from "node:assert/strict";
import { test } from "vitest";

import { motionClock } from "./motionClock";
import { prepareHumanPhaseAliases } from "./prepareHumanPhaseAliases";
import { readMotionFinding } from "../test/motions/readMotionFinding";
import { requireMotionValue } from "../test/motions/requireMotionValue";

/** A one-second clock naming the given instants, one each tenth of a second. */
function clock(...names: string[]): IAutoMovieMotionClock {
  return motionClock(
    1,
    names.map((name: string, i: number) => ({ name, time: (i + 1) / 10 })),
  );
}

/** Whether a call refuses the added name on the given axis. */
function refuses(axis: string): (error: IAutoMovieMotionError) => boolean {
  return (error: IAutoMovieMotionError): boolean =>
    error.kind === "parameter" &&
    error.axis === axis;
}

test("names the clock instant each added name stands for, in the order given", () => {
  assert.deepEqual(
    requireMotionValue(prepareHumanPhaseAliases(
      "names",
      { contact: "touch", release: "letGo" },
      clock("stroke"),
      ["approach"],
      (instant: string): string => `${instant}@clock`,
    )),
    [
      { name: "touch", instant: "contact@clock" },
      { name: "letGo", instant: "release@clock" },
    ],
  );
});

test("refuses a name the clock, the phases, the bounds or an earlier name already takes", () => {
  const read = (names: Record<string, string | undefined>): ReturnType<typeof prepareHumanPhaseAliases> =>
    prepareHumanPhaseAliases("names", names, clock("stroke"), ["approach"], (i: string) => i);
  // The clock's own instant, a phase instant, its start and end bounds.
  assert.ok(refuses("names.contact")(readMotionFinding(read({ contact: "stroke" }))));
  assert.ok(refuses("names.contact")(readMotionFinding(read({ contact: "approach" }))));
  assert.ok(refuses("names.contact")(readMotionFinding(read({ contact: "start" }))));
  assert.ok(refuses("names.contact")(readMotionFinding(read({ contact: "end" }))));
  // The second use of one name is refused on the second instant.
  assert.ok(refuses("names.release")(readMotionFinding(read({ contact: "touch", release: "touch" }))));
  // An instant given without a name.
  assert.ok(refuses("names.contact")(readMotionFinding(read({ contact: undefined }))));
});
