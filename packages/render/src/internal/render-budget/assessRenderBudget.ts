import {
  AutoMovieEngineRenderMeasure,
  AutoMovieEngineRenderSemanticMask,
  AutoMovieEngineRenderSubject,
  AutoMovieEngineRenderTarget,
  AutoMovieEngineRenderTexture,
} from "@automovie/engine";
import type {
  IAutoMovieAssessRenderBudgetProps,
  IAutoMovieConstraintError,
  IAutoMovieRenderBudgetAssessment,
  IAutoMovieRenderTextureSource,
  IAutoMovieResult,
  IAutoMovieSemanticMask,
  IAutoMovieSemanticMaskError,
} from "@automovie/interface";

/**
 * Measure one caller-supplied compiled shot against an explicitly supplied
 * budget, renderer identity, settings, assets, decoded texture/residency facts
 * and, for a directly rendered film, its most demanding optics and shading,
 * whose film stage targets join the texture totals. The subject feeds both mask
 * ownership and inventory measurement; the sealed target names those supplied
 * inputs rather than proving that a renderer drew a frame.
 *
 * A null renderer produces not-run without inventing graphics identity. The
 * helper performs no draw, capture-host acquisition or texture allocation, and
 * the caller owns the provenance of its observation records.
 *
 * Maintained callers are tests and the internal budget-helper chain.
 * ProductionDesign.renderBudgets has no current execution reader wiring this
 * assessment into an automatic render-job gate; accepting an explicit budget
 * here does not establish that integration.
 */
export function assessRenderBudget(
  props: IAutoMovieAssessRenderBudgetProps,
): IAutoMovieResult<IAutoMovieRenderBudgetAssessment, IAutoMovieSemanticMaskError | IAutoMovieConstraintError> {
  if (props.renderer === null)
    return {
      success: true,
      value: {
        shot: props.shot,
        status: "not-run",
        reason:
          "the capture host reported no graphics identity, so no render target could be sealed and no budget verdict is attributable to a renderer",
        report: null,
        inventory: null,
        mask: null,
        target: null,
      },
    };
  try {
    // The film's settings are a draw-scene fact no compiled shot carries, so
    // they join the subject here, where the inventory reads them.
    const subject: ReturnType<
      typeof AutoMovieEngineRenderSubject.autoMovieRenderSubjectOfCompiledShot
    > = {
      ...AutoMovieEngineRenderSubject.autoMovieRenderSubjectOfCompiledShot({
        compiled: props.compiled,
        textures: props.textures,
        textureResidency: props.textureResidency,
      }),
      ...(props.film === undefined ? {} : { film: props.film }),
    };
    const derived = AutoMovieEngineRenderSemanticMask.deriveAutoMovieSemanticMask(subject);
    if (!derived.success)
      return {
        ...derived,
        value: {
          shot: props.shot,
          status: "not-run",
          reason: derived.errors.map((error: IAutoMovieSemanticMaskError): string =>
            error.reason
          ).join("\n"),
          report: null,
          inventory: null,
          mask: null,
          target: null,
        },
      };
    const mask: IAutoMovieSemanticMask = derived.value;
    const measured: ReturnType<
      typeof AutoMovieEngineRenderMeasure.measureAutoMovieRenderInventory
    > = AutoMovieEngineRenderMeasure.measureAutoMovieRenderInventory({
      subject,
      mask,
      settings: props.settings,
    });
    const warnings = [...(derived.warnings ?? []), ...(measured.warnings ?? [])];
    if (!measured.success)
      return {
        ...measured,
        ...(warnings.length === 0 ? {} : { warnings }),
        value: {
          shot: props.shot,
          status: "not-run",
          reason: measured.errors.map(({ reason }) => reason).join("\n"),
          report: null,
          inventory: measured.value,
          mask,
          target: null,
        },
      };
    const inventory = measured.value;
    const required: Set<string> = new Set(
      inventory.textures.flatMap(
        (row: (typeof inventory.textures)[number]): string[] =>
          row.assets ?? (row.asset === null ? [] : [row.asset]),
      ),
    );
    const target: ReturnType<
      typeof AutoMovieEngineRenderTarget.sealAutoMovieRenderTarget
    > = AutoMovieEngineRenderTarget.sealAutoMovieRenderTarget({
      renderer: props.renderer,
      settings: props.settings,
      assets: props.assets,
      textureDigest: AutoMovieEngineRenderTexture.autoMovieRenderTextureDigest(
        (props.textures ?? []).filter(
          (source: IAutoMovieRenderTextureSource): boolean =>
            required.has(source.asset),
        ),
        props.textureResidency,
      ),
    });
    const evaluated: ReturnType<
      typeof AutoMovieEngineRenderTarget.evaluateAutoMovieRenderBudget
    > = AutoMovieEngineRenderTarget.evaluateAutoMovieRenderBudget({
      inventory,
      budget: props.budget,
      mask,
      target,
    });
    const collected = [...warnings, ...(evaluated.warnings ?? [])];
    if (!evaluated.success)
      return {
        ...evaluated,
        ...(collected.length === 0 ? {} : { warnings: collected }),
        value: {
          shot: props.shot,
          status: "not-run",
          reason: evaluated.errors.map(({ reason }) => reason).join("\n"),
          report: null,
          inventory,
          mask,
          target,
        },
      };
    const report = evaluated.value;
    return {
      success: true,
      ...(collected.length === 0 ? {} : { warnings: collected }),
      value: {
        shot: props.shot,
        status: report.status,
        reason: null,
        report,
        inventory,
        mask,
        target,
      },
    };
  } catch (error) {
    // Add the caller's shot id to engine validation context and retain the original thrown value as the cause; String(error) contributes only the diagnostic representation.
    throw new Error(
      `render budget preflight could not measure shot "${props.shot}": ${String(error)}`,
      { cause: error },
    );
  }
}
