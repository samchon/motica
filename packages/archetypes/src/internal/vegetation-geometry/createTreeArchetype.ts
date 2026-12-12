import { AutoMovieEngineVector3 } from "@automovie/engine";
import type {
  IAutoMovieVector3,
  IAutoMovieArchetypeError,
} from "@automovie/interface";

import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import { AutoMovieArchetypeUnits } from "../../core/AutoMovieArchetypeUnits";
import type { AutoMovieArchetypeTree } from "../../nature/AutoMovieArchetypeTree";
import { TREE_BANDS } from "./TREE_BANDS";
import { TREE_BRANCH_BANDS } from "./TREE_BRANCH_BANDS";
import { TREE_BREAST_HEIGHT } from "./TREE_BREAST_HEIGHT";
import { TREE_DIVERGENCE } from "./TREE_DIVERGENCE";
import { TREE_JENKINS } from "./TREE_JENKINS";
import { TREE_RUPTURE } from "./TREE_RUPTURE";
import { TREE_SEAT_OUT } from "./TREE_SEAT_OUT";
import { TREE_UNITS } from "./TREE_UNITS";
import { branchCountTreeArchetype } from "./branchCountTreeArchetype";
import { cantileverTreeArchetype } from "./cantileverTreeArchetype";
import { refusedArchetypeConstruction } from "../seeded-parameters/refusedArchetypeConstruction";
import { refuseArchetypeVariant } from "../seeded-parameters/refuseArchetypeVariant";

/**
 * A standing tree: a mature white oak or an old-growth Douglas-fir.
 *
 * @param params The kind, the branch count and any dimension the author
 *   fixes.
 * @param seed Draws within each free dimension's band. Omit for midpoints.
 * @returns The tree or findings for its species, dimensions and branch count.
 */
export function createTreeArchetype(
  params: AutoMovieArchetypeTree.IParams,
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeTree.Affordance,
  AutoMovieArchetypeTree.Dimension
> {
  const errors: IAutoMovieArchetypeError[] = [];
  const draw: AutoMovieArchetypeDrawSession<AutoMovieArchetypeTree.Dimension> =
    new AutoMovieArchetypeDrawSession<AutoMovieArchetypeTree.Dimension>(
      "tree",
      TREE_UNITS,
      seed,
      params,
      errors,
    );
  const kind: AutoMovieArchetypeTree.Kind = params.kind;
  const branches: ReturnType<typeof branchCountTreeArchetype> = branchCountTreeArchetype(params.branches);
  const count: number = branches.value ?? 0;
  if (!Object.hasOwn(TREE_BANDS, kind)) {
    const variant: ReturnType<typeof refuseArchetypeVariant> = refuseArchetypeVariant(draw.archetype, "kind", kind, TREE_BANDS);
    if (count > 0) draw.dimensions(TREE_BRANCH_BANDS);
    return {
      ...variant,
      errors: [
        ...variant.errors,
        ...(branches.success ? [] : branches.errors),
        ...refusedArchetypeConstruction(errors).errors,
      ],
    };
  }
  const d: Record<AutoMovieArchetypeTree.TreeDimension, number> =
    draw.dimensions(TREE_BANDS[kind]);
  const branch: Record<AutoMovieArchetypeTree.BranchDimension, number> | undefined =
    count > 0 ? draw.dimensions(TREE_BRANCH_BANDS) : undefined;
  if (!branches.success)
    return { ...branches, errors: [...branches.errors, ...refusedArchetypeConstruction(errors).errors] };
  if (errors.length > 0) return refusedArchetypeConstruction(errors);
  const builder: AutoMovieArchetypeBuilder<
    AutoMovieArchetypeTree.Affordance,
    AutoMovieArchetypeTree.Dimension
  > = new AutoMovieArchetypeBuilder({
    material: "wood",
    id: params.id,
    name: kind === "whiteOak" ? "white oak" : "Douglas-fir",
    draw,
  });

  // The green mass from the diameter in centimetres, and the trunk's share: its stem wood and bark.
  const dbh: number = d.dbh / AutoMovieArchetypeUnits.CENTIMETRE;
  const equation: AutoMovieArchetypeTree.IEquation = TREE_JENKINS[kind];
  const dry: number = Math.exp(equation.b0 + equation.b1 * Math.log(dbh));
  function ratio(component: readonly [number, number]): number {
    return Math.exp(component[0] + component[1] / dbh);
  }
  const trunk: number = ratio(equation.stemWood) + ratio(equation.stemBark);

  // The trunk to the crown base, and the crown above it.
  const base: number = d.height * d.crownBase;
  const r: number = d.dbh / 2;
  builder.rod(
    "trunk",
    r,
    AutoMovieEngineVector3.create(0, 0, 0),
    AutoMovieEngineVector3.create(0, base, 0),
    {
      color: "#6b4a2b",
      share: trunk,
    },
  );
  // Lower branches, when asked for: drawn after every other dimension on their own streams.
  let crown: number = 1 - trunk;
  if (branch !== undefined) {
    const b = branch;
    const rb: number = b.branchDiameter / 2;
    const strength: number = TREE_RUPTURE[kind];
    for (let k: number = 0; k < count; k++) {
      const turn: number = (k * TREE_DIVERGENCE * Math.PI) / 180;
      const dir: IAutoMovieVector3 = AutoMovieEngineVector3.create(
        Math.sin(turn),
        0,
        Math.cos(turn),
      );
      const side: IAutoMovieVector3 = AutoMovieEngineVector3.create(
        dir.z,
        0,
        -dir.x,
      );
      const h: number = b.branchHeight + k * b.branchGap;
      const share: number =
        (trunk * (rb * rb * (r + b.branchLength))) / (r * r * base);
      crown -= share;
      builder.rod(
        `branch${k}`,
        rb,
        AutoMovieEngineVector3.create(0, h, 0),
        AutoMovieEngineVector3.add(
          AutoMovieEngineVector3.create(0, h, 0),
          AutoMovieEngineVector3.scale(dir, r + b.branchLength),
        ),
        { color: "#6b4a2b", share },
      );
      // The bar along the branch from the trunk face out, its load at the frame half its length out.
      builder.affordance({
        id: `branch${k}`,
        kind: "bar",
        frame: AutoMovieArchetypeFrame.facing(
          AutoMovieEngineVector3.add(
            AutoMovieEngineVector3.create(0, h, 0),
            AutoMovieEngineVector3.scale(dir, r + b.branchLength / 2),
          ),
          AutoMovieEngineVector3.create(0, 1, 0),
          dir,
        ),
        extent: null,
        length: b.branchLength,
        radius: rb,
        load: cantileverTreeArchetype(
          strength,
          b.branchDiameter,
          b.branchLength / 2,
        ),
      });
      // The seat astride the branch, facing out along it.
      builder.affordance({
        id: `seat${k}`,
        kind: "seat",
        frame: AutoMovieArchetypeFrame.facing(
          AutoMovieEngineVector3.add(
            AutoMovieEngineVector3.create(0, h + rb, 0),
            AutoMovieEngineVector3.scale(dir, r + TREE_SEAT_OUT),
          ),
          AutoMovieEngineVector3.create(0, 1, 0),
          side,
        ),
        extent: null,
        astride: true,
        width: b.branchDiameter,
        depth: TREE_SEAT_OUT,
        load: cantileverTreeArchetype(
          strength,
          b.branchDiameter,
          TREE_SEAT_OUT,
        ),
      });
    }
    // The bole, a vertical bar from the ground to the crown base, for hugging and the feet.
    builder.affordance({
      id: "bole",
      kind: "bar",
      frame: AutoMovieArchetypeFrame.facing(
        AutoMovieEngineVector3.create(0, base / 2, 0),
        AutoMovieEngineVector3.create(0, 0, 1),
        AutoMovieEngineVector3.create(0, 1, 0),
      ),
      extent: null,
      length: base,
      radius: r,
    });
  }
  builder.affordance({
    id: "trunk",
    kind: "surface",
    direction: "normal",
    frame: AutoMovieArchetypeFrame.facing(
      AutoMovieEngineVector3.create(0, TREE_BREAST_HEIGHT, r),
      AutoMovieEngineVector3.create(0, 0, 1),
      AutoMovieEngineVector3.create(1, 0, 0),
    ),
    extent: null,
  });
  builder.ball(
    "crown",
    (d.height - base) / 2,
    AutoMovieEngineVector3.create(0, (base + d.height) / 2, 0),
    {
      color: "#4f6b3a",
      share: crown,
    },
  );
  return { success: true, value: builder.build(dry * (1 + d.moisture)) };
}
