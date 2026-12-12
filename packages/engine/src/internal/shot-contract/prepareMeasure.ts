import type {
  IAutoMovieAuthoringDiagnostic,
  IAutoMovieResult,
  IAutoMovieShotContractSubjectReader,
  IAutoMovieShotPredicate,
} from "@automovie/interface";

/** Prepare the scalar measurement or forward its unresolved operands. */
export function prepareMeasure(
  reader: Pick<IAutoMovieShotContractSubjectReader, "prepareSpatial" | "prepareSpatialPair" | "prepareJointAngle">,
  predicate: IAutoMovieShotPredicate,
): IAutoMovieResult<(t: number) => number, IAutoMovieAuthoringDiagnostic, null> {
  if (predicate.kind === "position") {
    const position = reader.prepareSpatial(predicate.subject);
    return position.success
      ? { ...position, value: (t) => position.value(t)[predicate.axis] }
      : position;
  }
  if (predicate.kind === "distance") {
    const pair = reader.prepareSpatialPair(predicate.from, predicate.to);
    if (!pair.success) return pair;
    return {
      ...pair,
      value: (t) => {
        const { from, to } = pair.value(t);
        return Math.hypot(from.x - to.x, from.y - to.y, from.z - to.z);
      },
    };
  }
  return reader.prepareJointAngle(
    predicate.actor,
    predicate.bone,
    predicate.axis,
  );
}
