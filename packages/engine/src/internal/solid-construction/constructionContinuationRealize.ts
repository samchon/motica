import { readGeometryFailureReason } from "../geometry-result/readGeometryFailureReason";
import type {
  IAutoMovieResult,
  IAutoMovieConstructionContinuation,
  IAutoMovieConstructionNode,
  IAutoMovieConstructionState,
  IAutoMovieLoftChain,
  IAutoMovieSolidBody,
  IAutoMovieGeometryError,
} from "@automovie/interface";

import { AutoMovieEngineLoftChain } from "../../geometry/AutoMovieEngineLoftChain";
import { AutoMovieEngineSolidBody } from "../../geometry/AutoMovieEngineSolidBody";
import { applyConstructionContinuation } from "./applyConstructionContinuation";
import { constructionBridgeRealize } from "./constructionBridgeRealize";
import { createConstructionRing } from "./createConstructionRing";
import { restoreConstructionState } from "./restoreConstructionState";
import { signConstructionContinuation } from "./signConstructionContinuation";
import { snapConstructionState } from "./snapConstructionState";

export function constructionContinuationRealize(
  node: IAutoMovieConstructionContinuation,
  body: IAutoMovieSolidBody.IBody,
  state: IAutoMovieConstructionState.IState,
  walk: (node: IAutoMovieConstructionNode) => void,
  report: (
    node: string, contract: string, detail: string,
    findings?: readonly IAutoMovieGeometryError[],
  ) => void,
): void {
  // Two ends whose sections cannot share one ring are joined by a band (`IAutoMovieConstructionContinuation.band`).
  if (node.band !== undefined)
    return constructionBridgeRealize(
      { ...node, band: node.band },
      body,
      state,
      walk,
      report,
    );
  walk(node.host);
  const hostIndex: number | undefined = state.faces.get(node.hostFace);
  const hostChain: IAutoMovieLoftChain | undefined = state.chains.get(
    node.hostFace,
  );
  if (hostIndex === undefined || hostChain === undefined)
    return report(
      node.name,
      "host face",
      `the host face ${node.hostFace} was not realized`,
    );
  const hostKind: "start" | "end" = node.hostEnd === "bottom" ? "start" : "end";
  if (AutoMovieEngineSolidBody.ended(body, hostIndex, hostKind))
    return report(
      node.name,
      "shared end",
      `the host face's ${node.hostEnd} end is already cut away by a join or a trim`,
    );
  const snapshot: IAutoMovieConstructionState.ISnapshot =
    snapConstructionState(body, state);
  const previous: IAutoMovieConstructionState.IOverride | undefined =
    state.overrides.get(node.partFace);
  const override: IAutoMovieConstructionState.IOverride = {
    apply: (
      chain: IAutoMovieLoftChain,
    ): IAutoMovieResult<IAutoMovieLoftChain, IAutoMovieGeometryError, null> => {
      // Both ends of one leaf can belong to enclosing continuation nodes.
      // Preserve their endpoint transformations and their distinct outcomes.
      let inherited: IAutoMovieLoftChain = chain;
      if (previous !== undefined) {
        const result: IAutoMovieResult<IAutoMovieLoftChain, IAutoMovieGeometryError, null> =
          previous.apply(chain);
        if (!result.success) {
          previous.error = readGeometryFailureReason(result);
          previous.findings = result.errors;
          return result;
        }
        previous.applied = true;
        inherited = result.value;
      }
      return applyConstructionContinuation(
        hostChain,
        node.hostEnd,
        inherited,
        node.partEnd,
      );
    },
    applied: false,
    error: null,
  };

  /*
   * Keep the diagnostic while discarding every post-checkpoint part effect.
   */
  function fail(detail: string, findings?: readonly IAutoMovieGeometryError[]): void {
    report(node.name, "shared end", detail, findings);
    restoreConstructionState(body, state, snapshot);
  }
  state.overrides.set(node.partFace, override);
  try {
    walk(node.part);
    const partIndex: number | undefined = state.faces.get(node.partFace);
    if (!override.applied || partIndex === undefined)
      return fail(
        override.error ?? `the part face ${node.partFace} was not realized`,
        override.findings,
      );
    const partKind: "start" | "end" =
      node.partEnd === "bottom" ? "start" : "end";
    if (AutoMovieEngineSolidBody.ended(body, partIndex, partKind))
      return fail(
        `the part face's ${node.partEnd} end was cut away or shared by its subtree`,
      );
    if (hostChain.samples < 3)
      return fail("the shared ring needs at least three host phase samples");
    const partChain: IAutoMovieLoftChain = state.chains.get(node.partFace)!;
    const ring = createConstructionRing(body, {
      host: hostIndex,
      hostStation: AutoMovieEngineLoftChain.station(hostChain, node.hostEnd),
      hostKind,
      part: partIndex,
      partStation: AutoMovieEngineLoftChain.station(partChain, node.partEnd),
      partKind,
      count: hostChain.samples,
      sign: signConstructionContinuation(node.hostEnd, node.partEnd),
    });
    if (!ring.success) return fail(readGeometryFailureReason(ring), ring.errors);
  } catch (error: unknown) {
    restoreConstructionState(body, state, snapshot);
    throw error;
  } finally {
    if (previous === undefined) state.overrides.delete(node.partFace);
    else state.overrides.set(node.partFace, previous);
  }
}
