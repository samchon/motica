import {
  AutoMovieEngineAffordanceArticulation,
  AutoMovieEngineQuaternion,
  AutoMovieEngineRigidTransform,
} from "@automovie/engine";
import type {
  IAutoMovieAffordance,
  IAutoMovieArchetypeError,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanFoot,
  IAutoMovieMotionHumanProp,
  IAutoMovieMotionHumanPropReader,
  IAutoMovieResult,
  IAutoMovieRigidTransform,
} from "@automovie/interface";

import { AutoMovieMotionHumanObject } from "../../../perform/AutoMovieMotionHumanObject";
import { toHumanMotionError } from "../../human-refusal-diagnostics/toHumanMotionError";
import { readHumanValidation } from "../../human-refusal-diagnostics/readHumanValidation";
import { readHumanObjectArticulation } from "../../object-articulation/readHumanObjectArticulation";
import type { IPlate } from "./IPlate";
import type { IPlateFrame } from "./IPlateFrame";
import { plateRefusal } from "./plateRefusal";

/** Bind the stock plate's own articulation projection and its fixed placement. */
export function preparePlate(
  context: IAutoMovieMotionHumanActionContext,
  target: IAutoMovieMotionHumanFoot.IPedal["target"],
  articulation: string,
): IAutoMovieResult<IPlate, IAutoMovieMotionError, null> {
  if (target.type !== "site" || target.entity === undefined)
    return plateRefusal("target", target.type, "name a pedal affordance on a fixed prop", context.offset);
  const subject: string = target.entity;
  const found: IAutoMovieResult<IAutoMovieMotionHumanPropReader, IAutoMovieMotionError, null> =
    readHumanValidation(context, (): IAutoMovieMotionHumanPropReader => context.prop(subject));
  if (!found.success) return found;
  const source: IAutoMovieMotionHumanPropReader = found.value;
  const { prop } = source;
  const affordances: readonly IAutoMovieAffordance[] = prop.affordances ?? [];
  const site: string = target.site;
  const slot: number = affordances.findIndex(
    (a: IAutoMovieAffordance): boolean => a.id === site,
  );
  const plate: IAutoMovieAffordance | undefined = affordances[slot];
  const joint: IAutoMovieAffordance | undefined = affordances.find(
    (a: IAutoMovieAffordance): boolean => a.id === articulation,
  );
  if (
    prop.fixed !== true || prop.motion !== undefined || prop.poseAt !== undefined ||
    plate?.kind !== "pedal" || plate.width === undefined || plate.depth === undefined ||
    plate.width <= 0 || plate.depth <= 0
  )
    return plateRefusal("target", site, "use a fixed prop with a sized pedal plate", context.offset);
  if (
    joint === undefined || joint.travel === undefined || joint.travel <= 0 ||
    joint.rides !== undefined || joint.follows !== undefined ||
    !(plate === joint || (plate.rides === joint.id && plate.travel === undefined &&
        plate.follows === undefined && (joint.kind === "hinge" || joint.kind === "slider"))) ||
    AutoMovieEngineAffordanceArticulation.travel(
      affordances,
      source.state?.(context.offset) ?? {},
      joint.id,
    ) !== 0
  )
    return plateRefusal("articulation", articulation, "use a released pedal drive or the released hinge or slider carrying the plate", context.offset);
  const project: IAutoMovieMotionHumanProp["articulateSite"] =
    AutoMovieMotionHumanObject.articulateSite(prop);
  const articulate: IAutoMovieMotionHumanProp["articulate"] = prop.articulate;
  if (project === undefined && articulate === undefined)
    return plateRefusal("articulation", articulation, "provide the prop's articulation reader", context.offset);
  const place: ReturnType<typeof AutoMovieEngineRigidTransform.prepareCompose> =
    AutoMovieEngineRigidTransform.prepareCompose(
      source.frame(context.offset),
    );
  function at(travel: number, filmTime: number): ReturnType<IPlate["at"]> {
    const state: Readonly<Record<string, number>> = { [articulation]: travel };
    let posed: IAutoMovieAffordance | undefined = project?.(site, state);
    let warnings: readonly IAutoMovieMotionError[] = [];
    if (posed === undefined && articulate !== undefined) {
      const reading: IAutoMovieMotionHumanProp.ArticulationResult =
        readHumanObjectArticulation(prop, state);
      warnings = (reading.warnings ?? []).map(report);
      if (!reading.success) return {
        success: false, value: null, errors: reading.errors.map(report), ...notices(),
      };
      posed = reading.value.affordances[slot];
    }
    if (posed === undefined)
      return { ...plateRefusal("articulation", articulation, "project the pedal plate at its declared travel", filmTime), ...notices() };
    const frame: IAutoMovieRigidTransform = place({
      position: posed.frame.translation,
      rotation: posed.frame.rotation,
    });
    const value: IPlateFrame = {
      point: frame.position,
      rotation: frame.rotation,
      normal: AutoMovieEngineQuaternion.rotateVector(frame.rotation, {
        x: 0,
        y: 1,
        z: 0,
      }),
      local: AutoMovieEngineRigidTransform.prepareLocalPoint(frame),
    };
    return { success: true, value, ...notices() };

    function notices(): Pick<ReturnType<IPlate["at"]>, "warnings"> {
      return warnings.length === 0 ? {} : { warnings };
    }

    function report(finding: IAutoMovieArchetypeError): IAutoMovieMotionError {
      return toHumanMotionError({
        kind: "affordance", axis: finding.path, value: finding.value, performer: context.subject,
        feasible: finding.feasible, reason: finding.reason, fix: finding.fix, source: finding,
      }, finding.location?.filmTime ?? filmTime, finding.location?.point, finding.severity);
    }
  }
  return {
    ...found,
    value: {
      prop: subject,
      site,
      travel: joint.travel,
      halfWidth: plate.width / 2,
      halfDepth: plate.depth / 2,
      at,
    },
  };
}
