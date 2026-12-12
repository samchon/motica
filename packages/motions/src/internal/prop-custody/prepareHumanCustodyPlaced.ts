import type {
  AutoMovieHumanoidBone,
  AutoMovieHumanoidRegion,
  IAutoMovieMotionFrameTarget,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanCustody,
  IAutoMovieMotionHumanCustodyWear,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionPropWearLink,
  IAutoMovieResult,
} from "@automovie/interface";

import type { IHumanCustodyWorn } from "./IHumanCustodyWorn";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/**
 * The records a placement leaves from the ratio it lands at: a wear on its
 * bone (with its tie), a mount on its socket; a rest leaves the prop where it
 * was laid, so it leaves none.
 *
 * Return the wear target and tie findings before recording the transfer.
 */
export function prepareHumanCustodyPlaced(
  context: IAutoMovieMotionHumanActionContext,
  prop: string,
  destination: IAutoMovieMotionHumanCustody.IDestination,
  bond: IAutoMovieMotionHumanCustody.IBond | undefined,
  ratio: number,
  filmTime: number,
): IAutoMovieResult<Pick<IAutoMovieMotionHumanPreparedPart, "wears" | "mounts">, IAutoMovieMotionError, null> {
  switch (destination.type) {
    case "rest":
      return { success: true, value: { wears: [], mounts: [] } };
    case "wear": {
      const wearing: ReturnType<typeof humanCustodyWorn> = humanCustodyWorn(context, destination, filmTime);
      const tiedTo: ReturnType<typeof humanCustodyLink> | undefined = bond === undefined ? undefined : humanCustodyLink(bond, filmTime);
      if (!wearing.success || tiedTo?.success === false) return {
        success: false,
        value: null,
        errors: [
          ...(wearing.success ? [] : wearing.errors),
          ...(tiedTo?.success === false ? tiedTo.errors : []),
        ],
      };
      const tied: {
        wearer?: string;
        link?: IAutoMovieMotionPropWearLink;
      } = {
        ...(wearing.value.wearer === context.subject
          ? {}
          : { wearer: wearing.value.wearer }),
        ...(tiedTo === undefined ? {} : { link: tiedTo.value }),
      };
      return { success: true, value: {
        wears: [{ prop, bone: wearing.value.bone, start: ratio, ...tied }],
        mounts: [],
      } };
    }
    case "mount":
      return { success: true, value: {
        wears: [],
        mounts: [
          {
            prop,
            onto: destination.entity,
            point: destination.site,
            start: ratio,
          },
        ],
      } };
  }
}

/**
 * The wearer and bone a worn prop rides: a link or a point along a link
 * names its bone, a site names a touch region, whose bone the wearer's body
 * surfaces give.
 *
 * Return `affordance` on `target.on` when the wearer lacks the region.
 */
function humanCustodyWorn(
  context: IAutoMovieMotionHumanActionContext,
  destination: IAutoMovieMotionHumanCustodyWear,
  filmTime: number,
): IAutoMovieResult<IHumanCustodyWorn, IAutoMovieMotionError, null> {
  const wearer: string = destination.on.entity ?? context.subject;
  const body: IAutoMovieMotionHumanBody =
    wearer === context.subject ? context.body : context.performer(wearer).body;
  if (destination.on.type === "link" || destination.on.type === "segment")
    return { success: true, value: { wearer, bone: destination.on.link as AutoMovieHumanoidBone } };
  const regions: IAutoMovieMotionHumanBody["surfaces"]["regions"] =
    body.surfaces.regions;
  const region: AutoMovieHumanoidRegion = destination.on
    .site as AutoMovieHumanoidRegion;
  const found: { bone: AutoMovieHumanoidBone } | undefined = regions[region];
  if (found === undefined)
    return refuseHumanMotion({
      kind: "affordance",
      axis: "target.on",
      value: destination.on.site,
      feasible: { kind: "alternatives", values: Object.keys(regions) },
      reason: `${wearer} has no body region named ${destination.on.site} to wear the prop on`,
      fix: "wear the prop on one of the wearer's body regions, or on a bone with a link",
    }, filmTime);
  return { success: true, value: { wearer, bone: found.bone } };
}

/**
 * A slack tie from a worn prop, as the performance keeps it: to the
 * wearer's bone (a link target), to a prop's site (a chair's back rail) or
 * to a world point.
 *
 * Return `parameter` on `bond.to` for an incompatible frame.
 */
function humanCustodyLink(
  bond: IAutoMovieMotionHumanCustody.IBond,
  filmTime: number,
): IAutoMovieResult<IAutoMovieMotionPropWearLink, IAutoMovieMotionError, null> {
  const to: IAutoMovieMotionFrameTarget = bond.to;
  if (to.type === "link")
    return { success: true, value: {
      type: "bone",
      bone: to.link as AutoMovieHumanoidBone,
      slack: bond.length,
    } };
  if (to.type === "site" && to.entity !== undefined)
    return { success: true, value: {
      type: "target",
      target: { kind: "prop", subject: to.entity, point: to.site },
      slack: bond.length,
    } };
  if (to.type === "world")
    return { success: true, value: {
      type: "target",
      target: { kind: "point", at: to.transform.position, frame: "world" },
      slack: bond.length,
    } };
  return refuseHumanMotion({
    kind: "parameter",
    axis: "bond.to",
    value: to.type,
    feasible: { kind: "alternatives", values: ["link", "site", "world"] },
    reason: "a worn prop is tied to a bone, a prop's site or a world point",
    fix: "tie the prop to a bone with a link target, a prop's site or a world point",
  }, filmTime);
}
