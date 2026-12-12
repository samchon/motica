import type { IAutoMovieArchetypeError, IAutoMovieRigidTransform } from "@automovie/interface";

import type { Prop } from "../Prop";
import type { IPropDemand } from "./IPropDemand";
import type { IPropSample } from "./IPropSample";
import type { ISiteSample } from "./ISiteSample";
import type { DisplayedProp } from "./prepare-display-prop/DisplayedProp";
import type { IDisplayPropReader } from "./prepare-display-prop/IDisplayPropReader";
import { prepareIndependentPropFrame } from "./prepare-display-prop/prepareIndependentPropFrame";
import { prepareDisplayTravel } from "./prepareDisplayTravel";

/** Bind a prop's display frame, travel and material sites for its demanded reads. */
export function prepareDisplayProp(demand: IPropDemand): IDisplayPropReader {
  const { prop }: Prop = demand.state;
  const readFrame: Prop["frame"] =
    demand.state.display?.frame ?? demand.state.frame;
  const independent: (time: number) => boolean = prepareIndependentPropFrame(
    demand.state,
  );
  const named: readonly number[] = demand.requestedSites ?? [];
  const requestedByDisplay: boolean[] = [];
  for (const index of named) requestedByDisplay[index] = true;
  const travelAt: Prop["travel"] = demand.state.travel;
  const degrees = demand.travel
    ? prepareDisplayTravel(demand.state)
    : undefined;
  const base: boolean = demand.frame || named.length > 0;
  return {
    sample(time, contactFrame, contactSites, carrierBones): IPropSample {
      const hasContactFrame: boolean = contactFrame && independent(time);
      const requested: readonly number[] =
        !hasContactFrame || contactSites === undefined
          ? named
          : demand.sites.flatMap((_, index): number[] =>
              requestedByDisplay[index] || contactSites[index] ? [index] : [],
            );
      const frame: IAutoMovieRigidTransform | undefined =
        base || hasContactFrame
          ? readFrame(time, undefined, undefined, carrierBones)
          : undefined;
      const needsTravel: boolean = requested.some(
        (index) => demand.sites[index]!.needsTravel,
      );
      const travel: Record<string, number> | undefined =
        demand.travel || needsTravel ? travelAt(time) : undefined;
      const sites: ISiteSample[] = [];
      const pending: number[] = [];
      for (const index of requested) {
        const site: ISiteSample | undefined = demand.sites[index]!.early(
          time,
          frame!,
          travel,
        );
        if (site === undefined) pending.push(index);
        else sites[index] = site;
      }
      let diagnostics: readonly IAutoMovieArchetypeError[] | undefined;
      if (pending.length > 0) {
        const posed = prop.poseAt?.(time, travel ?? {}) ??
          (travel === undefined ? undefined : prop.articulate?.(travel));
        const outcome = posed !== undefined && "success" in posed ? posed : undefined;
        if (outcome !== undefined)
          diagnostics = outcome.success
            ? outcome.warnings
            : [...outcome.errors, ...(outcome.warnings ?? [])];
        const material = (posed !== undefined && "success" in posed ? posed.value : posed)?.affordances;
        for (const index of pending)
          sites[index] = demand.sites[index]!.material(frame!, material);
      }
      const state: readonly number[] | undefined = degrees?.(travel);
      return {
        ...(diagnostics === undefined ? {} : { diagnostics }),
        sites,
        hasContactFrame,
        ...(frame === undefined ? {} : { frame }),
        ...(state === undefined ? {} : { state }),
      };
    },
    project(sample): DisplayedProp {
      return {
        subject: prop.subject,
        ...(demand.frame ? { frame: sample.frame! } : {}),
        ...(demand.requestedSites === undefined
          ? {}
          : {
              sites: named.map((index) => sample.sites[index]!.frame),
            }),
        ...(demand.travel ? { state: sample.state! } : {}),
        ...(sample.diagnostics === undefined ? {} : { diagnostics: sample.diagnostics }),
      };
    },
  };
}
