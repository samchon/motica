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
import { humanLoftMeshNormals } from "../../loft-sampling/loft-mesh/humanLoftMeshNormals";
import { humanApertureSpanKey } from "../../root-attachment/aperture-span/humanApertureSpanKey";
import { humanApertureSpanOf } from "../../root-attachment/aperture-span/humanApertureSpanOf";
import { humanBodyAperturesPrepare } from "../../root-attachment/body-apertures/humanBodyAperturesPrepare";
import { humanBodyRootsPolygon } from "../../root-attachment/body-roots/humanBodyRootsPolygon";
import { humanBodySurfaceContact } from "../body-surface-contact/humanBodySurfaceContact";
import { humanBodySurfaceContactHeld } from "../body-surface-contact/humanBodySurfaceContactHeld";
import { HUMAN_BODY_SURFACE_LOFT_LOOP } from "../body-surface-loft/HUMAN_BODY_SURFACE_LOFT_LOOP";
import { humanBodySurfaceLoft } from "../body-surface-loft/humanBodySurfaceLoft";
import { humanBodySurfaceLoftJoin } from "../body-surface-loft/humanBodySurfaceLoftJoin";
import { humanBodySurfaceNormals } from "../body-surface-normals/humanBodySurfaceNormals";
import { humanBodySurfaceNormalsRingBlend } from "../body-surface-normals/humanBodySurfaceNormalsRingBlend";
import { humanBodySurfaceOpeningOpen } from "../body-surface-opening/humanBodySurfaceOpeningOpen";
import { humanBodySurfacePolesDomed } from "../body-surface-poles/humanBodySurfacePolesDomed";
import { humanBodySurfaceReadChain } from "../body-surface-read/humanBodySurfaceReadChain";
import { humanBodySurfaceSolidsDraw } from "../body-surface-solids/humanBodySurfaceSolidsDraw";
import { humanBodySurfaceSolidsNames } from "../body-surface-solids/humanBodySurfaceSolidsNames";
import type { IHumanBodySurfaceOpeningSpan } from "./IHumanBodySurfaceOpeningSpan";

/**
 * Loft the whole calibrated body.
 *
 * @param calibration Shared chain coefficients, events and poles.
 */
export function humanBodySurfaceGenerate(
  calibration: IAutoMovieHumanBodyCalibration,
  details: IAutoMovieHumanBodySurface.GenerateDetails = [],
): IAutoMovieResult<IAutoMovieHumanBodySurface.IOutput, IAutoMovieSolidMesh.IError> {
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
    const list = context.roots.get(appendage.base) ?? [];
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
      const list = context.roots.get(name) ?? [];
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
  // 1-2. Contact rings and the boundaries they define on both sides.
  for (const event of calibration.events)
    humanBodySurfaceContact(context, event, contacts);

  // 3. Every chain between its two boundaries; bases leave their root
  // loops open.
  const solids: Set<string> =
    humanBodySurfaceSolidsNames(calibration);
  for (const target of calibration.chains)
    if (!solids.has(target.name)) humanBodySurfaceLoft(context, target, domes);

  // 3a. The solids: every chain a merge names, drawn as trimmed faces and
  // blends with their rails shared.
  const solid: ReturnType<typeof humanBodySurfaceSolidsDraw> = humanBodySurfaceSolidsDraw(context, calibration);
  if (solid.warnings !== undefined) warnings.push(...solid.warnings);
  calibration.diagnostics?.push(...solid.value);
  if (!solid.success) errors.push(...solid.errors);

  // 3b. Every appendage joined to its base through its strip, and every
  // opening on a base closed from its trim loop.
  for (const appendage of calibration.appendages ?? []) {
    const joined: ReturnType<typeof humanBodySurfaceLoftJoin> = humanBodySurfaceLoftJoin(context, appendage);
    if (joined.warnings !== undefined) warnings.push(...joined.warnings);
    if (!joined.success) errors.push(...joined.errors);
  }
  const construction: IAutoMovieHumanConstructionPath[] = [];
  for (const { opening, span } of spans) {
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

  const faces: number[] = humanLoftMeshNormals(context.mesh);
  const normals: ReturnType<typeof humanBodySurfaceNormals> = humanBodySurfaceNormals(calibration, context.coordinates, faces);
  if (normals.warnings !== undefined) warnings.push(...normals.warnings);
  if (!normals.success) errors.push(...normals.errors);
  const value: IAutoMovieHumanBodySurface.IOutput = {
    mesh: context.mesh,
    construction,
    rims: context.rims,
    normals: humanBodySurfacePolesDomed(
      domes,
      humanBodySurfaceContactHeld(
        contacts.pinned,
        faces,
        humanBodySurfaceNormalsRingBlend(
          calibration,
          context.coordinates,
          context.mesh.indices,
          normals.value,
        ),
      ),
    ),
    // Vertices the cut and the tuck added after lofting have no loft
    // coordinates of their own.
    coordinates: [
      ...context.coordinates,
      ...new Array<number>(
        context.mesh.positions.length - context.coordinates.length,
      ).fill(Infinity),
    ],
  };
  return errors.length === 0
    ? { success: true, value, warnings }
    : { success: false, value, errors, warnings };
}

/**
 * Chord tolerance of the station bisection in mm.
 */
const TOLERANCE: number = 0.5;
