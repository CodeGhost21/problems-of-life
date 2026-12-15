// GLSL for the bounty orbs: the morphing glossy blob, and soft round points for particles.
// Colours arrive as uniforms or attributes in linear space; `colorspace_fragment` writes them out as sRGB.

// 3D simplex noise: Ian McEwan and Stefan Gustavson, Ashima Arts (MIT licence).
const simplex = /* glsl */ `
vec3 mod289(vec3 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
vec4 mod289(vec4 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
vec4 permute(vec4 x) { return mod289(((x * 34.0) + 10.0) * x); }
vec4 taylorInvSqrt(vec4 r) { return 1.79284291400159 - 0.85373472095314 * r; }
float snoise(vec3 v) {
  const vec2 C = vec2(1.0 / 6.0, 1.0 / 3.0);
  const vec4 D = vec4(0.0, 0.5, 1.0, 2.0);
  vec3 i = floor(v + dot(v, C.yyy));
  vec3 x0 = v - i + dot(i, C.xxx);
  vec3 g = step(x0.yzx, x0.xyz);
  vec3 l = 1.0 - g;
  vec3 i1 = min(g.xyz, l.zxy);
  vec3 i2 = max(g.xyz, l.zxy);
  vec3 x1 = x0 - i1 + C.xxx;
  vec3 x2 = x0 - i2 + C.yyy;
  vec3 x3 = x0 - D.yyy;
  i = mod289(i);
  vec4 p = permute(permute(permute(i.z + vec4(0.0, i1.z, i2.z, 1.0)) + i.y + vec4(0.0, i1.y, i2.y, 1.0)) + i.x + vec4(0.0, i1.x, i2.x, 1.0));
  float n_ = 0.142857142857;
  vec3 ns = n_ * D.wyz - D.xzx;
  vec4 j = p - 49.0 * floor(p * ns.z * ns.z);
  vec4 x_ = floor(j * ns.z);
  vec4 y_ = floor(j - 7.0 * x_);
  vec4 x = x_ * ns.x + ns.yyyy;
  vec4 y = y_ * ns.x + ns.yyyy;
  vec4 h = 1.0 - abs(x) - abs(y);
  vec4 b0 = vec4(x.xy, y.xy);
  vec4 b1 = vec4(x.zw, y.zw);
  vec4 s0 = floor(b0) * 2.0 + 1.0;
  vec4 s1 = floor(b1) * 2.0 + 1.0;
  vec4 sh = -step(h, vec4(0.0));
  vec4 a0 = b0.xzyw + s0.xzyw * sh.xxyy;
  vec4 a1 = b1.xzyw + s1.xzyw * sh.zzww;
  vec3 p0 = vec3(a0.xy, h.x);
  vec3 p1 = vec3(a0.zw, h.y);
  vec3 p2 = vec3(a1.xy, h.z);
  vec3 p3 = vec3(a1.zw, h.w);
  vec4 norm = taylorInvSqrt(vec4(dot(p0, p0), dot(p1, p1), dot(p2, p2), dot(p3, p3)));
  p0 *= norm.x; p1 *= norm.y; p2 *= norm.z; p3 *= norm.w;
  vec4 m = max(0.5 - vec4(dot(x0, x0), dot(x1, x1), dot(x2, x2), dot(x3, x3)), 0.0);
  m = m * m;
  return 105.0 * dot(m * m, vec4(dot(p0, x0), dot(p1, x1), dot(p2, x2), dot(p3, x3)));
}
`;

/**
 * The blob: a unit sphere pushed out along its normal by two octaves of noise that drift with time.
 * The normal is rebuilt from two nearby displaced points, so the light follows the lumps.
 */
export const blobVertex = /* glsl */ `
uniform float uTime;
uniform float uAmount;
uniform float uScale;
uniform float uSpeed;
uniform float uSeed;
varying vec3 vNormal;
varying vec3 vView;
varying float vLump;

float lump(vec3 n) {
  vec3 p = n * uScale + vec3(uSeed);
  float t = uTime * uSpeed;
  return snoise(p + vec3(t, t * 0.7, -t * 0.4)) * 0.85 + snoise(p * 1.9 - vec3(t * 1.3, 0.0, t)) * 0.15;
}

vec3 displaced(vec3 n) {
  return n * (1.0 + lump(n) * uAmount);
}

void main() {
  vec3 n = normalize(position);
  vec3 helper = abs(n.y) < 0.99 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
  vec3 t = normalize(cross(n, helper));
  vec3 b = cross(n, t);
  float e = 0.012;
  vec3 p0 = displaced(n);
  vec3 pa = displaced(normalize(n + t * e));
  vec3 pb = displaced(normalize(n + b * e));
  vec3 bent = normalize(cross(pa - p0, pb - p0));
  vLump = lump(n);
  vec4 mv = modelViewMatrix * vec4(p0, 1.0);
  vView = -mv.xyz;
  vNormal = normalize(normalMatrix * bent);
  gl_Position = projectionMatrix * mv;
}
`;

/**
 * Near-black glossy body; a fresnel rim that blends two colours across the blob, turning slowly; a tight
 * highlight with a softer sheen; a thin-film shimmer at the edge. uBody below 1 fades the body and keeps
 * the rim (dark matter); uHeat adds a glow from inside (a hot core); uEdge is how thin the rim is.
 */
export const blobFragment = /* glsl */ `
uniform float uTime;
uniform vec3 uRimA;
uniform vec3 uRimB;
uniform vec3 uBodyColour;
uniform vec3 uSpark;
uniform float uBody;
uniform float uHeat;
uniform float uEdge;
varying vec3 vNormal;
varying vec3 vView;
varying float vLump;

void main() {
  vec3 N = normalize(vNormal);
  vec3 V = normalize(vView);
  float facing = clamp(dot(N, V), 0.0, 1.0);
  float fresnel = pow(1.0 - facing, uEdge);

  float turn = uTime * 0.35;
  float side = smoothstep(-0.55, 0.55, dot(N.xy, vec2(cos(turn), sin(turn))));
  vec3 rim = mix(uRimA, uRimB, side);

  vec3 L = normalize(vec3(-0.45, 0.75, 0.6));
  vec3 H = normalize(L + V);
  float nh = max(dot(N, H), 0.0);
  float spec = pow(nh, 160.0) * 1.7 + pow(nh, 26.0) * 0.1;
  vec3 L2 = normalize(vec3(0.7, -0.35, 0.45));
  float spec2 = pow(max(dot(N, normalize(L2 + V)), 0.0), 60.0) * 0.5;

  vec3 film = 0.5 + 0.5 * cos(6.2831 * (vec3(0.0, 0.33, 0.67) + facing * 1.4 + vLump * 0.6 + uTime * 0.05));

  vec3 colour = uBodyColour * (0.6 + 0.4 * facing);
  colour += rim * fresnel * 2.4;
  colour += film * fresnel * (1.0 - fresnel) * 0.3;
  colour += uSpark * spec + rim * spec2;
  colour += uRimA * uHeat * pow(facing, 1.2) * (0.7 + 0.3 * sin(uTime * 3.0 + vLump * 5.0));

  float alpha = mix(uBody, 1.0, clamp(fresnel * 1.5 + spec, 0.0, 1.0));
  gl_FragColor = vec4(colour, alpha);
  #include <colorspace_fragment>
}
`;

/** Soft round points; size in pixels at one scene unit away, colour and alpha per point. */
export const pointVertex = /* glsl */ `
attribute float aSize;
attribute vec4 aColour;
uniform float uPixels;
varying vec4 vColour;

void main() {
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = aSize * uPixels / -mv.z;
  vColour = aColour;
}
`;

export const pointFragment = /* glsl */ `
varying vec4 vColour;

void main() {
  float d = length(gl_PointCoord - 0.5);
  float a = smoothstep(0.5, 0.12, d);
  if (a <= 0.0) discard;
  gl_FragColor = vec4(vColour.rgb, vColour.a * a);
  #include <colorspace_fragment>
}
`;

export const blobShader = { vertex: simplex + blobVertex, fragment: blobFragment };
