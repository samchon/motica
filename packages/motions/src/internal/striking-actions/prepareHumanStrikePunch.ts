import { withContactWarnings } from "../partner-contact/withContactWarnings";
import type {
  AutoMovieHumanSide,
  IAutoMovieHumanoidSurfaces,
  IAutoMovieMotionFrameTarget,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanAuthoring,
  IAutoMovieMotionHumanEffector,
  IAutoMovieMotionHumanGuard,
  IAutoMovieMotionHumanPhases,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionHumanPunch,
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
  AutoMovieMotionHumanFoot,
} from "../../authoring/AutoMovieMotionHumanFoot";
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
  AutoMovieMotionHumanPose,
} from "../../authoring/AutoMovieMotionHumanPose";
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
import { HUMAN_PLACEMENT_BASIS, type IHumanPlacementBasisContext } from "../frame-composition/humanPlacementBasis";
import { STRIKING_DISCIPLINE } from "./STRIKING_DISCIPLINE";
import { STRIKING_MISS } from "./STRIKING_MISS";
import { STRIKING_RANGES } from "./STRIKING_RANGES";
import { STRIKING_STANCE } from "./STRIKING_STANCE";
import { PUNCH_GUARD_DROP } from "./prepare-human-strike-punch/PUNCH_GUARD_DROP";
import { PUNCH_HOOK_FLEXION } from "./prepare-human-strike-punch/PUNCH_HOOK_FLEXION";
import { PUNCH_TURN } from "./prepare-human-strike-punch/PUNCH_TURN";
import { readStrikeParams } from "./readStrikeParams";
import { isHumanMotionAbort, type IHumanMotionAbortFinding } from "../human-refusal-diagnostics/humanMotionAbort";

import { humanValidationFailure } from "../human-refusal-diagnostics/humanValidationFailure";
import { toHumanMotionError } from "../human-refusal-diagnostics/toHumanMotionError";

/** Prepares a staged punch with its placement and recovery. */
export function prepareHumanStrikePunch(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanPunch.IParams>,
): ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> {
  const p: IAutoMovieMotionHumanPunch.IParams = context.params;
  if (p.feint !== undefined && (p.feint <= 0 || p.feint >= 1))
    return humanValidationFailure(context, [{
      kind: "parameter",
      axis: "feint",
      value: p.feint,
      feasible: { kind: "range", minimum: 0, maximum: 1, unit: "", open: "both" },
      reason: `a feint shows ${p.feint} of the delivery`,
      fix: "give a feint share between 0 and 1",
    }]);
  const stance: IAutoMovieMotionHumanGuard.IStance = AutoMovieMotionHumanGuard.stance(
    context,
  );
  const hand: IAutoMovieMotionHumanPunch.Hand =
    p.hand ?? (p.technique === "uppercut" ? "rear" : "lead");
  const side: AutoMovieHumanSide = stance[hand];
  const effector: IAutoMovieMotionHumanEffector = {
    type: "hand",
    side,
    surface:
      p.technique === "palmHeel"
        ? "palm"
        : p.technique === "backfist"
          ? "handBack"
          : "fist",
  };
  // The manner's aim spread: where this repeat aims within the struck
  // person's region, the owner's seeded strike offset across the region,
  // bounded by its radius, spread by the manner's variation and read at its
  // aim skill. The limb's own endpoint scatter is the strike's
  // (`Weapon.strike`), so none is joined here. An authored aim replaces it.
  const scattered: ReturnType<typeof AutoMovieMotionHumanVariation.strike> | undefined =
    p.at.kind === "person" &&
    typeof p.accuracy !== "object" &&
    (p.manner?.variation ?? 0) > 0
      ? AutoMovieMotionHumanVariation.strike(context, {
          key: "point",
          radius:
            context.performer(p.at.subject).body.surfaces.regions[p.at.region]
              .radius ?? 0,
          scatter: 0,
          manner: {
            variation: p.manner!.variation!,
            ...(p.manner!.aimSkill === undefined
              ? {}
              : { consistency: p.manner!.aimSkill }),
          },
        })
      : undefined;
  if (scattered?.success === false) return scattered;
  const spread: IAutoMovieMotionHumanVariation.ITangent | undefined = scattered?.value;
  // The spread is laid around the author's own point on the region, its
  // `tangent`, as one point on the body's curved surface: the point the
  // struck region's audit reads (`prepareStrikingRegion`).
  const aimed: IAutoMovieHumanoidSurfaces.ITangent | undefined =
    p.at.kind !== "person"
      ? undefined
      : spread === undefined
        ? p.at.tangent
        : {
            up: (p.at.tangent?.up ?? 0) + spread.up,
            out: (p.at.tangent?.out ?? 0) + spread.out,
          };
  const resolved: ReturnType<typeof AutoMovieMotionHumanFrame.of> =
    p.at.kind === "none"
      ? { success: true, value: AutoMovieMotionHumanGuard.opponent(context, { at: p.at, limb: "arm" }) }
      : AutoMovieMotionHumanFrame.of(context, {
          target:
            p.at.kind === "person" && aimed !== undefined
              ? { ...p.at, tangent: aimed }
              : p.at,
          facing: "entry",
        });
  if (!resolved.success) return withContactWarnings(resolved, scattered);
  const target: IAutoMovieMotionFrameTarget = resolved.value;
  // The interrupted strike as it was prepared: a row reads its own hand.
  const before: Partial<IAutoMovieMotionHumanPunch.IParams> | undefined =
    context.entry.from === undefined
      ? undefined
      : readStrikeParams(context.entry.from);
  const duration: ReturnType<typeof AutoMovieMotionHumanGuard.delivery> = AutoMovieMotionHumanGuard.delivery(context, {
    family: "punch",
    contact: "impact",
    side,
    target,
    same:
      hand ===
      (before?.hand ?? (before?.technique === "uppercut" ? "rear" : "lead")),
    lone: STRIKING_RANGES.punchDelivery,
    intervals: {
      same: STRIKING_RANGES.punchSame,
      alternating: STRIKING_RANGES.punchAlternating,
    },
    least: 0.12,
  });
  if (!duration.success) return withContactWarnings(duration, scattered, resolved);
  const delivery: number = duration.value;
  const recovery: number = AutoMovieMotionHumanVariation.quantity(context, {
    range: STRIKING_RANGES.punchRecovery,
  }).value;
  const [drive] = AutoMovieMotionHumanPhases.partition(delivery, [0.5]);
  const [back] = AutoMovieMotionHumanPhases.partition(recovery, [0.5]);
  const clock: ReturnType<typeof AutoMovieMotionHumanPhases.sequenceResult<"deliver" | "drive" | "impact" | "return" | "start" | "end" | "launch" | "recovered", "launch" | "recovered">> =
    AutoMovieMotionHumanPhases.sequenceResult(context, {
    phases: [
      { name: "deliver", length: drive, event: false },
      { name: "drive", length: drive, event: false },
      { name: "impact", length: back },
      { name: "return", length: back, event: false },
    ],
    names: { start: "launch", end: "recovered" },
  });
  if (!clock.success) return withContactWarnings(clock, scattered, resolved, duration);
  const phases: IAutoMovieMotionHumanPhases<"deliver" | "drive" | "impact" | "return" | "start" | "end" | "launch" | "recovered"> = clock.value;
  const advance: ReturnType<typeof AutoMovieMotionHumanGuard.advance> | undefined =
    p.feint === undefined
      ? AutoMovieMotionHumanGuard.advance(context, {
          side,
          effector,
          target,
          ...(p.technique === "hook" ? { flexion: PUNCH_HOOK_FLEXION } : {}),
        })
      : undefined;
  if (advance?.success === false) return withContactWarnings(advance, scattered, resolved, duration, clock);
  const travel: IAutoMovieVector3 = advance?.value ?? { x: 0, y: 0, z: 0 };
  const steps: boolean = travel.x !== 0 || travel.z !== 0;
  const airborne: boolean =
    !context.entry.feet.left.planted || !context.entry.feet.right.planted;
  const base: IAutoMovieMotionHumanPreparedPart = AutoMovieMotionHumanBase.entered(
    context,
    {
      phases,
    },
  );
  const body: readonly IAutoMovieMotionHumanAuthoring.IPartOutcome[] = [
    ...(steps
      ? [
          AutoMovieMotionHumanStep.shuffle(context, {
            phases,
            travel,
            first: stance.lead,
            start: "start",
            end: "impact",
            follow: { type: "drag", start: "drive", end: "return" },
          }),
        ]
      : airborne
        ? [
            AutoMovieMotionHumanStep.shuffle(context, {
              phases,
              travel,
              start: "start",
              end: "drive",
            }),
          ]
        : []),
    ...(hand === "rear" || p.technique === "hook"
      ? [
          AutoMovieMotionHumanTrunk.turn(context, {
            phases,
            by: {
              type: "yaw",
              degrees: AutoMovieMotionHumanGuard.yaw(PUNCH_TURN[hand], stance.rear),
            },
            start: "start",
            end: "end",
            // The rise is the window's rest before the fall, so the ramps meet
            // at the impact and fill the window exactly.
            rise:
              AutoMovieMotionHumanPhases.span(phases, "start", "end") -
              AutoMovieMotionHumanPhases.span(phases, "impact", "end"),
            fall: AutoMovieMotionHumanPhases.span(phases, "impact", "end"),
          }),
        ]
      : []),
    ...(hand === "rear" && !steps && !airborne
      ? [
          AutoMovieMotionHumanFoot.pivot(context, {
            phases,
            side: stance.rear,
            point: "ball",
            yaw: -STRIKING_STANCE.rearToe,
            start: "start",
            end: "impact",
          }),
          AutoMovieMotionHumanFoot.pivot(context, {
            phases,
            side: stance.rear,
            point: "ball",
            yaw: STRIKING_STANCE.rearToe,
            start: "impact",
            end: "end",
          }),
        ]
      : []),
  ];
  const preparedBody: IAutoMovieMotionHumanPreparedPart[] = [base];
  for (const part of body) {
    if (!("success" in part)) preparedBody.push(part);
    else if (part.success) preparedBody.push(part.value);
    else return withContactWarnings(AutoMovieMotionHumanAuthoring.prepareResult(context, { phases, base, parts: body }), scattered, resolved, duration, clock, advance);
  }
  const over: IAutoMovieMotionHumanActionContext = AutoMovieMotionHumanAuthoring.over(
    context,
    preparedBody,
  );
  const aim: { x: number; z: number } | undefined =
    typeof p.accuracy === "object"
      ? { x: p.accuracy.x, z: p.accuracy.z }
      : undefined;
  const publish = (context as IAutoMovieMotionHumanActionContext & IHumanPlacementBasisContext)[HUMAN_PLACEMENT_BASIS];
  // A simultaneous partner aiming at this body can read the settled entry,
  // shift and trunk while the arm fits to the partner's moving target.
  const prepared: ReturnType<typeof finish> = publish === undefined || p.at.kind !== "person"
    ? finish(() => false)
    : publish(over, phases.end, finish);
  return withContactWarnings(prepared, scattered, resolved, duration, clock, advance);

  function finish(borrowed: () => boolean): ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> {
    try {
      return complete();
    } catch (error: unknown) {
      if (!borrowed() || !(isHumanMotionAbort(error)) || error.structural)
        throw error;
      // Another placed action used this carrier's clock and frames already.
      // Preserve those real tracks and report the incomplete arm fit.
      const filmTime: number = context.offset + phases.time("impact");
      const findings: readonly IHumanMotionAbortFinding[] = error.findings !== undefined ? error.findings : [{ refusal: error }];
      const errors: readonly IAutoMovieMotionError[] = findings.map(
        (finding: IHumanMotionAbortFinding): IAutoMovieMotionError => toHumanMotionError(
          finding.refusal,
          finding.time ?? filmTime,
          finding.point ?? context.entry.posture.root,
        ),
      );
      return AutoMovieMotionHumanAuthoring.prepareResult(context, {
        family: "punch", phases, base, parts: [...body, { success: false, value: null, errors }],
      });
    }
  }

  function complete(): ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> {
    function drop(): ReturnType<typeof AutoMovieMotionHumanVariation.fault> {
      const pose: ReturnType<typeof AutoMovieMotionHumanPose.add> = AutoMovieMotionHumanPose.add(context, {
        phases,
        start: "impact",
        end: "end",
        angles: {
          [`${side}UpperArm`]: [PUNCH_GUARD_DROP.upperArm, 0, 0],
          [`${side}LowerArm`]: [PUNCH_GUARD_DROP.lowerArm, 0, 0],
        },
      });
      if (!pose.success) return pose;
      return withContactWarnings(AutoMovieMotionHumanVariation.fault(context, {
        key: "guard.drop",
        part: pose.value,
        discipline: STRIKING_DISCIPLINE,
      }), pose);
    }
    const prepared: ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> = AutoMovieMotionHumanAuthoring.prepareResult(context, {
      family: "punch",
      interrupts: defineHumanCuts({
        rows: [
          {
            target: "punch",
            window: { start: "impact", end: 1 },
            blend: 0.12,
            keep: ["stanceFoot"],
          },
          // The defender's own strike returns while the opponent's next
          // strike is read: a defence takes over from the impact.
          { target: "defend", window: { start: "impact", end: 1 }, blend: 0.1 },
        ],
      }),
      phases,
      base,
      parts: [
        ...body,
        arm(),
        // The returning glove may fall below its guard on a seeded strike.
        ...(p.feint === undefined ? [drop()] : []),
        AutoMovieMotionHumanGuard.hold(over, {
          phases,
          start: "start",
          end: "end",
          lead: stance.lead,
          sides: [hand === "lead" ? stance.rear : stance.lead],
        }),
      ],
      decisive: "impact",
    });
    return !prepared.success || aimed === undefined ? prepared : { ...prepared, value: { ...prepared.value, aimed } };
  }

  function arm(): ReturnType<typeof AutoMovieMotionHumanWeapon.strike<string>> {
    return AutoMovieMotionHumanWeapon.strike(over, {
      phases,
      limb: `${side}Arm`,
      effector,
      target,
      outcome:
        p.feint !== undefined
          ? { type: "feint", share: p.feint }
          : p.accuracy === "graze"
            ? { type: "graze" }
            : p.accuracy === "miss"
              ? { type: "miss", clearance: STRIKING_MISS }
              : p.at.kind === "person"
                ? { type: "stop" }
                : p.at.kind === "none"
                  ? { type: "extend" }
                  : { type: "land" },
      peak: STRIKING_RANGES.punchPeak,
      start: "start",
      time: "impact",
      end: "end",
      bend:
        p.technique === "hook"
          ? { type: "forearmLevel" }
          : p.technique === "uppercut"
            ? { type: "preset", preset: "tucked" }
            : p.technique === "hammerfist"
              ? { type: "preset", preset: "front" }
              : { type: "strain" },
      ...(aim === undefined ? {} : { aim }),
    });
  }
}
