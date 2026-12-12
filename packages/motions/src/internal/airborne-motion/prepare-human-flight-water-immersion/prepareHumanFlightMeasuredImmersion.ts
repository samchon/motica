import type { IFootProfile as IPrepareHumanFlightWaterImmersionFootProfile } from "./IFootProfile";
import type { IImmersionClock as IPrepareHumanFlightWaterImmersionImmersionClock } from "./IImmersionClock";
import type { IImmersionEntry as IPrepareHumanFlightWaterImmersionImmersionEntry } from "./IImmersionEntry";
import { prepareImmersion } from "./prepareImmersion";

/** Place a measured foot entry and admit the stop of its 14 markers. */
export function prepareHumanFlightMeasuredImmersion(
  release: number,
  entry: IPrepareHumanFlightWaterImmersionImmersionEntry,
  clock: IPrepareHumanFlightWaterImmersionImmersionClock,
  profile: Omit<IPrepareHumanFlightWaterImmersionFootProfile, "lead">,
  offset: number,
): ReturnType<typeof prepareImmersion> {
  return prepareImmersion(release, entry, clock, {
    lead: "foot",
    ...profile,
  }, offset);
}
