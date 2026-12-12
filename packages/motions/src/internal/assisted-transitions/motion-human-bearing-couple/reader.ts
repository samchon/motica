import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPerformerReader,
  IAutoMovieResult,
} from "@automovie/interface";

import { readHumanPerformerBinding } from "../../human-performance-reading/readHumanPerformerBinding";
import type { CastRole } from "./CastRole";

/**
 * Another role's performer, refused on the role's axis when absent.
 */
export function reader(
  context: IAutoMovieMotionHumanActionContext,
  role: CastRole,
  subject: string,
): IAutoMovieResult<IAutoMovieMotionHumanPerformerReader, IAutoMovieMotionError, null> {
  const partner: ReturnType<typeof readHumanPerformerBinding> =
    readHumanPerformerBinding(context, subject);
  if (partner.success) return partner;
  return {
    ...partner,
    errors: partner.errors.map(
      (error: IAutoMovieMotionError): IAutoMovieMotionError =>
        ({ ...error, axis: `partners.${role}` }),
    ),
  };
}
