import * as THREE from 'three';
import { drawBrandGlyph, getOpenBrand } from '../game/brands';
import {
  FLOOR_MATERIAL_PRESETS,
  FloorCustomConfig,
  getFontFamilyCss,
  SurfaceBrandLayer,
} from '../game/customStudio';
import { ArenaSkin, BallSkin, TableSkin } from '../game/skins';

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

// Asynchronous image cache for user-uploaded PNG/JPG/SVG data URLs
const loadedImageCache = new Map<string, HTMLImageElement>();
const loadingImageCallbacks = new Map<string, Array<() => void>>();
const processedImageCache = new Map<string, HTMLCanvasElement>();

function getOrLoadDataUrlImage(dataUrl: string, onReady?: () => void): HTMLImageElement | null {
  const cached = loadedImageCache.get(dataUrl);
  if (cached) return cached;

  if (onReady) {
    const cbs = loadingImageCallbacks.get(dataUrl) ?? [];
    cbs.push(onReady);
    loadingImageCallbacks.set(dataUrl, cbs);
  }

  if (loadingImageCallbacks.has(dataUrl) && (loadingImageCallbacks.get(dataUrl)?.length ?? 0) > 1) {
    return null;
  }

  const img = new Image();
  img.onload = () => {
    loadedImageCache.set(dataUrl, img);
    const cbs = loadingImageCallbacks.get(dataUrl) ?? [];
    loadingImageCallbacks.delete(dataUrl);
    cbs.forEach((fn) => fn());
  };
  img.onerror = () => {
    loadingImageCallbacks.delete(dataUrl);
  };
  img.src = dataUrl;
  return null;
}

function getProcessedLogoSource(
  dataUrl: string,
  img: HTMLImageElement,
  removeWhiteBg: boolean,
  monochromeTint: boolean,
  tintColor: string,
): HTMLImageElement | HTMLCanvasElement {
  if (!removeWhiteBg && !monochromeTint) return img;

  const key = `${dataUrl.slice(0, 64)}_${dataUrl.length}_${removeWhiteBg ? 1 : 0}_${monochromeTint ? tintColor : 0}`;
  const cached = processedImageCache.get(key);
  if (cached) return cached;

  const w = Math.min(512, img.naturalWidth || img.width || 256);
  const h = Math.min(512, img.naturalHeight || img.height || 256);
  const [c, ctx] = makeCanvas(w, h);
  ctx.drawImage(img, 0, 0, w, h);

  if (removeWhiteBg) {
    const imgData = ctx.getImageData(0, 0, w, h);
    const d = imgData.data;
    for (let i = 0; i < d.length; i += 4) {
      const r = d[i];
      const g = d[i + 1];
      const b = d[i + 2];
      const minCh = Math.min(r, g, b);
      const maxCh = Math.max(r, g, b);
      // Softly feather near-white neutral backgrounds into transparent alpha
      if (minCh > 218 && maxCh - minCh < 32) {
        const whiteness = (minCh - 218) / (255 - 218);
        d[i + 3] = Math.round(d[i + 3] * Math.max(0, 1 - whiteness * 1.25));
      }
    }
    ctx.putImageData(imgData, 0, 0);
  }

  if (monochromeTint) {
    ctx.globalCompositeOperation = 'source-in';
    ctx.fillStyle = tintColor;
    ctx.fillRect(0, 0, w, h);
    ctx.globalCompositeOperation = 'source-over';
  }

  if (processedImageCache.size > 40) {
    processedImageCache.clear();
  }
  processedImageCache.set(key, c);
  return c;
}

export function hasActiveBranding(layer?: SurfaceBrandLayer | null): boolean {
  if (!layer || !layer.enabled) return false;
  return Boolean(
    layer.customImageDataUrl ||
      layer.brandId ||
      layer.brandName.trim().length > 0 ||
      layer.tagline.trim().length > 0,
  );
}

function getContrastStroke(hex: string): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return 'rgba(9, 9, 11, 0.55)';
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return lum < 0.42 ? 'rgba(248, 250, 252, 0.82)' : 'rgba(9, 9, 11, 0.62)';
}

/**
 * Draws a crisp, non-overlapping SurfaceBrandLayer (uploaded logo or 50 Open Brands glyph
 * + custom brand name + tagline) centered around (cx, cy) within nominal size boxSize.
 * Dynamically scales typography to fit inside boxSize and supports aspectX for spherical UVs.
 */
export function drawSurfaceBrandLayer(
  ctx: CanvasRenderingContext2D,
  layer: SurfaceBrandLayer,
  cx: number,
  cy: number,
  boxSize: number,
  onAsyncReady?: () => void,
  aspectX = 1,
): void {
  if (!hasActiveBranding(layer)) return;

  const brand = getOpenBrand(layer.brandId);
  const nameText = layer.brandName.trim();
  const tagText = layer.tagline.trim();
  const hasGraphic = Boolean(layer.customImageDataUrl || brand);
  const hasText = nameText.length > 0 || tagText.length > 0;

  ctx.save();
  ctx.translate(cx + layer.offsetX * boxSize * 1.15 * aspectX, cy + layer.offsetY * boxSize * 1.15);
  ctx.rotate((layer.rotationDeg * Math.PI) / 180);
  ctx.scale(layer.scale * aspectX, layer.scale);
  ctx.globalAlpha = Math.max(0.05, Math.min(1, layer.opacity));

  // Strict non-overlapping vertical layout zones inside [-0.48*boxSize .. +0.48*boxSize]
  const graphicCenterY = hasText ? -boxSize * 0.21 : 0;
  const graphicRadius = hasText ? boxSize * 0.19 : boxSize * 0.34;

  if (layer.customImageDataUrl) {
    const img = getOrLoadDataUrlImage(layer.customImageDataUrl, onAsyncReady);
    if (img) {
      const src = getProcessedLogoSource(
        layer.customImageDataUrl,
        img,
        layer.removeWhiteBg,
        layer.monochromeTint,
        layer.color,
      );
      const maxDim = graphicRadius * 2.0;
      const iw = img.naturalWidth || img.width || 1;
      const ih = img.naturalHeight || img.height || 1;
      const ratio = Math.min(maxDim / iw, maxDim / ih);
      const dw = iw * ratio;
      const dh = ih * ratio;
      ctx.drawImage(src, -dw / 2, graphicCenterY - dh / 2, dw, dh);
    }
  } else if (brand) {
    drawBrandGlyph(
      ctx,
      brand,
      0,
      graphicCenterY,
      graphicRadius,
      layer.monochromeTint ? layer.color : undefined,
    );
  }

  if (hasText) {
    const fontFamily = getFontFamilyCss(layer.fontStyle);
    const maxTextW = boxSize * 0.94;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = layer.color;
    ctx.strokeStyle = getContrastStroke(layer.color);
    ctx.lineJoin = 'round';

    const nameY = hasGraphic
      ? tagText
        ? boxSize * 0.13
        : boxSize * 0.19
      : tagText
        ? -boxSize * 0.08
        : 0;
    const tagY = hasGraphic ? boxSize * 0.295 : boxSize * 0.13;

    if (nameText) {
      const upperName = nameText.toUpperCase();
      let fontSize = Math.max(12, Math.round(boxSize * 0.155));
      ctx.font = `800 ${fontSize}px ${fontFamily}`;
      const measured = ctx.measureText(upperName).width;
      if (measured > maxTextW && measured > 0) {
        fontSize = Math.max(10, Math.floor(fontSize * (maxTextW / measured)));
        ctx.font = `800 ${fontSize}px ${fontFamily}`;
      }
      ctx.lineWidth = Math.max(2, fontSize * 0.11);
      ctx.strokeText(upperName, 0, nameY, maxTextW);
      ctx.fillText(upperName, 0, nameY, maxTextW);
    }

    if (tagText) {
      const upperTag = tagText.toUpperCase();
      let tagSize = Math.max(9, Math.round(boxSize * 0.068));
      ctx.font = `600 ${tagSize}px ${fontFamily}`;
      const measured = ctx.measureText(upperTag).width;
      if (measured > maxTextW && measured > 0) {
        tagSize = Math.max(8, Math.floor(tagSize * (maxTextW / measured)));
        ctx.font = `600 ${tagSize}px ${fontFamily}`;
      }
      ctx.lineWidth = Math.max(1.5, tagSize * 0.14);
      ctx.globalAlpha = Math.max(0.05, Math.min(1, layer.opacity * 0.9));
      ctx.strokeText(upperTag, 0, tagY, maxTextW);
      ctx.fillText(upperTag, 0, tagY, maxTextW);
    }
  }

  ctx.restore();
}

/**
 * Generates high-resolution albedo + micro-relief bump texture for any of the 10 Table Skins,
 * with live compositing of user-uploaded logos, 50 Open Brands, and custom typography.
 */
export function createTableTextures(
  skin: TableSkin,
  maxAnisotropy: number,
  customTable?: SurfaceBrandLayer | null,
): { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture } {
  const W = 1024;
  const H = 2048;
  const [canvas, ctx] = makeCanvas(W, H);
  const [bCanvas, bCtx] = makeCanvas(512, 1024);

  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = maxAnisotropy;

  const drawAlbedo = () => {
    // Base fill
    const grad = ctx.createLinearGradient(0, 0, W, H);
    grad.addColorStop(0, skin.surfaceColor);
    grad.addColorStop(0.5, skin.secondaryColor);
    grad.addColorStop(1, skin.surfaceColor);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    // Pattern-specific procedural texture grain
    if (skin.pattern === 'carbon-weave') {
      const step = 16;
      for (let y = 0; y < H; y += step) {
        for (let x = 0; x < W; x += step) {
          const alt = ((x + y) / step) % 2 === 0;
          ctx.fillStyle = alt ? 'rgba(255,255,255,0.045)' : 'rgba(0,0,0,0.12)';
          ctx.fillRect(x, y, step * 0.85, step * 0.45);
          ctx.fillStyle = alt ? 'rgba(0,0,0,0.1)' : 'rgba(255,255,255,0.035)';
          ctx.fillRect(x, y + step * 0.5, step * 0.85, step * 0.45);
        }
      }
    } else if (skin.pattern === 'wood-grain') {
      for (let i = 0; i < 240; i++) {
        const x = (i / 240) * W;
        ctx.strokeStyle = i % 3 === 0 ? 'rgba(28, 14, 4, 0.22)' : 'rgba(255, 224, 178, 0.06)';
        ctx.lineWidth = 2 + (i % 4);
        ctx.beginPath();
        ctx.moveTo(x, 0);
        for (let y = 0; y <= H; y += 128) {
          const wave = Math.sin(y * 0.004 + i * 0.37) * 8;
          ctx.lineTo(x + wave, y);
        }
        ctx.stroke();
      }
    } else if (skin.pattern === 'marble-vein') {
      for (let v = 0; v < 28; v++) {
        ctx.strokeStyle = v % 3 === 0 ? 'rgba(60, 65, 75, 0.18)' : 'rgba(130, 140, 155, 0.14)';
        ctx.lineWidth = 1.5 + (v % 5);
        ctx.beginPath();
        let mx = (v * 97) % W;
        let my = (v * 173) % H;
        ctx.moveTo(mx, my);
        for (let s = 0; s < 14; s++) {
          mx += Math.cos(v + s * 0.65) * 80;
          my += Math.sin(v * 0.7 + s * 0.5) * 90 + 45;
          ctx.lineTo(mx, my);
        }
        ctx.stroke();
      }
    } else if (skin.pattern === 'circuit-grid') {
      ctx.strokeStyle = 'rgba(34, 211, 238, 0.08)';
      ctx.lineWidth = 2;
      for (let x = 64; x < W; x += 64) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, H);
        ctx.stroke();
      }
      for (let y = 64; y < H; y += 64) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(W, y);
        ctx.stroke();
      }
    } else if (skin.pattern === 'slate-stone' || skin.pattern === 'clay-grain') {
      for (let i = 0; i < 9000; i++) {
        const px = (i * 733) % W;
        const py = (i * 1291) % H;
        ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.07)';
        ctx.fillRect(px, py, 3, 3);
      }
    } else {
      for (let i = 0; i < 4000; i++) {
        const px = (i * 499) % W;
        const py = (i * 977) % H;
        ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.018)' : 'rgba(0,0,0,0.024)';
        ctx.fillRect(px, py, 4, 4);
      }
    }

    // Regulation crisp outer border lines
    const border = 22;
    ctx.strokeStyle = skin.lineColor;
    ctx.lineWidth = border;
    ctx.strokeRect(border / 2, border / 2, W - border, H - border);

    // Doubles center service line
    ctx.fillStyle = skin.lineColor;
    ctx.fillRect(W / 2 - 4, border, 8, H - border * 2);

    // Subtle center net shadow cue line
    ctx.fillStyle = 'rgba(0, 0, 0, 0.24)';
    ctx.fillRect(border, H / 2 - 3, W - border * 2, 6);

    // Helper: cleanly knocks out the thin white center service line under center-aligned logos
    // so the white line never slashes through emblems or brand typography!
    const drawCenterLineMask = (mx: number, my: number, halfH: number) => {
      ctx.save();
      ctx.fillStyle = skin.secondaryColor;
      ctx.fillRect(mx - 10, my - halfH, 20, halfH * 2);
      ctx.restore();
    };

    // Custom Brand / Uploaded Logo compositing OR subtle default corner mark
    if (hasActiveBranding(customTable) && customTable) {
      const onReady = () => drawAlbedo();
      const placement = customTable.placement;

      if (placement === 'center-net') {
        drawCenterLineMask(W * 0.5, H * 0.5, 225 * customTable.scale);
        drawSurfaceBrandLayer(ctx, customTable, W * 0.5, H * 0.5, 480, onReady);
      } else if (placement === 'corner-stamps') {
        const corners: [number, number, number][] = [
          [W * 0.25, H * 0.86, 0],
          [W * 0.75, H * 0.86, 0],
          [W * 0.25, H * 0.14, Math.PI],
          [W * 0.75, H * 0.14, Math.PI],
        ];
        for (const [cx, cy, rot] of corners) {
          ctx.save();
          ctx.translate(cx, cy);
          ctx.rotate(rot);
          drawSurfaceBrandLayer(ctx, customTable, 0, 0, 210, onReady);
          ctx.restore();
        }
      } else if (placement === 'watermark') {
        const wmLayer: SurfaceBrandLayer = {
          ...customTable,
          opacity: Math.min(customTable.opacity, 0.34),
        };
        drawSurfaceBrandLayer(ctx, wmLayer, W * 0.5, H * 0.5, 760, onReady);
      } else {
        // Default: 'dual-halves' (ITTF dual-half tournament branding with clean center-line knockout)
        const halfMask = 175 * customTable.scale;
        drawCenterLineMask(W * 0.5, H * 0.75, halfMask);
        drawCenterLineMask(W * 0.5, H * 0.25, halfMask);
        drawSurfaceBrandLayer(ctx, customTable, W * 0.5, H * 0.75, 380, onReady);
        ctx.save();
        ctx.translate(W * 0.5, H * 0.25);
        ctx.rotate(Math.PI);
        drawSurfaceBrandLayer(ctx, customTable, 0, 0, 380, onReady);
        ctx.restore();
      }
    } else {
      ctx.fillStyle = skin.lineColor;
      ctx.globalAlpha = 0.22;
      ctx.font = '700 32px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('RALLY PRO 40+', W * 0.25, H - 56);
      ctx.save();
      ctx.translate(W * 0.75, 56);
      ctx.rotate(Math.PI);
      ctx.fillText('RALLY PRO 40+', 0, 0);
      ctx.restore();
      ctx.globalAlpha = 1;
    }

    map.needsUpdate = true;
  };

  drawAlbedo();

  // Neutral bump base
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, 512, 1024);
  if (skin.pattern === 'carbon-weave') {
    for (let y = 0; y < 1024; y += 8) {
      for (let x = 0; x < 512; x += 8) {
        bCtx.fillStyle = ((x + y) / 8) % 2 === 0 ? '#989898' : '#686868';
        bCtx.fillRect(x, y, 7, 4);
      }
    }
  } else if (skin.pattern === 'wood-grain') {
    for (let i = 0; i < 140; i++) {
      const x = (i / 140) * 512;
      bCtx.strokeStyle = i % 2 === 0 ? '#949494' : '#6d6d6d';
      bCtx.lineWidth = 2;
      bCtx.beginPath();
      bCtx.moveTo(x, 0);
      bCtx.lineTo(x + Math.sin(i) * 5, 1024);
      bCtx.stroke();
    }
  } else if (skin.pattern === 'slate-stone' || skin.pattern === 'clay-grain') {
    for (let i = 0; i < 4500; i++) {
      const px = (i * 733) % 512;
      const py = (i * 1291) % 1024;
      bCtx.fillStyle = i % 2 === 0 ? '#969696' : '#6c6c6c';
      bCtx.fillRect(px, py, 2, 2);
    }
  }

  const bumpMap = new THREE.CanvasTexture(bCanvas);
  bumpMap.anisotropy = maxAnisotropy;
  bumpMap.needsUpdate = true;

  return { map, bumpMap };
}

/**
 * Generates high-clarity equirectangular texture for any of the 10 Ping Pong Ball skins
 * with optional custom logo / 50 Open Brands stamp compositing (aspect-compensated for spheres!).
 */
export function createBallTexture(
  skin: BallSkin,
  maxAnisotropy: number,
  customBall?: SurfaceBrandLayer | null,
): THREE.CanvasTexture {
  const W = 512;
  const H = 256;
  const [canvas, ctx] = makeCanvas(W, H);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;

  const drawBall = () => {
    ctx.fillStyle = skin.primaryColor;
    ctx.fillRect(0, 0, W, H);

    const hasCustom = hasActiveBranding(customBall);

    switch (skin.pattern) {
      case 'classic-star': {
        ctx.strokeStyle = 'rgba(0,0,0,0.08)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(0, H / 2);
        ctx.lineTo(W, H / 2);
        ctx.stroke();

        if (!hasCustom) {
          ctx.fillStyle = skin.stampColor;
          ctx.globalAlpha = 0.78;
          ctx.font = 'bold 26px sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('★★★', W * 0.5, H * 0.47);
          ctx.font = '700 18px sans-serif';
          ctx.fillText('RALLY 40+', W * 0.5, H * 0.59);
          ctx.globalAlpha = 1;
        }
        break;
      }
      case 'dual-spin': {
        ctx.fillStyle = skin.secondaryColor;
        ctx.fillRect(0, 0, W / 2, H);
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(W / 2 - 4, 0, 8, H);
        ctx.fillRect(0, H / 2 - 2, W, 4);
        break;
      }
      case 'stripe-band': {
        ctx.fillStyle = skin.secondaryColor;
        ctx.fillRect(0, H * 0.36, W, H * 0.1);
        ctx.fillRect(0, H * 0.54, W, H * 0.1);
        if (!hasCustom) {
          ctx.fillStyle = skin.stampColor;
          ctx.font = '700 20px sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('PRO TOUR', W * 0.5, H * 0.52);
        }
        break;
      }
      case 'carbon-hex': {
        const s = 24;
        for (let y = 0; y < H; y += s) {
          for (let x = 0; x < W; x += s) {
            ctx.fillStyle = ((x + y) / s) % 2 === 0 ? '#18181b' : '#323238';
            ctx.fillRect(x, y, s - 2, s - 2);
          }
        }
        ctx.fillStyle = skin.secondaryColor;
        ctx.fillRect(0, H * 0.46, W, H * 0.08);
        ctx.fillRect(W * 0.48, 0, W * 0.04, H);
        break;
      }
      case 'metallic-gold': {
        const g = ctx.createLinearGradient(0, 0, 0, H);
        g.addColorStop(0, '#fef08a');
        g.addColorStop(0.5, skin.primaryColor);
        g.addColorStop(1, skin.secondaryColor);
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, W, H);
        if (!hasCustom) {
          ctx.fillStyle = skin.stampColor;
          ctx.font = '800 26px sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('★ CHAMP ★', W * 0.5, H * 0.53);
        }
        break;
      }
      case 'ember-ring': {
        ctx.fillStyle = skin.primaryColor;
        ctx.fillRect(0, 0, W, H);
        const rg = ctx.createLinearGradient(0, H * 0.4, 0, H * 0.6);
        rg.addColorStop(0, 'rgba(245, 158, 11, 0)');
        rg.addColorStop(0.5, skin.secondaryColor);
        rg.addColorStop(1, 'rgba(245, 158, 11, 0)');
        ctx.fillStyle = rg;
        ctx.fillRect(0, H * 0.38, W, H * 0.24);
        break;
      }
      case 'jade-swirl': {
        for (let i = 0; i < 24; i++) {
          ctx.strokeStyle = i % 2 === 0 ? skin.secondaryColor : '#ecfdf5';
          ctx.globalAlpha = 0.35;
          ctx.lineWidth = 8 + (i % 6) * 3;
          ctx.beginPath();
          for (let x = 0; x <= W; x += 16) {
            const y = ((i * 19 + Math.sin(x * 0.025 + i) * 34) % H + H) % H;
            if (x === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          }
          ctx.stroke();
        }
        ctx.globalAlpha = 1;
        break;
      }
      case 'pearl-blossom': {
        const g = ctx.createLinearGradient(0, 0, W, H);
        g.addColorStop(0, '#fdf2f8');
        g.addColorStop(0.5, skin.primaryColor);
        g.addColorStop(1, '#f9a8d4');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = skin.secondaryColor;
        ctx.fillRect(0, H * 0.47, W, H * 0.06);
        break;
      }
    }

    if (hasCustom && customBall) {
      const onReady = () => drawBall();
      // Equirectangular 2:1 sphere projection needs aspectX ~ 0.56 so logos stay circular!
      const ballAspect = 0.56;
      if (customBall.placement === 'dual-hemisphere') {
        drawSurfaceBrandLayer(ctx, customBall, W * 0.25, H * 0.5, 110, onReady, ballAspect);
        drawSurfaceBrandLayer(ctx, customBall, W * 0.75, H * 0.5, 110, onReady, ballAspect);
      } else if (customBall.placement === 'wrap-band') {
        ctx.fillStyle = customBall.color;
        ctx.globalAlpha = 0.16;
        ctx.fillRect(0, H * 0.34, W, H * 0.32);
        ctx.globalAlpha = 1;
        drawSurfaceBrandLayer(ctx, customBall, W * 0.17, H * 0.5, 86, onReady, ballAspect);
        drawSurfaceBrandLayer(ctx, customBall, W * 0.5, H * 0.5, 86, onReady, ballAspect);
        drawSurfaceBrandLayer(ctx, customBall, W * 0.83, H * 0.5, 86, onReady, ballAspect);
      } else {
        // 'equator-stamp'
        drawSurfaceBrandLayer(ctx, customBall, W * 0.5, H * 0.5, 126, onReady, ballAspect);
      }
    }

    tex.needsUpdate = true;
  };

  drawBall();
  return tex;
}

/**
 * Creates a crisp 512x512 paddle rubber sheet texture with optional custom uploaded logo
 * or open-source brand emblem positioned cleanly inside the oval blade safe area.
 */
export function createPaddleRubberTexture(
  baseColor: string,
  side: 'forehand' | 'backhand',
  maxAnisotropy: number,
  customPaddle?: SurfaceBrandLayer | null,
): THREE.CanvasTexture {
  const S = 512;
  const [canvas, ctx] = makeCanvas(S, S);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;

  const drawRubber = () => {
    // Rich rubber base with subtle studio top-light highlight so colors read vividly
    ctx.fillStyle = baseColor;
    ctx.fillRect(0, 0, S, S);

    const sheen = ctx.createRadialGradient(S * 0.46, S * 0.36, S * 0.04, S * 0.5, S * 0.5, S * 0.62);
    sheen.addColorStop(0, 'rgba(255,255,255,0.14)');
    sheen.addColorStop(0.55, 'rgba(255,255,255,0.02)');
    sheen.addColorStop(1, 'rgba(0,0,0,0.16)');
    ctx.fillStyle = sheen;
    ctx.fillRect(0, 0, S, S);

    // Subtle micro-pimple sheen grain
    ctx.fillStyle = 'rgba(255,255,255,0.04)';
    for (let y = 8; y < S; y += 16) {
      for (let x = 8; x < S; x += 16) {
        ctx.fillRect(x, y, 4, 4);
      }
    }

    // Authentic lower throat ITTF-style certification bar
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.fillRect(S * 0.24, S * 0.83, S * 0.52, S * 0.08);

    const active = hasActiveBranding(customPaddle);
    if (active && customPaddle) {
      const showOnThisSide =
        customPaddle.placement === 'both-sides' || side === 'forehand';

      if (showOnThisSide) {
        const onReady = () => drawRubber();
        if (customPaddle.placement === 'lower-badge') {
          // Positioned cleanly above the lower throat bar with zero overlap!
          drawSurfaceBrandLayer(ctx, customPaddle, S * 0.5, S * 0.67, 165, onReady);
        } else {
          // 'center-sweetspot' or 'both-sides' centered inside the rubber blade sweetspot
          drawSurfaceBrandLayer(ctx, customPaddle, S * 0.5, S * 0.43, 250, onReady);
        }
      }
    }

    tex.needsUpdate = true;
  };

  drawRubber();
  return tex;
}

/**
 * Creates pimpled table-tennis rubber micro-bump texture for realistic specular grazing highlights.
 */
export function createPaddleRubberBumpTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#787878';
  ctx.fillRect(0, 0, 256, 256);

  ctx.fillStyle = '#9c9c9c';
  for (let y = 4; y < 256; y += 8) {
    for (let x = 4; x < 256; x += 8) {
      ctx.beginPath();
      ctx.arc(x + ((y / 8) % 2) * 3, y, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 4);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Creates a woven nylon net alpha/pattern texture for the regulation net mesh.
 */
export function createNetMeshTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256, 64);
  ctx.clearRect(0, 0, 256, 64);

  ctx.strokeStyle = 'rgba(240, 240, 245, 0.85)';
  ctx.lineWidth = 1.6;
  for (let x = 0; x <= 256; x += 8) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 64);
    ctx.stroke();
  }
  for (let y = 0; y <= 64; y += 8) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(256, y);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(8, 1);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates a soft radial contact shadow texture for grounding table, ball, and props.
 */
export function createContactShadowTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(128, 128);
  const grad = ctx.createRadialGradient(64, 64, 4, 64, 64, 60);
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.65)');
  grad.addColorStop(0.5, 'rgba(0, 0, 0, 0.25)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);

  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates a full custom arena floor texture combining:
 * - Any of the 9 Flooring Material Presets (or Arena Native)
 * - Optional user-uploaded custom flooring image/photo tiled cleanly at `tileRepeat`
 * - Calibrated court boundary lines strictly inside the inner court box
 * - Non-overlapping court-apron floor logos that never bleed under perimeter barriers
 */
export function createCustomFloorTexture(
  arenaSkin: ArenaSkin,
  floorConfig: FloorCustomConfig,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const S = 2048;
  const [canvas, ctx] = makeCanvas(S, S);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;

  const preset =
    FLOOR_MATERIAL_PRESETS.find((p) => p.id === floorConfig.materialPreset) ??
    FLOOR_MATERIAL_PRESETS[0];

  const resolvedPattern =
    preset.pattern === 'default'
      ? arenaSkin.id === 'kyoto-dojo' || arenaSkin.id === 'beach-pavilion'
        ? 'wood'
        : arenaSkin.id === 'rooftop-skyline'
          ? 'concrete'
          : arenaSkin.id === 'olympic-arena'
            ? 'court'
            : 'concrete'
      : preset.pattern;

  const baseColor =
    floorConfig.useCustomColors
      ? floorConfig.baseColor
      : preset.id === 'arena-default'
        ? arenaSkin.floorColor
        : preset.baseColor;
  const accentColor =
    floorConfig.useCustomColors
      ? floorConfig.accentColor
      : preset.id === 'arena-default'
        ? arenaSkin.floorAccent
        : preset.accentColor;

  const tileRepeat = Math.max(1, Math.min(12, Math.round(floorConfig.tileRepeat)));

  const drawFloor = () => {
    const onReady = () => drawFloor();

    // 1. Base flooring material or custom uploaded flooring photo tiled across SxS
    if (floorConfig.customFloorTextureUrl) {
      const floorImg = getOrLoadDataUrlImage(floorConfig.customFloorTextureUrl, onReady);
      if (floorImg) {
        const cell = S / tileRepeat;
        for (let ty = 0; ty < tileRepeat; ty++) {
          for (let tx = 0; tx < tileRepeat; tx++) {
            ctx.drawImage(floorImg, tx * cell, ty * cell, cell, cell);
          }
        }
      } else {
        ctx.fillStyle = baseColor;
        ctx.fillRect(0, 0, S, S);
      }
    } else {
      // Build a single procedural 256x256 tile then stamp it tileRepeat x tileRepeat
      const T = 256;
      const [tCanvas, tCtx] = makeCanvas(T, T);
      tCtx.fillStyle = baseColor;
      tCtx.fillRect(0, 0, T, T);

      if (resolvedPattern === 'wood') {
        const plankW = 32;
        for (let x = 0; x < T; x += plankW) {
          tCtx.fillStyle = (x / plankW) % 2 === 0 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.07)';
          tCtx.fillRect(x, 0, plankW - 2, T);
          tCtx.fillStyle = accentColor;
          tCtx.fillRect(x + plankW - 2, 0, 2, T);
        }
        for (let i = 0; i < 40; i++) {
          tCtx.strokeStyle = 'rgba(0,0,0,0.09)';
          tCtx.lineWidth = 1.5;
          tCtx.beginPath();
          tCtx.moveTo((i * 11) % T, 0);
          tCtx.lineTo((i * 11 + 6) % T, T);
          tCtx.stroke();
        }
      } else if (resolvedPattern === 'herringbone') {
        const step = 32;
        for (let y = -step; y < T + step; y += step) {
          for (let x = -step; x < T + step; x += step) {
            const alt = (((x + y) / step) % 2 + 2) % 2 === 0;
            tCtx.save();
            tCtx.translate(x, y);
            tCtx.rotate(alt ? Math.PI / 4 : -Math.PI / 4);
            tCtx.fillStyle = alt ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.12)';
            tCtx.fillRect(-step * 0.7, -step * 0.25, step * 1.4, step * 0.5);
            tCtx.strokeStyle = accentColor;
            tCtx.lineWidth = 2;
            tCtx.strokeRect(-step * 0.7, -step * 0.25, step * 1.4, step * 0.5);
            tCtx.restore();
          }
        }
      } else if (resolvedPattern === 'checker') {
        const half = T / 2;
        tCtx.fillStyle = accentColor;
        tCtx.fillRect(0, 0, half, half);
        tCtx.fillRect(half, half, half, half);
        tCtx.strokeStyle = 'rgba(255,255,255,0.06)';
        tCtx.lineWidth = 2;
        tCtx.strokeRect(1, 1, T - 2, T - 2);
      } else if (resolvedPattern === 'tatami') {
        for (let y = 0; y < T; y += 6) {
          tCtx.fillStyle = y % 12 === 0 ? 'rgba(255,255,255,0.045)' : 'rgba(0,0,0,0.06)';
          tCtx.fillRect(0, y, T, 3);
        }
        tCtx.strokeStyle = accentColor;
        tCtx.lineWidth = 10;
        tCtx.strokeRect(5, 5, T - 10, T - 10);
      } else if (resolvedPattern === 'carbon') {
        const s = 16;
        for (let y = 0; y < T; y += s) {
          for (let x = 0; x < T; x += s) {
            tCtx.fillStyle = ((x + y) / s) % 2 === 0 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.18)';
            tCtx.fillRect(x, y, s - 1, s / 2);
          }
        }
        tCtx.strokeStyle = accentColor;
        tCtx.globalAlpha = 0.22;
        tCtx.lineWidth = 2;
        tCtx.strokeRect(1, 1, T - 2, T - 2);
        tCtx.globalAlpha = 1;
      } else if (resolvedPattern === 'clay') {
        for (let i = 0; i < 2400; i++) {
          const px = (i * 317) % T;
          const py = (i * 613) % T;
          tCtx.fillStyle = i % 2 === 0 ? 'rgba(255,210,180,0.05)' : 'rgba(40,12,0,0.09)';
          tCtx.fillRect(px, py, 3, 3);
        }
      } else if (resolvedPattern === 'court') {
        for (let i = 0; i < 1800; i++) {
          const px = (i * 317) % T;
          const py = (i * 613) % T;
          tCtx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.028)' : 'rgba(0,0,0,0.045)';
          tCtx.fillRect(px, py, 2, 2);
        }
      } else {
        // Concrete / architectural stone
        for (let i = 0; i < 2200; i++) {
          const px = (i * 421) % T;
          const py = (i * 809) % T;
          tCtx.fillStyle = i % 3 === 0 ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.06)';
          tCtx.fillRect(px, py, 4, 3);
        }
        tCtx.strokeStyle = accentColor;
        tCtx.globalAlpha = 0.3;
        tCtx.lineWidth = 2;
        tCtx.strokeRect(1, 1, T - 2, T - 2);
        tCtx.globalAlpha = 1;
      }

      const cell = S / tileRepeat;
      for (let ty = 0; ty < tileRepeat; ty++) {
        for (let tx = 0; tx < tileRepeat; tx++) {
          ctx.drawImage(tCanvas, tx * cell, ty * cell, cell, cell);
        }
      }
    }

    // 2. Crisp tournament court perimeter lines calibrated strictly inside the inner court box
    if (floorConfig.showCourtLines) {
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.32)';
      ctx.lineWidth = 7;
      ctx.strokeRect(S * 0.37, S * 0.33, S * 0.26, S * 0.34);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(S * 0.37, S * 0.5);
      ctx.lineTo(S * 0.63, S * 0.5);
      ctx.stroke();
      ctx.restore();
    }

    // 3. HD Floor Logo / Brand Decal compositing strictly inside open court aprons (zero umpire desk or barrier clipping!)
    if (hasActiveBranding(floorConfig)) {
      if (floorConfig.placement === 'four-corners') {
        const pts: [number, number][] = [
          [S * 0.405, S * 0.39],
          [S * 0.595, S * 0.39],
          [S * 0.405, S * 0.61],
          [S * 0.595, S * 0.61],
        ];
        for (const [px, py] of pts) {
          drawSurfaceBrandLayer(ctx, floorConfig, px, py, S * 0.072, onReady);
        }
      } else if (floorConfig.placement === 'tiled-pattern') {
        for (let gy = 0; gy < 5; gy++) {
          for (let gx = 0; gx < 5; gx++) {
            drawSurfaceBrandLayer(
              ctx,
              floorConfig,
              S * (0.2 + gx * 0.15),
              S * (0.2 + gy * 0.15),
              S * 0.068,
              onReady,
            );
          }
        }
      } else if (floorConfig.placement === 'under-table') {
        drawSurfaceBrandLayer(ctx, floorConfig, S * 0.5, S * 0.5, S * 0.145, onReady);
      } else {
        // 'center-court': crisp baseline court decals + open right-sideline decal (leaving left umpire desk clear)
        drawSurfaceBrandLayer(ctx, floorConfig, S * 0.5, S * 0.606, S * 0.092, onReady);
        ctx.save();
        ctx.translate(S * 0.5, S * 0.394);
        ctx.rotate(Math.PI);
        drawSurfaceBrandLayer(ctx, floorConfig, 0, 0, S * 0.092, onReady);
        ctx.restore();

        // Open right-sideline apron logo (opposite the umpire table)
        ctx.save();
        ctx.translate(S * 0.588, S * 0.5);
        ctx.rotate(-Math.PI / 2);
        drawSurfaceBrandLayer(ctx, floorConfig, 0, 0, S * 0.076, onReady);
        ctx.restore();
      }
    }

    tex.needsUpdate = true;
  };

  drawFloor();
  return tex;
}

/**
 * Generates a high-contrast stadium perimeter sponsor barrier texture showcasing
 * any of the 50 free-license open brands or custom sponsor headline with strict
 * non-overlapping bay widths and auto-fit text clamping.
 */
export function createSponsorBannerTexture(
  brandId: string | null,
  customText: string,
  accentHex: string,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const W = 1024;
  const H = 160;
  const [canvas, ctx] = makeCanvas(W, H);

  const brand = getOpenBrand(brandId);
  ctx.fillStyle = brand ? brand.bgColor : '#0f172a';
  ctx.fillRect(0, 0, W, H);

  // Top & bottom crisp broadcast border strips
  ctx.fillStyle = brand ? brand.primaryColor : accentHex;
  ctx.fillRect(0, 0, W, 10);
  ctx.fillRect(0, H - 8, W, 8);

  const label = (customText.trim() || brand?.name || 'RALLY PRO OPEN').toUpperCase();
  const sub = (brand?.license || 'OPEN CHAMPIONSHIP SERIES').toUpperCase();

  // Repeat 2 well-spaced sponsor bays across the barrier width with clean gutters
  const maxTextW = 300;
  for (const bx of [W * 0.25, W * 0.75]) {
    const hasEmblem = Boolean(brand);
    if (brand) {
      drawBrandGlyph(ctx, brand, bx - 178, H * 0.52, 36);
    }

    const textX = hasEmblem ? bx - 122 : bx;
    ctx.textAlign = hasEmblem ? 'left' : 'center';
    ctx.textBaseline = 'middle';

    ctx.fillStyle = '#f8fafc';
    ctx.font = '800 40px "Barlow Condensed", sans-serif';
    ctx.fillText(label.slice(0, 22), textX, H * 0.43, maxTextW);

    ctx.fillStyle = brand ? brand.accentColor : accentHex;
    ctx.font = '600 17px "JetBrains Mono", monospace';
    ctx.fillText(sub.slice(0, 28), textX, H * 0.73, maxTextW);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.repeat.set(2, 1);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}
