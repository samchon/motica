import { refuseGeometry } from "../geometry-result/refuseGeometry";
import type {
  IAutoMovieResult,
  IAutoMovieConstructionNode,
  IAutoMovieConstructionSplit,
  IAutoMovieConstructionSplitCompose,
  IAutoMovieConstructionState,
  IAutoMovieLoftChain,
  IAutoMovieSolidBody,
  IAutoMovieSolidSurface,
  IAutoMovieGeometryError,
} from "@automovie/interface";

import { AutoMovieEngineLoftFrame } from "../../geometry/AutoMovieEngineLoftFrame";
import { AutoMovieEngineSolidBody } from "../../geometry/AutoMovieEngineSolidBody";
import { CONSTRUCTION_VIEWS_SCALE } from "../solid-construction/CONSTRUCTION_VIEWS_SCALE";
import type { IConstructionSplitRealizeFace } from "./IConstructionSplitRealizeFace";
import { basisConstructionSplitCompose } from "./basisConstructionSplitCompose";

/*
 * Walk every child and admit its face: realized after the checkpoint and not
 * already cut on the side that faces the host. Returns the faces in the
 * children's order, or the refusal.
 */
export function constructionSplitRealizeAdmit(
  node: IAutoMovieConstructionSplit,
  body: IAutoMovieSolidBody.IBody,
  state: IAutoMovieConstructionState.IState,
  snapshot: IAutoMovieConstructionState.ISnapshot,
  walk: (node: IAutoMovieConstructionNode) => void,
): IAutoMovieResult<IConstructionSplitRealizeFace[], IAutoMovieGeometryError, null> {
  for (const child of node.children) walk(child.part);
  const out: IConstructionSplitRealizeFace[] = [];
  for (const child of node.children) {
    const index: number | undefined = state.faces.get(child.partFace);
    const chain: IAutoMovieLoftChain | undefined = state.chains.get(
      child.partFace,
    );
    if (index === undefined || index < snapshot.faces || chain === undefined)
      return refuseGeometry("construction", `the child face ${child.partFace} was not realized`);
    const kind: "start" | "end" = child.partEnd === "bottom" ? "start" : "end";
    if (AutoMovieEngineSolidBody.ended(body, index, kind))
      return refuseGeometry("construction", `the child face ${child.partFace}'s ${child.partEnd} side is already cut away`);
    const surface: IAutoMovieSolidSurface = body.faces[index]!.surface;
    const into: 1 | -1 = child.partEnd === "bottom" ? 1 : -1;
    const domain: [number, number] = surface.domain ?? [
      chain.layers[0]!.y,
      chain.layers[chain.layers.length - 1]!.y,
    ];
    const layer: IAutoMovieLoftChain.ILayer =
      chain.layers[child.partEnd === "bottom" ? 0 : chain.layers.length - 1]!;
    const basis: IAutoMovieConstructionSplitCompose.IBasis | null =
      basisConstructionSplitCompose(
        layer.frame ?? AutoMovieEngineLoftFrame.horizontal(layer.y),
        into,
      );
    out.push({
      index,
      chain,
      surface,
      into,
      kind,
      domain,
      read:
        basis === null
          ? null
          : {
              name: child.partFace,
              surface,
              into,
              stations: chain.layers
                .map((l: IAutoMovieLoftChain.ILayer): number => l.y)
                .filter(
                  (y: number): boolean => y >= domain[0] && y <= domain[1],
                ),
              rail: child.rail * CONSTRUCTION_VIEWS_SCALE,
              basis,
            },
    });
  }
  return { success: true, value: out };
}
