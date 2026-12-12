import type { IHumanBodyDriverLaw } from "./IHumanBodyDriverLaw";

/**
 * MetaHuman's body RBF solvers in segment terms, left side: each example's
 * bone direction and what it adds to each helper, at weight one.
 *
 * Each solver reads its driver joint's swing (its twist about the bone
 * removed), weighs its examples by RigLogic's kernel `exp(-d / r^2)` of the
 * arc `d` through the inverse of the examples' kernel matrix (interpolative),
 * clamps the weights to [0, 1], always normalizes them and zeroes those below
 * 0.001. The slides are scaled by the segment's length along it and by the
 * helper's radial offset across it.
 *
 * Basis: Measured. Epic Games, Unreal Engine 5.8 MetaHuman plugin, the body
 * DNA (`MetaHumanCharacter/Content/Optional/Body/FixedCompatibility`) with
 * its parametric body model solved to a Human's measurements and evaluated
 * locally by a port of RigLogic 4; no DNA, mesh or evaluation enters the
 * repository ([metahuman-body-rig.md](../../../docs/sources/metahuman-body-rig.md)).
 * Each row cites the MetaHuman joint or solver it measures. Immature: one
 * rig, the archetype's body at one Human's proportions.
 */
export const HUMAN_BODY_DRIVERS_METAHUMAN: readonly IHumanBodyDriverLaw[] = [
  {
    name: "Shoulder",
    metahuman: "clavicle_l_UERBFSolver",
    segment: "shoulder",
    radius: 51.248,
    poses: [
      {
        metahuman: "default",
        direction: [0.99995, -0.00005, 0.00003],
        helpers: [],
      },
      {
        metahuman: "clavicle_l_fwd_30",
        direction: [0.866, 0.49998, 0.00055],
        helpers: [
          {
            helper: "Pectoral",
            slide: [0.0179, 0.1662, 0.0677],
            turn: [-0.331, 1.539, -1.889],
            scale: [-0.0106, 0.0183, -0.0031],
          },
          {
            helper: "ShoulderOuter",
            slide: [0.01, 0.105, 0.0373],
            turn: [0.028, -0.195, -0.208],
            scale: [0, -0.0011, 0],
          },
          {
            helper: "ShoulderScapula",
            slide: [0.0324, -0.0134, 0.0159],
            turn: [0.286, -1.809, 0.735],
            scale: [-0.0141, 0, 0],
          },
          {
            helper: "Latissimus",
            slide: [0.0099, 0.0262, 0.1903],
            turn: [0.16, 2.591, 0.847],
            scale: [-0.0199, 0.0211, 0],
          },
        ],
      },
      {
        metahuman: "clavicle_l_back_30",
        direction: [0.86607, -0.49997, -0.00255],
        helpers: [
          {
            helper: "Pectoral",
            slide: [0.0642, -0.2694, 0.0968],
            turn: [-9.022, 1.984, 12.917],
            scale: [0.1219, -0.1972, 0],
          },
          {
            helper: "ShoulderOuter",
            slide: [0.0613, -0.1093, 0.0775],
            turn: [0.057, -0.111, -0.764],
            scale: [0.0065, 0.0059, 0],
          },
          {
            helper: "ShoulderScapula",
            slide: [-0.1044, -1.2147, 0.021],
            turn: [-1.55, -0.408, 25.426],
            scale: [-0.4085, 0.3055, 0],
          },
          {
            helper: "Latissimus",
            slide: [-0.0751, -0.1527, 0.1206],
            turn: [0.046, 2.153, 0.87],
            scale: [-0.0014, -0.1941, 0],
          },
        ],
      },
      {
        metahuman: "clavicle_l_down_20",
        direction: [0.93969, 0.00111, -0.34201],
        helpers: [
          {
            helper: "Pectoral",
            slide: [-0.0409, 0.0104, -0.0647],
            turn: [0.098, 1.052, 0.017],
            scale: [0, 0, 0],
          },
          {
            helper: "ShoulderOuter",
            slide: [-0.1342, 0.0604, 0.0469],
            turn: [-0.709, 9.421, 0.054],
            scale: [0.0064, -0.0057, -0.0257],
          },
          {
            helper: "ShoulderScapula",
            slide: [0.0082, -0.0753, 0.0181],
            turn: [-0.033, -1.414, 1.861],
            scale: [0, 0, 0],
          },
          {
            helper: "Latissimus",
            slide: [-0.0569, 0.0057, -0.0032],
            turn: [-1.562, 0.48, 2.642],
            scale: [-0.0396, 0, 0],
          },
        ],
      },
      {
        metahuman: "clavicle_l_up_40",
        direction: [0.76609, -0.00198, 0.64277],
        helpers: [
          {
            helper: "Pectoral",
            slide: [-0.1364, -0.1802, 0.452],
            turn: [-3.353, 33.549, 10.098],
            scale: [-0.0736, -0.1153, -0.1313],
          },
          {
            helper: "ShoulderOuter",
            slide: [0.2291, 0.171, 0.4598],
            turn: [0.955, -12.693, -0.072],
            scale: [0.0598, 0, -0.0029],
          },
          {
            helper: "ShoulderScapula",
            slide: [0.0466, -0.2291, 0.5656],
            turn: [-4.165, -16.401, 12.676],
            scale: [-0.204, 0.0041, 0],
          },
          {
            helper: "Latissimus",
            slide: [-0.2099, -0.0897, 0.5831],
            turn: [7.687, 37.48, 9.984],
            scale: [0.1026, -0.0098, -0.0189],
          },
        ],
      },
    ],
  },
  {
    name: "UpperArm",
    metahuman: "upperarm_l_UERBFSolver",
    segment: "upperArm",
    radius: 74,
    poses: [
      {
        metahuman: "default",
        direction: [0.99998, 0.00003, 0.00003],
        helpers: [],
      },
      {
        metahuman: "upperarm_l_back_45",
        direction: [0.70712, -0.70592, -0.04065],
        helpers: [
          {
            helper: "UpperArmFront",
            slide: [-0.0132, -0.1233, 0.1588],
            turn: [-0.37, 0.627, 0.02],
            scale: [0, 0, 0],
          },
          {
            helper: "UpperArmBack",
            slide: [-0.0437, -0.4999, 0.2351],
            turn: [11.265, 4.459, 24.387],
            scale: [0.0068, 0.0042, -0.0013],
          },
          {
            helper: "UpperArmInner",
            slide: [-0.0134, -0.0823, 0.1069],
            turn: [-0.43, 0.073, -0.429],
            scale: [0, 0, 0],
          },
          {
            helper: "UpperArmOuter",
            slide: [-0.0072, -0.0987, 0.0134],
            turn: [0.039, -0.403, -0.023],
            scale: [0, 0, 0],
          },
        ],
      },
      {
        metahuman: "upperarm_l_out_55",
        direction: [0.57355, -0.04698, 0.81779],
        helpers: [
          {
            helper: "UpperArmFront",
            slide: [-0.0779, -0.2413, 0.5153],
            turn: [-3.991, 1.215, -0.4],
            scale: [0.1071, 0.0539, 0.0539],
          },
          {
            helper: "UpperArmBack",
            slide: [-0.0783, -0.4746, 0.3396],
            turn: [2.333, -6.618, 1.725],
            scale: [0, 0, 0],
          },
          {
            helper: "UpperArmInner",
            slide: [-0.0876, -0.0784, 0.2386],
            turn: [-3.971, 0.694, -3.989],
            scale: [0, 0, 0],
          },
          {
            helper: "UpperArmOuter",
            slide: [-0.0742, -0.1496, 0.4656],
            turn: [0.208, 11.994, -0.524],
            scale: [-0.126, 0.0078, -0.4123],
          },
          {
            helper: "UpperArmTwist1Corrective",
            slide: [0, -0.0002, 0.0037],
            turn: [0, 0.625, 0.036],
            scale: [0, 0, 0],
          },
        ],
      },
      {
        metahuman: "upperarm_l_in_35",
        direction: [0.81914, 0.03292, -0.57259],
        helpers: [
          {
            helper: "UpperArmFront",
            slide: [-0.0288, 0.0825, -0.3402],
            turn: [-1.182, -4.561, 0.493],
            scale: [0, -0.0968, 0],
          },
          {
            helper: "UpperArmBack",
            slide: [-0.0229, -0.06, -0.2251],
            turn: [0.839, -8.834, 4.546],
            scale: [0, 0, 0],
          },
          {
            helper: "UpperArmInner",
            slide: [-0.0167, 0.0135, -0.0255],
            turn: [-0.235, 0.093, -0.136],
            scale: [0, 0, 0],
          },
          {
            helper: "UpperArmOuter",
            slide: [-0.0603, 0.0327, -0.1973],
            turn: [0, -2.35, -0.135],
            scale: [-0.3539, 0, -0.1582],
          },
          {
            helper: "UpperArmTwist1Corrective",
            slide: [0, -0.0001, 0.0009],
            turn: [0, 0, 0],
            scale: [0, 0, 0],
          },
        ],
      },
      {
        metahuman: "upperarm_l_out_85",
        direction: [0.08718, -0.05717, 0.99455],
        helpers: [
          {
            helper: "UpperArmFront",
            slide: [-0.1317, -0.3355, 0.7377],
            turn: [-7.311, 3.667, 0.256],
            scale: [0.1846, 0.0929, 0.0929],
          },
          {
            helper: "UpperArmBack",
            slide: [-0.1272, -0.7776, 0.7268],
            turn: [3.683, -10.489, 2.601],
            scale: [0, 0, 0],
          },
          {
            helper: "UpperArmInner",
            slide: [-0.1431, -0.158, 0.5008],
            turn: [-6.258, 1.111, -6.316],
            scale: [-0.0182, 0, 0],
          },
          {
            helper: "UpperArmOuter",
            slide: [-0.1276, -0.2286, 0.9093],
            turn: [0.289, 13.717, -0.988],
            scale: [-0.1488, 0, -0.5608],
          },
          {
            helper: "UpperArmTwist1Corrective",
            slide: [0, -0.0003, 0.0056],
            turn: [0, 0.95, 0.055],
            scale: [0, 0, 0],
          },
        ],
      },
      {
        metahuman: "upperarm_l_fwd_110",
        direction: [-0.34201, 0.93816, 0.05393],
        helpers: [
          {
            helper: "UpperArmFront",
            slide: [-0.0757, 2.6293, -0.8563],
            turn: [5.903, 1.794, -26.06],
            scale: [-0.0093, -0.0353, -0.0738],
          },
          {
            helper: "UpperArmBack",
            slide: [-0.0354, -0.2828, 0.2218],
            turn: [3.213, 0.947, -0.287],
            scale: [0.0026, -0.0095, -0.0123],
          },
          {
            helper: "UpperArmInner",
            slide: [0.0062, 0.3987, 0.1897],
            turn: [-4.737, 4.546, 1.89],
            scale: [-0.0375, 0, 0],
          },
          {
            helper: "UpperArmOuter",
            slide: [-0.1418, 0.6141, 0.2268],
            turn: [-5.512, 6.538, -23.405],
            scale: [0.0644, -0.0333, -0.1319],
          },
        ],
      },
      {
        metahuman: "upperarm_l_in_10",
        direction: [0.98478, 0.00995, -0.17335],
        helpers: [
          {
            helper: "UpperArmFront",
            slide: [0.0003, 0.0026, 0],
            turn: [0, 0, 0],
            scale: [0, 0, 0],
          },
          {
            helper: "UpperArmBack",
            slide: [-0.0014, -0.021, 0.0205],
            turn: [0.989, 0.713, 1.789],
            scale: [0, 0, 0],
          },
          {
            helper: "UpperArmInner",
            slide: [0.0003, 0.0008, 0.0035],
            turn: [-0.046, 0.048, 0.028],
            scale: [0, 0, 0],
          },
          {
            helper: "UpperArmOuter",
            slide: [-0.0098, 0.0069, -0.0675],
            turn: [0, -2.146, -0.123],
            scale: [0, 0, 0],
          },
        ],
      },
      {
        metahuman: "upperarm_l_fwd_15",
        direction: [0.96592, 0.25835, 0.01485],
        helpers: [
          {
            helper: "UpperArmFront",
            slide: [-0.0057, 0.0275, 0.0116],
            turn: [-0.006, -0.037, 0.005],
            scale: [0, 0, 0],
          },
          {
            helper: "UpperArmBack",
            slide: [-0.0075, -0.0322, 0.0225],
            turn: [0, 0, 0],
            scale: [0, 0, 0],
          },
          {
            helper: "UpperArmInner",
            slide: [0.0015, 0.0057, 0.044],
            turn: [-0.457, 0.474, 0.276],
            scale: [0, 0, 0],
          },
          {
            helper: "UpperArmOuter",
            slide: [-0.0089, 0.0259, -0.0032],
            turn: [0, 0.114, 0.007],
            scale: [0, 0, 0],
          },
        ],
      },
      {
        metahuman: "upperarm_l_out_15",
        direction: [0.96594, -0.01485, 0.25842],
        helpers: [
          {
            helper: "UpperArmFront",
            slide: [-0.0114, -0.0568, 0.0888],
            turn: [-0.724, 0.263, 0.134],
            scale: [0.0206, 0.0104, 0.0104],
          },
          {
            helper: "UpperArmBack",
            slide: [-0.0139, -0.0917, 0.0573],
            turn: [0.412, -1.163, 0.324],
            scale: [0, 0, 0],
          },
          {
            helper: "UpperArmInner",
            slide: [-0.0125, -0.0133, 0.02],
            turn: [-0.705, 0.121, -0.704],
            scale: [0, 0, 0],
          },
          {
            helper: "UpperArmOuter",
            slide: [-0.0134, -0.0326, 0.0698],
            turn: [0, 1.76, 0.101],
            scale: [-0.0036, 0, -0.0707],
          },
        ],
      },
      {
        metahuman: "upperarm_l_back_10",
        direction: [0.9848, -0.17332, -0.00995],
        helpers: [
          {
            helper: "UpperArmFront",
            slide: [-0.0056, -0.0003, 0.0079],
            turn: [0, 0, 0],
            scale: [0, 0, 0],
          },
          {
            helper: "UpperArmBack",
            slide: [-0.0032, -0.0642, 0.0646],
            turn: [2.596, 1.817, 4.756],
            scale: [0, 0, 0],
          },
          {
            helper: "UpperArmInner",
            slide: [-0.001, -0.0014, 0.0058],
            turn: [0, 0, 0],
            scale: [0, 0, 0],
          },
          {
            helper: "UpperArmOuter",
            slide: [-0.0042, 0.0027, -0.0189],
            turn: [0, -0.344, -0.02],
            scale: [0, 0, 0],
          },
        ],
      },
      {
        metahuman: "upperarm_l_out_110",
        direction: [-0.34202, -0.054, 0.93814],
        helpers: [
          {
            helper: "UpperArmFront",
            slide: [-0.1447, -0.3771, 0.9595],
            turn: [-9.032, 3.553, 0.477],
            scale: [0.232, 0.1144, 0.1144],
          },
          {
            helper: "UpperArmBack",
            slide: [-0.1547, -0.9988, 0.7177],
            turn: [4.528, -12.935, 3.106],
            scale: [0, 0, 0],
          },
          {
            helper: "UpperArmInner",
            slide: [-0.1458, -0.1927, 0.4014],
            turn: [-7.691, 1.377, -7.785],
            scale: [0, 0, 0],
          },
          {
            helper: "UpperArmOuter",
            slide: [-0.1608, -0.2395, 0.9913],
            turn: [2.187, 20.88, -1.417],
            scale: [-0.2464, 0, -0.7478],
          },
          {
            helper: "UpperArmTwist1Corrective",
            slide: [0, -0.0004, 0.0069],
            turn: [0, 0.982, 0.056],
            scale: [0, 0, 0],
          },
        ],
      },
      {
        metahuman: "upperarm_l_fwd_90",
        direction: [0.00002, 0.99836, 0.05739],
        helpers: [
          {
            helper: "UpperArmFront",
            slide: [-0.0849, 2.4072, -0.6626],
            turn: [-2.785, 0.614, -28.611],
            scale: [0, -0.0034, 0],
          },
          {
            helper: "UpperArmBack",
            slide: [-0.0291, -0.4109, 0.1901],
            turn: [2.684, 0, 0],
            scale: [0, 0, 0],
          },
          {
            helper: "UpperArmInner",
            slide: [-0.0186, 0.3326, -0.003],
            turn: [-5.466, 5.294, 2.212],
            scale: [0, 0, 0],
          },
          {
            helper: "UpperArmOuter",
            slide: [-0.1106, 0.5549, 0.175],
            turn: [-2.052, 3.492, -19.414],
            scale: [0.1385, -0.045, -0.1107],
          },
          {
            helper: "UpperArmTwist1Corrective",
            slide: [0, 0, 0.0001],
            turn: [0, 0, 0],
            scale: [0, 0, 0],
          },
        ],
      },
    ],
  },
  {
    name: "LowerArm",
    metahuman: "lowerarm_l_UERBFSolver",
    segment: "lowerArm",
    radius: 58.111,
    poses: [
      {
        metahuman: "default",
        direction: [1, -0.00002, -0.00001],
        helpers: [],
      },
      {
        metahuman: "lowerarm_l_in_110",
        direction: [-0.34202, 0.93723, 0.06856],
        helpers: [
          {
            helper: "LowerArmFront",
            slide: [0.1434, 3.2398, 0.0709],
            turn: [0, -0.931, 12.724],
            scale: [0.0193, 0, -0.0702],
          },
          {
            helper: "LowerArmBack",
            slide: [-0.0913, -0.5117, 0.0372],
            turn: [0, -5.377, 73.5],
            scale: [-0.6005, 0.3899, 0.7548],
          },
          {
            helper: "LowerArmInner",
            slide: [-0.0203, 0.4435, -0.4358],
            turn: [0, 0, 0],
            scale: [0, 0, 0.0064],
          },
          {
            helper: "LowerArmOuter",
            slide: [-0.0103, 0.3309, 1.1035],
            turn: [-6.07, 0, 0],
            scale: [-0.0067, 0.0003, -0.0062],
          },
          {
            helper: "UpperArmBiceps",
            slide: [-0.0442, 0.8272, 0.2464],
            turn: [0.004, -1.035, 5.643],
            scale: [0.0071, 0, 0],
          },
          {
            helper: "UpperArmTriceps",
            slide: [0.0249, -0.0578, -0.013],
            turn: [0, 0.113, -0.616],
            scale: [0.0339, 0, 0.004],
          },
        ],
      },
      {
        metahuman: "lowerarm_l_in_35",
        direction: [0.81913, 0.57204, 0.04188],
        helpers: [
          {
            helper: "LowerArmFront",
            slide: [0.0366, 0.8659, 0.0191],
            turn: [0, -0.2, 2.739],
            scale: [-0.0229, 0, 0],
          },
          {
            helper: "LowerArmBack",
            slide: [-0.0289, -0.1419, 0.0128],
            turn: [0, -1.481, 20.249],
            scale: [-0.1626, 0.1098, 0.2339],
          },
          {
            helper: "LowerArmInner",
            slide: [-0.006, 0.1114, -0.1072],
            turn: [0, 0, 0],
            scale: [0, 0, 0],
          },
          {
            helper: "LowerArmOuter",
            slide: [-0.0028, 0.073, 0.2958],
            turn: [-1.656, 0, 0],
            scale: [0, 0, 0],
          },
          {
            helper: "UpperArmBiceps",
            slide: [-0.0091, 0.2195, 0.0673],
            turn: [0.001, -0.232, 1.266],
            scale: [0, 0, 0],
          },
          {
            helper: "UpperArmTriceps",
            slide: [-0.0003, 0.0009, 0.0001],
            turn: [0, 0.043, -0.235],
            scale: [0.0091, 0, 0],
          },
        ],
      },
      {
        metahuman: "lowerarm_l_out_35",
        direction: [0.81914, -0.57209, -0.04184],
        helpers: [
          {
            helper: "LowerArmFront",
            slide: [-0.0005, 0.19, 0.0002],
            turn: [0, -0.117, 1.604],
            scale: [0, 0, 0],
          },
          {
            helper: "LowerArmBack",
            slide: [-0.0063, 0.0076, 0.0651],
            turn: [0, -0.781, 10.671],
            scale: [0, 0, 0],
          },
          {
            helper: "LowerArmInner",
            slide: [-0.005, -0.002, 0.0069],
            turn: [0, -0.026, 0.358],
            scale: [0, 0, 0],
          },
          {
            helper: "LowerArmOuter",
            slide: [-0.0077, -0.1124, 0.0425],
            turn: [-0.975, 0.074, 0.882],
            scale: [0, 0, 0],
          },
          {
            helper: "UpperArmBiceps",
            slide: [-0.0053, 0.0583, 0.0159],
            turn: [0, -0.059, 0.322],
            scale: [0, 0, 0],
          },
          {
            helper: "UpperArmTriceps",
            slide: [-0.0782, 0.1913, 0.0158],
            turn: [-0.005, 1.174, -6.397],
            scale: [0, 0, 0],
          },
        ],
      },
      {
        metahuman: "lowerarm_l_in_50",
        direction: [0.64278, 0.76407, 0.05589],
        helpers: [
          {
            helper: "LowerArmFront",
            slide: [0.0647, 1.5263, 0.0348],
            turn: [0, -0.395, 5.403],
            scale: [-0.1042, 0, 0],
          },
          {
            helper: "LowerArmBack",
            slide: [-0.0482, -0.2365, 0.0214],
            turn: [0, -2.469, 33.748],
            scale: [-0.2711, 0.1829, 0.3899],
          },
          {
            helper: "LowerArmInner",
            slide: [-0.01, 0.1857, -0.1786],
            turn: [0, 0, 0],
            scale: [0, 0, 0],
          },
          {
            helper: "LowerArmOuter",
            slide: [-0.0046, 0.1217, 0.4931],
            turn: [-2.759, 0, 0],
            scale: [0, 0, 0],
          },
          {
            helper: "UpperArmBiceps",
            slide: [-0.0164, 0.3649, 0.1168],
            turn: [0.002, -0.387, 2.11],
            scale: [0, 0, 0],
          },
          {
            helper: "UpperArmTriceps",
            slide: [-0.0005, 0.002, 0.0003],
            turn: [0, 0.051, -0.28],
            scale: [0.011, 0, -0.0001],
          },
        ],
      },
      {
        metahuman: "lowerarm_l_in_75",
        direction: [0.25884, 0.96339, 0.07046],
        helpers: [
          {
            helper: "LowerArmFront",
            slide: [0.0888, 2.0575, 0.049],
            turn: [0.005, -0.539, 8.673],
            scale: [-0.1415, -0.0027, 0],
          },
          {
            helper: "LowerArmBack",
            slide: [-0.0675, -0.3311, 0.03],
            turn: [0, -3.456, 47.247],
            scale: [-0.3795, 0.2561, 0.5458],
          },
          {
            helper: "LowerArmInner",
            slide: [-0.0133, 0.2628, -0.2499],
            turn: [0, 0, 0],
            scale: [-0.0069, 0, 0],
          },
          {
            helper: "LowerArmOuter",
            slide: [-0.0062, 0.1704, 0.6903],
            turn: [-3.863, 0, 0],
            scale: [-0.0052, 0, 0],
          },
          {
            helper: "UpperArmBiceps",
            slide: [-0.0215, 0.5173, 0.1534],
            turn: [0.002, -0.542, 2.954],
            scale: [0.0032, 0, 0],
          },
          {
            helper: "UpperArmTriceps",
            slide: [-0.0008, 0.0023, 0.0003],
            turn: [0, 0.072, -0.392],
            scale: [0.0144, 0, -0.0001],
          },
        ],
      },
      {
        metahuman: "lowerarm_l_in_90",
        direction: [0, 0.99731, 0.07293],
        helpers: [
          {
            helper: "LowerArmFront",
            slide: [0.1288, 2.7893, 0.0662],
            turn: [0, -0.901, 12.313],
            scale: [-0.1085, 0, -0.0028],
          },
          {
            helper: "LowerArmBack",
            slide: [-0.0899, -0.4543, 0.041],
            turn: [0, -4.697, 64.211],
            scale: [-0.5194, 0.3426, 0.7339],
          },
          {
            helper: "LowerArmInner",
            slide: [-0.0168, 0.3665, -0.3402],
            turn: [0, 0, 0],
            scale: [0, 0, 0],
          },
          {
            helper: "LowerArmOuter",
            slide: [-0.0082, 0.2446, 0.9581],
            turn: [-5.278, 0, 0],
            scale: [0, 0, 0],
          },
          {
            helper: "UpperArmBiceps",
            slide: [-0.0317, 0.7498, 0.2355],
            turn: [0.003, -0.741, 4.037],
            scale: [0.0064, 0, -0.0029],
          },
          {
            helper: "UpperArmTriceps",
            slide: [0.0029, -0.0052, -0.0083],
            turn: [0, 0.096, -0.523],
            scale: [0.0294, 0, 0.0039],
          },
        ],
      },
      {
        metahuman: "lowerarm_l_out_10",
        direction: [0.9848, -0.17317, -0.01268],
        helpers: [
          {
            helper: "LowerArmFront",
            slide: [0, 0.0012, 0],
            turn: [0, 0, 0],
            scale: [0, 0, 0],
          },
          {
            helper: "LowerArmBack",
            slide: [0.0035, 0.0198, 0.0092],
            turn: [0, -0.003, 0.04],
            scale: [0, 0, 0],
          },
          {
            helper: "LowerArmInner",
            slide: [0, 0.0003, -0.0002],
            turn: [0, 0, 0],
            scale: [0, 0, 0],
          },
          {
            helper: "LowerArmOuter",
            slide: [0, 0.0004, 0.0005],
            turn: [0, 0, 0],
            scale: [0, 0, 0],
          },
          {
            helper: "UpperArmBiceps",
            slide: [0, 0.0005, 0.0001],
            turn: [0, 0, 0],
            scale: [0, 0, 0],
          },
          {
            helper: "UpperArmTriceps",
            slide: [-0.0194, 0.0475, 0.0039],
            turn: [-0.001, 0.214, -1.168],
            scale: [0, 0, 0],
          },
        ],
      },
      {
        metahuman: "lowerarm_l_in_10",
        direction: [0.98482, 0.17319, 0.01271],
        helpers: [
          {
            helper: "LowerArmFront",
            slide: [0.0121, 0.2859, 0.0064],
            turn: [0, -0.066, 0.901],
            scale: [0, 0, 0],
          },
          {
            helper: "LowerArmBack",
            slide: [-0.0096, -0.0473, 0.0043],
            turn: [0, -0.494, 6.75],
            scale: [-0.0542, 0.0366, 0.078],
          },
          {
            helper: "LowerArmInner",
            slide: [-0.002, 0.0371, -0.0357],
            turn: [0, 0, 0],
            scale: [0, 0, 0],
          },
          {
            helper: "LowerArmOuter",
            slide: [-0.0009, 0.0243, 0.0986],
            turn: [-0.552, 0, 0],
            scale: [0, 0, 0],
          },
          {
            helper: "UpperArmBiceps",
            slide: [-0.0031, 0.0723, 0.0223],
            turn: [0, -0.077, 0.422],
            scale: [0, 0, 0],
          },
          {
            helper: "UpperArmTriceps",
            slide: [-0.0001, 0.0003, 0],
            turn: [0, 0.014, -0.078],
            scale: [0.0031, 0, 0],
          },
        ],
      },
    ],
  },
  {
    name: "Hand",
    metahuman: "hand_l_UERBFSolver",
    segment: "hand",
    radius: 93.342,
    poses: [
      {
        metahuman: "default",
        direction: [1.00004, 0, 0],
        helpers: [],
      },
      {
        metahuman: "hand_l_down_90",
        direction: [0.0171, 0.16412, -0.98631],
        helpers: [
          {
            helper: "WristOuter",
            slide: [-0.378, 0.0365, 0.1077],
            turn: [3.774, 29.609, 0.138],
            scale: [-0.0749, -0.1191, -0.0468],
          },
          {
            helper: "WristInner",
            slide: [1.8024, -0.5055, -1.4203],
            turn: [4.412, 33.155, 1.039],
            scale: [0.0245, -0.0038, -0.1041],
          },
        ],
      },
      {
        metahuman: "hand_l_up_20",
        direction: [0.94075, -0.00403, 0.33913],
        helpers: [
          {
            helper: "WristOuter",
            slide: [0.1441, -0.0908, 0.3658],
            turn: [-0.316, -2.392, -0.083],
            scale: [-0.2071, 0, 0],
          },
          {
            helper: "WristInner",
            slide: [-0.0368, -0.2178, 0.1078],
            turn: [-1.15, -8.716, -0.304],
            scale: [-0.1512, 0, -0.0033],
          },
        ],
      },
      {
        metahuman: "hand_l_up_90",
        direction: [0.01713, 0.09497, 0.99534],
        helpers: [
          {
            helper: "WristOuter",
            slide: [1.3377, -0.4904, 0.8966],
            turn: [3.239, -45.091, -2.996],
            scale: [-0.3654, 0.0061, -0.1026],
          },
          {
            helper: "WristInner",
            slide: [-0.1397, -0.0017, 0.7087],
            turn: [-10.453, -79.212, -2.763],
            scale: [-0.2903, 0, -0.2817],
          },
        ],
      },
    ],
  },
  {
    name: "UpperLeg",
    metahuman: "thigh_l_UERBFSolver",
    segment: "upperLeg",
    radius: 48,
    poses: [
      {
        metahuman: "default",
        direction: [1, 0.00003, -0.00003],
        helpers: [],
      },
      {
        metahuman: "thigh_l_bck_10",
        direction: [0.98484, -0.17182, -0.02538],
        helpers: [
          {
            helper: "UpperLegBackLower",
            slide: [0.0052, -0.0353, 0.0009],
            turn: [0, 0, 0],
            scale: [0, 0, 0],
          },
          {
            helper: "UpperLegBack",
            slide: [0.0096, -0.0519, 0.0074],
            turn: [0, -0.162, 1.093],
            scale: [-0.0161, 0.0235, 0.0815],
          },
          {
            helper: "UpperLegFront",
            slide: [-0.0017, -0.0015, 0.0014],
            turn: [-0.507, 0.604, -1.123],
            scale: [-0.031, 0, -0.0255],
          },
          {
            helper: "UpperLegFrontLower",
            slide: [0, 0, 0],
            turn: [0, 0, 0],
            scale: [0, 0, 0],
          },
          {
            helper: "UpperLegInner",
            slide: [-0.0055, 0.0188, -0.0033],
            turn: [0.082, -0.037, 1.831],
            scale: [0, 0, 0],
          },
          {
            helper: "UpperLegOuter",
            slide: [0.0041, -0.0493, 0.0203],
            turn: [-0.047, 0.889, -0.039],
            scale: [-0.0169, 0.0031, 0],
          },
        ],
      },
      {
        metahuman: "thigh_l_fwd_10",
        direction: [0.98483, 0.17176, 0.02544],
        helpers: [
          {
            helper: "UpperLegBackLower",
            slide: [-0.0052, 0.0297, 0.0063],
            turn: [0, 0, 0],
            scale: [0, 0, 0],
          },
          {
            helper: "UpperLegBack",
            slide: [-0.0115, 0.0395, 0.0128],
            turn: [0.08, 0.012, -0.247],
            scale: [0.0043, 0.0055, 0.0169],
          },
          {
            helper: "UpperLegFront",
            slide: [0.0056, 0.0652, 0.0334],
            turn: [0.773, 2.801, 5.143],
            scale: [-0.0682, 0.0794, -0.0698],
          },
          {
            helper: "UpperLegFrontLower",
            slide: [-0.0101, 0.0878, -0.0105],
            turn: [0, 0.429, -2.9],
            scale: [0, 0, 0],
          },
          {
            helper: "UpperLegInner",
            slide: [-0.0069, 0.0376, 0.0106],
            turn: [0.248, 1.417, -3.068],
            scale: [0, 0, 0],
          },
          {
            helper: "UpperLegOuter",
            slide: [0.0037, 0.0398, 0.0481],
            turn: [0.338, 0.366, -3.261],
            scale: [0.0095, -0.0144, -0.0029],
          },
        ],
      },
      {
        metahuman: "thigh_l_in_45_out_90",
        direction: [0, 0.80307, -0.59593],
        helpers: [
          {
            helper: "UpperLegBackLower",
            slide: [-0.1544, 0.2549, 0.3019],
            turn: [0, -2.481, 16.762],
            scale: [0, 0, 0],
          },
          {
            helper: "UpperLegBack",
            slide: [-0.1177, 0.3495, 0.1051],
            turn: [0.794, 0.137, -2.468],
            scale: [0.0425, 0.0554, 0.1693],
          },
          {
            helper: "UpperLegFront",
            slide: [0.0586, 0.5187, 0.0424],
            turn: [-1.82, 25.073, 35.466],
            scale: [-0.6817, 0.8016, -0.6976],
          },
          {
            helper: "UpperLegFrontLower",
            slide: [-0.1149, 1.2235, -0.8388],
            turn: [1.969, 1.369, -38.358],
            scale: [0, 0, 0],
          },
          {
            helper: "UpperLegInner",
            slide: [-0.0363, 0.2354, 0.1929],
            turn: [3.543, 15.526, -29.855],
            scale: [0, 0.0118, 0.0405],
          },
          {
            helper: "UpperLegOuter",
            slide: [0.039, 0.2211, 0.6187],
            turn: [5.98, -6.58, -44.887],
            scale: [0.0946, -0.1442, -0.0285],
          },
        ],
      },
      {
        metahuman: "thigh_l_fwd_90",
        direction: [-0.00005, 0.98921, 0.14641],
        helpers: [
          {
            helper: "UpperLegBackLower",
            slide: [-0.0968, 0.2724, 0.283],
            turn: [0, -2.481, 16.762],
            scale: [0, 0, 0],
          },
          {
            helper: "UpperLegBack",
            slide: [-0.1175, 0.405, 0.1421],
            turn: [0.794, 0.137, -2.468],
            scale: [0.0425, 0.0519, 0.1689],
          },
          {
            helper: "UpperLegFront",
            slide: [0.0635, 0.6165, 0.1757],
            turn: [-1.001, 24.787, 35.413],
            scale: [-0.6836, 0.7936, -0.6976],
          },
          {
            helper: "UpperLegFrontLower",
            slide: [-0.1156, 0.939, -0.0834],
            turn: [0.322, 5.526, -29.228],
            scale: [-0.0069, 0, -0.0204],
          },
          {
            helper: "UpperLegInner",
            slide: [-0.0495, 0.2963, 0.2819],
            turn: [-0.001, 14.565, -30.329],
            scale: [0, -0.0083, -0.0078],
          },
          {
            helper: "UpperLegOuter",
            slide: [0.0236, 0.2855, 0.6214],
            turn: [4.916, -6.027, -41.766],
            scale: [0.0862, -0.1314, -0.026],
          },
        ],
      },
      {
        metahuman: "thigh_l_out_55",
        direction: [0.57359, -0.11999, 0.8103],
        helpers: [
          {
            helper: "UpperLegBackLower",
            slide: [-0.0146, 0.0088, 0.195],
            turn: [-0.083, 13.774, 1.983],
            scale: [0, 0, 0],
          },
          {
            helper: "UpperLegBack",
            slide: [0.015, -0.0037, 0.2223],
            turn: [0, 10.233, 1.515],
            scale: [0.042, 0.068, 0],
          },
          {
            helper: "UpperLegFront",
            slide: [0.0483, 0.0147, 0.384],
            turn: [3.054, 0.274, -0.488],
            scale: [-0.1229, 0.1849, 0],
          },
          {
            helper: "UpperLegFrontLower",
            slide: [0.0002, -0.0023, 0.1775],
            turn: [-0.007, 15.627, 2.312],
            scale: [0, 0, 0],
          },
          {
            helper: "UpperLegInner",
            slide: [-0.0897, 0.0053, -0.0555],
            turn: [0, 25.873, 3.83],
            scale: [-0.3148, 0, -0.2748],
          },
          {
            helper: "UpperLegOuter",
            slide: [0.0273, -0.1005, 0.6076],
            turn: [0, 9.619, 1.424],
            scale: [-0.3352, 0.132, 0.021],
          },
        ],
      },
      {
        metahuman: "thigh_l_bck_90",
        direction: [0.00005, -0.98921, -0.14641],
        helpers: [
          {
            helper: "UpperLegBackLower",
            slide: [0.0009, -0.6041, -0.0518],
            turn: [0.003, -0.762, 4.937],
            scale: [0.0079, 0, 0],
          },
          {
            helper: "UpperLegBack",
            slide: [0.0424, -0.6621, 0.0098],
            turn: [0, -1.587, 10.719],
            scale: [-0.1759, 0.2717, 0.9099],
          },
          {
            helper: "UpperLegFront",
            slide: [-0.0188, -0.0163, 0.0151],
            turn: [-5.099, 6.133, -12.8],
            scale: [-0.3452, 0, -0.2839],
          },
          {
            helper: "UpperLegFrontLower",
            slide: [0, -0.0012, -0.0008],
            turn: [-0.027, -0.061, 0.637],
            scale: [0, 0, 0],
          },
          {
            helper: "UpperLegInner",
            slide: [-0.0578, 0.183, -0.0034],
            turn: [1.321, -0.581, 20.408],
            scale: [0, 0, 0],
          },
          {
            helper: "UpperLegOuter",
            slide: [0.0526, -0.6618, 0.2218],
            turn: [-0.656, 9.12, -0.638],
            scale: [-0.1859, 0.0339, 0],
          },
        ],
      },
      {
        metahuman: "thigh_l_bck_50",
        direction: [0.64282, -0.7578, -0.11213],
        helpers: [
          {
            helper: "UpperLegBackLower",
            slide: [0.0117, -0.2946, -0.0101],
            turn: [0, -0.401, 2.711],
            scale: [-0.0252, 0, 0.008],
          },
          {
            helper: "UpperLegBack",
            slide: [0.0581, -0.3565, 0.036],
            turn: [0, -0.854, 5.767],
            scale: [-0.1136, 0.1653, 0.5743],
          },
          {
            helper: "UpperLegFront",
            slide: [-0.0109, -0.0192, 0.0072],
            turn: [-3.36, 4.024, -8.002],
            scale: [-0.2177, 0, -0.1791],
          },
          {
            helper: "UpperLegFrontLower",
            slide: [-0.0004, -0.0099, -0.0018],
            turn: [0, 0, 0],
            scale: [0, 0, 0],
          },
          {
            helper: "UpperLegInner",
            slide: [-0.0416, 0.1292, -0.0089],
            turn: [0.73, -0.32, 12.879],
            scale: [0, 0, 0],
          },
          {
            helper: "UpperLegOuter",
            slide: [0.036, -0.4314, 0.1257],
            turn: [-0.375, 4.92, -0.491],
            scale: [-0.1185, 0.0216, 0],
          },
        ],
      },
      {
        metahuman: "thigh_l_out_110",
        direction: [-0.34207, -0.13759, 0.92953],
        helpers: [
          {
            helper: "UpperLegBackLower",
            slide: [-0.0546, -0.0007, 0.635],
            turn: [-0.162, 27.93, 3.983],
            scale: [0.0057, 0.0496, 0],
          },
          {
            helper: "UpperLegBack",
            slide: [0.0472, -0.0101, 0.6448],
            turn: [0, 21.07, 3.119],
            scale: [0.0826, 0.1474, 0],
          },
          {
            helper: "UpperLegFront",
            slide: [0.1009, 0.0042, 1.0489],
            turn: [6.72, 0.75, -1.043],
            scale: [-0.3089, 0.402, 0],
          },
          {
            helper: "UpperLegFrontLower",
            slide: [-0.0162, -0.0503, 0.5226],
            turn: [0.001, 33.267, 4.923],
            scale: [-0.0319, -0.0021, 0],
          },
          {
            helper: "UpperLegInner",
            slide: [-0.2126, -0.0388, 0.0731],
            turn: [0.001, 56.777, 8.403],
            scale: [-0.6876, 0, -0.6045],
          },
          {
            helper: "UpperLegOuter",
            slide: [0.038, -0.2493, 1.3911],
            turn: [0.75, 35.711, 4.563],
            scale: [-0.804, 0.2813, 0.0533],
          },
        ],
      },
      {
        metahuman: "thigh_l_out_10",
        direction: [0.98484, -0.02538, 0.17179],
        helpers: [
          {
            helper: "UpperLegBackLower",
            slide: [-0.003, 0.0017, 0.0395],
            turn: [-0.018, 2.755, 0.398],
            scale: [0, 0, 0],
          },
          {
            helper: "UpperLegBack",
            slide: [0.003, -0.0008, 0.0447],
            turn: [0, 2.047, 0.303],
            scale: [0.0084, 0.0136, 0],
          },
          {
            helper: "UpperLegFront",
            slide: [0.0102, 0.0029, 0.077],
            turn: [0.611, 0.053, -0.099],
            scale: [-0.0214, 0.037, 0],
          },
          {
            helper: "UpperLegFrontLower",
            slide: [0.0002, 0.0001, 0.0318],
            turn: [0, 3.125, 0.463],
            scale: [0, 0, 0],
          },
          {
            helper: "UpperLegInner",
            slide: [-0.0179, 0.0014, -0.0124],
            turn: [0, 5.175, 0.766],
            scale: [-0.063, 0, -0.055],
          },
          {
            helper: "UpperLegOuter",
            slide: [0.006, -0.0181, 0.1142],
            turn: [0, 1.898, 0.281],
            scale: [-0.0664, 0.0272, 0.0148],
          },
        ],
      },
      {
        metahuman: "thigh_l_fwd_45",
        direction: [0.70714, 0.69944, 0.1035],
        helpers: [
          {
            helper: "UpperLegBackLower",
            slide: [-0.0259, 0.1486, 0.0314],
            turn: [0, 0, 0],
            scale: [0, 0, 0],
          },
          {
            helper: "UpperLegBack",
            slide: [-0.0575, 0.1977, 0.064],
            turn: [0.399, 0.064, -1.234],
            scale: [0.0213, 0.0277, 0.0847],
          },
          {
            helper: "UpperLegFront",
            slide: [0.0393, 0.3458, 0.14],
            turn: [0.894, 13.054, 25.936],
            scale: [-0.3409, 0.3968, -0.3488],
          },
          {
            helper: "UpperLegFrontLower",
            slide: [-0.0548, 0.4471, -0.0507],
            turn: [-0.104, 2.133, -14.5],
            scale: [0, 0, 0.0065],
          },
          {
            helper: "UpperLegInner",
            slide: [-0.0347, 0.1895, 0.0636],
            turn: [0.698, 7.199, -15.265],
            scale: [0, 0, 0],
          },
          {
            helper: "UpperLegOuter",
            slide: [0.0174, 0.2138, 0.2456],
            turn: [1.753, 2.023, -16.284],
            scale: [0.0473, -0.0721, -0.0143],
          },
        ],
      },
      {
        metahuman: "thigh_l_in_50",
        direction: [0.64281, 0.11219, -0.75777],
        helpers: [
          {
            helper: "UpperLegBackLower",
            slide: [0, 0, 0],
            turn: [0, 0, 0],
            scale: [0, 0, 0],
          },
          {
            helper: "UpperLegBack",
            slide: [0.0042, 0.0109, 0.0983],
            turn: [0.369, 3.778, -0.057],
            scale: [0, 0, 0],
          },
          {
            helper: "UpperLegFront",
            slide: [0.017, 0.3399, -0.0172],
            turn: [-0.859, -0.812, 0.973],
            scale: [0, 0, 0],
          },
          {
            helper: "UpperLegFrontLower",
            slide: [0, 0, 0],
            turn: [0, 0, 0],
            scale: [0, 0, 0],
          },
          {
            helper: "UpperLegInner",
            slide: [-0.0111, 0.0127, 0.0086],
            turn: [0.783, 0.895, -0.893],
            scale: [0, 0, 0],
          },
          {
            helper: "UpperLegOuter",
            slide: [0.0195, -0.0003, 0.2237],
            turn: [-0.876, -5.694, 0.21],
            scale: [-0.0655, 0, 0],
          },
        ],
      },
      {
        metahuman: "thigh_l_fwd_110",
        direction: [-0.34197, 0.92954, 0.13763],
        helpers: [
          {
            helper: "UpperLegBackLower",
            slide: [-0.0569, 0.3269, 0.0696],
            turn: [0, 0, 0],
            scale: [0, 0, 0],
          },
          {
            helper: "UpperLegBack",
            slide: [-0.1286, 0.4226, 0.136],
            turn: [0.873, 0.153, -2.714],
            scale: [0.0468, 0.0609, 0.1863],
          },
          {
            helper: "UpperLegFront",
            slide: [0.0708, 0.6393, 0.1951],
            turn: [-9.259, 21.339, 55.858],
            scale: [-0.7623, 0.873, -0.7674],
          },
          {
            helper: "UpperLegFrontLower",
            slide: [-0.1234, 1.0371, -0.1043],
            turn: [0.138, 5.462, -36.583],
            scale: [0.0015, 0, 0],
          },
          {
            helper: "UpperLegInner",
            slide: [-0.0741, 0.4351, 0.1562],
            turn: [-0.227, 16.094, -33.302],
            scale: [0, 0, 0.0014],
          },
          {
            helper: "UpperLegOuter",
            slide: [0.0335, 0.6362, 0.5855],
            turn: [3.996, 5.114, -35.738],
            scale: [0.104, -0.1587, -0.0314],
          },
        ],
      },
      {
        metahuman: "thigh_l_out_85",
        direction: [0.08718, -0.14583, 0.98544],
        helpers: [
          {
            helper: "UpperLegBackLower",
            slide: [-0.0327, 0.016, 0.3983],
            turn: [-0.153, 27.434, 3.929],
            scale: [0, 0, 0],
          },
          {
            helper: "UpperLegBack",
            slide: [0.0282, -0.0083, 0.4555],
            turn: [0, 20.466, 3.029],
            scale: [0.0843, 0.136, 0],
          },
          {
            helper: "UpperLegFront",
            slide: [0.0951, 0.0213, 0.8014],
            turn: [6.11, 0.575, -0.962],
            scale: [-0.2453, 0.3697, 0],
          },
          {
            helper: "UpperLegFrontLower",
            slide: [-0.0051, -0.003, 0.3539],
            turn: [0, 29.926, 4.43],
            scale: [-0.0171, -0.0015, 0],
          },
          {
            helper: "UpperLegInner",
            slide: [-0.1815, 0.0118, -0.1122],
            turn: [0, 51.745, 7.659],
            scale: [-0.6296, 0, -0.5496],
          },
          {
            helper: "UpperLegOuter",
            slide: [0.0572, -0.1711, 1.1134],
            turn: [0, 19.231, 2.847],
            scale: [-0.6683, 0.2558, 0.1061],
          },
        ],
      },
    ],
  },
  {
    name: "LowerLeg",
    metahuman: "calf_l_UERBFSolver",
    segment: "lowerLeg",
    radius: 50,
    poses: [
      {
        metahuman: "default",
        direction: [1.00001, -0.00003, 0.00004],
        helpers: [],
      },
      {
        metahuman: "calf_l_back_120",
        direction: [-0.50003, -0.85667, -0.12684],
        helpers: [
          {
            helper: "LowerLegKnee",
            slide: [-0.0077, -0.0593, 0.0351],
            turn: [-0.279, -3.941, 21.095],
            scale: [0.0932, 0.0764, -0.0081],
          },
          {
            helper: "LowerLegKneeBack",
            slide: [-0.053, -0.9589, -0.1812],
            turn: [-0.362, -3.557, 18.761],
            scale: [-0.1263, 0.2774, -0.171],
          },
          {
            helper: "LowerLegTwist1Corrective",
            slide: [0.0009, 0.0203, 0.003],
            turn: [0, 0.224, -1.516],
            scale: [0, 0.0051, 0.0393],
          },
          {
            helper: "UpperLegTwist1Corrective",
            slide: [0, 0.0002, 0],
            turn: [0, 0, 0],
            scale: [0, 0, 0],
          },
          {
            helper: "UpperLegTwist2Corrective",
            slide: [-0.0022, 0.0156, 0.0023],
            turn: [0.003, -0.111, 1.195],
            scale: [0, 0.0306, 0.0291],
          },
        ],
      },
      {
        metahuman: "calf_l_back_90",
        direction: [-0.00004, -0.98923, -0.14646],
        helpers: [
          {
            helper: "LowerLegKnee",
            slide: [-0.0009, -0.1016, 0.1048],
            turn: [-0.332, -4.687, 25.088],
            scale: [-0.0081, 0.0443, 0],
          },
          {
            helper: "LowerLegKneeBack",
            slide: [-0.0406, -0.7517, -0.1497],
            turn: [-0.295, -4.159, 22.264],
            scale: [-0.178, 0.1301, -0.1637],
          },
          {
            helper: "LowerLegTwist1Corrective",
            slide: [0.0011, 0.0004, 0.0001],
            turn: [0, 0.055, -0.374],
            scale: [0, 0, 0.0186],
          },
          {
            helper: "UpperLegTwist1Corrective",
            slide: [0, 0.0001, 0],
            turn: [0, -0.009, 0.061],
            scale: [0, 0, 0],
          },
          {
            helper: "UpperLegTwist2Corrective",
            slide: [-0.0008, 0.0065, 0.001],
            turn: [0, -0.098, 0.665],
            scale: [0, 0.0024, 0],
          },
        ],
      },
      {
        metahuman: "calf_l_back_150",
        direction: [-0.86601, -0.49458, -0.07327],
        helpers: [
          {
            helper: "LowerLegKnee",
            slide: [0.0016, 0.0029, 0.0805],
            turn: [-0.312, -4.411, 23.614],
            scale: [0.1873, 0.1744, -0.0081],
          },
          {
            helper: "LowerLegKneeBack",
            slide: [-0.1022, -1.1247, -0.2157],
            turn: [-0.6, -6.96, 37.607],
            scale: [-0.2526, 0.1506, -0.1284],
          },
          {
            helper: "LowerLegTwist1Corrective",
            slide: [0.0044, 0.0483, 0.0083],
            turn: [0, 0.336, -2.267],
            scale: [0, -0.01, 0.0238],
          },
          {
            helper: "UpperLegTwist1Corrective",
            slide: [-0.0003, 0.0131, 0.0031],
            turn: [0, -0.924, 6.241],
            scale: [0, 0, 0],
          },
          {
            helper: "UpperLegTwist2Corrective",
            slide: [-0.0014, 0.0319, 0.0088],
            turn: [0.006, -0.699, 5.213],
            scale: [0, 0.0538, 0.0522],
          },
        ],
      },
      {
        metahuman: "calf_l_back_50",
        direction: [0.64277, -0.75773, -0.11225],
        helpers: [
          {
            helper: "LowerLegKnee",
            slide: [-0.0091, -0.1037, 0.0779],
            turn: [-0.109, -1.542, 8.253],
            scale: [0.0188, 0.0161, 0],
          },
          {
            helper: "LowerLegKneeBack",
            slide: [-0.0424, -0.387, -0.074],
            turn: [-0.061, -0.868, 4.648],
            scale: [-0.2733, 0.0135, -0.0074],
          },
          {
            helper: "LowerLegTwist1Corrective",
            slide: [-0.0012, 0.0027, 0.0006],
            turn: [0, 0.122, -0.821],
            scale: [0, 0, 0.0028],
          },
          {
            helper: "UpperLegTwist1Corrective",
            slide: [0, 0.0004, 0.0002],
            turn: [0, -0.145, 0.98],
            scale: [0, 0, 0],
          },
          {
            helper: "UpperLegTwist2Corrective",
            slide: [0.0001, 0.0004, 0.0006],
            turn: [0, -0.093, 0.628],
            scale: [0, 0.0091, 0.0071],
          },
        ],
      },
      {
        metahuman: "calf_l_back_130",
        direction: [-0.64283, -0.75779, -0.1122],
        helpers: [
          {
            helper: "LowerLegKnee",
            slide: [-0.0071, -0.0657, 0.04],
            turn: [-0.281, -3.961, 21.205],
            scale: [0.0905, 0.0747, -0.0081],
          },
          {
            helper: "LowerLegKneeBack",
            slide: [-0.0535, -1.0264, -0.2015],
            turn: [-0.368, -3.872, 20.985],
            scale: [-0.12, 0.2947, -0.1675],
          },
          {
            helper: "LowerLegTwist1Corrective",
            slide: [0.0009, 0.0208, 0.0031],
            turn: [0, 0.217, -1.464],
            scale: [0, 0.0015, 0.0343],
          },
          {
            helper: "UpperLegTwist1Corrective",
            slide: [0, 0.0021, 0.0003],
            turn: [0, 0, 0],
            scale: [0, 0, 0],
          },
          {
            helper: "UpperLegTwist2Corrective",
            slide: [-0.0029, 0.0187, 0.0028],
            turn: [0.003, -0.097, 1.098],
            scale: [0, 0.0195, 0.0251],
          },
        ],
      },
    ],
  },
  {
    name: "Foot",
    metahuman: "foot_l_UERBFSolver",
    segment: "foot",
    radius: 32.5,
    poses: [
      {
        metahuman: "default",
        direction: [0.99999, 0.00002, -0.00003],
        helpers: [],
      },
      {
        metahuman: "foot_l_down_60",
        direction: [0.50012, -0.81568, -0.29076],
        helpers: [
          {
            helper: "AnkleFront",
            slide: [-0.2081, -0.4029, -0.0857],
            turn: [-0.447, 0.966, -3.961],
            scale: [-0.0457, 0, -0.0122],
          },
          {
            helper: "AnkleBack",
            slide: [-0.1095, -3.1331, -0.4415],
            turn: [3.465, -7.482, 30.68],
            scale: [-0.1213, 0, -0.0889],
          },
        ],
      },
      {
        metahuman: "foot_l_up_35",
        direction: [0.8192, 0.53715, 0.20106],
        helpers: [
          {
            helper: "AnkleFront",
            slide: [0.148, 1.106, 0.1866],
            turn: [0.611, -3.425, 13.786],
            scale: [-0.0781, -0.0149, -0.3134],
          },
          {
            helper: "AnkleBack",
            slide: [0.0983, 0.5297, -0.0698],
            turn: [2.481, -5.358, 21.97],
            scale: [0, 0, -0.025],
          },
        ],
      },
    ],
  },
];
