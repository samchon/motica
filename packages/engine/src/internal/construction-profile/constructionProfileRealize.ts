import type {
  IAutoMovieConstructionProfileRealize,
  IAutoMovieConstructionProfileSource,
  IAutoMovieConstructionState,
  IAutoMovieSolidBody,
} from "@automovie/interface";

import { restoreConstructionState } from "../solid-construction/restoreConstructionState";
import { snapConstructionState } from "../solid-construction/snapConstructionState";
import { appendConstructionProfileBody } from "./appendConstructionProfileBody";
import { constructionProfileRealizeEqual } from "./constructionProfileRealizeEqual";
import { createConstructionProfile } from "./createConstructionProfile";

export function constructionProfileRealize(
  node: IAutoMovieConstructionProfileRealize.INode,
  context: ReadonlyMap<string, IAutoMovieConstructionProfileSource> | undefined,
  body: IAutoMovieSolidBody.IBody,
  state: IAutoMovieConstructionState.IState,
  tolerance: number,
): void {
  const source: IAutoMovieConstructionProfileSource | undefined =
    context?.get(node.name);
  const { type: _type, ...definition } = node;
  if (source === undefined || !constructionProfileRealizeEqual(definition, source.definition)) {
    state.diagnostics.push({
      node: node.name,
      contract: "profile source",
      detail: "The invocation has no matching complete original profile declaration.",
    });
    return;
  }
  const prepared = createConstructionProfile(source);
  if (!prepared.success) {
    for (const error of prepared.errors)
      state.diagnostics.push({ node: node.name, contract: "profile source", detail: error.reason, findings: [error] });
    return;
  }
  const snapshot: IAutoMovieConstructionState.ISnapshot =
    snapConstructionState(body, state);
  try {
    const ends = appendConstructionProfileBody(body, prepared.value, tolerance);
    if (!ends.success) {
      restoreConstructionState(body, state, snapshot);
      for (const error of ends.errors)
        state.diagnostics.push({ node: node.name, contract: "profile source", detail: error.reason, findings: [error] });
      return;
    }
    for (let index: number = snapshot.faces; index < body.faces.length; index++)
      state.faces.set(body.faces[index]!.surface.name, index);
    (state.profiles ??= []).push(prepared.value);
    (state.profileEnds ??= []).push(...ends.value);
  } catch (error: unknown) {
    restoreConstructionState(body, state, snapshot);
    throw error;
  }
}
