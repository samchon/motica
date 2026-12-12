import {
  AutoMovieEngineConstructionViews,
  AutoMovieEngineViewOutline,
} from "@automovie/engine";
import type {
  IAutoMovieHumanSourceDefinition,
  IAutoMovieHumanTrunkConnection,
  IAutoMovieLoftContract,
  IAutoMovieLoftSectionFrame,
  IAutoMovieViewOutline,
  IAutoMovieViewPart,
} from "@automovie/interface";

import { humanConstructionViewLength } from "../../construction/construction-view/humanConstructionViewLength";
import { humanConstructionViewOf } from "../../construction/construction-view/humanConstructionViewOf";
import type { HumanTrunkConnectionScalar } from "./HumanTrunkConnectionScalar";
import { humanTrunkConnectionReplace } from "./humanTrunkConnectionReplace";
import { humanResultReason } from "../../result/humanResultReason";

/**
 * Replace the named neck boundary only after preparing the unchanged old
 * sources. Copying all old parameter jets preserves their lower polynomial
 * spans; only spans incident to this boundary receive new conditions. Native
 * quarter fullness and actual axis origin remain independent owners.
 */
export function humanTrunkConnectionApply(
  definition: IAutoMovieHumanSourceDefinition,
  connection: IAutoMovieHumanTrunkConnection.IDefinition,
): IAutoMovieHumanSourceDefinition {
  if (definition.part === null || definition.view === null) return definition;
  try {
    const original: IAutoMovieViewPart = definition.part;
    const view: NonNullable<IAutoMovieHumanSourceDefinition["view"]> =
      definition.view;
    const at: number = connection.boundary.y;
    if (
      view.axis.type !== "parallel" ||
      original.fullness.kind !== "shoulder" ||
      original.fullness.departures !== undefined
    )
      throw new Error(
        "Trunk connection needs its existing parallel/common-shoulder source",
      );
    if (
      !original.front.positive.knots.some(
        (k: IAutoMovieViewPart.IKnot): boolean =>
          k.site === "neck" && k.station === at,
      )
    )
      throw new Error(
        "Canonical neck station does not equal the trunk's named connection",
      );
    const ends: IAutoMovieViewOutline.IEnds = {};
    if (original.pole === "bottom" || original.pole === "both")
      ends.bottom = original.stations[0]!;
    if (original.pole === "top" || original.pole === "both")
      ends.top = original.stations.at(-1)!;
    const inputs: IAutoMovieHumanTrunkConnection.IConnection["field"]["inputs"] =
      connection.field.inputs;
    function edge(
      outline: IAutoMovieViewPart.IOutline,
      q: number,
    ): IAutoMovieViewPart.IOutline {
      const jet: HumanTrunkConnectionScalar = inputs.extents[q]!;
      return humanTrunkConnectionReplace(
        outline,
        ends,
        at,
        q < 2 ? jet : [-jet[0], -jet[1], -jet[2]],
      );
    }
    const frame: IAutoMovieLoftSectionFrame = connection.boundary.frame;
    const first: IAutoMovieLoftSectionFrame = connection.boundary.frameSlopes;
    const second: IAutoMovieLoftSectionFrame =
      connection.boundary.frameCurvatures;

    // Keep the actual asymmetric origin; back+anterior radius would recenter it.
    const oldX: IAutoMovieViewPart.IOutline = AutoMovieEngineViewOutline.scale(
      view.axis.origin.x,
      1000,
      1000,
    );
    const axis: typeof view.axis = {
      ...view.axis,
      origin: {
        ...view.axis.origin,
        x: humanConstructionViewLength(
          humanTrunkConnectionReplace(oldX, {}, at, [
            frame.origin[0],
            first.origin[0],
            second.origin[0],
          ]),
        ),
      },
    };
    const evaluated = AutoMovieEngineConstructionViews.frame(axis);
    if (!evaluated.success) throw new Error(humanResultReason(evaluated));
    const common: IAutoMovieViewPart.IOutline = original.fullness.shoulder;
    const shoulders: IAutoMovieViewPart.IQuarters<IAutoMovieViewPart.IOutline> =
      [0, 1, 2, 3].map((q: number): IAutoMovieViewPart.IOutline =>
        humanTrunkConnectionReplace(common, {}, at, inputs.shoulders[q]!),
      ) as IAutoMovieViewPart.IQuarters<IAutoMovieViewPart.IOutline>;
    const part: IAutoMovieViewPart = {
      ...original,
      stations: original.stations.filter(
        (station: number): boolean => station <= at,
      ),
      pole:
        original.pole === "both"
          ? "bottom"
          : original.pole === "top"
            ? undefined
            : original.pole,
      axis: evaluated.value,
      front: {
        positive: edge(original.front.positive, 0),
        negative: edge(original.front.negative, 2),
      },
      side: {
        positive: edge(original.side.positive, 1),
        negative: edge(original.side.negative, 3),
      },
      fullness: { kind: "top", shoulders },
    };
    return {
      part,
      view: humanConstructionViewOf(part, axis),
      diagnostics: [...definition.diagnostics],
    };
  } catch (error: unknown) {
    const diagnostic: IAutoMovieLoftContract.IDiagnostic = {
      producer: "view.trunk",
      level: 2,
      contract: "canonical neck source",
      detail: error instanceof Error ? error.message : String(error),
    };
    return {
      part: null,
      view: null,
      diagnostics: [...definition.diagnostics, diagnostic],
    };
  }
}
