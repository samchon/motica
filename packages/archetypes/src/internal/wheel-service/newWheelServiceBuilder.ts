import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import type { AutoMovieArchetypeMaterial } from "../../core/AutoMovieArchetypeMaterial";

/** Start a stock service part with its authored scenic mass. */
export function newWheelServiceBuilder<Id extends string>(
  archetype: string,
  label: string,
  id: string | undefined,
  mass: number,
  material: AutoMovieArchetypeMaterial.Kind = "steel",
): AutoMovieArchetypeBuilder<Id, "mass"> {
  const draw: AutoMovieArchetypeDrawSession<"mass"> = new AutoMovieArchetypeDrawSession(
    archetype,
    { mass: "kg" },
    undefined,
  );
  draw.derive("mass", mass);
  return new AutoMovieArchetypeBuilder<Id, "mass">({ id: id ?? archetype, name: label, material, draw });
}
