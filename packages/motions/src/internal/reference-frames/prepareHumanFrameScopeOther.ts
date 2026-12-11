import {
  AutoMovieEngineQuaternion,
  AutoMovieEngineRigidTransform,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieAffordance,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPerformerReader,
  IAutoMovieMotionHumanPropReader,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { IHumanFrameEntityReader } from "./IHumanFrameEntityReader";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";
import type { HumanFrameDelay } from "./HumanFrameDelay";
import { prepareHumanPerformerReferenceReader } from "./prepareHumanPerformerReferenceReader";
import { readHumanFramePerformer as performerOf } from "./readHumanFramePerformer";

/**
 * Another performer's or a prop's reader. A subject the context knows as a
 * performer is read as one; any other is read as a prop, whose reader refuses
 * a subject the performance does not place.
 */
export function prepareHumanFrameScopeOther(
  context: IAutoMovieMotionHumanActionContext,
  entity: string,
  delay: HumanFrameDelay,
): IHumanFrameEntityReader {
  const performer: IAutoMovieMotionHumanPerformerReader | undefined =
    performerOf(context, entity);
  if (performer !== undefined)
    return prepareHumanPerformerReferenceReader(entity, performer, delay);
  const prop: IAutoMovieMotionHumanPropReader = context.prop(entity);
  type Site = (t: number) => IAutoMovieRigidTransform;
  function rawSite(site: string): Site | undefined {
    const own: ((t: number) => IAutoMovieRigidTransform) | undefined =
      prop.prepareSite?.(site);
    if (own !== undefined)
      return (t: number): IAutoMovieRigidTransform => own(t);
    // A prop placed without a site reader is rigid: its declared
    // affordance's frame rides its displayed frame.
    const declared: IAutoMovieAffordance | undefined =
      prop.prop.affordances?.find(
        (a: IAutoMovieAffordance): boolean => a.id === site,
      );
    if (declared === undefined) {
      const point: IAutoMovieVector3 | undefined = prop.prop.points[site]?.point;
      if (point === undefined) return undefined;
      return (t: number): IAutoMovieRigidTransform => {
        const frame: IAutoMovieRigidTransform = prop.frame(t);
        return {
          position: AutoMovieEngineRigidTransform.preparePoint(frame)(point),
          rotation: AutoMovieEngineQuaternion.normalize(frame.rotation),
        };
      };
    }
    return (t: number): IAutoMovieRigidTransform => {
      const frame: IAutoMovieRigidTransform = prop.frame(t);
      return {
        position: AutoMovieEngineVector3.add(
          frame.position,
          AutoMovieEngineQuaternion.rotateVector(
            frame.rotation,
            declared.frame.translation,
          ),
        ),
        rotation: AutoMovieEngineQuaternion.normalize(
          AutoMovieEngineQuaternion.multiply(
            frame.rotation,
            declared.frame.rotation,
          ),
        ),
      };
    };
  }
  return {
    entity,
    prepareSiteResult(site: string): ReturnType<NonNullable<typeof prop.prepareSiteResult>> {
      if (prop.prepareSiteResult !== undefined) return prop.prepareSiteResult(site);
      const raw: Site | undefined = rawSite(site);
      return (film: number): ReturnType<ReturnType<NonNullable<typeof prop.prepareSiteResult>>> =>
        raw !== undefined
          ? { success: true, value: raw(film) }
          : refuseHumanMotion({
              performer: context.subject,
              kind: "affordance",
              axis: "target.site",
              value: site,
              reason: entity + " has no site " + site,
              fix: "name a declared point or affordance on the prop",
            }, film);
    },
    root: (t: number): IAutoMovieRigidTransform => prop.frame(t),
    link: (link: string): never => {
      throw new Error(`The prop ${entity} has no rig link ${link} to read`);
    },
    site: (site: string): Site => {
      const raw: Site | undefined = rawSite(site);
      if (raw === undefined) throw new Error("Unknown site " + site + " on prop " + entity);
      return raw;
    },
    segment: (link: string): never => {
      throw new Error(`The prop ${entity} has no rig link ${link} to read`);
    },
    rate: (): (() => null) => (): null => null,
    cycle: (): undefined => undefined,
    instant: (): undefined => undefined,
    claims: (): [] => [],
    restsThrough: (t: number): boolean => prop.restsThrough?.(t) ?? false,
  };
}
