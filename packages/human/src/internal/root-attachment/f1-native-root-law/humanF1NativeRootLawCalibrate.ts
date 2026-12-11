import { humanCalibratedValue } from "../../result/humanCalibratedValue";
import {
  AutoMovieEngineConstructionPortCurve,
  AutoMovieEngineLoftViewFullSource,
  AutoMovieEngineNaturalSpline,
} from "@automovie/engine";
import type {
  AutoMovieVector3Tuple,
  IAutoMovieConstructionSplitBand,
  IAutoMovieHumanF1NativeRoot,
  IAutoMovieLoftViewFullSource,
  IAutoMovieSolidSurface,
} from "@automovie/interface";

import { readOriginalHumanF1RootLevels } from "../f1-native-root-level/readOriginalHumanF1RootLevels";
import { humanResultReason } from "../../result/humanResultReason";

/** Original source controls and exact existing operator correspondence, prepared once without lofting. */
export function humanF1NativeRootLawCalibrate(
  input: IAutoMovieHumanF1NativeRoot.IOriginal,
): IAutoMovieHumanF1NativeRoot.ICalibration {
  if (input.count < 4 || input.rails.length === 0)
    throw new Error(
      "complete original root clock/rail required: " + input.name,
    );
  const parentReader: IAutoMovieLoftViewFullSource.IReader =
    humanCalibratedValue(AutoMovieEngineLoftViewFullSource.create(input.parent));
  const childReader: IAutoMovieLoftViewFullSource.IReader =
    humanCalibratedValue(AutoMovieEngineLoftViewFullSource.create(input.child));
  const charts: [number, number][] =
    AutoMovieEngineConstructionPortCurve.chart(
      input.loop,
      input.count,
    ).addresses;
  const parent: AutoMovieVector3Tuple[] = charts.map(
    ([s, t]: [number, number]): AutoMovieVector3Tuple =>
      humanCalibratedValue(parentReader.point(s, t)),
  );
  const childRail: (phase: number) => number =
    input.rails.length === 1
      ? (): number => input.rails[0]!
      : AutoMovieEngineNaturalSpline.periodic([...input.rails]);
  const side: IAutoMovieConstructionSplitBand.ISide = {
    surface: surface(input.child.name, childReader),
    station: input.rails[0]!,
    into: 1,
    along: (phase: number): ReturnType<NonNullable<IAutoMovieConstructionSplitBand.ISide["along"]>> => ({ success: true, value: childRail(phase) }),
  };
  const phasesResult = AutoMovieEngineConstructionPortCurve.correspondence(
    side,
    parent,
    input.correspondence,
  );
  if (!phasesResult.success)
    throw new Error(input.name + ": original " + humanResultReason(phasesResult));
  const phases: number[] = phasesResult.value;
  const child: AutoMovieVector3Tuple[] = phases.map(
    (phase: number): AutoMovieVector3Tuple =>
      humanCalibratedValue(childReader.point(childRail(phase), phase)),
  );
  const level: IAutoMovieHumanF1NativeRoot.ILevelOriginal =
    readOriginalHumanF1RootLevels(input, parentReader, charts, parent);
  return {
    input,
    charts,
    parent,
    child,
    childPhases: phases,
    childRail,
    level,
  };
}

const turn: number = 2 * Math.PI;

/**
 * Direct complete native source adapter used only by the existing original clock calculation.
 */
function surface(
  name: string,
  reader: IAutoMovieLoftViewFullSource.IReader,
): IAutoMovieSolidSurface {
  return {
    name,
    period: turn,
    orientation: 1,
    domain: [...reader.domain],
    point: reader.point,
    jet: reader.jet,
  };
}
