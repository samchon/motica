import type {
  IAutoMovieDesignChange,
  IAutoMovieDesignDecision,
  IAutoMovieDesignLifecycle,
  IAutoMovieDesignLineage,
  IAutoMovieDesignPhase,
  IAutoMovieDesignRevision,
  IAutoMovieDesignSubject,
  IAutoMovieDesignVariant,
  IAutoMovieValidateDesignLineage,
  IAutoMovieConstraintValidation,
  IAutoMovieViolationCollector,
} from "@automovie/interface";

import { AutoMovieEngineSha256DigestPattern } from "../../validation/AutoMovieEngineSha256DigestPattern";
import { AutoMovieEngineValidation } from "../../validation/AutoMovieEngineValidation";
import { AutoMovieEngineViolationCollector } from "../validation-diagnostics/AutoMovieEngineViolationCollector";
import { appendGraphCycles } from "../validation-shared/appendGraphCycles";
import { collectDeclaredIds } from "../validation-shared/collectDeclaredIds";
import { phasesBefore } from "./phasesBefore";
import { validateDesignLineageDerived } from "./validateDesignLineageDerived";

export function validateDesignLineage(
  props: IAutoMovieValidateDesignLineage.IProps,
): IAutoMovieConstraintValidation {
  const lineage: IAutoMovieDesignLineage = props.lineage;
  const out: IAutoMovieViolationCollector =
    new AutoMovieEngineViolationCollector();
  const root: string = "$input";

  if (lineage.version !== 1)
    out.push(
      "type",
      `${root}.version`,
      `design lineage schema version must be 1, but was ${lineage.version}`,
      lineage.version,
    );

  const subjectIds: Set<string> = collectDeclaredIds(
    lineage.subjects,
    `${root}.subjects`,
    "lineage subject",
    out,
  );
  lineage.subjects.forEach(
    (subject: IAutoMovieDesignSubject, index: number): void => {
      const path: string = `${root}.subjects[${index}]`;
      out.nonEmpty(`${path}.graph`, subject.graph, "lineage subject graph");
      if (
        subject.digest !== null &&
        !AutoMovieEngineSha256DigestPattern.test(subject.digest)
      )
        out.push(
          "type",
          `${path}.digest`,
          `lineage subject digest must be a lowercase "sha256:" hex digest, but was ${String(subject.digest)}`,
          subject.digest,
        );
    },
  );

  const revisionIds: Set<string> = collectDeclaredIds(
    lineage.revisions,
    `${root}.revisions`,
    "design revision",
    out,
  );
  if (lineage.revisions.length === 0)
    out.push(
      "range",
      `${root}.revisions`,
      "a design lineage must record at least one revision",
      lineage.revisions,
    );
  lineage.revisions.forEach(
    (revision: IAutoMovieDesignRevision, index: number): void => {
      const path: string = `${root}.revisions[${index}]`;
      if (revision.parent !== null && !revisionIds.has(revision.parent))
        out.push(
          "type",
          `${path}.parent`,
          `design revision parent "${revision.parent}" does not resolve`,
          revision.parent,
        );
      if (!AutoMovieEngineSha256DigestPattern.test(revision.digest))
        out.push(
          "type",
          `${path}.digest`,
          `design revision digest must be a lowercase "sha256:" hex digest, but was ${String(revision.digest)}`,
          revision.digest,
        );
    },
  );
  appendGraphCycles(
    lineage.revisions.map(
      (
        revision: IAutoMovieDesignRevision,
        index: number,
      ): { id: string; links: string[]; path: string; value: unknown } => {
        const links: string[] =
          revision.parent === null ? [] : [revision.parent];
        return {
          id: revision.id,
          links,
          path: `${root}.revisions[${index}].parent`,
          value: links,
        };
      },
    ),
    "design revision graph must be acyclic",
    out,
  );
  if (!revisionIds.has(lineage.head))
    out.push(
      "type",
      `${root}.head`,
      `design lineage head revision "${lineage.head}" does not resolve`,
      lineage.head,
    );

  const phaseIds: Set<string> = collectDeclaredIds(
    lineage.phases,
    `${root}.phases`,
    "construction phase",
    out,
  );
  lineage.phases.forEach(
    (phase: IAutoMovieDesignPhase, index: number): void => {
      const path: string = `${root}.phases[${index}]`;
      out.nonEmpty(`${path}.label`, phase.label, "construction phase label");
      AutoMovieEngineValidation.validateDeclaredReferences(
        phase.requires,
        phaseIds,
        `${path}.requires`,
        "construction phase",
        out,
      );
    },
  );
  appendGraphCycles(
    lineage.phases.map(
      (
        phase: IAutoMovieDesignPhase,
        index: number,
      ): { id: string; links: string[]; path: string; value: unknown } => ({
        id: phase.id,
        links: phase.requires,
        path: `${root}.phases[${index}].requires`,
        value: phase.requires,
      }),
    ),
    "construction phase graph must be acyclic",
    out,
  );
  const phasesById: Map<string, IAutoMovieDesignPhase> = new Map(
    lineage.phases.map(
      (phase: IAutoMovieDesignPhase): [string, IAutoMovieDesignPhase] => [
        phase.id,
        phase,
      ],
    ),
  );

  const covered: Set<string> = new Set();
  lineage.lifecycles.forEach(
    (lifecycle: IAutoMovieDesignLifecycle, index: number): void => {
      const path: string = `${root}.lifecycles[${index}]`;
      if (!subjectIds.has(lifecycle.subject))
        out.push(
          "type",
          `${path}.subject`,
          `lifecycle subject "${lifecycle.subject}" does not resolve`,
          lifecycle.subject,
        );
      if (covered.has(lifecycle.subject))
        out.push(
          "type",
          `${path}.subject`,
          `lifecycle subject "${lifecycle.subject}" already has a lifecycle`,
          lifecycle.subject,
        );
      covered.add(lifecycle.subject);
      for (const field of ["introducedIn", "removedIn"] as const) {
        const phase: string | null = lifecycle[field];
        if (phase !== null && !phaseIds.has(phase))
          out.push(
            "type",
            `${path}.${field}`,
            `lifecycle ${field} phase "${phase}" does not resolve`,
            phase,
          );
      }
      if (
        lifecycle.removedIn !== null &&
        lifecycle.introducedIn !== null &&
        phaseIds.has(lifecycle.removedIn) &&
        phaseIds.has(lifecycle.introducedIn) &&
        !phasesBefore(phasesById, lifecycle.removedIn).has(
          lifecycle.introducedIn,
        )
      )
        out.push(
          "type",
          `${path}.removedIn`,
          `lifecycle subject "${lifecycle.subject}" is removed in phase "${lifecycle.removedIn}", which does not follow its introducing phase "${lifecycle.introducedIn}"`,
          lifecycle.removedIn,
        );
    },
  );
  lineage.subjects.forEach(
    (subject: IAutoMovieDesignSubject, index: number): void => {
      if (!covered.has(subject.id))
        out.push(
          "type",
          `${root}.subjects[${index}].id`,
          `lineage subject "${subject.id}" declares no lifecycle; every declared identity needs exactly one`,
          subject.id,
        );
    },
  );

  const variantIds: Set<string> = collectDeclaredIds(
    lineage.variants,
    `${root}.variants`,
    "design variant",
    out,
  );
  const variantsById: Map<string, IAutoMovieDesignVariant> = new Map(
    lineage.variants.map(
      (variant: IAutoMovieDesignVariant): [string, IAutoMovieDesignVariant] => [
        variant.id,
        variant,
      ],
    ),
  );
  const changeIds: Set<string> = new Set();
  lineage.variants.forEach(
    (variant: IAutoMovieDesignVariant, index: number): void => {
      const path: string = `${root}.variants[${index}]`;
      out.nonEmpty(`${path}.label`, variant.label, "design variant label");
      if (!revisionIds.has(variant.base))
        out.push(
          "type",
          `${path}.base`,
          `design variant base revision "${variant.base}" does not resolve`,
          variant.base,
        );
      const edited: Map<string, Set<string>> = new Map();
      variant.changes.forEach(
        (change: IAutoMovieDesignChange, changeIndex: number): void => {
          const changePath: string = `${path}.changes[${changeIndex}]`;
          if (changeIds.has(change.id))
            out.push(
              "type",
              `${changePath}.id`,
              `design change id "${change.id}" must be unique`,
              change.id,
            );
          changeIds.add(change.id);
          if (!subjectIds.has(change.subject))
            out.push(
              "type",
              `${changePath}.subject`,
              `design change subject "${change.subject}" does not resolve`,
              change.subject,
            );
          out.nonEmpty(
            `${changePath}.aspect`,
            change.aspect,
            "design change aspect",
          );
          out.nonEmpty(
            `${changePath}.rationale`,
            change.rationale,
            "design change rationale",
          );
          let aspects: Set<string> | undefined = edited.get(change.subject);
          if (aspects === undefined) {
            aspects = new Set();
            edited.set(change.subject, aspects);
          }
          if (aspects.has(change.aspect))
            out.push(
              "type",
              `${changePath}.aspect`,
              `design variant "${variant.id}" changes aspect "${change.aspect}" of subject "${change.subject}" twice`,
              change.aspect,
            );
          aspects.add(change.aspect);
        },
      );
    },
  );

  collectDeclaredIds(
    lineage.decisions,
    `${root}.decisions`,
    "design decision",
    out,
  );
  lineage.decisions.forEach(
    (decision: IAutoMovieDesignDecision, index: number): void => {
      const path: string = `${root}.decisions[${index}]`;
      out.nonEmpty(
        `${path}.question`,
        decision.question,
        "design decision question",
      );
      if (decision.options.length < 2)
        out.push(
          "range",
          `${path}.options`,
          `a design decision compares at least two alternatives, but cited ${decision.options.length}`,
          decision.options,
        );
      AutoMovieEngineValidation.validateDeclaredReferences(
        decision.options,
        variantIds,
        `${path}.options`,
        "design variant",
        out,
      );
      const bases: Set<string> = new Set();
      for (const option of decision.options) {
        const variant: IAutoMovieDesignVariant | undefined =
          variantsById.get(option);
        if (variant !== undefined) bases.add(variant.base);
      }
      if (bases.size > 1)
        out.push(
          "type",
          `${path}.options`,
          `design decision "${decision.id}" compares alternatives on ${bases.size} different base revisions; a comparison needs one common basis`,
          decision.options,
        );
      if (
        decision.selected !== null &&
        !decision.options.includes(decision.selected)
      )
        out.push(
          "type",
          `${path}.selected`,
          `design decision selection "${decision.selected}" is not one of the compared alternatives`,
          decision.selected,
        );
    },
  );

  validateDesignLineageDerived({
    lineage,
    subjectIds,
    phaseIds,
    variants: variantsById,
    root,
    out,
  });
  return out.toValidation();
}
