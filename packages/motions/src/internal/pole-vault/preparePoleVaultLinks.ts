import {
  AutoMovieEngineQuaternion,
  AutoMovieEngineRigidTransform,
} from "@automovie/engine";
import type {
  IAutoMovieAffordance,
  IAutoMovieArchetypeError,
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieMotionHumanProp,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieMotionHumanObject } from "../../perform/AutoMovieMotionHumanObject";
import type { IGrip } from "./prepare-pole-vault-links/IGrip";
import { readPoleVaultHingeFrame } from "./readPoleVaultHingeFrame";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";
import { locateHumanObjectFinding } from "../object-articulation/locateHumanObjectFinding";
import { readHumanObjectArticulation } from "../object-articulation/readHumanObjectArticulation";

/** Prepare the upper material hinge that carries each shaft grip, including unnamed grip positions. */
export function preparePoleVaultLinks(
  prop: Pick<
    IAutoMovieMotionHumanProp,
    "subject" | "affordances" | "articulate" | "articulateSite"
  >,
  places: readonly IAutoMovieVector3[],
): (
  state: Readonly<Record<string, number>>,
  filmTime: number,
) => IAutoMovieResult<IAutoMovieRigidTransform[], IAutoMovieMotionError, null> {
  const affordances: readonly IAutoMovieAffordance[] = prop.affordances ?? [];
  const hinges: IAutoMovieAffordance[] = affordances
    .filter((site: IAutoMovieAffordance): boolean => site.kind === "hinge")
    .sort(
      (a: IAutoMovieAffordance, b: IAutoMovieAffordance): number =>
        a.frame.translation.y - b.frame.translation.y,
    );
  // The links that carry a grip, each once, in the order the grips first meet
  // them; a grip keeps the place of its link in that list.
  const ids: string[] = [];
  const posedSlots: number[] = [];
  const prepared: IGrip[] = places.map((position: IAutoMovieVector3): IGrip => {
    const owner: IAutoMovieAffordance | undefined = hinges.find(
      (hinge: IAutoMovieAffordance): boolean =>
        hinge.frame.translation.y > position.y,
    );
    const rest: IAutoMovieRigidTransform = {
      position,
      rotation: AutoMovieEngineQuaternion.identity(),
    };
    if (owner === undefined) return { rest };
    const found: number = ids.indexOf(owner.id);
    const slot: number = found < 0 ? ids.push(owner.id) - 1 : found;
    if (found < 0)
      posedSlots.push(affordances.findIndex((link) => link.id === owner.id));
    return {
      rest,
      owner: slot,
      at: AutoMovieEngineRigidTransform.prepareRelative(readPoleVaultHingeFrame(owner))(rest),
    };
  });
  const site: IAutoMovieMotionHumanProp["articulateSite"] =
    AutoMovieMotionHumanObject.articulateSite(prop);
  return (
    state: Readonly<Record<string, number>>,
    filmTime: number,
  ): IAutoMovieResult<IAutoMovieRigidTransform[], IAutoMovieMotionError, null> => {
    // Each link's posed frame, once: the prop's narrow site first, else the
    // affordance of the same id in the one articulation of the moment.
    const links: (IAutoMovieAffordance | undefined)[] = ids.map(
      (id: string): IAutoMovieAffordance | undefined =>
        site?.call(prop, id, state),
    );
    const model: IAutoMovieMotionHumanProp.ArticulationResult | undefined =
      links.includes(undefined) && prop.articulate !== undefined
        ? readHumanObjectArticulation(prop, state)
        : undefined;
    function locate(finding: IAutoMovieArchetypeError): IAutoMovieMotionError {
      return locateHumanObjectFinding(finding, filmTime);
    }
    const warnings: IAutoMovieMotionError[] | undefined = model?.warnings?.map(locate);
    if (model?.success === false)
      return { success: false, value: null, errors: model.errors.map(locate), warnings };
    const frames: ReturnType<typeof AutoMovieEngineRigidTransform.prepareCompose>[] = [];
    for (const [slot, id] of ids.entries()) {
      const posed: IAutoMovieAffordance | undefined = model?.value.affordances[posedSlots[slot]!];
      const found: IAutoMovieAffordance | undefined = links[slot] ??
        (posed?.id === id ? posed : model?.value.affordances.find(
          (link: IAutoMovieAffordance): boolean => link.id === id,
        ));
      if (found === undefined)
        return { ...refuseHumanMotion({
          kind: "affordance",
          axis: "pole",
          value: id,
          reason: prop.subject + " does not expose the posed material frame of " + id,
          fix: "stage a pole with readable articulated links",
        }, filmTime), warnings };
      frames.push(AutoMovieEngineRigidTransform.prepareCompose(readPoleVaultHingeFrame(found)));
    }
    const value: IAutoMovieRigidTransform[] = prepared.map((grip: IGrip): IAutoMovieRigidTransform =>
      grip.owner === undefined ? grip.rest : frames[grip.owner]!(grip.at!),
    );
    return { success: true, value, warnings };
  };
}
