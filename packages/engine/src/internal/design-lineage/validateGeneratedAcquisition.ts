import type {
  IAutoMovieGeneratedAcquisition,
  IAutoMovieValidateGeneratedAcquisition,
  IAutoMovieConstraintValidation,
  IAutoMovieViolationCollector,
} from "@automovie/interface";

import { AutoMovieEngineSha256DigestPattern } from "../../validation/AutoMovieEngineSha256DigestPattern";
import { AutoMovieEngineViolationCollector } from "../validation-diagnostics/AutoMovieEngineViolationCollector";

export function validateGeneratedAcquisition(
  props: IAutoMovieValidateGeneratedAcquisition.IProps,
): IAutoMovieConstraintValidation {
  const acquisition: IAutoMovieGeneratedAcquisition = props.acquisition;
  const out: IAutoMovieViolationCollector =
    new AutoMovieEngineViolationCollector();
  const root: string = "$input";
  out.nonEmpty(`${root}.provider`, acquisition.provider, "generator provider");
  out.nonEmpty(`${root}.model`, acquisition.model, "generator model");
  if (acquisition.prompt !== null && acquisition.prompt.trim() === "")
    out.push(
      "type",
      `${root}.prompt`,
      "generator prompt must be null or non-blank",
      acquisition.prompt,
    );
  for (const key of ["promptDigest", "outputDigest"] as const)
    if (!AutoMovieEngineSha256DigestPattern.test(acquisition[key]))
      out.push(
        "type",
        `${root}.${key}`,
        `${key} must be a lowercase "sha256:" hex digest, but was ${String(acquisition[key])}`,
        acquisition[key],
      );
  for (let index: number = 0; index < acquisition.inputs.length; ++index) {
    const input: string | undefined = acquisition.inputs[index];
    if (input === undefined) {
      out.push(
        "type",
        `${root}.inputs[${index}]`,
        "a resident generator input slot must contain its declared path",
        input,
      );
      continue;
    }
    out.nonEmpty(
      `${root}.inputs[${index}]`,
      input,
      "generator input asset path",
    );
  }
  if (props.digest !== null && acquisition.outputDigest !== props.digest)
    out.push(
      "type",
      `${root}.outputDigest`,
      `generated output digest ${acquisition.outputDigest} does not match the current bytes ${props.digest}`,
      acquisition.outputDigest,
    );
  if (
    acquisition.seed !== null &&
    Math.abs(acquisition.seed) > Number.MAX_SAFE_INTEGER
  )
    out.push(
      "range",
      `${root}.seed`,
      `a recorded seed must lie within the exact integer range a provider could have used, but was ${acquisition.seed}`,
      acquisition.seed,
    );
  else if (acquisition.reproducible && acquisition.seed === null)
    out.push(
      "type",
      `${root}.seed`,
      "a reproducible generation must record the seed that reproduces it",
      acquisition.seed,
    );
  else if (!acquisition.reproducible && acquisition.seed !== null)
    out.warn(
      "type",
      `${root}.seed`,
      "a seed recorded against an irreproducible generation is not a replay handle",
      acquisition.seed,
    );
  return out.toValidation();
}
