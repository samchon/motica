import type {
  IAutoMovieBuiltConnector,
  IAutoMovieBuiltElement,
  IAutoMovieBuiltEnvironment,
  IAutoMovieBuiltPopulation,
  IAutoMovieBuiltSurface,
  IAutoMovieConstraintViolation,
  IAutoMovieModel,
  IAutoMoviePlanarPoint,
  IAutoMovieValidateBuiltEnvironment,
  IAutoMovieConstraintValidation,
  IAutoMovieViolationCollector,
} from "@automovie/interface";

import { AutoMovieEngineModelValidation } from "../../validation/AutoMovieEngineModelValidation";
import { AutoMovieEngineProductionValidation } from "../../validation/AutoMovieEngineProductionValidation";
import { AutoMovieEngineValidation } from "../../validation/AutoMovieEngineValidation";
import { AutoMovieEngineViolationCollector } from "../validation-diagnostics/AutoMovieEngineViolationCollector";
import { appendGraphCycles } from "../validation-shared/appendGraphCycles";
import { collectDeclaredIds } from "../validation-shared/collectDeclaredIds";
import type { IValidateBuiltEnvironmentBoundaries } from "./IValidateBuiltEnvironmentBoundaries";
import { appendNested } from "../validation-shared/appendNested";
import { validateBuiltBoundaries } from "./validateBuiltBoundaries";
import { validateBuiltBuildings } from "./validateBuiltBuildings";
import { validateBuiltCarriageService } from "./validateBuiltCarriageService";
import { validateBuiltConnectorLandings } from "./validateBuiltConnectorLandings";
import { validateBuiltConnectorOperation } from "./validateBuiltConnectorOperation";
import { validateBuiltConnectorShape } from "./validateBuiltConnectorShape";
import { validateBuiltOpenings } from "./validateBuiltOpenings";
import { validateBuiltPanelFit } from "./validateBuiltPanelFit";
import { validateBuiltPopulation } from "./validateBuiltPopulation";
import { validateBuiltSpaces } from "./validateBuiltSpaces";
import { validateBuiltStagedConfigurations } from "./validateBuiltStagedConfigurations";

const CONNECTOR_KINDS: readonly IAutoMovieBuiltConnector["kind"][] = [
  "passage",
  "stair",
  "ramp",
  "lift",
  "escalator",
  "moving-walk",
  "ladder",
  "bridge",
  "other",
];

export function validateBuiltEnvironment(
  props: IAutoMovieValidateBuiltEnvironment.IProps,
): IAutoMovieConstraintValidation {
  const environment: IAutoMovieBuiltEnvironment = props.environment;
  const collector: IAutoMovieViolationCollector =
    new AutoMovieEngineViolationCollector();
  const root: string = "$input";

  if (environment.version !== 1)
    collector.push(
      "type",
      `${root}.version`,
      `building schema version must be 1, but was ${environment.version}`,
      environment.version,
    );
  if (environment.units !== "meter")
    collector.push(
      "type",
      `${root}.units`,
      `building units must be "meter", but was ${String(environment.units)}`,
      environment.units,
    );

  const modelIds: Set<string> = collectDeclaredIds(
    environment.models,
    `${root}.models`,
    "model",
    collector,
  );
  environment.models.forEach((model: IAutoMovieModel, index: number): void =>
    appendNested(
      collector,
      AutoMovieEngineModelValidation.validateModel({ model }),
      (path: string): string =>
        path.replace("$input", `${root}.models[${index}]`),
    ),
  );
  const referencedModelIds: Set<string> = new Set();
  environment.modelReferences.forEach((id: string, index: number): void => {
    const path: string = `${root}.modelReferences[${index}]`;
    if (modelIds.has(id))
      collector.push(
        "type",
        path,
        `runtime model reference "${id}" duplicates an environment-owned model`,
        id,
      );
    if (referencedModelIds.has(id))
      collector.push(
        "type",
        path,
        `runtime model reference "${id}" is duplicated`,
        id,
      );
    referencedModelIds.add(id);
  });

  const spaceIds: Set<string> = validateBuiltSpaces(
    environment,
    root,
    collector,
  );

  const elementIds: Set<string> = collectDeclaredIds(
    environment.elements,
    `${root}.elements`,
    "building element",
    collector,
  );
  environment.elements.forEach(
    (element: IAutoMovieBuiltElement, index: number): void => {
      const path: string = `${root}.elements[${index}]`;
      collector.nonEmpty(`${path}.kind`, element.kind, "building-element kind");
      if (element.parent !== null && !elementIds.has(element.parent))
        collector.push(
          "type",
          `${path}.parent`,
          `building-element parent "${element.parent}" does not resolve`,
          element.parent,
        );
      if (
        element.model !== null &&
        !modelIds.has(element.model) &&
        !referencedModelIds.has(element.model)
      )
        collector.push(
          "type",
          `${path}.model`,
          `building-element model "${element.model}" does not resolve`,
          element.model,
        );
      if (element.space !== null && !spaceIds.has(element.space))
        collector.push(
          "type",
          `${path}.space`,
          `building-element space "${element.space}" does not resolve`,
          element.space,
        );
      AutoMovieEngineValidation.validateTransformScalars({
        transform: element.transform,
        path: `${path}.transform`,
        label: "building-element transform",
        collector,
      });
    },
  );
  appendGraphCycles(
    environment.elements.map(
      (
        element: IAutoMovieBuiltElement,
        index: number,
      ): { id: string; links: string[]; path: string; value: unknown } => ({
        id: element.id,
        links: element.parent === null ? [] : [element.parent],
        path: `${root}.elements[${index}].parent`,
        value: element.parent,
      }),
    ),
    "building element hierarchy must be acyclic",
    collector,
  );

  const populationIds: Set<string> = new Set();
  (environment.populations ?? []).forEach(
    (population: IAutoMovieBuiltPopulation, index: number): void => {
      const path: string = `${root}.populations[${index}]`;
      if (populationIds.has(population.set.id))
        collector.push(
          "type",
          `${path}.set.id`,
          `population id "${population.set.id}" is duplicated`,
          population.set.id,
        );
      populationIds.add(population.set.id);
      if (!spaceIds.has(population.space))
        collector.push(
          "type",
          `${path}.space`,
          `population space "${population.space}" does not resolve`,
          population.space,
        );
      validateBuiltPopulation(population, path, collector);
    },
  );

  validateBuiltBuildings(environment, root, collector);

  const boundaries: IValidateBuiltEnvironmentBoundaries =
    validateBuiltBoundaries(environment, root, spaceIds, elementIds, collector);
  // Which member already drives each element, across doors and runs alike.
  const driven: Map<string, string> = new Map();
  const hulls: Map<number, IAutoMoviePlanarPoint[]> = validateBuiltOpenings(
    environment,
    root,
    boundaries,
    elementIds,
    driven,
    collector,
  );

  collectDeclaredIds(
    environment.connectors,
    `${root}.connectors`,
    "connector",
    collector,
  );
  const firstConnectors: Map<string, IAutoMovieBuiltConnector> = new Map();
  for (const connector of environment.connectors)
    if (!firstConnectors.has(connector.id))
      firstConnectors.set(connector.id, connector);
  environment.connectors.forEach(
    (connector: IAutoMovieBuiltConnector, index: number): void => {
      const path: string = `${root}.connectors[${index}]`;
      if (!CONNECTOR_KINDS.includes(connector.kind))
        collector.push(
          "type",
          `${path}.kind`,
          `unknown connector kind "${String(connector.kind)}"`,
          connector.kind,
        );
      for (const endpoint of ["from", "to"] as const)
        if (!spaceIds.has(connector[endpoint]))
          collector.push(
            "type",
            `${path}.${endpoint}`,
            `connector ${endpoint} space "${connector[endpoint]}" does not resolve`,
            connector[endpoint],
          );
      if (connector.from === connector.to)
        collector.push(
          "type",
          `${path}.to`,
          "connector endpoints must be different logical spaces",
          connector.to,
        );
      if (connector.route.length < 2)
        collector.push(
          "range",
          `${path}.route`,
          `connector route needs at least 2 points, but had ${connector.route.length}`,
          connector.route.length,
        );
      validateBuiltConnectorShape(
        environment,
        connector,
        path,
        firstConnectors.get(connector.id) === connector,
        collector,
      );
      AutoMovieEngineValidation.validateDeclaredReferences(
        connector.elements,
        elementIds,
        `${path}.elements`,
        "building element",
        collector,
      );
      validateBuiltConnectorLandings(connector, path, spaceIds, collector);
      validateBuiltConnectorOperation({
        connector,
        path,
        elements: environment.elements,
        elementIds,
        driven,
        collector,
      });
    },
  );

  environment.surfaces.forEach(
    (entry: IAutoMovieBuiltSurface, index: number): void => {
      if (!spaceIds.has(entry.space))
        collector.push(
          "type",
          `${root}.surfaces[${index}].space`,
          `surface logical space "${entry.space}" does not resolve`,
          entry.space,
        );
    },
  );
  // The support space numbers its surfaces as a plain list; each one is the
  // `surface` field of the building's surface entry at the same index.
  appendNested(
    collector,
    AutoMovieEngineProductionValidation.validateSpace({
      space: {
        id: `${environment.id}-support`,
        surfaces: environment.surfaces.map(
          (entry: IAutoMovieBuiltSurface): IAutoMovieBuiltSurface["surface"] =>
            entry.surface,
        ),
        walkable: environment.walkable,
      },
    }),
    (path: string): string =>
      path.replace(
        /^\$input\.surfaces\[(\d+)\]/,
        "$input.surfaces[$1].surface",
      ),
  );

  if (
    !collector.items.some(
      (item: IAutoMovieConstraintViolation): boolean =>
        item.severity === "error",
    )
  ) {
    validateBuiltPanelFit(
      environment,
      root,
      boundaries.faces,
      hulls,
      collector,
    );
    validateBuiltCarriageService(environment, root, collector);
    validateBuiltStagedConfigurations(environment, root, collector);
  }

  return collector.toValidation();
}
