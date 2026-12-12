# `@automovie/archetypes`

[![GitHub license](https://img.shields.io/badge/license-MIT-blue.svg)](https://github.com/samchon/automovie/blob/master/LICENSE) [![NPM Version](https://img.shields.io/npm/v/@automovie/archetypes.svg)](https://www.npmjs.com/package/@automovie/archetypes) [![NPM Downloads](https://img.shields.io/npm/dm/@automovie/archetypes.svg)](https://www.npmjs.com/package/@automovie/archetypes) [![Build Status](https://github.com/samchon/automovie/actions/workflows/build.yml/badge.svg)](https://github.com/samchon/automovie/actions/workflows/build.yml) [![Guide Documents](https://img.shields.io/badge/Guide-Documents-forestgreen)](https://automovie.dev/docs/)

Makes the objects a scene uses, from props and furniture to buildings, vehicles and animals. Each object names the places a person touches, such as a seat, a grip or a surface, so an action reaches the same geometry the picture draws.

A production made by `npx automovie create` already depends on this package. Install it yourself to place these objects in your own three.js scene or program.

## Example

Make a dining chair and read where its seat is.

```ts
import { AutoMovieArchetypeSeat } from "@automovie/archetypes";

const chair = AutoMovieArchetypeSeat.create({ kind: "dining" }, 31);
if (chair.success) {
  const seat = chair.value.affordance("seat").frame;
}
```

The seed draws the dimensions the parameters leave free, so the same parameters and seed make the same chair.

## Learn more

[Archetypes](https://automovie.dev/archetypes/) draws every object. The [API documents](https://automovie.dev/api/modules/_automovie_archetypes.html) list each producer and its parameters.
