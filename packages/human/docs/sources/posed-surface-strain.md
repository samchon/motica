# Differential reconstruction of driven skin

## Observations

The registered transfer can vary too quickly even where the source passes the distance and normal checks. A joint's share changes again when the segment splits among its helpers and four influences survive. A rotation can then turn a small change in weights into an edge several times its rest length. Treating the posed surface as a collection of edge lengths alone leaves the directions of adjacent triangles unconstrained. The result can wrinkle even when it satisfies the length checks.

## Local frames and the surface solve

Sorkine and Alexa, [As-Rigid-As-Possible Surface Modeling](https://igl.ethz.ch/projects/ARAP/arap_web.pdf), sections 2 and 3. Compare libigl at fef4d6da6a192c91eed6b269c3e9c420c495907a, [`arap_solve`](https://github.com/libigl/libigl/blob/fef4d6da6a192c91eed6b269c3e9c420c495907a/include/igl/arap.cpp) and [`cotmatrix`](https://github.com/libigl/libigl/blob/fef4d6da6a192c91eed6b269c3e9c420c495907a/include/igl/cotmatrix.cpp). The algorithm uses a local rotation per vertex and fits edge differences to the average of the two rotations applied to the rest edge. The global step solves a cotangent Laplacian system with fixed boundary data.

Derived for driven skin. The local linear maps are available from skinning. Keep the skeleton's maps, including helper stretches. For rest points q, driven positions p and skin Jacobians J, the desired change on edge ij is

    b_ij = (J_i + J_j) (q_i - q_j) / 2 - (p_i - p_j).

With positive cotangent stiffness K, vertex area A and local screening length r, the displacement d solves

    (K + diag(A / r²)) d = sum_j w_ij b_ij.

The mass term keeps the result near the driven surface. Uniform rescaling multiplies area and squared length by the same factor. A rigid motion of the entire patch gives zero residual. Fixed rows have zero displacement.

## Body length scale

Measure each family's RMS distance R from its bone line. Each corner contributes one third of its triangle area times the sum of the family's normalized skin shares. Aggregate a bone and its helpers before measuring the moment. The distance at a vertex is the same for every member of a family.

The screening length r sets a spatial frequency. Compare [Petersen, section on the Helmholtz filter](https://arxiv.org/pdf/physics/0703196#page=8) for the Fourier response of this operator. On a planar region with a common local frame, a sinusoidal translation of wave number k retains the fraction

    1 / (1 + (k r)²).

Taking r = R retains only 9.2% of a wave one diameter long. On an overhead flexion frame the driven arm occupied 35 pixels at row 260. Reconstruction reduced the span to 17 before stretch limiting, against 28 on the reference. The following projection changed it by only one more pixel.

Use one local diameter as the half-amplitude wavelength. For k = 2π / (2R) that gives r = R / π. This geometric prior has no population validation. Blend squared lengths by normalized joint share at each vertex. A rigidly weighted vertex or one with zero blended length supplies fixed boundary data. This lets the neck approach the fixed face continuously as the head takes a larger share of the skin.

## Global reconstruction

The cotangent stiffness is positive semidefinite as the sum of the squared piecewise-linear gradients integrated over rest triangles. Every free row has a positive mass penalty. The resulting system is positive definite, so conjugate gradients can solve it. Local relaxation alone left sharply different displacements across neighbouring small triangles in an elevated arm. Correcting the longest stretches one triangle at a time then moved this error between faces.

Notay (2010), [An aggregation-based algebraic multigrid method](https://etna.ricam.oeaw.ac.at/vol.37.2010/pp123-146.dir/pp123-146.pdf). Compare PyAMG d2afa8f210edbff4aa50e8c05929a89d65fe03ad, [pairwise aggregation](https://github.com/pyamg/pyamg/blob/d2afa8f210edbff4aa50e8c05929a89d65fe03ad/pyamg/aggregation/aggregate.py), [the V cycle](https://github.com/pyamg/pyamg/blob/d2afa8f210edbff4aa50e8c05929a89d65fe03ad/pyamg/multilevel.py) and [preconditioned conjugate gradients](https://github.com/pyamg/pyamg/blob/d2afa8f210edbff4aa50e8c05929a89d65fe03ad/pyamg/krylov/_cg.py).

Derived here. Pair free vertices greedily by their strongest remaining attractive edge divided by the geometric mean of the endpoint diagonals. Piecewise constant prolongation P copies a correction to a pair. Its transpose sums residuals on the pair. Assemble each coarse operator as P-transpose K P, including the screening term in K. Start the correction at zero. A forward Gauss-Seidel sweep, recursive coarse correction and backward sweep give a symmetric preconditioner. Treat the three coordinates as one block-diagonal system for the step lengths and residual test. For K = D − L − U the forward sweep yields (D − L)y = b, hence the residual is U y. If z is the coarse correction, the backward sweep solves (D − U)x = D y + L P z. This removes the zero initialization and a full residual evaluation at every level.

Stop at a relative residual norm of 0.001. The same scalar operator acts on every coordinate. With n active vertices there are at most n distinct eigenvalues. Use the finite precision allowance of PyAMG's cg, floor(1.3 n) + 2 steps, and report nonconvergence. A fixed cap of 16 returned a relative residual of 0.05552 for a 512-row strip with a central load.

## Principal stretch

Wang et al., [Multi-Resolution Isotropic Strain Limiting](https://graphics.berkeley.edu/papers/Wang-MRI-2010-12/Wang-MRI-2010-12.pdf), section 3, measure deformation in a triangle's isometric rest coordinates. Compare InteractiveComputerGraphics PositionBasedDynamics at 10a70bc146a97873dc3c8fef372f5217e010542e, [`solve_StrainTriangleConstraint`](https://github.com/InteractiveComputerGraphics/PositionBasedDynamics/blob/10a70bc146a97873dc3c8fef372f5217e010542e/PositionBasedDynamics/PositionBasedDynamics.cpp#L548-L647) for the gradient and successive position corrections.

Derived for a static pose. The largest singular value of the 3 by 2 deformation gradient F is the longest image of any unit rest direction. If v attains it, Fv is a linear combination of the triangle's corners with coefficients a, b and c summing to zero. The gradient of the largest singular value at each corner is its coefficient times the unit vector along Fv. Repeated singular values admit either maximizing direction.

Minimize half the integrated squared distance to the spectral norm ball. Its projection clips both singular values above the target. See Parikh and Boyd, [Proximal Algorithms](https://web.stanford.edu/~boyd/papers/pdf/prox_algs.pdf#page=75), section 6.7, equation 6.11. At a repeated singular value the two orthogonal directions contribute equally, so their combined correction is independent of the selected basis.

The gradient of half the squared distance to a closed convex set is the projection residual and is 1-Lipschitz. A diagonal bound gives a poor step on anisotropic meshes. On a strip 100 mm long and 0.01 mm wide the diagonal is dominated by the derivative across the width. Both ends move almost imperceptibly along the strip even when the two vertices across its width translate together.

Use [PyAMG's block Jacobi](https://github.com/pyamg/pyamg/blob/d2afa8f210edbff4aa50e8c05929a89d65fe03ad/pyamg/relaxation/relaxation.py) on the pairs already selected by the first aggregation. Let M be the corresponding block diagonal of the screened operator. Each positive definite 2 by 2 principal block couples the endpoints of a stiff edge without spreading the correction across the entire limb. A singleton uses its existing diagonal inverse.

Each triangle draws on at most three blocks. Cauchy–Schwarz on their sum bounds the squared norm of its differential by three times the sum of squared contributions of the blocks. After integration over rest triangles this bounds the objective curvature by 3 M. The screening term is nonnegative. Take one third of the gradient in this metric.

Use [Su, Boyd and Candès](https://arxiv.org/pdf/1503.01243#page=2) for the extrapolation between successive gradient steps. Compare the [accelerated forward-backward iteration](https://github.com/epfl-lts2/pyunlocbox/blob/a3ecec3a0d36d5ed80ff95361008a8099dcd9339/pyunlocbox/acceleration.py) in PyUNLocBoX a3ecec3a0d36d5ed80ff95361008a8099dcd9339, BSD-3-Clause. Only triangles incident on blocks reached by the gradient can change after the first scan. Use the fixed restart period of [Fercoq and Qu](https://arxiv.org/pdf/1709.02300#page=5), Algorithm 3. Check progress only at the end of the period. Use the decrease factor in [Roulet and d'Aspremont, Sharpness, Restart and Acceleration](https://vroulet.github.io/files/vroulet_restart.pdf#page=12), Algorithm 3, with γ = 1. Continue with a fresh stage if the integrated squared excess fell below 1/e of its value at the previous restart. Zero momentum lets the new stage retain only blocks carrying the current gradient and their incident triangles.

Restarting at every e-fold of improvement left 18,620 violating triangles after 2,000 steps on F1 overhead abduction. Keeping momentum for the whole period left 503. The next period started with 1,785 active vertices and reached the target after 134 more steps. These counts describe the linear skin before contact on the v20 F1 sample.

Momentum can carry the skin beyond the nearest feasible point on its path. If the step reaches a feasible surface, shorten the correction along the segment back to the start of the stage. The spectral norm is convex on this segment, so the feasible portion is an interval. Bisect from the two ends and keep the feasible end to within the square root of machine epsilon in the interpolation parameter. Compare [Liang et al., Bisection Projection](https://raw.githubusercontent.com/mlresearch/v267/main/assets/liang25b/liang25b.pdf#page=15).

Exit when the target holds or the correction is stationary. Fixed anchors can make the target infeasible. The accelerated objective bound decays as the inverse square of the step count. Set the stage length to 2 / √(10⁻⁶) iterations using the squared tolerance of the global reconstruction. Stop if a stage misses its decrease target. This budget gives no guarantee on the worst individual triangle. Remeasure the assembled surface.

The Human target of two follows the existing [ramp law](../generalization.md) and its [failure-strain source](ni-annaidh-2012-skin-failure.md). Pose projection precedes contact and expression deltas. It has no integration step or state carried from another frame.
