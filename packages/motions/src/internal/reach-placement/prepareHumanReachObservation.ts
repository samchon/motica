import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPropReader,
  IAutoMovieRigidTransform,
} from "@automovie/interface";

import { prepareFirstHumanBinding } from "../reference-frames/prepareFirstHumanBinding";
import { readHumanFrameProp } from "../reference-frames/readHumanFrameProp";

/** Bind the observed prop's entry geometry for the nominal reach. */
export function prepareHumanReachObservation(
  context: IAutoMovieMotionHumanActionContext,
  entity: string,
): IAutoMovieMotionHumanActionContext {
  type SiteReader = ReturnType<NonNullable<IAutoMovieMotionHumanPropReader["prepareSite"]>>;
  type SitesReader = ReturnType<NonNullable<IAutoMovieMotionHumanPropReader["prepareSites"]>>;
  const time: number = context.offset;
  const prop: IAutoMovieMotionHumanPropReader | undefined = readHumanFrameProp(context, entity);
  if (prop === undefined) return context;
  const frame: () => IAutoMovieRigidTransform = prepareFirstHumanBinding((): IAutoMovieRigidTransform =>
    prop.frame(time),
  );
  const prepareSite: IAutoMovieMotionHumanPropReader["prepareSite"] =
    prop.prepareSite?.bind(prop);
  const prepareSites: IAutoMovieMotionHumanPropReader["prepareSites"] =
    prop.prepareSites?.bind(prop);
  // Each site reader is pinned to the observed second where its consumer
  // prepares it, once, in that consumer's own preparation.
  const read: IAutoMovieMotionHumanPropReader = {
    ...prop,
    frame,
    ...(prepareSite === undefined
      ? {}
      : {
          prepareSite(id: string): SiteReader {
            const at: SiteReader = prepareSite(id);
            return prepareFirstHumanBinding((): ReturnType<SiteReader> => at(time));
          },
        }),
    ...(prepareSites === undefined
      ? {}
      : {
          prepareSites(
            ids: readonly string[],
          ): SitesReader {
            const at: SitesReader = prepareSites(ids);
            return prepareFirstHumanBinding((): ReturnType<SitesReader> => at(time));
          },
        }),
  };
  return {
    ...context,
    prop: (subject: string): IAutoMovieMotionHumanPropReader =>
      subject === entity ? read : context.prop(subject),
  };
}
