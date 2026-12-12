import {
  IAutoMovieModel,
  IAutoMovieScene,
  IAutoMovieConstraintValidation,
  type IAutoMovieSubjectBox,
} from "@automovie/interface";

import { modelRestExtent } from "../model-rest-geometry/modelRestExtent";
import { validateModel } from "../model-validation/validateModel";
import { nodeSubjectBox } from "../shot-framing/nodeSubjectBox";
import type { IMeasureObstaclesProps } from "./IMeasureObstaclesProps";
import type { IMeasuredObstacle } from "./IMeasuredObstacle";
import { cameraClearanceDeformationRadius } from "./cameraClearanceDeformationRadius";
import { isFiniteClearanceBox } from "./isFiniteClearanceBox";
import { safeThrownDescription } from "./safeThrownDescription";

interface IReferencedModel {
  model: IAutoMovieModel;
  index: number;
  extent?: IAutoMovieSubjectBox | null;
  radius?: number | null;
  refused?: true;
}

/**
 * Validate and bound every staged node once, pushing a refusal for each node
 * whose model is absent, invalid, empty or unboundable.
 */
export function measureObstacles(props: IMeasureObstaclesProps): IMeasuredObstacle[] {
  const models = new Map<string, IReferencedModel>();
  for (const [index, model] of props.models.entries())
    models.set(model.id, { model, index });
  const animated = new Set(Object.keys(props.motions));
  for (const clip of props.objectMotions)
    for (const track of clip.tracks)
      if (track.channel.kind === "node") animated.add(track.channel.node);

  const measured: IMeasuredObstacle[] = [];
  props.scene.nodes.forEach(
    (node: IAutoMovieScene["nodes"][number], index: number): void => {
      const entry = models.get(node.model);
      if (entry === undefined) {
        props.out.push(
          "type",
          `$staged.scene.nodes[${index}].model`,
          `camera clearance cannot measure current obstacle "${node.id}" because model "${node.model}" is absent or has no geometry`,
          node.model,
        );
        return;
      }
      if (entry.refused === true) return;
      if (entry.extent === undefined) {
        const validation: IAutoMovieConstraintValidation = validateModel({ model: entry.model });
        const findings = validation.success ? validation.warnings ?? []
          : [...validation.errors, ...(validation.warnings ?? [])];
        props.out.items.push(...findings.map((finding) => ({
          ...finding,
          path: `$input.models[${entry.index}]${finding.path.slice("$input".length)}`,
        })));
        if (!validation.success) {
          entry.refused = true;
          return;
        }
        try {
          entry.extent = modelRestExtent(entry.model);
        } catch (error) {
          entry.refused = true;
          refuseBound(props.out, entry, node.id, error);
          return;
        }
      }
      const extent = entry.extent;
      if (extent === null) {
        props.out.push(
          "type",
          `$staged.scene.nodes[${index}].model`,
          `camera clearance cannot measure current obstacle "${node.id}" because model "${node.model}" is absent or has no geometry`,
          node.model,
        );
        return;
      }
      const moving = animated.has(node.id);
      let radius = 0;
      if (moving) {
        if (entry.radius === undefined) {
          const bounded: ReturnType<typeof cameraClearanceDeformationRadius> =
            cameraClearanceDeformationRadius(entry.model, extent);
          if (!bounded.success)
            props.out.items.push(...bounded.errors.map((error) => ({
              ...error,
              path: `$input.models[${entry.index}]${error.path.slice("$input".length)}`,
              location: { subject: node.id },
            })));
          entry.radius = bounded.value;
        }
        if (entry.radius === null) return;
        radius = entry.radius;
      }
      const bounds: IAutoMovieSubjectBox | null = moving ? null : nodeSubjectBox(node.transform, extent);
      if (bounds !== null && !isFiniteClearanceBox(bounds)) {
        props.out.push(
          "range",
          `$staged.scene.nodes[${index}].transform`,
          `camera clearance world bounds for obstacle "${node.id}" overflow`,
          bounds,
        );
        return;
      }
      measured.push({ node, nodeIndex: index, bounds, radius });
    },
  );
  return measured;
}

function refuseBound(
  out: IMeasureObstaclesProps["out"],
  entry: IReferencedModel,
  node: string,
  error: unknown,
): void {
  out.push(
    "type",
    `$input.models[${entry.index}]`,
    `camera clearance cannot derive a conservative current bound for obstacle "${node}": ${safeThrownDescription(error)}`,
    entry.model.id,
  );
}
