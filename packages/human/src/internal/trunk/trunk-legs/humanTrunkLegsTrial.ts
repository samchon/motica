import type {
  IAutoMovieHumanSourceDefinition,
  IAutoMovieHumanTrunkLegs,
  IAutoMovieHumanTrunkSectionFamily,
  IAutoMovieHumanTrunkTape,
  IAutoMovieHumanTrunkViews,
} from "@automovie/interface";

import { humanResultFailure } from "../../result/humanResultFailure";
import { humanGlutealCutRecords } from "../gluteal-cut/humanGlutealCutRecords";
import { HUMAN_TRUNK_TAPE_PHASES } from "../trunk-tape/HUMAN_TRUNK_TAPE_PHASES";
import { humanTrunkTapeParent } from "../trunk-tape/humanTrunkTapeParent";
import { humanTrunkViewPartDefine } from "../trunk-view-part/humanTrunkViewPartDefine";
import { humanTrunkLegsPair } from "./humanTrunkLegsPair";

/** One shoulder trial prepares its actual whole trunk source and the legs that consume it. No raw loft, public-width clamp or alternate hip section supplies the cuts. */
export function humanTrunkLegsTrial(
  input: IAutoMovieHumanTrunkLegs.IInput,
  site: IAutoMovieHumanTrunkViews.ISite,
  shoulder: number,
  sections: ReadonlyMap<string, IAutoMovieHumanTrunkSectionFamily.IPlane>,
): NonNullable<IAutoMovieHumanTrunkTape.IInput["parents"]> {
  const parent: IAutoMovieHumanSourceDefinition =
    humanTrunkViewPartDefine(
      {
        ...input.views,
        sites: input.views.sites.map(
          (
            row: IAutoMovieHumanTrunkViews.ISite,
          ): IAutoMovieHumanTrunkViews.ISite =>
            row.site === site.site
              ? { ...row, fullness: { type: "shoulder", shoulder } }
              : row,
        ),
      },
      input.top,
      sections,
    );
  const legs: IAutoMovieHumanTrunkLegs.IInput["legs"] = humanTrunkLegsPair(
    input,
    parent,
  );
  return (["left", "right"] as const).map(
    (
      side: "left" | "right",
    ): NonNullable<IAutoMovieHumanTrunkTape.IInput["parents"]>[number] => {
      const leg: IAutoMovieHumanSourceDefinition | undefined = legs?.[side];
      return humanTrunkTapeParent(
        leg?.part?.name ?? `leg.${side}`,
        leg?.part === undefined || leg.part === null
          ? humanResultFailure(
              `The coupled leg original is unavailable: ${JSON.stringify(leg?.diagnostics ?? [])}`,
              "$input.legs", { side, diagnostics: leg?.diagnostics },
              "an admitted original for the coupled leg", "construction",
            )
          : humanGlutealCutRecords(
              leg.part,
              site.y,
              HUMAN_TRUNK_TAPE_PHASES,
            ),
      );
    },
  );
}
