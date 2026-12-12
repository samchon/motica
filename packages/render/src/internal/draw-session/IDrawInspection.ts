import type { IAutoMovieInspectionDiagnostics } from "@automovie/interface";

import type { IAutoMovieRenderDrawScene } from "../../draw/IAutoMovieRenderDrawScene";
import type { IReuseDrawInspection } from "./IReuseDrawInspection";

/** The inspection a Draw session observes placed samples with. */
export interface IDrawInspection {
  observe(
    subject: IAutoMovieRenderDrawScene,
    seconds: number,
    mode: IAutoMovieRenderDrawScene.IPlacedSample["mode"],
    raster: IAutoMovieRenderDrawScene.IPlacedSample["auditRaster"],
    byShot: boolean,
    placed: IReuseDrawInspection["placed"],
    beforeRestore: () => void,
    witnessWindow?: IAutoMovieInspectionDiagnostics.IInterval,
  ): IAutoMovieInspectionDiagnostics | undefined;
  complete(): void;
}
