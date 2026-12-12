import type { IAutoMoviePhysicalProfile, IAutoMoviePhysicalSimulationInput } from "@automovie/interface";

/** Index an admitted simulation's profiles by their body names. */
export function indexPhysicalSimulationProfiles(
  input: IAutoMoviePhysicalSimulationInput.IInput,
): Record<string, IAutoMoviePhysicalProfile> {
  const profiles: Record<string, IAutoMoviePhysicalProfile> = Object.create(null);
  for (const body of input.bodies) profiles[body.id] = body.profile;
  return profiles;
}
