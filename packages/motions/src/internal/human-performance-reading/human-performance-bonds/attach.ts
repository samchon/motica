import type {
  IAutoMovieMotionHumanPerformanceState,
  IAutoMovieMotionFrameTarget,
  IAutoMovieMotionHumanSegment,
  IAutoMovieMotionPropWearLink,
} from "@automovie/interface";

import { FADE as HUMAN_SEGMENT_CLOCK_FADE } from "../../action-placement/human-segment-clock/FADE";
import { composeHumanPerson } from "../../frame-composition/composeHumanPerson";
import { prepareReadHumanGrips } from "../../human-contact-windows/prepareReadHumanGrips";
import { wear as admitHumanBindingWear } from "../../law/admit-human-binding/wear";
import { prepareHumanLayerWindow } from "../../performance-layers/prepareHumanLayerWindow";
import type { IHumanPerformanceState } from "../../performance-state/IHumanPerformanceState";
import { findHumanPerson } from "../../action-placement/findHumanPerson";
import { prepareHumanBoundTarget } from "../../human-performance-aim/prepareHumanBoundTarget";
import { toHumanMotionError } from "../../human-refusal-diagnostics/toHumanMotionError";
import { refuseMissingHumanPerformer } from "../refuseMissingHumanPerformer";
import { carrier } from "./carrier";
import { readBound } from "./readBound";
import type { IBound } from "./IBound";
import { admit } from "./admit";
import { layer as layer2 } from "./layer";

/*
 * The bindings of a performance: each worn prop whose wear carries a link
 * (`IAutoMovieMotionPropWear.link`) holds the wearer's bound limbs where they
 * were when it went on, within the link's slack, until a later grip, wear or
 * mount takes the prop off. A binding is a layer on the wearer over that span,
 * so it comes in and goes out over an overlay's fade, and an action of the
 * wearer that grips or plants with a bound limb inside it is refused the way
 * any layer over a held limb is.
 */

/**
 * Add a binding layer to each wearer for every linked wear placed.
 * Parameter self: The placed performance, its schedule resolved.
 * When a link names both or neither end, has a bad
 * slack, or binds a bone outside the limbs or two bones of one limb.
 */
export function attach(self: IHumanPerformanceState): void {
  for (const person of self.people)
    for (const segment of [...person.segments, ...person.overlays])
      for (const wear of segment.motion.wears) {
        if (wear.link === undefined) continue;
        const from: number =
          segment.offset + wear.start * segment.motion.end;
        if (from < segment.entryTime || from >= segment.end) continue;
        const wearer: string = wear.wearer ?? person.performer.subject;
        const bound: IAutoMovieMotionHumanSegment.IPerson | undefined = findHumanPerson(self, wearer);
        if (bound === undefined) {
          self.diagnostics?.push(toHumanMotionError(refuseMissingHumanPerformer(self, wearer), from));
          continue;
        }
        const link: IAutoMovieMotionPropWearLink = admitHumanBindingWear(
          wear.link,
        );
        const admitted: ReturnType<typeof admit> = admit(wearer, wear, link, from);
        self.diagnostics?.push(...(admitted.warnings ?? []));
        if (!admitted.success) {
          self.diagnostics?.push(...admitted.errors);
          continue;
        }
        const limbs: readonly IBound[] = admitted.value;
        let target: IAutoMovieMotionFrameTarget;
        if (link.type === "target") {
          const aimed: ReturnType<ReturnType<typeof bound.layer.prepareAim>> = bound.layer.prepareAim(link.target)(from);
          self.diagnostics?.push(...(aimed.warnings ?? []));
          if (!aimed.success) {
            self.diagnostics?.push(...aimed.errors);
            continue;
          }
          target = prepareHumanBoundTarget(link.target)(aimed.value.point);
        } else target = { type: "link", link: carrier(limbs) };
        const frame: ReturnType<typeof readBound> | undefined = target.type === "link" ? undefined : readBound(self, wearer, target, from);
        self.diagnostics?.push(...(frame?.warnings ?? []));
        if (frame?.success === false) {
          self.diagnostics?.push(...frame.errors);
          continue;
        }
        const span: IAutoMovieMotionHumanPerformanceState.IGrip | undefined =
          prepareReadHumanGrips(self, wear.prop)().find(
            (g: IAutoMovieMotionHumanPerformanceState.IGrip): boolean =>
              g.subject === wearer &&
              g.bone === wear.bone &&
              Math.abs(g.start - from) <= 1e-9,
          );
        // Placed as a scheduled layer, so a bound limb that an action
        // grips or plants with inside the binding is refused.
        const scheduled: ReturnType<typeof prepareHumanLayerWindow> = prepareHumanLayerWindow(self, bound, {
            layer: layer2(self, wearer, wear, link, limbs, from, target, frame?.value),
            start: from,
            // A binding no grip takes off holds to the film's end, not
            // fading out before it as a window ending there would.
            end: span?.end ?? Infinity,
            fade: HUMAN_SEGMENT_CLOCK_FADE,
          });
        self.diagnostics?.push(...(scheduled.warnings ?? []));
        if (!scheduled.success) {
          self.diagnostics?.push(...scheduled.errors);
          continue;
        }
        bound.layers.push(scheduled.value);
        composeHumanPerson(bound);
      }
}
