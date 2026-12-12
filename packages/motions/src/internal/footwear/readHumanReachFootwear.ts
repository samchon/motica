import type {
  AutoMovieHumanSide,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieResult,
} from "@automovie/interface";

import { wardrobeFinding } from "../apparel/hands/wardrobeFinding";
import type { HumanThreadInput } from "../apparel/overhead/HumanThreadInput";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";
import type { IHumanReachFootwear } from "./IHumanReachFootwear";

/** Admit the opening and handle names and bind the working limbs. */
export function readHumanReachFootwear(
  context: IAutoMovieMotionHumanActionContext,
  props: HumanThreadInput,
): IAutoMovieResult<IHumanReachFootwear, IAutoMovieMotionError, null> {
  const side: AutoMovieHumanSide = props.limb === "leftLeg" ? "left" : "right";
  const hand: AutoMovieHumanSide =
    props.held?.hand ?? (side === "left" ? "right" : "left");
  const off: boolean = props.direction === "off";
  if (props.opening !== "opening" || (off && props.held !== undefined))
    return refuseHumanMotion(wardrobeFinding(
      "opening",
      props.held?.site ?? props.opening,
      off
        ? "use the opening and let removal select its heel-counter grip"
        : "use the staged footwear's opening site",
    ));
  const site: string | undefined = props.held?.site;
  const selected =
    context.entry.holds[hand] === props.garment
      ? context.entry.holdSites?.[hand]
      : undefined;
  if (site !== undefined && selected !== undefined && site !== selected.site)
    return refuseHumanMotion(wardrobeFinding(
      "site",
      site,
      selected.site === undefined
        ? `the ${hand} hand has no recorded grip site for the staged footwear`
        : `the ${hand} hand holds the staged footwear at ${selected.site}`,
    ));
  const value: IHumanReachFootwear = {
    context: {
      ...context,
      params: { prop: props.garment },
      ...(site === undefined || selected !== undefined
        ? {}
        : {
            entry: {
              ...context.entry,
              holdSites: { ...context.entry.holdSites, [hand]: { site } },
            },
          }),
    },
    foot: side,
    hand,
    remove: off,
  };
  return { success: true, value };
}
