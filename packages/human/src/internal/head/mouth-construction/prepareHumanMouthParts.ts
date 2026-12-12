import { AutoMovieEngineConstruction } from "@automovie/engine";
import type {
  IAutoMovieConstructionDiagnostic,
  IAutoMovieConstructionNode,
  IAutoMovieConstructionRealization,
  IAutoMovieHumanOralAnatomy,
  IAutoMovieViewPart,
} from "@automovie/interface";

import { AutoMovieHumanRootMerge } from "../../../generation/AutoMovieHumanRootMerge";
import type { IHumanMouthPiece } from "./IHumanMouthPiece";
import type { IHumanMouthAssembly } from "./IHumanMouthAssembly";

/**
 * Merge the teeth into their arch before separating enamel and gingiva for
 * shading. The root dies inside the gum. The collar covers a quarter of the
 * cervical shoulder on either side (docs/sources/makehuman-oral-proxies.md).
 *
 * @param mouth The placed arches.
 * @param parts Their lofts, the two gum sources and the tongue.
 * @param chord Surface chord tolerance in metres.
 * @returns Independent arch builders and the full material assembly. The
 *   latter reuses any arch already read for seam inspection.
 */
export function prepareHumanMouthParts(
  mouth: IAutoMovieHumanOralAnatomy,
  parts: readonly IAutoMovieViewPart[],
  chord: number,
): IHumanMouthAssembly {
  const sources: Map<string, IAutoMovieViewPart> = new Map(parts.map(
    (part: IAutoMovieViewPart): [string, IAutoMovieViewPart] => [part.name, part],
  ));
  function leaf(name: string): IAutoMovieConstructionNode {
    return { name, type: "source", source: name };
  }
  function realize(name: string, root: IAutoMovieConstructionNode): IAutoMovieConstructionRealization.IRealization {
    return AutoMovieEngineConstruction.realize({ name, root }, { chord, sources });
  }
  const arches: Partial<Record<"upper" | "lower", [IHumanMouthPiece, IHumanMouthPiece]>> = {};
  function arch(jaw: "upper" | "lower"): [IHumanMouthPiece, IHumanMouthPiece] {
    if (arches[jaw]) return arches[jaw];
    const hostFace: string = `mouth.gum.${jaw}`;
    let host: IAutoMovieConstructionNode = leaf(hostFace);
    for (const tooth of mouth.teeth) {
      if (tooth.jaw !== jaw) continue;
      const partFace: string = `mouth.tooth.${tooth.name}`;
      const breadth: number = (tooth.crown.width - tooth.crown.neck) / 8;
      host = AutoMovieHumanRootMerge.merge({
        name: `collar.${tooth.name}`, host, hostFace, part: leaf(partFace), partFace,
        chords: [breadth, breadth, breadth, breadth],
        scale: 1, along: false, mirrored: false,
        columns: sources.get(partFace)!.samples, rows: 4,
      });
    }
    const { mesh, diagnostics }: IAutoMovieConstructionRealization.IRealization =
      realize(`mouth.arch.${jaw}`, host);
    const enamel: IHumanMouthPiece = { name: `mouth.teeth.${jaw}`, positions: [], indices: [], diagnostics: [] };
    const gum: IHumanMouthPiece = { name: hostFace, positions: [], indices: [], diagnostics: [] };
    for (const { node, contract, detail } of diagnostics)
      gum.diagnostics.push(`${node} (${contract}): ${detail}`);
    const crown: boolean[] = mesh.owners.map((name: string): boolean => name.startsWith("mouth.tooth."));
    const enamelIndices: Map<number, number> = new Map();
    const gumIndices: Map<number, number> = new Map();
    // Assign a boundary triangle by majority. The material seam duplicates
    // the same positions and both pieces ride the same rigid jaw transform.
    for (let i: number = 0; i < mesh.indices.length; i += 3) {
      let count: number = 0;
      for (let k: number = i; k < i + 3; ++k)
        if (crown[mesh.coordinates[3 * mesh.indices[k]!]!]) ++count;
      const piece: IHumanMouthPiece = count >= 2 ? enamel : gum;
      const remap: Map<number, number> = count >= 2 ? enamelIndices : gumIndices;
      for (let k: number = i; k < i + 3; ++k) {
        const v: number = mesh.indices[k]!;
        let index: number | undefined = remap.get(v);
        if (index === undefined) {
          index = piece.positions.length / 3;
          remap.set(v, index);
          piece.positions.push(mesh.positions[3 * v]!, mesh.positions[3 * v + 1]!, mesh.positions[3 * v + 2]!);
        }
        piece.indices.push(index);
      }
    }
    arches[jaw] = [enamel, gum];
    return arches[jaw];
  }
  let pieces: IHumanMouthPiece[] | undefined;
  function assemble(): IHumanMouthPiece[] {
    if (pieces) return pieces;
    const [top, maxilla]: [IHumanMouthPiece, IHumanMouthPiece] = arch("upper");
    const [bottom, mandible]: [IHumanMouthPiece, IHumanMouthPiece] = arch("lower");
    const name: string = "mouth.tongue";
    const tongue: IAutoMovieConstructionRealization.IRealization = realize(name, leaf(name));
    pieces = [top, bottom, maxilla, mandible, {
      name,
      positions: tongue.mesh.positions,
      indices: tongue.mesh.indices,
      diagnostics: tongue.diagnostics.map(
        ({ node, contract, detail }: IAutoMovieConstructionDiagnostic): string =>
          `${node} (${contract}): ${detail}`,
      ),
    }];
    return pieces;
  }
  return { arch, assemble };
}
