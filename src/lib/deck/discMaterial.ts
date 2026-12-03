import * as THREE from "three";

/**
 * Holographic disc material.
 *
 * Printed ink comes from the label texture (alpha = ink coverage); everything
 * else is bare foil that diffracts the studio lights into radial rainbow
 * wedges. The wedges stay locked to the lights while the label spins with the
 * disc, which is what sells the rotation.
 */

export const DISC_RADIUS = 0.9;
export const DISC_HOLE = 0.11;
export const DISC_THICKNESS = 0.022;

const vertexShader = /* glsl */ `
  varying vec2 vUv;
  varying vec2 vLocal;
  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;
  varying vec3 vWorldTangent;
  varying vec3 vWorldBitangent;

  void main() {
    vUv = uv;
    vLocal = position.xy;
    vec4 world = modelMatrix * vec4(position, 1.0);
    vWorldPos = world.xyz;
    vWorldNormal = normalize(mat3(modelMatrix) * normal);
    vWorldTangent = normalize(mat3(modelMatrix) * vec3(1.0, 0.0, 0.0));
    vWorldBitangent = normalize(mat3(modelMatrix) * vec3(0.0, 1.0, 0.0));
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;

const fragmentShader = /* glsl */ `
  uniform sampler2D uMap;
  uniform vec3 uLightA;
  uniform vec3 uLightB;
  uniform float uRadius;
  uniform float uData;
  uniform float uFoil;

  varying vec2 vUv;
  varying vec2 vLocal;
  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;
  varying vec3 vWorldTangent;
  varying vec3 vWorldBitangent;

  vec3 rainbow(float t) {
    return 0.5 + 0.5 * cos(6.28318 * (t + vec3(0.0, 0.33, 0.67)));
  }

  // One light produces one pair of opposite rainbow wedges.
  vec3 wedge(vec3 T, vec3 N, vec3 V, vec3 L, float strength) {
    vec3 H = normalize(L + V);
    vec3 Hp = normalize(H - N * dot(H, N) + vec3(1e-5));
    float d = dot(T, Hp);
    float streak = exp(-d * d * 6.5);
    float hue = d * 1.55 + 0.08;
    return rainbow(hue) * streak * strength;
  }

  void main() {
    vec3 N = normalize(vWorldNormal);
    if (!gl_FrontFacing) N = -N;
    vec3 V = normalize(cameraPosition - vWorldPos);

    vec2 p = vLocal / uRadius;
    float r = length(p);
    float th = atan(p.y, p.x);
    vec3 T = normalize(vWorldTangent * (-sin(th)) + vWorldBitangent * cos(th));
    vec3 R = normalize(vWorldTangent * cos(th) + vWorldBitangent * sin(th));

    float grooves = 0.5 + 0.5 * sin(r * uRadius * 1100.0);
    vec3 silver = vec3(0.70, 0.72, 0.76) * (0.86 + 0.14 * grooves);

    float ink = 0.0;
    vec3 base = silver;
    if (uData < 0.5) {
      vec4 label = texture2D(uMap, vUv);
      ink = label.a;
      base = mix(silver, label.rgb, ink);
    }

    float hub = 1.0 - smoothstep(0.26, 0.31, r);
    float foilMask = mix(1.0, 0.10, ink) * mix(1.0, 0.45, hub) * uFoil;
    base = mix(base, vec3(0.52, 0.54, 0.58), hub * 0.55);

    vec3 La = normalize(uLightA);
    vec3 Lb = normalize(uLightB);
    vec3 foil = wedge(T, N, V, La, 1.0) + wedge(T, N, V, Lb, 0.75);

    // Ambient iridescent wash so the foil is never flat grey.
    float facing = abs(dot(N, V));
    float wash = (0.12 + 0.26 * pow(1.0 - facing, 2.0)) * foilMask;
    vec3 washCol = rainbow(th * 0.159 + r * 1.15 + dot(V, R) * 0.9);
    vec3 col = mix(base, base * washCol * 1.7 + washCol * 0.07, wash);
    col += foil * foilMask * 0.95;

    float diff = max(dot(N, La), 0.0) * 0.8 + 0.34;
    col *= mix(diff, 1.0, 0.4 * foilMask);

    vec3 Hh = normalize(La + V);
    col += ink * pow(max(dot(N, Hh), 0.0), 70.0) * 0.32;
    col += pow(1.0 - facing, 4.0) * 0.07;

    gl_FragColor = vec4(col, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export function createDiscMaterial(opts: { map?: THREE.Texture | null; data?: boolean } = {}) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uMap: { value: opts.map ?? null },
      uLightA: { value: new THREE.Vector3(0.45, 0.8, 0.4).normalize() },
      uLightB: { value: new THREE.Vector3(-0.6, 0.45, -0.55).normalize() },
      uRadius: { value: DISC_RADIUS },
      uData: { value: opts.data ? 1 : 0 },
      uFoil: { value: 1 },
    },
    vertexShader,
    fragmentShader,
  });
}
