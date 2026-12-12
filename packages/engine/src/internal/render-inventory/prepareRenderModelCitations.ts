import type {
  IAutoMovieCompiledInstancePrototype,
  IAutoMovieModel,
  IAutoMovieRenderSubject,
} from "@automovie/interface";

import type { IRenderModelCitation } from "./IRenderModelCitation";

/**
 * Collect every model the subject draws, once each, with the tier its
 * citations agree on.
 *
 * Scene nodes cite a model with no tier; instance-set prototypes and
 * formations cite one per level of detail. A model cited at two tiers, or both
 * by a tier and by a scene node, has no single tier. The pass visits the
 * subject in the order the population accounting does, so the first refusal
 * is the same one. It resolves every tier before any cost is measured, so each
 * cost row is written once and only read afterwards, as ozz-animation
 * validates its inputs before a run and then reads its prepared keyframes
 * read-only (ozz-animation 744eb9d `sampling_job.cc` `SamplingJob::Run`).
 */
export function prepareRenderModelCitations(
  subject: IAutoMovieRenderSubject,
  model: (id: string, cited: string) => IAutoMovieModel,
): Map<string, IRenderModelCitation> {
  const citations: Map<string, IRenderModelCitation> = new Map<
    string,
    IRenderModelCitation
  >();
  function cite(
    found: IAutoMovieModel,
    tier: "hero" | "near" | "far" | null,
  ): void {
    const prior: IRenderModelCitation | undefined = citations.get(found.id);
    if (prior === undefined) citations.set(found.id, { model: found, tier });
    else if (prior.tier !== tier)
      citations.set(found.id, { model: prior.model, tier: null });
  }
  for (const node of subject.scene.nodes)
    cite(model(node.model, `scene node "${node.id}"`), null);
  for (const instanceSet of subject.instanceSets ?? []) {
    const prototypes: IAutoMovieCompiledInstancePrototype[] =
      instanceSet.prototypes;
    for (const prototype of prototypes) {
      if (prototype.lod.length === 0)
        throw new Error(
          `render inventory cannot measure instance set "${instanceSet.id}": prototype "${prototype.id}" declares no level of detail`,
        );
      for (const lod of prototype.lod)
        cite(
          model(
            lod.runtimeModel,
            `instance set "${instanceSet.id}" prototype "${prototype.id}" LOD "${lod.tier}"`,
          ),
          lod.tier,
        );
    }
  }
  for (const formation of subject.formations ?? []) {
    if (formation.lod.length === 0)
      throw new Error(
        `render inventory cannot measure formation "${formation.id}": it declares no level of detail`,
      );
    for (const lod of formation.lod)
      cite(
        model(lod.runtimeModel, `formation "${formation.id}" LOD "${lod.tier}"`),
        lod.tier,
      );
  }
  return citations;
}
