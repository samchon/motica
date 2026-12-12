import { IAutoMovieSoundPropagationProfile } from "@automovie/interface";

/**
 * Copy the selected propagation profile for the plan.
 *
 * A later change to the caller's profile leaves the plan's unchanged.
 *
 * @param profile The selected profile.
 * @returns A copy whose distance gain, spectral terms and assumptions are its
 *   own.
 */
export function clonePropagationProfile(
  profile: IAutoMovieSoundPropagationProfile,
): IAutoMovieSoundPropagationProfile {
  return {
    ...profile,
    distanceGain: { ...profile.distanceGain },
    spectral: { ...profile.spectral },
    assumptions: [...profile.assumptions],
  };
}
