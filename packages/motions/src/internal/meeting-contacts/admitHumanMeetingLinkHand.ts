import { AutoMovieEngineBoneIndex } from "@automovie/engine";
import type {
  IAutoMovieMotionError,
  IAutoMovieResult,
  AutoMovieHumanoidRegion,
  IAutoMovieHumanoidSurfaces,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanMeeting,
  IAutoMovieMotionHumanPerformerReader,
} from "@automovie/interface";

import type { IHumanMeetingLinkHand } from "./IHumanMeetingLinkHand";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/** Check the held and receiving surfaces are representable in a contact window. */
export function admitHumanMeetingLinkHand(
  context: IAutoMovieMotionHumanActionContext,
  other: IAutoMovieMotionHumanPerformerReader,
  partner: string,
  hold: IAutoMovieMotionHumanMeeting.ILinkHold,
  index: number,
): IAutoMovieResult<IHumanMeetingLinkHand, IAutoMovieMotionError, null> {
  const { effector, on, kind }: IAutoMovieMotionHumanMeeting.ILinkHold = hold;
  const axis: string = `holds[${index}]`;
  if (effector.type !== "hand")
    return refuseHumanMotion({
      kind: "parameter",
      axis: `${axis}.effector`,
      value: effector,
      reason: "this link needs hand surfaces or one supported segment bearing hold",
      fix: "choose a hand or stage an elbow, forearm or sternum bearing hold",
    });
  const { side, surface = "palm" }: typeof effector = effector;
  const suffix: "Left" | "Right" = side === "left" ? "Left" : "Right";
  const bone: IHumanMeetingLinkHand["bone"] = `${side}Hand`;
  if (context.body.chains[`${side}Arm`] === undefined)
    return refuseHumanMotion({
      kind: "reach",
      axis,
      value: side,
      reason: `the performer lacks a complete ${side} arm chain`,
      fix: "choose the hand of a complete arm chain",
    });
  const held: string | undefined = context.entry.holds[side];
  if (held !== undefined)
    return refuseHumanMotion({
      kind: "affordance",
      axis: `${axis}.effector`,
      value: held,
      reason: `the ${side} hand already holds ${held}`,
      fix: "free the hand before linking it to the partner",
    });
  const region: AutoMovieHumanoidRegion | undefined =
    surface === "palm" || surface === "handBack" || surface === "wrist"
      ? `${surface}${suffix}`
      : undefined;
  const local: IAutoMovieHumanoidSurfaces.IFrame | undefined =
    region !== undefined
      ? context.body.surfaces.regions[region]
      : surface === "grip" && kind === "grip"
        ? context.body.surfaces.sockets[`grip${suffix}`]
        : undefined;
  if (local?.bone !== bone)
    return refuseHumanMotion({
      kind: "parameter",
      axis: `${axis}.effector.surface`,
      value: surface,
      reason: "the hold needs a rigid surface on the hand bone that its contact kind can report",
      fix: "choose the palm, back of the hand, wrist, or a grip socket for a grip",
    });
  if (on.entity !== undefined && on.entity !== partner)
    return refuseHumanMotion({
      kind: "parameter",
      axis: `${axis}.on.entity`,
      value: on.entity,
      feasible: { kind: "alternatives", values: [partner] },
      reason: "the receiving region must belong to the link's partner",
      fix: "name the partner or omit the target entity",
    });
  const site: AutoMovieHumanoidRegion = on.site as AutoMovieHumanoidRegion;
  const regions: IAutoMovieHumanoidSurfaces.ISurfaces["regions"] =
    other.body.surfaces.regions;
  if (
    !Object.hasOwn(regions, site) ||
    other.body.rest[AutoMovieEngineBoneIndex[regions[site].bone]] === undefined
  )
    return refuseHumanMotion({
      kind: "affordance",
      axis: `${axis}.on.site`,
      value: on.site,
      reason: `${partner} lacks that contact region`,
      fix: "choose a body region on the named partner",
    });
  return {
    success: true,
    value: {
      effector,
      kind,
      bone,
      local: local.point,
      region,
      site,
      surface: regions[site],
      target: { ...on, entity: partner },
      input: `meeting.link.${side}.${partner}.${site}`,
      axis,
    },
  };
}
