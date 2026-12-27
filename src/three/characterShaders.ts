import * as THREE from 'three';

export interface CharacterShaderUniforms {
  time: { value: number };
}

// Per-pixel subsurface scattering, wet cornea catchlights, satin lips,
// micro-pore skin normal detail, and silky scalp hair anisotropic sheen
// matched to the actual 2048x2048 UV layout of Elena (f020_head).
export function enhanceHeadMaterial(
  mat: THREE.MeshPhysicalMaterial,
  skinMicroNormal: THREE.Texture,
) {
  mat.customProgramCacheKey = () => 'elena_head_sss_v3';

  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uSkinMicroNormal = { value: skinMicroNormal };

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <uv_pars_vertex>',
        `#include <uv_pars_vertex>
varying vec2 vCharUv;`,
      )
      .replace(
        '#include <uv_vertex>',
        `#include <uv_vertex>
vCharUv = uv;`,
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <uv_pars_fragment>',
        `#include <uv_pars_fragment>
varying vec2 vCharUv;
uniform sampler2D uSkinMicroNormal;

float charRegionBox(vec2 p, vec2 minP, vec2 maxP, float edge) {
  vec2 lo = smoothstep(minP - edge, minP + edge, p);
  vec2 hi = 1.0 - smoothstep(maxP - edge, maxP + edge, p);
  return lo.x * lo.y * hi.x * hi.y;
}

float charEllipse(vec2 p, vec2 c, vec2 r) {
  vec2 q = (p - c) / r;
  return 1.0 - smoothstep(0.68, 1.18, dot(q, q));
}`,
      )
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
float cEyeMask = charRegionBox(vCharUv, vec2(0.18, 0.835), vec2(0.36, 0.998), 0.012);
float cTeethMask = charRegionBox(vCharUv, vec2(0.0, 0.60), vec2(0.195, 0.995), 0.01);
float cLipMask = charEllipse(vCharUv, vec2(0.50, 0.412), vec2(0.058, 0.022));
float cLuma = dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114));
float cChroma = max(diffuseColor.r, max(diffuseColor.g, diffuseColor.b)) - min(diffuseColor.r, min(diffuseColor.g, diffuseColor.b));

// Exact scalp & ponytail hair regions (keeps ears cleanly in skin SSS region!)
float cHairHard = max(
  charRegionBox(vCharUv, vec2(0.0, 0.0), vec2(0.195, 0.52), 0.018),
  max(
    charRegionBox(vCharUv, vec2(0.805, 0.0), vec2(1.0, 0.52), 0.018),
    max(
      charRegionBox(vCharUv, vec2(0.49, 0.78), vec2(1.0, 1.0), 0.02),
      1.0 - smoothstep(0.08, 0.145, vCharUv.y)
    )
  )
);
// Catch temple wisps & eyebrows by darkness without washing ears or eyes
float cDarkHairBorder = smoothstep(0.11, 0.035, cLuma) * (1.0 - cEyeMask) * (1.0 - cTeethMask) *
  max(
    charRegionBox(vCharUv, vec2(0.17, 0.0), vec2(0.31, 0.55), 0.018),
    max(
      charRegionBox(vCharUv, vec2(0.69, 0.0), vec2(0.83, 0.55), 0.018),
      charRegionBox(vCharUv, vec2(0.38, 0.21), vec2(0.62, 0.29), 0.012)
    )
  );
float cHairMask = clamp(max(cHairHard, cDarkHairBorder), 0.0, 1.0);

// Neck pendant & silver stud earrings sparkle region
float cJewelBand = max(
  charRegionBox(vCharUv, vec2(0.18, 0.585), vec2(0.82, 0.72), 0.01),
  max(
    charEllipse(vCharUv, vec2(0.252, 0.385), vec2(0.016, 0.018)),
    charEllipse(vCharUv, vec2(0.748, 0.385), vec2(0.016, 0.018))
  )
);
float cJewelMask = cJewelBand * smoothstep(0.28, 0.45, cLuma) * (1.0 - smoothstep(0.05, 0.14, cChroma));

float cSkinMask = clamp(1.0 - max(cEyeMask, max(cTeethMask, max(cHairMask, cJewelMask))), 0.0, 1.0);

// Subtle natural lip vitality, cheek/nose dermal warmth & clean sclera luminance
float cCheekL = charEllipse(vCharUv, vec2(0.415, 0.345), vec2(0.055, 0.048));
float cCheekR = charEllipse(vCharUv, vec2(0.585, 0.345), vec2(0.055, 0.048));
float cNoseTip = charEllipse(vCharUv, vec2(0.50, 0.352), vec2(0.026, 0.022));
float cDermalWarmth = clamp((cCheekL + cCheekR) * 0.45 + cNoseTip * 0.55, 0.0, 1.0) * cSkinMask;
diffuseColor.rgb *= mix(vec3(1.0), vec3(1.04, 0.965, 0.955), cDermalWarmth * 0.55);
diffuseColor.rgb *= mix(vec3(1.0), vec3(1.08, 0.92, 0.93), cLipMask * 0.72);
diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 1.12, cEyeMask * smoothstep(0.25, 0.65, cLuma));`,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
// Natural T-zone hydration + micro-pore roughness breakup (never smooth wax/plastic)
float cPoreRough = (texture2D(uSkinMicroNormal, vCharUv * vec2(26.0, 26.0)).x - 0.5) * 0.12;
float cTZone = charEllipse(vCharUv, vec2(0.50, 0.26), vec2(0.08, 0.11));
float cSkinRough = clamp(mix(0.51, 0.41, cTZone * 0.65) + cPoreRough, 0.36, 0.62);
roughnessFactor = mix(cSkinRough, 0.42, cHairMask);
roughnessFactor = mix(roughnessFactor, 0.25, cLipMask);
roughnessFactor = mix(roughnessFactor, 0.20, cTeethMask);
roughnessFactor = mix(roughnessFactor, 0.042, cEyeMask);
roughnessFactor = mix(roughnessFactor, 0.12, cJewelMask);`,
      )
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
#if defined( USE_NORMALMAP_TANGENTSPACE )
  vec3 microSkinN = texture2D(uSkinMicroNormal, vCharUv * vec2(26.0, 26.0)).xyz * 2.0 - 1.0;
  float microStrength = cSkinMask * (1.0 - cLipMask * 0.85) * 0.18;
  microSkinN.xy *= microStrength;
  normal = normalize(normal + tbn[0] * microSkinN.x + tbn[1] * microSkinN.y);
#endif`,
      )
      .replace(
        '#include <lights_fragment_end>',
        `#include <lights_fragment_end>
#if ( NUM_DIR_LIGHTS > 0 )
  vec3 sssAccum = vec3(0.0);
  vec3 eyeCatchAccum = vec3(0.0);
  vec3 hairSpecAccum = vec3(0.0);
  vec3 charHairTan = normalize(cross(geometryNormal, vec3(1.0, 0.0, 0.0)) + vec3(0.0, 0.001, 0.0));
  vec3 lDir;
  vec3 lCol;
  float ndl;
  float dNdl;
  float wrapTerm;
  float backTrans;
  float sssEnergy;
  vec3 hVec;
  float specCornea;
  vec3 hShift1;
  vec3 hShift2;
  float th1;
  float th2;
  float sinTH1;
  float sinTH2;
  float lobe1;
  float lobe2;
  float visMask;
  #pragma unroll_loop_start
  for (int i = 0; i < NUM_DIR_LIGHTS; i++) {
    lDir = normalize(directionalLights[i].direction);
    lCol = directionalLights[i].color;
    ndl = dot(geometryNormal, lDir);

    // Pre-integrated dermal subsurface wrap + warm hemoglobin shadow-terminator bleed
    dNdl = (ndl - 0.08) / 0.42;
    wrapTerm = exp(-(dNdl * dNdl));
    backTrans = pow(max(1e-4, saturate(dot(geometryViewDir, -lDir))), 2.8) * saturate(1.0 - ndl);
    sssEnergy = (wrapTerm * 0.18 + backTrans * 0.24) * (cSkinMask + cLipMask * 0.35);
    sssAccum += lCol * vec3(0.95, 0.36, 0.22) * diffuseColor.rgb * sssEnergy;

    // Crisp living eye-cornea catchlight reflection
    hVec = normalize(lDir + geometryViewDir);
    specCornea = pow(max(1e-4, saturate(dot(geometryNormal, hVec))), 280.0) * cEyeMask;
    eyeCatchAccum += lCol * specCornea * 1.45;

    // Dual-lobe Kajiya-Kay anisotropic sheen on scalp/ponytail hair
    if (cHairMask > 0.01) {
      hShift1 = normalize(charHairTan - geometryNormal * 0.12);
      hShift2 = normalize(charHairTan + geometryNormal * 0.22);
      th1 = dot(hShift1, hVec);
      th2 = dot(hShift2, hVec);
      sinTH1 = sqrt(max(1e-4, 1.0 - th1 * th1));
      sinTH2 = sqrt(max(1e-4, 1.0 - th2 * th2));
      lobe1 = pow(sinTH1, 72.0) * 0.16;
      lobe2 = pow(sinTH2, 24.0) * 0.09;
      visMask = saturate(ndl + 0.35);
      hairSpecAccum += lCol * (vec3(0.92, 0.90, 0.96) * lobe1 + vec3(0.55, 0.36, 0.26) * lobe2) * visMask * cHairMask;
    }
  }
  #pragma unroll_loop_end
  reflectedLight.directDiffuse += sssAccum;
  reflectedLight.directSpecular += eyeCatchAccum + hairSpecAccum;
#endif`,
      );
  };
  mat.needsUpdate = true;
}

// Per-pixel skin SSS (hands, fingers, neck), diagonal wool twill micro-weave,
// grazing velvet-wool Fresnel rim sheen, matte cotton blouse & glossy leather pumps
// matched to the actual 2048x2048 UV layout of Elena (f020_body).
export function enhanceBodyMaterial(
  mat: THREE.MeshPhysicalMaterial,
  skinMicroNormal: THREE.Texture,
  woolWeaveNormal: THREE.Texture,
) {
  mat.customProgramCacheKey = () => 'elena_body_pbr_v3';

  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uSkinMicroNormal = { value: skinMicroNormal };
    shader.uniforms.uWoolWeaveNormal = { value: woolWeaveNormal };

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <uv_pars_vertex>',
        `#include <uv_pars_vertex>
varying vec2 vCharUv;`,
      )
      .replace(
        '#include <uv_vertex>',
        `#include <uv_vertex>
vCharUv = uv;`,
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <uv_pars_fragment>',
        `#include <uv_pars_fragment>
varying vec2 vCharUv;
uniform sampler2D uSkinMicroNormal;
uniform sampler2D uWoolWeaveNormal;

float bRegionBox(vec2 p, vec2 minP, vec2 maxP, float edge) {
  vec2 lo = smoothstep(minP - edge, minP + edge, p);
  vec2 hi = 1.0 - smoothstep(maxP - edge, maxP + edge, p);
  return lo.x * lo.y * hi.x * hi.y;
}`,
      )
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
float bLuma = dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114));
float bWarmSkin = smoothstep(0.015, 0.055, diffuseColor.r - diffuseColor.g) *
                  smoothstep(0.005, 0.04, diffuseColor.g - diffuseColor.b);

float bHandsBox = max(
  bRegionBox(vCharUv, vec2(0.0, 0.0), vec2(0.24, 0.27), 0.015),
  bRegionBox(vCharUv, vec2(0.76, 0.0), vec2(1.0, 0.27), 0.015)
);
float bChestBox = bRegionBox(vCharUv, vec2(0.42, 0.42), vec2(0.58, 0.56), 0.014);
float bSkinMask = clamp(max(bHandsBox, bChestBox) * bWarmSkin, 0.0, 1.0);

float bShoeBox = max(
  bRegionBox(vCharUv, vec2(0.14, 0.09), vec2(0.32, 0.27), 0.016),
  bRegionBox(vCharUv, vec2(0.68, 0.09), vec2(0.86, 0.27), 0.016)
);
float bShoeMask = bShoeBox * (1.0 - bSkinMask) * (1.0 - smoothstep(0.03, 0.08, bLuma));

float bBlouseMask = bRegionBox(vCharUv, vec2(0.44, 0.52), vec2(0.56, 0.66), 0.014) *
                    smoothstep(0.24, 0.42, bLuma) * (1.0 - bSkinMask);

float bSuitMask = clamp(1.0 - max(bSkinMask, max(bShoeMask, bBlouseMask)), 0.0, 1.0);`,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
float bWeaveBreak = (texture2D(uWoolWeaveNormal, vCharUv * vec2(44.0, 44.0)).x - 0.5) * 0.14;
float bSkinBreak = (texture2D(uSkinMicroNormal, vCharUv * vec2(28.0, 28.0)).x - 0.5) * 0.11;
roughnessFactor = clamp(mix(0.80, 0.86, bBlouseMask) + bWeaveBreak * (bSuitMask + bBlouseMask * 0.5), 0.68, 0.94);
roughnessFactor = mix(roughnessFactor, clamp(0.48 + bSkinBreak, 0.38, 0.60), bSkinMask);
roughnessFactor = mix(roughnessFactor, 0.22, bShoeMask);`,
      )
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
#if defined( USE_NORMALMAP_TANGENTSPACE )
  vec3 bWoolN = texture2D(uWoolWeaveNormal, vCharUv * vec2(44.0, 44.0)).xyz * 2.0 - 1.0;
  vec3 bSkinN = texture2D(uSkinMicroNormal, vCharUv * vec2(28.0, 28.0)).xyz * 2.0 - 1.0;
  vec2 bMicroXY = bWoolN.xy * (bSuitMask * 0.24 + bBlouseMask * 0.1) + bSkinN.xy * (bSkinMask * 0.16);
  normal = normalize(normal + tbn[0] * bMicroXY.x + tbn[1] * bMicroXY.y);
#endif`,
      )
      .replace(
        '#include <lights_fragment_end>',
        `#include <lights_fragment_end>
// Subtle wool-twill grazing Fresnel rim sheen matching real tailored suiting
float bNdotV = saturate(dot(geometryNormal, geometryViewDir));
float bWoolRim = pow(max(1e-4, 1.0 - bNdotV), 3.2) * bSuitMask * 0.065;
reflectedLight.indirectSpecular += vec3(0.76, 0.75, 0.82) * bWoolRim;

#if ( NUM_DIR_LIGHTS > 0 )
  vec3 bSssAccum = vec3(0.0);
  vec3 lDir;
  vec3 lCol;
  float ndl;
  float bDNdl;
  float wrapTerm;
  float backTrans;
  #pragma unroll_loop_start
  for (int i = 0; i < NUM_DIR_LIGHTS; i++) {
    lDir = normalize(directionalLights[i].direction);
    lCol = directionalLights[i].color;
    ndl = dot(geometryNormal, lDir);
    bDNdl = (ndl - 0.08) / 0.42;
    wrapTerm = exp(-(bDNdl * bDNdl));
    backTrans = pow(max(1e-4, saturate(dot(geometryViewDir, -lDir))), 2.6) * saturate(1.0 - ndl);
    bSssAccum += lCol * vec3(0.95, 0.36, 0.22) * diffuseColor.rgb * (wrapTerm * 0.18 + backTrans * 0.22) * bSkinMask;
  }
  #pragma unroll_loop_end
  reflectedLight.directDiffuse += bSssAccum;
#endif`,
      );
  };
  mat.needsUpdate = true;
}

// Kajiya-Kay dual-lobe anisotropic strand highlights + gentle live breeze sway
// on Elena's flowing ponytail hair cards (leaves eyelashes crisp & matte).
export function enhanceHairCardMaterial(
  mat: THREE.MeshPhysicalMaterial,
  sharedUniforms: CharacterShaderUniforms,
  localSwayScale: number,
) {
  mat.customProgramCacheKey = () => 'elena_hair_aniso_v3';

  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uHairTime = sharedUniforms.time;
    shader.uniforms.uHairSway = { value: localSwayScale };

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <uv_pars_vertex>',
        `#include <uv_pars_vertex>
varying vec2 vCharUv;
uniform float uHairTime;
uniform float uHairSway;`,
      )
      .replace(
        '#include <uv_vertex>',
        `#include <uv_vertex>
vCharUv = uv;`,
      )
      .replace(
        '#include <project_vertex>',
        `#include <project_vertex>
// Subtle organic breathing breeze sway in exact view-space meters (quantization-proof, skips eyelash UV island)
float isHairStrandVert = step(0.36, uv.x) + step(uv.y, 0.62);
if (isHairStrandVert > 0.5) {
  float tipWeight = smoothstep(0.92, 0.08, uv.x) * (1.0 - step(0.55, uv.y) * 0.45);
  float phase = uv.x * 7.5 + uv.y * 5.2;
  mvPosition.x += sin(uHairTime * 1.45 + phase) * uHairSway * tipWeight;
  mvPosition.z += cos(uHairTime * 1.15 + phase * 1.3) * uHairSway * 0.6 * tipWeight;
  gl_Position = projectionMatrix * mvPosition;
}`,
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <uv_pars_fragment>',
        `#include <uv_pars_fragment>
varying vec2 vCharUv;`,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
// Strand-by-strand roughness modulation driven by hair luminance (avoids flat plastic sheet sheen)
float hLuma = dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114));
float hIsLash = smoothstep(0.38, 0.30, vCharUv.x) * smoothstep(0.70, 0.78, vCharUv.y);
roughnessFactor = mix(clamp(0.36 + (1.0 - hLuma) * 0.18, 0.34, 0.54), 0.68, hIsLash);`,
      )
      .replace(
        '#include <lights_fragment_end>',
        `#include <lights_fragment_end>
// Eyelashes sit at bottom-left UV island (u < 0.36, v > 0.72) -> keep deep matte dark
float isLash = smoothstep(0.38, 0.30, vCharUv.x) * smoothstep(0.70, 0.78, vCharUv.y);
float strandMask = 1.0 - isLash;
#if ( NUM_DIR_LIGHTS > 0 )
  vec3 hSpecAccum = vec3(0.0);
  // Flow tangent follows horizontal hair-card UV direction
  vec3 rawT = dFdx(vViewPosition) * (dFdy(vCharUv.y)) - dFdy(vViewPosition) * (dFdx(vCharUv.y));
  vec3 strandTan = length(rawT) > 1e-6 ? normalize(rawT) : vec3(0.0, 1.0, 0.0);
  vec3 lDir;
  vec3 lCol;
  vec3 hVec;
  vec3 t1;
  vec3 t2;
  float td1;
  float td2;
  float s1;
  float s2;
  float lobe1;
  float lobe2;
  float vis;
  #pragma unroll_loop_start
  for (int i = 0; i < NUM_DIR_LIGHTS; i++) {
    lDir = normalize(directionalLights[i].direction);
    lCol = directionalLights[i].color;
    hVec = normalize(lDir + geometryViewDir);
    t1 = normalize(strandTan - geometryNormal * 0.14);
    t2 = normalize(strandTan + geometryNormal * 0.24);
    td1 = dot(t1, hVec);
    td2 = dot(t2, hVec);
    s1 = sqrt(max(1e-4, 1.0 - td1 * td1));
    s2 = sqrt(max(1e-4, 1.0 - td2 * td2));
    lobe1 = pow(s1, 68.0) * 0.24;
    lobe2 = pow(s2, 22.0) * 0.13;
    vis = saturate(dot(geometryNormal, lDir) + 0.42);
    hSpecAccum += lCol * (vec3(0.94, 0.91, 0.96) * lobe1 + vec3(0.62, 0.40, 0.28) * lobe2) * vis * strandMask;
  }
  #pragma unroll_loop_end
  reflectedLight.directSpecular += hSpecAccum;
#endif`,
      );
  };
  mat.needsUpdate = true;
}
