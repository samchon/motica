import {
  AutoMovieEngineBoneNames,
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanoidBone,
  IAutoMovieArchetypeError,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanPerformanceAim,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanProp,
  IAutoMovieMotionTarget,
  IAutoMovieRigidTransform,
} from "@automovie/interface";

import { findHumanProp } from "../../action-placement";
import { prepareHumanPerformanceProp } from "../../human-performance-reading/prepareHumanPerformanceProp";
import { refuseHumanMissing } from "../../human-performance-reading/refuseHumanMissing";
import { prepareHumanObjectActiveTravel } from "../../object-articulation/prepareHumanObjectActiveTravel";
import { prepareHumanObjectPoint } from "../../object-articulation/prepareHumanObjectPoint";
import type { IHumanPerformanceState } from "../../performance-state/IHumanPerformanceState";
import type { HumanAimReader } from "../HumanAimReader";
import { refuseHumanMotion } from "../../human-refusal-diagnostics/refuseHumanMotion";
import { locateHumanObjectFinding } from "../../object-articulation/locateHumanObjectFinding";

/**
 * The aim at a prop's point.
 */
export function preparePropAim(
  self: IHumanPerformanceState,
  target: Extract<IAutoMovieMotionTarget, { kind: "prop" }>,
  own: IAutoMovieMotionHumanPerformanceAim.IOwn,
): HumanAimReader {
  const bound: ReturnType<typeof findHumanProp> = findHumanProp(self, target.subject);
  if (bound === undefined) {
    const missing: ReturnType<typeof refuseHumanMissing> = refuseHumanMissing(
      "prop", target.subject, self.props.map((entry: (typeof self.props)[number]): string => entry.prop.subject),
    );
    return (t: number): ReturnType<HumanAimReader> => refuseHumanMotion(missing, t);
  }
  const prop: IAutoMovieMotionHumanProp = bound.prop;
  const point: ReturnType<typeof prepareHumanObjectPoint> =
    prepareHumanObjectPoint(prop, target.point);
  const displayed: ReturnType<typeof prepareHumanPerformanceProp> =
    prepareHumanPerformanceProp(self, target.subject);
  const moves: ReturnType<NonNullable<typeof prop.point>> | undefined =
    prop.point?.(target.point);
  const travel: ReturnType<typeof prepareHumanObjectActiveTravel> | undefined =
    point !== undefined && (point.articulated !== undefined || moves !== undefined)
      ? prepareHumanObjectActiveTravel(self, prop)
      : undefined;
  const bones: ReturnType<typeof own.prepareBones>[] | undefined = own.subject === undefined || point === undefined ||
    (bound.tethered.length === 0 && (bound.grips?.length === 0 || prop.fixed === true || prop.motion !== undefined))
    ? undefined
    : AutoMovieEngineBoneNames.map((bone: AutoMovieHumanoidBone): ReturnType<typeof own.prepareBones> => own.prepareBones([bone]));
  return (
    t: number,
    posture: IAutoMovieMotionHumanPosture,
  ): ReturnType<HumanAimReader> => {
    // A part an act has moved is where the prop's state poses it.
    if (point === undefined)
      return refuseHumanMotion({
        kind: "affordance",
        axis: "target",
        value: `${target.subject}.${target.point}`,
        feasible: {
          kind: "alternatives",
          values: Object.keys(prop.points),
        },
        reason: `prop ${target.subject} has no point named ${target.point}`,
        fix: `aim at a point the prop declares, or declare ${target.point} in the prop's points`,
      }, t);
    const state: Readonly<Record<string, number>> | undefined = travel?.(t);
    // A part that moves within the prop is where the prop says it is.
    const moving: IAutoMovieMotionHumanProp.IPlacedPoint | undefined =
      moves?.(t, state ?? {});
    if (moving !== undefined) return { success: true, value: moving };
    const warnings: IAutoMovieMotionError[] = [];
    const errors: IAutoMovieMotionError[] = [];
    function report(finding: IAutoMovieArchetypeError): void {
      const located: IAutoMovieMotionError = locateHumanObjectFinding(finding, t);
      (located.severity === "warning" ? warnings : errors).push(located);
    }
    const local: IAutoMovieMotionHumanPerformanceAim.IResult =
      (state === undefined ? undefined : point.articulated?.(state, report)) ?? point.rest;
    if (errors.length > 0) return { success: false, value: null, errors, warnings };
    // A prop the performer carries is read on the performer's own body,
    // as their own region is (`HumanPerformanceRead.prepareProp`).
    const placed: IAutoMovieRigidTransform = displayed(
      t,
      own.subject === undefined || bones === undefined
        ? undefined
        : {
            subject: own.subject,
            bones: (bone: number): ReturnType<ReturnType<typeof own.prepareBones>> => bones[bone]!(posture),
          },
    );
    return { success: true, ...(warnings.length === 0 ? {} : { warnings }), value: {
      point: AutoMovieEngineVector3.add(
        placed.position,
        AutoMovieEngineQuaternion.rotateVector(placed.rotation, local.point),
      ),
      normal: AutoMovieEngineQuaternion.rotateVector(
        placed.rotation,
        local.normal,
      ),
    } };
  };
}
