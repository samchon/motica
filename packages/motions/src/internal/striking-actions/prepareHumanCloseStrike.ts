import { readHumanPersonFrameTarget } from "../reference-frames/readHumanPersonFrameTarget";
import { withContactWarnings } from "../partner-contact/withContactWarnings";
import type {
  AutoMovieHumanSide,
  IAutoMovieMotionFrameTarget,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanCloseStrike,
  IAutoMovieMotionHumanGuard,
  IAutoMovieMotionHumanPhases,
} from "@automovie/interface";

import {
  AutoMovieMotionHumanAuthoring,
} from "../../authoring/AutoMovieMotionHumanAuthoring";
import {
  AutoMovieMotionHumanBase,
} from "../../authoring/AutoMovieMotionHumanBase";
import { defineHumanCuts } from "../action-cuts/defineHumanCuts";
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
import { CLOSE_TURN } from "./prepare-human-close-strike/CLOSE_TURN";
import { humanValidationFailure } from "../human-refusal-diagnostics/humanValidationFailure";

/** Prepares the selected close-range staged action and recovery. */
export function prepareHumanCloseStrike(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanCloseStrike.IParams>,
): ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> {
  const p: IAutoMovieMotionHumanCloseStrike.IParams = context.params;
  if (p.feint !== undefined && (p.feint <= 0 || p.feint >= 1))
    return humanValidationFailure(context, [{
      kind: "parameter",
      axis: "feint",
      value: p.feint,
      feasible: { kind: "range", minimum: 0, maximum: 1, unit: "", open: "both" },
      reason: `a feint shows ${p.feint} of the delivery`,
      fix: "give a feint share between 0 and 1",
    }]);
  if (p.at.kind === "none")
    return humanValidationFailure(context, [{
      kind: "parameter",
      axis: "at",
      value: p.at.kind,
      reason: "a close strike lands on something within the forearm's length",
      fix: "aim the strike at a person, a prop or a point",
    }]);
  const stance: IAutoMovieMotionHumanGuard.IStance = AutoMovieMotionHumanGuard.stance(
    context,
  );
  const side: AutoMovieHumanSide = p.arm === "lead" ? stance.lead : stance.rear;
  const spinning: boolean =
    p.technique === "spinningElbow" || p.technique === "spinningBackfist";
  const resolved: ReturnType<typeof AutoMovieMotionHumanFrame.of> = AutoMovieMotionHumanFrame.of(
    context,
    {
      target: p.at,
      facing: "entry",
    },
  );
  if (!resolved.success) return resolved;
  const target: IAutoMovieMotionFrameTarget = resolved.value;
  const delivery: number = AutoMovieMotionHumanVariation.quantity(context, {
    range: STRIKING_RANGES.punchDelivery,
  }).value;
  const recovery: number = AutoMovieMotionHumanVariation.quantity(context, {
    range: STRIKING_RANGES.punchRecovery,
  }).value;
  const [turning, take, drive] = AutoMovieMotionHumanPhases.partition(
    delivery,
    spinning ? [4 / 3, 0, 2 / 3] : [0, 0.5, 0.5],
  );
  const [impact, hold] = AutoMovieMotionHumanPhases.partition(
    recovery,
    [0.4, 0.6],
  );
  const clock: ReturnType<typeof AutoMovieMotionHumanPhases.sequenceResult<"turn" | "take" | "drive" | "impact" | "hold" | "start" | "end" | "launch" | "recovered", "launch" | "recovered">> =
    AutoMovieMotionHumanPhases.sequenceResult(context, {
    ...(p.manner === undefined ? {} : { manner: p.manner }),
    phases: [
      { name: "turn", length: turning, event: false },
      { name: "take", length: take, event: false },
      { name: "drive", length: drive, event: false },
      { name: "impact", length: impact },
      { name: "hold", length: hold, event: false },
    ],
    names: { start: "launch", end: "recovered" },
  });
  if (!clock.success) return withContactWarnings(clock, resolved);
  const phases: IAutoMovieMotionHumanPhases<"turn" | "take" | "drive" | "impact" | "hold" | "start" | "end" | "launch" | "recovered"> = clock.value;
  const turn: number = AutoMovieMotionHumanGuard.yaw(
    CLOSE_TURN[p.technique][p.arm === "lead" ? "lead" : "rear"],
    stance.rear,
  );
  return withContactWarnings(AutoMovieMotionHumanAuthoring.prepareResult(context, {
    interrupts: defineHumanCuts({
      rows: [
        { target: "closeStrike", window: { start: "impact", end: 1 }, blend: 0.12 },
        { target: "punch", window: { start: "impact", end: 1 }, blend: 0.12 },
        { target: "defend", window: { start: "impact", end: 1 }, blend: 0.1 },
      ],
    }),
    family: "closeStrike",
    phases,
    base: AutoMovieMotionHumanBase.entered(context, { phases }),
    parts: [
      ...(p.technique === "headbutt"
        ? [
            AutoMovieMotionHumanWeapon.strike(context, {
              phases,
              effector: { type: "head", point: "forehead" },
              target,
              outcome:
                p.feint !== undefined ? { type: "feint", share: p.feint } : { type: "land" },
              start: "drive",
              time: "impact",
              end: "end",
            }),
            ...(p.at.kind === "person"
              ? [
                  AutoMovieMotionHumanReach.arm(context, {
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
                        end: "hold",
                      },
                    ],
                    start: "start",
                    back: "end",
                  }),
                  AutoMovieMotionHumanReach.arm(context, {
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
                        end: "hold",
                      },
                    ],
                    start: "start",
                    back: "end",
                  }),
                ]
              : []),
          ]
        : [
            AutoMovieMotionHumanGuard.hold(context, {
              phases,
              start: "start",
              end: "end",
              lead: stance.lead,
              sides: [side === "left" ? "right" : "left"],
            }),
            AutoMovieMotionHumanWeapon.strike(context, {
              phases,
              limb: `${side}Arm`,
              effector:
                p.technique === "spinningBackfist"
                  ? { type: "hand", side, surface: "handBack" }
                  : { type: "elbow", side },
              target,
              outcome:
                p.feint !== undefined
                  ? { type: "feint", share: p.feint }
                  : p.at.kind === "person"
                    ? { type: "stop" }
                    : { type: "land" },
              peak: STRIKING_RANGES.punchPeak,
              start: spinning ? "drive" : "start",
              time: "impact",
              end: "end",
              bend:
                p.technique === "spinningBackfist"
                  ? { type: "strain" }
                  : { type: "preset", preset: "folded" },
            }),
          ]),
      ...(spinning
        ? [
            AutoMovieMotionHumanGuard.hold(context, {
              phases,
              start: "start",
              end: "drive",
              lead: stance.lead,
              sides: [side],
            }),
            AutoMovieMotionHumanStep.shuffle(context, {
              phases,
              travel: { x: 0, y: 0, z: 0 },
              pivot: stance.lead,
              turn: AutoMovieMotionHumanGuard.yaw(0, stance.lead, 1),
              start: "start",
              end: "impact",
            }),
          ]
        : []),
      ...(turn === 0
        ? []
        : [
            AutoMovieMotionHumanTrunk.turn(context, {
              phases,
              by: { type: "yaw", degrees: turn },
              start: "start",
              end: "end",
              // The rise is the window's rest before the fall, so the ramps meet
              // at the impact and fill the window exactly.
              rise:
                AutoMovieMotionHumanPhases.span(phases, "start", "end") -
                AutoMovieMotionHumanPhases.span(phases, "impact", "end"),
              fall: AutoMovieMotionHumanPhases.span(phases, "impact", "end"),
            }),
          ]),
    ],
    decisive: "impact",
  }), resolved, clock);
}
