import { AutoMovieEngineRigidTransform } from "@automovie/engine";
import type {
  IAutoMovieMotionFrameTarget,
  IAutoMovieMotionFrameTargetOffset,
  IAutoMovieMotionFrameTargetWorn,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanProp,
  IAutoMovieMotionHumanPropReader,
} from "@automovie/interface";

import type { IEntityReader } from "./IEntityReader";
import type { EntityStage } from "./EntityStage";
import { ORIGIN } from "./ORIGIN";
import {
  prepareFirstHumanBinding,
} from "./prepareFirstHumanBinding";
import { prepareRefusedFrameTarget } from "./prepareRefusedFrameTarget";
import { readHumanValidation } from "../human-refusal-diagnostics/readHumanValidation";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/**
 * Place a prop on the wearer's displayed bone through its authored offset.
 * Express a sampled site in the prop's frame at the same film second before composing.
 * A holder or mount takes precedence over wear.
 */
export function prepareWornFrameTarget(
  context: IAutoMovieMotionHumanActionContext,
  target: IAutoMovieMotionFrameTargetWorn,
): EntityStage {
  const bound: ReturnType<typeof readHumanValidation<IAutoMovieMotionHumanPropReader>> =
    readHumanValidation(undefined, (): IAutoMovieMotionHumanPropReader => context.prop(target.prop));
  if (!bound.success) return prepareRefusedFrameTarget(context.subject, bound);
  const reader: IAutoMovieMotionHumanPropReader = bound.value;
  const wear: IAutoMovieMotionHumanProp.IWorn | undefined = reader.prop.worn;
  function refuse(film: number): ReturnType<typeof refuseHumanMotion> {
    return refuseHumanMotion({
      kind: "participant",
      axis: "target.prop",
      value: target.prop,
      performer: context.subject,
      reason: `nobody wears ${target.prop} at ${film} s`,
      fix: "put the prop on in an earlier action, or name it held or by its root",
    }, film);
  }
  if (wear === undefined) {
    const read: IEntityReader = {
      shape: { type: "world", transform: ORIGIN },
      at: refuse,
    };
    return (): IEntityReader => read;
  }
  const bone: IAutoMovieMotionFrameTargetOffset<IAutoMovieMotionFrameTarget.IEntity> =
    {
      type: "offset",
      of: {
        type: "link",
        ...(wear.subject === context.subject ? {} : { entity: wear.subject }),
        link: wear.bone,
      },
      transform: wear.offset,
    };
  const site: string | undefined = target.site;
  type ReadSite = ReturnType<NonNullable<IAutoMovieMotionHumanPropReader["prepareSite"]>>;
  const prepareSite: (() => ReadSite | undefined) | undefined =
    site === undefined
      ? undefined
      : prepareFirstHumanBinding((): ReadSite | undefined => {
          return reader.prepareSite?.(site);
        });
  const read: IEntityReader = {
    shape:
      site === undefined
        ? bone
        : { type: "offset", of: bone, transform: ORIGIN },
    at: (film: number): ReturnType<IEntityReader["at"]> => {
      if (
        reader.holderAt?.(film) !== undefined ||
        reader.mountAt?.(film) !== undefined
      )
        return refuse(film);
      if (site === undefined) return { success: true, value: bone };
      const point: ReturnType<ReadSite> | undefined =
        prepareSite?.()?.(film);
      if (point === undefined)
        return refuseHumanMotion({
          kind: "affordance",
          axis: "target.site",
          value: site,
          performer: context.subject,
          reason: `${target.prop} has no site ${site}`,
          fix: "name a site the prop declares, or its origin",
        }, film);
      if (!point.success) return { ...point, value: null };
      return {
        ...point,
        value: {
          type: "offset",
          of: bone,
          transform: AutoMovieEngineRigidTransform.prepareRelative(
            reader.frame(film),
          )(point.value),
        },
      };
    },
  };
  return (): IEntityReader => read;
}
