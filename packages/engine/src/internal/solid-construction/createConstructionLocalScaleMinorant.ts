import type { IAutoMovieConstructionLocalScaleMinorant } from "@automovie/interface";

import { AutoMovieEngineMath } from "../../math/AutoMovieEngineMath";
import { createConstructionLocalScaleMinorantRefuse } from "./createConstructionLocalScaleMinorantRefuse";

export function createConstructionLocalScaleMinorant(
  lastField: readonly number[],
  forwardCaps: readonly IAutoMovieConstructionLocalScaleMinorant.ICap[],
  certifyColumn: IAutoMovieConstructionLocalScaleMinorant.Certify,
): IAutoMovieConstructionLocalScaleMinorant.IResult {
  if (lastField.length === 0)
    return createConstructionLocalScaleMinorantRefuse("input-field", null, "the field has no columns", lastField);
  for (let index: number = 0; index < lastField.length; ++index)
    if (lastField[index]! <= 0 || lastField[index]! > 1)
      return createConstructionLocalScaleMinorantRefuse(
        "input-field",
        index,
        "the field value must be in (0, 1]",
        lastField[index],
      );
  if (forwardCaps.length === 0)
    return createConstructionLocalScaleMinorantRefuse(
      "input-cap",
      null,
      "the field has no admitted forward constraints",
      forwardCaps,
    );
  const caps: Map<number, IAutoMovieConstructionLocalScaleMinorant.ICap> =
    new Map<number, IAutoMovieConstructionLocalScaleMinorant.ICap>();
  for (const cap of forwardCaps) {
    if (cap.index < 0 || cap.index >= lastField.length)
      return createConstructionLocalScaleMinorantRefuse(
        "input-cap",
        null,
        "a forward index is not an integer in the field",
        cap.index,
      );
    if (caps.has(cap.index))
      return createConstructionLocalScaleMinorantRefuse(
        "input-cap",
        cap.index,
        "the forward index is duplicated",
        cap.index,
      );
    if (cap.factor <= 0 || cap.factor > 1)
      return createConstructionLocalScaleMinorantRefuse(
        "input-cap",
        cap.index,
        "the admitted factor must be in (0, 1]",
        cap.factor,
      );
    if (cap.logarithm > 0)
      return createConstructionLocalScaleMinorantRefuse(
        "input-cap",
        cap.index,
        "the logarithmic upper bound must be nonpositive",
        cap.logarithm,
      );
    caps.set(cap.index, cap);
  }

  // F is the original admitted binary factor, not exp(log(F)). Recheck its
  // actual geometry before using its numeric constraint as a certificate.
  for (const cap of forwardCaps) {
    const reason: string | null = certifyColumn(cap.index, cap.factor, true);
    if (reason !== null) return createConstructionLocalScaleMinorantRefuse("held-certificate", cap.index, reason, cap.factor);
  }
  let ratio: number = 1;
  let violated: boolean = false;
  let limitingIndices: number[] = [];
  for (const cap of forwardCaps) {
    if (lastField[cap.index]! <= cap.factor) continue;
    violated = true;
    const quotient: number = cap.factor / lastField[cap.index]!;
    if (quotient <= 0 || quotient > 1)
      return createConstructionLocalScaleMinorantRefuse(
        "ratio",
        cap.index,
        "the violated-cap ratio is not in (0, 1]",
        quotient,
      );
    if (quotient < ratio) {
      ratio = quotient;
      limitingIndices = [cap.index];
    } else if (quotient === ratio) limitingIndices.push(cap.index);
  }
  const alpha: number = violated
    ? AutoMovieEngineMath.adjacentFloat64(ratio, false)
    : 1;
  if (alpha <= 0 || alpha > 1)
    return createConstructionLocalScaleMinorantRefuse(
      "alpha",
      null,
      "the single attenuation candidate is not in (0, 1]",
      alpha,
    );
  const field: number[] = [];
  for (let index: number = 0; index < lastField.length; ++index) {
    const factor: number = alpha * lastField[index]!;
    if (factor <= 0 || factor > 1)
      return createConstructionLocalScaleMinorantRefuse(
        "candidate-field",
        index,
        "the attenuated factor is not in (0, 1]",
        factor,
      );
    const cap: IAutoMovieConstructionLocalScaleMinorant.ICap | undefined =
      caps.get(index);
    if (cap !== undefined) {
      if (factor > cap.factor)
        return createConstructionLocalScaleMinorantRefuse(
          "candidate-cap",
          index,
          "the attenuated factor exceeds its admitted factor",
          factor,
        );
      if (Math.log(factor) > cap.logarithm)
        return createConstructionLocalScaleMinorantRefuse(
          "candidate-log",
          index,
          "the attenuated logarithm exceeds its existing upper bound",
          factor,
        );
    }
    field.push(factor);
  }

  // This second certificate is independent of held admission: even a
  // smaller Float64 factor must pass the owner's actual literal predicate.
  for (let index: number = 0; index < field.length; ++index) {
    const reason: string | null = certifyColumn(
      index,
      field[index]!,
      caps.has(index),
    );
    if (reason !== null)
      return createConstructionLocalScaleMinorantRefuse("candidate-certificate", index, reason, field[index]);
  }
  return { success: true, value: { field, alpha, limitingIndices } };
}
