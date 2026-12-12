import type {
  AutoMovieAcousticMaterial,
  IAutoMovieAffordance,
} from "@automovie/interface";

import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import type { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import type { AutoMovieArchetypeFracture } from "../../core/AutoMovieArchetypeFracture";
import { AutoMovieArchetypeFriction } from "../../core/AutoMovieArchetypeFriction";
import { AutoMovieArchetypeMaterial } from "../../core/AutoMovieArchetypeMaterial";
import { AutoMovieArchetypeSpan } from "../../core/AutoMovieArchetypeSpan";
import type { IAutoMovieArchetypeRecord } from "../../core/IAutoMovieArchetypeRecord";
import type { IResolvedArchetypeMasses } from "../physical-properties/IResolvedArchetypeMasses";
import { resolveArchetypeMasses } from "../physical-properties/resolveArchetypeMasses";
import type { IArchetypeBuilderParts } from "./IArchetypeBuilderParts";
import { buildNativeArchetype } from "./buildNativeArchetype";
import { readArchetypeOperation } from "../seeded-parameters/readArchetypeOperation";

/** Prepare the recorded parts, physical properties and contact fields of a model. */
export function buildArchetypeModel<Id extends string, Dimension extends string>(
  props: AutoMovieArchetypeBuilder.IProps<Dimension>,
  inventory: IArchetypeBuilderParts,
  affordances: (IAutoMovieAffordance & { id: Id })[],
  spans: AutoMovieArchetypeSpan.ISpan[],
  fractures: AutoMovieArchetypeFracture.ISet[],
  record: IAutoMovieArchetypeRecord | undefined,
  mass: number,
  contact?: AutoMovieArchetypeBuilder.IBuildContact,
): AutoMovieArchetype<Id, Dimension> {
  const material: AutoMovieArchetypeMaterial.Kind =
    readArchetypeOperation(AutoMovieArchetypeMaterial.admit(props.material, props.draw.archetype));
  const acoustic: AutoMovieAcousticMaterial | null =
    props.acoustic ?? AutoMovieArchetypeMaterial.ACOUSTIC[material];
  const restitution: number | null = readArchetypeOperation(AutoMovieArchetypeMaterial.restitution(
    material,
    contact?.restitution,
    props.draw.archetype,
  ));
  const pair: AutoMovieArchetypeFriction.ICoefficients | null =
    contact?.rests === undefined
      ? null
      : readArchetypeOperation(AutoMovieArchetypeMaterial.friction(
          contact.rests,
          contact.ground ?? AutoMovieArchetypeFriction.GROUND,
          props.draw.archetype,
        ));
  const resolvedMasses: IResolvedArchetypeMasses = resolveArchetypeMasses(
    inventory.parts,
    mass,
    inventory.density,
    inventory.shares,
    inventory.cells,
  );
  return buildNativeArchetype<Id, Dimension>({
    archetype: props.draw.archetype,
    id: props.id ?? props.draw.archetype,
    name: props.name,
    parts: inventory.parts,
    cells: inventory.cells,
    affordances: affordances,
    materials: [...inventory.materials.values()],
    properties: resolvedMasses.properties,
    friction:
      pair === null
        ? null
        : AutoMovieArchetypeFriction.value(
            typeof pair.static === "number"
              ? pair.static
              : { minimum: pair.static[0], maximum: pair.static[1] },
          ),
    kineticFriction:
      pair === null || pair.kinetic === null
        ? null
        : AutoMovieArchetypeFriction.value(
            typeof pair.kinetic === "number"
              ? pair.kinetic
              : {
                  minimum: pair.kinetic[0],
                  maximum: pair.kinetic[1],
                },
          ),
    surfaces: inventory.surfaces,
    material,
    ...(acoustic === null ? {} : { acoustic }),
    restitution,
    drag: contact?.drag ?? null,
    contact: contact?.outcome ?? null,
    fractures: fractures,
    masses: resolvedMasses.masses,
    dimensions: props.draw.values,
    provenance: props.draw.provenance,
    spans: spans,
    ...(record === undefined ? {} : { record: record }),
  });
}
