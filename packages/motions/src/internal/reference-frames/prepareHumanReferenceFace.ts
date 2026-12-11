import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanFrame,
  IAutoMovieMotionHumanPropReader,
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
  const sited: () => ReturnType<typeof prepareHumanMaterialContact> =
    prepareFirstHumanBinding((): ReturnType<typeof prepareHumanMaterialContact> => {
      const prop: IAutoMovieMotionHumanPropReader = context.prop(props.prop);
      return prepareHumanMaterialContact(prop, props.site);
    });
  return (t: number): IAutoMovieResult<IAutoMovieMotionHumanFrame.IFace | null, IAutoMovieMotionError, null> => {
    const film: number = context.offset + t;
    const site: IHumanPreparedMaterialContactSite | undefined = sited()(film);
    if (site === undefined) return { success: true, value: null };
    const opening: ReturnType<typeof site.openingResult> = site.openingResult();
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
}
