import { AutoMovieEngineBoneIndex } from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  AutoMovieHumanoidBone,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanExercise,
  IAutoMovieMotionHumanPerformance,
  IAutoMovieMotionHumanTemplate,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieMotionHumanBody } from "../../body/AutoMovieMotionHumanBody";
import { AutoMovieMotionHumanChain } from "../../chain/AutoMovieMotionHumanChain";
import { AutoMovieMotionHumanWorkout } from "../../exercise/AutoMovieMotionHumanWorkout";
import { EXERCISE_THIGH } from "../../internal/workout-planning/EXERCISE_THIGH";
import { requireCapturePerformance } from "./internal/requireCapturePerformance";
import type { IMotionCaptureCase } from "../internal/IMotionCaptureCase";
import { MotionBodies } from "../internal/MotionBodies";
import type { humanPolygonMan } from "../internal/humanPolygonMan";
import { FamilyCaseKit } from "./FamilyCaseKit";
import { TouchVerdicts } from "./TouchVerdicts";
import { everydayVerdicts } from "./internal/everydayVerdicts";

// The exercise's public template; a kind its law does not plan yet refuses.
const TEMPLATE:
  | IAutoMovieMotionHumanTemplate<IAutoMovieMotionHumanExercise.IParams>
  | undefined = AutoMovieMotionHumanWorkout.exercise;

/*
 * Capture cases of the standing exercises, three repetitions each from quiet
 * standing.
 *
 * Every case reports foot slip at most 5 mm and no range-of-motion overshoot
 * (decision 11) and the exact count the issue asks for: the hips' (squat,
 * lunge), the raised ankle's (high knees) or the wrists' (jumping jack)
 * excursions counted on the 48 Hz grid. Beyond that:
 *
 * - `exercise-squat` (parallel): the thigh within 5 degrees of the declared angle
 *   from the horizontal at every `bottom`, and both feet within 5 mm of the
 *   floor while planted;
 * - `exercise-lunge`, `exercise-lungeTwist` and `exercise-splitSquat`: the
 *   trailing knee within 15 cm of the floor at every `bottom` (the back knee
 *   nearly touches the floor), and both ankles back within 5 mm of their
 *   stance at the end;
 * - `exercise-lungeTwist`: the shoulders turned at least 20 degrees toward the
 *   lead leg at every `bottom`, the lead alternating from the right;
 * - `exercise-highKnees`: the raised thigh within 15 degrees of the horizontal at
 *   every `bottom`;
 * - `exercise-buttKicks`: the raised ankle above its knee and behind the hips
 *   at every `bottom`;
 * - `exercise-jumpingJack`: both wrists above the crown at every `bottom`.
 * Parameter bodies: The bodies; `m-average` when absent.
 * Returns: The cases.
 */
export function* exerciseCases(
  bodies: readonly string[] = ["m-average"],
): Iterable<IMotionCaptureCase> {
  const out: IMotionCaptureCase[] = [];
  const kinds = [
    "squat",
    "lunge",
    "lungeTwist",
    "splitSquat",
    "highKnees",
    "buttKicks",
    "jumpingJack",
  ] as const satisfies readonly IAutoMovieMotionHumanExercise.Kind[];
  for (const id of bodies) {
    const suffix: string = bodies.length === 1 ? "" : `-${id}`;
    if (TEMPLATE === undefined) {
      for (const kind of kinds)
        out.push(
          FamilyCaseKit.refused(
            `exercise-${kind}${suffix}`,
            "exercise has no prepared template",
          ),
        );
      continue;
    }
    const man: humanPolygonMan.IPolygonMan = MotionBodies.population(id);
    const body: IAutoMovieMotionHumanBody = AutoMovieMotionHumanBody.create(
      man.body.skeleton,
      man.body.profile,
    );
    for (const kind of kinds) {
      const name: string = `exercise-${kind}${suffix}`;
      let performance: IAutoMovieMotionHumanPerformance.IView;

      // Process boundary: a case that throws is reported as that case's refusal, and the remaining cases still run.
      try {
        performance = requireCapturePerformance({
          seed: "exercise",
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
            name: "exercise",
            template: TEMPLATE,
            params: { kind, count: 3 },
          }).node,
        });
      } catch (error) {
        out.push(FamilyCaseKit.refused(name, error));
        continue;
      }
      const bottoms: number[] = [1, 2, 3].map((i: number): number =>
        TouchVerdicts.event(performance, "a", `bottom${i}`),
      );
      const bonesOf: ReturnType<typeof performance.bones> =
        performance.bones("a");
      function at(t: number, bone: AutoMovieHumanoidBone): IAutoMovieVector3 {
        return bonesOf(t)[AutoMovieEngineBoneIndex[bone]]!.worldPosition;
      }
      function thigh(t: number, side: AutoMovieHumanSide): number {
        const hip: IAutoMovieVector3 = at(t, `${side}UpperLeg`);
        const knee: IAutoMovieVector3 = at(t, `${side}LowerLeg`);
        const d: number = Math.hypot(
          knee.x - hip.x,
          knee.y - hip.y,
          knee.z - hip.z,
        );
        return (
          (Math.asin(Math.max(-1, Math.min(1, (hip.y - knee.y) / d))) * 180) /
          Math.PI
        );
      }
      // How many times a measure dips below its midpoint and comes back, on a 48 Hz grid.
      function excursions(measure: (t: number) => number): number {
        const values: number[] = [];
        for (let t: number = 0; t <= performance.end + 1e-9; t += 1 / 48)
          values.push(measure(t));
        const hi: number = Math.max(...values);
        const lo: number = Math.min(...values);
        const mid: number = (hi + lo) / 2;
        let n: number = 0;
        for (let i: number = 1; i < values.length; i++)
          if (values[i - 1]! >= mid && values[i]! < mid) n++;
        return n;
      }
      const verdicts: IMotionCaptureCase.IVerdict[] = [
        ...everydayVerdicts.standard(performance, "a", body),
      ];
      function counted(label: string, measure: (t: number) => number): void {
        const n: number = excursions(measure);
        verdicts.push({
          name: `${label} 3 times`,
          passed: n === 3,
          detail: `${n} counted`,
        });
      }
      switch (kind) {
        case "squat": {
          counted("hips go down", (t: number): number => at(t, "hips").y);
          // The thigh at the declared angle at the bottom, either way: a
          // squat deeper than declared misses it as one too shallow does.
          let worst: number = bottoms.length === 0 ? Infinity : 0;
          for (const t of bottoms)
            worst = Math.max(
              worst,
              Math.abs(thigh(t, "left") - EXERCISE_THIGH.parallel),
              Math.abs(thigh(t, "right") - EXERCISE_THIGH.parallel),
            );
          verdicts.push(
            everydayVerdicts.within(
              "thigh at the declared angle at bottom",
              worst,
              5,
              "deg",
            ),
          );
          const off = everydayVerdicts.grounded(performance, "a", body);
          verdicts.push({
            ...everydayVerdicts.within(
              "planted foot off the floor",
              off.value,
              0.005,
              "mm",
            ),
            detail: `${(off.value * 1000).toFixed(1)} mm (limit 5.0 mm), worst in ${off.where}`,
          });
          break;
        }
        case "lunge":
        case "lungeTwist":
        case "splitSquat": {
          counted("hips go down", (t: number): number => at(t, "hips").y);
          let worst: number = 0;
          for (const t of bottoms)
            worst = Math.max(
              worst,
              Math.min(at(t, "leftLowerLeg").y, at(t, "rightLowerLeg").y),
            );
          verdicts.push(
            everydayVerdicts.within(
              "trailing knee above the floor at bottom",
              worst,
              0.15,
              "mm",
            ),
          );
          for (const side of ["left", "right"] as const) {
            const a0: IAutoMovieVector3 = at(0, `${side}Foot`);
            const a1: IAutoMovieVector3 = at(performance.end, `${side}Foot`);
            verdicts.push(
              everydayVerdicts.within(
                `${side} ankle back on its stance at the end`,
                Math.hypot(a1.x - a0.x, a1.y - a0.y, a1.z - a0.z),
                0.005,
                "mm",
              ),
            );
          }
          if (kind === "lungeTwist")
            for (const [i, t] of bottoms.entries()) {
              // The shoulder line's turn about +Y from its entry, positive
              // toward the left; the lead is right on odd repetitions.
              const turn = (time: number): number => {
                const l: IAutoMovieVector3 = at(time, "leftUpperArm");
                const r: IAutoMovieVector3 = at(time, "rightUpperArm");
                return (Math.atan2(r.z - l.z, l.x - r.x) * 180) / Math.PI;
              };
              const toward: number = i % 2 === 0 ? -1 : 1;
              const turned: number = (turn(t) - turn(0)) * toward;
              verdicts.push({
                name: `shoulders turned toward the lead leg at ${t.toFixed(2)} s`,
                passed: turned >= 20,
                detail: `${turned.toFixed(1)} deg toward it (at least 20 deg)`,
              });
            }
          break;
        }
        case "highKnees": {
          counted(
            "an ankle rises",
            (t: number): number =>
              -Math.max(at(t, "leftFoot").y, at(t, "rightFoot").y),
          );
          // The raised thigh off the horizontal either way: a knee lifted
          // above the hip is off it as one short of it is.
          let worst: number = bottoms.length === 0 ? Infinity : 0;
          for (const t of bottoms)
            worst = Math.max(
              worst,
              Math.abs(Math.min(thigh(t, "left"), thigh(t, "right"))),
            );
          verdicts.push(
            everydayVerdicts.within(
              "raised thigh off the horizontal at bottom",
              worst,
              15,
              "deg",
            ),
          );
          break;
        }
        case "buttKicks": {
          counted(
            "an ankle rises",
            (t: number): number =>
              -Math.max(at(t, "leftFoot").y, at(t, "rightFoot").y),
          );
          for (const [i, t] of bottoms.entries()) {
            const side: AutoMovieHumanSide = i % 2 === 0 ? "right" : "left";
            const ankle: IAutoMovieVector3 = at(t, `${side}Foot`);
            const knee: IAutoMovieVector3 = at(t, `${side}LowerLeg`);
            const hips: IAutoMovieVector3 = at(t, "hips");
            verdicts.push({
              name: `${side} ankle above its knee and behind the hips at ${t.toFixed(2)} s`,
              passed: ankle.y > knee.y && ankle.z < hips.z,
              detail: `${((ankle.y - knee.y) * 1000).toFixed(1)} mm above the knee, ${((hips.z - ankle.z) * 1000).toFixed(1)} mm behind the hips`,
            });
          }
          break;
        }
        case "jumpingJack": {
          counted(
            "the wrists rise",
            (t: number): number => -at(t, "rightHand").y,
          );
          const crownAt: ReturnType<typeof TouchVerdicts.preparePlace> =
            TouchVerdicts.preparePlace(performance, {
              subject: "a",
              body,
              region: "crown",
            });
          for (const t of bottoms) {
            const crown: number = crownAt(t).point.y;
            const low: number = Math.min(
              at(t, "leftHand").y,
              at(t, "rightHand").y,
            );
            verdicts.push({
              name: `wrists above the crown at ${t.toFixed(2)} s`,
              passed: low > crown,
              detail: `${((low - crown) * 1000).toFixed(1)} mm above`,
            });
          }
          break;
        }
      }
      out.push({
        name,
        times: TouchVerdicts.times(
          performance.end,
          0.2,
          bottoms.map((t: number, i: number): [number, string] => [
            t,
            `bottom${i + 1}`,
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
