import type {
  IAutoMovieAffordance,
  IAutoMovieMotionFrameTarget,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanGrip,
  IAutoMovieMotionHumanOperateDrive,
  IAutoMovieMotionHumanPropReader,
  IAutoMovieResult,
} from "@automovie/interface";

import { preparePart as operateDrivePreparePart } from "../object-affordances/operation/operate-drive/preparePart";
import type { IDriven } from "./IDriven";
import { mechanismOf } from "./mechanismOf";
import { readProp } from "./readProp";

/**
 * The articulation a drive's target rides, when it is a site of a prop that
 * articulates by the mechanism's kind (`operateDrive.preparePart`); none otherwise.
 */
export function articulation<Instant extends string>(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanGrip.IDrive<Instant>,
): IAutoMovieResult<IDriven | undefined, IAutoMovieMotionError, null> {
  const target: IAutoMovieMotionFrameTarget = props.target;
  if (target.type !== "site" || target.entity === undefined) return { success: true, value: undefined };
  const reader: IAutoMovieMotionHumanPropReader | undefined = readProp(
    context,
    target.entity,
  );
  if (reader === undefined) return { success: true, value: undefined };
  const prepared: ReturnType<typeof operateDrivePreparePart> =
    operateDrivePreparePart(
      context,
      { kind: "prop", subject: target.entity, point: target.site },
      0,
      mechanismOf(props.mechanism.type).kind,
    );
  if (!prepared.success) return prepared;
  const part: IAutoMovieMotionHumanOperateDrive.IPart | undefined = prepared.value;
  if (part === undefined) return { ...prepared, value: undefined };
  const value: IDriven = {
    prop: part.prop,
    articulation: part.articulation,
    base: part.base,
    declared: reader.prop.affordances?.find(
      (a: IAutoMovieAffordance): boolean => a.id === part.articulation,
    ),
    line: part.line,
  };
  return { ...prepared, value };
}
