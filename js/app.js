/**
 * Cosmos 3D — Interactive Solar System & Deep Space Missions Engine
 * Inspired by NASA's Eyes on the Solar System
 */

(function () {
  const DATA = window.COSMOS_DATA;
  const TEX = window.COSMOS_TEXTURES;
  const CRAFT = window.COSMOS_SPACECRAFT;

  // ==================== STATE ====================
  const state = {
    simDateMs: Date.now(), // Start at current live time
    paused: false,
    timeRateSecPerSec: 1, // Realistic 1x Real-Time default
    scaleMode: 'balanced', // 'balanced' | 'linear'
    filter: 'all', // 'all' | 'active' | 'past' | 'bodies' | 'deepcosmos'
    searchQuery: '',
    showOrbits: true,
    showAURings: true,
    showLabels: true,
    selectedId: null,
    hoveredId: null,
    flyAnim: null, // { startTime, duration, fromPos, toPos, fromTarget, toTarget }
    lastUITick: 0
  };

  // ==================== THREE.JS SETUP ====================
  const container = document.getElementById('canvas-container');
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x02050d);

  const camera = new THREE.PerspectiveCamera(
    50,
    window.innerWidth / window.innerHeight,
    0.05,
    30000
  );
  camera.position.set(0, 115, 195);

  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    powerPreference: 'high-performance',
    logarithmicDepthBuffer: true
  });
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;
  container.appendChild(renderer.domElement);

  const controls = new THREE.OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.065;
  controls.rotateSpeed = 0.72;
  controls.zoomSpeed = 1.1;
  controls.panSpeed = 0.85;
  controls.minDistance = 1.0;
  controls.maxDistance = 18000;

  // Cancel camera auto-flight if user manually grabs the view
  controls.addEventListener('start', () => {
    state.flyAnim = null;
  });

  // Lighting
  const sunLight = new THREE.PointLight(0xfff4e0, 2.35, 0, 0);
  sunLight.position.set(0, 0, 0);
  scene.add(sunLight);

  const ambientLight = new THREE.AmbientLight(0x526b99, 0.72);
  scene.add(ambientLight);

  const hemiLight = new THREE.HemisphereLight(0x88b4ff, 0x1a1026, 0.45);
  scene.add(hemiLight);

  // Shared Glow Texture
  const glowTex = TEX.createGlowTexture(
    'rgba(255,255,255,1)',
    'rgba(255,255,255,0.45)',
    'rgba(255,255,255,0.05)'
  );

  // ==================== COSMOS BACKDROP (STARS & MILKY WAY) ====================
  function buildCosmosBackdrop() {
    const backdrop = new THREE.Group();
    const starColors = [0x9bb8ff, 0xcad8ff, 0xf8f7ff, 0xfff4e8, 0xffd2a1, 0xffb56c];

    // 1. Isotropic Deep Starfield
    const starCount = 5200;
    const starPos = new Float32Array(starCount * 3);
    const starCol = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      const r = 16500 + Math.random() * 5500;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      starPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      starPos[i * 3 + 1] = r * Math.cos(phi);
      starPos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);

      const c = new THREE.Color(starColors[Math.floor(Math.random() * starColors.length)]);
      const b = 0.55 + Math.random() * 0.45;
      starCol[i * 3] = c.r * b;
      starCol[i * 3 + 1] = c.g * b;
      starCol[i * 3 + 2] = c.b * b;
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    starGeo.setAttribute('color', new THREE.BufferAttribute(starCol, 3));
    const starMat = new THREE.PointsMaterial({
      size: 16,
      sizeAttenuation: true,
      vertexColors: true,
      transparent: true,
      opacity: 0.9
    });
    backdrop.add(new THREE.Points(starGeo, starMat));

    // 2. Milky Way Galactic Band (tilted ~60 deg to ecliptic)
    const mwGroup = new THREE.Group();
    mwGroup.rotation.x = 1.05;
    mwGroup.rotation.z = 0.42;

    const mwCount = 4200;
    const mwPos = new Float32Array(mwCount * 3);
    const mwCol = new Float32Array(mwCount * 3);
    for (let i = 0; i < mwCount; i++) {
      const r = 15500 + Math.random() * 4000;
      const lon = Math.random() * Math.PI * 2;
      // Gaussian-like concentration near galactic equator
      const lat = (Math.random() + Math.random() + Math.random() - 1.5) * 0.28;
      mwPos[i * 3] = r * Math.cos(lat) * Math.cos(lon);
      mwPos[i * 3 + 1] = r * Math.sin(lat);
      mwPos[i * 3 + 2] = r * Math.cos(lat) * Math.sin(lon);

      const tint = new THREE.Color(Math.random() > 0.35 ? 0x8db8ff : 0xe4c7ff);
      const intensity = 0.35 + Math.random() * 0.55;
      mwCol[i * 3] = tint.r * intensity;
      mwCol[i * 3 + 1] = tint.g * intensity;
      mwCol[i * 3 + 2] = tint.b * intensity;
    }
    const mwGeo = new THREE.BufferGeometry();
    mwGeo.setAttribute('position', new THREE.BufferAttribute(mwPos, 3));
    mwGeo.setAttribute('color', new THREE.BufferAttribute(mwCol, 3));
    mwGroup.add(new THREE.Points(mwGeo, new THREE.PointsMaterial({
      size: 14,
      sizeAttenuation: true,
      vertexColors: true,
      transparent: true,
      opacity: 0.65
    })));

    // Soft Galactic Dust Glow Sprites along the Milky Way
    const nebTex = TEX.createGlowTexture('rgba(125,165,255,0.16)', 'rgba(150,115,245,0.06)');
    for (let i = 0; i < 24; i++) {
      const ang = (i / 24) * Math.PI * 2;
      const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
        map: nebTex,
        transparent: true,
        opacity: 0.32,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      }));
      const dist = 16200;
      sprite.position.set(Math.cos(ang) * dist, (Math.random() - 0.5) * 600, Math.sin(ang) * dist);
      sprite.scale.set(3600, 1700, 1);
      mwGroup.add(sprite);
    }

    backdrop.add(mwGroup);
    scene.add(backdrop);
  }
  buildCosmosBackdrop();

  // ==================== OBJECT REGISTRIES ====================
  const selectableMeshes = [];
  const entityMap = new Map(); // id -> entity descriptor
  const planetObjects = [];
  const moonObjects = [];
  const missionObjects = [];
  const landmarkObjects = [];

  const orbitsGroup = new THREE.Group();
  scene.add(orbitsGroup);

  const auRingsGroup = new THREE.Group();
  scene.add(auRingsGroup);

  const beltsGroup = new THREE.Group();
  scene.add(beltsGroup);

  // ==================== BUILD CELESTIAL BODIES ====================
  const ringTex = TEX.createSaturnRingTexture();

  DATA.CELESTIAL_BODIES.forEach((body) => {
    const group = new THREE.Group();
    const tex = TEX.createPlanetTexture(body.id);

    let mesh;
    const baseR = body.visualRadius[state.scaleMode];
    const geo = new THREE.SphereGeometry(baseR, 42, 32);

    if (body.id === 'sun') {
      const mat = new THREE.MeshBasicMaterial({ map: tex });
      mesh = new THREE.Mesh(geo, mat);
      group.add(mesh);

      const coronaInner = new THREE.Sprite(new THREE.SpriteMaterial({
        map: TEX.createGlowTexture('rgba(255,245,190,0.95)', 'rgba(255,155,40,0.55)', 'rgba(255,90,10,0.08)'),
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      }));
      coronaInner.scale.set(baseR * 4.4, baseR * 4.4, 1);
      group.add(coronaInner);
      body._corona = coronaInner;
    } else {
      const mat = new THREE.MeshStandardMaterial({
        map: tex,
        roughness: body.id === 'earth' ? 0.55 : 0.78,
        metalness: 0.05
      });
      mesh = new THREE.Mesh(geo, mat);
      mesh.rotation.z = (body.tiltDeg || 0) * (Math.PI / 180);
      group.add(mesh);

      if (body.id === 'earth') {
        const atmo = new THREE.Sprite(new THREE.SpriteMaterial({
          map: TEX.createGlowTexture('rgba(80,175,255,0.45)', 'rgba(60,145,255,0.18)'),
          transparent: true,
          blending: THREE.AdditiveBlending,
          depthWrite: false
        }));
        atmo.scale.set(baseR * 2.9, baseR * 2.9, 1);
        group.add(atmo);
        body._atmo = atmo;
      }

      if (body.hasRings) {
        const ringGeo = new THREE.RingGeometry(baseR * 1.32, baseR * 2.45, 72);
        // Map UVs radially so gradient texture creates concentric ring bands & Cassini division
        const pos = ringGeo.attributes.position;
        const uv = ringGeo.attributes.uv;
        for (let i = 0; i < pos.count; i++) {
          const x = pos.getX(i);
          const y = pos.getY(i);
          const d = Math.sqrt(x * x + y * y);
          const u = (d - baseR * 1.32) / (baseR * 2.45 - baseR * 1.32);
          uv.setXY(i, u, 0.5);
        }
        uv.needsUpdate = true;
        const ringMat = new THREE.MeshStandardMaterial({
          map: ringTex,
          transparent: true,
          side: THREE.DoubleSide,
          roughness: 0.6
        });
        const ringMesh = new THREE.Mesh(ringGeo, ringMat);
        ringMesh.rotation.x = Math.PI / 2;
        ringMesh.rotation.y = (body.tiltDeg || 26.7) * (Math.PI / 180);
        group.add(ringMesh);
      }

      if (body.hasFaintRing) {
        const uRing = new THREE.Mesh(
          new THREE.RingGeometry(baseR * 1.45, baseR * 1.75, 48),
          new THREE.MeshBasicMaterial({ color: 0x9bdde3, transparent: true, opacity: 0.25, side: THREE.DoubleSide })
        );
        uRing.rotation.x = Math.PI / 2;
        uRing.rotation.y = (body.tiltDeg || 97.7) * (Math.PI / 180);
        group.add(uRing);
      }
    }

    // Invisible click hit sphere for small inner planets
    const hitSphere = new THREE.Mesh(
      new THREE.SphereGeometry(Math.max(baseR * 2.1, 1.35), 12, 12),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    hitSphere.userData.selectId = body.id;
    hitSphere.userData.selectType = 'body';
    group.add(hitSphere);
    selectableMeshes.push(hitSphere);

    // Orbit Path Line
    let orbitLine = null;
    if (body.orbit) {
      const orbGeo = new THREE.BufferGeometry();
      const orbMat = new THREE.LineBasicMaterial({
        color: new THREE.Color(body.color),
        transparent: true,
        opacity: body.category === 'dwarf' ? 0.26 : 0.42
      });
      orbitLine = new THREE.LineLoop(orbGeo, orbMat);
      orbitsGroup.add(orbitLine);
    }

    scene.add(group);

    const record = {
      id: body.id,
      type: 'body',
      data: body,
      group,
      mesh,
      orbitLine,
      posAU: new THREE.Vector3(0, 0, 0),
      worldPos: new THREE.Vector3(0, 0, 0),
      distSunAU: 0,
      distEarthAU: 0
    };
    planetObjects.push(record);
    entityMap.set(body.id, record);

    // Moons
    if (body.moons) {
      body.moons.forEach((moon, idx) => {
        const mGroup = new THREE.Group();
        const mGeo = new THREE.SphereGeometry(moon.visualRadius, 24, 18);
        const mMat = new THREE.MeshStandardMaterial({
          map: TEX.createPlanetTexture(moon.id),
          roughness: 0.85
        });
        const mMesh = new THREE.Mesh(mGeo, mMat);
        mGroup.add(mMesh);

        const mHit = new THREE.Mesh(
          new THREE.SphereGeometry(Math.max(moon.visualRadius * 3.0, 0.7), 10, 10),
          new THREE.MeshBasicMaterial({ visible: false })
        );
        mHit.userData.selectId = moon.id;
        mHit.userData.selectType = 'moon';
        mGroup.add(mHit);
        selectableMeshes.push(mHit);

        scene.add(mGroup);
        const moonRec = {
          id: moon.id,
          type: 'moon',
          data: moon,
          parentId: body.id,
          group: mGroup,
          mesh: mMesh,
          phase: idx * 2.1,
          posAU: new THREE.Vector3(),
          worldPos: new THREE.Vector3(),
          distSunAU: 0,
          distEarthAU: 0
        };
        moonObjects.push(moonRec);
        entityMap.set(moon.id, moonRec);
      });
    }
  });

  // ==================== BUILD ASTEROID BELT, KUIPER BELT & HELIOPAUSE ====================
  let asteroidPoints, kuiperPoints, heliopauseMesh;

  function buildBeltsAndHeliopause() {
    // Store normalized AU coordinates for particles so they rescale cleanly between Balanced & Linear
    function createBelt(count, minAU, maxAU, ySpread, colorHex, size, opacity) {
      const auCoords = [];
      const positions = new Float32Array(count * 3);
      for (let i = 0; i < count; i++) {
        const rAU = minAU + Math.random() * (maxAU - minAU);
        const ang = Math.random() * Math.PI * 2;
        const yAU = (Math.random() - 0.5) * ySpread;
        auCoords.push({ x: Math.cos(ang) * rAU, y: yAU, z: Math.sin(ang) * rAU });
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      const mat = new THREE.PointsMaterial({
        color: colorHex,
        size,
        sizeAttenuation: true,
        transparent: true,
        opacity
      });
      const pts = new THREE.Points(geo, mat);
      pts.userData.auCoords = auCoords;
      beltsGroup.add(pts);
      return pts;
    }

    asteroidPoints = createBelt(1800, 2.15, 3.25, 0.28, 0xb8a99a, 0.35, 0.65);
    kuiperPoints = createBelt(2400, 30.2, 54.0, 4.5, 0x8cc8ff, 0.72, 0.52);

    // Heliopause Bubble (~121 AU)
    const hpGeo = new THREE.SphereGeometry(1, 36, 24);
    const hpMat = new THREE.MeshBasicMaterial({
      color: 0x22d3ee,
      wireframe: true,
      transparent: true,
      opacity: 0.055
    });
    heliopauseMesh = new THREE.Mesh(hpGeo, hpMat);
    scene.add(heliopauseMesh);
  }
  buildBeltsAndHeliopause();

  // Cosmic Landmarks (Solar Regions + Nebulae, Supernova Remnants & Galaxies)
  DATA.COSMIC_LANDMARKS.forEach((lm) => {
    const group = new THREE.Group();
    const kind = lm.visualKind || 'region';

    if (kind === 'nebula' || kind === 'remnant') {
      const nebTex = TEX.createNebulaTexture(lm.id, lm.color, lm.secondaryColor, kind);
      const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
        map: nebTex,
        transparent: true,
        opacity: 0.92,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      }));
      sprite.scale.set(96, 96, 1);
      group.add(sprite);

      // Tilted 3D gas sheet for parallax depth when orbiting
      const sheet = new THREE.Mesh(
        new THREE.PlaneGeometry(88, 88),
        new THREE.MeshBasicMaterial({
          map: nebTex,
          transparent: true,
          opacity: 0.52,
          side: THREE.DoubleSide,
          blending: THREE.AdditiveBlending,
          depthWrite: false
        })
      );
      sheet.rotation.set(0.7, 0.5, 0.3);
      group.add(sheet);

      // Embedded ionized star/ejecta particles
      const pCount = 140;
      const pPos = new Float32Array(pCount * 3);
      for (let i = 0; i < pCount; i++) {
        const rad = Math.random() * 38;
        const th = Math.random() * Math.PI * 2;
        const ph = Math.acos(2 * Math.random() - 1);
        pPos[i * 3] = rad * Math.sin(ph) * Math.cos(th);
        pPos[i * 3 + 1] = rad * Math.cos(ph);
        pPos[i * 3 + 2] = rad * Math.sin(ph) * Math.sin(th);
      }
      const pGeo = new THREE.BufferGeometry();
      pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
      group.add(new THREE.Points(pGeo, new THREE.PointsMaterial({
        color: new THREE.Color(lm.color),
        size: 1.5,
        transparent: true,
        opacity: 0.78
      })));
    } else if (kind === 'galaxy' || kind === 'galaxy_edge' || kind === 'galaxy_core') {
      const galTex = TEX.createGalaxyTexture(lm.id, lm.secondaryColor || lm.color, lm.color, kind);
      const discSize = kind === 'galaxy' ? 145 : 120;
      const disc = new THREE.Mesh(
        new THREE.PlaneGeometry(discSize, discSize),
        new THREE.MeshBasicMaterial({
          map: galTex,
          transparent: true,
          opacity: 0.94,
          side: THREE.DoubleSide,
          blending: THREE.AdditiveBlending,
          depthWrite: false
        })
      );
      // Give each galaxy a natural 3D inclination
      disc.rotation.set(
        kind === 'galaxy_edge' ? 0.22 : 1.05,
        0.4,
        lm.id === 'andromeda-m31' ? 0.65 : -0.45
      );
      group.add(disc);

      const coreSprite = new THREE.Sprite(new THREE.SpriteMaterial({
        map: glowTex,
        color: new THREE.Color(lm.secondaryColor || lm.color),
        transparent: true,
        opacity: 0.65,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      }));
      coreSprite.scale.set(42, 42, 1);
      group.add(coreSprite);
    } else {
      const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
        map: glowTex,
        color: new THREE.Color(lm.color),
        transparent: true,
        opacity: 0.75,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      }));
      sprite.scale.set(6.5, 6.5, 1);
      group.add(sprite);
    }

    const hitRadius = (kind === 'nebula' || kind === 'remnant' || kind.startsWith('galaxy')) ? 26 : 3.5;
    const hit = new THREE.Mesh(
      new THREE.SphereGeometry(hitRadius, 12, 12),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    hit.userData.selectId = lm.id;
    hit.userData.selectType = 'cosmos';
    group.add(hit);
    selectableMeshes.push(hit);

    scene.add(group);
    const lmRec = {
      id: lm.id,
      type: 'cosmos',
      data: lm,
      group,
      posAU: new THREE.Vector3(lm.auPos.x, lm.auPos.y, lm.auPos.z),
      worldPos: new THREE.Vector3(),
      distSunAU: lm.displayAUOverride || Math.hypot(lm.auPos.x, lm.auPos.y, lm.auPos.z),
      distEarthAU: lm.displayAUOverride || Math.hypot(lm.auPos.x, lm.auPos.y, lm.auPos.z)
    };
    landmarkObjects.push(lmRec);
    entityMap.set(lm.id, lmRec);
  });

  // ==================== BUILD AU DISTANCE RINGS ====================
  const auRingEntries = [];
  DATA.AU_RINGS.forEach((ring) => {
    const segs = 128;
    const pts = [];
    for (let i = 0; i <= segs; i++) {
      const a = (i / segs) * Math.PI * 2;
      pts.push(new THREE.Vector3(Math.cos(a), 0, Math.sin(a)));
    }
    const geo = new THREE.BufferGeometry().setFromPoints(pts);
    const mat = new THREE.LineBasicMaterial({
      color: ring.au >= 120 ? 0x22d3ee : 0x3b5984,
      transparent: true,
      opacity: ring.au >= 120 ? 0.35 : 0.2
    });
    const line = new THREE.Line(geo, mat);
    auRingsGroup.add(line);
    auRingEntries.push({ ring, line, worldPos: new THREE.Vector3() });
  });

  // ==================== BUILD SPACECRAFT MISSIONS ====================
  DATA.SPACE_MISSIONS.forEach((m) => {
    const built = CRAFT.buildSpacecraftMesh(m, glowTex);
    selectableMeshes.push(built.hitMesh);
    scene.add(built.root);

    let pathLine = null;
    if (m.trajectory.type === 'heliocentric') {
      const mat = new THREE.LineBasicMaterial({
        color: new THREE.Color(m.color),
        transparent: true,
        opacity: m.status === 'active' ? 0.42 : 0.24
      });
      pathLine = new THREE.LineLoop(new THREE.BufferGeometry(), mat);
      orbitsGroup.add(pathLine);
    } else if (m.trajectory.type === 'interstellar') {
      const mat = new THREE.LineDashedMaterial({
        color: new THREE.Color(m.color),
        dashSize: 3,
        gapSize: 2,
        transparent: true,
        opacity: m.status === 'active' ? 0.58 : 0.32
      });
      const rayGeo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]);
      pathLine = new THREE.Line(rayGeo, mat);
      orbitsGroup.add(pathLine);
    }

    const rec = {
      id: m.id,
      type: 'mission',
      data: m,
      group: built.root,
      model: built.model,
      halo: built.halo,
      pathLine,
      posAU: new THREE.Vector3(),
      worldPos: new THREE.Vector3(),
      distSunAU: 0,
      distEarthAU: 0
    };
    missionObjects.push(rec);
    entityMap.set(m.id, rec);
  });

  // Dynamic Selected-Target AU Tether Lines (Sun -> Target & Earth -> Target)
  const sunTether = new THREE.Line(
    new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]),
    new THREE.LineBasicMaterial({ color: 0xfbbf24, transparent: true, opacity: 0.45 })
  );
  const earthTether = new THREE.Line(
    new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]),
    new THREE.LineBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.55 })
  );
  sunTether.visible = false;
  earthTether.visible = false;
  scene.add(sunTether);
  scene.add(earthTether);

  // ==================== GEOMETRY RESCALING ON SCALE MODE CHANGE ====================
  function rebuildScaledStaticGeometry() {
    const mode = state.scaleMode;

    // 1. Planet & dwarf orbit lines + visual radii
    planetObjects.forEach((rec) => {
      const b = rec.data;
      const rTarget = b.visualRadius[mode];
      const currentGeoR = rec.mesh.geometry.parameters.radius;
      const s = rTarget / currentGeoR;
      rec.group.scale.setScalar(s);

      if (rec.orbitLine && b.orbit) {
        const ptsAU = DATA.sampleOrbitAU(b.orbit, 180);
        const vecs = ptsAU.map((p) => {
          const mapped = DATA.mapAUVectorToScene(p, mode);
          return new THREE.Vector3(mapped.x, mapped.y, mapped.z);
        });
        vecs.pop(); // LineLoop closes automatically
        rec.orbitLine.geometry.setFromPoints(vecs);
      }
    });

    // 2. Heliocentric mission orbit lines
    missionObjects.forEach((rec) => {
      const traj = rec.data.trajectory;
      if (traj.type === 'heliocentric' && rec.pathLine) {
        const ptsAU = DATA.sampleOrbitAU(traj.orbit, 160);
        const vecs = ptsAU.map((p) => {
          const mapped = DATA.mapAUVectorToScene(p, mode);
          return new THREE.Vector3(mapped.x, mapped.y, mapped.z);
        });
        vecs.pop();
        rec.pathLine.geometry.setFromPoints(vecs);
      }
    });

    // 3. Asteroid & Kuiper Belts
    [asteroidPoints, kuiperPoints].forEach((pts) => {
      const arr = pts.geometry.attributes.position.array;
      const coords = pts.userData.auCoords;
      for (let i = 0; i < coords.length; i++) {
        const m = DATA.mapAUVectorToScene(coords[i], mode);
        arr[i * 3] = m.x;
        arr[i * 3 + 1] = m.y;
        arr[i * 3 + 2] = m.z;
      }
      pts.geometry.attributes.position.needsUpdate = true;
    });

    // 4. Heliopause Bubble
    const hpR = DATA.auToSceneRadius(121, mode);
    heliopauseMesh.scale.setScalar(hpR);

    // 5. AU Rings
    auRingEntries.forEach((entry) => {
      const r = DATA.auToSceneRadius(entry.ring.au, mode);
      entry.line.scale.setScalar(r);
      entry.worldPos.set(r, 0, 0);
    });

    // 6. Cosmic Landmarks
    landmarkObjects.forEach((lm) => {
      const m = DATA.mapAUVectorToScene(lm.data.auPos, mode);
      lm.worldPos.set(m.x, m.y, m.z);
      lm.group.position.copy(lm.worldPos);
    });
  }

  // ==================== POSITION PROPAGATION ====================
  function updateAllPositions(dtSec, simDeltaDays = 0) {
    const j2000Days = DATA.dateToJ2000Days(new Date(state.simDateMs));
    const mode = state.scaleMode;

    // 1. Planets & Sun (realistic sidereal axial rotation tied to simulated days)
    planetObjects.forEach((rec) => {
      const b = rec.data;
      if (b.orbit) {
        const pAU = DATA.keplerToHeliocentricAU(b.orbit, j2000Days);
        rec.posAU.set(pAU.x, pAU.y, pAU.z);
        const mapped = DATA.mapAUVectorToScene(pAU, mode);
        rec.worldPos.set(mapped.x, mapped.y, mapped.z);
        rec.group.position.copy(rec.worldPos);
        rec.distSunAU = rec.posAU.length();
      } else {
        rec.posAU.set(0, 0, 0);
        rec.worldPos.set(0, 0, 0);
        rec.distSunAU = 0;
      }
      if (b.rotationDays && simDeltaDays !== 0) {
        rec.mesh.rotation.y += ((2 * Math.PI) / b.rotationDays) * simDeltaDays;
      }
    });

    const earthRec = entityMap.get('earth');

    // Compute Earth distances for planets
    planetObjects.forEach((rec) => {
      rec.distEarthAU = rec.posAU.distanceTo(earthRec.posAU);
    });

    // 2. Moons
    moonObjects.forEach((m) => {
      const parent = entityMap.get(m.parentId);
      const angle = m.phase + (j2000Days / m.data.periodDays) * Math.PI * 2;
      const rScene = m.data.orbitRadiusScene * (mode === 'linear' ? 0.65 : 1.0);
      m.worldPos.set(
        parent.worldPos.x + Math.cos(angle) * rScene,
        parent.worldPos.y + Math.sin(angle * 0.7) * 0.15,
        parent.worldPos.z + Math.sin(angle) * rScene
      );
      m.group.position.copy(m.worldPos);
      m.posAU.copy(parent.posAU);
      m.distSunAU = parent.distSunAU;
      m.distEarthAU = m.parentId === 'earth' ? 0.00257 : parent.distEarthAU;
    });

    // 3. Space Missions
    missionObjects.forEach((rec) => {
      const traj = rec.data.trajectory;
      if (traj.type === 'interstellar') {
        const yearsDelta = (j2000Days - traj.refEpochDays) / 365.25;
        const rAU = Math.max(1.5, traj.refDistanceAU + yearsDelta * traj.speedAUPerYear);
        const lon = (traj.eclipticLonDeg * Math.PI) / 180;
        const lat = (traj.eclipticLatDeg * Math.PI) / 180;
        const dirX = Math.cos(lat) * Math.cos(lon);
        const dirY = Math.sin(lat);
        const dirZ = -Math.cos(lat) * Math.sin(lon);
        rec.posAU.set(dirX * rAU, dirY * rAU, dirZ * rAU);
        const mapped = DATA.mapAUVectorToScene(rec.posAU, mode);
        rec.worldPos.set(mapped.x, mapped.y, mapped.z);
        rec.group.position.copy(rec.worldPos);
        rec.distSunAU = rAU;

        // Update radial trajectory ray from inner system out to probe in-place
        if (rec.pathLine) {
          const startAU = { x: dirX * 5, y: dirY * 5, z: dirZ * 5 };
          const sMapped = DATA.mapAUVectorToScene(startAU, mode);
          const posAttr = rec.pathLine.geometry.attributes.position;
          posAttr.setXYZ(0, sMapped.x, sMapped.y, sMapped.z);
          posAttr.setXYZ(1, rec.worldPos.x, rec.worldPos.y, rec.worldPos.z);
          posAttr.needsUpdate = true;
          rec.pathLine.geometry.computeBoundingSphere();
          rec.pathLine.computeLineDistances();
        }
      } else if (traj.type === 'heliocentric') {
        const pAU = DATA.keplerToHeliocentricAU(traj.orbit, j2000Days);
        rec.posAU.set(pAU.x, pAU.y, pAU.z);
        const mapped = DATA.mapAUVectorToScene(pAU, mode);
        rec.worldPos.set(mapped.x, mapped.y, mapped.z);
        rec.group.position.copy(rec.worldPos);
        rec.distSunAU = rec.posAU.length();
      } else if (traj.type === 'planet_orbit') {
        const parent = entityMap.get(traj.parentId);
        const period = traj.periodDays || 10.0;
        const ang = (traj.phaseOffset || 0) + (j2000Days / period) * Math.PI * 2;
        const rScene = traj.orbitRadiusScene * (mode === 'linear' ? 0.65 : 1.0);
        rec.worldPos.set(
          parent.worldPos.x + Math.cos(ang) * rScene,
          parent.worldPos.y + Math.sin(ang) * (traj.inclination || 0.5),
          parent.worldPos.z + Math.sin(ang) * rScene
        );
        rec.group.position.copy(rec.worldPos);
        rec.posAU.copy(parent.posAU);
        rec.distSunAU = parent.distSunAU;
      } else if (traj.type === 'l2') {
        // Sun-Earth L2: anti-sunward vector beyond Earth
        const dir = earthRec.worldPos.clone().normalize();
        const offset = traj.orbitRadiusScene * (mode === 'linear' ? 0.6 : 1.0);
        rec.worldPos.copy(earthRec.worldPos).addScaledVector(dir, offset);
        rec.group.position.copy(rec.worldPos);
        const auDir = earthRec.posAU.clone().normalize();
        rec.posAU.copy(earthRec.posAU).addScaledVector(auDir, traj.distanceFromEarthAU);
        rec.distSunAU = rec.posAU.length();
      }

      if (traj.type === 'l2') {
        rec.distEarthAU = traj.distanceFromEarthAU;
      } else if (traj.type === 'planet_orbit' && traj.parentId === 'earth') {
        rec.distEarthAU = traj.offsetAU;
      } else {
        rec.distEarthAU = rec.posAU.distanceTo(earthRec.posAU);
      }

      // Calm spacecraft attitude drift (pauses when simulation is paused)
      if (!state.paused) {
        rec.model.rotation.y += 0.05 * dtSec;
      }
      // Scale spacecraft subtly with camera distance so it stays visible & crisp
      const camDist = camera.position.distanceTo(rec.worldPos);
      const adaptiveScale = THREE.MathUtils.clamp(camDist * 0.016, 0.75, 4.2);
      rec.group.scale.setScalar(adaptiveScale);
    });

    // 4. Cosmic Landmarks Earth distance
    landmarkObjects.forEach((lm) => {
      if (!lm.data.displayAUOverride) {
        lm.distEarthAU = lm.posAU.distanceTo(earthRec.posAU);
      }
    });

    // 5. Update Dynamic AU Tethers in-place if an object is selected
    if (state.selectedId && state.selectedId !== 'sun') {
      const sel = entityMap.get(state.selectedId);
      if (sel) {
        sunTether.visible = true;
        const sAttr = sunTether.geometry.attributes.position;
        sAttr.setXYZ(0, 0, 0, 0);
        sAttr.setXYZ(1, sel.worldPos.x, sel.worldPos.y, sel.worldPos.z);
        sAttr.needsUpdate = true;
        sunTether.geometry.computeBoundingSphere();
        if (sel.id !== 'earth') {
          earthTether.visible = true;
          const eAttr = earthTether.geometry.attributes.position;
          eAttr.setXYZ(0, earthRec.worldPos.x, earthRec.worldPos.y, earthRec.worldPos.z);
          eAttr.setXYZ(1, sel.worldPos.x, sel.worldPos.y, sel.worldPos.z);
          eAttr.needsUpdate = true;
          earthTether.geometry.computeBoundingSphere();
        } else {
          earthTether.visible = false;
        }
      }
    } else {
      sunTether.visible = false;
      earthTether.visible = false;
    }
  }

  // ==================== FILTER VISIBILITY ====================
  function matchesFilter(rec) {
    const f = state.filter;
    const q = state.searchQuery.trim().toLowerCase();
    const textMatch = !q ||
      rec.data.name.toLowerCase().includes(q) ||
      (rec.data.badge && rec.data.badge.toLowerCase().includes(q)) ||
      (rec.data.agency && rec.data.agency.toLowerCase().includes(q));

    if (!textMatch) return false;
    if (f === 'all') return true;
    if (f === 'active') return rec.type === 'mission' && rec.data.status === 'active';
    if (f === 'past') return rec.type === 'mission' && rec.data.status === 'past';
    if (f === 'bodies') return rec.type === 'body' || rec.type === 'moon' || (rec.type === 'cosmos' && rec.data.category === 'cosmos');
    if (f === 'deepcosmos') return rec.type === 'cosmos' && rec.data.category === 'deepcosmos';
    return true;
  }

  function applyVisibility() {
    orbitsGroup.visible = state.showOrbits;
    auRingsGroup.visible = state.showAURings;

    missionObjects.forEach((m) => {
      const vis = matchesFilter(m);
      m.group.visible = vis;
      if (m.pathLine) m.pathLine.visible = vis && state.showOrbits;
    });

    landmarkObjects.forEach((l) => {
      if (state.filter === 'deepcosmos') {
        l.group.visible = l.data.category === 'deepcosmos' && matchesFilter(l);
      } else {
        l.group.visible = true;
      }
    });
  }

  // ==================== PROJECTED 2D LABELS (3-CHAR COMPACT UNLESS SELECTED) ====================
  const labelsLayer = document.getElementById('labels-layer');
  const labelElements = new Map();

  const SHORT_CODES = {
    sun: 'SUN', mercury: 'MER', venus: 'VEN', earth: 'EAR', mars: 'MAR',
    ceres: 'CER', jupiter: 'JUP', saturn: 'SAT', uranus: 'URA', neptune: 'NEP', pluto: 'PLU',
    'voyager-1': 'VG1', 'voyager-2': 'VG2', 'new-horizons': 'NWH', juno: 'JUN', lucy: 'LUC',
    psyche: 'PSY', 'europa-clipper': 'EUC', hera: 'HER', juice: 'JUI', bepicolombo: 'BEP',
    'parker-solar': 'PSP', jwst: 'JWB', 'osiris-apex': 'OSX', hubble: 'HST',
    'pioneer-10': 'P10', 'pioneer-11': 'P11', cassini: 'CAS', galileo: 'GAL',
    rosetta: 'ROS', dawn: 'DWN', 'viking-1': 'VIK', magellan: 'MGN',
    kepler: 'KEP', spitzer: 'SPT', 'mariner-10': 'M10', 'apollo-11': 'A11',
    'asteroid-belt': 'AST', 'kuiper-belt': 'KUP', heliopause: 'HLP', 'oort-proxima': 'ORT',
    'carina-nebula': 'CAR', 'crab-nebula': 'CRB', 'veil-nebula': 'VEL', 'orion-nebula': 'ORI',
    'sagittarius-a': 'SGR', 'andromeda-m31': 'M31', 'whirlpool-m51': 'M51', 'sombrero-m104': 'SOM'
  };

  function getShortCode(id, name) {
    if (SHORT_CODES[id]) return SHORT_CODES[id];
    const clean = name.replace(/[^A-Za-z0-9]/g, '').toUpperCase();
    return clean.slice(0, 3) || 'OBJ';
  }

  function createLabelElement(id, name, cls) {
    const code = getShortCode(id, name);
    const el = document.createElement('div');
    el.className = `space-label ${cls || ''}`;
    el.innerHTML = `<span class="lbl-short">${code}</span><span class="lbl-full">${name}</span><span class="au-tag"></span>`;
    el.addEventListener('click', (e) => {
      e.stopPropagation();
      selectAndFlyTo(id);
    });
    labelsLayer.appendChild(el);
    labelElements.set(id, el);
  }

  planetObjects.forEach((p) => createLabelElement(p.id, p.data.name, ''));
  missionObjects.forEach((m) =>
    createLabelElement(m.id, m.data.name, m.data.status === 'active' ? 'active-mission' : 'past-mission')
  );
  landmarkObjects.forEach((l) => createLabelElement(l.id, l.data.name, 'cosmos-label'));

  const ringLabelElements = auRingEntries.map((entry) => {
    const el = document.createElement('div');
    el.className = 'space-label cosmos-label';
    el.style.pointerEvents = 'none';
    el.style.opacity = '0.62';
    el.style.fontSize = '10px';
    el.textContent = entry.ring.label;
    labelsLayer.appendChild(el);
    return { entry, el };
  });

  const projVec = new THREE.Vector3();

  function updateProjectedLabels() {
    labelsLayer.style.display = state.showLabels ? 'block' : 'none';
    if (!state.showLabels) return;

    const w = window.innerWidth;
    const h = window.innerHeight;
    const camDistToOrigin = camera.position.length();

    const isNarrow = w <= 768;
    const project = (worldVec, el, show, auValue) => {
      if (!show) {
        el.style.display = 'none';
        return;
      }
      projVec.copy(worldVec).project(camera);
      if (projVec.z > 1 || projVec.z < -1) {
        el.style.display = 'none';
        return;
      }
      const x = (projVec.x * 0.5 + 0.5) * w;
      const y = (-projVec.y * 0.5 + 0.5) * h;
      if (x < -80 || x > w + 80 || y < -40 || y > h + 40) {
        el.style.display = 'none';
        return;
      }
      el.style.display = 'block';
      el.style.left = `${x.toFixed(1)}px`;
      el.style.top = `${y.toFixed(1)}px`;
      if (auValue !== undefined) {
        const tag = el.querySelector('.au-tag');
        if (tag) tag.textContent = formatAUShort(auValue);
      }
    };

    planetObjects.forEach((p) => {
      const el = labelElements.get(p.id);
      el.classList.toggle('selected', state.selectedId === p.id);
      const isMajorPlanet = p.id === 'sun' || p.id === 'earth' || p.id === 'jupiter' || p.id === 'saturn' || p.id === 'neptune';
      const show = (
        state.selectedId === p.id ||
        ((state.filter === 'all' || state.filter === 'bodies') && (!isNarrow || camDistToOrigin < 220 || isMajorPlanet))
      );
      project(p.worldPos, el, show, p.id === 'sun' ? undefined : p.distSunAU);
    });

    missionObjects.forEach((m) => {
      const el = labelElements.get(m.id);
      el.classList.toggle('selected', state.selectedId === m.id);
      const narrowAllowed = !isNarrow || state.filter !== 'all' || m.distSunAU > 30 || camDistToOrigin < 70;
      const show = matchesFilter(m) && narrowAllowed && (camDistToOrigin < 2400 || m.distSunAU > 30 || state.selectedId === m.id);
      project(m.worldPos, el, show, m.distSunAU);
    });

    landmarkObjects.forEach((l) => {
      const el = labelElements.get(l.id);
      el.classList.toggle('selected', state.selectedId === l.id);
      const isDeep = l.data.category === 'deepcosmos';
      const show = (
        state.selectedId === l.id ||
        (isDeep && (state.filter === 'deepcosmos' || (state.filter === 'all' && camDistToOrigin > (isNarrow ? 420 : 260)))) ||
        (!isDeep && !isNarrow && (state.filter === 'all' || state.filter === 'bodies') && camDistToOrigin > 80)
      );
      project(l.worldPos, el, show, l.distSunAU);
    });

    ringLabelElements.forEach(({ entry, el }) => {
      const show = state.showAURings && !isNarrow && (
        (entry.ring.au <= 2 && camDistToOrigin < 220) ||
        (entry.ring.au > 2 && entry.ring.au <= 35 && camDistToOrigin > 55 && camDistToOrigin < 1400) ||
        (entry.ring.au > 35 && camDistToOrigin > 140)
      );
      project(entry.worldPos, el, show);
    });
  }

  // ==================== FORMATTING HELPERS ====================
  function formatAUShort(au) {
    if (au >= 1e9) return `${(au / 1e9).toFixed(2)}B AU`;
    if (au >= 1e6) return `${(au / 1e6).toFixed(1)}M AU`;
    if (au >= 1000) return `${Math.round(au).toLocaleString()} AU`;
    if (au >= 100) return `${au.toFixed(1)} AU`;
    if (au >= 10) return `${au.toFixed(2)} AU`;
    if (au >= 0.1) return `${au.toFixed(2)} AU`;
    return `${au.toFixed(4)} AU`;
  }

  function formatKm(au) {
    const km = au * DATA.AU_KM;
    if (km >= 1e15) return `${(km / 9.4607e12).toLocaleString(undefined, { maximumFractionDigits: 0 })} Light-Years`;
    if (km >= 1e12) return `${(km / 1e12).toFixed(2)} Trillion km`;
    if (km >= 1e9) return `${(km / 1e9).toFixed(2)} Billion km`;
    if (km >= 1e6) return `${(km / 1e6).toFixed(2)} Million km`;
    return `${Math.round(km).toLocaleString()} km`;
  }

  function formatLightTime(au) {
    const mins = au * DATA.AU_LIGHT_MINUTES;
    if (mins >= 60 * 24 * 365) return `${(mins / (60 * 24 * 365.25)).toFixed(2)} light-years`;
    if (mins >= 60) {
      const h = Math.floor(mins / 60);
      const m = Math.round(mins % 60);
      return `${h}h ${m}m light-time`;
    }
    if (mins >= 1) return `${mins.toFixed(1)} min light-time`;
    return `${(mins * 60).toFixed(1)} sec light-time`;
  }

  // ==================== SELECTION, CAMERA FLIGHT & INSPECTOR ====================
  function selectAndFlyTo(id, flyCloser = false) {
    const rec = entityMap.get(id);
    if (!rec) return;

    // On mobile/tablet, auto-close the slide-out drawer & highlights so the 3D scene & bottom sheet are clear
    if (window.innerWidth <= 1024) {
      setExplorerOpen(false);
    }
    setHighlightsOpen(false);
    setInfoMinimized(false);

    state.selectedId = id;
    renderInfoPanel(rec);
    updateExplorerSelection();
    syncHighlightsFabVisibility();

    let viewDist = 14;
    if (rec.type === 'body') {
      const r = rec.data.visualRadius[state.scaleMode];
      viewDist = flyCloser ? r * 3.4 : Math.max(r * 5.2, 5.5);
    } else if (rec.type === 'moon') {
      viewDist = flyCloser ? 2.2 : 3.4;
    } else if (rec.type === 'mission') {
      viewDist = flyCloser ? 3.2 : 6.2;
    } else if (rec.type === 'cosmos') {
      const kind = rec.data.visualKind || 'region';
      viewDist = (kind === 'nebula' || kind === 'remnant' || kind.startsWith('galaxy'))
        ? (flyCloser ? 95 : 175)
        : 45;
    }

    const offsetDir = camera.position.clone().sub(controls.target);
    if (offsetDir.lengthSq() < 0.001) offsetDir.set(0.4, 0.5, 1);
    offsetDir.normalize();
    // Ensure a pleasant 3/4 elevated viewing angle
    offsetDir.y = Math.max(offsetDir.y, 0.28);
    offsetDir.normalize();

    const targetPos = rec.worldPos.clone();
    const camDest = targetPos.clone().addScaledVector(offsetDir, viewDist);

    state.flyAnim = {
      startTime: performance.now(),
      duration: 900,
      fromPos: camera.position.clone(),
      toPos: camDest,
      fromTarget: controls.target.clone(),
      toTarget: targetPos
    };
  }

  function flyToPreset(preset) {
    state.selectedId = null;
    setInfoMinimized(false);
    document.getElementById('info-panel').classList.add('hidden');
    updateExplorerSelection();
    syncHighlightsFabVisibility();

    const mult = state.scaleMode === 'linear' ? 1.8 : 1.0;
    let camPos;
    if (preset === 'inner') camPos = new THREE.Vector3(0, 32 * mult, 56 * mult);
    else if (preset === 'outer') camPos = new THREE.Vector3(0, 145 * mult, 245 * mult);
    else if (preset === 'interstellar') camPos = new THREE.Vector3(-90 * mult, 240 * mult, 480 * mult);
    else camPos = new THREE.Vector3(-420 * mult, 520 * mult, 980 * mult);

    state.flyAnim = {
      startTime: performance.now(),
      duration: 950,
      fromPos: camera.position.clone(),
      toPos: camPos,
      fromTarget: controls.target.clone(),
      toTarget: new THREE.Vector3(0, 0, 0)
    };
  }

  function renderInfoPanel(rec) {
    const panel = document.getElementById('info-panel');
    panel.classList.remove('hidden');
    const scroller = panel.querySelector('.info-scroll');
    if (scroller) scroller.scrollTop = 0;

    const d = rec.data;
    const badge = document.getElementById('info-badge');
    badge.textContent = d.badge || rec.type;
    badge.className = 'info-badge';
    if (rec.type === 'mission') badge.classList.add(d.status);
    else if (rec.type === 'cosmos') badge.classList.add('cosmos');

    document.getElementById('info-title').textContent = d.name;
    const peekNameEl = document.getElementById('info-peek-name');
    if (peekNameEl) peekNameEl.textContent = d.name;
    document.getElementById('info-subtitle').textContent =
      rec.type === 'mission'
        ? `${d.agency} · Launched ${d.launchYear}${d.endYear ? ` · Ended ${d.endYear}` : ' · Operational'}`
        : d.badge;

    updateLiveTelemetryCard(rec);

    document.getElementById('info-summary').textContent = d.summary;

    const statsEl = document.getElementById('info-stats');
    statsEl.innerHTML = '';
    if (d.stats) {
      Object.entries(d.stats).forEach(([k, v]) => {
        const label = k.replace(/([A-Z])/g, ' $1').replace(/^./, (s) => s.toUpperCase());
        const row = document.createElement('div');
        row.className = 'stat-row';
        row.innerHTML = `<span class="stat-key">${label}</span><span class="stat-val">${v}</span>`;
        statsEl.appendChild(row);
      });
    }

    const hlEl = document.getElementById('info-highlights');
    hlEl.innerHTML = '';
    (d.highlights || []).forEach((item) => {
      const li = document.createElement('li');
      li.textContent = item;
      hlEl.appendChild(li);
    });
  }

  function updateLiveTelemetryCard(rec) {
    document.getElementById('tel-sun-au').textContent = `${formatAUShort(rec.distSunAU)}`;
    document.getElementById('tel-sun-km').textContent = rec.distSunAU === 0 ? 'Solar System Origin' : formatKm(rec.distSunAU);
    document.getElementById('tel-earth-au').textContent = `${formatAUShort(rec.distEarthAU)}`;
    document.getElementById('tel-earth-light').textContent = rec.id === 'earth' ? 'Home Reference (0.00 AU)' : formatLightTime(rec.distEarthAU);
    const peekAuEl = document.getElementById('info-peek-au');
    if (peekAuEl) peekAuEl.textContent = formatAUShort(rec.distSunAU);
  }

  // ==================== EXPLORER DIRECTORY ====================
  const explorerListEl = document.getElementById('explorer-list');
  const explorerCountEl = document.getElementById('explorer-count');

  function renderExplorerList() {
    explorerListEl.innerHTML = '';
    let count = 0;

    const addSection = (title, items) => {
      const visibleItems = items.filter(matchesFilter);
      if (!visibleItems.length) return;
      const hdr = document.createElement('div');
      hdr.className = 'group-title';
      hdr.textContent = `${title} (${visibleItems.length})`;
      explorerListEl.appendChild(hdr);

      visibleItems.forEach((rec) => {
        count++;
        const row = document.createElement('div');
        row.className = `explorer-item ${state.selectedId === rec.id ? 'selected' : ''}`;
        row.dataset.id = rec.id;

        const sub = rec.type === 'mission'
          ? `${rec.data.agency} · ${rec.data.launchYear}`
          : rec.data.badge;

        row.innerHTML = `
          <div class="item-left">
            <span class="item-dot" style="background:${rec.data.color}; box-shadow:0 0 8px ${rec.data.color};"></span>
            <div style="min-width:0;">
              <div class="item-name">${rec.data.name}</div>
              <div class="item-sub">${sub}</div>
            </div>
          </div>
          <span class="item-au" data-au-id="${rec.id}">${formatAUShort(rec.distSunAU)}</span>
        `;
        row.addEventListener('click', () => selectAndFlyTo(rec.id));
        explorerListEl.appendChild(row);
      });
    };

    const activeMissions = missionObjects.filter((m) => m.data.status === 'active');
    const pastMissions = missionObjects.filter((m) => m.data.status === 'past');
    const bodies = [...planetObjects, ...moonObjects];
    const solarRegions = landmarkObjects.filter((l) => l.data.category === 'cosmos');
    const deepCosmos = landmarkObjects.filter((l) => l.data.category === 'deepcosmos');

    addSection('Active Space Missions', activeMissions);
    addSection('Past & Historic Missions', pastMissions);
    addSection('Planets, Sun & Moons', bodies);
    addSection('Solar Regions & Boundaries', solarRegions);
    addSection('Nebulae, Cosmic Remains & Galaxies', deepCosmos);

    explorerCountEl.textContent = count;
  }

  function updateExplorerSelection() {
    explorerListEl.querySelectorAll('.explorer-item').forEach((el) => {
      el.classList.toggle('selected', el.dataset.id === state.selectedId);
    });
  }

  function refreshLiveAUReadouts() {
    explorerListEl.querySelectorAll('[data-au-id]').forEach((span) => {
      const rec = entityMap.get(span.dataset.auId);
      if (rec) span.textContent = formatAUShort(rec.distSunAU);
    });
    if (state.selectedId) {
      const sel = entityMap.get(state.selectedId);
      if (sel) updateLiveTelemetryCard(sel);
    }
  }

  // ==================== RAYCASTING (CLICK & HOVER) ====================
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  const tooltip = document.getElementById('hover-tooltip');
  const infoPanelEl = document.getElementById('info-panel');
  const toggleInfoMinBtn = document.getElementById('btn-toggle-info-min');
  let downX = 0;
  let downY = 0;
  let isPointerDown = false;
  const activePointerIds = new Set();

  function setInfoMinimized(min) {
    if (!infoPanelEl) return;
    infoPanelEl.classList.toggle('minimized', min);
    if (toggleInfoMinBtn) {
      toggleInfoMinBtn.textContent = min ? '▴' : '▾';
      toggleInfoMinBtn.title = min ? 'Expand details' : 'Minimize details';
    }
  }

  function autoMinimizeOnMobileExplore() {
    if (
      window.innerWidth <= 1024 &&
      state.selectedId &&
      !infoPanelEl.classList.contains('hidden') &&
      !infoPanelEl.classList.contains('minimized')
    ) {
      setInfoMinimized(true);
    }
  }

  renderer.domElement.addEventListener('pointerdown', (e) => {
    downX = e.clientX;
    downY = e.clientY;
    isPointerDown = true;
    activePointerIds.add(e.pointerId);
    if (e.pointerType === 'touch') {
      tooltip.classList.add('hidden');
    }
    if (activePointerIds.size > 1) {
      autoMinimizeOnMobileExplore();
    }
  });

  renderer.domElement.addEventListener('pointermove', (e) => {
    if (isPointerDown) {
      const moved = Math.hypot(e.clientX - downX, e.clientY - downY);
      if (moved > 8) {
        autoMinimizeOnMobileExplore();
      }
    }

    // Never show hover tooltip on touch screens or while actively dragging/tilting
    if (e.pointerType === 'touch' || isPointerDown) {
      tooltip.classList.add('hidden');
      return;
    }

    pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
    pointer.y = -(e.clientY / window.innerHeight) * 2 + 1;

    raycaster.setFromCamera(pointer, camera);
    const hits = raycaster.intersectObjects(selectableMeshes.filter((m) => {
      const rec = entityMap.get(m.userData.selectId);
      return rec && rec.group.visible;
    }), false);

    if (hits.length > 0) {
      const id = hits[0].object.userData.selectId;
      const rec = entityMap.get(id);
      state.hoveredId = id;
      renderer.domElement.style.cursor = 'pointer';
      tooltip.classList.remove('hidden');
      tooltip.style.left = `${e.clientX + 14}px`;
      tooltip.style.top = `${e.clientY + 14}px`;
      tooltip.querySelector('.tooltip-name').textContent = rec.data.name;
      tooltip.querySelector('.tooltip-meta').textContent =
        `${rec.data.badge} · ${formatAUShort(rec.distSunAU)} from Sun`;
    } else {
      state.hoveredId = null;
      renderer.domElement.style.cursor = 'grab';
      tooltip.classList.add('hidden');
    }
  });

  function clearPointerState(e) {
    isPointerDown = false;
    activePointerIds.delete(e.pointerId);
  }

  renderer.domElement.addEventListener('pointercancel', clearPointerState);
  renderer.domElement.addEventListener('wheel', () => {
    autoMinimizeOnMobileExplore();
  }, { passive: true });

  renderer.domElement.addEventListener('pointerup', (e) => {
    clearPointerState(e);
    const moved = Math.hypot(e.clientX - downX, e.clientY - downY);
    if (moved > 5) return; // Ignore orbit drags

    pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
    pointer.y = -(e.clientY / window.innerHeight) * 2 + 1;
    raycaster.setFromCamera(pointer, camera);

    const hits = raycaster.intersectObjects(selectableMeshes.filter((m) => {
      const rec = entityMap.get(m.userData.selectId);
      return rec && rec.group.visible;
    }), false);

    if (hits.length > 0) {
      selectAndFlyTo(hits[0].object.userData.selectId);
    }
  });

  // ==================== UI EVENT WIRING ====================
  const explorerPanelEl = document.getElementById('explorer-panel');
  const drawerBackdropEl = document.getElementById('drawer-backdrop');
  const desktopDrawerBtn = document.getElementById('btn-toggle-drawer');

  function setExplorerOpen(open) {
    explorerPanelEl.classList.toggle('collapsed', !open);
    if (desktopDrawerBtn) desktopDrawerBtn.classList.toggle('active', open);
    if (drawerBackdropEl) {
      drawerBackdropEl.classList.toggle('hidden', !open || window.innerWidth > 1024);
    }
  }

  // Start with Explorer closed on small/mobile screens so 3D Cosmos fills the viewport
  setExplorerOpen(window.innerWidth > 1024);

  document.getElementById('btn-mobile-menu').addEventListener('click', () => setExplorerOpen(true));
  document.getElementById('btn-close-explorer').addEventListener('click', () => setExplorerOpen(false));
  drawerBackdropEl.addEventListener('click', () => setExplorerOpen(false));

  // Sync filter pills across desktop top-bar and mobile drawer
  document.querySelectorAll('.pill[data-filter]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const f = btn.dataset.filter;
      state.filter = f;
      document.querySelectorAll('.pill[data-filter]').forEach((b) => {
        b.classList.toggle('active', b.dataset.filter === f);
      });
      applyVisibility();
      renderExplorerList();
    });
  });

  const desktopSearch = document.getElementById('search-input');
  const mobileSearch = document.getElementById('mobile-search-input');
  function handleSearchInput(val) {
    state.searchQuery = val;
    if (desktopSearch && desktopSearch.value !== val) desktopSearch.value = val;
    if (mobileSearch && mobileSearch.value !== val) mobileSearch.value = val;
    applyVisibility();
    renderExplorerList();
  }
  desktopSearch.addEventListener('input', (e) => handleSearchInput(e.target.value));
  mobileSearch.addEventListener('input', (e) => handleSearchInput(e.target.value));

  function toggleScaleMode() {
    state.scaleMode = state.scaleMode === 'balanced' ? 'linear' : 'balanced';
    const labelText = state.scaleMode === 'balanced' ? 'Balanced' : 'True AU';
    document.getElementById('scale-mode-label').textContent = labelText;
    document.querySelectorAll('.scale-label-sync').forEach((el) => { el.textContent = labelText; });
    rebuildScaledStaticGeometry();
    updateAllPositions(0);
    if (state.selectedId) {
      selectAndFlyTo(state.selectedId);
    } else {
      flyToPreset('outer');
    }
  }

  function toggleOrbits() {
    state.showOrbits = !state.showOrbits;
    document.getElementById('btn-toggle-orbits').classList.toggle('active', state.showOrbits);
    document.querySelectorAll('.drawer-sync-orbits').forEach((b) => b.classList.toggle('active', state.showOrbits));
    applyVisibility();
  }

  function toggleRings() {
    state.showAURings = !state.showAURings;
    document.getElementById('btn-toggle-rings').classList.toggle('active', state.showAURings);
    document.querySelectorAll('.drawer-sync-rings').forEach((b) => b.classList.toggle('active', state.showAURings));
    applyVisibility();
  }

  function toggleLabels() {
    state.showLabels = !state.showLabels;
    document.getElementById('btn-toggle-labels').classList.toggle('active', state.showLabels);
    document.querySelectorAll('.drawer-sync-labels').forEach((b) => b.classList.toggle('active', state.showLabels));
  }

  document.getElementById('btn-scale-mode').addEventListener('click', toggleScaleMode);
  document.getElementById('btn-toggle-orbits').addEventListener('click', toggleOrbits);
  document.getElementById('btn-toggle-rings').addEventListener('click', toggleRings);
  document.getElementById('btn-toggle-labels').addEventListener('click', toggleLabels);

  document.querySelector('.drawer-sync-scale').addEventListener('click', toggleScaleMode);
  document.querySelector('.drawer-sync-orbits').addEventListener('click', toggleOrbits);
  document.querySelector('.drawer-sync-rings').addEventListener('click', toggleRings);
  document.querySelector('.drawer-sync-labels').addEventListener('click', toggleLabels);

  desktopDrawerBtn.addEventListener('click', () => {
    const isCollapsed = explorerPanelEl.classList.contains('collapsed');
    setExplorerOpen(isCollapsed);
  });

  document.getElementById('btn-close-info').addEventListener('click', (e) => {
    e.stopPropagation();
    state.selectedId = null;
    setInfoMinimized(false);
    document.getElementById('info-panel').classList.add('hidden');
    updateExplorerSelection();
    syncHighlightsFabVisibility();
  });

  // ==================== DYNAMIC NASA HIGHLIGHTS SECTION ====================
  const highlightsPanelEl = document.getElementById('highlights-panel');
  const highlightsListEl = document.getElementById('highlights-list');
  const highlightsFabEl = document.getElementById('btn-highlights-fab');
  const highlightsTopBtn = document.getElementById('btn-toggle-highlights');
  const highlightsFeedBadge = document.getElementById('highlights-feed-badge');

  function syncHighlightsFabVisibility() {
    if (!highlightsFabEl) return;
    const infoVisible = infoPanelEl && !infoPanelEl.classList.contains('hidden');
    const hlVisible = highlightsPanelEl && !highlightsPanelEl.classList.contains('hidden');
    highlightsFabEl.classList.toggle('hidden', infoVisible || hlVisible);
  }

  function setHighlightsOpen(open) {
    if (!highlightsPanelEl) return;
    highlightsPanelEl.classList.toggle('hidden', !open);
    if (highlightsTopBtn) highlightsTopBtn.classList.toggle('active', open);
    document.querySelectorAll('.drawer-sync-highlights').forEach((b) => b.classList.toggle('active', open));
    if (open && infoPanelEl && !infoPanelEl.classList.contains('hidden') && window.innerWidth <= 1024) {
      setInfoMinimized(true);
    }
    syncHighlightsFabVisibility();
  }

  function toggleHighlights() {
    const isHidden = highlightsPanelEl.classList.contains('hidden');
    setHighlightsOpen(isHidden);
  }

  if (highlightsFabEl) highlightsFabEl.addEventListener('click', () => setHighlightsOpen(true));
  if (highlightsTopBtn) highlightsTopBtn.addEventListener('click', toggleHighlights);
  const drawerHlBtn = document.querySelector('.drawer-sync-highlights');
  if (drawerHlBtn) drawerHlBtn.addEventListener('click', () => {
    if (window.innerWidth <= 1024) setExplorerOpen(false);
    toggleHighlights();
  });
  document.getElementById('btn-collapse-highlights').addEventListener('click', () => setHighlightsOpen(false));
  document.getElementById('btn-refresh-highlights').addEventListener('click', () => fetchNASAHighlights(true));

  function matchTargetFromText(text) {
    const t = (text || '').toLowerCase();
    const rules = [
      ['voyager 1', 'voyager-1'], ['voyager 2', 'voyager-2'], ['voyager', 'voyager-1'],
      ['europa clipper', 'europa-clipper'], ['europa', 'europa'],
      ['james webb', 'jwst'], ['webb', 'jwst'], ['jwst', 'jwst'],
      ['parker', 'parker-solar'], ['solar probe', 'parker-solar'],
      ['new horizons', 'new-horizons'], ['bepicolombo', 'bepicolombo'], ['mercury', 'mercury'],
      ['juno', 'juno'], ['jupiter', 'jupiter'], ['juice', 'juice'],
      ['psyche', 'psyche'], ['lucy', 'lucy'], ['hera', 'hera'],
      ['hubble', 'hubble'], ['mars', 'mars'], ['saturn', 'saturn'],
      ['venus', 'venus'], ['uranus', 'uranus'], ['neptune', 'neptune'],
      ['pluto', 'pluto'], ['moon', 'moon'], ['lunar', 'moon'], ['artemis', 'moon'],
      ['carina', 'carina-nebula'], ['crab nebula', 'crab-nebula'], ['orion', 'orion-nebula'],
      ['andromeda', 'andromeda-m31'], ['black hole', 'sagittarius-a'], ['sun', 'sun'], ['solar', 'sun']
    ];
    for (const [kw, targetId] of rules) {
      if (t.includes(kw) && entityMap.has(targetId)) return targetId;
    }
    return null;
  }

  function formatHighlightDate(isoStr) {
    if (!isoStr) return 'NASA MISSION UPDATE';
    const d = new Date(isoStr);
    if (isNaN(d.getTime())) return String(isoStr).toUpperCase();
    return d.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' }).toUpperCase();
  }

  const FALLBACK_HIGHLIGHTS = [
    {
      title: 'Voyager One Light-Day',
      subtitle: 'INTERSTELLAR MILESTONE · ~173 AU FROM EARTH',
      targetId: 'voyager-1',
      url: 'https://science.nasa.gov/mission/voyager/',
      image: 'https://images-assets.nasa.gov/image/PIA22567/PIA22567~small.jpg'
    },
    {
      title: 'Europa Clipper Earth Gravity Assist',
      subtitle: 'DECEMBER 2026 FLYBY SLINGSHOT TO JUPITER',
      targetId: 'europa-clipper',
      url: 'https://europa.nasa.gov/',
      image: 'https://images-assets.nasa.gov/image/PIA26444/PIA26444~small.jpg'
    },
    {
      title: 'BepiColombo Enters Mercury Orbit',
      subtitle: 'NOVEMBER 2026 · ORBITING ~0.39 AU FROM SUN',
      targetId: 'bepicolombo',
      url: 'https://science.nasa.gov/mission/bepicolombo/',
      image: 'https://images-assets.nasa.gov/image/PIA19216/PIA19216~small.jpg'
    },
    {
      title: 'James Webb Deep Cosmos & Carina Cliffs',
      subtitle: 'INFRARED OBSERVATORY AT SUN–EARTH L2',
      targetId: 'jwst',
      url: 'https://science.nasa.gov/mission/webb/',
      image: 'https://images-assets.nasa.gov/image/PIA25433/PIA25433~small.jpg'
    }
  ];

  function renderHighlights(items, sourceLabel) {
    if (!highlightsListEl) return;
    highlightsListEl.innerHTML = '';
    if (highlightsFeedBadge) highlightsFeedBadge.textContent = sourceLabel;

    items.forEach((item) => {
      const card = document.createElement('div');
      card.className = 'highlight-card';
      const targetRec = item.targetId ? entityMap.get(item.targetId) : null;
      const flyTag = targetRec
        ? `<span class="highlight-fly-tag">Fly to ${targetRec.data.name} (${formatAUShort(targetRec.distSunAU)})</span>`
        : `<span class="highlight-fly-tag">Explore Cosmos</span>`;

      card.innerHTML = `
        <div class="highlight-card-text">
          <div class="highlight-card-title">${item.title}</div>
          <div class="highlight-card-date">${item.subtitle}</div>
          <div class="highlight-card-links">
            ${flyTag}
            ${item.url ? `<a class="highlight-ext-link" href="${item.url}" target="_blank" rel="noopener noreferrer">NASA Story ↗</a>` : ''}
          </div>
        </div>
        ${item.image ? `<img class="highlight-card-thumb" src="${item.image}" alt="" loading="lazy" onerror="this.style.display='none'" />` : ''}
      `;

      const extLink = card.querySelector('.highlight-ext-link');
      if (extLink) {
        extLink.addEventListener('click', (e) => e.stopPropagation());
      }

      card.addEventListener('click', () => {
        if (item.targetId && entityMap.has(item.targetId)) {
          selectAndFlyTo(item.targetId);
        } else {
          setHighlightsOpen(false);
          flyToPreset('outer');
        }
      });

      highlightsListEl.appendChild(card);
    });
  }

  async function fetchNASAHighlights(isManualRefresh = false) {
    if (highlightsFeedBadge) {
      highlightsFeedBadge.textContent = isManualRefresh ? 'REFRESHING...' : 'SYNCING NASA...';
    }
    try {
      // Primary: Live NASA news feed via CORS-enabled Spaceflight News API v4 (filtered to NASA)
      const res = await fetch('https://api.spaceflightnewsapi.net/v4/articles/?news_site=NASA&limit=6');
      if (res.ok) {
        const json = await res.json();
        if (json && Array.isArray(json.results) && json.results.length > 0) {
          const items = json.results.map((art) => ({
            title: art.title,
            subtitle: `${formatHighlightDate(art.published_at)} · ${art.news_site || 'NASA'}`,
            targetId: matchTargetFromText(`${art.title} ${art.summary}`),
            url: art.url,
            image: art.image_url
          }));
          renderHighlights(items, 'LIVE NASA API');
          return;
        }
      }
    } catch (_) {
      // Fall through to official NASA Images API
    }

    try {
      const nasaRes = await fetch('https://images-api.nasa.gov/search?q=voyager+europa+webb+nebula&media_type=image&year_start=2024&page_size=6');
      if (nasaRes.ok) {
        const nasaJson = await nasaRes.json();
        const rawItems = (nasaJson.collection && nasaJson.collection.items) || [];
        if (rawItems.length > 0) {
          const items = rawItems.slice(0, 6).map((entry) => {
            const meta = (entry.data && entry.data[0]) || {};
            const thumb = (entry.links && entry.links[0] && entry.links[0].href) || '';
            return {
              title: meta.title || 'NASA Mission Highlight',
              subtitle: `${formatHighlightDate(meta.date_created)} · NASA IMAGE ARCHIVE`,
              targetId: matchTargetFromText(`${meta.title || ''} ${meta.description || ''}`),
              url: meta.nasa_id ? `https://images.nasa.gov/details/${meta.nasa_id}` : 'https://science.nasa.gov/',
              image: thumb
            };
          });
          renderHighlights(items, 'LIVE NASA ARCHIVE');
          return;
        }
      }
    } catch (_) {
      // Offline / network blocked fallback
    }

    renderHighlights(FALLBACK_HIGHLIGHTS, 'MISSION MILESTONES');
  }

  renderHighlights(FALLBACK_HIGHLIGHTS, 'SYNCING NASA...');
  fetchNASAHighlights(false);

  if (toggleInfoMinBtn) {
    toggleInfoMinBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      setInfoMinimized(!infoPanelEl.classList.contains('minimized'));
    });
  }

  document.getElementById('info-header').addEventListener('click', () => {
    if (infoPanelEl.classList.contains('minimized')) {
      setInfoMinimized(false);
    }
  });

  document.getElementById('btn-fly-target').addEventListener('click', () => {
    if (state.selectedId) selectAndFlyTo(state.selectedId, true);
  });

  document.getElementById('btn-overview').addEventListener('click', () => {
    flyToPreset('outer');
  });

  // Time Controls
  const playBtn = document.getElementById('btn-play-pause');
  playBtn.addEventListener('click', () => {
    state.paused = !state.paused;
    playBtn.textContent = state.paused ? '▶' : '❚❚';
  });

  const rateLabels = {
    '-86400': 'Reverse 1 day/s',
    '1': 'Real-Time (1×)',
    '3600': '1 Hour / sec',
    '86400': '1 Day / sec',
    '604800': '1 Week / sec',
    '2592000': '1 Month / sec'
  };

  function setTimeRate(rate) {
    state.timeRateSecPerSec = rate;
    state.paused = false;
    playBtn.textContent = '❚❚';
    document.getElementById('sim-rate-label').textContent = rateLabels[String(rate)] || '';
    document.querySelectorAll('.speed-btn[data-rate]').forEach((b) => {
      b.classList.toggle('active', Number(b.dataset.rate) === rate);
    });
  }

  document.querySelectorAll('.speed-btn[data-rate]').forEach((btn) => {
    btn.addEventListener('click', () => setTimeRate(Number(btn.dataset.rate)));
  });

  const cycleRates = [1, 3600, 86400, 604800, 2592000, -86400];
  document.getElementById('btn-cycle-speed').addEventListener('click', () => {
    const idx = cycleRates.indexOf(state.timeRateSecPerSec);
    const nextRate = cycleRates[(idx + 1) % cycleRates.length];
    setTimeRate(nextRate);
  });

  function resetToLiveNow() {
    state.simDateMs = Date.now();
    updateAllPositions(0, 0);
    refreshLiveAUReadouts();
  }

  document.getElementById('btn-live-now').addEventListener('click', resetToLiveNow);
  document.getElementById('btn-mobile-live').addEventListener('click', resetToLiveNow);

  document.querySelectorAll('.preset-btn[data-preset]').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (window.innerWidth <= 1024) setExplorerOpen(false);
      flyToPreset(btn.dataset.preset);
    });
  });

  function syncLayoutOffsets() {
    const topBar = document.getElementById('top-bar');
    const bottomDock = document.getElementById('bottom-dock');
    if (topBar) {
      const topOffset = Math.ceil(topBar.getBoundingClientRect().bottom + 10);
      document.documentElement.style.setProperty('--panels-top', `${topOffset}px`);
    }
    if (bottomDock) {
      const bottomOffset = Math.ceil(window.innerHeight - bottomDock.getBoundingClientRect().top + 10);
      document.documentElement.style.setProperty('--panels-bottom', `${Math.max(bottomOffset, 72)}px`);
    }
  }

  if (typeof ResizeObserver !== 'undefined') {
    const layoutObserver = new ResizeObserver(syncLayoutOffsets);
    const tb = document.getElementById('top-bar');
    const bd = document.getElementById('bottom-dock');
    if (tb) layoutObserver.observe(tb);
    if (bd) layoutObserver.observe(bd);
  }
  syncLayoutOffsets();

  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
    syncLayoutOffsets();
  });

  window.addEventListener('keydown', (e) => {
    if (document.activeElement && document.activeElement.tagName === 'INPUT') return;
    if (e.code === 'Space') {
      e.preventDefault();
      state.paused = !state.paused;
      playBtn.textContent = state.paused ? '▶' : '❚❚';
    } else if (e.code === 'Escape') {
      const tourEl = document.getElementById('tour-overlay');
      if (tourEl && !tourEl.classList.contains('hidden')) {
        closeTour();
        return;
      }
      const highlightsPanel = document.getElementById('highlights-panel');
      if (highlightsPanel && !highlightsPanel.classList.contains('hidden')) {
        setHighlightsOpen(false);
        return;
      }
      if (state.selectedId) {
        state.selectedId = null;
        setInfoMinimized(false);
        document.getElementById('info-panel').classList.add('hidden');
        syncHighlightsFabVisibility();
        updateExplorerSelection();
      }
    }
  });

  // ==================== BRIEF WELCOME TOUR (EVERY OPEN) ====================
  const tourOverlay = document.getElementById('tour-overlay');
  let tourStep = 0;

  function clearTourHighlights() {
    document.querySelectorAll('.tour-pulse').forEach((el) => el.classList.remove('tour-pulse'));
  }

  function closeTour() {
    clearTourHighlights();
    if (tourOverlay) tourOverlay.classList.add('hidden');
  }

  function getTourSteps() {
    const isPhone = window.innerWidth <= 1024;
    return [
      {
        title: '1. Explore the 3D Cosmos',
        html: isPhone
          ? `Move freely around planets, missions, and nebulae.
             <div class="tour-row"><strong>Phone / Touch:</strong> 1-finger drag to orbit · Pinch to zoom · 2-finger drag to pan.</div>
             <div class="tour-row"><strong>Larger Displays:</strong> Left-drag to orbit · Scroll to zoom · Right-drag to pan.</div>`
          : `Move freely around planets, missions, and nebulae.
             <div class="tour-row"><strong>Desktop / Mouse:</strong> Left-drag to orbit · Scroll to zoom · Right-drag to pan.</div>
             <div class="tour-row"><strong>Phone / Touch:</strong> 1-finger drag to orbit · Pinch to zoom · 2-finger drag to pan.</div>`,
        highlightSelectors: []
      },
      {
        title: '2. Click Any Target for Live AU',
        html: `Tap or click any <strong>planet, active/past spacecraft, or nebula/galaxy</strong> (or its label) to fly smoothly there and read its live distance from the Sun and Earth in <strong>Astronomical Units (AU)</strong>.`,
        highlightSelectors: []
      },
      {
        title: '3. Missions, Scale & Time Speed',
        html: isPhone
          ? `<div class="tour-row"><strong>Tap ☰ (top-right):</strong> Search, filter Active/Past missions &amp; Nebulae, or toggle <em>Balanced / True AU</em> scale.</div>
             <div class="tour-row"><strong>Bottom Bar:</strong> Pause or tap <em>Speed ↻</em> to speed up orbital time.</div>`
          : `<div class="tour-row"><strong>Top Bar &amp; Explorer:</strong> Filter Active/Past missions or Nebulae &amp; Galaxies, search targets, and toggle <em>Balanced / True AU</em> scale.</div>
             <div class="tour-row"><strong>Bottom Dock:</strong> Adjust time speed (Real 1× up to 1 mo/s) or jump to Interstellar &amp; Deep Cosmos views.</div>`,
        highlightSelectors: isPhone ? ['#btn-mobile-menu', '#bottom-dock'] : ['#top-bar', '#bottom-dock']
      }
    ];
  }

  function renderTourStep() {
    const steps = getTourSteps();
    const current = steps[tourStep];
    document.getElementById('tour-step-badge').textContent = `${tourStep + 1} / ${steps.length}`;
    document.getElementById('tour-title').textContent = current.title;
    document.getElementById('tour-body').innerHTML = current.html;

    const dotsEl = document.getElementById('tour-dots');
    dotsEl.innerHTML = '';
    steps.forEach((_, idx) => {
      const dot = document.createElement('span');
      dot.className = `tour-dot ${idx === tourStep ? 'active' : ''}`;
      dotsEl.appendChild(dot);
    });

    const prevBtn = document.getElementById('btn-tour-prev');
    const nextBtn = document.getElementById('btn-tour-next');
    prevBtn.style.visibility = tourStep === 0 ? 'hidden' : 'visible';
    nextBtn.textContent = tourStep === steps.length - 1 ? 'Start Exploring' : 'Next';

    clearTourHighlights();
    current.highlightSelectors.forEach((sel) => {
      const el = document.querySelector(sel);
      if (el) el.classList.add('tour-pulse');
    });
  }

  document.getElementById('btn-tour-skip').addEventListener('click', closeTour);
  document.getElementById('btn-tour-prev').addEventListener('click', () => {
    if (tourStep > 0) {
      tourStep--;
      renderTourStep();
    }
  });
  document.getElementById('btn-tour-next').addEventListener('click', () => {
    const steps = getTourSteps();
    if (tourStep < steps.length - 1) {
      tourStep++;
      renderTourStep();
    } else {
      closeTour();
    }
  });
  tourOverlay.addEventListener('click', (e) => {
    if (e.target === tourOverlay) closeTour();
  });

  renderTourStep();

  // ==================== MAIN ANIMATION LOOP ====================
  rebuildScaledStaticGeometry();
  updateAllPositions(0);
  applyVisibility();
  renderExplorerList();

  let prevTime = performance.now();

  function animate(now) {
    requestAnimationFrame(animate);
    const dtSec = Math.min((now - prevTime) / 1000, 0.1);
    prevTime = now;

    // Remember selected object's position before advancing time for smooth tracking
    let prevTargetPos = null;
    if (state.selectedId && !state.flyAnim) {
      const sel = entityMap.get(state.selectedId);
      if (sel) prevTargetPos = sel.worldPos.clone();
    }

    let simDeltaDays = 0;
    if (!state.paused) {
      const simDeltaMs = state.timeRateSecPerSec * dtSec * 1000;
      state.simDateMs += simDeltaMs;
      simDeltaDays = simDeltaMs / 86400000;
    }

    updateAllPositions(dtSec, simDeltaDays);

    // Smooth camera tracking of moving selected planet/spacecraft
    if (prevTargetPos && state.selectedId) {
      const sel = entityMap.get(state.selectedId);
      if (sel) {
        const delta = sel.worldPos.clone().sub(prevTargetPos);
        camera.position.add(delta);
        controls.target.add(delta);
      }
    }

    // Smooth Cubic-Out Camera Flight
    if (state.flyAnim) {
      const t = Math.min((now - state.flyAnim.startTime) / state.flyAnim.duration, 1);
      const ease = 1 - Math.pow(1 - t, 3);
      // Re-anchor destination if target moved during flight
      if (state.selectedId) {
        const sel = entityMap.get(state.selectedId);
        if (sel) {
          const drift = sel.worldPos.clone().sub(state.flyAnim.toTarget);
          state.flyAnim.toTarget.add(drift);
          state.flyAnim.toPos.add(drift);
        }
      }
      camera.position.lerpVectors(state.flyAnim.fromPos, state.flyAnim.toPos, ease);
      controls.target.lerpVectors(state.flyAnim.fromTarget, state.flyAnim.toTarget, ease);
      if (t >= 1) state.flyAnim = null;
    }

    controls.update();
    renderer.render(scene, camera);
    updateProjectedLabels();

    if (now - state.lastUITick > 220) {
      state.lastUITick = now;
      const d = new Date(state.simDateMs);
      document.getElementById('sim-date').textContent = d.toISOString().slice(0, 19).replace('T', ' ');
      refreshLiveAUReadouts();
    }
  }

  requestAnimationFrame(animate);
})();
