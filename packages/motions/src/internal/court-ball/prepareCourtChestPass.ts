import type {
  AutoMovieHumanSide,
  IAutoMovieMotionFrameTarget,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanAuthoring,
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieMotionHumanPrepared,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMoviePhysicalShapeSphere,
} from "@automovie/interface";

import {
  AutoMovieMotionHumanAuthoring,
} from "../../authoring/AutoMovieMotionHumanAuthoring";
import {
  AutoMovieMotionHumanBase,
} from "../../authoring/AutoMovieMotionHumanBase";
import {
  AutoMovieMotionHumanCustody,
} from "../../authoring/AutoMovieMotionHumanCustody";
import {
  AutoMovieMotionHumanEntry,
} from "../../authoring/AutoMovieMotionHumanEntry";
import {
  AutoMovieMotionHumanFrame,
} from "../../authoring/AutoMovieMotionHumanFrame";
import {
  AutoMovieMotionHumanHand,
} from "../../authoring/AutoMovieMotionHumanHand";
import {
  AutoMovieMotionHumanLook,
} from "../../authoring/AutoMovieMotionHumanLook";
import {
  AutoMovieMotionHumanPhases,
} from "../../authoring/AutoMovieMotionHumanPhases";
import {
  AutoMovieMotionHumanReach,
} from "../../authoring/AutoMovieMotionHumanReach";
import {
  AutoMovieMotionHumanTrunk,
} from "../../authoring/AutoMovieMotionHumanTrunk";
import type {
  AutoMovieMotionHumanCourt,
} from "../../sport/AutoMovieMotionHumanCourt";
import { IDENTITY } from "../reference-frames/IDENTITY";
import { SIDES } from "../reference-frames/SIDES";
import { COURT_CONTEST_CUTS } from "./COURT_CONTEST_CUTS";
import type { IChestPassGrip } from "./prepare-court-chest-pass/IChestPassGrip";
import { chestPassGoal } from "./prepare-court-chest-pass/chestPassGoal";
import { chestPassSphere } from "./prepare-court-chest-pass/chestPassSphere";
import { admitHumanEntryBase } from "../action-entry/requireHumanEntryBase";
import { admitHumanEntryFreeHand } from "../action-entry/requireHumanEntryFreeHand";
import { admitHumanEntryHeld } from "../action-entry/requireHumanEntryHeld";
import { admitHumanEntryPlanted } from "../action-entry/requireHumanEntryPlanted";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";
import { admitHumanNumericRange } from "../human-refusal-diagnostics/admitHumanNumericRange";
import { joinHumanParts } from "../part-composition/joinHumanParts";
import { withContactWarnings } from "../partner-contact/withContactWarnings";

/** Prepare a planted chest push and release toward the requested world target. */
export function prepareCourtChestPass(
  context: IAutoMovieMotionHumanActionContext<AutoMovieMotionHumanCourt.IChestPass>,
): IAutoMovieResult<IAutoMovieMotionHumanPrepared, IAutoMovieMotionError, IAutoMovieMotionHumanPrepared | null> {
  const { prop, at, flightDuration = 0.42, manner } = context.params;
  if (context.carrier !== undefined)
    return refuseHumanMotion({
      kind: "base",
      axis: "over",
      value: context.carrier.name,
      reason: "the chest pass uses two planted feet throughout the delivery",
      fix: "place the pass on standing footing",
    }, context.entry.time, context.entry.posture.root);
  const entry: ReturnType<typeof admitHumanEntryBase> = admitHumanEntryBase(context, ["standing"]);
  if (!entry.success) return entry;
  const planted: ReturnType<typeof admitHumanEntryPlanted> = admitHumanEntryPlanted(context);
  if (!planted.success) return planted;
  const held: ReturnType<typeof admitHumanEntryHeld> = admitHumanEntryHeld(context, { prop, axis: "prop" });
  if (!held.success) return held;
  const admitted: ReturnType<typeof chestPassSphere> = chestPassSphere(context, prop);
  if (!admitted.success) return admitted;
  const sphere: IAutoMoviePhysicalShapeSphere = admitted.value;
  const carrying: readonly AutoMovieHumanSide[] =
    AutoMovieMotionHumanEntry.holding(context, prop);
  for (const side of SIDES) {
    if (carrying.includes(side)) continue;
    const free: ReturnType<typeof admitHumanEntryFreeHand> = admitHumanEntryFreeHand(context, { side, axis: "prop" });
    if (!free.success) return free;
  }
  const aiming: ReturnType<typeof admitHumanNumericRange> = admitHumanNumericRange("aim.seconds", flightDuration, {
    kind: "range", minimum: 0, maximum: null, open: "minimum", unit: "s",
  });
  if (!aiming.success) return aiming;
  const lead: AutoMovieHumanSide = carrying[0] ?? held.value;
  const rotation: ReturnType<typeof AutoMovieMotionHumanCustody.preparePalmGrip> =
    AutoMovieMotionHumanCustody.preparePalmGrip(context, prop, "grip", lead);
  if (!rotation.success) return rotation;
  const heldGrip: IChestPassGrip = { prop, side: lead, rotation: rotation.value };
  const clock: ReturnType<typeof AutoMovieMotionHumanPhases.sequenceResult<"preparation" | "ready" | "strokeStart" | "stroke" | "strokeEnd" | "relax">> = AutoMovieMotionHumanPhases.sequenceResult(context, {
    phases: [
      { name: "preparation", length: 0.37, event: false },
      { name: "ready", length: 0, still: true },
      { name: "strokeStart", length: 0.24 },
      { name: "stroke", length: 0.22 },
      { name: "strokeEnd", length: 0.85, still: true },
      { name: "relax", length: 0.34 },
    ],
    manner,
  });
  if (!clock.success) return withContactWarnings(clock, rotation);
  const phases: typeof clock.value = clock.value;
  const base: IAutoMovieMotionHumanPreparedPart =
    AutoMovieMotionHumanBase.entered(context, { phases });
  const crouch: ReturnType<typeof AutoMovieMotionHumanTrunk.crouch> =
    AutoMovieMotionHumanTrunk.crouch(context, {
      phases,
      start: "start",
      end: "end",
      rise: phases.time("ready"),
      fall: AutoMovieMotionHumanPhases.span(phases, "relax", "end"),
      depth: AutoMovieMotionHumanFrame.distance(context, "stature", 0.025),
      pitch: 6,
    });
  if (!crouch.success)
    return AutoMovieMotionHumanAuthoring.prepareResult(context, {
      phases, base: withContactWarnings({ ...clock, value: base }, rotation), parts: [crouch],
    });
  const crouched: IAutoMovieMotionHumanActionContext =
    AutoMovieMotionHumanAuthoring.over(context, [base, crouch.value]);
  const target: IAutoMovieMotionFrameTarget = {
    type: "world",
    transform: { position: at, rotation: IDENTITY },
  };
  const watch: ReturnType<typeof AutoMovieMotionHumanLook.at> = AutoMovieMotionHumanLook.at(crouched, {
    phases, start: "start", end: "end", target, recruit: "head", track: "frozen",
  });
  const arms: IAutoMovieMotionHumanPreparedPart[] = [];
  const parts: IAutoMovieMotionHumanAuthoring.IPartOutcome[] = watch.success
    ? [crouch.value]
    : [crouch, watch];
  if (watch.success) for (const side of SIDES) {
      const grip: IChestPassGrip | undefined = carrying.includes(side) ? heldGrip : undefined;
      const arm: ReturnType<typeof AutoMovieMotionHumanReach.prepareArm> = AutoMovieMotionHumanReach.prepareArm(crouched, {
        phases,
        side,
        // Fit the bilateral chest-level push with each elbow outside its palm.
        elbow: { type: "forearmLevel" },
        stages: [
          {
            type: "goal",
            goal: chestPassGoal(context, side, sphere.radius, "ready", grip),
            start: "ready",
            touch: true,
          },
          {
            type: "goal",
            goal: chestPassGoal(context, side, sphere.radius, "stroke", grip),
            start: "stroke",
            touch: true,
          },
          {
            type: "goal",
            goal: chestPassGoal(context, side, sphere.radius, "strokeEnd"),
            start: "strokeEnd",
            end: "relax",
          },
        ],
        back: "end",
        recourse: [],
      });
      if (!arm.success) {
        parts.push(arm);
        break;
      }
      const value: IAutoMovieMotionHumanPreparedPart = joinHumanParts([...arm.value.base, arm.value.part]);
      parts.push({ ...arm, value });
      arms.push(value);
  }
  if (watch.success && arms.length === SIDES.length) {
    const fingers: ReturnType<typeof AutoMovieMotionHumanHand.shape>[] = SIDES.map(
      (side: AutoMovieHumanSide): ReturnType<typeof AutoMovieMotionHumanHand.shape> =>
        AutoMovieMotionHumanHand.shape(context, {
          phases,
          side,
          shape: "flat",
          start: carrying.includes(side) ? "stroke" : "start",
        }),
    );
    parts.push(...fingers);
    if (fingers.every((part: ReturnType<typeof AutoMovieMotionHumanHand.shape>): boolean => part.success))
      parts.push(watch.value, AutoMovieMotionHumanCustody.prepareLaunch(
        AutoMovieMotionHumanAuthoring.over(crouched, arms),
        {
          phases,
          prop,
          sides: carrying,
          time: "stroke",
          aim: {
            type: "target",
            target,
            duration: flightDuration,
            tolerance: 0,
          },
        },
      ));
  }
  const prepared: ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> = AutoMovieMotionHumanAuthoring.prepareResult(context, {
    phases,
    base,
    parts,
    decisive: "stroke",
    interrupts: COURT_CONTEST_CUTS,
  });
  return watch.success
    ? withContactWarnings(prepared, rotation, clock, crouch, watch)
    : withContactWarnings(prepared, rotation, clock);
}
