import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineQuaternion,
} from "@automovie/engine";
import type {
  AutoMovieHumanoidBone,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanDance,
  IAutoMovieMotionHumanPerformance,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieMotionHumanBody } from "../../body/AutoMovieMotionHumanBody";
import { AutoMovieMotionHumanChain } from "../../chain/AutoMovieMotionHumanChain";
import { AutoMovieMotionHumanWorkout } from "../../exercise/AutoMovieMotionHumanWorkout";
import { requireCapturePerformance } from "./internal/requireCapturePerformance";
import type { IMotionCaptureCase } from "../internal/IMotionCaptureCase";
import { MotionBodies } from "../internal/MotionBodies";
import type { humanPolygonMan } from "../internal/humanPolygonMan";
import { FamilyCaseKit } from "./FamilyCaseKit";
import { TouchVerdicts } from "./TouchVerdicts";
import { everydayVerdicts } from "./internal/everydayVerdicts";

/*
 * Capture cases of the solo dance steps, eight beats at 120 bpm from quiet
 * standing.
 *
 * Every case reports foot slip at most 5 mm and no range-of-motion overshoot.
 * The issue's acceptance, that footfalls and accents land within one frame
 * (1/24 s) of the beat, is read on a 96 Hz grid as:
 *
 * - `dance-bounce`: the hips' lowest point of each beat within one frame of it;
 * - `dance-sway`: the hips' sideways extremes within one frame of beats;
 * - `dance-stepTouch`: each footfall (the first instant the ankle is within 2 mm
 *   of where it comes to rest) within one frame of its beat, and a footfall on
 *   every beat;
 * - `dance-boxStep`: the same two readings of its footfalls.
 *
 * The turns, `dance-spin` and `dance-underarmTurn`, take four beats at 120 bpm
 * about the right foot, and read the stepping left foot's footfalls the same
 * way against their `step<k>` landings: one within a frame of each. They also
 * read the head's lead and the arms' carriage: at every landing but the last,
 * the head faces at least 5 degrees further into the turn than the hips, the
 * floor the conversation cases read a turned head by, and each free hand lies
 * at least a forearm's length ahead of the hips' frontal plane, where a
 * hanging hand, beside the thigh, cannot be.
 * Parameter bodies: The bodies; `m-average` when absent.
 * Returns: The cases.
 */
export function* danceCases(
  bodies: readonly string[] = ["m-average"],
): Iterable<IMotionCaptureCase> {
  const out: IMotionCaptureCase[] = [];
  const frame: number = 1 / 24;
  for (const id of bodies) {
    const man: humanPolygonMan.IPolygonMan = MotionBodies.population(id);
    const body: IAutoMovieMotionHumanBody = AutoMovieMotionHumanBody.create(
      man.body.skeleton,
      man.body.profile,
    );
    const suffix: string = bodies.length === 1 ? "" : `-${id}`;
    function perform(
      params: AutoMovieMotionHumanWorkout.IDance,
    ): IAutoMovieMotionHumanPerformance.IView {
      return requireCapturePerformance({
        seed: "dance",
        performers: [
          {
            subject: "a",
            body,
            at: { x: 0, y: 0, z: 0 },
            yaw: 0,
            proficiency: { type: "level", level: "trained" as const },
          },
        ],
        composition: AutoMovieMotionHumanChain.subject("a").play({
          name: "dance",
          params,
          template: AutoMovieMotionHumanWorkout.dance,
        }).node,
      });
    }
    for (const kind of ["spin", "underarmTurn"] as const) {
      const name: string = `dance-${kind}${suffix}`;
      let performance: IAutoMovieMotionHumanPerformance.IView;

      // Process boundary: a case that throws is reported as that case's refusal, and the remaining cases still run.
      try {
        performance = perform({ kind, bpm: 120, count: TURN_BEATS, side: "right" });
      } catch (error) {
        out.push(FamilyCaseKit.refused(name, error));
        continue;
      }
      const landings: number[] = [];
      for (let k: number = 1; k <= TURN_BEATS; k++)
        landings.push(TouchVerdicts.event(performance, "a", `step${k}`));
      const falls: number[] = footfalls(performance, ["leftFoot"]);
      const bones = performance.bones("a");
      // A bone's forward yaw, degrees, positive toward the performer's left.
      function yaw(t: number, bone: number): number {
        const ahead: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
          bones(t)[bone]!.worldRotation,
          { x: 0, y: 0, z: 1 },
        );
        return (Math.atan2(ahead.x, ahead.z) * 180) / Math.PI;
      }
      // The right pivot turns the body toward its right, the negative yaw; the
      // last landing ends the lead.
      const lead: number = Math.min(
        ...landings.slice(0, -1).map((t: number): number => {
          const ahead: number =
            yaw(t, AutoMovieEngineBoneIndex.head) - yaw(t, AutoMovieEngineBoneIndex.hips);
          return -(((ahead % 360) + 540) % 360 - 180);
        }),
      );
      // The free hands, both in a spin and the unraised left in an underarm
      // turn, measured ahead of the hips' frontal plane.
      const free: readonly ("leftHand" | "rightHand")[] =
        kind === "spin" ? ["leftHand", "rightHand"] : ["leftHand"];
      const carried: number = Math.min(
        ...landings.slice(0, -1).flatMap((t: number): number[] => {
          const hips = bones(t)[AutoMovieEngineBoneIndex.hips]!;
          const forward: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
            hips.worldRotation,
            { x: 0, y: 0, z: 1 },
          );
          return free.map((hand: "leftHand" | "rightHand"): number => {
            const at: IAutoMovieVector3 = bones(t)[AutoMovieEngineBoneIndex[hand]]!.worldPosition;
            return (
              (at.x - hips.worldPosition.x) * forward.x +
              (at.y - hips.worldPosition.y) * forward.y +
              (at.z - hips.worldPosition.z) * forward.z
            );
          });
        }),
      );
      const late: number =
        falls.length === 0
          ? Infinity
          : Math.max(
              ...landings.map((b: number): number =>
                Math.min(...falls.map((t: number): number => Math.abs(t - b))),
              ),
            );
      out.push({
        name,
        times: TouchVerdicts.times(
          performance.end,
          0.125,
          landings.map((t: number, i: number): [number, string] => [
            t,
            `step${i + 1}`,
          ]),
        ),
        performers: [TouchVerdicts.figure(performance, "a", man)],
        verdicts: [
          ...everydayVerdicts.standard(performance, "a", body),
          {
            name: "a stepping footfall within one frame of every landing",
            passed: late <= frame + 1e-9,
            detail: `${(late * 1000).toFixed(1)} ms (limit ${(frame * 1000).toFixed(1)} ms)`,
          },
          {
            name: "one stepping footfall a landing",
            passed: falls.length === landings.length,
            detail: `${falls.length} footfalls for ${landings.length} landings`,
          },
          {
            name: "the head leads the turn at every landing but the last",
            passed: lead >= 5,
            detail: `${lead.toFixed(1)} deg (at least 5.0 deg)`,
          },
          {
            name: "each free hand is carried before the hips at every landing but the last",
            passed: carried >= body.measure.forearm,
            detail: `${(carried * 1000).toFixed(1)} mm (at least a forearm, ${(body.measure.forearm * 1000).toFixed(1)} mm)`,
          },
        ],
      });
    }
    for (const kind of [
      "bounce",
      "sway",
      "stepTouch",
      "boxStep",
    ] as IAutoMovieMotionHumanDance.Kind[]) {
      const name: string = `dance-${kind}${suffix}`;
      let performance: IAutoMovieMotionHumanPerformance.IView;

      // Process boundary: a case that throws is reported as that case's refusal, and the remaining cases still run.
      try {
        performance = perform({ ...figure(kind), bpm: 120, count: 8 });
      } catch (error) {
        out.push(FamilyCaseKit.refused(name, error));
        continue;
      }
      const beats: number[] = [];
      for (let k: number = 1; k <= 8; k++)
        beats.push(TouchVerdicts.event(performance, "a", `beat${k}`));
      const bonesOf: ReturnType<typeof performance.bones> =
        performance.bones("a");
      function at(t: number, bone: AutoMovieHumanoidBone): IAutoMovieVector3 {
        return bonesOf(t)[AutoMovieEngineBoneIndex[bone]]!.worldPosition;
      }
      const grid: number[] = [];
      for (let t: number = 0; t <= performance.end + 1e-9; t += 1 / 96)
        grid.push(t);
      // The film seconds where a measure has a strict local extreme.
      function extremes(
        measure: (t: number) => number,
        sign: DanceCasesExtremesSign,
      ): number[] {
        const v: number[] = grid.map((t: number): number => sign * measure(t));
        const found: number[] = [];
        for (let i: number = 1; i + 1 < v.length; i++)
          if (v[i]! < v[i - 1]! && v[i]! <= v[i + 1]!) found.push(grid[i]!);
        return found;
      }
      // The worst distance from each instant of `of` to its nearest found
      // instant; with nothing to place, none is near, so the reading is
      // infinite rather than the empty maximum's -Infinity.
      function worst(found: readonly number[], of: readonly number[]): number {
        return of.length === 0
          ? Infinity
          : Math.max(
              ...of.map((b: number): number =>
                Math.min(
                  ...found.map((t: number): number => Math.abs(t - b)),
                  Infinity,
                ),
              ),
            );
      }
      const verdicts: IMotionCaptureCase.IVerdict[] = [
        ...everydayVerdicts.standard(performance, "a", body),
      ];
      function timed(label: string, value: number): void {
        verdicts.push({
          name: label,
          passed: value <= frame + 1e-9,
          detail: `${(value * 1000).toFixed(1)} ms (limit ${(frame * 1000).toFixed(1)} ms)`,
        });
      }
      switch (kind) {
        case "bounce":
          timed(
            "hips lowest within one frame of every beat",
            worst(
              extremes((t: number): number => at(t, "hips").y, 1),
              beats,
            ),
          );
          break;
        case "sway": {
          function x(t: number): number {
            return at(t, "hips").x;
          }
          const found: number[] = [...extremes(x, 1), ...extremes(x, -1)];
          timed(
            "hips at a side within one frame of a beat",
            worst(beats, found),
          );
          break;
        }
        case "stepTouch":
        case "boxStep": {
          const falls: number[] = footfalls(performance, [
            "leftFoot",
            "rightFoot",
          ]);
          timed(
            "every footfall within one frame of a beat",
            falls.length === 0 ? Infinity : worst(beats, falls),
          );
          verdicts.push({
            name: "a footfall on every beat",
            passed: falls.length === beats.length,
            detail: `${falls.length} footfalls for ${beats.length} beats`,
          });
          break;
        }
      }
      out.push({
        name,
        times: TouchVerdicts.times(
          performance.end,
          0.125,
          beats.map((t: number, i: number): [number, string] => [
            t,
            `beat${i + 1}`,
          ]),
        ),
        performers: [TouchVerdicts.figure(performance, "a", man)],
        verdicts,
      });
    }
    // Release this body's performances before the next body is built.
    yield* out.splice(0);
  }
  yield* out;
}

/*
 * The figure `AutoMovieMotionHumanWorkout.dance` plays for a kind: a stepping
 * pattern as it is, a planted one with its excursion.
 * Parameter kind: The vocabulary's dance kind.
 * Returns: The figure without its tempo.
 */
function figure(
  kind: IAutoMovieMotionHumanDance.Kind,
): DanceCasesFigure {
  switch (kind) {
    case "bounce":
      return { kind, excursion: BOUNCE };
    case "sway":
      return { kind, excursion: SWAY };
    case "stepTouch":
    case "boxStep":
      return { kind };
  }
}

/*
 * The film seconds at which each named foot comes to rest, on a 96 Hz grid:
 * the first sample after a move of more than 1 mm per sample at which it moves
 * no more.
 * Parameter performance: The performed take.
 * Parameter feet: The feet read.
 * Returns: Every footfall of those feet, foot by foot.
 */
function footfalls(
  performance: IAutoMovieMotionHumanPerformance.IView,
  feet: readonly AutoMovieHumanoidBone[],
): number[] {
  const bonesOf: ReturnType<typeof performance.bones> = performance.bones("a");
  const grid: number[] = [];
  for (let t: number = 0; t <= performance.end + 1e-9; t += 1 / 96)
    grid.push(t);
  const falls: number[] = [];
  for (const foot of feet) {
    const pos: IAutoMovieVector3[] = grid.map(
      (t: number): IAutoMovieVector3 =>
        bonesOf(t)[AutoMovieEngineBoneIndex[foot]]!.worldPosition,
    );
    let moving: boolean = false;
    for (let i: number = 1; i < pos.length; i++) {
      const step: number = Math.hypot(
        pos[i]!.x - pos[i - 1]!.x,
        pos[i]!.y - pos[i - 1]!.y,
        pos[i]!.z - pos[i - 1]!.z,
      );
      if (step > 0.001) moving = true;
      else if (moving) {
        falls.push(grid[i]!);
        moving = false;
      }
    }
  }
  return falls;
}

/*
 * Beats of a capture turn: four pivot steps of a quarter turn each. A staging
 * choice, not a measurement.
 */
const TURN_BEATS: number = 4;

/*
 * Metres the hips drop on each beat of the bounce, and travel toward each foot
 * in the sway: a small knee bounce and a slightly wider sway, a social
 * dancer's easy groove, as the gallery's dance circle stages them. A staging
 * choice, not a measurement; the sway stays well inside half the stance.
 */
const BOUNCE: number = 0.04;

/*
 * See `BOUNCE`.
 */
const SWAY: number = 0.05;

/*
 * A dance figure without its tempo.
 */
type DanceCasesFigure =
  | Pick<AutoMovieMotionHumanWorkout.IDanceSteps, "kind">
  | Pick<AutoMovieMotionHumanWorkout.IDancePlanted, "kind" | "excursion">;

/*
 * The alternatives of `DanceCasesExtremesSign`'s site.
 */
type DanceCasesExtremesSign = 1 | -1;
