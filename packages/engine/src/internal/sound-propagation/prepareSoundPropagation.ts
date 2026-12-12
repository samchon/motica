import type {
  IAutoMovieConstraintError,
  IAutoMovieDeriveSoundPropagation,
  IAutoMovieProductionSoundEvent,
  IAutoMovieResult,
} from "@automovie/interface";

import { productionSoundFinding } from "../sound-rendering/productionSoundFinding";
import { soundPropagationProfileFindings } from "./soundPropagationProfileFindings";

/** Locate invalid propagation inputs and measure the arrival of an admitted emission. */
export function prepareSoundPropagation(
  props: IAutoMovieDeriveSoundPropagation.IProps,
  profileFindings?: readonly IAutoMovieConstraintError[],
): IAutoMovieResult<NonNullable<IAutoMovieProductionSoundEvent["propagation"]>, IAutoMovieConstraintError, null> {
  const errors: IAutoMovieConstraintError[] = [];
  function range(
    path: string,
    value: number,
    expected: string,
    reason: string,
    fix: string,
  ): void {
    errors.push(productionSoundFinding("range", `$input.${path}`, value, expected, reason, fix));
  }
  if (props.distanceMeters < 0)
    range("distanceMeters", props.distanceMeters, "Nonnegative distance in metres",
      "sound propagation distance must be non-negative", "Supply the measured source-listener distance.");
  if (props.emissionFrame < 0)
    range("emissionFrame", props.emissionFrame, "An integer of at least zero",
      "sound propagation emission frame must be an integer at least 0", "Place the emission inside the film.");
  if (props.segmentEndFrame <= props.emissionFrame)
    range("segmentEndFrame", props.segmentEndFrame, "An exclusive frame after emission",
      `sound propagation segment end frame must be an integer at least ${props.emissionFrame + 1}`,
      "Keep the emission before the segment ends.");
  if (props.fps <= 0)
    range("fps", props.fps, "A positive frame rate",
      "sound propagation frame rate must be positive", "Supply the film's actual output frame rate.");
  if (props.totalFrames < 1)
    range("totalFrames", props.totalFrames, "A film with at least one frame",
      "sound propagation total frames must be an integer at least 1", "Supply the actual frame count of the film.");
  if (props.totalFrames > 0 && props.emissionFrame >= props.totalFrames)
    range("emissionFrame", props.emissionFrame, "A frame inside the film",
      "sound propagation emission frame lies outside the film", "Place the emission before the exclusive film end.");
  if (props.totalFrames > 0 && props.segmentEndFrame > props.totalFrames)
    range("segmentEndFrame", props.segmentEndFrame, "An exclusive frame at or before the end of the film",
      "sound propagation segment end lies outside the film", "Fit the segment within the film's frame count.");
  const { profile }: IAutoMovieDeriveSoundPropagation.IProps = props;
  errors.push(...(profileFindings ?? soundPropagationProfileFindings(profile)));
  if (errors.length !== 0) return { success: false, value: null, errors };

  const delaySeconds: number = props.distanceMeters / profile.speedOfSoundMetersPerSecond;
  const arrivalFrame: number = props.emissionFrame + Math.round(delaySeconds * props.fps);
  if (arrivalFrame >= props.totalFrames)
    return { success: false, value: null, errors: [productionSoundFinding(
      "temporal", "$input.distanceMeters", props.distanceMeters, "An arrival on the film's frame grid",
      `sound propagation arrival frame ${arrivalFrame} lies outside the ${props.totalFrames}-frame film`,
      "Extend the film to contain the arrival or change the emission position or time.",
    )] };
  const crossed: boolean = arrivalFrame >= props.segmentEndFrame;
  const boundary: NonNullable<IAutoMovieProductionSoundEvent["propagation"]>["boundary"] = crossed
    ? profile.segmentBoundary === "carry-across-cut" ? "carried-across-cut" : "trimmed-at-segment"
    : "inside-segment";
  const highFrequencyGain: number | null = profile.spectral.kind === "none" ? null
    : Math.pow(10, (-profile.spectral.absorptionDbPerMeter * props.distanceMeters) / 20);
  return { success: true, value: {
    profile: profile.id, arrivalFrame, arrivalTimeSeconds: arrivalFrame / props.fps,
    distanceGain: 1 / (1 + profile.distanceGain.coefficient * props.distanceMeters * props.distanceMeters),
    highFrequencyGain, boundary,
  } };
}
