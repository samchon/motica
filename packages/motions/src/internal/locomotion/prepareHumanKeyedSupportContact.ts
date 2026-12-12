import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBase,
  IAutoMovieMotionHumanEffectorFoot,
  IAutoMovieMotionHumanProp,
  IAutoMovieMotionHumanPreparedContact,
  IAutoMovieResult,
} from "@automovie/interface";

import { prepareExternalHumanFrame } from "../reference-frames/prepareExternalHumanFrame";
import { readHumanPropBinding } from "../human-performance-reading/readHumanPropBinding";
import { withContactWarnings } from "../partner-contact/withContactWarnings";
import { isHumanWorldFrameTree } from "../reference-frames/isHumanWorldFrameTree";
import type { IHumanKeyedSupportContact } from "./IHumanKeyedSupportContact";
import type { IPrepareHumanKeyedSupportContactSurface as ISurface } from "./IPrepareHumanKeyedSupportContactSurface";
import { prepareHumanKeyedSupportContactOwner as owner } from "./prepareHumanKeyedSupportContactOwner";
import { prepareHumanKeyedSupportContactParameter as parameter } from "./prepareHumanKeyedSupportContactParameter";
import { prepareHumanKeyedSupportContactSurface as surface } from "./prepareHumanKeyedSupportContactSurface";

/** Bind an authored contact to the body's canonical region or sole socket. */
export function prepareHumanKeyedSupportContact<Instant extends string>(
  context: IAutoMovieMotionHumanActionContext,
  phases: IAutoMovieMotionHumanBase.ISupport<Instant>["phases"],
  contact: IAutoMovieMotionHumanBase.ISupportContact<Instant>,
  index: number,
): IAutoMovieResult<IHumanKeyedSupportContact, IAutoMovieMotionError, null> {
  const start: number = contact.start === undefined
    ? 0
    : phases.time(contact.start);
  const end: number = contact.end === undefined
    ? phases.end
    : phases.time(contact.end);
  const lift: number = contact.lift ?? 0.05;
  const axis: string = `contacts[${index}]`;
  if (start < 0 || end <= start || end > phases.end)
    return parameter(context, `${axis}.end`, end, "the support window must open before it closes inside the action", "give increasing instants inside the action");
  if (lift < 0)
    return parameter(context, `${axis}.lift`, lift, "a swing lift must be nonnegative", "give a nonnegative clearance in metres", start);
  if (contact.friction !== undefined && contact.friction < 0)
    return parameter(context, `${axis}.friction`, contact.friction, "the friction coefficient must be nonnegative", "give a nonnegative coefficient", start);
  const effector: IAutoMovieMotionHumanBase.ISupportEffector = contact.effector;
  const point: IAutoMovieMotionHumanEffectorFoot["point"] =
    effector.type === "foot" ? effector.point : undefined;
  if (point === "instep")
    return parameter(context, `${axis}.effector.point`, point, "a support bears on the sole, ball, heel or toe, not the instep", "name a sole, ball, heel or toe point", start);
  const shape: ReturnType<typeof surface> = surface(context, effector, axis, start);
  if (!shape.success) return shape;
  const shaped: ISurface = shape.value;
  const wholeFoot: boolean = effector.type === "foot" &&
    (point === undefined || point === "sole");
  const socket: IAutoMovieMotionHumanPreparedContact["socket"] =
    effector.type !== "foot"
      ? undefined
      : point === undefined || point === "sole"
        ? { type: "point", point: shaped.frame.point }
        : point;
  if (contact.kind === "grip" && effector.type !== "hand")
    return parameter(context, `${axis}.kind`, contact.kind, "only a hand can take a gripping support", "bear the body part or name the hand that grips", start);
  const read: ReturnType<typeof prepareExternalHumanFrame> = prepareExternalHumanFrame(
    context,
    contact.target,
  );
  const support: IAutoMovieMotionHumanPreparedContact["support"] = owner(
    context,
    contact.target,
  );
  const bound: ReturnType<typeof readHumanPropBinding> | undefined =
    support.kind === "prop" ? readHumanPropBinding(context, support.subject, start) : undefined;
  if (bound?.success === false) return withContactWarnings(bound, shape);
  const fixed: boolean = isHumanWorldFrameTree(contact.target) ||
    (bound !== undefined && fixedSite(bound.value.prop));
  const pivot: boolean = contact.kind === "pivot";
  if (pivot && (!fixed || (point !== "ball" && point !== "heel")))
    return parameter(context, `${axis}.kind`, contact.kind, "a pivot needs a fixed heel or ball contact", "address the heel or ball on stationary support", start);
  // A world target never moves: its frame is read once, here.
  const still: ReturnType<typeof read.at> | undefined = fixed
    ? read.at(start)
    : undefined;
  if (still?.success === false) return withContactWarnings(still, shape, bound);
  return withContactWarnings({
    success: true,
    value: {
      index,
      start,
      end,
      lift,
      friction: contact.friction,
      fixed: still?.value,
      wholeFoot,
      frame: shaped.frame,
      at: (t: number): ReturnType<typeof read.at> =>
        still === undefined ? read.at(t) : { success: true, value: still.value },
      window: {
        part: shaped.part,
        kind: pivot ? "pivot" : contact.kind === "grip"
          ? "grip"
          : shaped.part === "seat"
            ? "seat"
            : effector.type === "foot"
              ? "plant"
              : "bear",
        start: start / phases.end,
        end: end / phases.end,
        support,
        ...(shaped.region === undefined ? {} : { region: shaped.region }),
        ...(socket === undefined ? {} : { socket }),
      },
    },
  }, shape, bound, still);

  function fixedSite(prop: IAutoMovieMotionHumanProp): boolean {
    let target: IAutoMovieMotionHumanBase.ISupportContact<Instant>["target"] =
      contact.target;
    while (target.type === "offset") target = target.of;
    return (
      (target.type === "site" || target.type === "root") &&
      prop.fixed === true && prop.motion === undefined &&
      prop.hasArticulations !== true && prop.articulate === undefined &&
      prop.articulateSite === undefined && prop.poseAt === undefined &&
      prop.point === undefined
    );
  }
}
