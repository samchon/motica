import type {
  IAutoMovieHumanMassSource,
  IAutoMovieHumanNamedSource,
  IAutoMovieHumanSourceDefinition,
  IAutoMovieHumanSourceRealization,
  IAutoMovieHumanTrunkBuild,
  IAutoMovieHumanTrunkMassPlacement,
  IAutoMovieLoftContract,
  IAutoMovieGeometryError,
  IAutoMovieViewPart,
  IAutoMovieResult,
} from "@automovie/interface";

import { humanMassPartDefine } from "../../body-anatomy/mass-part/humanMassPartDefine";
import { humanBreastConnectionCreate } from "../../chest/breast-connection/humanBreastConnectionCreate";
import { humanGlutealConnectionCreate } from "../gluteal-connection/humanGlutealConnectionCreate";
import { humanTrunkMassPlacementOf } from "../trunk-mass-placement/humanTrunkMassPlacementOf";
import { HUMAN_TRUNK_VIEW_PART_GAP } from "../trunk-view-part/HUMAN_TRUNK_VIEW_PART_GAP";
import { humanResultFailure } from "../../result/humanResultFailure";
import { humanMassDiagnostics } from "../../body-anatomy/mass-part/humanMassDiagnostics";
import type { IHumanTrunkBuildMass } from "./IHumanTrunkBuildMass";
import { mirrorHumanTrunkMass } from "./mirrorHumanTrunkMass";

/**
 * Both sides of every mass on a base.
 * Parameter input: The laws.
 * Parameter part: The identical original trunk source used for wall placement.
 * Each original source carries its observations. Only the final pass
 * contributes to the published assembly diagnostics.
 * Parameter sources: The actual source results, including failed and intermediate
 * tape-pass attempts.
 * Returns: The masses that built.
 */
export function humanTrunkBuildMasses(
  input: IAutoMovieHumanTrunkBuild.IInput,
  part: IAutoMovieViewPart,
  diagnostics: IAutoMovieLoftContract.IDiagnostic[],
  sources: IAutoMovieHumanNamedSource[],
): IHumanTrunkBuildMass[] {
  const MASS_ORDER: number = 128;
  const out: IHumanTrunkBuildMass[] = [];
  for (const kind of ["breast", "gluteal"] as const) {
    const law: IAutoMovieHumanTrunkBuild.IMassLaw | null = input[kind];
    if (law === null) continue;

    // A pair whose footprints reach the median plane meets itself there:
    // the corner the two-part merge does not close.
    const clearance: number = law.target[2] - law.footprint[3];
    if (clearance <= 0) {
      diagnostics.push({
        producer: `mass.${kind}`,
        level: 3,
        contract: "pair",
        detail: `the footprint's medial edge ${law.footprint[3]} mm reaches the median plane from ${law.target[2]} mm: the pair meets itself, a corner left open`,
      });
      continue;
    }
    for (const side of ["left", "right"] as const) {
      const own: IAutoMovieHumanTrunkBuild.IMassLaw =
        side === "left" ? law : mirrorHumanTrunkMass(law);
      const name: string = `${kind}.${side}`;
      const placementResult: IAutoMovieResult<
        IAutoMovieHumanTrunkMassPlacement.IPlacement,
        IAutoMovieGeometryError,
        null
      > =
        humanTrunkMassPlacementOf(part, own.target, kind === "breast" ? 1 : -1);
      const findings: IAutoMovieLoftContract.IDiagnostic[] =
        humanMassDiagnostics(`mass.${name}`, "source placement", placementResult);
      if (!placementResult.success) {
        const failed: IAutoMovieHumanSourceRealization = {
          part: null,
          loft: null,
          view: null,
          diagnostics: findings,
        };
        sources.push({ name, result: failed });
        diagnostics.push(...failed.diagnostics);
        continue;
      }
      const leg: IAutoMovieHumanSourceDefinition | undefined =
        input.legs?.[side];
      const placement: IAutoMovieHumanTrunkMassPlacement.IPlacement =
        placementResult.value;
      const connectionResult: IAutoMovieResult<
        IAutoMovieHumanMassSource.IConnection,
        IAutoMovieGeometryError,
        null
      > =
        kind === "breast"
          ? humanBreastConnectionCreate({
              trunk: part,
              target: own.target,
              footprint: own.footprint,
              shoulder: own.shoulder,
              lateral: side === "left" ? 1 : -1,
            })
          : leg?.part !== null && leg?.part !== undefined && leg.view !== null
            ? humanGlutealConnectionCreate({
                trunk: part,
                leg: { part: leg.part, view: leg.view },
                target: own.target,
                footprint: own.footprint,
                shoulder: own.shoulder,
                lateral: side === "left" ? 1 : -1,
              })
            : humanResultFailure(
                "Gluteal contact requires the identical successful same-leg original",
                "$input.leg", { side, available: leg !== undefined },
                "the admitted original for the same leg", "construction",
              );
      findings.push(...humanMassDiagnostics(`mass.${name}`, "parent contact", connectionResult));
      if (!connectionResult.success) {
        const failed: IAutoMovieHumanSourceRealization = {
          part: null,
          loft: null,
          view: null,
          diagnostics: findings,
        };
        sources.push({ name, result: failed });
        diagnostics.push(...failed.diagnostics);
        continue;
      }
      const connection: IAutoMovieHumanMassSource.IConnection =
        connectionResult.value;
      const parent: (typeof connection.parent.sources)[number] | undefined =
        connection.parent.sources.find(
          (source: (typeof connection.parent.sources)[number]): boolean =>
            source.part === part,
        );
      if (parent === undefined)
        throw new Error(
          "A mass connection lost its identical original trunk field",
        );
      const attachment: IAutoMovieHumanSourceDefinition = humanMassPartDefine({
        name,
        connection,
        originalSource: { part, source: parent.source, orientation: 1 },
        centre: placement.centre,
        sourceFrame: { origin: connection.wall, normal: connection.normal },
        up: own.up,
        lateral: [0, 0, side === "left" ? 1 : -1],
        footprint: own.footprint,
        amplitude: connection.amplitude,
        profile: own.profile,
        shoulder: own.shoulder,
        order: MASS_ORDER,
        samples: MASS_ORDER,
        gap: HUMAN_TRUNK_VIEW_PART_GAP,
      });
      const built: IAutoMovieHumanSourceRealization = {
        ...attachment,
        diagnostics: [...findings, ...attachment.diagnostics],
        loft: null,
      };
      sources.push({ name, result: built });
      diagnostics.push(...built.diagnostics);
      if (built.part === null) continue;
      if (built.view === null) continue;
      out.push({
        kind,
        law: own,
        source: built.part,
        view: built.view,
        cap: Math.min(Math.min(...own.footprint) / 2, clearance),
      });
    }
  }
  return out;
}
