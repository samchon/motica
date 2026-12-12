import type {
  IAutoMovieBeat,
  IAutoMovieScriptNode,
  IAutoMovieValidateScriptTree,
  IAutoMovieConstraintValidation,
  IAutoMovieViolationCollector,
} from "@automovie/interface";

import { AutoMovieEngineViolationCollector } from "../validation-diagnostics/AutoMovieEngineViolationCollector";
import { ALLOWED_PARENTS } from "./ALLOWED_PARENTS";
import type { IAuthoredScriptNode } from "./IAuthoredScriptNode";
import { validateRefinementCycles } from "./validateRefinementCycles";

/**
 * Validate the screenplay refinement tree against its script's flat beats:
 * one intent root, resolving acyclic refinement edges with allowed kinds,
 * resolving temporal and interaction references, a 1:1 join of beat nodes
 * to beats, nonnegative dialogue anchors and intent text matching the script.
 */
export function validateScriptTree(
  props: IAutoMovieValidateScriptTree.IProps,
): IAutoMovieConstraintValidation {
  const path: string = "$input.tree";
  const out: IAutoMovieViolationCollector =
    new AutoMovieEngineViolationCollector();
  const { tree, beats }: typeof props = props;

  const byId: Map<string, IAuthoredScriptNode> = new Map();
  tree.forEach((node: IAutoMovieScriptNode, i: number): void => {
    const np: string = `${path}[${i}]`;
    const existing: IAuthoredScriptNode | undefined = byId.get(node.id);
    if (existing !== undefined) {
      out.push(
        "type",
        `${np}.id`,
        `node id "${node.id}" is duplicated; first declared at ${path}[${existing.index}].id`,
        node.id,
      );
      return;
    }
    byId.set(node.id, { node, index: i });
  });

  const roots: IAuthoredScriptNode[] = tree.flatMap(
    (node: IAutoMovieScriptNode, index: number): IAuthoredScriptNode[] =>
      node.parent === null ? [{ node, index }] : [],
  );
  if (roots.length !== 1)
    out.push(
      "type",
      path,
      `the refinement tree needs exactly one root (parent: null), but found ${roots.length}`,
      roots.map((entry: IAuthoredScriptNode): string => entry.node.id),
    );
  for (const { node: root, index } of roots)
    if (root.kind !== "intent")
      out.push(
        "type",
        `${path}[${index}].kind`,
        `the root must be the "intent" the tree refines, but "${root.id}" is a "${root.kind}"`,
        root.kind,
      );

  tree.forEach((node: IAutoMovieScriptNode, i: number): void => {
    const np: string = `${path}[${i}]`;
    if (node.kind === "intent") {
      for (const field of ["logline", "theme"] as const) {
        out.nonEmpty(
          `${np}.payload.${field}`,
          node.payload[field],
          `intent ${field}`,
        );
        if (node.payload[field] !== props[field])
          out.push(
            "type",
            `${np}.payload.${field}`,
            `intent ${field} must exactly match the script's flat ${field}`,
            node.payload[field],
          );
      }
    } else if (node.kind === "group")
      out.nonEmpty(
        `${np}.payload.rationale`,
        node.payload.rationale,
        "group rationale",
      );
    if (node.parent !== null) {
      const parent: IAuthoredScriptNode | undefined = byId.get(node.parent);
      if (parent === undefined) {
        out.push(
          "type",
          `${np}.parent`,
          `parent "${node.parent}" is not a node of this tree`,
          node.parent,
        );
      } else if (node.kind === "intent") {
        out.push(
          "type",
          `${np}.parent`,
          `an "intent" is the root thought and cannot refine another node`,
          node.parent,
        );
      } else if (!ALLOWED_PARENTS[node.kind].includes(parent.node.kind)) {
        out.push(
          "type",
          `${np}.parent`,
          `a "${node.kind}" cannot refine a "${parent.node.kind}" (allowed: ${ALLOWED_PARENTS[node.kind].join(", ")})`,
          node.parent,
        );
      }
    }

    if (node.temporal !== null) {
      if (node.temporal === node.id)
        out.push(
          "type",
          `${np}.temporal`,
          "a node cannot temporally follow itself",
          node.temporal,
        );
      else if (!byId.has(node.temporal))
        out.push(
          "type",
          `${np}.temporal`,
          `temporal predecessor "${node.temporal}" is not a node of this tree`,
          node.temporal,
        );
    }
    node.interactsWith.forEach((other: string, j: number): void => {
      if (other === node.id)
        out.push(
          "type",
          `${np}.interactsWith[${j}]`,
          "a node cannot interact with itself",
          other,
        );
      else if (!byId.has(other))
        out.push(
          "type",
          `${np}.interactsWith[${j}]`,
          `interaction target "${other}" is not a node of this tree`,
          other,
        );
    });
  });

  validateRefinementCycles(byId, out, path);

  const beatIds: Set<string> = new Set(
    beats.map((beat: IAutoMovieBeat): string => beat.id),
  );
  const claimed: Map<string, number> = new Map();
  tree.forEach((node: IAutoMovieScriptNode, i: number): void => {
    if (node.kind !== "beat") return;
    const np: string = `${path}[${i}].payload`;
    if (!beatIds.has(node.payload.beat)) {
      out.push(
        "type",
        `${np}.beat`,
        `beat node "${node.id}" refines beat "${node.payload.beat}", which is not in the script's beats`,
        node.payload.beat,
      );
    } else {
      const first: number | undefined = claimed.get(node.payload.beat);
      if (first !== undefined)
        out.push(
          "type",
          `${np}.beat`,
          `beat "${node.payload.beat}" is already refined by ${path}[${first}]; each beat joins exactly one node`,
          node.payload.beat,
        );
      else claimed.set(node.payload.beat, i);
    }
    node.payload.dialogue.forEach(
      (line: (typeof node.payload.dialogue)[number], j: number): void => {
        if (line.anchor !== null && line.anchor < 0)
          out.push(
            "range",
            `${np}.dialogue[${j}].anchor`,
            `dialogue anchor must be >= 0 or null, but was ${line.anchor}`,
            line.anchor,
          );
      },
    );
  });
  beats.forEach((beat: IAutoMovieBeat, i: number): void => {
    if (!claimed.has(beat.id))
      out.push(
        "type",
        path,
        `beat "${beat.id}" ($input.beats[${i}]) has no beat node; a tree must refine every beat`,
        beat.id,
      );
  });

  return out.toValidation();
}
