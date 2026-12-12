import { qclose, vclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineQuaternion } from "@automovie/engine";
import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanEntryState,
  IAutoMovieMotionHumanPopulation,
  IAutoMoviePose,
} from "@automovie/interface";
import { HumanPopulation } from "./HumanPopulation";
import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";
import { standing as humanPopulationStanding } from "./human-population/standing";
import { cycle as humanPopulationCycle } from "./human-population/cycle";
import type { ISegment as IHumanPopulationSegment } from "./human-population/ISegment";
import type { IPerformance as IHumanPopulationPerformance } from "./human-population/IPerformance";
import { assertDeepClose } from "../test/motions/assertDeepClose";
import { readMotionFinding } from "../test/motions/readMotionFinding";
import { requireMotionValue } from "../test/motions/requireMotionValue";

/** A take's placed action. */
type ISegment = IHumanPopulationSegment;

/** A take's performance. */
type IPerformance = IHumanPopulationPerformance;

/** Rounding of a quarter turn taken out, metres and quaternion units. */
const ROUNDING: number = 1e-12;

/**
 * Check normalized standing and cycling templates sampled from a performed
 * track.
 *
 * Scenarios:
 *
 * 1. Hold the placed stand's settled pose at every phase. Normalize its heading
 *    and horizontal position, keep its 0.9 m root height, and report a
 *    two-second period with no stride.
 * 2. Admit settled at the terminal stand endpoint. Refuse invalid phase count, a
 *    missing active stand, walking, prop support and a successor occupying the
 *    settled instant.
 * 3. Use left heel strikes at 0.2 and 1.2 s for a one-second, one-metre cycle.
 *    Remove progression from each sampled pose and refuse a window without a
 *    whole stride.
 *
 * @evidence contracts/development/common.md#meaningful-documentation The cases specify which settled endpoint and repeated foot strike qualify and how normalized poses read.
 * @evidence contracts/development/testing.md#behavioral-verification The public templates consume a typed schedule with deterministic displayed poses and explicit phase and support controls.
 * @evidence contracts/development/testing.md#independent-expectations The event times and the prescribed one-metre-per-second +X route give the stride, period and normalized root analytically.
 */
describe("HumanPopulation", () => {
  test("samples normalized standing and cycling templates from a performed track", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const context: IAutoMovieMotionHumanActionContext<object> =
      motionActionContext(body, {});
    const entry: IAutoMovieMotionHumanEntryState = {
      ...context.entry,
      feet: {
        left: { ...context.entry.feet.left, planted: false },
        right: { ...context.entry.feet.right, planted: false },
      },
    };
    const east = AutoMovieEngineQuaternion.prepareAxisAngle({ x: 0, y: 1, z: 0 })(
      90,
    );
    const asked: number[] = [];
    function pose(seconds: number): IAutoMoviePose {
      asked.push(seconds);
      return {
        skeleton: body.skeleton.id,
        root: {
          translation: { x: seconds, y: 0.9, z: 0 },
          rotation: east,
          scale: { x: 1, y: 1, z: 1 },
        },
        joints: [],
      };
    }
    function segment(
      props: Partial<ISegment> & Pick<ISegment, "offset" | "end">,
      events: ISegment["motion"]["events"],
      end: number,
      support: "ground" | "prop" = "ground",
    ): ISegment {
      return {
        index: 0,
        name: "stand",
        entryTime: props.offset,
        ...props,
        motion: {
          events,
          end,
          contacts: [
            {
              part: "leftFoot",
              kind: "plant",
              start: 0,
              end: 1,
              support:
                support === "ground"
                  ? { kind: "ground" }
                  : { kind: "prop", subject: "box" },
            },
          ],
        },
        context: { body, entry },
      };
    }
    function performance(segments: readonly ISegment[]): IPerformance {
      return {
        segments: () => segments,
        pose: () => pose,
      };
    }
    const settled = [{ name: "settled", time: 0.5 }];
    const stand: IPerformance = performance([
      segment({ offset: 1, end: 3 }, settled, 2),
    ]);
    const held: IAutoMovieMotionHumanPopulation.ICycle = requireMotionValue(humanPopulationStanding(
      stand,
      "t",
      1.2,
      3,
    ));
    assert.ok(asked.at(-1) === 1.5 &&
        held.gait === "stand" &&
        held.period === 2 &&
        held.strideMeters === 0 &&
        held.poses.length === 3 &&
        held.poses.every(
          (p: IAutoMoviePose): boolean =>
            vclose(p.root!.translation, { x: 0, y: 0.9, z: 0 }, ROUNDING) &&
            qclose(p.root!.rotation, { x: 0, y: 0, z: 0, w: 1 }, ROUNDING),
        ), "a held stand");
    assertDeepClose(requireMotionValue(humanPopulationStanding(
        performance([
          segment({ offset: 0, end: 0.25 }, [{ name: "settled", time: 0.25 }], 0.25),
        ]),
        "t",
        0,
        1,
      )).period, 0.25, "settled at a short final stand's end");
    function refused(
      of: IPerformance,
      from: number,
      samples: number,
      take: "standing" | "cycle" = "standing",
    ): string {
      return readMotionFinding(HumanPopulation[take](of, "t", from, samples)).path;
    }
    assert.deepStrictEqual([
        refused(stand, 1.2, 0),
        refused(stand, 3.5, 3),
        refused(
          performance([segment({ offset: 1, end: 3, name: "walk" }, settled, 2)]),
          1.2,
          3,
        ),
        refused(
          performance([segment({ offset: 1, end: 3 }, settled, 2, "prop")]),
          1.2,
          3,
        ),
        refused(
          performance([
            segment({ offset: 1, end: 3 }, settled, 2),
            segment({ offset: 1.5, end: 3, index: 1 }, settled, 1.5),
          ]),
          1.2,
          3,
        ),
      ], ["samples", "standing", "standing", "standing", "standing"], "standing refusals");
    const walk: IPerformance = performance([
      segment(
        { offset: 0, end: 2, name: "walk" },
        [
          { name: "leftHeelStrike1", time: 0.2 },
          { name: "rightHeelStrike1", time: 0.7 },
          { name: "leftHeelStrike2", time: 1.2 },
        ],
        2,
      ),
    ]);
    const cycle: IAutoMovieMotionHumanPopulation.ICycle = requireMotionValue(humanPopulationCycle(
      walk,
      "t",
      0.1,
      4,
    ));
    assert.ok(cycle.gait === "walk" &&
        Math.abs(cycle.period - 1) < ROUNDING &&
        Math.abs(cycle.strideMeters! - 1) < ROUNDING &&
        cycle.poses.length === 4 &&
        cycle.poses.every(
          (p: IAutoMoviePose): boolean =>
            vclose(p.root!.translation, { x: 0, y: 0.9, z: 0 }, ROUNDING) &&
            qclose(p.root!.rotation, { x: 0, y: 0, z: 0, w: 1 }, ROUNDING),
        ), "a walk cycle");
    assert.deepStrictEqual(refused(walk, 0.8, 4, "cycle"), "cycle", "no whole stride");
  });
});
