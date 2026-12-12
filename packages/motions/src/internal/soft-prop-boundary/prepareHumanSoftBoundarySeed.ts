import { AutoMovieEngineRigidTransform } from "@automovie/engine";
import type {
  IAutoMovieArchetypeError,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanObject,
  IAutoMovieMotionHumanProp,
  IAutoMovieRigidTransform,
  IAutoMovieResult,
  IAutoMovieSoftAnchorBinding,
  IAutoMovieSoftBodyDomain,
  IAutoMovieVector3,
} from "@automovie/interface";

import { findHumanProp } from "../action-placement";
import {
  prepareHumanPerformanceProp,
} from "../human-performance-reading/prepareHumanPerformanceProp";
import { toHumanMotionError } from "../human-refusal-diagnostics/toHumanMotionError";
import { prepareDrivenHumanObject } from "../object-articulation/prepareDrivenHumanObject";
import { createHumanCordRestParticles } from "../object-cords/createHumanCordRestParticles";
import type { IHumanPerformanceState } from "../performance-state/IHumanPerformanceState";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/** Seed the first placed cord and keep its subsequent model spans for replay. */
export function prepareHumanSoftBoundarySeed(
  state: IHumanPerformanceState,
  domain: IAutoMovieMotionHumanProp.ISoftDomain,
  span: IAutoMovieMotionHumanProp.ISoftSpan | undefined,
  count: number,
): IAutoMovieResult<IHumanSoftBoundarySeedResult, IAutoMovieMotionError, IHumanSoftBoundarySeedResult | null> {
  if (span === undefined) return { success: true, value: { seed: domain } };
  if (!("lattice" in domain)) {
    const refused: ReturnType<typeof refuseHumanMotion> = refuseHumanMotion({
        kind: "parameter",
        axis: "softSpan",
        value: span.id,
        reason: `the indexed cloth ${domain.id} has no lattice cord endpoints`,
        fix: "bind the cloth's individual particles with authored anchors",
      });
    return { ...refused, value: { seed: domain } };
  }

  const owner: IAutoMovieMotionHumanProp | undefined = findHumanProp(state, span.owner)?.prop;
  if (owner === undefined)
    return refuseHumanMotion({
      kind: "affordance", axis: "softSpan.owner", value: span.owner,
      reason: `no placed prop owns the model span ${span.id}`,
      fix: "bind the cord to the prop that declares its span",
    }, 0);
  const placed: ReturnType<typeof prepareHumanSoftPlacedSpan> = prepareHumanSoftPlacedSpan(state, domain, span, owner);
  const first: ReturnType<typeof placed> = placed(0);
  if (!first.success) return first;
  const initial: IAutoMovieMotionHumanObject.ISpanEnds = first.value;
  const rest: ReturnType<typeof createHumanCordRestParticles> | undefined = span.length === undefined
    ? undefined
    : createHumanCordRestParticles(
            span.id,
            initial,
            span.length,
            domain.lattice.rows - 1,
            domain.solver.gravity,
          );
  const warnings: IAutoMovieMotionError[] = [...(first.warnings ?? []), ...(rest?.warnings ?? [])];
  const spans: IAutoMovieMotionHumanObject.ISpanEnds[] = [initial];
  if (rest?.success === false) return { ...rest, value: { seed: domain, spans }, ...notices() };
  const seed: IAutoMovieSoftBodyDomain = rest === undefined ? domain : { ...domain, rest: rest.value };
  const dt: number = domain.solver.fixedStepDuration;
  for (let step: number = 1; step <= count; ++step) {
    const sampled: ReturnType<typeof placed> = placed(step * dt);
    warnings.push(...(sampled.warnings ?? []));
    if (!sampled.success) return { ...sampled, value: { seed, spans }, ...notices() };
    spans.push(sampled.value);
  }
  return { success: true, value: { seed, spans }, ...notices() };

  function notices(): Pick<ReturnType<typeof prepareHumanSoftBoundarySeed>, "warnings"> {
    return warnings.length === 0 ? {} : { warnings };
  }
}

/**
 * The record of `IHumanPerformanceSoftBoundarySeedResult`'s site.
 */
type IHumanSoftBoundarySeedResult = {
  seed: IAutoMovieMotionHumanProp.ISoftDomain;
  spans?: readonly IAutoMovieMotionHumanObject.ISpanEnds[];
};

/**
 * The owner's span ends in world metres, from one prop frame and at most one
 * posed model read.
 */
function prepareHumanSoftPlacedSpan(
  state: IHumanPerformanceState,
  domain: IAutoMovieSoftBodyDomain,
  binding: IAutoMovieMotionHumanProp.ISoftSpan,
  owner: IAutoMovieMotionHumanProp,
): (t: number) => IAutoMovieResult<IAutoMovieMotionHumanObject.ISpanEnds, IAutoMovieMotionError, null> {
  const from: IAutoMovieSoftAnchorBinding | undefined =
    domain.anchors[0]?.binding;
  const to: IAutoMovieSoftAnchorBinding | undefined =
    domain.anchors[1]?.binding;
  const displayed: ReturnType<typeof prepareHumanPerformanceProp> =
    prepareHumanPerformanceProp(state, binding.owner);
  const driven: ReturnType<typeof prepareDrivenHumanObject> = prepareDrivenHumanObject(state, owner);
  return (t: number): IAutoMovieResult<IAutoMovieMotionHumanObject.ISpanEnds, IAutoMovieMotionError, null> => {
    const frame: IAutoMovieRigidTransform = displayed(t);
    const posed: IAutoMovieMotionHumanProp.IPosed | undefined = driven(t);
    const point: (local: IAutoMovieVector3) => IAutoMovieVector3 =
      AutoMovieEngineRigidTransform.preparePoint(frame);
    if (posed !== undefined) {
      if (posed.span === undefined)
        return refuseHumanMotion({
          kind: "affordance", axis: "softSpan.id", value: binding.id,
          reason: `prop ${binding.owner} has no posed span endpoints`,
          fix: "attach the cord to a prop that supplies the displayed span",
        }, t, frame.position);
      const ends: ReturnType<NonNullable<typeof posed.span>> = posed.span(binding.id);
      const warnings: readonly IAutoMovieMotionError[] = (ends.warnings ?? []).map(report);
      const notices: Pick<ReturnType<ReturnType<typeof prepareHumanSoftPlacedSpan>>, "warnings"> =
        warnings.length === 0 ? {} : { warnings };
      return ends.success
        ? { success: true, value: { from: point(ends.value.from), to: point(ends.value.to) }, ...notices }
        : { success: false, value: null, errors: ends.errors.map(report), ...notices };
    }
    if (
      from?.kind !== "node" ||
      to?.kind !== "node" ||
      from.node !== binding.owner ||
      to.node !== binding.owner
    )
      return refuseHumanMotion({
        kind: "affordance", axis: "softSpan", value: binding.id,
        reason: `cord ${domain.id} needs both of its model span anchors`,
        fix: "bind both ends to the prop that owns the cord span",
      }, t, frame.position);
    return { success: true, value: { from: point(from.offset), to: point(to.offset) } };

    function report(source: IAutoMovieArchetypeError): IAutoMovieMotionError {
      return toHumanMotionError({
        kind: "affordance", axis: source.path, value: source.value,
        feasible: source.feasible, reason: source.reason, fix: source.fix, source,
      }, source.location?.filmTime ?? t, source.location?.point ?? frame.position, source.severity);
    }
  };
}
