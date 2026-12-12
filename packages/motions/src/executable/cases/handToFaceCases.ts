import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieJointPose,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanHandToFaceRows,
  IAutoMovieMotionHumanPerformance,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieMotionHumanBody } from "../../body/AutoMovieMotionHumanBody";
import { AutoMovieMotionHumanChain } from "../../chain/AutoMovieMotionHumanChain";
import { AutoMovieMotionHumanFace } from "../../everyday/AutoMovieMotionHumanFace";
import { ROWS as HAND_TO_FACE_ROWS } from "../../internal/held-prop/hand-to-face/ROWS";
import { HUMAN_TOUCH_FORM_FORMS } from "../../internal/touch-placement/HUMAN_TOUCH_FORM_FORMS";
import { prepareHumanTouchEffectorAxis } from "../../internal/touch-placement/prepareHumanTouchEffectorAxis";
import { prepareHumanTouchEffectorPad } from "../../internal/touch-placement/prepareHumanTouchEffectorPad";
import { prepareHumanTouchEffectorPoint } from "../../internal/touch-placement/prepareHumanTouchEffectorPoint";
import { requireCapturePerformance } from "./internal/requireCapturePerformance";
import type { IMotionCaptureCase } from "../internal/IMotionCaptureCase";
import { MotionBodies } from "../internal/MotionBodies";
import type { humanPolygonMan } from "../internal/humanPolygonMan";
import { FamilyCaseKit } from "./FamilyCaseKit";
import { TouchVerdicts } from "./TouchVerdicts";
import { everydayVerdicts } from "./internal/everydayVerdicts";

/*
 * Capture cases of the hand-to-face tasks on the polygon man, one per task,
 * standing from quiet standing with the right hand.
 *
 * Every case reports foot slip at most 5 mm and no range-of-motion overshoot
 * (`everydayVerdicts.standard`), and the acting forearm never deeper than 10 mm
 * into the rest of the body (decision 11). Beyond that:
 *
 * - A task that holds still at the face (drink, sip, eat, bite, phone): the
 *   tool's tip within 15 mm of its region from the arrival to the leave, the
 *   issue's acceptance for the rim at the mouth;
 * - A task that strokes at the face (brushing, combing, washing, wiping): the tip
 *   within 10 mm of the region's surface along its normal over the strokes;
 * - Drinking: the cup's axis (the fist's grasp axis) within 10 degrees of
 *   vertical at `atMouth` (the level container of Mayer and Krechetnikov 2012
 *   before a sip tilts it);
 * - Reading: the sheet between 17.5 and 58 cm from the eyes (Bababekova et al.
 *   2011's range for text) and the neck's and head's flexion from the upright
 *   entry between 33 and 45 degrees at `atSheet` (Lee et al. 2015).
 * Parameter bodies: The bodies; `m-average` when absent.
 * Returns: The cases.
 */
export function* handToFaceCases(
  bodies: readonly string[] = ["m-average"],
): Iterable<IMotionCaptureCase> {
  const out: IMotionCaptureCase[] = [];
  for (const id of bodies) {
    const man: humanPolygonMan.IPolygonMan = MotionBodies.population(id);
    const body: IAutoMovieMotionHumanBody = AutoMovieMotionHumanBody.create(
      man.body.skeleton,
      man.body.profile,
    );
    const suffix: string = bodies.length === 1 ? "" : `-${id}`;
    for (const task of Object.keys(
      HAND_TO_FACE_ROWS,
    ) as IAutoMovieMotionHumanHandToFaceRows.Task[]) {
      const row: IAutoMovieMotionHumanHandToFaceRows.IRow =
        HAND_TO_FACE_ROWS[task];
      let performance: IAutoMovieMotionHumanPerformance.IView;

      // Process boundary: a case that throws is reported as that case's refusal, and the remaining cases still run.
      try {
        performance = perform(
          body,
          AutoMovieMotionHumanChain.subject("a").play({
            name: "handToFace",
            params: { kind: task, hand: "right" },
            template: AutoMovieMotionHumanFace.handToFace,
          }),
        );
      } catch (error) {
        out.push(FamilyCaseKit.refused(`hand-face-${task}${suffix}`, error));
        continue;
      }
      const ready: number = TouchVerdicts.event(performance, "a", "ready");
      const strokeEnd: number = TouchVerdicts.event(
        performance,
        "a",
        "strokeEnd",
      );
      const relax: number = TouchVerdicts.event(performance, "a", "relax");
      const window: number[] = [];
      for (let t: number = ready; t <= relax + 1e-9; t += 1 / 24)
        window.push(t);
      const verdicts: IMotionCaptureCase.IVerdict[] = [
        ...everydayVerdicts.standard(performance, "a", body),
      ];
      const entered = TouchVerdicts.entry(
        performance,
        "a",
        body,
        "right",
        { subject: "a", body },
        0,
        performance.end,
      );
      verdicts.push({
        name: "right forearm inside the body",
        passed: entered.gap >= -0.01,
        detail: `${(entered.gap * 1000).toFixed(1)} mm at ${entered.time.toFixed(2)} s (limit -10.0 mm)`,
      });

      if (row.region !== null) {
        const region: TouchVerdicts.IRegion = {
          subject: "a",
          body,
          region: row.region,
        };
        const standoff: number = prepareHumanTouchEffectorPad(
          body,
          "right",
        )(row.effector);
        if (HUMAN_TOUCH_FORM_FORMS[row.kind].travel === 0)
          verdicts.push(
            TouchVerdicts.within(
              `tip on the ${row.region} from arrival to leave`,
              TouchVerdicts.prepareMiss(
                performance,
                "a",
                body,
                "right",
                row.effector,
                region,
                standoff,
              ),
              window,
              0.015,
            ),
          );
        else {
          const offAt: ReturnType<typeof TouchVerdicts.prepareOff> =
            TouchVerdicts.prepareOff(
              performance,
              "a",
              body,
              "right",
              row.effector,
              region,
              standoff,
            );
          verdicts.push(
            TouchVerdicts.within(
              `tip on the ${row.region}'s surface over the strokes`,
              (t: number): number => Math.abs(offAt(t)),
              window,
              0.01,
            ),
          );
        }
      }
      if (task === "drink") {
        const at: number = TouchVerdicts.event(performance, "a", "atMouth");
        const hand = performance.bones("a")(at)[
          AutoMovieEngineBoneIndex.rightHand
        ]!;
        // The cup's axis is the axis of the cylinder the fist holds.
        const cup: IAutoMovieVector3 = AutoMovieEngineVector3.normalize(
          AutoMovieEngineQuaternion.rotateVector(
            hand.worldRotation,
            prepareHumanTouchEffectorAxis("right")("grasp"),
          ),
        );
        const tilt: number = (Math.acos(Math.min(1, cup.y)) * 180) / Math.PI;
        verdicts.push(
          everydayVerdicts.within(
            "cup axis off vertical at atMouth",
            tilt,
            10,
            "deg",
          ),
        );
      }
      if (task === "read") {
        const at: number = TouchVerdicts.event(performance, "a", "atSheet");
        const bones = performance.bones("a")(at);
        const eyes: IAutoMovieVector3 = AutoMovieEngineVector3.scale(
          AutoMovieEngineVector3.add(
            bones[AutoMovieEngineBoneIndex.leftEye]!.worldPosition,
            bones[AutoMovieEngineBoneIndex.rightEye]!.worldPosition,
          ),
          0.5,
        );
        const sheet: IAutoMovieVector3 = prepareHumanTouchEffectorPoint(
          body,
          "right",
          row.effector,
        )(bones);
        const distance: number = AutoMovieEngineVector3.length(
          AutoMovieEngineVector3.subtract(sheet, eyes),
        );
        verdicts.push({
          name: "sheet 17.5 to 58 cm from the eyes at atSheet",
          passed: distance >= 0.175 && distance <= 0.58,
          detail: `${(distance * 100).toFixed(1)} cm`,
        });
        // Lee et al. measure the flexion from the upright stance, which is
        // the entry here.
        let flexion: number = 0;
        const poseOf: ReturnType<typeof performance.pose> =
          performance.pose("a");
        for (const [t, sign] of [
          [at, 1],
          [0, -1],
        ] as const)
          for (const joint of poseOf(t).joints as IAutoMovieJointPose[])
            if (joint.bone === "neck" || joint.bone === "head")
              flexion += sign * (joint.flexion ?? 0);
        verdicts.push({
          name: "neck and head flexion 33 to 45 deg at atSheet",
          passed: flexion >= 33 && flexion <= 45,
          detail: `${flexion.toFixed(1)} deg`,
        });
      }
      out.push({
        name: `hand-face-${task}${suffix}`,
        times: TouchVerdicts.times(performance.end, 0.1, [
          [ready, row.at],
          [strokeEnd, "taskEnd"],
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

/*
 * A performance of one polygon man standing at the origin heading +Z.
 */
function perform(
  body: IAutoMovieMotionHumanBody,
  chain: AutoMovieMotionHumanChain,
): IAutoMovieMotionHumanPerformance.IView {
  return requireCapturePerformance({
    seed: "hand-face",
    performers: [
      {
        subject: "a",
        body,
        at: { x: 0, y: 0, z: 0 },
        yaw: 0,
        proficiency: { type: "level", level: "trained" as const },
      },
    ],
    composition: chain.node,
  });
}
