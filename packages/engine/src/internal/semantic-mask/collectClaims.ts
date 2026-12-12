import {
  IAutoMovieSpace,
  type IAutoMovieRenderSubject,
} from "@automovie/interface";

import { AutoMovieEngineRenderNode } from "../../render/AutoMovieEngineRenderNode";
import { AutoMovieEngineSemanticMaskSpaceNode } from "../../render/AutoMovieEngineSemanticMaskSpaceNode";
import type { IClaim } from "./IClaim";
import { environmentClaims } from "./environmentClaims";

/*
 * Every entity-level claim in the subject, excluding instanced slots.
 */
export function collectClaims(subject: IAutoMovieRenderSubject): IClaim[] {
  const claims: IClaim[] = [];
  const owned: Set<string> = new Set<string>();
  for (const environment of subject.environments ?? [])
    for (const claim of environmentClaims(environment, owned)) claims.push(claim);
  for (const node of subject.scene.nodes)
    if (!owned.has(node.id))
      claims.push({
        id: `node:${node.id}`,
        kind: "node",
        label: null,
        owner: null,
        nodes: [node.id],
        slot: null,
      });
  const space: IAutoMovieSpace | null = subject.scene.space ?? null;
  if (space !== null)
    claims.push({
      id: `node:${space.id}`,
      kind: "node",
      label: "space",
      owner: null,
      // The viewer groups every standable surface under one named object; the
      // ground is one drawable, not one per polygon patch.
      nodes: [AutoMovieEngineSemanticMaskSpaceNode],
      slot: null,
    });
  for (const instanceSet of subject.instanceSets ?? [])
    claims.push({
      id: `instance-set:${instanceSet.id}`,
      kind: "instance-set",
      label: null,
      owner: null,
      nodes: [],
      slot: null,
    });
  for (const body of subject.waterBodies ?? [])
    claims.push({
      id: `water-body:${body.id}`,
      kind: "water-body",
      label: null,
      owner: body.owner,
      // The free surface a bound domain draws is one viewer object of its own,
      // named after the domain rather than after the body, so the join has to
      // carry that name too; without it the water would paint the reserved
      // background and a segmentation consumer would read the pond as nothing.
      nodes:
        body.domain === null
          ? body.nodes
          : [...body.nodes, AutoMovieEngineRenderNode.autoMovieFluidSurfaceNodeName(body.domain.id)],
      slot: null,
    });
  // Cloth and planting paint pixels no scene node holds. Addressing them by the
  // viewer names their own builders assign is what keeps a curtain a curtain in
  // the mask instead of an unaddressed mesh painted background.
  for (const panel of subject.softBodies ?? [])
    claims.push({
      id: `soft-body:${panel.domain.id}`,
      kind: "soft-body",
      label: null,
      owner: panel.owner,
      nodes: [AutoMovieEngineRenderNode.autoMovieSoftBodyNodeName(panel.domain.id)],
      slot: null,
    });
  for (const planting of subject.plantings ?? [])
    claims.push({
      id: `planting:${planting.cluster.id}`,
      kind: "planting",
      label: null,
      owner: planting.owner,
      // One claim for the cluster group, so both instanced batches under it
      // resolve to the same colour: a bed of ferns is one thing a segmentation
      // consumer asks about, not two.
      nodes: [AutoMovieEngineRenderNode.autoMoviePlantingNodeName(planting.cluster.id)],
      slot: null,
    });
  // A surface graphic paints its whole face under its own id, whatever its
  // layers hold, so a regional prompt can target the screen or the sign.
  for (const track of subject.surfaceGraphics ?? []) {
    const name: string = AutoMovieEngineRenderNode.autoMovieSurfaceGraphicNodeName(
      track.node,
      track.surface,
    );
    claims.push({
      id: name,
      kind: "surface-graphic",
      label: null,
      owner: `node:${track.node}`,
      nodes: [name],
      slot: null,
    });
  }
  // A flame is its own drawable, owned by the prop it burns on.
  for (const cue of subject.flames ?? []) {
    const name: string = AutoMovieEngineRenderNode.autoMovieFlameNodeName(
      cue.node,
      cue.id,
    );
    claims.push({
      id: name,
      kind: "flame",
      label: cue.size.kind,
      owner: `node:${cue.node}`,
      nodes: [name],
      slot: null,
    });
  }
  return claims;
}
