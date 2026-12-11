import {
  AutoMovieEngineAffordanceArticulation,
  AutoMovieEngineAffordanceValidation,
  AutoMovieEngineRigidTransform,
} from "@automovie/engine";
import type {
  IAutoMovieAffordance,
  IAutoMovieArchetypeError,
  IAutoMovieMotionError,
  IAutoMovieMotionFrameTargetSite,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPreparedCurve,
  IAutoMovieMotionHumanPreparedDrive,
  IAutoMovieMotionHumanPropReader,
  IAutoMovieResult,
  IAutoMovieRigidTransform,
} from "@automovie/interface";

import { KINDS } from "../object-affordances/operation/operate-drive/KINDS";
import { admitHumanNumericRange } from "../human-refusal-diagnostics/admitHumanNumericRange";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";
import { prepareReadPreparedScalar } from "../prepared-track-sampling/prepareReadPreparedScalar";
import { prepareHumanStopScalarCurve } from "../prepared-tracks/prepareHumanStopScalarCurve";
import { prepareHumanFrameScopeOther } from "../reference-frames/prepareHumanFrameScopeOther";
import { prepareHumanObjectAffordance } from "./prepareHumanObjectAffordance";
import { readHumanPropBinding } from "../human-performance-reading/readHumanPropBinding";
import { locateHumanObjectFinding } from "./locateHumanObjectFinding";

/** Bind one receiver's material site to the curve published for its hinge. */
export function prepareHumanArticulatedToolTarget(
  context: IAutoMovieMotionHumanActionContext,
  { target, start, end, angle }: IArticulatedToolTarget,
): IAutoMovieResult<IPreparedArticulatedToolTarget, IAutoMovieMotionError, null> {
  const binding: ReturnType<typeof readHumanPropBinding> =
    readHumanPropBinding(context, target.entity, start);
  if (!binding.success) return binding;
  const receiver: IAutoMovieMotionHumanPropReader = binding.value;
  const sites: readonly IAutoMovieAffordance[] = receiver.prop.affordances ?? [];
  const { rest, articulated }: ReturnType<typeof prepareHumanObjectAffordance> =
    prepareHumanObjectAffordance(receiver.prop, target.site);
  const joint: IAutoMovieAffordance | undefined = sites.find(({ id }: IAutoMovieAffordance): boolean => id === rest?.rides);
  if (
    joint === undefined ||
    (!KINDS.hinge.includes(joint.kind) && !KINDS.knob.includes(joint.kind)) ||
    joint.follows !== undefined ||
    articulated === undefined
  )
    return refuseHumanMotion({
      kind: "affordance",
      axis: "target.site",
      value: target.site,
      reason: `${target.entity}.${target.site} needs to ride an independent angular joint`,
      fix: "name the material contact on the joint the tool turns",
    }, context.offset + start);
  const state: Readonly<Record<string, number>> = receiver.state?.(context.offset + start) ?? {};
  const base: number | null = AutoMovieEngineAffordanceArticulation.travel(sites, state, joint.id);
  if (base === null)
    return refuseHumanMotion({
      kind: "affordance",
      axis: "target.site",
      value: target.site,
      reason: `${joint.id} has no admitted angular travel`,
      fix: "use a joint whose current state is inside its declared limits",
    }, context.offset + start);
  const { minimum, maximum }: ReturnType<typeof AutoMovieEngineAffordanceValidation.affordanceTravelRange> =
    AutoMovieEngineAffordanceValidation.affordanceTravelRange(joint);
  const targetTravel: number = base + angle;
  const finish: ReturnType<typeof admitHumanNumericRange> = admitHumanNumericRange("angle", targetTravel, {
    kind: "range", minimum: minimum ?? null, maximum: maximum ?? null, unit: "deg",
  });
  if (!finish.success) return finish;
  const travel: IAutoMovieMotionHumanPreparedCurve = prepareHumanStopScalarCurve(
    { type: "stop", time: start, value: base },
    { type: "stop", time: end, value: finish.value },
  );
  const valueAt: (seconds: number) => number = prepareReadPreparedScalar(travel);
  const articulation: string = joint.id;
  const otherState: Readonly<Record<string, number>> = Object.fromEntries(
    Object.entries(state).filter(([id]: [string, number]): boolean =>
      AutoMovieEngineAffordanceArticulation.leader(sites, id) !== articulation,
    ),
  );
  const pose: NonNullable<typeof articulated> = articulated;
  type ReadSite = ReturnType<NonNullable<IAutoMovieMotionHumanPropReader["prepareSite"]>>;
  function place(film: number): ReturnType<ReadSite> {
    const errors: IAutoMovieMotionError[] = [];
    const warnings: IAutoMovieMotionError[] = [];
    const at: IAutoMovieAffordance | undefined = pose({
      ...otherState,
      [articulation]: valueAt(film - context.offset),
    }, (finding: IAutoMovieArchetypeError): void => {
      const located: IAutoMovieMotionError = locateHumanObjectFinding(finding, film);
      if (finding.severity === "warning") warnings.push(located);
      else errors.push(located);
    });
    if (at === undefined) {
      if (errors.length > 0) return { success: false, value: null, errors, warnings };
      return { ...refuseHumanMotion({
        kind: "affordance",
        axis: "target.site",
        value: target.site,
        reason: "the posed joint does not supply its mating contact",
        fix: "keep the named contact on the articulated model",
      }, film), warnings };
    }
    const value: IAutoMovieRigidTransform = AutoMovieEngineRigidTransform.prepareCompose(receiver.frame(film))({
      position: at.frame.translation,
      rotation: at.frame.rotation,
    });
    return errors.length > 0 ? { success: false, value, errors, warnings } : { success: true, value, warnings };
  }
  const reader: IAutoMovieMotionHumanPropReader = {
    ...receiver,
    // The forecast supplants the single site the tool reads while fitting.
    prepareSites: undefined,
    prepareSite(site: string): ReadSite {
      if (site === target.site) return place;
      if (receiver.prepareSite !== undefined) return receiver.prepareSite(site);
      return prepareHumanFrameScopeOther(context, target.entity, 0).prepareSite!(site);
    },
    restsThrough: (film: number): boolean => film <= context.offset + start && (receiver.restsThrough?.(film) ?? false),
  };
  const value: IPreparedArticulatedToolTarget = {
    drive: { prop: target.entity, articulation, travel },
    posed: {
      ...context,
      prop: (name: string): IAutoMovieMotionHumanPropReader => name === target.entity ? reader : context.prop(name),
    },
  };
  return { success: true, value };
}

/** The target site, clock and travel of an articulated tool. */
interface IArticulatedToolTarget {
  target: Required<IAutoMovieMotionFrameTargetSite>;
  start: number;
  end: number;
  angle: number;
}

/** The tool drive and the context carrying its posed target. */
interface IPreparedArticulatedToolTarget {
  drive: IAutoMovieMotionHumanPreparedDrive;
  posed: IAutoMovieMotionHumanActionContext;
}
