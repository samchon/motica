import type { IAutoMovieRenderDrawScene } from "../../draw/IAutoMovieRenderDrawScene";
import type { IAutoMovieRenderInspectionHandle } from "../../scene/IAutoMovieRenderInspectionHandle";
import type { IAutoMovieRenderSectionRenderer } from "../../scene/IAutoMovieRenderSectionRenderer";
import type { IDialogueMouthRecord } from "../dialogue-audio/IDialogueMouthRecord";
import type { IDrawFraming } from "./IDrawFraming";
import type { IDrawSettledPlacement } from "./IDrawSettledPlacement";

/**
 * The draw page's placement of its subject: the current inspection, the framing
 * boxes of fitted views and the dialogue mouths handed to the subject.
 *
 * {@link createDrawPlacement} opens one; {@link inspectDrawPlacement} places
 * a second and binds a fresh inspection, {@link frameDrawPlacement} frames a
 * fitted view and {@link restoreDrawPlacement} ends the current inspection.
 */
export interface IDrawPlacement {
  /** The subject's name, which a refused plan names. */
  readonly name: string;

  /** The created subject. */
  readonly scene: IAutoMovieRenderDrawScene;

  /** The renderer the inspection measures with. */
  readonly renderer: IAutoMovieRenderSectionRenderer;

  /** The current inspection, or null when none is applied. */
  applied: IAutoMovieRenderInspectionHandle | null;

  /** Framing boxes by view text, one per selection and span of seconds. */
  readonly framings: Map<string, IDrawFraming[]>;

  /** Most recent fitted preview view and its prepared framing. */
  previewFraming?: {
    readonly view: string;
    readonly clock: string;
    readonly framing: IDrawFraming;
  };

  /** The dialogue mouths handed to the subject, which record what it reads. */
  spoken: IDialogueMouthRecord | null;

  /**
   * Whether `scene` counts its own placements, so a pass at the second and
   * shot already placed may keep that placement.
   */
  readonly reusesPlacement: boolean;

  /** Placements the subject has performed, when it counts them. */
  seeks: number;

  /** The last own placement still standing, or null. */
  settled: IDrawSettledPlacement | null;
}
