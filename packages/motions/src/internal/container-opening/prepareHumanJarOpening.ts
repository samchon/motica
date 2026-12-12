import type {
  IAutoMovieMotionHumanActionContext,
} from "@automovie/interface";

import type {
  AutoMovieMotionHumanUtensilTasks,
} from "../../tasks/AutoMovieMotionHumanUtensilTasks";
import { prepareHumanHeldClosure } from "./prepareHumanHeldClosure";

/**
 * Turn and lift the jar lid while the other hand steadies the body.
 *
 * @see https://pubmed.ncbi.nlm.nih.gov/28027044/
 */
export function prepareHumanJarOpening(
  context: IAutoMovieMotionHumanActionContext<AutoMovieMotionHumanUtensilTasks.IOpenJar>,
): ReturnType<typeof prepareHumanHeldClosure> {
  return prepareHumanHeldClosure(
    context,
    context.params.jar,
    context.params.lid,
    "openJar",
  );
}
