import { nclose, throwsError } from "@automovie/config";
import {
  AutoMovieEngineConstructionSplitBand,
  AutoMovieEngineViewAxis,
  AutoMovieEngineViewSection,
} from "@automovie/engine";
import type {
  AutoMovieMatrix3Tuple,
  AutoMovieVector3Tuple,
  IAutoMovieConstructionNode,
  IAutoMovieConstructionPort,
  IAutoMovieHumanSegmentFrame,
  IAutoMovieViewAxis,
  IAutoMovieViewPart,
} from "@automovie/interface";
import assert from "node:assert/strict";
import { describe, test } from "vitest";

import type { IHumanEyeConstructionParams } from "../eye-construction/IHumanEyeConstructionParams";
import type { IHumanEyePlacement } from "../eye-construction/IHumanEyePlacement";
import { buildHumanEyeGlobes } from "../eye-construction/buildHumanEyeGlobes";
import { cutHumanEyeOrbit } from "../eye-construction/cutHumanEyeOrbit";
import { humanEyelidPortBand } from "./humanEyelidPortBand";

const IDENTITY: AutoMovieMatrix3Tuple = [
  [1, 0, 0],
  [0, 1, 0],
  [0, 0, 1],
];

function constantOutline(
  name: string,
  stations: readonly number[],
  value: number,
): IAutoMovieViewPart.IOutline {
  return {
    knots: stations.map(
      (station: number, i: number): IAutoMovieViewPart.IKnot => ({
        site: `${name}.${i}`,
        station,
        value,
      }),
    ),
  };
}

function syntheticHeadWall(
  axis: IAutoMovieViewAxis.IAxis,
  radiusMm: number,
): IAutoMovieViewPart {
  const stations: number[] = Array.from(
    { length: 11 },
    (_: unknown, i: number): number => i * 20,
  );
  const ellipse: number = AutoMovieEngineViewSection.ELLIPSE;
  return {
    name: "trunk",
    axis,
    stations,
    front: {
      positive: constantOutline("front.pos", stations, radiusMm),
      negative: constantOutline("front.neg", stations, -radiusMm),
    },
    side: {
      positive: constantOutline("side.pos", stations, radiusMm),
      negative: constantOutline("side.neg", stations, -radiusMm),
    },
    fullness: {
      kind: "shoulder",
      shoulder: constantOutline("shoulder", stations, ellipse),
    },
    order: 16,
    samples: 64,
  };
}

function syntheticPlacement(): IHumanEyePlacement {
  const frames: Map<string, IAutoMovieHumanSegmentFrame> = new Map([
    ["head", { origin: [0, 100, 0], axes: IDENTITY }],
    ["eye", { origin: [68, 100, 30], axes: IDENTITY }],
  ]);
  const points: ReadonlyMap<string, AutoMovieVector3Tuple> = new Map([
    ["endocanthion", [74, 100, 18]],
    ["exocanthion", [74, 100, 42]],
  ]);
  return {
    frames,
    point: (name: string): AutoMovieVector3Tuple => {
      const value: AutoMovieVector3Tuple | undefined = points.get(name);
      if (value === undefined) throw new Error("missing landmark " + name);
      return value;
    },
  };
}

function syntheticParams(
  overrides?: Partial<IHumanEyeConstructionParams>,
): IHumanEyeConstructionParams {
  return {
    globeDiameterMm: 24,
    apexRecessionMm: 0,
    equatorRecessionMm: 0,
    posteriorRecessionMm: 0,
    limbalWidthMm: 3,
    visibleCapAdvanceMm: 0,
    capBlendMm: 4,
    conjunctivalGapMm: 0.5,
    eyelidPort: {
      referenceCanthalSpanMm: 24,
      rimCentreMm: [0, 0],
      columns: 24,
      rows: 4,
      railScanMm: 0.5,
      hostArches: {
        tipFilletMm: 0.4,
        upper: [
          [-6, 0],
          [-3, 2.25],
          [0, 3],
          [3, 2.25],
          [6, 0],
        ],
        lower: [
          [-6, 0],
          [-3, -2.25],
          [0, -3],
          [3, -2.25],
          [6, 0],
        ],
      },
      pocketArches: {
        tipFilletMm: 0.4,
        upper: [
          [-7, 0],
          [-3.5, 2.6],
          [0, 3.5],
          [3.5, 2.6],
          [7, 0],
        ],
        lower: [
          [-7, 0],
          [-3.5, -2.6],
          [0, -3.5],
          [3.5, -2.6],
          [7, 0],
        ],
      },
    },
    ...overrides,
  };
}

describe("attachHumanEyelidPort and cutHumanEyeOrbit", () => {
  test("grows orbital pockets by conjunctivalGapMm and projects symmetric bilateral ports on a cylindrical wall", () => {
    const placed: IHumanEyePlacement = syntheticPlacement();
    const params: IHumanEyeConstructionParams = syntheticParams();
    const trunk: IAutoMovieViewPart = syntheticHeadWall(
      AutoMovieEngineViewAxis.straight([0, 0, 0], [1, 0, 0], [0, 0, 1]),
      80,
    );
    const sources: Map<string, IAutoMovieViewPart> = new Map([["trunk", trunk]]);
    const host: IAutoMovieConstructionNode = {
      type: "source",
      name: "trunk",
      source: "trunk",
    };

    const result: IAutoMovieConstructionNode = cutHumanEyeOrbit(
      placed,
      host,
      "trunk",
      sources,
      params,
    );
    const globes: IAutoMovieViewPart[] = buildHumanEyeGlobes(placed, params);
    const pocket: IAutoMovieViewPart | undefined = sources.get("eye.pocket");
    const pocketMirror: IAutoMovieViewPart | undefined =
      sources.get("eye.pocket.mirror");
    assert.ok(pocket !== undefined && pocketMirror !== undefined);

    // Orbital pocket clears the seated globe by exactly conjunctivalGapMm at the equator.
    const globeMaxRadius: number = Math.max(
      ...globes[0]!.side.positive.knots.map(
        (k: IAutoMovieViewPart.IKnot): number => k.value,
      ),
    );
    const pocketMaxRadius: number = Math.max(
      ...pocket.side.positive.knots.map(
        (k: IAutoMovieViewPart.IKnot): number => k.value,
      ),
    );
    assert.ok(
      nclose(pocketMaxRadius - globeMaxRadius, params.conjunctivalGapMm, 1e-12),
    );

    // Two port nodes wrap the host: negative side outermost, positive side inside.
    assert.strictEqual(result.type, "port");
    const negativePort: IAutoMovieConstructionPort = result;
    assert.strictEqual(negativePort.host.type, "port");
    const positivePort: IAutoMovieConstructionPort = negativePort.host;

    assert.strictEqual(positivePort.band, humanEyelidPortBand("eye.pocket"));
    assert.strictEqual(
      negativePort.band,
      humanEyelidPortBand("eye.pocket.mirror"),
    );
    assert.strictEqual(positivePort.loop.sense, 1);
    assert.strictEqual(negativePort.loop.sense, -1);
    assert.ok(
      nclose(positivePort.loop.centre.station, 0.1, 1e-4),
      `expected station near 0.1 m, got ${positivePort.loop.centre.station}`,
    );
    assert.ok(
      nclose(
        positivePort.loop.centre.station,
        negativePort.loop.centre.station,
        1e-12,
      ),
    );
    assert.ok(
      nclose(
        positivePort.loop.centre.phase,
        -negativePort.loop.centre.phase,
        1e-12,
      ),
    );
    const expectedMidPhase: number =
      (Math.asin(24 / 80) + Math.asin(36 / 80)) / 2;
    assert.ok(
      nclose(positivePort.loop.centre.phase, expectedMidPhase, 5e-3),
    );
    assert.strictEqual(positivePort.rails?.length, params.eyelidPort.columns);
    assert.strictEqual(negativePort.rails?.length, params.eyelidPort.columns);
    for (let i: number = 0; i < params.eyelidPort.columns; ++i) {
      assert.ok(positivePort.rails![i]! > 0);
      assert.ok(negativePort.rails![i]! > 0);
      assert.ok(nclose(positivePort.rails![i]!, negativePort.rails![i]!, 1e-9));
    }
  });

  test("derives its projection seed on a curved trunk axis without straight-axis assumptions", () => {
    const placed: IHumanEyePlacement = syntheticPlacement();
    const params: IHumanEyeConstructionParams = syntheticParams();
    // Axis bends significantly in X between station 0 (-18 mm), station 100 (0 mm), and station 200 (-12 mm).
    const curvedAxis: IAutoMovieViewAxis.IAxis = AutoMovieEngineViewAxis.level(
      [
        { station: 0, value: -18 },
        { station: 100, value: 0 },
        { station: 200, value: -12 },
      ],
      [
        { station: 0, value: 0 },
        { station: 200, value: 0 },
      ],
    );
    const trunk: IAutoMovieViewPart = syntheticHeadWall(curvedAxis, 80);
    const sources: Map<string, IAutoMovieViewPart> = new Map([["trunk", trunk]]);
    const host: IAutoMovieConstructionNode = {
      type: "source",
      name: "trunk",
      source: "trunk",
    };

    const result: IAutoMovieConstructionNode = cutHumanEyeOrbit(
      placed,
      host,
      "trunk",
      sources,
      params,
    );
    assert.strictEqual(result.type, "port");
    assert.ok(nclose(result.loop.centre.station, 0.1, 1e-3));
    assert.strictEqual(result.rails?.length, params.eyelidPort.columns);
    for (const rail of result.rails!) assert.ok(rail > 0);
  });

  test("derives posterior pocket loop and attaches per-column tarsal margin shelf profiles without pocketArches", () => {
    const placed: IHumanEyePlacement = syntheticPlacement();
    const base: IHumanEyeConstructionParams = syntheticParams();
    const params: IHumanEyeConstructionParams = {
      ...base,
      eyelidPort: {
        referenceCanthalSpanMm: base.eyelidPort.referenceCanthalSpanMm,
        rimCentreMm: base.eyelidPort.rimCentreMm,
        columns: 32,
        rows: 8,
        railScanMm: base.eyelidPort.railScanMm,
        hostArches: base.eyelidPort.hostArches,
        marginShelf: {
          upperMarginThicknessMm: 2.0,
          lowerMarginThicknessMm: 1.8,
          upperRecessMm: 0.9,
          lowerRecessMm: 0.85,
          canthalRecessMm: 0.3,
          shelfSquareness: 0.14,
          canthalFadeRad: 0.45,
        },
      },
    };
    const trunk: IAutoMovieViewPart = syntheticHeadWall(
      AutoMovieEngineViewAxis.straight([0, 0, 0], [1, 0, 0], [0, 0, 1]),
      80,
    );
    const sources: Map<string, IAutoMovieViewPart> = new Map([["trunk", trunk]]);
    const host: IAutoMovieConstructionNode = {
      type: "source",
      name: "trunk",
      source: "trunk",
    };

    const result: IAutoMovieConstructionNode = cutHumanEyeOrbit(
      placed,
      host,
      "trunk",
      sources,
      params,
    );
    assert.strictEqual(result.type, "port");
    const negativePort: IAutoMovieConstructionPort = result;
    assert.strictEqual(negativePort.host.type, "port");
    const positivePort: IAutoMovieConstructionPort = negativePort.host;

    assert.strictEqual(positivePort.ribbons, "column");
    assert.strictEqual(negativePort.ribbons, "column");
    assert.deepEqual(positivePort.profiles, negativePort.profiles);
    function lift(clock: number): number {
      let value: number = 0;
      for (const profile of positivePort.profiles!)
        value += profile.knots[0]![1] * AutoMovieEngineConstructionSplitBand.weight(clock, profile);
      return value;
    }
    // The arch's recess narrows towards either commissure. A fixed-height
    // platform right up to the angular window overhangs that narrow bevel.
    for (const apex of [0, Math.PI]) {
      const centre: number = lift(apex);
      assert.ok(centre > 0);
      for (const offset of [-Math.PI / 4, Math.PI / 4]) {
        const flank: number = lift(apex + offset);
        assert.ok(flank > 0 && flank < centre, `flank ${flank}, centre ${centre}`);
      }
    }
    // Outward ciliary shelf lift uses positive depth along the recessed port's outward
    // band normal at interior band shares (0 < t < 1), preserving globe clearance and
    // leaving host and pocket boundary 2-jets untouched.
    for (const profile of positivePort.profiles!) {
      assert.ok(profile.knots.length >= 1);
      assert.ok(profile.transition > 0);
      for (const [share, depth] of profile.knots) {
        assert.ok(share > 0 && share < 1);
        assert.ok(depth > 0);
      }
    }
    // Bilateral rail lengths remain symmetric under the mirrored pocket phase map
    // (eye.pocket.mirror flips Y and Z axes so column k maps to (N/2 - k) mod N).
    assert.strictEqual(positivePort.rails?.length, 32);
    for (let i: number = 0; i < 32; ++i) {
      const mirrored: number = (16 - i + 32) % 32;
      assert.ok(positivePort.rails![i]! > 0);
      assert.ok(
        nclose(positivePort.rails![i]!, negativePort.rails![mirrored]!, 1e-9),
      );
    }
  });

  test("refuses non-positive pocket gap, rail scan step, or reference canthal span", () => {
    const placed: IHumanEyePlacement = syntheticPlacement();
    const trunk: IAutoMovieViewPart = syntheticHeadWall(
      AutoMovieEngineViewAxis.straight([0, 0, 0], [1, 0, 0], [0, 0, 1]),
      80,
    );
    const host: IAutoMovieConstructionNode = {
      type: "source",
      name: "trunk",
      source: "trunk",
    };

    assert.ok(
      throwsError(
        () =>
          cutHumanEyeOrbit(
            placed,
            host,
            "trunk",
            new Map([["trunk", trunk]]),
            syntheticParams({ conjunctivalGapMm: 0 }),
          ),
        "conjunctivalGapMm",
      ),
    );
    assert.ok(
      throwsError(
        () =>
          cutHumanEyeOrbit(
            placed,
            host,
            "trunk",
            new Map([["trunk", trunk]]),
            syntheticParams({
              eyelidPort: { ...syntheticParams().eyelidPort, railScanMm: 0 },
            }),
          ),
        "railScanMm",
      ),
    );
    assert.ok(
      throwsError(
        () =>
          cutHumanEyeOrbit(
            placed,
            host,
            "trunk",
            new Map([["trunk", trunk]]),
            syntheticParams({
              eyelidPort: {
                ...syntheticParams().eyelidPort,
                referenceCanthalSpanMm: 0,
              },
            }),
          ),
        "referenceCanthalSpanMm",
      ),
    );
  });
});
