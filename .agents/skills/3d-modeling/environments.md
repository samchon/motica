# Environments

Build a furnished room, terrain or outdoor set with `AutoMovieArchetypeEnvironment` or `AutoMovieArchetypeEnvironmentFurnishing` from `@automovie/archetypes/environments`. Their JSDoc owns their inputs and relations.

## Choosing the source

Choose each piece's source by what defines it:

| Defined by | Source |
| --- | --- |
| Its numbers | A dimensioned archetype, room kit or terrain recipe |
| A rule | Seeded terrain `noise`, terrain `woods` or kit count |
| Its looks | Commission via [Sources](sources.md), [Diffusion](diffusion/SKILL.md) or [Crafting](crafting/SKILL.md) |

A builder or a seeded rule keeps the set deterministic and lets the environment check its support. A commissioned form placed as one piece by relation keeps both.

## Placing by relation

Place each piece by the relation that states the intent, from those the builders' JSDoc defines:

- a furnishing relation in a room or kit
- a named anchor in the item's `at`, such as table `stack` or a terrain amenity
- a terrain pad or the start or end frame of a terrain path

Define furnished rooms with `AutoMovieArchetypeEnvironmentFurnishing.furnishedRoom`.

Type a coordinate only when no relation states the intent. A relation keeps its meaning when a reseeded model changes size, and a coordinate does not.

## One occurrence, then many

1. Build one occurrence of the room, stand or group.
2. Settle each piece's `support` finding under [support](#support).
3. Settle each `clearance` finding under [clearance](#clearance).
4. Capture its look under [visual debugging](../visual-debugging/SKILL.md).
   - First capture each interior from its stations, then the shot camera.
5. Repeat it through a kit count, woods outline or instance set.

To capture stations, spread `AutoMovieRenderInspectionCamera.stationViews(environment)` into the production's `views` before the production's own views, so the production's names win a clash. Name the stations in the capture's `views` as `station/<space>/<station>`. Each room has four centre views, four corner views and one threshold view per opening, with eyes kept clear of its furniture. A station with no clear eye has no view, so check that part of the room from a fixed view.

## Support

The `support` findings refuse nothing, because a piece can be meant to fly. Each piece is measured against the walkable surfaces and its neighbours' faces, such as a seat, a shelf or a ceiling's underside. A `floating` or `sunk` finding is therefore a real gap. Settle each state by its outcome; the check ends when every piece has one:

| State | Outcome |
| --- | --- |
| `declared` | None here; prop placement validation judges the piece |
| `floating`, `sunk` | Add support, a relation or a note on flight |
| `resting`, `wall-borne` | None; the piece is supported |
| `hanging` | None; the piece hangs from a measured underside |
| `unresolved` | Inspect step 4's capture if no rest extent can be measured |

## Clearance

The `clearance` findings refuse nothing, because a beat may never open a door that far. Each one names a door, gate or lift leaf and a piece it meets. An `exact` finding gives `blockedAt`, the travel from closed at which they first meet. It is in radians for a swinging leaf and metres for a sliding one. A `bounds` finding gives none, so read it as meeting at rest unless step 4's capture shows otherwise. Compare `blockedAt` with the travel the beats play the leaf through:

| Beats play the leaf | Outcome |
| --- | --- |
| To `blockedAt` or past it | Move the piece or limit the swing |
| Short of `blockedAt` | Note that the leaf never opens that far |

To keep furnishing out of a swing, give the room a `keepClear` area over it.

## Refusals

A furnished room that cannot be laid out refuses with an `AutoMovieArchetypeRefusal` whose `axis` names the failing field. Apply the value it gives:

| Refused | Value |
| --- | --- |
| A piece in another piece or a `keepClear` area | `fix`: nearest clear origin |
| A piece outside the room | `feasible`, `fix`: origins inside |
| A count the room cannot hold | `feasible.maximum`: the count that fits |
| A role the room does not furnish | `feasible`: the furnished roles |
| A `keepClear` area outside the room | `fix`: the room's bounds |

The nearest clear origin keeps the piece's heading; `fix` says so when the room has none.

## Budgets

The builders refuse an instance set, a wood or a terrain lattice beyond its budget. The refusal's `feasible.maximum` is the budget, and its `fix` names what lowers it. Change what the refusal names, or split an instance set into more sets.
