import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  AutoMovieHumanoidBone,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanPerformance,
  IAutoMovieMotionHumanSwim,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieMotionHumanBody } from "../../body/AutoMovieMotionHumanBody";
import { AutoMovieMotionHumanChain } from "../../chain/AutoMovieMotionHumanChain";
import { prepareSurfaceSwim } from "../../internal/surface-swim/prepareSurfaceSwim";
import { requireCapturePerformance } from "./internal/requireCapturePerformance";
import type { IMotionCaptureCase } from "../internal/IMotionCaptureCase";
import { MotionBodies } from "../internal/MotionBodies";
import type { humanPolygonMan } from "../internal/humanPolygonMan";
import { FamilyCaseKit } from "./FamilyCaseKit";
import { TouchVerdicts } from "./TouchVerdicts";
import { everydayVerdicts } from "./internal/everydayVerdicts";

/*
 * Capture cases of swimming on a water plane at 1.2 m, drawn as a thin box,
 * three cycles each.
 *
 * Every case reports no range-of-motion overshoot. Beyond that (the M25
 * acceptance):
 *
 * - `swim-treadWater`: the mouth above the plane throughout;
 * - `swim-frontCrawl`: each hand entering ahead of its shoulder by at least 0.3
 *   of the arm along the swim, the mouth above the plane at each `breath`, and
 *   the cycle periodic: the right wrist's place relative to the hips the same
 *   within 10 mm at each cycle's start.
 * Parameter bodies: The bodies; `m-average` when absent.
 * Returns: The cases.
 */
export function* swimCases(
  bodies: readonly string[] = ["m-average"],
): Iterable<IMotionCaptureCase> {
  const out: IMotionCaptureCase[] = [];
  const water: number = 1.2;
  for (const id of bodies) {
    const man: humanPolygonMan.IPolygonMan = MotionBodies.population(id);
    const body: IAutoMovieMotionHumanBody = AutoMovieMotionHumanBody.create(
      man.body.skeleton,
      man.body.profile,
    );
    const m = body.measure;
    const suffix: string = bodies.length === 1 ? "" : `-${id}`;
    for (const kind of [
      "treadWater",
      "frontCrawl",
    ] as IAutoMovieMotionHumanSwim.Kind[]) {
      const name: string = `swim-${kind}${suffix}`;
      let performance: IAutoMovieMotionHumanPerformance.IView;

      // Process boundary: a case that throws is reported as that case's refusal, and the remaining cases still run.
      try {
        performance = requireCapturePerformance({
          seed: "swim",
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
            name: "swim",
            template: prepareSurfaceSwim,
            params: { kind, water, count: 3 },
          }).node,
        });
      } catch (error) {
        out.push(FamilyCaseKit.refused(name, error));
        continue;
      }
      const bonesOf: ReturnType<typeof performance.bones> =
        performance.bones("a");
      function at(t: number, bone: AutoMovieHumanoidBone): IAutoMovieVector3 {
        return bonesOf(t)[AutoMovieEngineBoneIndex[bone]]!.worldPosition;
      }
      const mouthAt: ReturnType<typeof TouchVerdicts.preparePlace> =
        TouchVerdicts.preparePlace(performance, {
          subject: "a",
          body,
          region: "mouth",
        });
      function mouth(t: number): number {
        return mouthAt(t).point.y;
      }
      const verdicts: IMotionCaptureCase.IVerdict[] = [
        everydayVerdicts.within(
          "a ROM overshoot",
          everydayVerdicts.overshoot(performance, "a"),
          1e-6,
          "deg",
        ),
      ];
      const named: [number, string][] = [];
      if (kind === "treadWater") {
        let low: number = Infinity;
        for (let t: number = 0; t <= performance.end + 1e-9; t += 1 / 24)
          low = Math.min(low, mouth(t) - water);
        verdicts.push({
          name: "mouth above the plane throughout",
          passed: low > 0,
          detail: `${(low * 1000).toFixed(1)} mm above at its lowest`,
        });
      } else {
        const arm: number = m.upperArm + m.forearm;
        let shortest: number = Infinity;
        let lowest: number = Infinity;
        const starts: number[] = [];
        for (let i: number = 1; i <= 3; i++) {
          for (const side of ["Right", "Left"] as const) {
            const t: number = TouchVerdicts.event(
              performance,
              "a",
              `entry${side}${i}`,
            );
            named.push([t, `entry${side}${i}`]);
            const lower: AutoMovieHumanSide =
              side === "Right" ? "right" : "left";
            shortest = Math.min(
              shortest,
              at(t, `${lower}Hand`).z - at(t, `${lower}UpperArm`).z,
            );
            if (side === "Right") starts.push(t);
          }
          const b: number = TouchVerdicts.event(performance, "a", `breath${i}`);
          named.push([b, `breath${i}`]);
          lowest = Math.min(lowest, mouth(b) - water);
        }
        verdicts.push(
          {
            name: "each hand enters 0.3 arm ahead of its shoulder",
            passed: shortest >= 0.3 * arm,
            detail: `${(shortest * 1000).toFixed(1)} mm (want ${(0.3 * arm * 1000).toFixed(1)} mm)`,
          },
          {
            name: "mouth above the plane at each breath",
            passed: lowest > 0,
            detail: `${(lowest * 1000).toFixed(1)} mm above at the lowest breath`,
          },
        );
        function relative(t: number): IAutoMovieVector3 {
          return AutoMovieEngineVector3.subtract(
            at(t, "rightHand"),
            at(t, "hips"),
          );
        }
        let drift: number = 0;
        for (const t of starts.slice(1))
          drift = Math.max(
            drift,
            AutoMovieEngineVector3.length(
              AutoMovieEngineVector3.subtract(
                relative(t),
                relative(starts[0]!),
              ),
            ),
          );
        verdicts.push(
          everydayVerdicts.within(
            "right wrist periodic at each cycle's start",
            drift,
            0.01,
            "mm",
          ),
        );
      }
      out.push({
        name,
        times: TouchVerdicts.times(performance.end, 0.1, named),
        performers: [TouchVerdicts.figure(performance, "a", man)],
        boxes: [
          {
            centre: { x: 0, y: water - 0.002, z: 2 },
            half: { x: 2, y: 0.002, z: 4 },
            color: 0x4080c0,
          },
        ],
        verdicts,
      });
    }
    // Release this body's performances before the next body is built.
    yield* out.splice(0);
  }
  yield* out;
}
