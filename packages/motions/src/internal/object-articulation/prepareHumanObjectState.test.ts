import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type { IAutoMovieMotionHumanProp } from "@automovie/interface";
import { prepareHumanCurve } from "../prepared-tracks/prepareHumanCurve";
import {
  collectHumanObjectWriters,
} from "./collectHumanObjectWriters";
import {
  prepareHumanObjectState,
} from "./prepareHumanObjectState";
import {
  prepareHumanObjectPoint,
} from "./prepareHumanObjectPoint";
import {
  prepareHumanObjectPose,
} from "./prepareHumanObjectPose";
import {
  prepareHumanObjectSettlement,
} from "./prepareHumanObjectSettlement";
import { drivenDoorState } from "../test/motions/drivenDoorState";
import { assertDeepClose } from "../test/motions/assertDeepClose";
import { readMotionFinding } from "../test/motions/readMotionFinding";
import { requireMotionValue } from "../test/motions/requireMotionValue";

/**
 * How far a read travel may stand from its closed form, degrees: a product of a
 * rate and a second, far above its rounding.
 */
const TRAVEL: number = 1e-12;

/**
 * `HumanPerformanceObject` collects a prop's writers, reads its state, poses
 * its points and admits its drives.
 *
 * A door's hinge is driven by a first action (zero at 1 s, 2 s long, ending at
 * 3 s) from a quarter to three quarters of its plan at 10 degrees a second of
 * plan time; by a second (zero at 4 s, entered at 4.2 s, cut at 4.6 s) over its
 * first half at 20 degrees a second; and by a third (zero at 6 s, cut at 6.5 s)
 * over its second half. The door's own track turns its `mirror`, coupled to the
 * hinge, from 5 s for half a second.
 *
 * Scenarios:
 *
 * 1. `collect` clips each drive to its action's active span: 1.5 to 2.5 s, 4.2 to
 *    4.6 s; drops the third, which starts after its cut; places the track at
 *    its instant for its duration; resolves the mirror's leader to the hinge;
 *    and orders them by their start.
 * 2. Settlement retains the prepared writer records.
 * 3. The bound state reads nothing before any writer, gives 10 degrees at 2 s and holds 15 after
 *    the first writer's end, reads the second's 8 at 4.4 s and, from 5.2 s, the
 *    mirror alone at -0.2, held at -0.5 after the track.
 * 4. The point and pose readers place the handle where the hinge's travel moves it. A prop
 *    nothing drives, or that does not articulate, keeps its rest point, and a
 *    point it does not have is none.
 * 5. Settlement admits these drives. It refuses a mirror drive from 1 s overlapping a
 *    hinge drive to 1.2469 s, offering from 1.247 s, the first's end rounded up
 *    to the millisecond, and a drive to 200 degrees, past the hinge's 100.
 * 6. An action at 7 s driving the hinge through a minimum-jerk profile from 0 to
 *    60 degrees over its seconds 0.5 to 1.5 writes from 7.5 to 8.5 s, reads 30
 *    degrees at its midpoint and holds 60 after. The first quarter gives
 *    60 × (10/64 - 15/256 + 6/1024) = 6.2109375 degrees.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Names clipped drives, the prop track and its leader, prepared writer identity, travel and posed-point reads, and the two admission refusals.
 * @evidence contracts/development/testing.md#independent-expectations The first normalized drive gives 1 + 2·[0.25, 0.75] = [1.5, 2.5] s. The later drive clips to 4.2–4.6 s. The mirror track advances -0.2 degrees by 5.2 s and holds -0.5. An overlap ending at 2·0.62345 s moves the next feasible start up to 1.247 s.
 */
describe("prepareHumanObjectState", () => {
  test("reads a driven prop's state, points and minimum-jerk drive from its settled writers", async () => {
    const { self, door, box } = await drivenDoorState([
      {
        start: 1,
        end: 3,
        duration: 2,
        drives: [
          {
            prop: "door",
            articulation: "hinge",
            travel: {
              times: [0.5, 1.5],
              width: 1,
              degree: 1,
              coefficients: [5, 10],
            },
          },
        ],
      },
      {
        start: 4,
        entryTime: 4.2,
        end: 4.6,
        duration: 2,
        drives: [
          {
            prop: "door",
            articulation: "hinge",
            travel: {
              times: [0, 1],
              width: 1,
              degree: 1,
              coefficients: [0, 20],
            },
          },
          {
            prop: "box",
            articulation: "lid",
            travel: {
              times: [0, 2],
              width: 1,
              degree: 0,
              coefficients: [1],
            },
          },
        ],
      },
      {
        start: 6,
        end: 6.5,
        duration: 2,
        drives: [
          {
            prop: "door",
            articulation: "hinge",
            travel: {
              times: [1, 2],
              width: 1,
              degree: 0,
              coefficients: [50],
            },
          },
        ],
      },
    ]);
    const tracked: IAutoMovieMotionHumanProp = {
      ...door,
      tracks: [
        {
          articulation: "mirror",
          start: 5,
          duration: 0.5,
          travel: (seconds: number): number => -seconds,
        },
      ],
    };

    // 1. Collect.
    const writers = collectHumanObjectWriters(self, tracked);
    assertDeepClose(writers.map((w) => [w.articulation, w.leader, w.start, w.end]), [
        ["hinge", "hinge", 1.5, 2.5],
        ["hinge", "hinge", 4.2, 4.6],
        ["mirror", "hinge", 5, 5.5],
      ], "the writers, clipped and ordered");
    assert.ok(writers[0]!.source?.subject === "actor" && writers[2]!.source === undefined, "drives keep their source, tracks none");

    // 2. Prepared writers.
    const [doorState, boxState] = self.props;
    const staged = { ...doorState!, prop: tracked, writers: () => writers };
    const prepared = { ...self, props: [staged, boxState!] };
    requireMotionValue(prepareHumanObjectSettlement(prepared))();
    assert.ok(staged.writers() === writers && doorState!.writers().length === 2, "settlement retains the prepared writers");

    // 3. State.
    const at = prepareHumanObjectState(prepared, tracked);
    assert.ok(Object.keys(at(1)).length === 0 &&
        Math.abs(at(2).hinge! - 10) <= TRAVEL &&
        Math.abs(at(3).hinge! - 15) <= TRAVEL &&
        Math.abs(at(4.4).hinge! - 8) <= TRAVEL &&
        Math.abs(at(5.2).mirror! + 0.2) <= TRAVEL &&
        at(5.2).hinge === undefined &&
        Math.abs(at(9).mirror! + 0.5) <= TRAVEL, "the latest begun writer of each degree");

    // 4. Points.
    const readPull = prepareHumanObjectPoint(tracked, "pull")!;
    const pull = readPull.articulated!(at(2));
    const posed = prepareHumanObjectPose(prepared, tracked);
    const still: IAutoMovieMotionHumanProp = { ...door };
    delete still.articulate;
    assert.ok(Math.abs(pull.point.x - 10) <= TRAVEL &&
        Math.abs(pull.normal.y - 1) <= TRAVEL &&
        posed(2).affordances.find((a) => a.id === "pull")!.frame.translation.x ===
          pull.point.x &&
        prepareHumanObjectPoint(box, "lid")?.rest === box.points.lid &&
        prepareHumanObjectPoint(still, "pull")?.rest === door.points.pull &&
        prepareHumanObjectPoint(still, "pull")?.articulated === undefined &&
        prepareHumanObjectPoint(tracked, "knob") === undefined, "posed points");

    // 5. Admission.
    requireMotionValue(prepareHumanObjectSettlement(self))();
    const overlapping = await drivenDoorState([
      {
        start: 0,
        end: 2,
        duration: 2,
        drives: [
          {
            prop: "door",
            articulation: "hinge",
            travel: {
              times: [0, 1.2469],
              width: 1,
              degree: 0,
              coefficients: [1],
            },
          },
        ],
      },
      {
        start: 1,
        end: 3,
        duration: 2,
        drives: [
          {
            prop: "door",
            articulation: "mirror",
            travel: {
              times: [0, 1],
              width: 1,
              degree: 0,
              coefficients: [-1],
            },
          },
        ],
      },
    ]);
    const overrun = await drivenDoorState([
      {
        start: 0,
        end: 2,
        duration: 2,
        drives: [
          {
            prop: "door",
            articulation: "hinge",
            travel: {
              times: [0, 2],
              width: 1,
              degree: 1,
              coefficients: [0, 100],
            },
          },
        ],
      },
    ]);
    // 6. A drive with a prepared minimum-jerk curve.
    const profiled = await drivenDoorState([
      {
        start: 7,
        end: 9,
        duration: 2,
        drives: [
          {
            prop: "door",
            articulation: "hinge",
            travel: prepareHumanCurve({
              type: "scalar",
              keys: [
                { type: "stop", time: 0.5, value: 0 },
                { type: "stop", time: 1.5, value: 60 },
              ],
            }),
          },
        ],
      },
    ]);
    const profiledWriters = collectHumanObjectWriters(
      profiled.self,
      profiled.door,
    );
    const profiledAt = prepareHumanObjectState(
      profiled.self,
      profiled.door,
    );
    assert.ok(profiledWriters.length === 1 &&
        profiledWriters[0]!.articulation === "hinge" &&
        profiledWriters[0]!.start === 7.5 &&
        profiledWriters[0]!.end === 8.5 &&
        Math.abs(profiledAt(7.75).hinge! - 6.2109375) <= TRAVEL &&
        Math.abs(profiledAt(8).hinge! - 30) <= TRAVEL &&
        Math.abs(profiledAt(9.5).hinge! - 60) <= TRAVEL, "a prepared drive writes on its action's clock and holds its last value");

    const overlap: ReturnType<typeof readMotionFinding> = readMotionFinding(
      prepareHumanObjectSettlement({ ...overlapping.self, diagnostics: undefined }),
    );
    assert.ok(overlap.kind === "cut" &&
        overlap.axis === "drives" &&
        overlap.value === "door.hinge" &&
        overlap.performer === "actor" &&
        overlap.feasible?.kind === "range" &&
        overlap.feasible.minimum === 1.247, "overlapping drives");
    const range: ReturnType<typeof readMotionFinding> = readMotionFinding(
      prepareHumanObjectSettlement({ ...overrun.self, diagnostics: undefined }),
    );
    assert.ok(range.kind === "parameter" && range.axis === "drives" &&
        range.value === 200, "out-of-range drive");
  });
});
