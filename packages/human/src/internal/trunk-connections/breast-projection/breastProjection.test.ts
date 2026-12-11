import { nclose, throwsError } from "@automovie/config";
import type {
  IAutoMovieConstructionFill,
  IAutoMovieConstructionPortLoop,
  IAutoMovieLoftRelief,
} from "@automovie/interface";
import assert from "node:assert/strict";
import { describe, test } from "vitest";

import { makeCylinderPart } from "../../test/geometry/makeCylinderPart";
import type { IHumanBreastAttachmentInput } from "./IHumanBreastAttachmentInput";
import type { IHumanBreastAttachmentParams } from "./IHumanBreastAttachmentParams";
import type { IHumanBreastProjectionPrepared } from "./IHumanBreastProjectionPrepared";
import { buildHumanBreastFanFill } from "./buildHumanBreastFanFill";
import { buildHumanBreastProjectionNet } from "./buildHumanBreastProjectionNet";
import { buildHumanBreastProjectionReliefs } from "./buildHumanBreastProjectionReliefs";
import { buildHumanBreastProjectionWindow } from "./buildHumanBreastProjectionWindow";
import { computeHumanBreastAttachmentShare } from "./computeHumanBreastAttachmentShare";
import { computeHumanBreastProjectionShift } from "./computeHumanBreastProjectionShift";
import { evaluateHumanBreastWallMask } from "./evaluateHumanBreastWallMask";
import { mirrorHumanBreastRelief } from "./mirrorHumanBreastRelief";
import { planHumanBreastAttachment } from "./planHumanBreastAttachment";

const SYNTHETIC_ATTACHMENT: IHumanBreastAttachmentParams = {
  forwardExcessFactor: 2,
  rearwardSpanShare: 0.5,
  sharedMarginGrowth: 0.4,
  innerFadeStart: 0.2,
  innerFadeSpan: 0.3,
  upperCosOffset: 0.4,
  upperCosSpan: 0.6,
  lowerNegativeRetention: 0.75,
  underbustRiseMm: 20,
  proximalTaperShare: 0.7,
  proximalPitchMm: 2,
};

const SYNTHETIC_LOOP: IAutoMovieConstructionPortLoop = {
  centre: { station: 0.5, phase: 0.6 },
  semi: { stationMetres: 0.05, phaseRadians: 0.3 },
  sense: 1,
  shape: Array.from({ length: 16 }, (): number => 1),
};

const CYLINDERS: IHumanBreastAttachmentInput = {
  trunk: makeCylinderPart("wall", [0, 0, 0], [0, 600, 0], [1, 0, 0], 100, [0, 300, 600]),
  breast: makeCylinderPart("mound", [90, 500, 50], [140, 500, 50], [0, 1, 0], 25, [0, 25, 50]),
  loop: SYNTHETIC_LOOP,
  rail: 25,
};

test("an unavailable receiving rail retains the unshifted wall and original station finding", (): void => {
  const plan: ReturnType<typeof planHumanBreastAttachment> =
    planHumanBreastAttachment({ ...CYLINDERS, rail: 51 }, CYLINDERS, 450, {
      margin: 0.5,
      netStationMm: 2,
      netPhaseRad: 0.01,
      attachment: SYNTHETIC_ATTACHMENT,
    });
  assert.ok(!plan.success);
  assert.deepEqual(plan.value, { advance: 0, wall: [] });
  assert.equal(plan.errors[0]?.domain, "geometry");
  assert.equal(plan.errors[0]?.path, "$input.station");
  assert.equal(plan.errors[0]?.value, 51);
});

test("a negative sharing margin reports its input before measuring either wall", (): void => {
  const plan: ReturnType<typeof planHumanBreastAttachment> =
    planHumanBreastAttachment(CYLINDERS, CYLINDERS, 450, {
      margin: 0.5,
      netStationMm: 2,
      netPhaseRad: 0.01,
      attachment: { ...SYNTHETIC_ATTACHMENT, sharedMarginGrowth: -1 },
    });
  assert.ok(!plan.success);
  assert.deepEqual(plan.value, { advance: 0, wall: [] });
  assert.equal(plan.errors[0]?.path, "$input.params.attachment.sharedMarginGrowth");
  assert.equal(plan.errors[0]?.value, -1);
});

describe("computeHumanBreastAttachmentShare", () => {
  test("keeps mound fixed when all chords remain positive and within excess factor", () => {
    const result = computeHumanBreastAttachmentShare(
      [10, 12, 14, 11],
      [2, -1, 4, 0],
      10,
      20,
      SYNTHETIC_ATTACHMENT,
    );
    assert.strictEqual(result.share, 0);
    assert.strictEqual(result.advance, 0);
    assert.deepStrictEqual(result.residual, [2, 0, 4, 0]);
  });

  test("shares load and clamps rearward retreat to rearwardSpanShare * exposedSpanMm under severe reversal", () => {
    // Reversal -min(reach) = 15 >= baseline = 10 => share = 1.
    // Extrema high = 30, low = 10 => -(high+low)/2 = -20, clamped to -0.5 * 24 = -12.
    const result = computeHumanBreastAttachmentShare(
      [-15, 5, 10],
      [10, 20, 30],
      10,
      24,
      SYNTHETIC_ATTACHMENT,
    );
    assert.ok(nclose(result.share, 1, 1e-12));
    assert.ok(nclose(result.advance, -12, 1e-12));
    assert.deepStrictEqual(result.residual, [-2, 8, 18]);
  });

  test("refuses empty/mismatched arrays or invalid sharing bounds", () => {
    assert.ok(
      throwsError(
        () =>
          computeHumanBreastAttachmentShare([], [], 10, 20, SYNTHETIC_ATTACHMENT),
        "non-empty",
      ),
    );
    assert.ok(
      throwsError(
        () =>
          computeHumanBreastAttachmentShare([5], [1], 10, 20, {
            forwardExcessFactor: 0,
            rearwardSpanShare: 0.5,
          }),
        "positive",
      ),
    );
    assert.ok(
      throwsError(
        () =>
          computeHumanBreastAttachmentShare([5], [1], 10, 20, {
            forwardExcessFactor: 2,
            rearwardSpanShare: 1.5,
          }),
        "(0, 1]",
      ),
    );
  });
});

describe("evaluateHumanBreastWallMask", () => {
  test("vanishes inside inner footprint and below underbust when sharing is active, and retains lower fold for negative residuals", () => {
    // Inside inner opening (radius <= innerFadeStart = 0.2): identically 0.
    assert.strictEqual(
      evaluateHumanBreastWallMask(0.15, 0, 500, 420, 5, 1, SYNTHETIC_ATTACHMENT),
      0,
    );
    // Below underbust plane when share > 0: identically 0.
    assert.strictEqual(
      evaluateHumanBreastWallMask(0.8, 0, 415, 420, 5, 0.5, SYNTHETIC_ATTACHMENT),
      0,
    );
    // Superior pole well above underbust passes full shift.
    assert.ok(
      nclose(
        evaluateHumanBreastWallMask(0.9, 0, 500, 420, 6, 1, SYNTHETIC_ATTACHMENT),
        6,
        1e-12,
      ),
    );
    // Inferior pole (phase = pi, cos = -1): positive shift vanishes, negative shift retains lowerNegativeRetention * share.
    assert.strictEqual(
      evaluateHumanBreastWallMask(0.9, Math.PI, 500, 420, 6, 1, SYNTHETIC_ATTACHMENT),
      0,
    );
    assert.ok(
      nclose(
        evaluateHumanBreastWallMask(0.9, Math.PI, 500, 420, -4, 1, SYNTHETIC_ATTACHMENT),
        -4 * SYNTHETIC_ATTACHMENT.lowerNegativeRetention,
        1e-12,
      ),
    );
  });
});

describe("breast projection window, relief net, reflection, shift, and fan fill", () => {
  test("radial window equals 1 inside loop, 0 outside 1+margin, and decreases monotonically across margin", () => {
    const window: (s: number, t: number) => number =
      buildHumanBreastProjectionWindow(SYNTHETIC_LOOP, 0.5);
    assert.strictEqual(window(500, 0.6), 1);
    assert.strictEqual(window(550, 0.6), 1);
    assert.strictEqual(window(575, 0.6), 0);
    assert.strictEqual(window(600, 0.6), 0);
    let prev: number = 1;
    for (let rho: number = 1.05; rho <= 1.5; rho += 0.05) {
      const w: number = window(500 + 50 * rho, 0.6);
      assert.ok(w <= prev + 1e-12);
      assert.ok(w >= 0);
      prev = w;
    }
  });

  test("quasi-interpolant relief net zeros outer three rings and mirrors bilaterally across z=0", () => {
    const net: IAutoMovieLoftRelief = buildHumanBreastProjectionNet(
      "test.wall",
      SYNTHETIC_LOOP,
      (): number => 5,
      { netStationMm: 10, netPhaseRad: 0.1 },
      0.5,
    );
    net.axis = [0.8, 0, 0.6];
    // Three outer rings are identically 0; interior reproduces constant 5 exactly.
    for (let k: number = 0; k < net.rows; ++k)
      for (let l: number = 0; l < net.columns; ++l) {
        const val: number = net.heights[k * net.columns + l]!;
        if (k < 3 || l < 3 || k >= net.rows - 3 || l >= net.columns - 3)
          assert.strictEqual(val, 0);
        else assert.ok(nclose(val, 5, 1e-12));
      }
    const mirrored: IAutoMovieLoftRelief = mirrorHumanBreastRelief(
      net,
      "test.wall.twin",
    );
    assert.ok(nclose(mirrored.phases.start, -net.phases.end, 1e-12));
    assert.ok(nclose(mirrored.phases.end, -net.phases.start, 1e-12));
    assert.ok(nclose(mirrored.axis[0], 0.8, 1e-12));
    assert.ok(nclose(mirrored.axis[1], 0, 1e-12));
    assert.ok(nclose(mirrored.axis[2], -0.6, 1e-12));
  });

  test("reliefs and anchor shift vanish at lambda=1 and scale linearly in (lambda - 1)", () => {
    const net: IAutoMovieLoftRelief = buildHumanBreastProjectionNet(
      "test.proj",
      SYNTHETIC_LOOP,
      (): number => 2,
      { netStationMm: 15, netPhaseRad: 0.15 },
      0.5,
    );
    const prepared: IHumanBreastProjectionPrepared = {
      origin: 10,
      anchor: 15,
      nets: [net, mirrorHumanBreastRelief(net, "test.proj.twin")],
    };
    assert.deepStrictEqual(
      buildHumanBreastProjectionReliefs(prepared, 1, [3, 0, 4]),
      [],
    );
    assert.deepStrictEqual(
      computeHumanBreastProjectionShift(prepared, 1, [3, 0, 4]),
      [0, 0, 0],
    );
    const reliefs: IAutoMovieLoftRelief[] = buildHumanBreastProjectionReliefs(
      prepared,
      1.3,
      [3, 0, 4],
    );
    assert.strictEqual(reliefs.length, 2);
    assert.ok(nclose(reliefs[0]!.axis[0], 0.6, 1e-12));
    assert.ok(nclose(reliefs[0]!.axis[1], 0, 1e-12));
    assert.ok(nclose(reliefs[0]!.axis[2], 0.8, 1e-12));
    assert.ok(nclose(reliefs[1]!.axis[0], 0.6, 1e-12));
    assert.ok(nclose(reliefs[1]!.axis[1], 0, 1e-12));
    assert.ok(nclose(reliefs[1]!.axis[2], -0.8, 1e-12));
    const shift: [number, number, number] = computeHumanBreastProjectionShift(
      prepared,
      1.3,
      [3, 0, 4],
    );
    // -(1.3 - 1) * 15 * [0.6, 0, 0.8] = [-2.7, 0, -3.6].
    assert.ok(nclose(shift[0], -2.7, 1e-12));
    assert.ok(nclose(shift[1], 0, 1e-12));
    assert.ok(nclose(shift[2], -3.6, 1e-12));
  });

  test("fan fill produces bilateral anchored or world-point declarations in metres", () => {
    const anchored: [IAutoMovieConstructionFill, IAutoMovieConstructionFill] =
      buildHumanBreastFanFill(
        { stationShare: 0.3, phase: 1.5, radiusMm: 5 },
        true,
      );
    assert.strictEqual(anchored[0].radius, 0.005);
    assert.strictEqual(anchored[1].radius, 0.005);
    assert.ok("anchor" in anchored[0] && "anchor" in anchored[1]);
    assert.strictEqual(anchored[0].anchor.face, "band.breast");
    assert.strictEqual(anchored[1].anchor.face, "band.breast.mirror");

    const world: [IAutoMovieConstructionFill, IAutoMovieConstructionFill] =
      buildHumanBreastFanFill(
        { stationShare: 0.3, phase: 1.5, radiusMm: 5 },
        false,
        [100, 1200, 80],
      );
    assert.ok("point" in world[0] && "point" in world[1]);
    assert.ok(nclose(world[0].point[0], 0.1, 1e-12));
    assert.ok(nclose(world[0].point[1], 1.2, 1e-12));
    assert.ok(nclose(world[0].point[2], 0.08, 1e-12));
    assert.ok(nclose(world[1].point[0], 0.1, 1e-12));
    assert.ok(nclose(world[1].point[1], 1.2, 1e-12));
    assert.ok(nclose(world[1].point[2], -0.08, 1e-12));
  });
});
