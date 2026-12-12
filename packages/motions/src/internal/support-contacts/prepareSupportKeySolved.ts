import { AutoMovieEngineFilmTolerance } from "@automovie/engine";
import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanBodyFitTypes,
  IAutoMovieMotionHumanJacobian,
  IAutoMovieMotionHumanPosture,
  IAutoMovieResult,
} from "@automovie/interface";

import { HUMAN_BODY_FIT_PRICE } from "../body-fit/HUMAN_BODY_FIT_PRICE";
import type { IHumanBodyFitMeritEvaluation } from "../body-fit/IHumanBodyFitMeritEvaluation";
import type { IHumanBodyFitMeritMerit } from "../body-fit/IHumanBodyFitMeritMerit";
import { HumanFitPairs } from "../body-fit/pairs/HumanFitPairs";
import { prepareHumanBodyFitFit } from "../body-fit/prepareHumanBodyFitFit";
import { prepareHumanBodyFitMerit } from "../body-fit/prepareHumanBodyFitMerit";
import { prepareRaisedKneeSupport } from "../body-fit/prepareRaisedKneeSupport";
import { HUMAN_FIT_VARIABLES_BODY } from "../body-fit/variables/HUMAN_FIT_VARIABLES_BODY";
import { prepareHumanFitVariablesVector } from "../body-fit/variables/prepareHumanFitVariablesVector";
import { prepareSupportKeyHeels } from "../body-kinematics/prepareSupportKeyHeels";
import { prepareSupportSeed } from "../body-kinematics/prepareSupportSeed";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";
import { type ISupportKeyHeelsPlaced } from "../locomotion/ISupportKeyHeelsPlaced";
import { SUPPORT_KEY_BRACED } from "../locomotion/SUPPORT_KEY_BRACED";
import { admittedSupportPosture } from "../locomotion/admittedSupportPosture";
import type { ContactPoint } from "./ContactPoint";
import { type ISupportContactForm } from "./ISupportContactForm";
import { type ISupportContactPlaced } from "./ISupportContactPlaced";
import { type SupportContactForm } from "./SupportContactForm";
import { type SupportContactPlace } from "./SupportContactPlace";
import type { SupportKeySolve } from "./SupportKeySolve";
import { prepareBilateralSupport } from "./prepareBilateralSupport";
import { preparePairedFloorSupport } from "./preparePairedFloorSupport";
import { prepareSupportContactForm } from "./prepareSupportContactForm";

/**
 * The key posture on a set of contacts, refused where a contact misses.
 * Parameter body: The body.
 * Parameter miss: How far a contact may miss its target, millimetres.
 * Parameter form: The contact frames for the plan's unchanged body, including its
 * measured quiet-foot normals.
 * Parameter braced: Whether both hands brace on a rigid aid frame through the
 * plan, so the fit keeps the preferred posture's roll (`BRACED`).
 * Parameter fixedStation: A contact whose authored point must remain fixed.
 * Returns: The solver of one key.
 */
export function prepareSupportKeySolved(
  body: IAutoMovieMotionHumanBody,
  miss: number,
  form: SupportContactForm = prepareSupportContactForm(body),
  braced: boolean = false,
  fixedStation?: (contact: ISupportContactPlaced) => boolean,
  occurrence?: Pick<IAutoMovieMotionHumanActionContext, "subject" | "offset">,
): SupportKeySolve {
  const heels: ReturnType<typeof prepareSupportKeyHeels> =
    prepareSupportKeyHeels(body, miss);
  const variables: readonly IAutoMovieMotionHumanJacobian.IVariable[] = braced
    ? SUPPORT_KEY_BRACED
    : HUMAN_FIT_VARIABLES_BODY;
  const pairs: ReturnType<typeof HumanFitPairs> = HumanFitPairs(body);
  const vector: ReturnType<typeof prepareHumanFitVariablesVector> =
    prepareHumanFitVariablesVector(variables);
  const pairedFloor: ReturnType<typeof preparePairedFloorSupport> =
    preparePairedFloorSupport(body);
  const raisedKnee: ReturnType<typeof prepareRaisedKneeSupport> =
    prepareRaisedKneeSupport(body);
  const seedOf: ReturnType<typeof prepareSupportSeed> =
    prepareSupportSeed(body);
  const bilateral: ReturnType<typeof prepareBilateralSupport> =
    prepareBilateralSupport(body);
  const fit: ReturnType<typeof prepareHumanBodyFitFit> =
    prepareHumanBodyFitFit({
      body,
      // An unbraced fit keeps the default variable set, unchanged.
      ...(braced ? { variables } : {}),
    });
  return (
    preferred: IAutoMovieMotionHumanPosture,
    from: IAutoMovieMotionHumanPosture,
    contacts: readonly ISupportContactPlaced[],
    at: SupportContactPlace,
    label: string,
    swings: readonly IAutoMovieMotionHumanBodyFitTypes.ITarget[] = [],
    held: boolean = false,
    stancePrefer: boolean = false,
    earlier: readonly IAutoMovieMotionHumanPosture[] = [],
    second?: number,
  ): ReturnType<SupportKeySolve> => {
    const points: ContactPoint[] = contacts.map(at);
    const forms: ISupportContactForm[] = contacts.map(
      (c: ISupportContactPlaced, k: number): ISupportContactForm =>
        form(c)(points[k]!),
    );
    const bearing: RegExp[] = forms.flatMap(
      (f: ISupportContactForm): RegExp[] =>
        f.bearing === undefined ? [] : [f.bearing],
    );
    let floorIndex: number = 0;
    const floors: (number | undefined)[] = [];
    const film: number | undefined =
      second === undefined || occurrence === undefined ? undefined : occurrence.offset + second;
    for (const [k, form] of forms.entries()) {
      const bearing: RegExp | undefined = form.bearing;
      if (bearing !== undefined && !body.colliders.segments.some(({ bone, shapes }: typeof body.colliders.segments[number]): boolean =>
        bearing.test(bone) && shapes.length > 0))
        return missing(contacts[k]!, points[k]!);
      floors.push(bearing === undefined ? undefined : floorIndex++);
    }
    function missing(contact: ISupportContactPlaced, point: ContactPoint): IAutoMovieResult.IFailure<null, IAutoMovieMotionError> {
      return refuseHumanMotion({
        kind: "base",
        axis: "stances",
        performer: occurrence?.subject ?? "",
        value: { contact: contact.part, key: label },
        reason: `the body has no displayed bearing geometry for ${contact.part} at ${label}`,
        fix: "give the body a collider for that bearing region or author another support",
      }, film, point ?? undefined);
    }
    const holding: IAutoMovieMotionHumanBodyFitTypes.ITarget[] = [
      ...forms.map(
        (f: ISupportContactForm): IAutoMovieMotionHumanBodyFitTypes.ITarget =>
          f.target,
      ),
      ...heels(
        from,
        preferred,
        contacts.map(
          (contact: ISupportContactPlaced, k: number): ISupportKeyHeelsPlaced => ({
            contact,
            point: points[k]!,
          }),
        ),
        stancePrefer,
      ),
    ];
    const targets: IAutoMovieMotionHumanBodyFitTypes.ITarget[] = [
      ...holding,
      ...swings,
    ];
    // Select the less violated of the previous solution and the geometrically
    // placed preference before the one SQP solve. This is a seed selection,
    // not a retry: both candidates are measured on the same full merit rows.
    const merit: IHumanBodyFitMeritMerit = prepareHumanBodyFitMerit({
      body,
      posture: preferred,
      variables,
      targets,
      angles: [],
      bearing,
      pairs,
      key: vector(preferred),
      price: HUMAN_BODY_FIT_PRICE,
    });
    const stated: IHumanBodyFitMeritEvaluation = merit.evaluate(
      vector(preferred),
    );
    if (merit.holds(stated.misses))
      return { success: true, value: admittedSupportPosture(preferred, stated.r.written) };
    if (swings.length === 0) {
      const paired: ReturnType<typeof pairedFloor> = pairedFloor(
        preferred,
        from,
        contacts,
        targets,
        bearing,
        merit,
      );
      if (paired !== undefined) return { success: true, value: paired };
    }
    const previous: IHumanBodyFitMeritEvaluation =
      preferred === from ? stated : merit.evaluate(vector(from));
    if (held && merit.holds(previous.misses))
      return { success: true, value: admittedSupportPosture(from, previous.r.written) };
    let start: IAutoMovieMotionHumanPosture =
      stated.violation < previous.violation ? preferred : from;
    let least: number = Math.min(stated.violation, previous.violation);
    // An earlier key on the same parts already bore where this one is placed
    // when the stance returns to its places; it joins the same seed
    // selection, measured on the same merit rows.
    for (const seed of earlier) {
      const evaluated: IHumanBodyFitMeritEvaluation = merit.evaluate(
        vector(seed),
      );
      if (evaluated.violation < least) {
        start = seed;
        least = evaluated.violation;
      }
    }
    if (!merit.holds(previous.misses)) {
      if (swings.length === 0) {
        const closed: ReturnType<typeof raisedKnee> = raisedKnee(
          preferred,
          from,
          contacts,
          holding,
          bearing,
          merit,
        );
        if (closed !== undefined) return { success: true, value: closed };
      }
      const aligned: ReturnType<typeof seedOf> = seedOf(
        preferred,
        contacts,
        holding,
      );
      if (aligned !== undefined) {
        const corrected: IHumanBodyFitMeritEvaluation = merit.evaluate(
          vector(aligned),
        );
        if (merit.holds(corrected.misses))
          return { success: true, value: admittedSupportPosture(aligned, corrected.r.written) };
        if (corrected.violation < least) start = aligned;
      }
    }
    function fitted(
      on: IAutoMovieMotionHumanBodyFitTypes.ITarget[],
      seed: IAutoMovieMotionHumanPosture = start,
    ): IAutoMovieMotionHumanBodyFitTypes.IResult {
      return fit({
        posture: preferred,
        start: seed,
        targets: on,
        bearing,
      });
    }
    function misses(r: IAutoMovieMotionHumanBodyFitTypes.IResult): boolean {
      return contacts.some((_contact, k: number): boolean => {
        const gap: number | null = measured(r, k);
        return gap === null || gap > miss;
      });
    }
    function measured(r: IAutoMovieMotionHumanBodyFitTypes.IResult, k: number): number | null {
      const floor: number | undefined = floors[k];
      const height: number | null = floor === undefined ? 0 : r.bearing?.[floor] ?? null;
      return height === null ? null : Math.max(Math.abs(height), points[k] === null ? 0 : r.residuals[k]!.point);
    }
    // A stepping part's swing is an aim of the step, never one of what
    // bears: where its top cannot be reached with every contact kept (a
    // large body's leg brought forward from the hands and knees), the key
    // is the supports' posture without it, and a contact that misses there
    // is refused.
    let result: IAutoMovieMotionHumanBodyFitTypes.IResult = fitted(targets);
    if (swings.length > 0 && misses(result)) result = fitted(holding);
    // The preceding support can leave a limb against its range boundary.
    // The authored stance supplies its own articulation on the other side
    // of that boundary, even when its initial aggregate error is larger.
    if (start !== preferred && misses(result)) {
      const statedFit: IAutoMovieMotionHumanBodyFitTypes.IResult = fitted(
        holding,
        preferred,
      );
      if (!misses(statedFit)) result = statedFit;
    }
    // A three-support predecessor may be closer in aggregate while its
    // fourth limb is on the wrong side of a joint limit. A fully bilateral
    // support has a second physical branch from the already placed side.
    if (misses(result)) {
      const symmetric: ReturnType<typeof bilateral> = bilateral(
        from,
        contacts,
        forms.map(
          (form: ISupportContactForm): typeof form.target => form.target,
        ),
      );
      if (symmetric !== undefined) {
        const paired: IAutoMovieMotionHumanBodyFitTypes.IResult = fitted(
          holding,
          symmetric,
        );
        if (!misses(paired)) result = paired;
      }
    }
    const stations: readonly boolean[] | undefined =
      fixedStation === undefined ? undefined : contacts.map(fixedStation);
    const stationMiss: number = (1000 * AutoMovieEngineFilmTolerance.SITE) / 2;
    const missedPoint: boolean = points.some(
      (point: ContactPoint, k: number): boolean =>
        point !== null && result.residuals[k]!.point > miss,
    );
    if (missedPoint || stations?.some(
      (fixed: boolean, k: number): boolean =>
        fixed && result.residuals[k]!.point > stationMiss,
    ) === true) {
      // A soft angular preference can pull a bearing limb off its support.
      // In that case require the placed points together so fixing one
      // cannot free another. Floor regions without a point stay unconstrained
      // in the floor plane. A tighter station alone needs only its own lock.
      const angles: IAutoMovieMotionHumanBodyFitTypes.ITarget[] = [];
      const locked: IAutoMovieMotionHumanBodyFitTypes.ITarget[] = holding.map(
        (target: IAutoMovieMotionHumanBodyFitTypes.ITarget, k: number): IAutoMovieMotionHumanBodyFitTypes.ITarget => {
          if (stations?.[k] !== true &&
            (!missedPoint || k >= points.length || points[k] === null)) return target;
          const { normal, rotation, ...point } = target;
          if (normal !== undefined || rotation !== undefined)
            angles.push({ ...target, axes: [] });
          return { ...point, required: true };
        },
      );
      result = fitted([...locked, ...angles], result.posture);
    }
    for (const [k, contact] of contacts.entries()) {
      const limit: number = stations?.[k] === true ? stationMiss : miss;
      const gap: number | null = measured(result, k);
      if (gap === null) return missing(contact, points[k]!);
      if (gap > limit)
        return refuseHumanMotion({
          kind: "reach",
          performer: occurrence?.subject ?? "",
          axis: "stances",
          value: gap,
          reason: `the ${contact.part} misses its target by ${gap.toFixed(1)} mm at ${label}, past the ${limit} mm a contact may miss by`,
          fix: "move the target nearer the stance's other contacts, or add a stance between",
        }, film, points[k] ?? undefined);
    }
    return { success: true, value: result.posture };
  };
}
