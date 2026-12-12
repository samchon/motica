import type {
  IAutoMovieMaterialAssembly,
  IAutoMovieMaterialLayer,
  IAutoMovieMaterialSubstance,
  IAutoMovieValidateMaterialAssembly,
  IAutoMovieConstraintValidation,
  IAutoMovieViolationCollector,
} from "@automovie/interface";

import { AutoMovieEngineViolationCollector } from "../validation-diagnostics/AutoMovieEngineViolationCollector";
import { THICKNESS_EPSILON } from "./THICKNESS_EPSILON";
import { appendFinishDefects } from "./appendFinishDefects";
import { appendWrapDefects } from "./appendWrapDefects";

const AXES: readonly IAutoMovieMaterialAssembly["axis"][] = ["x", "y", "z"];

const SENSES: readonly IAutoMovieMaterialAssembly["sense"][] = [
  "positive",
  "negative",
];

const SUBSTANCES: readonly IAutoMovieMaterialLayer["substance"][] = [
  "solid",
  "cavity",
  "membrane",
];

const EXPOSURES: readonly IAutoMovieMaterialAssembly["faces"]["first"][] = [
  "exposed",
  "concealed",
];

export function validateMaterialAssembly(
  props: IAutoMovieValidateMaterialAssembly.IProps,
): IAutoMovieConstraintValidation {
  const assembly: IAutoMovieMaterialAssembly = props.assembly;
  const collector: IAutoMovieViolationCollector =
    new AutoMovieEngineViolationCollector();
  const root: string = "$input";
  const layers: readonly IAutoMovieMaterialLayer[] = assembly.layers;

  if (!AXES.includes(assembly.axis))
    collector.push(
      "type",
      `${root}.axis`,
      `material assembly axis must be one of ${AXES.join(", ")}, but was "${String(assembly.axis)}"`,
      assembly.axis,
    );
  if (!SENSES.includes(assembly.sense))
    collector.push(
      "type",
      `${root}.sense`,
      `material assembly sense must be one of ${SENSES.join(", ")}, but was "${String(assembly.sense)}"`,
      assembly.sense,
    );
  for (const face of ["first", "last"] as const)
    if (!EXPOSURES.includes(assembly.faces[face]))
      collector.push(
        "type",
        `${root}.faces.${face}`,
        `material assembly face exposure must be one of ${EXPOSURES.join(", ")}, but was "${String(assembly.faces[face])}"`,
        assembly.faces[face],
      );
  if (layers.length === 0)
    collector.push(
      "range",
      `${root}.layers`,
      "a material assembly needs at least one layer",
      layers.length,
    );

  const substanceIds: Set<string> | null =
    props.substances === undefined
      ? null
      : new Set(
          props.substances.map(
            (substance: IAutoMovieMaterialSubstance): string => substance.id,
          ),
        );
  const ids: Set<string> = new Set();
  layers.forEach((layer: IAutoMovieMaterialLayer, index: number): void => {
    const path: string = `${root}.layers[${index}]`;
    if (ids.has(layer.id))
      collector.push(
        "type",
        `${path}.id`,
        `material layer id "${layer.id}" must be unique within assembly "${assembly.id}"`,
        layer.id,
      );
    ids.add(layer.id);
    collector.nonEmpty(`${path}.role`, layer.role, "material layer role");
    if (!SUBSTANCES.includes(layer.substance))
      collector.push(
        "type",
        `${path}.substance`,
        `material layer substance must be one of ${SUBSTANCES.join(", ")}, but was "${String(layer.substance)}"`,
        layer.substance,
      );
    if (layer.thickness < 0)
      collector.push(
        "range",
        `${path}.thickness`,
        `material layer thickness must be >= 0, but was ${layer.thickness}`,
        layer.thickness,
      );
    else if (layer.substance !== "membrane" && layer.thickness === 0)
      collector.push(
        "range",
        `${path}.thickness`,
        `a ${layer.substance} layer must be thicker than zero; only a membrane may measure nothing`,
        layer.thickness,
      );
    if (layer.substance === "cavity") {
      if (layer.material !== null)
        collector.push(
          "type",
          `${path}.material`,
          "a cavity layer is an air gap and carries no substance",
          layer.material,
        );
      if (layer.finish)
        collector.push(
          "type",
          `${path}.finish`,
          "a cavity layer has no surface and cannot be a finish",
          layer.finish,
        );
    } else if (layer.material === null)
      collector.push(
        "type",
        `${path}.material`,
        `a ${layer.substance} layer must cite a substance`,
        layer.material,
      );
    else if (substanceIds !== null && !substanceIds.has(layer.material))
      collector.push(
        "type",
        `${path}.material`,
        `material layer substance "${layer.material}" does not resolve`,
        layer.material,
      );
  });

  appendFinishDefects(assembly, collector, root);
  appendWrapDefects(layers, collector, root);

  const total: number = layers.reduce(
    (sum: number, layer: IAutoMovieMaterialLayer): number =>
      sum + layer.thickness,
    0,
  );
  if (props.host !== undefined) {
    if (props.host.thickness <= 0)
      collector.push(
        "range",
        `${root}.layers`,
        `host thickness must be > 0, but was ${props.host.thickness}`,
        props.host.thickness,
      );
    else if (Math.abs(total - props.host.thickness) > THICKNESS_EPSILON)
      collector.push(
        "range",
        `${root}.layers`,
        `layer thicknesses must sum to the host thickness ${props.host.thickness} m, but summed to ${total} m`,
        total,
        total - props.host.thickness,
      );
  }

  return collector.toValidation();
}
