import { withContactWarnings } from "../partner-contact/withContactWarnings";
import { AutoMovieEngineRigidTransform } from "@automovie/engine";
import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionHumanPropReader,
  IAutoMovieRigidTransform,
} from "@automovie/interface";

import { AutoMovieMotionHumanAuthoring } from "../../authoring/AutoMovieMotionHumanAuthoring";
import { readAdmittedHumanPosture } from "../reference-frames/readAdmittedHumanPosture";
import { prepareHumanBeneathObservation } from "../reference-frames/prepareHumanBeneathObservation";
import { prepareLiveHumanFrame } from "../reference-frames/prepareLiveHumanFrame";
import { prepareHumanFrame } from "../reference-frames/prepareHumanFrame";

/** Read the prop from the hand turning it while planning the incoming grip. */
export function withTurningProp(
  context: IAutoMovieMotionHumanActionContext,
  turn: IAutoMovieMotionHumanPreparedPart,
  prop: string,
  end: number,
): IAutoMovieMotionHumanActionContext {
  const under: IAutoMovieMotionHumanActionContext =
    AutoMovieMotionHumanAuthoring.over(context, [turn]);
  const beneath: ReturnType<typeof prepareHumanBeneathObservation> = prepareHumanBeneathObservation(under, end);
  const held: (t: number) => IAutoMovieRigidTransform = prepareHumanFrame(
    context, { type: "held", prop },
  )(readAdmittedHumanPosture(beneath)).pose;
  const moving: ReturnType<typeof prepareLiveHumanFrame> = prepareLiveHumanFrame(context, { type: "held", prop });
  function observe(film: number): ReturnType<typeof moving.at> {
    const t: number = film - context.offset;
    const posture: ReturnType<typeof beneath> = beneath(t);
    if (!posture.success) return posture;
    return withContactWarnings(moving.at((): typeof posture.value => posture.value, t), posture);
  }
  const before: IAutoMovieMotionHumanPropReader = context.prop(prop);
  const frame: IAutoMovieMotionHumanPropReader["frame"] =
    (t: number): IAutoMovieRigidTransform => held(t - context.offset);
  const reader: IAutoMovieMotionHumanPropReader = {
    ...before,
    frame,
    restsThrough: (): boolean => false,
    ...(before.snapshot === undefined ? {} : {
      snapshot: (t: number): IAutoMovieMotionHumanPropReader.ISnapshot => ({
        ...before.snapshot!(t),
        frame: frame(t),
      }),
    }),
    ...(before.prepareSite === undefined ? {} : {
      prepareSite(site: string): ReturnType<NonNullable<typeof before.prepareSite>> {
        const read: ReturnType<NonNullable<typeof before.prepareSite>> = before.prepareSite!(site);
        return (t: number): ReturnType<typeof read> => {
          const result: ReturnType<typeof read> = read(t);
          if (result.value === null) return result;
          const placed: ReturnType<typeof observe> = observe(t);
          if (!placed.success) return withContactWarnings({
            ...placed, errors: [...(result.success ? [] : result.errors), ...placed.errors],
          }, result);
          const local: IAutoMovieRigidTransform = AutoMovieEngineRigidTransform.prepareRelative(before.frame(t))(result.value);
          return withContactWarnings({
            ...result, value: AutoMovieEngineRigidTransform.prepareCompose(placed.value)(local),
          }, placed);
        };
      },
    }),
    ...(before.prepareSites === undefined ? {} : {
      prepareSites(
        sites: readonly string[],
      ): ReturnType<NonNullable<typeof before.prepareSites>> {
        const read: ReturnType<NonNullable<typeof before.prepareSites>> = before.prepareSites!(sites);
        return (t: number): ReturnType<typeof read> => {
          const result: ReturnType<typeof read> = read(t);
          if (result.value === null) return result;
          const placed: ReturnType<typeof observe> = observe(t);
          if (!placed.success) return withContactWarnings({
            ...placed, errors: [...(result.success ? [] : result.errors), ...placed.errors],
          }, result);
          const into: ReturnType<typeof AutoMovieEngineRigidTransform.prepareCompose> = AutoMovieEngineRigidTransform.prepareCompose(placed.value);
          const out: ReturnType<typeof AutoMovieEngineRigidTransform.prepareRelative> = AutoMovieEngineRigidTransform.prepareRelative(before.frame(t));
          return withContactWarnings({ ...result, value: result.value.map(
            (site: IAutoMovieRigidTransform): IAutoMovieRigidTransform => into(out(site)),
          ) }, placed);
        };
      },
    }),
  };
  return {
    ...under,
    prop: (subject: string): IAutoMovieMotionHumanPropReader =>
      subject === prop ? reader : context.prop(subject),
  };
}
