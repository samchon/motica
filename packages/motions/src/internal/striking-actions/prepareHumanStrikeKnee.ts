import { readHumanPersonFrameTarget } from "../reference-frames/readHumanPersonFrameTarget";
import { withContactWarnings } from "../partner-contact/withContactWarnings";
import type {
  AutoMovieHumanSide,
  IAutoMovieMotionFrameTarget,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanGuard,
  IAutoMovieMotionHumanKnee,
  IAutoMovieMotionHumanPhases,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionHumanVariation,
  IAutoMovieVector3,
} from "@automovie/interface";

import {
  AutoMovieMotionHumanAuthoring,
} from "../../authoring/AutoMovieMotionHumanAuthoring";
import {
  AutoMovieMotionHumanBase,
} from "../../authoring/AutoMovieMotionHumanBase";
import { defineHumanCuts } from "../action-cuts/defineHumanCuts";
import {
  AutoMovieMotionHumanDefaults,
} from "../../authoring/AutoMovieMotionHumanDefaults";
import {
  AutoMovieMotionHumanFrame,
} from "../../authoring/AutoMovieMotionHumanFrame";
import {
  AutoMovieMotionHumanGuard,
} from "../../authoring/AutoMovieMotionHumanGuard";
import {
  AutoMovieMotionHumanPhases,
} from "../../authoring/AutoMovieMotionHumanPhases";
import {
  AutoMovieMotionHumanReach,
} from "../../authoring/AutoMovieMotionHumanReach";
import {
  AutoMovieMotionHumanStep,
} from "../../authoring/AutoMovieMotionHumanStep";
import {
  AutoMovieMotionHumanTrunk,
} from "../../authoring/AutoMovieMotionHumanTrunk";
import {
  AutoMovieMotionHumanVariation,
} from "../../authoring/AutoMovieMotionHumanVariation";
import {
  AutoMovieMotionHumanWeapon,
} from "../../authoring/AutoMovieMotionHumanWeapon";
import { STRIKING_RANGES } from "./STRIKING_RANGES";
import {
  KNEE_DELIVERY_SHARE,
} from "./prepare-human-strike-knee/KNEE_DELIVERY_SHARE";
import { humanValidationFailure } from "../human-refusal-diagnostics/humanValidationFailure";

/** Prepares a staged knee action against the admitted target. */
export function prepareHumanStrikeKnee(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanKnee.IParams>,
): ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> {
  const p: IAutoMovieMotionHumanKnee.IParams = context.params;
  if (p.at.kind === "none")
    return humanValidationFailure(context, [{
      kind: "parameter",
      axis: "at",
      value: p.at.kind,
      reason: "a knee strike lands on something within the thigh's reach",
      fix: "aim the knee at a person, a prop or a point",
    }]);
  const stance: IAutoMovieMotionHumanGuard.IStance = AutoMovieMotionHumanGuard.stance(
    context,
  );
  const side: AutoMovieHumanSide = p.leg === "lead" ? stance.lead : stance.rear;
  const resolved: ReturnType<typeof AutoMovieMotionHumanFrame.of> = AutoMovieMotionHumanFrame.of(
    context,
    {
      target: p.at,
      facing: "entry",
    },
  );
  if (!resolved.success) return resolved;
  const target: IAutoMovieMotionFrameTarget = resolved.value;
  const kick: IAutoMovieMotionHumanVariation.IQuantified =
    AutoMovieMotionHumanVariation.quantity(context, {
      range: STRIKING_RANGES.kickDelivery,
    });
  const [delivery] = AutoMovieMotionHumanPhases.partition(kick.value, [
    KNEE_DELIVERY_SHARE,
  ]);
  const [lift, drive] = AutoMovieMotionHumanPhases.partition(
    delivery,
    [0.6, 0.4],
  );
  const clock: ReturnType<typeof AutoMovieMotionHumanPhases.sequenceResult<"lift" | "drive" | "impact" | "start" | "end" | "launch" | "recovered", "launch" | "recovered">> =
    AutoMovieMotionHumanPhases.sequenceResult(context, {
    ...(p.manner === undefined ? {} : { manner: p.manner }),
    phases: [
      { name: "lift", length: lift, event: false },
      { name: "drive", length: drive, event: false },
      {
        name: "impact",
        length: { type: "range", range: STRIKING_RANGES.kickRecoil },
      },
    ],
    names: { start: "launch", end: "recovered" },
  });
  if (!clock.success) return withContactWarnings(clock, resolved);
  const phases: IAutoMovieMotionHumanPhases<"lift" | "drive" | "impact" | "start" | "end" | "launch" | "recovered"> = clock.value;
  // The knee lies a thigh's length from its hip: from beyond that the stance
  // steps in by what the thigh lacks before the knee drives, as a stepping
  // punch does by what the arm lacks, and from nearer it steps back. The foot
  // farther along the travel moves first: the lead stepping in, the rear
  // stepping back.
  const advance: ReturnType<typeof AutoMovieMotionHumanGuard.advance> | undefined = AutoMovieMotionHumanGuard.advance(context, {
    side,
    effector: { type: "knee", side },
    target,
  });
  if (advance?.success === false) return withContactWarnings(advance, resolved, clock);
  const travel: IAutoMovieVector3 = advance?.value ?? { x: 0, y: 0, z: 0 };
  const steps: boolean = travel.x !== 0 || travel.z !== 0;
  const base: IAutoMovieMotionHumanPreparedPart = AutoMovieMotionHumanBase.entered(
    context,
    { phases },
  );
  const step: ReturnType<typeof AutoMovieMotionHumanStep.shuffle> | undefined = steps
    ? AutoMovieMotionHumanStep.shuffle(context, {
        phases, travel, start: "start", end: "drive",
      })
    : undefined;
  if (step?.success === false)
    return withContactWarnings(AutoMovieMotionHumanAuthoring.prepareResult(context, { phases, base, parts: [step] }), resolved, clock, advance);
  const body: readonly IAutoMovieMotionHumanPreparedPart[] = step === undefined ? [] : [step.value];
  // The step closes at most a stance length; the hips drive in over the lead
  // foot by what the knee still lacks at the contact on the stepped body,
  // and the contact's tolerance, as the trunk leans back from the target.
  const measured: ReturnType<ReturnType<typeof AutoMovieMotionHumanReach.prepareMeasure>> = AutoMovieMotionHumanReach.prepareMeasure(
    AutoMovieMotionHumanAuthoring.over(context, [base, ...body]),
    { limb: `${side}Leg`, side, target, effector: { type: "knee", side } },
  )(phases.time("impact"));
  if (!measured.success) return withContactWarnings(AutoMovieMotionHumanAuthoring.prepareResult(context, {
    phases, base, parts: [...(step === undefined ? [] : [step]), measured],
  }), resolved, clock, advance);
  const lacking: number = -measured.value.slack;
  const thrust: number =
    lacking > 0
      ? lacking +
        AutoMovieMotionHumanDefaults.number(context, { key: "contact.point" }).value
      : 0;
  const lean: ReturnType<typeof AutoMovieMotionHumanTrunk.lean<string>> = AutoMovieMotionHumanTrunk.lean(
    context,
    {
      phases,
      toward: { type: "target", target, away: true },
      angle: 10,
      ...(thrust > 0 ? { shift: -thrust } : {}),
      start: "start",
      end: "end",
      // The rise is the window's rest before the fall, so the ramps meet
      // at the impact and fill the window exactly.
      rise:
        AutoMovieMotionHumanPhases.span(phases, "start", "end") -
        AutoMovieMotionHumanPhases.span(phases, "impact", "end"),
      fall: AutoMovieMotionHumanPhases.span(phases, "impact", "end"),
    },
  );
  if (!lean.success) return withContactWarnings(AutoMovieMotionHumanAuthoring.prepareResult(context, { phases, base, parts: [...(step === undefined ? [] : [step]), lean] }), resolved, clock, advance, measured);
  const over: IAutoMovieMotionHumanActionContext =
    AutoMovieMotionHumanAuthoring.over(context, [base, ...body, lean.value]);
  return withContactWarnings(AutoMovieMotionHumanAuthoring.prepareResult(context, {
    // The knee recoils while the opponent's next strike is read: a defence
    // takes over from the impact.
    interrupts: defineHumanCuts({
      rows: [{ target: "defend", window: { start: "impact", end: 1 }, blend: 0.1 }],
    }),
    family: "knee",
    // The delivery draw shapes the lift and drive lengths; report it with
    // the recoil draw the impact phase already tracks.
    phases: { ...phases, uses: [kick.use, ...(phases.uses ?? [])] },
    base,
    parts: [
      ...(step === undefined ? [] : [step]),
      lean,
      AutoMovieMotionHumanWeapon.strike(over, {
        phases,
        limb: `${side}Leg`,
        effector: { type: "knee", side },
        target,
        outcome: p.at.kind === "person" ? { type: "stop" } : { type: "land" },
        peak: STRIKING_RANGES.kneePeak,
        start: "start",
        time: "impact",
        end: "end",
      }),
      ...(p.at.kind === "person"
        ? [
            AutoMovieMotionHumanReach.arm(over, {
              phases,
              side: "left",
              stages: [
                {
                  type: "goal",
                  goal: {
                    effector: { type: "hand", side: "left", surface: "palm" },
                    target: readHumanPersonFrameTarget({ kind: "person", subject: p.at.subject, region: "neckRight" }),
                    align: "contact",
                    track: "live",
                  },
                  start: "drive",
                  end: "impact",
                },
              ],
              start: "start",
              back: "end",
            }),
            AutoMovieMotionHumanReach.arm(over, {
              phases,
              side: "right",
              stages: [
                {
                  type: "goal",
                  goal: {
                    effector: { type: "hand", side: "right", surface: "palm" },
                    target: readHumanPersonFrameTarget({ kind: "person", subject: p.at.subject, region: "neckLeft" }),
                    align: "contact",
                    track: "live",
                  },
                  start: "drive",
                  end: "impact",
                },
              ],
              start: "start",
              back: "end",
            }),
          ]
        : [
            AutoMovieMotionHumanGuard.hold(over, {
              phases,
              start: "start",
              end: "end",
              lead: stance.lead,
            }),
          ]),
    ],
    decisive: "impact",
  }), resolved, clock, advance, measured);
}
