import { AutoMovieEngineBoneIndex, AutoMovieEngineVector3 } from "@automovie/engine";
import type {
  AutoMovieHumanoidBone,
  IAutoMovieMotionFrameTarget,
  IAutoMovieMotionHumanBaseball,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanPerformance,
  IAutoMovieMotionHumanTemplate,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieMotionHumanBody } from "../../body/AutoMovieMotionHumanBody";
import { AutoMovieMotionHumanChain } from "../../chain/AutoMovieMotionHumanChain";
import { prepareHumanTouchEffectorPoint } from "../../internal/touch-placement/prepareHumanTouchEffectorPoint";
import { requireCapturePerformance } from "./internal/requireCapturePerformance";
import { AutoMovieMotionHumanSport } from "../../sport/AutoMovieMotionHumanSport";
import type { IMotionCaptureCase } from "../internal/IMotionCaptureCase";
import { MotionBodies } from "../internal/MotionBodies";
import type { humanPolygonMan } from "../internal/humanPolygonMan";
import { FamilyCaseKit } from "./FamilyCaseKit";
import { TouchVerdicts } from "./TouchVerdicts";
import { everydayVerdicts } from "./internal/everydayVerdicts";

const TEMPLATE: IAutoMovieMotionHumanTemplate<IAutoMovieMotionHumanBaseball.IParams> =
  AutoMovieMotionHumanSport.baseball;

/** Seconds each case holds its position: the case's, read at mid-hold. */
const HOLD: number = 1;

/*
 * Capture cases of the baseball fielding positions and rehearsed batting
 * stance from quiet standing.
 *
 * Every case reports foot slip at most 5 mm (the issue's planted-foot bound)
 * and no range-of-motion overshoot, and each planted foot within 5 mm of the
 * floor. Beyond that, mid-hold:
 *
 * - `baseball-catcherCrouch`: the glove palm at least half an arm ahead of the
 *   chest; the glove is given at the crouched catcher's knee-to-chest height
 *   (a shank and half a thigh above the floor), left of the midline by a
 *   quarter of the shoulder width, an arm ahead of the standing pelvis;
 * - `baseball-groundBall`: the glove palm within 10 cm of the floor.
 * - `baseball-battingStance`: both feet at the addressed width while the hands
 *   share the authored stance.
 * Parameter bodies: The bodies; `m-average` when absent.
 * Returns: The cases.
 */
export function* baseballCases(
  bodies: readonly string[] = ["m-average"],
): Iterable<IMotionCaptureCase> {
  const out: IMotionCaptureCase[] = [];
  const kinds = [
    "catcherCrouch",
    "groundBall",
    "battingStance",
  ] as const satisfies readonly IAutoMovieMotionHumanBaseball.Kind[];
  for (const id of bodies) {
    const suffix: string = bodies.length === 1 ? "" : `-${id}`;
    const man: humanPolygonMan.IPolygonMan = MotionBodies.population(id);
    const body: IAutoMovieMotionHumanBody = AutoMovieMotionHumanBody.create(
      man.body.skeleton,
      man.body.profile,
    );
    const m = body.measure;
    for (const kind of kinds) {
      const name: string = `baseball-${kind}${suffix}`;
      let performance: IAutoMovieMotionHumanPerformance.IView;

      // Process boundary: a case that throws is reported as that case's refusal, and the remaining cases still run.
      try {
        performance = requireCapturePerformance({
          seed: "baseball",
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
            name: "baseball",
            template: TEMPLATE,
            params:
              kind === "catcherCrouch"
                ? {
                    kind,
                    hold: HOLD,
                    // From the pelvis's rest place over the rig origin.
                    glove: {
                      x: m.shoulderHalfWidth / 2,
                      y: m.shank + m.thigh / 2 - body.rest[AutoMovieEngineBoneIndex.hips]!.y,
                      z: m.upperArm + m.forearm,
                    },
                  }
                : kind === "battingStance" ? battingSetup(body) : { kind, hold: HOLD },
          }).node,
        });
      } catch (error) {
        out.push(FamilyCaseKit.refused(name, error));
        continue;
      }
      const ready: number = TouchVerdicts.event(performance, "a", "ready");
      const relax: number = TouchVerdicts.event(performance, "a", "relax");
      const mid: number = (ready + relax) / 2;
      const bones = performance.bones("a")(mid);
      function at(bone: AutoMovieHumanoidBone): IAutoMovieVector3 {
        return bones[AutoMovieEngineBoneIndex[bone]]!.worldPosition;
      }
      const palm = { surface: "palm", shape: "flat" } as const;
      const gloveAt: ReturnType<typeof prepareHumanTouchEffectorPoint> =
        prepareHumanTouchEffectorPoint(body, "left", palm);
      const off = everydayVerdicts.grounded(performance, "a", body);
      const verdicts: IMotionCaptureCase.IVerdict[] = [
        ...everydayVerdicts.standard(performance, "a", body),
        {
          ...everydayVerdicts.within(
            "planted foot off the floor",
            off.value,
            0.005,
            "mm",
          ),
          detail: `${(off.value * 1000).toFixed(1)} mm (limit 5.0 mm), worst in ${off.where}`,
        },
      ];
      switch (kind) {
        case "catcherCrouch": {
          const glove: IAutoMovieVector3 = gloveAt(bones);
          const ahead: number = glove.z - at("chest").z;
          verdicts.push({
            name: "glove half an arm ahead of the chest",
            passed: ahead >= 0.5 * (m.upperArm + m.forearm),
            detail: `${(ahead * 1000).toFixed(1)} mm`,
          });
          break;
        }
        case "groundBall": {
          const glove: IAutoMovieVector3 = gloveAt(bones);
          // Above the floor and within 100 mm of it: a palm under the floor
          // is not near it.
          verdicts.push({
            name: "glove palm above the floor",
            passed: glove.y >= 0 && glove.y <= 0.1,
            detail: `${(glove.y * 1000).toFixed(1)} mm (0 to 100.0 mm)`,
          });
          break;
        }
        case "battingStance": {
          const feet = AutoMovieEngineVector3.distance(at("leftFoot"), at("rightFoot"));
          const hands = AutoMovieEngineVector3.distance(at("leftHand"), at("rightHand"));
          verdicts.push({
            name: "feet placed across the batting stance",
            passed: feet >= 2 * m.shoulderHalfWidth,
            detail: `${(1000 * feet).toFixed(1)} mm between feet`,
          });
          verdicts.push(everydayVerdicts.within(
            "both hands on the rehearsed bat line", hands, 1.5 * m.hand, "mm",
          ));
          break;
        }
      }
      out.push({
        name,
        times: TouchVerdicts.times(performance.end, 0.1, [
          [ready, "ready"],
          [relax, "relax"],
        ]),
        performers: [TouchVerdicts.figure(performance, "a", man)],
        verdicts,
      });
    }
    // Release this body's performances before the next body is built.
    yield* out.splice(0);
  }
  yield* out;
}

/** Set the body and grip targets of the rehearsed stance. */
function battingSetup(body: IAutoMovieMotionHumanBody): IAutoMovieMotionHumanBaseball.IParams {
  const m = body.measure;
  const mark = (x: number, y: number, z: number): IAutoMovieMotionFrameTarget => ({
    type: "world",
    transform: { position: { x, y, z }, rotation: { x: 0, y: 0, z: 0, w: 1 } },
  });
  const width = 1.15 * m.shoulderHalfWidth;
  const shoulderHeight = body.rest[AutoMovieEngineBoneIndex.rightUpperArm]!.y;
  const hand = (radius: number): IAutoMovieMotionFrameTarget =>
    mark(-m.shoulderHalfWidth, shoulderHeight + radius, 0.12 * m.stature);
  return {
    kind: "battingStance", hold: HOLD,
    address: {
      feet: { left: mark(width, 0, 0), right: mark(-width, 0, 0) },
      hands: { left: hand(-0.35 * m.hand), right: hand(0.35 * m.hand) },
      step: [0.3, 0.65], recovery: 0.35,
    },
  };
}
