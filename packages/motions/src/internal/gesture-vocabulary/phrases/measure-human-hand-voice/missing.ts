import { refuseHumanMotion } from "../../../human-refusal-diagnostics/refuseHumanMotion";

/** Refuse an instrument site the prop does not declare. */
export function missing(prop: string, site: string, reason: string): ReturnType<typeof refuseHumanMotion> {
  return refuseHumanMotion({
    kind: "affordance",
    axis: "instrument.prop",
    value: site,
    reason: `${prop}: ${reason}`,
    fix: `supply the instrument site "${site}"`,
  });
}
