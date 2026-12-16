import * as THREE from 'three';

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')!];
}

export interface SubsurfaceSkinOptions {
  /** Warm dermal scatter tint (hemoglobin red-orange). */
  scatterColor?: string | number;
  /** Strength of terminator wrap subsurface scatter (default 0.34). */
  scatterStrength?: number;
  /** Grazing Fresnel translucent rim glow strength (default 0.24). */
  rimStrength?: number;
}

/**
 * Injects physically inspired Subsurface Scattering (SSS) wrap-diffuse & Fresnel translucency
 * into a Three.js MeshPhysicalMaterial via `onBeforeCompile`, inspired by the official Three.js
 * `webgl_materials_subsurface_scattering` example.
 *
 * Compatible with SkinnedMesh, InstancedMesh, tangent-space normalMaps, roughnessMaps,
 * RoomEnvironment IBL, and both hardware WebGL2 & software SwiftShader renderers.
 */
export function applySubsurfaceSkinShader(
  material: THREE.MeshPhysicalMaterial,
  options: SubsurfaceSkinOptions = {},
): THREE.MeshPhysicalMaterial {
  const sssColor = new THREE.Color(options.scatterColor ?? '#e0533c');
  const sssStrength = options.scatterStrength ?? 0.34;
  const sssRim = options.rimStrength ?? 0.24;

  material.customProgramCacheKey = () =>
    `rally_sss_skin_v1_${sssStrength.toFixed(2)}_${sssRim.toFixed(2)}`;

  material.onBeforeCompile = (shader) => {
    shader.uniforms.uSssColor = { value: sssColor };
    shader.uniforms.uSssStrength = { value: sssStrength };
    shader.uniforms.uSssRim = { value: sssRim };

    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <common>',
      `#include <common>
uniform vec3 uSssColor;
uniform float uSssStrength;
uniform float uSssRim;
`,
    );

    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <lights_fragment_end>',
      `#include <lights_fragment_end>
{
  // Subsurface scattering across the light-shadow terminator (skin dermis warmth)
  float sssDiffLum = dot( reflectedLight.directDiffuse, vec3( 0.299, 0.587, 0.114 ) );
  float sssBand = smoothstep( 0.01, 0.28, sssDiffLum ) * ( 1.0 - smoothstep( 0.24, 0.88, sssDiffLum ) );
  vec3 sssWrap = uSssColor * diffuseColor.rgb * sssBand * uSssStrength;

  // View-dependent grazing translucency rim (cheeks, ears, deltoids, jawline)
  vec3 sssViewDir = normalize( vViewPosition );
  float sssFresnel = pow( 1.0 - clamp( dot( normal, sssViewDir ), 0.0, 1.0 ), 2.6 );
  float sssLightMask = clamp( 0.22 + sssDiffLum * 0.85, 0.0, 1.2 );
  vec3 sssRimGlow = uSssColor * diffuseColor.rgb * sssFresnel * sssLightMask * uSssRim;

  reflectedLight.directDiffuse += sssWrap + sssRimGlow;
}
`,
    );
  };

  material.needsUpdate = true;
  return material;
}

/**
 * Converts a grayscale heightfield canvas into a true tangent-space RGB Normal Map
 * using a 3x3 Sobel gradient kernel (inspired by `webgl_materials_normalmap`).
 * Always uses `THREE.NoColorSpace` so tangent vectors stay strictly linear.
 */
export function createNormalMapFromHeightCanvas(
  heightCanvas: HTMLCanvasElement,
  strength = 2.4,
  wrapRepeat = false,
): THREE.CanvasTexture {
  const w = heightCanvas.width;
  const h = heightCanvas.height;
  const srcCtx = heightCanvas.getContext('2d')!;
  const src = srcCtx.getImageData(0, 0, w, h).data;

  const [outCanvas, outCtx] = makeCanvas(w, h);
  const outImg = outCtx.createImageData(w, h);
  const dst = outImg.data;

  const sample = (x: number, y: number): number => {
    const sx = wrapRepeat ? ((x % w) + w) % w : Math.max(0, Math.min(w - 1, x));
    const sy = wrapRepeat ? ((y % h) + h) % h : Math.max(0, Math.min(h - 1, y));
    return src[(sy * w + sx) * 4] / 255;
  };

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const tl = sample(x - 1, y - 1);
      const t = sample(x, y - 1);
      const tr = sample(x + 1, y - 1);
      const l = sample(x - 1, y);
      const r = sample(x + 1, y);
      const bl = sample(x - 1, y + 1);
      const b = sample(x, y + 1);
      const br = sample(x + 1, y + 1);

      const dX = (tr + 2 * r + br - (tl + 2 * l + bl)) * strength;
      const dY = (bl + 2 * b + br - (tl + 2 * t + tr)) * strength;

      // Tangent-space normal (OpenGL +Y up convention for Three.js)
      let nx = -dX;
      let ny = dY;
      let nz = 1.0;
      const invLen = 1 / Math.sqrt(nx * nx + ny * ny + nz * nz);
      nx *= invLen;
      ny *= invLen;
      nz *= invLen;

      const idx = (y * w + x) * 4;
      dst[idx] = Math.round((nx * 0.5 + 0.5) * 255);
      dst[idx + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      dst[idx + 2] = Math.round((nz * 0.5 + 0.5) * 255);
      dst[idx + 3] = 255;
    }
  }

  outCtx.putImageData(outImg, 0, 0);
  const tex = new THREE.CanvasTexture(outCanvas);
  tex.colorSpace = THREE.NoColorSpace;
  if (wrapRepeat) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
  }
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates an anatomical 512x512 tangent-space Normal Map for human faces:
 * brow ridge, recessed orbital sockets, sculpted upper & lower eyelid folds,
 * nasal bridge/tip/alae creases, philtrum, Cupid's bow & vermilion lip volume,
 * nasolabial folds, cheekbone contour, and subtle skin pore micro-relief.
 */
export function createFacialNormalMap(size: 512 | 256 = 512): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(size, size);
  const s = size / 512;

  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, size, size);

  const cx = size * 0.5;
  const eyeY = size * 0.4736;
  const eyeSep = size * 0.0545;

  const paintGauss = (x: number, y: number, rx: number, ry: number, lum: number, alpha: number) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(1, ry / rx);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, rx);
    g.addColorStop(0, `rgba(${lum},${lum},${lum},${alpha})`);
    g.addColorStop(1, `rgba(${lum},${lum},${lum},0)`);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, rx, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };

  // Supraorbital brow ridge & forehead planes
  paintGauss(cx - eyeSep, eyeY - 17 * s, 23 * s, 8 * s, 224, 0.52);
  paintGauss(cx + eyeSep, eyeY - 17 * s, 23 * s, 8 * s, 224, 0.52);
  paintGauss(cx, eyeY - 44 * s, 54 * s, 22 * s, 190, 0.28);

  // Subtle horizontal forehead expression lines
  ctx.strokeStyle = 'rgba(72,72,72,0.2)';
  ctx.lineWidth = 1.5 * s;
  for (let row = 0; row < 2; row++) {
    const fy = eyeY - (34 + row * 12) * s;
    ctx.beginPath();
    ctx.moveTo(cx - 38 * s, fy);
    ctx.quadraticCurveTo(cx, fy - 4 * s, cx + 38 * s, fy);
    ctx.stroke();
  }

  // Orbital socket recesses + sculpted upper & lower eyelid folds
  for (const side of [-1, 1]) {
    const ex = cx + side * eyeSep;
    // Recessed socket depression
    paintGauss(ex, eyeY, 18 * s, 11.5 * s, 54, 0.55);

    // Raised upper eyelid fold rim
    ctx.strokeStyle = 'rgba(218,218,218,0.62)';
    ctx.lineWidth = 3.8 * s;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(ex - 12.5 * s, eyeY - 2.5 * s);
    ctx.quadraticCurveTo(ex, eyeY - 10 * s, ex + 12.5 * s, eyeY - 2.5 * s);
    ctx.stroke();

    // Deep supratarsal crease line directly above upper lid
    ctx.strokeStyle = 'rgba(42,42,42,0.65)';
    ctx.lineWidth = 1.8 * s;
    ctx.beginPath();
    ctx.moveTo(ex - 13 * s, eyeY - 6 * s);
    ctx.quadraticCurveTo(ex, eyeY - 13 * s, ex + 13 * s, eyeY - 6 * s);
    ctx.stroke();

    // Soft lower eyelid rim & subtle tear trough
    ctx.strokeStyle = 'rgba(195,195,195,0.42)';
    ctx.lineWidth = 2.4 * s;
    ctx.beginPath();
    ctx.moveTo(ex - 10.5 * s, eyeY + 6.5 * s);
    ctx.quadraticCurveTo(ex, eyeY + 9.5 * s, ex + 10.5 * s, eyeY + 6.5 * s);
    ctx.stroke();

    // Zygomatic cheekbone ridge
    paintGauss(ex + side * 20 * s, eyeY + 34 * s, 26 * s, 18 * s, 215, 0.45);

    // Nasolabial smile fold crease
    ctx.strokeStyle = 'rgba(65,65,65,0.34)';
    ctx.lineWidth = 2.6 * s;
    ctx.beginPath();
    ctx.moveTo(cx + side * 14 * s, size * 0.578);
    ctx.quadraticCurveTo(cx + side * 26 * s, size * 0.612, cx + side * 25 * s, size * 0.655);
    ctx.stroke();
  }

  // Sculpted nasal bridge, rounded tip & alar wing creases
  paintGauss(cx, size * 0.525, 11 * s, 24 * s, 232, 0.65);
  paintGauss(cx, size * 0.566, 13 * s, 11 * s, 245, 0.72);
  paintGauss(cx - 10 * s, size * 0.572, 7 * s, 6 * s, 208, 0.52);
  paintGauss(cx + 10 * s, size * 0.572, 7 * s, 6 * s, 208, 0.52);
  // Alar side grooves
  ctx.strokeStyle = 'rgba(48,48,48,0.62)';
  ctx.lineWidth = 2.0 * s;
  ctx.beginPath();
  ctx.arc(cx - 11.5 * s, size * 0.573, 5.5 * s, Math.PI * 0.6, Math.PI * 1.4);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx + 11.5 * s, size * 0.573, 5.5 * s, -Math.PI * 0.4, Math.PI * 0.4);
  ctx.stroke();

  // Philtrum vertical groove
  paintGauss(cx, size * 0.602, 4.5 * s, 9 * s, 74, 0.5);
  paintGauss(cx - 5.5 * s, size * 0.602, 3.2 * s, 9 * s, 184, 0.42);
  paintGauss(cx + 5.5 * s, size * 0.602, 3.2 * s, 9 * s, 184, 0.42);

  // Sculpted upper & lower vermilion lips + mouth parting crease + chin boss
  paintGauss(cx - 7 * s, size * 0.625, 11 * s, 5.5 * s, 224, 0.65);
  paintGauss(cx + 7 * s, size * 0.625, 11 * s, 5.5 * s, 224, 0.65);
  paintGauss(cx, size * 0.642, 16 * s, 7.2 * s, 232, 0.7);
  ctx.strokeStyle = 'rgba(26,26,26,0.85)';
  ctx.lineWidth = 2.4 * s;
  ctx.beginPath();
  ctx.moveTo(cx - 18 * s, size * 0.632);
  ctx.quadraticCurveTo(cx, size * 0.636, cx + 18 * s, size * 0.632);
  ctx.stroke();

  // Mentolabial fold under lower lip & sculpted chin
  paintGauss(cx, size * 0.664, 16 * s, 6 * s, 62, 0.52);
  paintGauss(cx, size * 0.692, 22 * s, 14 * s, 215, 0.5);

  // Deterministic organic skin micro-pore relief (prevents waxy CG look!)
  for (let i = 0; i < Math.round(2400 * s); i++) {
    const px = ((i * 197 + 13) % (size - 2)) + 1;
    const py = ((i * 313 + 71) % (size - 2)) + 1;
    const isPit = i % 3 !== 0;
    ctx.fillStyle = isPit ? 'rgba(92,92,92,0.22)' : 'rgba(168,168,168,0.18)';
    ctx.fillRect(px, py, Math.max(1, s * 1.4), Math.max(1, s * 1.4));
  }

  return createNormalMapFromHeightCanvas(canvas, size === 512 ? 2.5 : 2.1, false);
}

/**
 * Generates seamless tileable tangent-space Normal Maps for realistic clothing fabrics
 * (inspired by `webgl_materials_physical_sheen` and `webgl_materials_normalmap`).
 */
export function createFabricNormalMap(
  weave: 'jersey_mesh' | 'blazer_twill' | 'hoodie_fleece' | 'polo_pique' | 'knit_rib',
  repeatX = 5,
  repeatY = 5,
): THREE.CanvasTexture {
  const S = 128;
  const [canvas, ctx] = makeCanvas(S, S);
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, S, S);

  if (weave === 'jersey_mesh') {
    // Breathable athletic honeycomb micro-perforations
    for (let y = 0; y < S; y += 6) {
      for (let x = 0; x < S; x += 6) {
        const ox = ((y / 6) % 2) * 3;
        ctx.fillStyle = '#b6b6b6';
        ctx.fillRect((x + ox) % S, y, 4, 4);
        ctx.fillStyle = '#525252';
        ctx.fillRect((x + ox + 1) % S, y + 1, 2, 2);
      }
    }
  } else if (weave === 'blazer_twill') {
    // Crisp 45-degree tailored suiting wool twill
    ctx.strokeStyle = '#a8a8a8';
    ctx.lineWidth = 2;
    for (let i = -S; i < S * 2; i += 6) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i + S, S);
      ctx.stroke();
    }
    ctx.strokeStyle = '#626262';
    ctx.lineWidth = 1;
    for (let i = -S; i < S * 2; i += 6) {
      ctx.beginPath();
      ctx.moveTo(i + 3, 0);
      ctx.lineTo(i + 3 + S, S);
      ctx.stroke();
    }
  } else if (weave === 'hoodie_fleece') {
    // Soft brushed cotton-fleece micro-grain (no horizontal stripe artifacts)
    for (let i = 0; i < 1600; i++) {
      const px = (i * 73) % S;
      const py = (i * 139) % S;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(182,182,182,0.26)' : 'rgba(78,78,78,0.26)';
      ctx.fillRect(px, py, 2, 2);
    }
  } else if (weave === 'polo_pique') {
    // Classic diamond pique knit weave
    for (let y = 0; y < S; y += 8) {
      for (let x = 0; x < S; x += 8) {
        const ox = ((y / 8) % 2) * 4;
        ctx.fillStyle = '#a4a4a4';
        ctx.beginPath();
        ctx.arc((x + ox + 4) % S, y + 4, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } else {
    // Soft fine vertical sweater knit texture
    for (let x = 0; x < S; x += 6) {
      const g = ctx.createLinearGradient(x, 0, x + 6, 0);
      g.addColorStop(0, '#6a6a6a');
      g.addColorStop(0.5, '#9c9c9c');
      g.addColorStop(1, '#6a6a6a');
      ctx.fillStyle = g;
      ctx.fillRect(x, 0, 6, S);
    }
  }

  const tex = createNormalMapFromHeightCanvas(canvas, 1.35, true);
  tex.repeat.set(repeatX, repeatY);
  return tex;
}
