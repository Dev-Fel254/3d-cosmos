/**
 * Cosmos 3D — Procedural High-Resolution Planet, Ring & Glow Textures
 * Zero external image dependencies — works offline & on file:// without CORS.
 */

window.COSMOS_TEXTURES = (function () {
  function seededRandom(seed) {
    let s = seed % 2147483647;
    if (s <= 0) s += 2147483646;
    return function () {
      s = (s * 16807) % 2147483647;
      return (s - 1) / 2147483646;
    };
  }

  function createGlowTexture(innerColor, midColor, outerColor = 'rgba(0,0,0,0)') {
    const size = 256;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    const grad = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    grad.addColorStop(0, innerColor);
    grad.addColorStop(0.28, midColor);
    grad.addColorStop(0.65, outerColor);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
    const tex = new THREE.CanvasTexture(canvas);
    tex.needsUpdate = true;
    return tex;
  }

  function createPlanetTexture(id) {
    const w = 512;
    const h = 256;
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    const rand = seededRandom(id.split('').reduce((a, c) => a + c.charCodeAt(0) * 31, 7));

    if (id === 'sun') {
      const grad = ctx.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, '#ff8a1f');
      grad.addColorStop(0.5, '#ffcf48');
      grad.addColorStop(1, '#ff7714');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 1200; i++) {
        const x = rand() * w;
        const y = rand() * h;
        const r = 2 + rand() * 14;
        ctx.fillStyle = rand() > 0.4 ? 'rgba(255,245,180,0.22)' : 'rgba(215,70,10,0.20)';
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (id === 'earth') {
      const ocean = ctx.createLinearGradient(0, 0, 0, h);
      ocean.addColorStop(0, '#133e7c');
      ocean.addColorStop(0.5, '#1a5bb8');
      ocean.addColorStop(1, '#10366c');
      ctx.fillStyle = ocean;
      ctx.fillRect(0, 0, w, h);

      // Stylized continents
      for (let i = 0; i < 42; i++) {
        const cx = rand() * w;
        const cy = 28 + rand() * (h - 56);
        const rx = 14 + rand() * 44;
        const ry = 10 + rand() * 26;
        ctx.fillStyle = rand() > 0.25 ? '#2f8a57' : '#9c8b5c';
        ctx.beginPath();
        ctx.ellipse(cx, cy, rx, ry, rand() * Math.PI, 0, Math.PI * 2);
        ctx.fill();
      }
      // Polar ice caps
      ctx.fillStyle = 'rgba(240, 248, 255, 0.9)';
      ctx.fillRect(0, 0, w, 16);
      ctx.fillRect(0, h - 16, w, 16);
      // Swirling cloud wisps
      for (let i = 0; i < 160; i++) {
        ctx.fillStyle = 'rgba(255,255,255,0.26)';
        ctx.beginPath();
        ctx.ellipse(rand() * w, rand() * h, 10 + rand() * 35, 2 + rand() * 5, (rand() - 0.5) * 0.4, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (id === 'mars') {
      const g = ctx.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, '#c25b37');
      g.addColorStop(0.5, '#d66d43');
      g.addColorStop(1, '#a94828');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 140; i++) {
        ctx.fillStyle = rand() > 0.5 ? 'rgba(90,32,18,0.25)' : 'rgba(240,145,95,0.22)';
        ctx.beginPath();
        ctx.ellipse(rand() * w, rand() * h, 6 + rand() * 30, 3 + rand() * 14, rand() * Math.PI, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = 'rgba(248,242,238,0.85)';
      ctx.fillRect(0, 0, w, 10);
      ctx.fillRect(0, h - 9, w, 9);
    } else if (id === 'jupiter') {
      const bands = [
        '#c89b72', '#e8d4b7', '#b8764c', '#efe2ce', '#c9885b',
        '#d9c1a3', '#a65d3b', '#e6d3ba', '#c88c62', '#dec7ab'
      ];
      const bh = h / bands.length;
      bands.forEach((col, idx) => {
        ctx.fillStyle = col;
        ctx.fillRect(0, idx * bh, w, bh + 1);
      });
      // Atmospheric turbulence streaks
      for (let i = 0; i < 240; i++) {
        ctx.fillStyle = rand() > 0.5 ? 'rgba(255,245,230,0.16)' : 'rgba(120,58,28,0.18)';
        ctx.fillRect(rand() * w, rand() * h, 20 + rand() * 90, 2 + rand() * 4);
      }
      // Great Red Spot
      ctx.fillStyle = 'rgba(196, 74, 42, 0.9)';
      ctx.beginPath();
      ctx.ellipse(w * 0.62, h * 0.63, 26, 15, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(245, 205, 175, 0.65)';
      ctx.lineWidth = 2;
      ctx.stroke();
    } else if (id === 'saturn') {
      const bands = ['#c9b180', '#e5d4a6', '#d4be8e', '#eddcb2', '#c7ae7a', '#dfd0a4', '#bfa673'];
      const bh = h / bands.length;
      bands.forEach((col, idx) => {
        ctx.fillStyle = col;
        ctx.fillRect(0, idx * bh, w, bh + 1);
      });
      for (let i = 0; i < 120; i++) {
        ctx.fillStyle = 'rgba(255,248,225,0.12)';
        ctx.fillRect(rand() * w, rand() * h, 30 + rand() * 100, 2 + rand() * 3);
      }
    } else if (id === 'venus') {
      const g = ctx.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, '#c79753');
      g.addColorStop(0.5, '#e8c486');
      g.addColorStop(1, '#ba8847');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 160; i++) {
        ctx.fillStyle = rand() > 0.5 ? 'rgba(255,238,195,0.2)' : 'rgba(155,102,42,0.15)';
        ctx.beginPath();
        ctx.ellipse(rand() * w, rand() * h, 24 + rand() * 70, 4 + rand() * 10, (rand() - 0.5) * 0.25, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (id === 'uranus') {
      const g = ctx.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, '#69cbd4');
      g.addColorStop(0.5, '#92ebf0');
      g.addColorStop(1, '#58b8c2');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    } else if (id === 'neptune') {
      const g = ctx.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, '#274bdb');
      g.addColorStop(0.5, '#4171ff');
      g.addColorStop(1, '#213eb8');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 90; i++) {
        ctx.fillStyle = 'rgba(170,210,255,0.18)';
        ctx.fillRect(rand() * w, rand() * h, 20 + rand() * 70, 2 + rand() * 3);
      }
      ctx.fillStyle = 'rgba(16, 32, 110, 0.65)';
      ctx.beginPath();
      ctx.ellipse(w * 0.4, h * 0.58, 22, 12, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (id === 'pluto') {
      ctx.fillStyle = '#c49d84';
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 90; i++) {
        ctx.fillStyle = rand() > 0.5 ? 'rgba(110,72,56,0.35)' : 'rgba(225,202,186,0.28)';
        ctx.beginPath();
        ctx.ellipse(rand() * w, rand() * h, 10 + rand() * 32, 8 + rand() * 20, rand() * Math.PI, 0, Math.PI * 2);
        ctx.fill();
      }
      // Tombaugh Regio ("Heart" bright nitrogen plain)
      ctx.fillStyle = 'rgba(244, 234, 224, 0.85)';
      ctx.beginPath();
      ctx.ellipse(w * 0.5, h * 0.52, 42, 30, -0.2, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Mercury, Ceres, Moon, rocky moons
      const base = id === 'io' ? '#ebd067' : id === 'europa' ? '#c8d6e3' : id === 'titan' ? '#dc9f4c' : '#9c9891';
      ctx.fillStyle = base;
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 220; i++) {
        const x = rand() * w;
        const y = rand() * h;
        const r = 2 + rand() * 14;
        ctx.fillStyle = rand() > 0.5 ? 'rgba(40,36,32,0.22)' : 'rgba(255,255,255,0.16)';
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      }
      if (id === 'europa') {
        ctx.strokeStyle = 'rgba(145, 92, 68, 0.55)';
        ctx.lineWidth = 1.5;
        for (let i = 0; i < 36; i++) {
          ctx.beginPath();
          ctx.moveTo(rand() * w, rand() * h);
          ctx.lineTo(rand() * w, rand() * h);
          ctx.stroke();
        }
      }
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.needsUpdate = true;
    return tex;
  }

  function createSaturnRingTexture() {
    const w = 512;
    const h = 32;
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    const grad = ctx.createLinearGradient(0, 0, w, 0);
    grad.addColorStop(0.00, 'rgba(200,180,145,0.0)');
    grad.addColorStop(0.10, 'rgba(185,165,130,0.25)');
    grad.addColorStop(0.24, 'rgba(225,205,168,0.85)');
    grad.addColorStop(0.48, 'rgba(240,224,190,0.92)');
    // Cassini Division
    grad.addColorStop(0.55, 'rgba(40,35,28,0.12)');
    grad.addColorStop(0.61, 'rgba(40,35,28,0.15)');
    grad.addColorStop(0.64, 'rgba(215,196,160,0.75)');
    grad.addColorStop(0.86, 'rgba(195,175,142,0.60)');
    grad.addColorStop(0.95, 'rgba(180,165,135,0.18)');
    grad.addColorStop(1.00, 'rgba(180,165,135,0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    const tex = new THREE.CanvasTexture(canvas);
    tex.needsUpdate = true;
    return tex;
  }

  function hexToRgba(hex, alpha) {
    const c = new THREE.Color(hex);
    return `rgba(${Math.round(c.r * 255)}, ${Math.round(c.g * 255)}, ${Math.round(c.b * 255)}, ${alpha})`;
  }

  function createNebulaTexture(id, primaryHex, secondaryHex, kind) {
    const size = 256;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    const rand = seededRandom(id.split('').reduce((a, c) => a + c.charCodeAt(0) * 19, 13));

    const cx = size / 2;
    const cy = size / 2;

    // Soft outer halo
    const baseGrad = ctx.createRadialGradient(cx, cy, 4, cx, cy, size * 0.48);
    baseGrad.addColorStop(0, hexToRgba(primaryHex, 0.42));
    baseGrad.addColorStop(0.45, hexToRgba(secondaryHex || primaryHex, 0.22));
    baseGrad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = baseGrad;
    ctx.fillRect(0, 0, size, size);

    if (kind === 'remnant') {
      // Filamentary supernova shockwave tendrils + pulsar core
      for (let i = 0; i < 42; i++) {
        const ang = (i / 42) * Math.PI * 2 + (rand() - 0.5) * 0.2;
        const len = 34 + rand() * 72;
        ctx.strokeStyle = rand() > 0.45 ? hexToRgba(primaryHex, 0.32) : hexToRgba(secondaryHex || '#38bdf8', 0.28);
        ctx.lineWidth = 1.2 + rand() * 2.5;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(ang) * 8, cy + Math.sin(ang) * 8);
        ctx.quadraticCurveTo(
          cx + Math.cos(ang + 0.3) * (len * 0.6),
          cy + Math.sin(ang + 0.3) * (len * 0.6),
          cx + Math.cos(ang) * len,
          cy + Math.sin(ang) * len
        );
        ctx.stroke();
      }
      const core = ctx.createRadialGradient(cx, cy, 0, cx, cy, 26);
      core.addColorStop(0, 'rgba(255,255,255,0.95)');
      core.addColorStop(0.3, hexToRgba(secondaryHex || '#38bdf8', 0.65));
      core.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = core;
      ctx.fillRect(cx - 28, cy - 28, 56, 56);
    } else {
      // Multi-lobed glowing ionized gas clouds
      for (let i = 0; i < 34; i++) {
        const rx = cx + (rand() - 0.5) * 115;
        const ry = cy + (rand() - 0.5) * 115;
        const rad = 18 + rand() * 44;
        const g = ctx.createRadialGradient(rx, ry, 0, rx, ry, rad);
        const col = rand() > 0.45 ? primaryHex : (secondaryHex || primaryHex);
        g.addColorStop(0, hexToRgba(col, 0.24));
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(rx, ry, rad, 0, Math.PI * 2);
        ctx.fill();
      }
      // Sparkling young OB stars embedded inside nebula
      for (let i = 0; i < 24; i++) {
        const sx = cx + (rand() - 0.5) * 120;
        const sy = cy + (rand() - 0.5) * 120;
        ctx.fillStyle = 'rgba(255,255,255,0.85)';
        ctx.beginPath();
        ctx.arc(sx, sy, 0.8 + rand() * 1.4, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.needsUpdate = true;
    return tex;
  }

  function createGalaxyTexture(id, coreHex, armHex, kind) {
    const size = 256;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    const rand = seededRandom(id.split('').reduce((a, c) => a + c.charCodeAt(0) * 29, 5));
    const cx = size / 2;
    const cy = size / 2;

    if (kind === 'galaxy_edge') {
      // Edge-on Sombrero style: luminous halo + dark dust lane
      const halo = ctx.createRadialGradient(cx, cy, 2, cx, cy, 95);
      halo.addColorStop(0, 'rgba(255,248,220,0.95)');
      halo.addColorStop(0.28, hexToRgba(coreHex, 0.55));
      halo.addColorStop(0.75, hexToRgba(armHex, 0.12));
      halo.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = halo;
      ctx.fillRect(0, 0, size, size);

      ctx.fillStyle = 'rgba(255,236,185,0.65)';
      ctx.beginPath();
      ctx.ellipse(cx, cy, 114, 14, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = 'rgba(12,14,22,0.82)';
      ctx.beginPath();
      ctx.ellipse(cx, cy + 2, 110, 4.5, 0, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Logarithmic spiral arms
      for (let arm = 0; arm < 2; arm++) {
        const armOffset = arm * Math.PI;
        for (let i = 0; i < 180; i++) {
          const t = i / 180;
          const ang = armOffset + t * Math.PI * 2.6;
          const r = 8 + t * 102;
          const px = cx + Math.cos(ang) * r + (rand() - 0.5) * 14;
          const py = cy + Math.sin(ang) * r + (rand() - 0.5) * 14;
          const rad = 6 + (1 - t) * 16;
          const g = ctx.createRadialGradient(px, py, 0, px, py, rad);
          g.addColorStop(0, hexToRgba(t < 0.28 ? coreHex : armHex, 0.18 * (1 - t * 0.5)));
          g.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(px, py, rad, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      const bulge = ctx.createRadialGradient(cx, cy, 0, cx, cy, 42);
      bulge.addColorStop(0, 'rgba(255,250,235,0.98)');
      bulge.addColorStop(0.35, hexToRgba(coreHex, 0.7));
      bulge.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = bulge;
      ctx.fillRect(cx - 44, cy - 44, 88, 88);
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.needsUpdate = true;
    return tex;
  }

  return {
    createGlowTexture,
    createPlanetTexture,
    createSaturnRingTexture,
    createNebulaTexture,
    createGalaxyTexture
  };
})();
