# MakeHuman oral proxies

The MakeHuman Community's [system assets](https://static.makehumancommunity.org/assets/assetpacks/makehuman_system_assets.html), archive dated 2024-04-14, include teeth, gums and tongue. Each OBJ and its matching proxy file names the CC0 release in September 2020 and credits Data Collection AB, Joel Palmius and Jonas Hauquier. I read the following entries in the [CC0 archive](https://files.makehumancommunity.org/asset_packs/makehuman_system_assets/makehuman_system_assets_cc0.zip).

| Entry | SHA-256 |
| --- | --- |
| `teeth/teeth_base/teeth_base.obj` | `f55198069e55d360c4b4cc7ecb1cc292b2c7665753ab8b65eabf46a8783f2875` |
| `teeth/teeth_base/teeth_base.mhclo` | `9edc3deff3bb97a95c791878064dd069a74a38f95ea6d9707a9ba68d888b3b5c` |
| `tongue/tongue01/tongue01.obj` | `12f4a6a9f85abae2ce3b4aa42d8119e1f679a437e0e89cb928ec68b29a7a1587` |
| `tongue/tongue01/tongue01.mhclo` | `61d825899cd78ff3146fa1324118060cb44b095fae1427d408c199ade74e3c9e` |

## Surface boundaries

Join the vertices on each OBJ polygon edge and count undirected edges with one incident face. The teeth mesh has 3,868 vertices and 3,560 faces. The largest connected component has 1,852 vertices and 168 boundary edges. Each of the 32 separate crowns has 63 vertices and one 12-edge boundary at its cervical end. The crown stops under the gingival margin. The mesh has no modelled tooth roots. The tongue has 226 vertices, 224 faces and no boundary.

MakeHuman uses decimetres, positive X to the model's left, Y up and Z forward. The two meshes are proxies fitted through different groups of the base mesh. Their unfitted coordinates do not supply occlusion or tongue clearance on a different face. Human uses its own jaw landmarks, Wheeler dimensions and a tongue envelope in the recipient's dental arch. It omits third molars.

## Fitting the recipient's arch

The following geometric construction is our own. For every adjacent pair, divide the line between the two mid-crown centres in proportion to the two Wheeler widths. At that point place a plane normal to the mean arch tangent, tilted to follow the mean tooth inclination. The two teeth use opposite sides of that same plane.

Each held section has four rational quadratic arcs (`AutoMovieEngineViewSection`). Write A and B for the projected half width and facial or lingual depth on the plane normal, D for the available distance and w for the middle control weight. In the positive parameter ratio u, staying inside the plane requires

    (D − A) + 2w(D − A − B)u + (D − B)u² ≥ 0.

At tangency the discriminant vanishes. Solving for A gives the bound D − q² where q = 2wB / (√(D − B + 4w²B) + √(D − B)). Reduce each tooth's entire width by the most restrictive section on either side. This preserves the cervical taper and the labial profile. The bound applies to held sections. The independent triangle test checks interpolation, rounded ends and tessellation.

For the opposing crowns, [Jolt Physics, GJKClosestPoint.h, GetClosestPoints](https://github.com/jrouwe/JoltPhysics/blob/7f019b736a52c6ab2585583d588308cd50615292/Jolt/Geometry/GJKClosestPoint.h#L288) (MIT) uses support points to measure convex separation. Human uses the engine's GJK lower bound on sampled crown hulls and moves the entire lower row to the nearest clear bite along the vertical. The numerical stand-off on each side uses the same resolution as closed lips. The convex approximation can overestimate the space needed between rounded cusps. It supplies no clinical bite measurement.

The gum and enamel share a cervical edge. A closed crown source reaches the gum's centreline. The [native root merge](../techniques/root-merge.md) trims off the common interior and blends the two surfaces. Each cervical blend uses a quarter of the available mesiodistal shoulder per side, leaving room for the neighbouring collar. The two material meshes retain identical positions along their common boundary.
