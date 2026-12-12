import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { nclose } from "@automovie/config";
import { AutoMovieEngineBoneIndex } from "@automovie/engine";
import type {
  IAutoMovieAffordance,
  IAutoMovieMotionEntityPlan,
  IAutoMovieMotionEvent,
  IAutoMovieMotionHumanAquaticCrew,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanPrepared,
  IAutoMovieMotionPose,
  IAutoMovieMotionSlot,
  IAutoMovieQuaternion,
  IAutoMovieSite,
  IAutoMovieTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import {
  AutoMovieMotionHumanAquatic,
  AutoMovieMotionHumanEvaluator,
} from "../index";
import { humanFixtureBody } from "../internal/test/motions/humanFixtureBody";
import {
  motionActionContext,
} from "../internal/test/motions/motionActionContext";
import { variationBand } from "../internal/test/motions/variationBand";
import { readMotionFinding } from "../internal/test/motions/readMotionFinding";
import { requireMotionValue } from "../internal/test/motions/requireMotionValue";

describe("sport aquatic surface plan", () => {
  /** The independent neutral cadence and extra cycle cues of one row. */
  interface IRow {
    kind: AutoMovieMotionHumanAquatic.SurfaceKind;
    period: number;
    cycles?: number;
    beats: readonly (readonly [name: string, share: number])[];
    fixed?: typeof AutoMovieMotionHumanAquatic.treadWater;
  }

  /** Check the cues, immersed handoff and outgoing cut of a surface row. */
  function checkSurface(
    plan: IAutoMovieMotionHumanPrepared,
    row: IRow,
    tempo: number,
  ): void {
    checkCues(plan, row, tempo);
    assert.deepStrictEqual(plan.family, "swim", `${row.kind} family`);
    assert.deepStrictEqual(plan.ends?.kind, "immersed", `${row.kind} finish`);
    assert.deepStrictEqual(plan.contacts, [], `${row.kind} rigid contacts`);
    assert.deepStrictEqual(plan.interrupts.swim?.map(({ window, kind, entry }) => ({
        window,
        kind,
        entry,
      })), [{ window: { start: "relax", end: 1 }, kind: "inertialize", entry: 0 }], `${row.kind} outgoing cut`);
  }

  /** Compare every cue with the row's timing in local seconds. */
  function checkCues(
    plan: IAutoMovieMotionHumanPrepared,
    { kind, period, cycles = kind === "falter" ? 1 : 3, beats }: IRow,
    tempo: number,
  ): void {
    // A crawl or tread cycle is drawn for the swimmer and the take (Kapus et
    // al. 2008: no stroke-rate split by level, so the mean is fixed and the
    // scatter is the skill's); read this plan's draw from its reported
    // variations. The paddle rows keep their fixed cycle.
    const drawn: number | undefined =
      kind === "frontCrawl" || kind === "treadWater"
        ? plan.variations?.find(
            (use) =>
              use.key ===
              `swim.${kind === "frontCrawl" ? "crawl" : "tread"}.period`,
          )?.value
        : undefined;
    assert.ok(drawn === undefined || Math.abs(drawn - period) < 3 * 0.06 * period, `${kind} drawn period ${drawn} within the scatter of ${period}`);
    const seconds: number = (drawn ?? period) * tempo;
    const end: number = cycles * seconds;
    const expected: IAutoMovieMotionEvent[] = [{ name: "relax", time: end }];
    for (let cycle: number = 0; cycle < cycles; ++cycle) {
      expected.push({ name: `stroke${cycle + 1}`, time: cycle * seconds });
      for (const [name, share] of beats)
        expected.push({
          name: `${name}${cycle + 1}`,
          time: (cycle + share) * seconds,
        });
    }
    if (kind === "falter")
      expected.push(
        { name: "falter", time: 0.31 * seconds },
        { name: "dip", time: 0.58 * seconds },
        { name: "breath", time: 0.8 * seconds },
      );
    assert.deepStrictEqual(plan.events.map(({ name }) => name).sort((a, b) => a.localeCompare(b)), expected.map(({ name }) => name).sort((a, b) => a.localeCompare(b)), `${kind} cue set`);
    assert.ok(nclose(plan.end, end, 1e-9), `${kind} duration`);
    for (const { name, time } of expected)
      assert.ok(nclose(plan.events.find((event) => event.name === name)!.time, time, 1e-9), `${kind} ${name} at local second ${time}`);
  }

  /**
   * Keep the in-place surface rows on their own immersed clocks.
   *
   * Scenarios:
   *
   * 1. Exercise every technique at a film offset, with provisional cadence,
   *    technique-specific cues, an immersed finish and a cut at `relax`.
   * 2. Replay the crawl with a second seed. Scale two dog paddle cycles once
   *    by occurrence tempo, and sample its finite hip positions and horizontal
   *    pin out of order through the approach to `relax`.
   * 3. Refuse a dry entry, either occupied hand, a fractional or zero count,
   *    and a second falter cycle beside the admitted single cycle.
   * 4. Treading and back-floating select their fixed surface rows with the
   *    default count or two cycles at a changed tempo. Both inherit dry-entry
   *    and fractional-count refusals.
   */
  test("Keep the in-place surface rows on their own immersed clocks", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const options: motionActionContext.IOptions = {
      posture: {
        root: { x: 1, y: 0.8, z: -2 },
        yaw: 25,
        pitch: 0,
        roll: 0,
        limbs: {},
        joints: body.relaxed,
      },
      base: { kind: "immersed" },
      supports: [],
      offset: 3,
    };

    // Chollet et al. (2000), 100 m propulsive share and skill endpoints.
    // The fixture's 2/3 sequencing skill eases to 20/27 between the endpoints.
    const crawlLag: number = 0.465 + (7 * 0.0607 + 20 * 0.0176) / 27;
    const rows: readonly IRow[] = [
      {
        kind: "frontCrawl",
        period: 1.4,
        cycles: 2,
        beats: [
          ["entryRight", 0],
          ["entryLeft", crawlLag],
          ["breath", 0.8],
        ],
      },
      { kind: "breaststroke", period: 1.35, cycles: 1, beats: [] },
      { kind: "backstroke", period: 1.4, cycles: 1, beats: [] },
      {
        kind: "dogPaddle",
        period: 1.1,
        cycles: 2,
        beats: [
          ["reachRight", 0],
          ["reachLeft", 0.5],
          ["breath", 0.75],
        ],
      },
      {
        kind: "treadWater",
        period: 1,
        cycles: 1,
        beats: [["cycle", 0]],
        fixed: AutoMovieMotionHumanAquatic.treadWater,
      },
      {
        kind: "float",
        period: 2,
        beats: [],
        fixed: AutoMovieMotionHumanAquatic.floating,
      },
      { kind: "falter", period: 1.65, beats: [] },
    ];
    for (const row of rows) {
      checkSurface(planAt(row), row, 1);
      const { fixed } = row;
      if (fixed === undefined) continue;

      checkSurface(
        requireMotionValue(fixed(motionActionContext(body, { water: 0.8 }, options))),
        { ...row, cycles: 3 },
        1,
      );
      checkSurface(
        requireMotionValue(fixed(
          motionActionContext(
            body,
            { water: 0.8, cycles: 2 },
            {
              ...options,
              tempo: 1.25,
              seed: "fixed-surface-second-take",
            },
          ),
        )),
        { ...row, cycles: 2 },
        1.25,
      );
      for (const [cycles, override, kind, axis] of [
        [1, { base: { kind: "standing" } }, "base", "base"],
        [1.5, {}, "parameter", "cycles"],
      ] as const) {
        const refusal: ReturnType<typeof readMotionFinding> = readMotionFinding(fixed(
              motionActionContext(
                body,
                { water: 0.8, cycles },
                { ...options, ...override },
              ),
        ));
        assert.deepStrictEqual([refusal.kind, refusal.axis], [kind, axis], `${row.kind} fixed row refusal on ${axis}`);
      }
    }

    const crawl: IRow = rows[0]!;
    checkCues(planAt(crawl, { seed: "another" }), crawl, 1);

    const dog: IRow = rows[3]!;
    const tempo: number = 1.25;
    const slow: IAutoMovieMotionHumanPrepared = planAt(dog, { tempo });
    checkCues(slow, dog, tempo);
    const read: ReturnType<typeof AutoMovieMotionHumanEvaluator.prepareRead> =
      AutoMovieMotionHumanEvaluator.prepareRead(body, slow);
    const display: ReturnType<typeof motionActionContext.prepareDisplay> =
      motionActionContext.prepareDisplay(body);
    const middle: number = 0.75 * dog.period * tempo;
    // The isolated evaluator writes the swim on [0, end).
    for (const time of [0, middle, slow.end - 1e-6, 0.6, middle]) {
      const { bones }: motionActionContext.IDisplay = display(
        read(time, [], undefined, options.posture),
      );
      const head: IAutoMovieVector3 =
        bones[AutoMovieEngineBoneIndex.head]!.worldPosition;
      const left: IAutoMovieVector3 =
        bones[AutoMovieEngineBoneIndex.leftUpperLeg]!.worldPosition;
      const right: IAutoMovieVector3 =
        bones[AutoMovieEngineBoneIndex.rightUpperLeg]!.worldPosition;
      assert.ok(left.y > 0.2 &&
          left.y < 0.8 &&
          right.y > 0.2 &&
          right.y < 0.8 &&
          head.y > 0.8, `dog paddle keeps hips submerged below water while holding the head above 0.8 m at ${time} s`);
      assert.ok(nclose((left.x + right.x) / 2, 1, 0.005) &&
          nclose((left.z + right.z) / 2, -2, 0.005), `dog paddle holds the horizontal entry location at ${time} s`);
    }

    const tread: IRow = rows[4]!;
    const falter: IRow = rows[6]!;
    for (const [row, overrides, kind, axis] of [
      [tread, { base: { kind: "standing" } }, "base", "base"],
      [tread, { holds: { left: "prop" } }, "affordance", "leftHand"],
      [tread, { holds: { right: "prop" } }, "affordance", "rightHand"],
      [{ ...tread, cycles: 0 }, {}, "parameter", "cycles"],
      [{ ...tread, cycles: 1.5 }, {}, "parameter", "cycles"],
      [{ ...falter, cycles: 2 }, {}, "parameter", "cycles"],
    ] as const) {
      const refusal: ReturnType<typeof readMotionFinding> = readMotionFinding(prepare(row, overrides));
      assert.deepStrictEqual([refusal.kind, refusal.axis], [kind, axis], `${row.kind} refuses ${axis}`);
    }

    function planAt(
      row: IRow,
      override: motionActionContext.IOptions = {},
    ): IAutoMovieMotionHumanPrepared {
      return requireMotionValue(prepare(row, override));
    }

    function prepare(
      { kind, cycles }: IRow,
      override: motionActionContext.IOptions = {},
    ): ReturnType<typeof AutoMovieMotionHumanAquatic.surfaceInPlace> {
      return AutoMovieMotionHumanAquatic.surfaceInPlace(
        motionActionContext<AutoMovieMotionHumanAquatic.ISurfaceInPlace>(
          body,
          { kind, water: 0.8, ...(cycles === undefined ? {} : { cycles }) },
          { ...options, ...override },
        ),
      );
    }
  });
});

/**
 * Each swimmer's crawl cadence is their own, varied by the take and spread by
 * skill (#4875).
 *
 * Scenarios:
 *
 * 1. The same seed and skill replay the same cycle period.
 * 2. Another take seed draws another period.
 * 3. Over the same six seeds a novice's period varies more, relative to its
 *    mean, than an elite's: the drawn scatter is 6 % against 2 %, the stroke
 *    rate itself even across levels (Kapus et al. 2008; Matsuda et al. 2014).
 * 4. At a novice's, a trained and an elite skill each draw lies within the
 *    cited 1.4 s cycle and its scatter at that skill.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Names the drawn period, the replay, the seed and skill dependence and the cited band.
 * @evidence contracts/development/testing.md#behavioral-verification Prepares the public surface row on seeded contexts and reads the plan's reported variations.
 * @evidence contracts/development/testing.md#independent-expectations Replay and seed dependence compare plans with each other; the skill comparison reads each sample's own coefficient of variation; the band is computed from the cited figures written here, not from the plan.
 */
describe("swim variation", async () => {
  const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");

  /** The drawn crawl cycle period, seconds before tempo. */
  function period(seed: string, p: number): number {
    const plan: IAutoMovieMotionHumanPrepared =
      requireMotionValue(AutoMovieMotionHumanAquatic.surfaceInPlace({
        ...motionActionContext<AutoMovieMotionHumanAquatic.ISurfaceInPlace>(
          body,
          { kind: "frontCrawl", water: 0.8, cycles: 1 },
          {
            seed,
            posture: {
              root: { x: 1, y: 0.8, z: -2 },
              yaw: 25,
              pitch: 0,
              roll: 0,
              limbs: {},
              joints: body.relaxed,
            },
            base: { kind: "immersed" },
            supports: [],
          },
        ),
        skill: motionActionContext.skill(p, seed),
      }));
    const use = plan.variations?.find((use) => use.key === "swim.crawl.period");
    assert.ok(use !== undefined, "the crawl period is drawn and reported");
    return use.value;
  }

  test("replays the same period for the same seed and skill", () => {
    assert.equal(period("take", 2 / 3), period("take", 2 / 3));
  });

  test("draws another period under another take seed", () => {
    assert.notEqual(period("take-a", 2 / 3), period("take-b", 2 / 3));
  });

  test("scatters a novice's period more than an elite's", () => {
    const spread = (p: number): number => {
      const values: number[] = Array.from({ length: 6 }, (_, i: number): number => period(`spread-${i}`, p));
      const mean: number = values.reduce((sum: number, v: number): number => sum + v, 0) / values.length;
      const variance: number = values.reduce((sum: number, v: number): number => sum + (v - mean) ** 2, 0) / values.length;
      return Math.sqrt(variance) / mean;
    };
    const novice: number = spread(0);
    const elite: number = spread(1);
    assert.ok(novice > elite, `novice ${novice} elite ${elite}`);
  });

  test("draws each period within the cited cycle's scatter at the skill", () => {
    // The crawl's 1.4 s cycle at every level, scattered 6 % at novice and 2 %
    // at elite (Kapus et al. 2008; Matsuda et al. 2014).
    for (const p of [0, 2 / 3, 1]) {
      const [shortest, longest] = variationBand(p, 1.4, 1.4, [0.06, 0.02]);
      for (let i: number = 0; i < 6; ++i) {
        const drawn: number = period(`band-${i}`, p);
        assert.ok(shortest <= drawn && drawn <= longest, `skill ${p}: the drawn ${drawn} s cycle lies within [${shortest}, ${longest}] s`);
      }
    }
  });
});

describe("sport double scull template plan", () => {
  const IDENTITY: IAutoMovieQuaternion = { x: 0, y: 0, z: 0, w: 1 };

  /** Named hull sites and an independently timed, constant-speed stroke. */
  function fixture(
    body: IAutoMovieMotionHumanBody,
  ): IAutoMovieMotionHumanAquaticCrew.IProps<"hull"> {
    const sites: IAutoMovieSite<"hull">[] = [];
    const slots: IAutoMovieMotionSlot.ISlot[] = [];
    function site(
      id: string,
      kind: IAutoMovieAffordance["kind"],
      frame: IAutoMovieTransform,
      depth?: number,
    ): string {
      sites.push({
        id,
        link: "hull",
        affordance: { id, kind, frame, extent: null, depth },
      });
      if (kind === "seat" || kind === "handle")
        slots.push({
          site: id,
          roles: [kind === "seat" ? "seat" : "grip"],
          capacity: 1,
          load: Infinity,
        });
      return id;
    }
    function station(
      role: string,
      centre: number,
      performer: string,
    ): IAutoMovieMotionHumanAquaticCrew.IStation {
      return {
        body,
        performer,
        seat: site(
          `${role}Seat`,
          "seat",
          frame(0, 0.15, centre - 0.1, { x: 0, y: 1, z: 0, w: 0 }),
          0.2,
        ),
        leftFoot: site(
          `${role}LeftFoot`,
          "surface",
          frame(-0.1, -0.07, centre - 0.52),
        ),
        rightFoot: site(
          `${role}RightFoot`,
          "surface",
          frame(0.1, -0.07, centre - 0.52),
        ),
        leftGrip: site(
          `${role}LeftHandle`,
          "handle",
          frame(-0.16, 0.52, centre - 0.12),
        ),
        rightGrip: site(
          `${role}RightHandle`,
          "handle",
          frame(0.16, 0.52, centre - 0.12),
        ),
        leftBlade: site(`${role}LeftBlade`, "surface", frame(-0.8, -0.03, centre)),
        rightBlade: site(
          `${role}RightBlade`,
          "surface",
          frame(0.8, -0.03, centre),
        ),
      };
    }
    const crew: IAutoMovieMotionHumanAquaticCrew.IProps<"hull">["crew"] = {
      bow: station("bow", 1, "Anna"),
      stroke: station("stroke", -1, "Ben"),
    };
    const hull: IAutoMovieMotionEntityPlan<"hull"> = {
      entity: {
        id: "shell",
        profile: null,
        rig: {
          id: "shell",
          bones: [
            {
              bone: "hull",
              parent: null,
              joint: { type: "fixed" },
              rest: frame(0, 0, 0),
            },
          ],
        },
        bodies: [],
        sites,
        slots,
        effectors: [],
      },
      start: 2,
      end: 6,
      cycles: [],
      instants: [
        { name: "catch1", time: 4 },
        { name: "extract1", time: 4.98 },
        { name: "catch2", time: 6 },
      ],
      pose: (time: number): IAutoMovieMotionPose<"hull"> => ({
        root: { position: { x: 0, y: 0, z: time }, rotation: IDENTITY },
        links: {},
        travels: {},
      }),
      rate: (): null => null,
    };
    return {
      hull,
      crew,
      stroke: 1,
      waterline: 0,
      placement: { offset: 7, scale: 1.5 },
    };
  }

  function frame(
    x: number,
    y: number,
    z: number,
    rotation: IAutoMovieQuaternion = IDENTITY,
  ): IAutoMovieTransform {
    return { translation: { x, y, z }, rotation, scale: { x: 1, y: 1, z: 1 } };
  }

  /**
   * Publish one placed double-scull stroke as a shared cue track.
   *
   * Scenarios:
   *
   * 1. A stroke on hull seconds 4, 4.98 and 6 is placed at film seconds
   *    13, 14.47 and 16. Both stations share the three cues.
   * 2. Bow and stroke keep different seat, grip and stretcher identities.
   *    The contacts can be read between and outside the cues.
   * 3. The adjacent incomplete stroke refuses on the selected stroke.
   *
   * @evidence contracts/development/common.md#meaningful-documentation The scenarios specify the shared film clock, each station's identity and an incomplete stroke.
   * @evidence contracts/development/testing.md#behavioral-verification The public template consumes a scheduled hull and exposes its cue track and station contact reader.
   * @evidence contracts/development/testing.md#independent-expectations Explicit native cues, affine film placement, and authored distinct site ids determine the expected plan.
   */
  test("Publish one placed double-scull stroke as a shared cue track", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const props: IAutoMovieMotionHumanAquaticCrew.IProps<"hull"> = fixture(body);
    const result = AutoMovieMotionHumanAquatic.doubleScull(props);
    assert.ok(result.success);
    const plan = result.value;
    assert.deepStrictEqual(plan.cues.map(({ name }): string => name), ["catch", "extraction", "nextCatch"], "film cue names");
    for (const [index, expected] of [13, 14.47, 16].entries())
      assert.ok(nclose(plan.cues[index]!.time, expected, 1e-9), `cue ${index} uses the placed hull clock`);
    assert.deepStrictEqual([
        plan.stroke.hull,
        plan.stroke.crew.bow.seat,
        plan.stroke.crew.bow.leftGrip,
        plan.stroke.crew.stroke.rightFoot,
        plan.stroke.crew.stroke.performer,
      ], ["shell", "bowSeat", "bowLeftHandle", "strokeRightFoot", "Ben"], "prepared hull and each station's identities");
    function read(time: number): IAutoMovieMotionHumanAquaticCrew.IStations<IAutoMovieMotionHumanAquaticCrew.IStationFrame> {
      const sample: ReturnType<typeof plan.stroke.at> = plan.stroke.at(time);
      assert.ok(sample.success);
      return sample.value;
    }
    const atDrive: ReturnType<typeof read> = read(13.75);
    const atCatch: ReturnType<typeof read> = read(13);
    assert.ok(nclose(atDrive.bow.seatPoint.z - atCatch.bow.seatPoint.z, 0.5, 1e-9) &&
        nclose(atDrive.stroke.seatPoint.z - atCatch.stroke.seatPoint.z, 0.5, 1e-9) &&
        nclose(read(12).bow.seatPoint.z, atCatch.bow.seatPoint.z, 1e-9) &&
        nclose(read(13.75).bow.seatPoint.z, atDrive.bow.seatPoint.z, 1e-9), "both station readers use the same placed clock and hold at the catch");
    const incomplete = AutoMovieMotionHumanAquatic.doubleScull({ ...props, stroke: 2 });
    assert.ok(!incomplete.success);
    assert.equal(incomplete.value, null);
    const finding = incomplete.errors[0];
    assert.deepStrictEqual([finding?.kind, finding?.path, finding?.value], ["parameter", "stroke", 2], "incomplete stroke refusal");
  });
});
