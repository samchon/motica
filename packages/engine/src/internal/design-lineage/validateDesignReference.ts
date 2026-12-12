import type {
  IAutoMovieDesignAnalysis,
  IAutoMovieDesignIssue,
  IAutoMovieDesignReference,
  IAutoMovieDesignSourceFrame,
  IAutoMovieObservedCandidate,
  IAutoMovieObservedPrimitive,
  IAutoMovieValidateDesignReference,
  IAutoMovieConstraintValidation,
  IAutoMovieViolationCollector,
} from "@automovie/interface";

import { AutoMovieEngineSha256DigestPattern } from "../../validation/AutoMovieEngineSha256DigestPattern";
import { AutoMovieEngineValidation } from "../../validation/AutoMovieEngineValidation";
import { AutoMovieEngineViolationCollector } from "../validation-diagnostics/AutoMovieEngineViolationCollector";
import { collectDeclaredIds } from "../validation-shared/collectDeclaredIds";
import { validateDesignSourceFrame } from "./validateDesignSourceFrame";
import { validateIssue } from "./validateIssue";
import { validatePrimitive } from "./validatePrimitive";

export function validateDesignReference(
  props: IAutoMovieValidateDesignReference.IProps,
): IAutoMovieConstraintValidation {
  const reference: IAutoMovieDesignReference = props.reference;
  const out: IAutoMovieViolationCollector =
    new AutoMovieEngineViolationCollector();
  const root: string = "$input";

  out.nonEmpty(`${root}.asset`, reference.asset, "design reference asset");
  if (!AutoMovieEngineSha256DigestPattern.test(reference.digest))
    out.push(
      "type",
      `${root}.digest`,
      `design reference digest must be a lowercase "sha256:" hex digest, but was ${reference.digest}`,
      reference.digest,
    );

  if (reference.frames.length === 0)
    out.push(
      "range",
      `${root}.frames`,
      "a design reference must read at least one frame",
      reference.frames,
    );
  const frameIds: Set<string> = collectDeclaredIds(
    reference.frames,
    `${root}.frames`,
    "source frame",
    out,
  );
  reference.frames.forEach(
    (frame: IAutoMovieDesignSourceFrame, index: number): void =>
      validateDesignSourceFrame(frame, `${root}.frames[${index}]`, out),
  );

  const framesById: Map<string, IAutoMovieDesignSourceFrame> = new Map(
    reference.frames.map(
      (
        frame: IAutoMovieDesignSourceFrame,
      ): [string, IAutoMovieDesignSourceFrame] => [frame.id, frame],
    ),
  );
  const frameOfPrimitive: Map<string, string> = new Map(
    reference.primitives.map(
      (primitive: IAutoMovieObservedPrimitive): [string, string] => [
        primitive.id,
        primitive.frame,
      ],
    ),
  );
  const primitiveIds: Set<string> = collectDeclaredIds(
    reference.primitives,
    `${root}.primitives`,
    "observed primitive",
    out,
  );
  reference.primitives.forEach(
    (primitive: IAutoMovieObservedPrimitive, index: number): void =>
      validatePrimitive(
        primitive,
        framesById.get(primitive.frame),
        `${root}.primitives[${index}]`,
        out,
      ),
  );

  const issueIds: Set<string> = collectDeclaredIds(
    reference.issues,
    `${root}.issues`,
    "design issue",
    out,
  );
  const candidateIds: Set<string> = collectDeclaredIds(
    reference.candidates,
    `${root}.candidates`,
    "observed candidate",
    out,
  );
  const candidatesById: Map<string, IAutoMovieObservedCandidate> = new Map(
    reference.candidates.map(
      (
        candidate: IAutoMovieObservedCandidate,
      ): [string, IAutoMovieObservedCandidate] => [candidate.id, candidate],
    ),
  );

  reference.candidates.forEach(
    (candidate: IAutoMovieObservedCandidate, index: number): void => {
      const path: string = `${root}.candidates[${index}]`;
      out.nonEmpty(
        `${path}.semantic`,
        candidate.semantic,
        "candidate semantic",
      );
      if (candidate.primitives.length === 0)
        out.push(
          "range",
          `${path}.primitives`,
          "an observed candidate must read at least one primitive",
          candidate.primitives,
        );
      AutoMovieEngineValidation.validateDeclaredReferences(
        candidate.primitives,
        primitiveIds,
        `${path}.primitives`,
        "observed primitive",
        out,
      );
      out.range(
        `${path}.confidence`,
        candidate.confidence,
        0,
        1,
        "candidate confidence",
      );
      const alternativesSeen: Set<string> = new Set();
      candidate.alternatives.forEach(
        (alternative: string, alternativeIndex: number): void => {
          const alternativePath: string = `${path}.alternatives[${alternativeIndex}]`;
          if (!candidateIds.has(alternative))
            out.push(
              "type",
              alternativePath,
              `alternative candidate "${alternative}" does not resolve`,
              alternative,
            );
          if (alternative === candidate.id)
            out.push(
              "type",
              alternativePath,
              `candidate "${candidate.id}" cannot be its own alternative`,
              alternative,
            );
          // A rival listed twice turns one disagreement into two. The list is
          // also read back verbatim when a promotion explains what it withheld,
          // so the repeat resurfaces as a refusal naming the same candidate
          // twice.
          if (alternativesSeen.has(alternative))
            out.push(
              "type",
              alternativePath,
              `alternative candidate "${alternative}" is duplicated`,
              alternative,
            );
          alternativesSeen.add(alternative);
        },
      );
      AutoMovieEngineValidation.validateDeclaredReferences(
        candidate.issues,
        issueIds,
        `${path}.issues`,
        "design issue",
        out,
      );
    },
  );

  reference.issues.forEach(
    (issue: IAutoMovieDesignIssue, index: number): void =>
      validateIssue(
        issue,
        primitiveIds,
        candidateIds,
        `${root}.issues[${index}]`,
        out,
      ),
  );

  collectDeclaredIds(
    reference.analyses,
    `${root}.analyses`,
    "design analysis",
    out,
  );
  const claimed: Map<string, string> = new Map();
  reference.analyses.forEach(
    (analysis: IAutoMovieDesignAnalysis, index: number): void => {
      const path: string = `${root}.analyses[${index}]`;
      out.nonEmpty(`${path}.subject`, analysis.subject, "analysis subject");
      if (!frameIds.has(analysis.frame))
        out.push(
          "type",
          `${path}.frame`,
          `design analysis frame "${analysis.frame}" does not resolve`,
          analysis.frame,
        );
      const outcome: IAutoMovieDesignAnalysis["outcome"] = analysis.outcome;
      if (outcome.success) {
        if (outcome.candidates.length === 0)
          out.push(
            "range",
            `${path}.outcome.candidates`,
            'an "observed" analysis must carry at least one candidate; report an empty reading as "not-run" or "unsupported"',
            outcome.candidates,
          );
        outcome.candidates.forEach(
          (candidate: string, candidateIndex: number): void => {
            const candidatePath: string = `${path}.outcome.candidates[${candidateIndex}]`;
            if (!candidateIds.has(candidate))
              out.push(
                "type",
                candidatePath,
                `analysis candidate "${candidate}" does not resolve`,
                candidate,
              );
            // An analysis reads ONE frame, so a candidate it claims to have
            // produced cannot be built from marks on another sheet. Without
            // this, `frame` is decorative for an `observed` analysis, and a
            // reading taken off a section can be filed under the plan whose
            // scale it never had.
            const read: IAutoMovieObservedCandidate | undefined =
              candidatesById.get(candidate);
            if (read !== undefined && frameIds.has(analysis.frame)) {
              const foreign: Set<string> = new Set();
              for (const id of read.primitives) {
                const frame: string | undefined = frameOfPrimitive.get(id);
                if (frame !== undefined && frame !== analysis.frame)
                  foreign.add(frame);
              }
              if (foreign.size > 0)
                out.push(
                  "type",
                  candidatePath,
                  `analysis "${analysis.id}" read frame "${analysis.frame}", but candidate "${candidate}" is built from marks on ${[...foreign].join(", ")}; cite readings across sheets from the building source instead`,
                  candidate,
                );
            }
            const prior: string | undefined = claimed.get(candidate);
            if (prior === analysis.id)
              out.push(
                "type",
                candidatePath,
                `analysis "${analysis.id}" names candidate "${candidate}" more than once`,
                candidate,
              );
            else if (prior !== undefined)
              out.push(
                "type",
                candidatePath,
                `candidate "${candidate}" is already produced by analysis "${prior}"`,
                candidate,
              );
            else claimed.set(candidate, analysis.id);
          },
        );
      } else
        out.nonEmpty(
          `${path}.outcome.reason`,
          outcome.reason,
          `a "${outcome.type}" analysis reason`,
        );
    },
  );

  return out.toValidation();
}
