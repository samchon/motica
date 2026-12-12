import { readHumanPropBinding } from "../human-performance-reading/readHumanPropBinding";
import { locateHumanFrameFailure } from "./locateHumanFrameFailure";
import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanFrame,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { IHumanMaterialContactFace } from "../material-contact/geometry/IHumanMaterialContactFace";
import type { IHumanPreparedMaterialContactSite } from "../material-contact/site/IHumanPreparedMaterialContactSite";
import { prepareHumanMaterialContact } from "../material-contact/site/prepareHumanMaterialContact";
import { prepareFirstHumanBinding } from "./prepareFirstHumanBinding";

/** Read a prop's surface in its current frame with a caller-owned outline. */
export function prepareHumanReferenceFace(
  context: IAutoMovieMotionHumanActionContext,
  props: Pick<IAutoMovieMotionHumanFrame.IFaceProps, "prop" | "site">,
): (t: number) => IAutoMovieResult<IAutoMovieMotionHumanFrame.IFace | null, IAutoMovieMotionError, null> {
  type Read = (t: number) => IAutoMovieResult<IAutoMovieMotionHumanFrame.IFace | null, IAutoMovieMotionError, null>;
  const bind: () => Read = prepareFirstHumanBinding((): Read => {
    const prop: ReturnType<typeof readHumanPropBinding> =
      readHumanPropBinding({ prop: context.prop }, props.prop);
    if (!prop.success)
      return (t: number): ReturnType<Read> =>
        locateHumanFrameFailure(prop, context.subject, context.offset + t);
    const sited: ReturnType<typeof prepareHumanMaterialContact> =
      prepareHumanMaterialContact(prop.value, props.site);
    return (t: number): ReturnType<Read> => {
      const site: IHumanPreparedMaterialContactSite | undefined = sited(context.offset + t);
      if (site === undefined) return { success: true, value: null };
      const opening: ReturnType<typeof site.opening> = site.opening();
      if (!opening.success) return { ...opening, value: null };
      const read: IHumanMaterialContactFace = opening.value;
      return { ...opening, value: {
        frame: {
          position: { ...read.frame.position },
          rotation: { ...read.frame.rotation },
        },
        outline: read.outline.map(
          (point: IAutoMovieVector3): IAutoMovieVector3 => ({ ...point }),
        ),
      } };
    };
  });
  return (t: number): ReturnType<Read> => bind()(t);
}
