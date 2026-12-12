import type { IAutoMovieMotionHumanSegment } from "@automovie/interface";
import { strict as assert } from "node:assert";

import type { checkSceneTakes } from "./checkSceneTakes";

/**
 * Verify that the low table scramble releases the athlete's hands while the
 * knee and foot still bear on the table.
 *
 * Scenario:
 *
 * 1. At the scramble's `handsFree` event, exactly the left foot and the right
 *    lower leg bear, each on the table's `front` point.
 *
 * It reads the scene's first take as its job plays it.
 */
export namespace checkLowTableScramble {
  /** The played take the scenario reads. */
  export const READERS: readonly checkSceneTakes.IReader[] = [
    { scene: "low-table-scramble", takes: [0], read },
  ];
}

/** The scramble's bearing parts at its hand release on one played take. */
function read(played: checkSceneTakes.IPlayed): void {
  const label: string = played.take.label;
  const scramble: IAutoMovieMotionHumanSegment | undefined = played.performance
    .segments("ath")
    .find(({ name }): boolean => name === "scramble");
  assert(scramble, `${label}: the athlete has no scramble`);
  const duration: number = scramble.motion.end;
  assert(
    Number.isFinite(duration) && duration > 0,
    `${label}: invalid scramble duration`,
  );
  const released: number | undefined = scramble.motion.events.find(
    ({ name }): boolean => name === "handsFree",
  )?.time;
  assert(released !== undefined, `${label}: the scramble has no hand release`);
  const share: number = released / duration;
  const bearing: typeof scramble.motion.contacts =
    scramble.motion.contacts.filter(
      ({ start, end }): boolean => start <= share && share < end,
    );
  assert.deepEqual(
    bearing.map(({ part }) => part).sort(),
    ["leftFoot", "rightLowerLeg"],
    `${label}: the parts bearing at the hand release`,
  );
  assert(
    bearing.every(
      ({ support }): boolean =>
        support.kind === "prop" &&
        support.subject === "table" &&
        support.point === "front",
    ),
    `${label}: the knee and foot keep the table's material frame`,
  );
}
