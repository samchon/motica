import { AutoMovieEngineLoftViewSource } from "@automovie/engine";
import type {
  IAutoMovieHumanSiteControls,
  IAutoMovieLoftViewSource,
} from "@automovie/interface";

/**
 * Own one explicit native preparation for an original scalar declaration.
 * Replacing a scalar requires a new supplier; unchanged contact readers share
 * the same admitted physical-parameter coefficients and refusal.
 */
export function humanSiteControlsNative(
  name: string,
  scalars: IAutoMovieLoftViewSource.IInput,
): IAutoMovieHumanSiteControls.IControls["field"] {
  let retained: IAutoMovieLoftViewSource.ISource | undefined;
  return (): IAutoMovieLoftViewSource.ISource => {
    if (retained !== undefined) return retained;
    const admitted: IAutoMovieLoftViewSource.IResult | null =
      AutoMovieEngineLoftViewSource.create(scalars);
    if (admitted === null || !admitted.success)
      throw new Error(
        `The actual ${name} has no direct original field: ${JSON.stringify(admitted)}`,
      );
    retained = admitted.value;
    return retained;
  };
}
