import type { IAutoMovieMotionError, IAutoMovieResult } from "@automovie/interface";
import type { IFramedSubjects } from "./IFramedSubjects";
import type { IHumanClearanceFramedReader } from "./IHumanClearanceFramedReader";

export function readFramedSubjects(
  framed: readonly (IHumanClearanceFramedReader | undefined)[],
  film: number,
): IAutoMovieResult<IFramedSubjects, IAutoMovieMotionError> {
  const errors: IAutoMovieMotionError[] = [];
  const warnings: IAutoMovieMotionError[] = [];
  const value: IFramedSubjects = framed.map((frame: IHumanClearanceFramedReader | undefined): IFramedSubjects[number] => {
    if (frame === undefined) return undefined;
    const result: ReturnType<typeof frame.read> = frame.read(film);
    if (!result.success) errors.push(...result.errors);
    warnings.push(...(result.warnings ?? []));
    return result.value;
  });
  return errors.length === 0
    ? { success: true, value, ...(warnings.length === 0 ? {} : { warnings }) }
    : { success: false, value, errors, ...(warnings.length === 0 ? {} : { warnings }) };
}
