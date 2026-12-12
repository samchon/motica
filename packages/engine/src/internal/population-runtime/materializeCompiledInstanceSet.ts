import type {
  IAutoMovieCompiledInstancePrototype,
  IAutoMovieCompiledInstanceSet,
  IAutoMovieInstanceSetDesign,
  IAutoMovieInstanceSetLayout,
  IAutoMovieInstanceSetPlacement,
  IAutoMovieInstanceSlot,
  IAutoMovieMaterializeCompiledInstanceSet,
  IAutoMovieModel,
  IAutoMovieModelLod,
  IAutoMovieSummarizeCompiledSlotChunks,
  IAutoMovieVector3,
  IAutoMovieWorldRoute,
} from "@automovie/interface";

import { AutoMovieEngineInstanceChunkSize } from "../../populationRuntime/AutoMovieEngineInstanceChunkSize";
import { AutoMovieEngineRenderTarget } from "../../render/AutoMovieEngineRenderTarget";
import { AutoMovieEngineCanonicalJson } from "../../text/AutoMovieEngineCanonicalJson";
import { compiledPopulationRepresentation } from "./compiledPopulationRepresentation";
import { prepareInstanceSlot } from "./prepareInstanceSlot";
import { summarizeCompiledSlotChunks } from "./summarizeCompiledSlotChunks";

export function materializeCompiledInstanceSet(
  props: IAutoMovieMaterializeCompiledInstanceSet.IProps,
): IAutoMovieCompiledInstanceSet {
  const instanceSet: IAutoMovieInstanceSetDesign = props.instanceSet;
  const layout: IAutoMovieInstanceSetLayout = instanceSet.layout;
  const models: ReadonlyMap<string, IAutoMovieModel> =
    props.models ?? new Map<string, IAutoMovieModel>();
  const projectionRadii: ReadonlyMap<string, number> =
    props.projectionRadii ?? new Map<string, number>();
  const route: IAutoMovieWorldRoute | null =
    layout.kind === "along-route"
      ? (props.world.routes.find(
          (candidate: IAutoMovieWorldRoute): boolean =>
            candidate.id === layout.route,
        ) ?? null)
      : null;
  function compilePrototype(prototype: {
    id: string;
    model: string;
    weight: number;
    lod?: IAutoMovieModelLod[] | undefined;
  }): IAutoMovieCompiledInstancePrototype {
    const representation = compiledPopulationRepresentation({
      model: prototype.model,
      tiers: prototype.lod ?? [],
      models,
      projectionRadii,
    });
    return {
      id: prototype.id,
      model: prototype.model,
      weight: prototype.weight,
      lod: representation.lod,
      projectionRadius: representation.projectionRadius,
    };
  }
  const defaultPrototype: IAutoMovieCompiledInstancePrototype = compilePrototype(
    {
      id: "default",
      model: instanceSet.model,
      weight: 1,
      lod: instanceSet.lod,
    },
  );
  // The base `default` heads the table even when the design declares no
  // prototypes of its own, so every compiled slot's `prototype` resolves.
  const prototypes: IAutoMovieCompiledInstancePrototype[] = [
    defaultPrototype,
    ...(instanceSet.prototypes ?? []).map(compilePrototype),
  ];
  const placement: IAutoMovieInstanceSetPlacement = {
    id: instanceSet.id,
    count: instanceSet.count,
    model: instanceSet.model,
    layout,
    route,
    anchor: instanceSet.anchor,
    facingDeg: instanceSet.facingDeg,
    seed: instanceSet.seed,
    variation: instanceSet.variation,
    prototypes,
  };
  const slotOf: (slot: number) => IAutoMovieInstanceSlot =
    prepareInstanceSlot(placement);
  function position(slot: number): IAutoMovieVector3 {
    return slotOf(slot).position;
  }
  const measured: IAutoMovieSummarizeCompiledSlotChunks.IResult =
    summarizeCompiledSlotChunks(
      instanceSet.count,
      AutoMovieEngineInstanceChunkSize,
      position,
    );
  const chunks: typeof measured.chunks = measured.chunks;
  const summary: typeof measured.summary = measured.summary;
  const core: Omit<IAutoMovieCompiledInstanceSet, "digest"> = {
    version: 1 as const,
    id: instanceSet.id,
    count: instanceSet.count,
    model: instanceSet.model,
    prototypes,
    layout: structuredClone(layout),
    route: route === null ? null : structuredClone(route),
    anchor: structuredClone(instanceSet.anchor),
    facingDeg: instanceSet.facingDeg,
    seed: instanceSet.seed,
    variation: structuredClone(instanceSet.variation),
    ...summary,
    projectionRadius: Math.max(
      ...prototypes.map(
        (prototype: IAutoMovieCompiledInstancePrototype): number =>
          prototype.projectionRadius,
      ),
    ),
    chunks,
    lod: defaultPrototype.lod,
  };
  return {
    ...core,
    digest: AutoMovieEngineRenderTarget.autoMovieRenderDigest(
      AutoMovieEngineCanonicalJson.canonicalize(core),
    ),
  };
}
