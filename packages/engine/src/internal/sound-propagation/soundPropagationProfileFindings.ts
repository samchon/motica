import type { IAutoMovieConstraintError, IAutoMovieSoundPropagationProfile } from "@automovie/interface";

import { productionSoundFinding } from "../sound-rendering/productionSoundFinding";

/** Admit shared propagation properties before calculating an event's arrival. */
export function soundPropagationProfileFindings(
  profile: IAutoMovieSoundPropagationProfile,
): readonly IAutoMovieConstraintError[] {
  const errors: IAutoMovieConstraintError[] = [];
  if (profile.speedOfSoundMetersPerSecond <= 0)
    errors.push(productionSoundFinding("range", "$input.profile.speedOfSoundMetersPerSecond", profile.speedOfSoundMetersPerSecond,
      "A positive speed in metres per second", "sound propagation speed must be positive",
      "Declare a positive speed for the propagation medium."));
  if (profile.distanceGain.coefficient < 0)
    errors.push(productionSoundFinding("range", "$input.profile.distanceGain.coefficient", profile.distanceGain.coefficient,
      "A nonnegative distance coefficient", "sound propagation distance coefficient must be non-negative",
      "Supply a distance gain that does not amplify sound with distance."));
  if (profile.assumptions.length === 0 || profile.assumptions.some((value: string): boolean => value.trim().length === 0))
    errors.push(productionSoundFinding("type", "$input.profile.assumptions", profile.assumptions,
      "One or more nonblank physical assumptions",
      "sound propagation profile must state non-blank physical assumptions",
      "State the physical assumptions of the selected propagation profile."));
  if (profile.spectral.kind !== "none" && profile.spectral.absorptionDbPerMeter < 0)
    errors.push(productionSoundFinding("range", "$input.profile.spectral.absorptionDbPerMeter", profile.spectral.absorptionDbPerMeter,
      "A nonnegative absorption in decibels per metre",
      "sound propagation high-frequency absorption must be non-negative",
      "Supply an attenuation per metre from the propagation medium."));
  return errors;
}
