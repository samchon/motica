import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanColliders,
  IAutoMovieMotionHumanPerformerReader,
  IAutoMovieMotionHumanPropReader,
  IAutoMoviePhysicalShape,
  IAutoMovieRigidTransform,
} from "@automovie/interface";

import { prepareHumanColliderPlacementPlace } from "../collider-placement/prepareHumanColliderPlacementPlace";
import { HUMAN_PERFORMANCE_PROP_MATERIAL } from "../material-contact/site/HUMAN_PERFORMANCE_PROP_MATERIAL";
import type { IHumanPerformancePropMaterialReader } from "../material-contact/site/IHumanPerformancePropMaterialReader";
import { readHumanFrameProp } from "../reference-frames/readHumanFrameProp";
import type { IHumanClearanceSubjectReader } from "./IHumanClearanceSubjectReader";
import type { IHumanClearanceSubjectsLaid } from "./IHumanClearanceSubjectsLaid";
import { humanClearanceSubjectsPerformerOf } from "./humanClearanceSubjectsPerformerOf";
import { prepareHumanClearanceSubjectsEntityMissing as missing } from "./prepareHumanClearanceSubjectsEntityMissing";

/**
 * Bind another entity's collider profile on first demand. Only its pose or
 * externally posed material is read at a film second.
 */
export function prepareHumanClearanceSubjectsEntity(
  context: IAutoMovieMotionHumanActionContext,
  id: string,
): IHumanClearanceSubjectReader | undefined {
  const performer: IAutoMovieMotionHumanPerformerReader | undefined =
    humanClearanceSubjectsPerformerOf(context, id);
  if (performer !== undefined) {
    const { bones, segments }: typeof performer.body.colliders = performer.body.colliders;
    if (segments.length === 0) return undefined;
    const place: ReturnType<typeof prepareHumanColliderPlacementPlace> =
      prepareHumanColliderPlacementPlace(segments, (_: IAutoMovieMotionHumanColliders.ISegment, index: number): number => index);
    const readBones: ReturnType<IAutoMovieMotionHumanPerformerReader["prepareBones"]> =
      performer.prepareBones(bones);
    return {
      profile: segments,
      read: (t: number): ReturnType<IHumanClearanceSubjectReader["read"]> => {
        const clear: IHumanClearanceSubjectsLaid["clear"] = place(readBones(t));
        return clear.length === 0
          ? missing(id, context.subject, t)
          : { success: true, value: { clear, external: [] } };
      },
    };
  }
  const prop: IHumanPerformancePropMaterialReader | undefined =
    readHumanFrameProp(context, id);
  if (prop === undefined) return undefined;
  const rest: readonly IAutoMoviePhysicalShape[] | undefined = prop.prop.shapes;
  const fixed: boolean =
    prop.snapshot === undefined ||
    prop[HUMAN_PERFORMANCE_PROP_MATERIAL]?.fixed === true;
  function prepareShapes(
    shapes: readonly IAutoMoviePhysicalShape[],
  ): readonly Omit<IAutoMovieMotionHumanColliders.IExternal, "pose">[] {
    return shapes.map(
      (
        shape: IAutoMoviePhysicalShape,
      ): Omit<IAutoMovieMotionHumanColliders.IExternal, "pose"> => ({
        subject: id,
        part: shape.id,
        shapes: [shape],
      }),
    );
  }
  if (fixed && !rest?.length) return undefined;
  const profile:
    | readonly Omit<IAutoMovieMotionHumanColliders.IExternal, "pose">[]
    | undefined = fixed ? prepareShapes(rest!) : undefined;
  return {
    ...(profile === undefined ? {} : { profile }),
    read: (t: number): ReturnType<IHumanClearanceSubjectReader["read"]> => {
      const snapshot: IAutoMovieMotionHumanPropReader.ISnapshot | undefined =
        fixed ? undefined : prop.snapshot?.(t);
      const shapes: readonly IAutoMoviePhysicalShape[] | undefined = snapshot === undefined ? rest : snapshot.posed.shapes;
      if (profile === undefined && !shapes?.length) return missing(id, context.subject, t);
      const rows: readonly Omit<IAutoMovieMotionHumanColliders.IExternal, "pose">[] =
        profile ?? prepareShapes(shapes!);
      const pose: IAutoMovieRigidTransform = snapshot?.frame ?? prop.frame(t);
      return { success: true, value: {
        clear: [],
        external: rows.map(
          (
            row: Omit<IAutoMovieMotionHumanColliders.IExternal, "pose">,
          ): IAutoMovieMotionHumanColliders.IExternal => ({ ...row, pose }),
        ),
      } };
    },
  };
}
