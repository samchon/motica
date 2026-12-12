import { AutoMovieEngineBoneIndex, AutoMovieEngineVector3 } from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanAuthoring,
  IAutoMovieMotionHumanGuard,
  IAutoMovieMotionHumanKick,
  IAutoMovieMotionHumanPhases,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionHumanWeapon,
  IAutoMovieResult,
} from "@automovie/interface";

import {
  AutoMovieMotionHumanAuthoring,
} from "../../../authoring/AutoMovieMotionHumanAuthoring";
import {
  AutoMovieMotionHumanBase,
} from "../../../authoring/AutoMovieMotionHumanBase";
import {
  AutoMovieMotionHumanFoot,
} from "../../../authoring/AutoMovieMotionHumanFoot";
import {
  AutoMovieMotionHumanFrame,
} from "../../../authoring/AutoMovieMotionHumanFrame";
import {
  AutoMovieMotionHumanGuard,
} from "../../../authoring/AutoMovieMotionHumanGuard";
import {
  AutoMovieMotionHumanLimits,
} from "../../../authoring/AutoMovieMotionHumanLimits";
import {
  AutoMovieMotionHumanPhases,
} from "../../../authoring/AutoMovieMotionHumanPhases";
import {
  AutoMovieMotionHumanVariation,
} from "../../../authoring/AutoMovieMotionHumanVariation";
import {
  AutoMovieMotionHumanWeapon,
} from "../../../authoring/AutoMovieMotionHumanWeapon";
import { STRIKING_MISS } from "../STRIKING_MISS";
import { STRIKING_RANGES } from "../STRIKING_RANGES";
import { readStrikeParams } from "../readStrikeParams";
import { CHAMBER } from "./CHAMBER";
import { INTERRUPTS } from "./INTERRUPTS";
import { PUSH } from "./PUSH";
import { SHIN } from "./SHIN";
import { chambered } from "./chambered";
import { deliver } from "./deliver";
import { humanValidationFailure } from "../../human-refusal-diagnostics/humanValidationFailure";

export function planKick(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanKick.IParams>,
): IAutoMovieResult<IAutoMovieMotionHumanAuthoring.IPrepareResult, IAutoMovieMotionError, null> {
  const p: IAutoMovieMotionHumanKick.IParams = context.params;
  if (p.feint !== undefined && (p.feint <= 0 || p.feint > CHAMBER))
    return humanValidationFailure(context, [{
      kind: "parameter",
      axis: "feint",
      value: p.feint,
      feasible: {
        kind: "range",
        minimum: 0,
        maximum: CHAMBER,
        unit: "",
        open: "minimum",
      },
      reason: `a kick's feint shows the chamber, at most ${CHAMBER} of the delivery`,
      fix: "give a feint share above 0 and no later than the chamber",
    }]);
  const stance: IAutoMovieMotionHumanGuard.IStance =
    AutoMovieMotionHumanGuard.stance(context);
  const round: boolean = p.technique === "round";
  // A redirect drives on with the leg its interrupted kick lifted and keeps
  // the guard that kick led with: its entry ankles, one of them chambered,
  // read no stance.
  const source: Partial<IAutoMovieMotionHumanKick.IParams> | undefined =
    context.entry.from?.family === "kick"
      ? readStrikeParams(context.entry.from)
      : undefined;
  const lifted: AutoMovieHumanSide | undefined =
    source === undefined ? undefined : chambered(context);
  const lifting: "lead" | "rear" =
    source?.leg ?? (source?.technique === "round" ? "rear" : "lead");
  if (lifted !== undefined && p.leg !== undefined && p.leg !== lifting)
    return humanValidationFailure(context, [{
      kind: "parameter",
      axis: "leg",
      value: p.leg,
      reason: `a redirected kick drives on with the ${lifting} leg its interrupted kick lifted`,
      fix: `kick with the ${lifting} leg, or let the interrupted kick land first`,
    }]);
  const which: "lead" | "rear" =
    lifted !== undefined ? lifting : (p.leg ?? (round ? "rear" : "lead"));
  const side: AutoMovieHumanSide =
    lifted ?? (which === "lead" ? stance.lead : stance.rear);
  const support: AutoMovieHumanSide = side === "left" ? "right" : "left";
  const lead: AutoMovieHumanSide =
    lifted === undefined ? stance.lead : which === "lead" ? side : support;
  // A kick at nobody drives to a virtual opponent at the leg's range.
  const target: ReturnType<typeof AutoMovieMotionHumanFrame.of> =
    p.at.kind === "none"
      ? { success: true, value: AutoMovieMotionHumanGuard.opponent(context, { at: p.at, limb: "leg" }) }
      : AutoMovieMotionHumanFrame.of(context, { target: p.at, facing: "entry" });
  if (!target.success) return target;
  const delivery: number = deliver(context);
  const recoil: number = AutoMovieMotionHumanVariation.quantity(context, {
    range: STRIKING_RANGES.kickRecoil,
  }).value;
  const clock: ReturnType<typeof AutoMovieMotionHumanPhases.sequenceResult<"lift" | "chamber" | "impact", "launch" | "recovered">> =
    AutoMovieMotionHumanPhases.sequenceResult<"lift" | "chamber" | "impact", "launch" | "recovered">(context, {
    ...(p.manner === undefined ? {} : { manner: p.manner }),
    phases: [
      { name: "lift", length: CHAMBER * delivery, event: false },
      { name: "chamber", length: (1 - CHAMBER) * delivery },
      { name: "impact", length: recoil },
    ],
    names: { start: "launch", end: "recovered" },
  });
  if (!clock.success) return clock;
  const phases: IAutoMovieMotionHumanPhases<"lift" | "chamber" | "impact" | "start" | "end" | "launch" | "recovered"> =
    clock.value;
  const m: IAutoMovieMotionHumanActionContext["body"]["measure"] =
    context.body.measure;
  const outcome: IAutoMovieMotionHumanWeapon.IOutcome =
    p.feint !== undefined
      ? { type: "feint", share: p.feint }
      : p.at.kind === "none"
        ? { type: "extend" }
        : p.accuracy === "graze"
          ? { type: "graze" }
          : p.accuracy === "miss"
            ? { type: "miss", clearance: STRIKING_MISS }
            : p.at.kind === "person"
              ? { type: "stop" }
              : { type: "land" };
  const base: IAutoMovieMotionHumanPreparedPart =
    AutoMovieMotionHumanBase.entered(context, { phases });
  // The round kick's support foot turns outward on its ball, its heel
  // raised, as the hips open to the kick, and returns with the recoil; a
  // feint shows the chamber alone and keeps the foot flat. The turn is a
  // share of the support hip's outward rotation, so no draw passes it. A
  // redirect's support, entered turned on its ball by the interrupted kick,
  // keeps that turn. The strike is fitted on the body the pivot carries.
  const outward: number =
    AutoMovieMotionHumanLimits.of(context).joints[
      support === "left" ? "leftUpperLeg" : "rightUpperLeg"
    ]?.twist?.maximum ?? 0;
  const pivot: ReturnType<typeof AutoMovieMotionHumanFoot.pivot> | undefined =
    round &&
    p.feint === undefined &&
    outward > 0 &&
    (lifted === undefined || context.entry.feet[support].planted)
      ? AutoMovieMotionHumanFoot.pivot(context, {
            phases,
            side: support,
            point: "ball",
            yaw:
              outward *
              AutoMovieMotionHumanVariation.quantity(context, {
                range: STRIKING_RANGES.kickPivot,
              }).value,
            heel: AutoMovieMotionHumanVariation.quantity(context, {
              range: STRIKING_RANGES.kickHeel,
            }).value,
            start: "start",
            end: "impact",
            back: "end",
        })
      : undefined;
  if (pivot !== undefined && !pivot.success)
    return { success: true, value: { phases, base, parts: [pivot], family: "kick" } };
  const over: IAutoMovieMotionHumanActionContext =
    AutoMovieMotionHumanAuthoring.over(context, pivot === undefined ? [base] : [base, pivot.value]);
  const parts: IAutoMovieMotionHumanAuthoring.IPrepareResult["parts"] = [
    ...(pivot === undefined ? [] : [pivot]),
    AutoMovieMotionHumanGuard.hold(over, {
      phases,
      start: "start",
      end: "end",
      lead,
    }),
    AutoMovieMotionHumanWeapon.strike(over, {
      phases,
      limb: `${side}Leg`,
      effector: round
        ? { type: "shin", side, at: SHIN }
        : { type: "foot", side, point: "ball" },
      target: target.value,
      outcome,
      peak: STRIKING_RANGES.kickPeak,
      start: "start",
      time: "impact",
      end: "end",
      ...(round ? {} : { impact: PUSH }),
      ...(typeof p.accuracy === "object"
        ? { aim: { x: p.accuracy.x, z: p.accuracy.z } }
        : {}),
      // The chamber: the knee raised toward a point a thigh's length before
      // its own hip joint, at that joint's height, so the knee rises over the
      // kicking leg's line instead of the body's middle. The root is the rig
      // origin on the floor, so the joint's rest place over it lifts the point.
      windup: {
        bend: {
          type: "pole",
          target: {
            type: "offset",
            of: { type: "root" },
            transform: {
              position: AutoMovieEngineVector3.add(
                context.body.rest[
                  side === "left"
                    ? AutoMovieEngineBoneIndex.leftUpperLeg
                    : AutoMovieEngineBoneIndex.rightUpperLeg
                ]!,
                { x: 0, y: 0, z: m.thigh },
              ),
              rotation: { x: 0, y: 0, z: 0, w: 1 },
            },
          },
        },
      },
    }),
  ];
  const value: IAutoMovieMotionHumanAuthoring.IPrepareResult = {
    phases,
    base,
    parts,
    decisive: "impact",
    interrupts: INTERRUPTS,
    family: "kick",
  };
  return { success: true, value };
}
