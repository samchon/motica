import { AutoMovieEngineRigidTransform } from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieAffordance,
  IAutoMovieMotionFrameTargetSite,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanHand,
  IAutoMovieMotionHumanPreparedContact,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionHumanPropReader,
  IAutoMovieRigidTransform,
} from "@automovie/interface";

import { AutoMovieMotionHumanReach } from "../../../authoring/AutoMovieMotionHumanReach";
import { fastenAffordance } from "../../fastening/prepare-human-fasten-geometry/fastenAffordance";
import { fastenSite as prepareHumanFastenGeometryFastenSite } from "../../fastening/prepare-human-fasten-geometry/fastenSite";
import { fixedFastenProp } from "../../fastening/prepare-human-fasten-geometry/fixedFastenProp";
import { readHumanValidation } from "../../human-refusal-diagnostics/readHumanValidation";
import { refuseHumanMotion } from "../../human-refusal-diagnostics/refuseHumanMotion";
import { reachable } from "./reachable";

/** The other hand braces its fixed site during the stroke. */
export function steady<Instant extends string>(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanHand.IFasten<Instant>,
  site: IAutoMovieMotionFrameTargetSite,
  at: number,
  contactEnd: number,
): ReturnType<typeof AutoMovieMotionHumanReach.arm<Instant>> {
  const subject: string | undefined = site.entity;
  if (subject === undefined)
    return refuseHumanMotion({
      kind: "affordance", axis: "steady", value: site,
      reason: "the brace needs a prop site", fix: "name the prop holding the brace",
    }, context.offset + at);
  const bound: ReturnType<typeof fixedFastenProp> = fixedFastenProp(context, subject, "steady", at);
  if (!bound.success) return bound;
  const reader: IAutoMovieMotionHumanPropReader = bound.value;
  const film: number = context.offset + at;
  const located: ReturnType<typeof prepareHumanFastenGeometryFastenSite> = prepareHumanFastenGeometryFastenSite(reader, site.site, "steady", film);
  if (!located.success) return located;
  const affordance: IAutoMovieAffordance = located.value;
  if (affordance.rides !== undefined ||
      ["slider", "hinge", "knob", "wheel", "button", "pedal", "trigger", "crank"].includes(affordance.kind))
    return fastenAffordance("steady", site, "the brace must stay fixed in the prop's frame", "name a stationary brace", film);
  const placed: ReturnType<typeof readHumanValidation<IAutoMovieRigidTransform>> = readHumanValidation(context, () =>
    AutoMovieEngineRigidTransform.prepareCompose(reader.frame(film))({
      position: affordance.frame.translation,
      rotation: affordance.frame.rotation,
    }), at);
  if (!placed.success) return placed;
  const side: AutoMovieHumanSide = props.side === "left" ? "right" : "left";
  const frame: IAutoMovieRigidTransform = placed.value;
  const fitted: ReturnType<typeof AutoMovieMotionHumanReach.arm<Instant>> = reachable(AutoMovieMotionHumanReach.arm(context, {
      phases: props.phases,
      side,
      start: props.start,
      ...(props.end === undefined ? {} : { back: props.end }),
      recourse: [],
      shape: "point",
      stages: [
        {
          type: "goal",
          goal: {
            effector: { type: "hand", side, surface: "indexTip" },
            target: { type: "world", transform: frame },
            align: "contact",
          },
          start: props.time,
          end: props.holdEnd,
        },
      ],
    }));
  const warnings: readonly IAutoMovieMotionError[] = [...(bound.warnings ?? []), ...(located.warnings ?? []), ...(placed.warnings ?? []), ...(fitted.warnings ?? [])];
  const metadata: Pick<typeof fitted, "warnings"> = warnings.length === 0 ? {} : { warnings };
  if (!fitted.success) return { ...fitted, ...metadata };
  const arm: IAutoMovieMotionHumanPreparedPart = fitted.value;
  const contact: IAutoMovieMotionHumanPreparedContact = {
    part: `${side}Hand`,
    kind: "bear",
    region: side === "left" ? "indexTipLeft" : "indexTipRight",
    start: at / props.phases.end,
    end: contactEnd / props.phases.end,
    load: 0,
    support: { kind: "prop", subject, point: site.site },
  };
  return { ...fitted, value: { ...arm, contacts: [...arm.contacts, contact] }, ...metadata };
}
