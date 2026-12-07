import * as THREE from 'three';

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  repeatX: number,
  repeatY: number,
  maxAniso: number
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = Math.min(8, maxAniso);
  tex.needsUpdate = true;
  return tex;
}

export interface ProceduralTextureSet {
  icyTrack: THREE.CanvasTexture;
  waterSlide: THREE.CanvasTexture;
  snowyTrail: THREE.CanvasTexture;
  canyonTrail: THREE.CanvasTexture;
  skylineTrack: THREE.CanvasTexture;
  rampStripes: THREE.CanvasTexture;
  barrierStripes: THREE.CanvasTexture;
  finishRibbon: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  particleGlow: THREE.CanvasTexture;
  dispose: () => void;
}

export function createProceduralTextures(maxAniso: number): ProceduralTextureSet {
  // 1. Icy City Canal Track
  const [icyC, icyCtx] = makeCanvas(512, 512);
  const icyGrad = icyCtx.createLinearGradient(0, 0, 512, 0);
  icyGrad.addColorStop(0, '#7dd3fc');
  icyGrad.addColorStop(0.18, '#bae6fd');
  icyGrad.addColorStop(0.5, '#e0f2fe');
  icyGrad.addColorStop(0.82, '#bae6fd');
  icyGrad.addColorStop(1, '#7dd3fc');
  icyCtx.fillStyle = icyGrad;
  icyCtx.fillRect(0, 0, 512, 512);

  // Subtle carved ice streaks & lane guides
  icyCtx.strokeStyle = 'rgba(255,255,255,0.55)';
  icyCtx.lineWidth = 4;
  for (let i = 0; i < 16; i++) {
    const x = 40 + ((i * 97) % 432);
    const y = (i * 64) % 512;
    icyCtx.beginPath();
    icyCtx.moveTo(x, y);
    icyCtx.lineTo(x + (i % 2 === 0 ? 6 : -6), y + 90);
    icyCtx.stroke();
  }
  // Lane divider dashed lines at 1/3 and 2/3
  icyCtx.fillStyle = 'rgba(255, 255, 255, 0.45)';
  for (let y = 0; y < 512; y += 64) {
    icyCtx.fillRect(168, y + 8, 6, 34);
    icyCtx.fillRect(338, y + 8, 6, 34);
  }
  const icyTrack = finalizeTexture(icyC, 1, 2, maxAniso);

  // 2. Water Slide Chute
  const [waterC, waterCtx] = makeCanvas(512, 512);
  const waterGrad = waterCtx.createLinearGradient(0, 0, 512, 0);
  waterGrad.addColorStop(0, '#0284c7');
  waterGrad.addColorStop(0.25, '#38bdf8');
  waterGrad.addColorStop(0.5, '#7dd3fc');
  waterGrad.addColorStop(0.75, '#38bdf8');
  waterGrad.addColorStop(1, '#0284c7');
  waterCtx.fillStyle = waterGrad;
  waterCtx.fillRect(0, 0, 512, 512);
  waterCtx.strokeStyle = 'rgba(255,255,255,0.48)';
  waterCtx.lineWidth = 5;
  for (let i = 0; i < 24; i++) {
    const x = (i * 73) % 512;
    const y = (i * 41) % 512;
    waterCtx.beginPath();
    waterCtx.moveTo(x, y);
    waterCtx.quadraticCurveTo(x + 10, y + 55, x - 4, y + 110);
    waterCtx.stroke();
  }
  const waterSlide = finalizeTexture(waterC, 1, 2, maxAniso);

  // 3. Snowy Village Trail
  const [snowC, snowCtx] = makeCanvas(512, 512);
  snowCtx.fillStyle = '#f1f5f9';
  snowCtx.fillRect(0, 0, 512, 512);
  snowCtx.fillStyle = '#dbeafe';
  snowCtx.fillRect(60, 0, 392, 512);
  snowCtx.fillStyle = 'rgba(255,255,255,0.7)';
  for (let i = 0; i < 40; i++) {
    snowCtx.beginPath();
    snowCtx.arc((i * 89) % 512, (i * 53) % 512, 6 + (i % 7), 0, Math.PI * 2);
    snowCtx.fill();
  }
  snowCtx.fillStyle = 'rgba(148, 163, 184, 0.25)';
  for (let y = 0; y < 512; y += 64) {
    snowCtx.fillRect(168, y + 10, 5, 30);
    snowCtx.fillRect(338, y + 10, 5, 30);
  }
  const snowyTrail = finalizeTexture(snowC, 1, 2, maxAniso);

  // 4. Sandstone Canyon Frost Trail
  const [canC, canCtx] = makeCanvas(512, 512);
  canCtx.fillStyle = '#d97706';
  canCtx.fillRect(0, 0, 512, 512);
  canCtx.fillStyle = '#e0f2fe';
  canCtx.fillRect(48, 0, 416, 512);
  canCtx.fillStyle = '#bae6fd';
  canCtx.fillRect(140, 0, 232, 512);
  canCtx.fillStyle = 'rgba(255,255,255,0.45)';
  for (let y = 0; y < 512; y += 64) {
    canCtx.fillRect(168, y + 10, 5, 30);
    canCtx.fillRect(338, y + 10, 5, 30);
  }
  const canyonTrail = finalizeTexture(canC, 1, 2, maxAniso);

  // 5. Elevated Skyline Track
  const [skyC, skyCtx] = makeCanvas(512, 512);
  skyCtx.fillStyle = '#1e293b';
  skyCtx.fillRect(0, 0, 512, 512);
  skyCtx.fillStyle = '#38bdf8';
  skyCtx.fillRect(28, 0, 456, 512);
  skyCtx.fillStyle = '#7dd3fc';
  skyCtx.fillRect(48, 0, 416, 512);
  skyCtx.fillStyle = 'rgba(255,255,255,0.65)';
  for (let y = 0; y < 512; y += 64) {
    skyCtx.fillRect(168, y + 8, 6, 36);
    skyCtx.fillRect(338, y + 8, 6, 36);
  }
  const skylineTrack = finalizeTexture(skyC, 1, 2, maxAniso);

  // 6. Yellow Chevron Jump Ramp
  const [rampC, rampCtx] = makeCanvas(256, 256);
  rampCtx.fillStyle = '#facc15';
  rampCtx.fillRect(0, 0, 256, 256);
  rampCtx.fillStyle = '#1e293b';
  for (let y = 0; y < 256; y += 64) {
    rampCtx.beginPath();
    rampCtx.moveTo(24, y + 48);
    rampCtx.lineTo(128, y + 14);
    rampCtx.lineTo(232, y + 48);
    rampCtx.lineTo(212, y + 58);
    rampCtx.lineTo(128, y + 28);
    rampCtx.lineTo(44, y + 58);
    rampCtx.closePath();
    rampCtx.fill();
  }
  const rampStripes = finalizeTexture(rampC, 1, 1, maxAniso);

  // 7. Warning Barrier Stripes
  const [barC, barCtx] = makeCanvas(256, 128);
  barCtx.fillStyle = '#f59e0b';
  barCtx.fillRect(0, 0, 256, 128);
  barCtx.fillStyle = '#1e293b';
  for (let x = -128; x < 384; x += 48) {
    barCtx.beginPath();
    barCtx.moveTo(x, 0);
    barCtx.lineTo(x + 24, 0);
    barCtx.lineTo(x + 88, 128);
    barCtx.lineTo(x + 64, 128);
    barCtx.closePath();
    barCtx.fill();
  }
  const barrierStripes = finalizeTexture(barC, 2, 1, maxAniso);

  // 8. Checkered Finish Ribbon
  const [finC, finCtx] = makeCanvas(256, 64);
  const sq = 32;
  for (let y = 0; y < 64; y += sq) {
    for (let x = 0; x < 256; x += sq) {
      finCtx.fillStyle = ((x / sq + y / sq) % 2 === 0) ? '#0f172a' : '#ffffff';
      finCtx.fillRect(x, y, sq, sq);
    }
  }
  const finishRibbon = finalizeTexture(finC, 3, 1, maxAniso);

  // 9. Soft Contact Shadow
  const [shadC, shadCtx] = makeCanvas(128, 128);
  const sGrad = shadCtx.createRadialGradient(64, 64, 8, 64, 64, 60);
  sGrad.addColorStop(0, 'rgba(15, 23, 42, 0.55)');
  sGrad.addColorStop(0.6, 'rgba(15, 23, 42, 0.22)');
  sGrad.addColorStop(1, 'rgba(15, 23, 42, 0)');
  shadCtx.fillStyle = sGrad;
  shadCtx.fillRect(0, 0, 128, 128);
  const contactShadow = new THREE.CanvasTexture(shadC);
  contactShadow.colorSpace = THREE.SRGBColorSpace;

  // 10. Soft Particle Glow
  const [partC, partCtx] = makeCanvas(64, 64);
  const pGrad = partCtx.createRadialGradient(32, 32, 2, 32, 32, 30);
  pGrad.addColorStop(0, 'rgba(255, 255, 255, 1)');
  pGrad.addColorStop(0.45, 'rgba(224, 242, 254, 0.8)');
  pGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
  partCtx.fillStyle = pGrad;
  partCtx.fillRect(0, 0, 64, 64);
  const particleGlow = new THREE.CanvasTexture(partC);
  particleGlow.colorSpace = THREE.SRGBColorSpace;

  return {
    icyTrack,
    waterSlide,
    snowyTrail,
    canyonTrail,
    skylineTrack,
    rampStripes,
    barrierStripes,
    finishRibbon,
    contactShadow,
    particleGlow,
    dispose: () => {
      icyTrack.dispose();
      waterSlide.dispose();
      snowyTrail.dispose();
      canyonTrail.dispose();
      skylineTrack.dispose();
      rampStripes.dispose();
      barrierStripes.dispose();
      finishRibbon.dispose();
      contactShadow.dispose();
      particleGlow.dispose();
    },
  };
}
