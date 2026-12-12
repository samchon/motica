import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineMotionTrajectoryPlanner } from "@automovie/engine";
import type { IAutoMovieGaitTable, IAutoMovieMotionLegged } from "@automovie/interface";

import { prepareLeggedTableReading } from "./prepareLeggedTableReading";

/** A one-second timed trajectory's plan. */
const TIMED = AutoMovieEngineMotionTrajectoryPlanner.timed([
  { time: 0, x: 0, z: 0 },
  { time: 1, x: 0, z: 1 },
]);
assert.ok(TIMED.success);

type Props = IAutoMovieMotionLegged.IProps<"walk", string, string>;

const walk: IAutoMovieGaitTable.IGait<string, string> = {
  rows: [{ speed: 1, stride: 1, deviation: 0, stance: 0.5 }],
  phases: {},
  bob: 0,
  nod: { range: 0, timing: "bob" },
  fold: {},
  lift: {},
};

/** A table over the stated limbs, scaled to a 1.5 m reference unless absolute. */
function table(
  limbs: IAutoMovieGaitTable.ILimb<string, string>[],
  scaling?: "absolute",
): Props["table"] {
  return {
    limbs,
    order: ["walk"],
    gaits: { walk },
    reference: 1.5,
    hysteresis: 0,
    follow: {},
    ...(scaling === undefined ? {} : { scaling }),
  };
}

const QUADRUPED: IAutoMovieGaitTable.ILimb<string, string>[] = [
  { effector: "rh", pair: "hind", side: "right" },
  { effector: "lf", pair: "fore", side: "left" },
  { effector: "lh", pair: "hind", side: "left" },
  { effector: "rf", pair: "fore", side: "right" },
];

const TRAJECTORY = TIMED.value;

function props(
  over: Partial<Props> & Pick<Props, "table">,
): Props {
  return { body: { withers: 1.5, hip: 1 }, trajectory: TRAJECTORY, ...over };
}

describe("prepareLeggedTableReading", () => {
  test("scales speeds by the square root of withers over the reference, or not at all when absolute", () => {
    // Dynamic similarity: a body 6 m tall on a 1.5 m reference runs 2x the speeds.
    assert.equal(
      prepareLeggedTableReading(
        props({ table: table(QUADRUPED), body: { withers: 6, hip: 1 } }),
      ).scale,
      2,
    );
    assert.equal(
      prepareLeggedTableReading(
        props({ table: table(QUADRUPED, "absolute"), body: { withers: 6, hip: 1 } }),
      ).scale,
      1,
    );
  });

  test("pairs a four-limbed fore and hind body as fore then hind, whatever the authored order", () => {
    const reading = prepareLeggedTableReading(props({ table: table(QUADRUPED) }));
    assert.equal(reading.quadruped, true);
    assert.deepEqual(reading.pairs, ["fore", "hind"]);
  });

  test("keeps the authored pair order for a body that is not a fore and hind quadruped", () => {
    const cases: [IAutoMovieGaitTable.ILimb<string, string>[], string[]][] = [
      // Four limbs, but both hinds on one side.
      [
        [
          { effector: "a", pair: "hind", side: "left" },
          { effector: "b", pair: "fore", side: "left" },
          { effector: "c", pair: "hind", side: "left" },
          { effector: "d", pair: "fore", side: "right" },
        ],
        ["hind", "fore"],
      ],
      // A hexapod in three pairs.
      [
        ["middle", "front", "back"].flatMap((pair: string) =>
          (["left", "right"] as const).map((side) => ({
            effector: pair + side,
            pair,
            side,
          })),
        ),
        ["middle", "front", "back"],
      ],
    ];
    for (const [limbs, pairs] of cases) {
      const reading = prepareLeggedTableReading(props({ table: table(limbs) }));
      assert.equal(reading.quadruped, false);
      assert.deepEqual(reading.pairs, pairs);
    }
  });

  test("takes the body's tempo over the seed, a seeded share in [-1, 1) otherwise, and 0 with neither", () => {
    const quadruped: Props["table"] = table(QUADRUPED);
    assert.equal(
      prepareLeggedTableReading(
        props({ table: quadruped, seed: "a", body: { withers: 1.5, hip: 1, tempo: -0.25 } }),
      ).tempo,
      -0.25,
    );
    assert.equal(prepareLeggedTableReading(props({ table: quadruped })).tempo, 0);
    const shares: number[] = ["a", "b", "c", "d"].map(
      (seed: string): number =>
        prepareLeggedTableReading(props({ table: quadruped, seed })).tempo,
    );
    for (const share of shares) assert.ok(share >= -1 && share < 1);
    assert.equal(new Set(shares).size, shares.length);
    // The same seed replays its share.
    assert.equal(
      prepareLeggedTableReading(props({ table: quadruped, seed: "a" })).tempo,
      shares[0],
    );
  });
});
