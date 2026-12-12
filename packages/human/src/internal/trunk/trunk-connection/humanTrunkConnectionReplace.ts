import {
  AutoMovieEngineViewOutline,
  AutoMovieEngineViewOutlineRead,
  AutoMovieEngineViewParameter,
} from "@automovie/engine";
import type {
  IAutoMovieViewOutline,
  IAutoMovieViewPart,
} from "@automovie/interface";

import type { HumanTrunkConnectionScalar } from "./HumanTrunkConnectionScalar";
import { humanResultReason } from "../../result/humanResultReason";

/**
 * Reproduce every old polynomial span by its value/two jets, changing only this
 * named boundary in the same source clock.
 */
export function humanTrunkConnectionReplace(
  outline: IAutoMovieViewPart.IOutline,
  ends: IAutoMovieViewOutline.IEnds,
  at: number,
  target: HumanTrunkConnectionScalar,
): IAutoMovieViewPart.IOutline {
  const preparedResult: IAutoMovieViewOutline.IResult =
    AutoMovieEngineViewOutline.create(outline, ends);
  if (!preparedResult.success) throw new Error(humanResultReason(preparedResult));
  const prepared: IAutoMovieViewOutline.IOutline = preparedResult.value;
  if (
    !prepared.knots.some(
      (k: IAutoMovieViewPart.IKnot): boolean => k.station === at,
    )
  )
    throw new Error("Connection is not an existing source partition");
  const span: number =
    AutoMovieEngineViewParameter.at(prepared.parameter, prepared.domain[1]) -
    AutoMovieEngineViewParameter.at(prepared.parameter, prepared.domain[0]);
  const inverse: [number, number] | null = AutoMovieEngineViewParameter.inverseJet(
    prepared.parameter,
    at,
  );
  if (inverse === null || span <= 0)
    throw new Error("Connection needs a regular source-coordinate transfer");
  const knots: IAutoMovieViewPart.IKnot[] = prepared.knots.map(
    (knot: IAutoMovieViewPart.IKnot): IAutoMovieViewPart.IKnot => {
      const oldResult = AutoMovieEngineViewOutlineRead.at(
        prepared,
        knot.station,
      );
      if (!oldResult.success) throw new Error(humanResultReason(oldResult));
      const old = oldResult.value;
      const own: boolean = knot.station === at;
      const first: number = own ? target[1] * inverse[0] : old.parameterJet[0];
      const second: number = own
        ? target[2] * inverse[0] ** 2 + target[1] * inverse[1]
        : old.parameterJet[1];
      return {
        site: knot.site,
        station: knot.station,
        value: own ? target[0] : old.value,
        jet: { first: first * span, second: second * span * span },
      };
    },
  );
  return { ...outline, parameter: prepared.parameter, knots };
}
