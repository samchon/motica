# MPFB2 body weights

## Source and conversion

MakeHuman Community, [MPFB2 revision d9648f3](https://github.com/makehumancommunity/mpfb2/tree/d9648f3257a0b9712281d466245f30d656250154/src/mpfb/data), [CC0 assets under section C](https://github.com/makehumancommunity/mpfb2/blob/d9648f3257a0b9712281d466245f30d656250154/LICENSE.md). The converter verifies each SHA-256 before reading the CC0 data. The OBJ header identifies its September 2020 CC0 release and the weight file declares CC0.

| Input under src/mpfb/data | SHA-256 |
| --- | --- |
| 3dobjs/base.obj | 8e761e6624b8f54536409135d1636da63b32486a90d4897f84e121d144f6fb4c |
| rigs/standard/rig.default.json | 8b949de35c2dd70dbb5094e57a8586c3b9a9f650775a293212581a8f67be6797 |
| rigs/standard/weights.default.json | 154b866774a8c2b055a8e86419f22a87b76c60440fdcb70bcb78345f00924e89 |

From packages/human run `node src/executable/convertHumanBodyWeights.ts`. The [generated template](../../src/internal/body-weights/HUMAN_BODY_WEIGHTS_HM08.ts) uses 671,480 bytes with LF line endings. It contains 13,380 body vertices, 26,756 triangles, 24,790 sparse weights and the registered anchors. The converter triangulates the OBJ body group's quads on their first diagonal. It converts OBJ decimetres to Human metres by (z, y, −x) / 10 for both skin vertices and joint cube corners.

## Joint correspondence

The selected rig heads use the [MPFB2 CUBE strategy](https://github.com/makehumancommunity/mpfb2/blob/d9648f3257a0b9712281d466245f30d656250154/src/mpfb/entities/rig.py#L261-L268). The converter takes the [mean of each joint group's unique vertices](https://github.com/makehumancommunity/mpfb2/blob/d9648f3257a0b9712281d466245f30d656250154/src/mpfb/entities/rig.py#L868-L876) on the same base mesh as the weights. The Blender fallback position can differ by several centimetres. The converter rejects a missing or incomplete cube. The MPFB2 Python code was read for its algorithm only.

The Human spine, chest and upper chest lie at 15%, 41% and 68% of the pelvis-to-neck height. The closest HM08 joint cubes are spine04, spine02 and spine01 at 8.9%, 40.1% and 69.8%. For example, spine02's station is (0.279665 − 0.072685) / (0.589025 − 0.072685) = 0.401. Spine03 lies along the Human spine segment. The clavicle and shoulder01 share the shoulder. The two segments of each arm, forearm, thigh and shin reunite before the helper laws split them. Each foot's five proximal toe heads define the common toe anchor. Finger joints map by digit and phalanx. Metacarpals other than the thumb map to the hand. The face retains its independent landmark transfer.

## Registration and interpolation

The [3D thin-plate spline](../../src/internal/thin-plate-spline/prepareHumanThinPlateSpline.ts) maps each source joint head to the Human's resolved rest joint. The closest point on the warped triangulation supplies distance and normal agreement. Two nearby sheets can both pass those checks. Choosing only the winning triangle's weights caused jumps between the trunk and arm and between adjacent fingers.

The [body sampler](../../src/internal/body-weights/prepareHumanBodyWeightSamples.ts) uses the compact [modified Shepard weights of Renka 1988](renka-1988-qshep3d.md), following the Human face transfer. A median k-d tree finds the 33 nearest registered vertices. The distance to the last supplies a continuous support radius at the query. Each of the first 32 contributes its own sparse row with weight proportional to the squared difference of inverse distance and inverse radius. Constant nodal values keep the result a convex combination. A point at a sample receives that sample's original packed row. Across equally close sheets the interpolant changes continuously even when the nearest triangle changes.

The destination's facial joints and fully head-bound rows keep their independent binding. At a matched neck row, let h be the destination head share. Remove the source head share, normalize the remaining body weights to 1 − h and restore h before projection. This is a convex blend of the head and the transferred body. A vanishing head share then converges to the body result. A source with no remaining body support joins the untrusted set.

[Abdrashitov et al. 2023](abdrashitov-2023-skin-weight-transfer.md), sections 3.1 to 3.3, give the trust mask and inpainting solve. For positive stiffness K and mixed Voronoi mass M, the quadratic matrix is K + K M⁻¹ K. Each unknown row couples only to the two-ring neighbourhood. Eliminating the boundary leaves one symmetric matrix for every joint. The engine factors the matrix in physical units once and solves a separate right-hand side for each joint with nonzero boundary weight. Negative influences are removed before keeping and normalizing the largest four. [Meyer et al. 2003](https://cs-people.bu.edu/edchien/gpcourse24/papers/meyer-2003.pdf), sections 3.3 and 3.4, give the mixed area for acute and obtuse triangles.

SciPy 1.16.2 illustrates the [longest-axis median split](https://github.com/scipy/scipy/blob/v1.16.2/scipy/spatial/ckdtree/src/build.cxx#L50-L122) and [near and far branch search](https://github.com/scipy/scipy/blob/v1.16.2/scipy/spatial/ckdtree/src/query.cxx#L320-L440). The body tree keeps a single sample at each split and checks the distance to the splitting plane before visiting the far child. Its sorted distance buffer also supplies the support radius.

## Helper influence limit

[Project the weights onto the simplex](sparsemax.md) when packing each transferred row, each inpainted row and each row split among helpers. The fourth influence tends to zero before it exchanges rank with the fifth. This bounds the number of influences. Surface stretch still needs a separate measurement.
