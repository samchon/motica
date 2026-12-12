import {
  AutoMovieEngineQuaternion,
  AutoMovieEngineRigidTransform,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieAffordance,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPropReader,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";
import type { IHumanPropFrameReader } from "./IHumanPropFrameReader";

/**
 * Bind a known prop without looking its name up again in the performer registry.
 * Articulated sites supply their own findings. Rigid sites use the displayed root.
 */
export function prepareHumanPropReferenceReader(
  context: IAutoMovieMotionHumanActionContext,
  entity: string,
  prop: IAutoMovieMotionHumanPropReader,
): IHumanPropFrameReader {
  type CheckedSite = ReturnType<IHumanPropFrameReader["prepareSite"]>;
  type Site = (t: number) => IAutoMovieRigidTransform;
  function rawSite(site: string): Site | undefined {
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
    type: "prop",
    entity,
    prepareSite(site: string): CheckedSite {
      if (prop.prepareSite !== undefined) return prop.prepareSite(site);
      const raw: Site | undefined = rawSite(site);
      return (film: number): ReturnType<CheckedSite> =>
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
