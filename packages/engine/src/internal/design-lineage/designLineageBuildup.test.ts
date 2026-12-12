import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieBuildup,
  IAutoMovieDesignLineage,
  IAutoMovieDesignPhaseState,
} from "@automovie/interface";
import { renovationLineage } from "../test/engine/renovationLineage";

import { resolveBuildup } from "../buildup/resolveBuildup";
import { designLineageBuildup } from "./designLineageBuildup";
import { designLineagePhaseSnapshot } from "./designLineagePhaseSnapshot";

const includedGraphs: readonly string[] = ["element", "fixture"];

describe("design lineage buildup", (): void => {
  test(
    "orders labeled stages and projects only the selected graphs' lifecycles",
    (): void => {
      const buildup: IAutoMovieBuildup =
        designLineageBuildup(
          renovationLineage(),
          includedGraphs,
        );

      assert.deepEqual(buildup, {
        stages: [
          { id: "survey", label: "survey" },
          { id: "shore", label: "temporary shoring" },
          { id: "strip", label: "demolition" },
          { id: "structure", label: "structure" },
          { id: "services", label: "services" },
          { id: "finishes", label: "finishes" },
        ],
        parts: [
          { pattern: "door-leaf", enters: "structure", leaves: null },
          { pattern: "pendant-lamp", enters: "finishes", leaves: null },
          { pattern: "shoring-frame", enters: "shore", leaves: "structure" },
          { pattern: "wall-north", enters: null, leaves: null },
          { pattern: "wall-south", enters: null, leaves: "strip" },
          { pattern: "wall-west", enters: null, leaves: null },
        ],
      });
    },
  );
  test(
    "continues the sibling shoring in the film while the phase snapshot omits it",
    (): void => {
      const lineage: IAutoMovieDesignLineage = renovationLineage();
      const buildup: IAutoMovieBuildup =
        designLineageBuildup(lineage, includedGraphs);
      const selected: Set<string> = new Set([
        "door-leaf", "pendant-lamp", "shoring-frame", "wall-north", "wall-south", "wall-west",
      ]);
      const walls: readonly string[] = ["wall-north", "wall-south", "wall-west"];
      const finishedStructure: readonly string[] = ["door-leaf", "wall-north", "wall-west"];
      const expected: Readonly<Record<string, readonly string[]>> = {
        survey: walls,
        shore: ["shoring-frame", ...walls],
        strip: ["shoring-frame", "wall-north", "wall-west"],
        structure: finishedStructure,
        services: finishedStructure,
        finishes: ["door-leaf", "pendant-lamp", "wall-north", "wall-west"],
      };

      for (const [phase, parts] of Object.entries(expected)) {
        const resolved: ReturnType<typeof resolveBuildup> = resolveBuildup(buildup, phase);
        assert.ok(resolved.success, JSON.stringify(resolved));
        const shown: string[] = resolved.value
          .present.map((part: IAutoMovieBuildup.IPart): string => part.pattern)
          .sort();
        assert.deepEqual(shown, parts, `${phase} film`);

        const completed: string[] =
          designLineagePhaseSnapshot(lineage, phase)
            .states.filter(
              (state: IAutoMovieDesignPhaseState): boolean =>
                selected.has(state.subject) && state.presence === "present",
            )
            .map((state: IAutoMovieDesignPhaseState): string => state.subject)
            .sort();
        assert.deepEqual(
          completed,
          phase === "strip" ? ["wall-north", "wall-west"] : parts,
          `${phase} snapshot`,
        );
      }
    },
  );
  test(
    "refuses a selected graph with no lineage subject",
    (): void => {
      assert.throws(
        (): IAutoMovieBuildup =>
          designLineageBuildup(renovationLineage(), [
            "element", "elements",
          ]),
        /no subject in graph "elements"/,
      );
    },
  );
});
