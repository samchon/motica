import type {
  IAutoMovieHumanApertureSpan,
  IAutoMovieHumanBodyCalibration,
  IAutoMovieHumanBodySurface,
  IAutoMovieHumanConstructionPath,
  IAutoMovieHumanSurfaceContext,
  IAutoMovieLoftChain,
  IAutoMovieGeometryError,
  IAutoMovieResult,
  IAutoMovieSolidMesh,
} from "@automovie/interface";

import type { AutoMovieHumanBodySurfaceContact } from "../../../generation/AutoMovieHumanBodySurfaceContact";
import type { AutoMovieHumanBodySurfacePoles } from "../../../generation/AutoMovieHumanBodySurfacePoles";
import { humanLoftMeshCreate } from "../../loft-sampling/loft-mesh/humanLoftMeshCreate";
import { humanApertureSpanKey } from "../../root-attachment/aperture-span/humanApertureSpanKey";
import { humanApertureSpanOf } from "../../root-attachment/aperture-span/humanApertureSpanOf";
import { humanBodyAperturesPrepare } from "../../root-attachment/body-apertures/humanBodyAperturesPrepare";
import { humanBodyRootsPolygon } from "../../root-attachment/body-roots/humanBodyRootsPolygon";
import { humanBodySurfaceContact } from "../body-surface-contact/humanBodySurfaceContact";
import { HUMAN_BODY_SURFACE_LOFT_LOOP } from "../body-surface-loft/HUMAN_BODY_SURFACE_LOFT_LOOP";
import { humanBodySurfaceLoft } from "../body-surface-loft/humanBodySurfaceLoft";
import { humanBodySurfaceLoftJoin } from "../body-surface-loft/humanBodySurfaceLoftJoin";
import { humanBodySurfaceOpeningOpen } from "../body-surface-opening/humanBodySurfaceOpeningOpen";
import { humanBodySurfacePhasesOwnPhases } from "../body-surface-phases/humanBodySurfacePhasesOwnPhases";
import { humanBodySurfaceReadChain } from "../body-surface-read/humanBodySurfaceReadChain";
import { humanBodySurfaceSolidsDraw } from "../body-surface-solids/humanBodySurfaceSolidsDraw";
import { humanBodySurfaceSolidsNames } from "../body-surface-solids/humanBodySurfaceSolidsNames";
import type { IHumanBodySurfaceOpeningSpan } from "./IHumanBodySurfaceOpeningSpan";
import type { IHumanBodySurfaceMesh } from "./IHumanBodySurfaceMesh";

/**
 * Build the calibrated mesh before evaluating its shading field.
 *
 * @param calibration Shared chain coefficients, events and poles.
 */
export function humanBodySurfaceMesh(
  calibration: IAutoMovieHumanBodyCalibration,
  details: IAutoMovieHumanBodySurface.GenerateDetails = [],
): IAutoMovieResult<IHumanBodySurfaceMesh, IAutoMovieSolidMesh.IError> {
  const TOLERANCE: number = 0.5;
  const chains: IAutoMovieHumanSurfaceContext["chains"] = new Map();
  const indices: IAutoMovieHumanSurfaceContext["indices"] = new Map();
  calibration.chains.forEach((chain: IAutoMovieLoftChain, index: number): void => {
    chains.set(chain.name, chain);
    indices.set(chain.name, index);
  });
  const poles: IAutoMovieHumanSurfaceContext["poles"] = new Map();
  for (const pole of calibration.poles) poles.set(pole.chain + ":" + pole.end, pole);
  const context: IAutoMovieHumanSurfaceContext = {
    mesh: humanLoftMeshCreate(),
    chains,
    events: calibration.events,
    poles,
    boundaries: new Map(),
    tolerance: TOLERANCE,
    apertures: humanBodyAperturesPrepare(
      calibration.apertures,
      calibration.eyes,
    ),
    details,
    indices,
    coordinates: [],
    roots: new Map(),
    ends: new Map(),
    holes: new Map(),
    rims: new Map(),
  };
  const errors: IAutoMovieSolidMesh.IError[] = [];
  const warnings: IAutoMovieSolidMesh.IError[] = [];
  for (const appendage of calibration.appendages ?? []) {
    const list: IAutoMovieHumanSurfaceContext.IRootsEntryItem[] = context.roots.get(appendage.base) ?? [];
    list.push({
      appendage,
      loop: humanBodyRootsPolygon(
        appendage.root,
        HUMAN_BODY_SURFACE_LOFT_LOOP,
        appendage.winding,
      ),
    });
    context.roots.set(appendage.base, list);
  }
  // Every opening is a trim on its base chains: the declared one, or the
  // chains that hold it, split at the ring two of them share
  // (`AutoMovieHumanApertureSpan`); an eye's along its lid band's outer
  // edge, one rim point per lid sample, which the lid band's columns start
  // from. The openings stay listed for the rows refined near them.
  const spans: IHumanBodySurfaceOpeningSpan[] = [];
  for (const opening of context.apertures) {
    const spanResult: IAutoMovieResult<IAutoMovieHumanApertureSpan.ISpan, IAutoMovieGeometryError, null> =
      humanApertureSpanOf(
        opening,
        opening.aperture.base !== undefined &&
          context.chains.has(opening.aperture.base)
          ? [
              humanBodySurfaceReadChain(
                context,
                opening.aperture.base,
              ),
            ]
          : calibration.chains,
        calibration.events,
      );
    if (spanResult.warnings !== undefined) warnings.push(...spanResult.warnings);
    if (!spanResult.success) {
      errors.push(...spanResult.errors);
      continue;
    }
    const span: IAutoMovieHumanApertureSpan.ISpan = spanResult.value;
    if (opening.lid !== null && span.points.length !== opening.edge.length) {
      errors.push({
        domain: "geometry",
        kind: "surface",
        severity: "error",
        path: `apertures.${opening.aperture.name}.edge`,
        value: span.points.length,
        expected: `A skin point for all ${opening.edge.length} lid edge points`,
        reason: "The admitted opening does not cover every lid edge point.",
        fix: "Fit the lid edge onto the selected skin chains.",
      });
      continue;
    }
    spans.push({ opening, span });
    for (const [name, loop] of span.loops) {
      const list: IAutoMovieHumanSurfaceContext.IRootsEntryItem[] = context.roots.get(name) ?? [];
      list.push({
        opening,
        loop,
        span:
          span.chains.length > 1
            ? humanApertureSpanKey(opening.aperture.name)
            : undefined,
      });
      context.roots.set(name, list);
    }
  }

  const contacts: AutoMovieHumanBodySurfaceContact.IEmitted = {
    webs: [],
    pinned: new Set(),
  };
  const domes: AutoMovieHumanBodySurfacePoles.DomeNormals = new Map();
  // The contact and every band on its parent must use the same phase clock.
  const parentPhases: Map<string, number[]> = new Map();
  const parents: Set<string> = new Set();
  for (const event of calibration.events) parents.add(event.parent);
  for (const name of parents) {
    const chosen: ReturnType<typeof humanBodySurfacePhasesOwnPhases> =
      humanBodySurfacePhasesOwnPhases(context, humanBodySurfaceReadChain(context, name));
    if (chosen.warnings !== undefined) warnings.push(...chosen.warnings);
    if (chosen.success) parentPhases.set(name, chosen.value);
    else errors.push(...chosen.errors);
  }

  // 1-2. Contact rings and the boundaries they define on both sides.
  const missing: Set<string> = new Set();
  for (const event of calibration.events) {
    const phases: number[] | undefined = parentPhases.get(event.parent);
    if (phases !== undefined) {
      const contact: ReturnType<typeof humanBodySurfaceContact> =
        humanBodySurfaceContact(context, event, contacts, phases);
      if (contact.warnings !== undefined) warnings.push(...contact.warnings);
      if (contact.success) continue;
      errors.push(...contact.errors);
    }
    missing.add(event.parent);
    for (const split of event.splits) missing.add(split.child);
  }

  // 3. Every chain between its two boundaries; bases leave their root
  // loops open.
  const solids: Set<string> =
    humanBodySurfaceSolidsNames(calibration);
  for (const target of calibration.chains) {
    if (solids.has(target.name) || missing.has(target.name)) continue;
    const phases: number[] | undefined = parentPhases.get(target.name);
    const loft: ReturnType<typeof humanBodySurfaceLoft> = humanBodySurfaceLoft(
      context,
      target,
      domes,
      phases === undefined ? undefined : { success: true, value: phases },
    );
    if (loft.warnings !== undefined) warnings.push(...loft.warnings);
    if (!loft.success) {
      errors.push(...loft.errors);
      missing.add(target.name);
    }
  }

  // 3a. The solids: every chain a merge names, drawn as trimmed faces and
  // blends with their rails shared.
  const solid: ReturnType<typeof humanBodySurfaceSolidsDraw> = humanBodySurfaceSolidsDraw(context, calibration);
  if (solid.warnings !== undefined) warnings.push(...solid.warnings);
  calibration.diagnostics?.push(...solid.value);
  if (!solid.success) errors.push(...solid.errors);

  // 3b. Every appendage joined to its base through its strip, and every
  // opening on a base closed from its trim loop.
  for (const appendage of calibration.appendages ?? []) {
    if (missing.has(appendage.base) || missing.has(appendage.chain)) continue;
    const joined: ReturnType<typeof humanBodySurfaceLoftJoin> = humanBodySurfaceLoftJoin(context, appendage);
    if (joined.warnings !== undefined) warnings.push(...joined.warnings);
    if (!joined.success) errors.push(...joined.errors);
  }
  const construction: IAutoMovieHumanConstructionPath[] = [];
  for (const { opening, span } of spans) {
    if (span.chains.some((name: string): boolean => missing.has(name))) continue;
    const opened: ReturnType<typeof humanBodySurfaceOpeningOpen> = humanBodySurfaceOpeningOpen(
      context,
      opening,
      span,
      calibration.events,
    );
    if (opened.warnings !== undefined) warnings.push(...opened.warnings);
    if (opened.success) construction.push(...opened.value);
    else errors.push(...opened.errors);
  }
  construction.push(...contacts.webs);

  const value: IHumanBodySurfaceMesh = { context, contacts, domes, construction };
  return errors.length === 0
    ? { success: true, value, warnings }
    : { success: false, value, errors, warnings };
}
