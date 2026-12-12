import { AutoMovieEngineFilmTolerance, AutoMovieEngineMath } from "@automovie/engine";
import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanAuthoring,
  IAutoMovieMotionHumanFormation,
  IAutoMovieMotionHumanCourtGuard,
  IAutoMovieMotionHumanPerformerReader,
  IAutoMovieMotionHumanPrepared,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieResult,
  IAutoMovieMotionHumanWalkFacingYaw,
  IAutoMovieMotionHumanWalkParams,
  IAutoMovieVector3,
} from "@automovie/interface";

import { readHumanPerformerBinding } from "../human-performance-reading/readHumanPerformerBinding";

import { AutoMovieMotionHumanAuthoring } from "../../authoring/AutoMovieMotionHumanAuthoring";
import { AutoMovieMotionHumanBase } from "../../authoring/AutoMovieMotionHumanBase";
import { AutoMovieMotionHumanFrame } from "../../authoring/AutoMovieMotionHumanFrame";
import { AutoMovieMotionHumanLook } from "../../authoring/AutoMovieMotionHumanLook";
import { AutoMovieMotionHumanPhases } from "../../authoring/AutoMovieMotionHumanPhases";
import { AutoMovieMotionHumanReach } from "../../authoring/AutoMovieMotionHumanReach";
import { AutoMovieMotionHumanStep } from "../../authoring/AutoMovieMotionHumanStep";
import { AutoMovieMotionHumanTrunk } from "../../authoring/AutoMovieMotionHumanTrunk";
import { SAMPLE } from "../ensemble/human-formation/SAMPLE";
import { WALK_FROUDE } from "../gait-admission/WALK_FROUDE";
import { GAIT_YIELDS } from "../locomotion/GAIT_YIELDS";
import { walkCuts } from "../locomotion/walkCuts";
import { walkWalking } from "../locomotion/walkWalking";
import { contestPalm } from "./prepare-high-hand-contest/contestPalm";
import { admitHumanNumericRange } from "../human-refusal-diagnostics/admitHumanNumericRange";
import { readHumanValidation } from "../human-refusal-diagnostics/readHumanValidation";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";
import { joinHumanParts } from "../part-composition/joinHumanParts";
import { withContactWarnings } from "../partner-contact/withContactWarnings";

/** Follow the delayed attacker-to-goal line with a crouched stepping plan. */
export function prepareHumanCourtGuard(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanCourtGuard>,
): IAutoMovieResult<IAutoMovieMotionHumanPrepared, IAutoMovieMotionError, IAutoMovieMotionHumanPrepared | null> {
  const { opponent, protect, gap, seconds, bias = 0, contest }: IAutoMovieMotionHumanCourtGuard = context.params;
  for (const [axis, value, unit] of [["gap", gap, "m"], ["seconds", seconds, "s"]] as const) {
    const valid: ReturnType<typeof admitHumanNumericRange> = admitHumanNumericRange(axis, value, { kind: "range", minimum: 0, maximum: null, open: "minimum", unit });
    if (!valid.success) return valid;
  }
  const reactionLag: number = context.params.reactionLag ??
    (0.22 - 0.04 * context.skill.axes.reaction);
  const lag: ReturnType<typeof admitHumanNumericRange> = admitHumanNumericRange("reactionLag", reactionLag, {
    kind: "range", minimum: 0, maximum: null, unit: "s",
  });
  if (!lag.success) return lag;
  if (opponent === context.subject)
    return refuseHumanMotion({
      kind: "participant",
      axis: "opponent",
      value: opponent,
      reason: "the defender and opponent share one performer",
      fix: "give the opponent's distinct subject id",
    });
  const observed: ReturnType<typeof readHumanPerformerBinding> =
    readHumanPerformerBinding(context, opponent);
  if (!observed.success) return observed;
  const attack: IAutoMovieMotionHumanPerformerReader = observed.value;
  const at: ReturnType<typeof AutoMovieMotionHumanFrame.prepareAt> | undefined =
    "type" in protect ? AutoMovieMotionHumanFrame.prepareAt(context, { target: protect }) : undefined;
  const warnings: IAutoMovieMotionError[] = [];
  const count: number = Math.ceil(seconds / SAMPLE);
  // Both endpoints are used, and the resulting trajectory must fit in an array.
  if (!(count < 2 ** 32 - 1))
    return refuseHumanMotion({
      kind: "parameter",
      axis: "seconds",
      value: seconds,
      reason: "the guard window has no representable trajectory at the gait sample rate",
      fix: "give the duration of one defensive exchange",
    });
  const samples: IAutoMovieMotionHumanFormation.ISample[] = [];
  const headings: IAutoMovieMotionHumanWalkFacingYaw.IKey[] = [];
  let refused: ReturnType<typeof refuseHumanMotion> | undefined;
  for (let i: number = 0; i <= count; ++i) {
    const local: number = i === count ? seconds : i * SAMPLE;
    const time: number = context.offset + local;
    const position: ReturnType<typeof readHumanValidation<IAutoMovieVector3>> =
      readHumanValidation(context, (): IAutoMovieVector3 => attack.root(Math.max(0, time - reactionLag)).position, local);
    if (!position.success) {
      refused = position;
      break;
    }
    const attacker: IAutoMovieVector3 = position.value;
    let target: IAutoMovieVector3;
    if ("type" in protect) {
      const goal: ReturnType<NonNullable<typeof at>> = at!(local);
      if (!goal.success) {
        refused = goal;
        break;
      }
      warnings.push(...(goal.warnings ?? []));
      target = goal.value.position;
    } else target = protect;
    const dx: number = target.x - attacker.x;
    const dz: number = target.z - attacker.z;
    const length: number = Math.hypot(dx, dz);
    if (length < gap) {
      refused = refuseHumanMotion({
        kind: "reach",
        axis: "gap",
        value: gap,
        feasible: length === 0
          ? null
          : { kind: "range", minimum: 0, maximum: length, unit: "m", open: "minimum" },
        reason: `the opponent is only ${length.toFixed(2)} m from the protected point at ${time.toFixed(2)} s`,
        fix: "use a smaller gap, move the protected point, or end this guard before the opponent reaches it",
      }, time, attacker);
      break;
    }
    const x: number = dx / length;
    const z: number = dz / length;
    const across: number = x * gap + z * bias;
    const forward: number = z * gap - x * bias;
    headings.push({ time: local, yaw: Math.atan2(-across, -forward) * 180 / Math.PI });
    samples.push({
      time,
      x: attacker.x + across,
      y: 0,
      z: attacker.z + forward,
    });
  }
  if (refused !== undefined && samples.length < 2) return withContactWarnings(refused, { warnings });
  const last: IAutoMovieMotionHumanFormation.ISample = samples[samples.length - 1]!;
  const params: IAutoMovieMotionHumanWalkParams = {
    to: { x: last.x, y: last.y, z: last.z },
    facing: { type: "yaw", yaw: headings[0]!.yaw, keys: headings.slice(1) },
    armSwing: 0.35,
    station: {
      slot: 0,
      formation: {
        frame: { kind: "trajectory", samples },
        blocks: [{ count: 1, layout: { kind: "line", files: 1, ranks: 1, spacing: { lateral: 1, depth: 1 } } }],
      },
    },
  };
  const walking: ReturnType<typeof walkWalking> = walkWalking(WALK_FROUDE.normal);
  const entry: IAutoMovieVector3 = context.entry.posture.root;
  const planted: boolean = context.entry.feet.left.planted && context.entry.feet.right.planted;
  const inPlace: boolean = planted && samples.every(({ x, z }: IAutoMovieMotionHumanFormation.ISample): boolean =>
    Math.hypot(x - entry.x, z - entry.z) <= AutoMovieEngineFilmTolerance.SITE,
  );
  if (inPlace) {
    const yaw: number = context.entry.posture.yaw;
    const limit: number = AutoMovieEngineFilmTolerance.SITE_ATTITUDE;
    const misaligned: IAutoMovieMotionHumanWalkFacingYaw.IKey | undefined =
      headings.find((heading: IAutoMovieMotionHumanWalkFacingYaw.IKey): boolean =>
        Math.abs(AutoMovieEngineMath.wrapDegrees(heading.yaw - yaw)) > limit);
    if (misaligned !== undefined) {
      const facing: ReturnType<typeof refuseHumanMotion> = refuseHumanMotion({
        kind: "base",
        axis: "facing",
        value: { yaw, required: misaligned.yaw, time: misaligned.time },
        reason: "the entered stance cannot face the opponent through the planted guard",
        fix: "turn the defender toward the opponent before the guard or author a stepping approach",
      }, context.offset + misaligned.time, entry);
      const refusal: typeof facing = withContactWarnings(facing, { warnings });
      if (misaligned.time === 0) return refusal;
      const prefixClock: ReturnType<typeof AutoMovieMotionHumanPhases.sequenceResult<"guarding">> = AutoMovieMotionHumanPhases.sequenceResult(context, {
        phases: [{ name: "guarding", length: misaligned.time, fixed: true, event: false }],
      });
      if (!prefixClock.success) return withContactWarnings({
        ...prefixClock, errors: [...refusal.errors, ...prefixClock.errors],
      }, refusal);
      const prefix: typeof prefixClock.value = prefixClock.value;
      const standing: ReturnType<typeof AutoMovieMotionHumanBase.enteredStanding> =
        AutoMovieMotionHumanBase.enteredStanding(context, { phases: prefix });
      if (!standing.success)
        return withContactWarnings({
          ...standing, errors: [...refusal.errors, ...standing.errors],
        }, refusal, prefixClock);
      return AutoMovieMotionHumanAuthoring.prepareResult(context, {
        phases: prefix,
        base: withContactWarnings({
          success: false, value: standing.value, errors: refusal.errors,
        }, refusal, prefixClock, standing),
        parts: [],
      });
    }
  }
  const route: ReturnType<typeof AutoMovieMotionHumanStep.gait> | undefined = inPlace
    ? undefined
    : AutoMovieMotionHumanStep.gait(
      { ...context, params },
      { gait: { ...walking, called: true, width: 0.2, lean: 7, bob: { mean: -0.1, amplitude: 0 } } },
    );
  const rejectedRoute: Extract<NonNullable<typeof route>, { success: false }> | undefined = route?.success === false ? route : undefined;
  warnings.push(...(refused?.warnings ?? []), ...(route?.warnings ?? []));
  const errors: IAutoMovieMotionError[] = [...(refused?.errors ?? []), ...(rejectedRoute?.errors ?? [])];
  if (rejectedRoute?.value === null) return { success: false, value: null, errors, ...(warnings.length === 0 ? {} : { warnings }) };
  const gait: NonNullable<ReturnType<typeof AutoMovieMotionHumanStep.gait>["value"]> | undefined =
    route?.value ?? undefined;
  const duration: number = gait?.end ?? (last.time - context.offset);
  const clock: ReturnType<typeof AutoMovieMotionHumanPhases.sequenceResult<"guarding" | "contest" | "recover">> = AutoMovieMotionHumanPhases.sequenceResult(context, {
    phases: [
      { name: "guarding", length: 0.35 * duration, fixed: true, event: false },
      { name: "contest", length: 0.3 * duration, fixed: true, event: false },
      { name: "recover", length: 0.35 * duration, fixed: true, event: false },
    ],
  });
  warnings.push(...(clock.warnings ?? []));
  if (!clock.success)
    return { ...clock, errors: [...errors, ...clock.errors], ...(warnings.length === 0 ? {} : { warnings }) };
  const phases: typeof clock.value = clock.value;
  const placed: ReturnType<typeof AutoMovieMotionHumanBase.enteredStanding> = gait === undefined
    ? AutoMovieMotionHumanBase.enteredStanding(context, { phases })
    : { success: true, value: gait };
  if (!placed.success)
    return withContactWarnings({ ...placed, errors: [...errors, ...placed.errors] }, { warnings });
  warnings.push(...(placed.warnings ?? []));
  const notices: Pick<typeof placed, "warnings"> = warnings.length === 0 ? {} : { warnings };
  const base: IAutoMovieMotionHumanPreparedPart = placed.value;
  if (errors.length > 0) return AutoMovieMotionHumanAuthoring.prepareResult(context, {
    phases,
    base: { success: false, errors, value: base, ...notices },
    parts: [],
  });
  const crouch: ReturnType<typeof AutoMovieMotionHumanTrunk.crouch> | undefined = gait === undefined
    ? AutoMovieMotionHumanTrunk.crouch(context, {
      phases,
      start: "start",
      end: "end",
      rise: phases.time("contest"),
      fall: 0,
      depth: 0.1,
      pitch: 7,
    })
    : undefined;
  if (crouch?.success === false)
    return withContactWarnings(AutoMovieMotionHumanAuthoring.prepareResult(context, {
      phases, base, parts: [crouch],
    }), notices);
  const parts: IAutoMovieMotionHumanPreparedPart[] = crouch === undefined ? [] : [crouch.value];
  const traveling: IAutoMovieMotionHumanActionContext = AutoMovieMotionHumanAuthoring.over(context, [base, ...parts]);
  const watch: ReturnType<typeof AutoMovieMotionHumanLook.at> = AutoMovieMotionHumanLook.at(traveling, {
    phases,
    start: "start",
    end: "end",
    target: { type: "site", entity: opponent, site: "sternum" },
    recruit: "auto",
    track: "live",
    delay: reactionLag,
    fall: 0,
  });
  if (!watch.success) return withContactWarnings(AutoMovieMotionHumanAuthoring.prepareResult(context, {
    phases, base, parts: [...parts, watch],
  }), notices, crouch);
  parts.push(watch.value);
  const assembled: IAutoMovieMotionHumanAuthoring.IPartOutcome[] = [...parts];
  if (contest !== undefined) {
    const contextAtContest: IAutoMovieMotionHumanActionContext = AutoMovieMotionHumanAuthoring.over(context, [base, ...parts]);
    const arm: ReturnType<typeof AutoMovieMotionHumanReach.prepareArm> = AutoMovieMotionHumanReach.prepareArm(contextAtContest, {
      phases,
      side: contest,
      shape: "flat",
      recourse: [],
      stages: [{
        type: "goal",
        goal: contestPalm(context, contest, 0.73, 0.21),
        start: "contest",
        end: "recover",
      }],
      back: "end",
    });
    assembled.push(arm.success ? { ...arm, value: joinHumanParts([...arm.value.base, arm.value.part]) } : arm);
  }
  const result: ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> = AutoMovieMotionHumanAuthoring.prepareResult(context, {
    phases,
    base,
    parts: assembled,
    family: "walk",
    yields: GAIT_YIELDS,
    interrupts: gait === undefined
      ? { any: [{ window: { start: 0, end: 1 }, kind: "inertialize", entry: 0 }] }
      : walkCuts,
  });
  return withContactWarnings(result, notices, crouch, watch);
}
