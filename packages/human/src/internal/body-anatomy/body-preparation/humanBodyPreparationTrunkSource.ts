import type {
  IAutoMovieGeometryError,
  IAutoMovieHumanBodyLane,
  IAutoMovieHumanBodySources,
  IAutoMovieHumanTrunkBuild,
  IAutoMovieLoftContract,
  IAutoMovieResult,
} from "@automovie/interface";

import { humanTrunkBuildDefine } from "../../trunk/trunk-build/humanTrunkBuildDefine";
import { humanTrunkBuildWithHead } from "../../trunk/trunk-build/humanTrunkBuildWithHead";
import { humanBodyPreparationBodyInput } from "./humanBodyPreparationBodyInput";

/** The production's two original tape passes, without raw lofts or face composition. */
export function humanBodyPreparationTrunkSource(
  context: IAutoMovieHumanBodySources.IOriginal,
  input?: IAutoMovieHumanBodyLane.IInput,
): IAutoMovieResult<IAutoMovieHumanTrunkBuild.IOutput, IAutoMovieGeometryError, null> {
  if (context.trunk !== undefined) return { success: true, value: context.trunk };
  const admitted: ReturnType<typeof humanBodyPreparationBodyInput> =
    input === undefined ? humanBodyPreparationBodyInput(context) : { success: true, value: input };
  if (!admitted.success) return admitted;
  const common = context.common();
  if (!common.success) return common;
  const diagnostics: IAutoMovieLoftContract.IDiagnostic[] = [];
  const original: IAutoMovieHumanTrunkBuild.IInput =
    humanTrunkBuildWithHead(
      admitted.value.trunk,
      common.value.upperSupport,
      diagnostics,
    );
  const result: IAutoMovieHumanTrunkBuild.IOutput =
    humanTrunkBuildDefine(original);
  return {
    success: true,
    value: { ...result, diagnostics: [...diagnostics, ...result.diagnostics] },
  };
}
