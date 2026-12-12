# src/generation/AutoMovieHumanF1.ts#AutoMovieHumanF1.mouthPieces

## @evidence contracts/development/common.md#meaningful-documentation

The construction supplies both arches and the resting tongue. Without its mouth the result is empty. Otherwise the method returns five material pieces, in rest metres in the figure frame. The gum carries any diagnostic for its whole arch, including rejected crown joins. The tongue carries its own. Both the figure generator and the capture subject consume the same pieces. A caller checking completeness must inspect the diagnostics before accepting the meshes.

## @evidence contracts/development/implementation.md#principled-implementation

Each jaw sweeps the gingiva through the tooth necks in arch order. Adjacent crowns fit opposite sides of one interproximal plane. The opposing hulls determine a common downward translation for the lower row. The conic inequality, convex approximation and cervical blend dimensions are derived in [the oral source note](../../docs/sources/makehuman-oral-proxies.md). Each closed root ends midway into the gum. Native root merges trim the internal surfaces. A triangle belongs to enamel when at least two vertices belong to a crown. The remaining triangles form the gingiva, including the collars. Each triangle goes to exactly one piece. Both sides of an edge use the same source positions. Both pieces follow the same rigid bone and jaw slide, keeping their boundary together in motion.

The tongue is a separate closed surface. Its blade ends at the height placed by the lower incisors. The [articulatory model](../../docs/sources/birkholz-2013-vocal-tract.md) supplies the section construction. A convex hull of sampled crown sections alone cannot certify the interpolated loft. The synthetic mouth tests independently intersect realized triangles and check containment at five jaw openings. Articulating the tongue in speech requires its own checks.

## @evidence contracts/development/implementation.md#efficient-algorithms

One call builds the closed source lofts once. The assembly shares one lookup of those lofts across two independent arch builders and the tongue. Reading an arch for seam inspection and then assembling the five surfaces uses the same enamel and gum arrays. Each arch and the tongue are realized once. The returned pieces own their arrays. The assembly and lookup become unreachable when the method returns.

Fitting visits adjacent crowns and their held sections. The cost of native intersection tracing, blending and tessellation depends on the prescribed chord and input surfaces. The subsequent split scans each triangle once with a map per material for source vertex indices. Each map retains at most the source vertex count and becomes unreachable on completing that arch. The seam tests compare oriented boundary edges after the material split.
