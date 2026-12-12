import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/** Report the authored string geometry that prevents a contact. */
export function refuseInstrumentStringContact(
  site: string,
  reason: string,
  string: string,
  performer?: string,
  filmTime?: number,
): ReturnType<typeof refuseHumanMotion> {
  return refuseHumanMotion({
    performer: performer ?? "",
    kind: "affordance",
    axis: "instrument.prop",
    value: site,
    reason: `${string}: ${reason}`,
    fix: "supply the instrument's rigid string, fret and soundboard contacts",
  }, filmTime);
}
