import { withContactWarnings } from "../partner-contact/withContactWarnings";
import type {
  AutoMovieHumanoidBone,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBindPartner,
  IAutoMovieMotionHumanBindPartnerLink,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanPrepared,
  IAutoMovieResult,
} from "@automovie/interface";

import { AutoMovieMotionHumanAuthoring } from "../../authoring/AutoMovieMotionHumanAuthoring";
import { AutoMovieMotionHumanFrame } from "../../authoring/AutoMovieMotionHumanFrame";
import { partner as admitHumanBindingPartner } from "../law/admit-human-binding/partner";
import { planDressPartner } from "./planDressPartner";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/**
 * Bind another performer with a held restraint: handcuffs closed on a wrist and
 * linked to the other wrist, a rope round the ankles, a wrist tied to a
 * chair's back rail. The binder carries the restraint to the partner's region
 * and lays it there as a dressing does (`dressPartner`), worn on the bone under
 * the region from its arrival, with a slack tie
 * (`AutoMovieMotionHumanCustody.place`'s `bond`) to the link's other end: the
 * partner's other region's bone, or a scene target. The performance then keeps
 * the bound parts within the slack until a later grip takes the restraint off.
 *
 * Events: `stroke` as the restraint is worn, `relax` as the arm starts back.
 *
 * Refusals: `parameter` on `link.slack` for a negative slack and on
 * `link.region` for a link to the bone the restraint is worn on; the
 * dressing's refusals.
 */
export function bindPartner(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanBindPartner>,
): IAutoMovieResult<IAutoMovieMotionHumanPrepared, IAutoMovieMotionError, IAutoMovieMotionHumanPrepared | null> {
  const link: IAutoMovieMotionHumanBindPartnerLink = admitHumanBindingPartner(
    context.params.link,
  );
  if (link.slack < 0)
    return refuseHumanMotion({
      kind: "parameter",
      axis: "link.slack",
      value: link.slack,
      reason: "a binding's slack is a length of zero or more",
      fix: "give the chain's or the rope's free length in metres",
    });
  const regions: IAutoMovieMotionHumanBody["surfaces"]["regions"] =
    context.performer(context.params.partner).body.surfaces.regions;
  const worn: AutoMovieHumanoidBone = regions[context.params.region].bone;
  if (link.type === "region" && regions[link.region].bone === worn)
    return refuseHumanMotion({
      kind: "parameter",
      axis: "link.region",
      value: link.region,
      reason: "the linked region lies on the bone the restraint is worn on",
      fix: "link a region of another limb, such as the other wrist",
    });
  const target: ReturnType<typeof AutoMovieMotionHumanFrame.of> =
    link.type === "region"
      ? { success: true, value: {
          type: "link",
          entity: context.params.partner,
          link: regions[link.region].bone,
        } }
      : AutoMovieMotionHumanFrame.of(context, { target: link.target });
  if (!target.success) return target;
  const planned: ReturnType<typeof planDressPartner> = planDressPartner(context, { to: target.value, length: link.slack });
  if (!planned.success) return withContactWarnings(planned, target);
  const prepared: ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> = AutoMovieMotionHumanAuthoring.prepareResult(context, {
    ...planned.value,
    family: "bindPartner",
    interrupts: {},
  });
  return withContactWarnings(prepared, target, planned);
}
