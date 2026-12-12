import type {
  AutoMovieRenderMetric,
  IAutoMovieCompiledInstanceSet,
  IAutoMovieConstraintError,
  IAutoMovieMaterial,
  IAutoMovieMeasureRenderInventory,
  IAutoMovieModel,
  IAutoMovieRenderAnalysisGap,
  IAutoMovieRenderInventory,
  IAutoMovieRenderModelCost,
  IAutoMovieRenderOwnerCost,
  IAutoMovieRenderSubject,
  IAutoMovieRenderTargetSettings,
  IAutoMovieRenderTotals,
  IAutoMovieRenderWaterBody,
  IAutoMovieResolveShadowProfile,
  IAutoMovieResult,
  IAutoMovieSemanticMask,
  IAutoMovieSemanticMaskEntry,
  IAutoMovieSpace,
} from "@automovie/interface";

import type { AutoMovieEngineRenderMeasureTypes } from "../../render/AutoMovieEngineRenderMeasureTypes";
import type { IRenderMaterialResolution } from "../render-material/IRenderMaterialResolution";
import { prepareRenderMaterialTable } from "../render-material/prepareRenderMaterialTable";
import { resolveRenderMaterialCandidates } from "../render-material/resolveRenderMaterialCandidates";
import { semanticMaskNodeIndex } from "../semantic-mask/semanticMaskNodeIndex";
import { resolveShadowProfile } from "../shadow-admission/resolveShadowProfile";
import { compareCodeUnits } from "../text-order/compareCodeUnits";
import type { IMeasureRenderInventoryPopulation } from "./IMeasureRenderInventoryPopulation";
import type { IMeasureRenderInventorySimulation } from "./IMeasureRenderInventorySimulation";
import type { IMeasureRenderPassesResult } from "./IMeasureRenderPassesResult";
import type { IMeasureRenderTexturesResult } from "./IMeasureRenderTexturesResult";
import { measureInventoryFilmStage } from "./measureInventoryFilmStage";
import { measureInventoryPopulation } from "./measureInventoryPopulation";
import { measureInventorySimulation } from "./measureInventorySimulation";
import { measureRenderGeometryBytes } from "./measureRenderGeometryBytes";
import { measureRenderPasses } from "./measureRenderPasses";
import { measureRenderTextures } from "./measureRenderTextures";

/**
 * Measure what one frame of a subject commits the renderer to.
 *
 * Everything here is exact or an explicit upper bound, and the difference is
 * stated per metric rather than left to a reader:
 *
 * - Counts of nodes, lights, slots, chunks and materials are exact;
 * - Texture allocations use the conservative union of sampler, environment and
 *   shadow consumers. Uncertified identities/profiles or unsafe counts remain
 *   null rather than an invented exact native allocation population;
 * - Triangles, vertices and draw calls for instanced sets are UPPER BOUNDS,
 *   taken over the most expensive level of detail and the most expensive
 *   prototype a slot could select, because level-of-detail selection and
 *   frustum culling are camera facts and a budget must hold for every
 *   camera;
 * - Texture bytes are conservative uncompressed-storage estimates from decoded
 *   facts and required target profiles. Unresolved dimensions, representation
 *   or residency facts remain null rather than invented storage.
 *
 * The upper-bound direction is the only safe one. A budget checked against an
 * average would pass a production that stutters whenever the camera turns
 * toward the crowd, which is exactly the frame anyone would have wanted the
 * budget to catch.
 *
 * Simulated drawables — cloth panels, planting clusters and water surfaces —
 * are measured beside the staged ones. They are held by no scene node, so
 * leaving them out was never "not yet supported": it was a triangle count for
 * a room the curtain, the fern bed and the pond are missing from, checked
 * against a budget and reported as cleared. Their cost comes from the domain
 * record alone and no solve has to run, which is what lets a production be
 * refused before the first step is integrated.
 *
 * Owners are the semantic ids of the mask, so a cost in the report and a
 * colour in the mask name the same thing. Shared resources that draw no
 * pixels of their own carry a `material:`, `texture:` or `light:` identity
 * instead.
 *
 * A row that is one further whole-frame pass over geometry the other rows
 * already counted, such as a shadow view's depth pass or the outline guide
 * pass, is marked `pass` rather than `own`. The pass belongs in the
 * conservative one-frame peak and its own identity is worth keeping, but its
 * cost is the sum of every drawable that preceded it rather than the owner's
 * own complexity, so the report keeps its attribution without ranking it as
 * an editable owner.
 */
export function measureRenderInventory(
  props: IAutoMovieMeasureRenderInventory.IProps,
): IAutoMovieResult<IAutoMovieRenderInventory, IAutoMovieConstraintError, IAutoMovieRenderInventory | null> {
  const {
    subject,
    mask,
  }: {
    subject: IAutoMovieRenderSubject;
    mask: IAutoMovieSemanticMask;
    settings?: IAutoMovieRenderTargetSettings;
  } = props;
  const shadowProfile: IAutoMovieResolveShadowProfile.IResult = resolveShadowProfile({
    lights: subject.scene.lights,
    shadows:
      subject.scene.environment?.shadows ??
      (props.settings === undefined
        ? null
        : {
            enabled: props.settings.shadows,
            type:
              props.settings.shadowType === "none"
                ? "pcf"
                : props.settings.shadowType,
          }),
  });
  if (!shadowProfile.success) return shadowProfile;
  const { casters } = shadowProfile.value;
  const nodeIndex: Map<string, IAutoMovieSemanticMaskEntry> =
    semanticMaskNodeIndex(mask);
  const byId: Map<string, IAutoMovieModel> = new Map(
    subject.models.map((model: IAutoMovieModel): [string, IAutoMovieModel] => [
      model.id,
      model,
    ]),
  );
  function model(id: string, cited: string): IAutoMovieModel {
    const found: IAutoMovieModel | undefined = byId.get(id);
    if (found === undefined)
      throw new Error(
        `render inventory cannot measure ${cited}: model "${id}" is absent from the subject's models`,
      );
    return found;
  }

  const costs: Map<string, IAutoMovieRenderModelCost> = new Map<
    string,
    IAutoMovieRenderModelCost
  >();
  const owners: IAutoMovieRenderOwnerCost[] = [];
  const gaps: IAutoMovieRenderAnalysisGap[] = [];
  const drawnModels: Set<string> = new Set<string>();
  const flattenedModels: Set<string> = new Set<string>();
  function add(
    owner: string,
    source: string,
    metric: AutoMovieRenderMetric,
    cost: number,
    // A row is the owner's own cost unless the caller says it is one further
    // pass over what the rows before it already counted. Only the frame passes
    // below say otherwise, and the report ranks the two differently.
    kind: IAutoMovieRenderOwnerCost["kind"] = "own",
  ): void {
    owners.push({ owner, source, metric, cost, kind });
  }

  // Every material the subject declares, drawn or not. A simulated drawable
  // names a material the way a model part does, and that name has to resolve
  // somewhere before its textures can be counted; resolving it against the
  // DRAWN models only would refuse a curtain fabric declared on a model this
  // shot does not stage.
  const materials: Map<string, IAutoMovieMaterial> = new Map<
    string,
    IAutoMovieMaterial
  >();
  const declared: Map<string, IRenderMaterialResolution> =
    prepareRenderMaterialTable(subject.models);
  let defaultMaterials: number = 0;
  /**
   * Count the material one simulated drawable binds.
   *
   * A named material is the same object a model part would bind, so it joins
   * the shared table and its textures are counted once however many drawables
   * name it. An unnamed one is a material the renderer creates for that
   * drawable alone, so it is counted once per drawable and binds no texture:
   * that is what the viewer actually builds, and reporting nothing for it would
   * put the compiled bound below what a live scene submits.
   */
  function cite(
    material: string | null,
    owner: string,
    source: string,
    cited: string,
  ): void {
    if (material === null) {
      ++defaultMaterials;
      add(`material:${owner}/default`, source, "materials", 1);
      return;
    }
    const resolution: IRenderMaterialResolution =
      declared.get(material) ?? resolveRenderMaterialCandidates(material, []);
    if (!resolution.success)
      throw new Error(
        `render inventory cannot measure ${cited}: ${resolution.message}`,
      );
    materials.set(material, resolution.material);
  }

  const population: IMeasureRenderInventoryPopulation = measureInventoryPopulation(
    {
      subject,
      nodeIndex,
      model,
      costs,
      drawnModels,
      flattenedModels,
      add,
    },
  );
  const {
    space,
    groundBytes,
    instanceChunks,
  }: {
    triangles: number;
    vertices: number;
    drawCalls: number;
    space: IAutoMovieSpace | null;
    groundBytes: number;
    instanceSlots: number;
    instanceChunks: number;
    simulatedNodes: number;
  } = population;
  const simulation: IMeasureRenderInventorySimulation = measureInventorySimulation(
    {
      ...population,
      subject,
      gaps,
      add,
      cite,
    },
  );
  let {
    triangles,
    drawCalls,
  }: {
    triangles: number;
    vertices: number;
    drawCalls: number;
    instanceSlots: number;
    simulatedNodes: number;
    simulatedBytes: number;
    fluidCells: number;
    fluidParticles: number;
    unmeasured: string[];
    unsolved: IAutoMovieRenderWaterBody[];
  } = simulation;
  const {
    vertices,
    instanceSlots,
    simulatedNodes,
    simulatedBytes,
    fluidCells,
    fluidParticles,
    unmeasured,
    unsolved,
  }: {
    triangles: number;
    vertices: number;
    drawCalls: number;
    instanceSlots: number;
    simulatedNodes: number;
    simulatedBytes: number;
    fluidCells: number;
    fluidParticles: number;
    unmeasured: string[];
    unsolved: IAutoMovieRenderWaterBody[];
  } = simulation;

  // --- materials and textures ----------------------------------------------
  const {
    textures,
    textureBytes,
    textureAllocations,
    errors: textureErrors,
  }: IMeasureRenderTexturesResult = measureRenderTextures({
    subject,
    casters,
    byId,
    drawnModels,
    materials,
    defaultMaterials,
    add,
    gaps,
  });

  // --- geometry memory ------------------------------------------------------
  const geometryBytes: number = measureRenderGeometryBytes({
    base: groundBytes + simulatedBytes,
    byId,
    drawnModels,
    flattenedModels,
    costs,
    add,
  });

  // --- film stage targets and passes, over the opaque frame -----------------
  const film: AutoMovieEngineRenderMeasureTypes.IFilmStageResult =
    measureInventoryFilmStage({
      subject,
      ...(props.settings === undefined ? {} : { settings: props.settings }),
      drawCalls,
      triangles,
      casters,
      add,
      gaps,
    });

  // --- lights, shadow maps, outline, feeds and background -------------------
  const passes: IMeasureRenderPassesResult = measureRenderPasses({
    subject,
    casters,
    drawCalls,
    triangles,
    add,
  });
  const { shadowMaps, feeds }: IMeasureRenderPassesResult = passes;
  drawCalls = passes.drawCalls;
  triangles = passes.triangles;

  const nodes: number =
    subject.scene.nodes.length + (space === null ? 0 : 1) + simulatedNodes;
  // A cluster whose drawn prototype nobody stated leaves an unknown share of
  // the geometry out, so the totals it belongs to are absent rather than a sum
  // that reads complete while missing a fern bed.
  const partial: boolean = unmeasured.length !== 0;
  const totals: IAutoMovieRenderTotals = {
    triangles:
      partial || film.triangles === null ? null : triangles + film.triangles,
    vertices: partial ? null : vertices,
    drawCalls: film.drawCalls === null ? null : drawCalls + film.drawCalls,
    materials: materials.size + defaultMaterials,
    textures:
      textureAllocations === null || film.targets === null
        ? null
        : textureAllocations + feeds.targets + film.targets,
    textureBytes:
      textureBytes === null || film.bytes === null
        ? null
        : textureBytes + feeds.bytes + film.bytes,
    geometryBytes: partial ? null : geometryBytes,
    lights: subject.scene.lights.length,
    shadowMaps,
    nodes,
    instanceSets: (subject.instanceSets ?? []).length,
    instanceSlots,
    instanceChunks,
    fluidCells: unsolved.length !== 0 ? null : fluidCells,
    fluidParticles: unsolved.length !== 0 ? null : fluidParticles,
  };
  const value: IAutoMovieRenderInventory = {
    version: 1,
    models: [...costs.values()].sort(
      (
        left: IAutoMovieRenderModelCost,
        right: IAutoMovieRenderModelCost,
      ): number => compareCodeUnits(left.model, right.model),
    ),
    textures,
    instanceSets: (subject.instanceSets ?? [])
      .map(
        (
          instanceSet: IAutoMovieCompiledInstanceSet,
        ): {
          instanceSet: string;
          slots: number;
          chunks: number;
          prototypes: number;
          drawCallUpperBound: number;
        } => ({
          instanceSet: instanceSet.id,
          slots: instanceSet.count,
          chunks: instanceSet.chunks.length,
          prototypes: instanceSet.prototypes.length,
          drawCallUpperBound: owners
            .filter(
              (entry: IAutoMovieRenderOwnerCost): boolean =>
                entry.owner === `instance-set:${instanceSet.id}` &&
                entry.metric === "drawCalls",
            )
            .reduce(
              (sum: number, entry: IAutoMovieRenderOwnerCost): number =>
                sum + entry.cost,
              0,
            ),
        }),
      )
      .sort(
        (
          left: {
            instanceSet: string;
            slots: number;
            chunks: number;
            prototypes: number;
            drawCallUpperBound: number;
          },
          right: {
            instanceSet: string;
            slots: number;
            chunks: number;
            prototypes: number;
            drawCallUpperBound: number;
          },
        ): number => compareCodeUnits(left.instanceSet, right.instanceSet),
      ),
    totals,
    owners: owners.sort(
      (
        left: IAutoMovieRenderOwnerCost,
        right: IAutoMovieRenderOwnerCost,
      ): number =>
        compareCodeUnits(left.owner, right.owner) ||
        compareCodeUnits(left.metric, right.metric),
    ),
    gaps,
  };
  return textureErrors.length === 0
    ? { ...shadowProfile, value }
    : { ...shadowProfile, success: false, value, errors: textureErrors };
}
