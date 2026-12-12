import { AutoMovieEngineMath } from "@automovie/engine";
import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanFormation,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { ILaid as IHumanFormationPathLaid } from "../human-formation-path/ILaid";
import { lay as humanFormationPathLay } from "../human-formation-path/lay";
import { prepareFormationTrajectoryFrame } from "../prepareFormationTrajectoryFrame";
import { ACCELERATION as HUMAN_FORMATION_ACCELERATION } from "./ACCELERATION";
import type { AssignRule as HumanFormationAssignRule } from "./AssignRule";
import type { IPrepared as IHumanFormationPrepared } from "./IPrepared";
import { SAMPLE as HUMAN_FORMATION_SAMPLE } from "./SAMPLE";
import { TURN as HUMAN_FORMATION_TURN } from "./TURN";
import { count as humanFormationCount } from "./count";
import { local as humanFormationLocal } from "./local";
import { place as humanFormationPlace } from "./place";
import { refuseHumanMotion } from "../../human-refusal-diagnostics/refuseHumanMotion";

/*
 * Formations: validating one, and reading where each member's slot stands at a
 * film second, the way it travels between two seconds, and which member takes
 * which slot.
 *
 * A slot is laid by the engine's `formationSlotPosition` in its block's own
 * frame (the layout's geometry and dressing have that one owner), its depth
 * turned to run from the front rank to the rear, then turned by the block's
 * facing, moved by its offset and placed in the formation's frame at that
 * second. A member keeps its slot by its own travel: a cadenced march walks the
 * slot's way (`path`) and lets its step give, a free walk follows the slot by
 * speed matching (`walkStation`).
 */

/** Prepare the formation and retain any usable path-frame prefix. */
export function admitFormation(
  formation: IAutoMovieMotionHumanFormation,
  read?: IAutoMovieMotionHumanFormation.Reader,
): IAutoMovieResult<IHumanFormationPrepared, IAutoMovieMotionError, IHumanFormationPrepared | null> {
  const f: IAutoMovieMotionHumanFormation.IFrame = formation.frame;
  if (f.kind === "guide" && read === undefined)
    return refuseHumanMotion({
      kind: "participant",
      axis: "frame",
      value: f.subject,
      reason: `the formation follows ${f.subject}, whose placed path is read only while the performance places its members`,
      fix: "read the slot from a law's context, or give the formation a fixed or path frame",
    });
  const trajectory: ReturnType<typeof prepareFormationTrajectoryFrame> | undefined =
    f.kind === "trajectory" ? prepareFormationTrajectoryFrame(f) : undefined;
  if (trajectory?.success === false) return trajectory;
  const pathResult: ReturnType<typeof humanFormationPathLay> | undefined =
    f.kind === "path"
      ? humanFormationPathLay(
          f,
          f.acceleration ?? HUMAN_FORMATION_ACCELERATION,
          f.turn ?? HUMAN_FORMATION_TURN,
        )
      : undefined;
  if (pathResult?.success === false && pathResult.value === null)
    return { ...pathResult, value: null };
  const laid: IHumanFormationPathLaid | null = pathResult?.value ?? null;
  // The frame by its kind, chosen once: a fixed, path or trajectory frame
  // reads no guide; a guide frame reads the guide's placed root.
  const frame: IHumanFormationPrepared["frame"] =
    f.kind === "fixed"
      ? (): IAutoMovieMotionHumanFormation.IFrameResult => ({
          at: f.at,
          heading: f.heading,
        })
      : f.kind === "path"
        ? (t: number): IAutoMovieMotionHumanFormation.IFrameResult =>
            laid!.at(t)
        : f.kind === "trajectory"
          ? trajectory!.value
          : (
              t: number,
            ): IAutoMovieMotionHumanFormation.IFrameResult => {
              const root: IAutoMovieMotionHumanActionContext.IRoot = read!(
                f.subject,
                t,
              );
              return {
                at: { x: root.position.x, y: 0, z: root.position.z },
                heading: root.yaw,
              };
            };
  function slot(index: number): ReturnType<IHumanFormationPrepared["slot"]> {
    const local: ReturnType<typeof humanFormationLocal> = humanFormationLocal(formation, index);
    if (!local.success) return local;
    const spot: IAutoMovieMotionHumanFormation.ILocal = local.value;
    return {
      ...local,
      value(t: number): IAutoMovieMotionHumanFormation.ISlot {
        const origin: IAutoMovieMotionHumanFormation.IFrameResult = frame(t);
        return {
          at: humanFormationPlace(origin, spot),
          heading: origin.heading + spot.facing,
          block: spot.block,
          rank: spot.rank,
          file: spot.file,
        };
      },
    };
  }
  function path(index: number): ReturnType<IHumanFormationPrepared["path"]> {
    const local: ReturnType<typeof humanFormationLocal> = humanFormationLocal(formation, index);
    return (
      start: number,
      end: number,
      step: number = HUMAN_FORMATION_SAMPLE,
    ): IAutoMovieResult<IAutoMovieMotionHumanFormation.ISample[], IAutoMovieMotionError, null> => {
      if (end <= start || step <= 0)
        return refuseHumanMotion({
          kind: "parameter",
          axis: end <= start ? "end" : "step",
          value: end <= start ? end : step,
          feasible: { kind: "range", minimum: end <= start ? start : 0, maximum: null, open: "both", unit: "s" },
          reason: "a slot path runs forward in positive steps",
          fix: "choose an end after the start and a positive sampling step",
        });
      if (!local.success) return local;
      const spot: IAutoMovieMotionHumanFormation.ILocal = local.value;
      const last: number = Math.ceil((end - start) / step - 1e-9);
      const samples: IAutoMovieMotionHumanFormation.ISample[] = [];
      for (let k: number = 0; k <= last; ++k) {
        const t: number = k === last ? end : start + k * step;
        const at: IAutoMovieVector3 = humanFormationPlace(frame(t), spot);
        samples.push({ time: t, x: at.x, y: at.y, z: at.z });
      }
      return { ...local, value: samples };
    };
  }
  const assign: IHumanFormationPrepared["assign"] = (
    members: readonly IAutoMovieVector3[],
    rule: HumanFormationAssignRule,
  ): ReturnType<IHumanFormationPrepared["assign"]> => {
    const slots: number = humanFormationCount(formation);
    if (members.length > slots)
      return refuseHumanMotion({
        kind: "parameter",
        axis: "members",
        value: members.length,
        feasible: { kind: "range", minimum: 0, maximum: slots, unit: "" },
        reason: `${members.length} members cannot take distinct slots of ${slots}`,
        fix: "give the formation a slot for every member",
      });
    if (rule === "order") {
      const order: number[] = members.map((_: IAutoMovieVector3, i: number): number => i);
      return { success: true, value: (): number[] => order.slice() };
    }
    const readers: ((t: number) => IAutoMovieMotionHumanFormation.ISlot)[] = [];
    for (let s: number = 0; s < slots; ++s) {
      const reader: ReturnType<typeof slot> = slot(s);
      if (!reader.success) return reader;
      readers.push(reader.value);
    }
    const nearest: (t: number) => number[] = (t: number): number[] => {
      const points: IAutoMovieVector3[] = readers.map(
        (at: (t: number) => IAutoMovieMotionHumanFormation.ISlot): IAutoMovieVector3 =>
          at(t).at,
      );
      return AutoMovieEngineMath.assignMinimumCost(
        members.map((m: IAutoMovieVector3): number[] =>
          points.map((p: IAutoMovieVector3): number =>
            Math.hypot(p.x - m.x, p.z - m.z),
          ),
        ),
      );
    };
    return { success: true, value: nearest };
  };
  const end: number | null =
    f.kind === "path"
      ? laid!.end
      : f.kind === "trajectory"
        ? (f.samples[f.samples.length - 1]?.time ?? null)
        : null;
  const value: IHumanFormationPrepared = { formation, end, frame, slot, path, assign };
  if (pathResult !== undefined) return { ...pathResult, value };
  return trajectory === undefined ? { success: true, value } : { ...trajectory, value };
}
