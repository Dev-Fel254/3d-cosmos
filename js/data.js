/**
 * Cosmos 3D — Astronomical & Space Mission Dataset
 * Reference Epoch: J2000.0 (2000-01-01 12:00:00 UTC)
 * All distances computed in Astronomical Units (AU), kilometers, and light-time.
 */

window.COSMOS_DATA = (function () {
  const AU_KM = 149597870.7;
  const LIGHT_SPEED_KMS = 299792.458;
  const AU_LIGHT_MINUTES = AU_KM / (LIGHT_SPEED_KMS * 60); // ~8.31675 min
  const J2000_MS = Date.UTC(2000, 0, 1, 12, 0, 0);
  const DEG2RAD = Math.PI / 180;

  function dateToJ2000Days(date) {
    return (date.getTime() - J2000_MS) / 86400000;
  }

  /**
   * Solve Kepler's equation M = E - e * sin(E) via Newton-Raphson
   */
  function solveKepler(M, e) {
    let E = M;
    for (let i = 0; i < 8; i++) {
      const dE = (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E));
      E -= dE;
      if (Math.abs(dE) < 1e-7) break;
    }
    return E;
  }

  /**
   * Compute 3D heliocentric position in AU (ecliptic coordinates: X-Z plane = ecliptic, Y = ecliptic north)
   */
  function keplerToHeliocentricAU(orb, daysSinceJ2000) {
    if (!orb || orb.a === 0) return { x: 0, y: 0, z: 0 };
    const periodDays = orb.periodDays || Math.pow(orb.a, 1.5) * 365.25636;
    const n = (2 * Math.PI) / periodDays; // mean motion rad/day
    const M0 = (orb.M0 || 0) * DEG2RAD;
    const M = ((M0 + n * daysSinceJ2000) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI);
    const e = orb.e || 0;
    const E = solveKepler(M, e);

    const xv = orb.a * (Math.cos(E) - e);
    const yv = orb.a * Math.sqrt(1 - e * e) * Math.sin(E);

    const v = Math.atan2(yv, xv);
    const r = Math.sqrt(xv * xv + yv * yv);

    const i = (orb.i || 0) * DEG2RAD;
    const omega = (orb.w || 0) * DEG2RAD;
    const Omega = (orb.O || 0) * DEG2RAD;

    const u = v + omega;
    const cosO = Math.cos(Omega);
    const sinO = Math.sin(Omega);
    const cosu = Math.cos(u);
    const sinu = Math.sin(u);
    const cosi = Math.cos(i);
    const sini = Math.sin(i);

    // Ecliptic X, Y_ecl, Z_ecl -> Three.js (x = X_ecl, y = Z_ecl_north, z = -Y_ecl)
    const xEcl = r * (cosO * cosu - sinO * sinu * cosi);
    const yEcl = r * (sinO * cosu + cosO * sinu * cosi);
    const zEcl = r * (sinu * sini);

    return { x: xEcl, y: zEcl, z: -yEcl };
  }

  /**
   * Sample an entire closed elliptical orbit in AU for 3D line rendering
   */
  function sampleOrbitAU(orb, segments = 180) {
    const pts = [];
    const periodDays = orb.periodDays || Math.pow(orb.a, 1.5) * 365.25636;
    for (let s = 0; s <= segments; s++) {
      const d = (s / segments) * periodDays;
      pts.push(keplerToHeliocentricAU(orb, d));
    }
    return pts;
  }

  /**
   * Perceptual / Balanced radial mapping (NASA Eyes style) vs True Linear AU mapping
   * Maps a true radius in AU to 3D scene units.
   */
  function auToSceneRadius(au, mode) {
    if (au <= 0) return 0;
    if (mode === 'linear') {
      // 1 AU = 24 scene units (Earth at 24, Neptune at 722, Voyager 1 at 4140)
      return au * 24;
    }
    // Balanced logarithmic-power curve: inner solar system roomy, outer & 175 AU reachable
    // 0.39 AU -> ~15, 1 AU -> ~28, 5.2 AU -> ~74, 30 AU -> ~192, 121 AU -> ~380, 173 AU -> ~452
    return 28 * Math.pow(au, 0.545);
  }

  function mapAUVectorToScene(vecAU, mode) {
    const r = Math.sqrt(vecAU.x * vecAU.x + vecAU.y * vecAU.y + vecAU.z * vecAU.z);
    if (r < 1e-8) return { x: 0, y: 0, z: 0 };
    const sr = auToSceneRadius(r, mode);
    const scale = sr / r;
    return { x: vecAU.x * scale, y: vecAU.y * scale, z: vecAU.z * scale };
  }

  // Approximate J2000 Keplerian elements (accurate for interactive visualization & Dec 2026 positions)
  const CELESTIAL_BODIES = [
    {
      id: 'sun',
      name: 'The Sun',
      category: 'star',
      badge: 'G2V Main-Sequence Star',
      color: '#ffaa33',
      visualRadius: { balanced: 4.8, linear: 2.2 },
      orbit: null,
      tiltDeg: 7.25,
      rotationDays: 25.38,
      stats: {
        diameter: '1,392,700 km (109× Earth)',
        mass: '1.989 × 10³⁰ kg (99.86% of Solar System)',
        surfaceTemp: '5,778 K (Corona > 1,000,000 K)',
        orbitalPeriod: '230 Myr (Galactic Orbit)',
        speed: '220 km/s around Milky Way',
        age: '4.603 Billion Years'
      },
      summary: 'The gravitational and radiative heart of our solar system. Nuclear fusion in its 15-million-kelvin core converts 600 million tons of hydrogen into helium every second, powering planetary climates and driving the solar wind all the way out to the Heliopause at ~121 AU.',
      highlights: [
        'Contains 99.86% of the entire mass of the Solar System.',
        'Sunlight takes 8 minutes 19 seconds to travel 1.00 AU to Earth.',
        'Currently studied up close by NASA’s Parker Solar Probe inside the solar corona.'
      ]
    },
    {
      id: 'mercury',
      name: 'Mercury',
      category: 'planet',
      badge: 'Terrestrial Planet',
      color: '#b4afa8',
      visualRadius: { balanced: 0.62, linear: 0.35 },
      orbit: { a: 0.387098, e: 0.20563, i: 7.005, O: 48.331, w: 29.124, M0: 174.796, periodDays: 87.969 },
      tiltDeg: 0.03,
      rotationDays: 58.65,
      stats: {
        semiMajorAxis: '0.387 AU (57.9M km)',
        orbitalPeriod: '87.97 Earth Days',
        diameter: '4,879 km',
        meanSpeed: '47.36 km/s',
        moons: '0',
        temperature: '-180°C to +430°C'
      },
      summary: 'The smallest and innermost planet in the Solar System, zipping around the Sun in just 88 days on the most eccentric planetary orbit. Its ancient, heavily cratered crust hides an enormous iron core making up ~85% of the planet’s radius.',
      highlights: [
        'BepiColombo (ESA/JAXA) entered orbit around Mercury on November 21, 2026.',
        'A solar day on Mercury lasts 176 Earth days — twice as long as its year.',
        'Permanently shadowed polar craters harbor water ice despite scorching daytime heat.'
      ]
    },
    {
      id: 'venus',
      name: 'Venus',
      category: 'planet',
      badge: 'Terrestrial Planet',
      color: '#e6bb7a',
      visualRadius: { balanced: 0.96, linear: 0.55 },
      orbit: { a: 0.723332, e: 0.00677, i: 3.395, O: 76.680, w: 54.884, M0: 50.115, periodDays: 224.701 },
      tiltDeg: 177.36,
      rotationDays: -243.02,
      stats: {
        semiMajorAxis: '0.723 AU (108.2M km)',
        orbitalPeriod: '224.70 Earth Days',
        diameter: '12,104 km',
        meanSpeed: '35.02 km/s',
        moons: '0',
        temperature: '+464°C (Mean Surface)'
      },
      summary: 'Earth’s near-twin in size and bulk density, wrapped in a crushing carbon-dioxide atmosphere and sulfuric-acid clouds. A runaway greenhouse effect makes Venus the hottest planet in the Solar System — hot enough to melt lead.',
      highlights: [
        'Rotates backwards (retrograde) so the Sun rises in the west and sets in the east.',
        'Magellan radar-mapped 98% of its volcanic plains and highland continents in the 1990s.',
        'Atmosphere pressure at the surface is 92 times Earth’s — equivalent to 900m underwater.'
      ]
    },
    {
      id: 'earth',
      name: 'Earth',
      category: 'planet',
      badge: 'Terrestrial Ocean World',
      color: '#4ea4ff',
      visualRadius: { balanced: 1.05, linear: 0.60 },
      orbit: { a: 1.000001, e: 0.01671, i: 0.000, O: -11.261, w: 114.208, M0: 357.517, periodDays: 365.256 },
      tiltDeg: 23.44,
      rotationDays: 0.997,
      stats: {
        semiMajorAxis: '1.000 AU (149.6M km)',
        orbitalPeriod: '365.256 Days',
        diameter: '12,742 km',
        meanSpeed: '29.78 km/s',
        moons: '1 (The Moon)',
        temperature: '+15°C (Global Mean)'
      },
      summary: 'Our home planet and the defining reference unit of the Astronomical Unit (1.000 AU = mean Earth–Sun distance). Liquid surface oceans, a nitrogen-oxygen atmosphere, and a protective magnetosphere sustain the only known biosphere in the cosmos.',
      highlights: [
        '1 Astronomical Unit (AU) = 149,597,870.7 km — the baseline yardstick of solar-system scale.',
        'Serves as the launchpad and gravity-assist slingshot hub for deep-space missions like Europa Clipper and JUICE.',
        'Visited by Voyager 1’s famous "Pale Blue Dot" portrait from 40 AU away in 1990.'
      ],
      moons: [
        {
          id: 'moon',
          name: 'The Moon (Luna)',
          badge: 'Natural Satellite',
          color: '#cfd4dc',
          visualRadius: 0.28,
          orbitRadiusScene: 2.35,
          periodDays: 27.32,
          stats: {
            distanceFromEarth: '0.00257 AU (384,400 km)',
            orbitalPeriod: '27.32 Days',
            diameter: '3,474 km',
            lightTimeFromEarth: '1.28 Seconds'
          },
          summary: 'Earth’s sole natural satellite and the only world beyond Earth ever walked on by humans. Formed ~4.5 billion years ago from a giant protoplanetary impact, the Moon stabilizes Earth’s axial tilt and drives ocean tides.'
        }
      ]
    },
    {
      id: 'mars',
      name: 'Mars',
      category: 'planet',
      badge: 'Terrestrial Planet',
      color: '#e06d44',
      visualRadius: { balanced: 0.78, linear: 0.44 },
      orbit: { a: 1.523679, e: 0.09340, i: 1.850, O: 49.558, w: 286.502, M0: 19.373, periodDays: 686.980 },
      tiltDeg: 25.19,
      rotationDays: 1.026,
      stats: {
        semiMajorAxis: '1.524 AU (227.9M km)',
        orbitalPeriod: '687 Earth Days',
        diameter: '6,779 km',
        meanSpeed: '24.07 km/s',
        moons: '2 (Phobos, Deimos)',
        temperature: '-65°C (Mean Surface)'
      },
      summary: 'The Red Planet — a cold desert world sculpted by ancient river deltas, the Solar System’s tallest volcano (Olympus Mons, 21.9 km), and the 4,000-km Valles Marineris canyon. Iron-oxide dust gives Mars its signature rust hue.',
      highlights: [
        'Explored by Viking 1 & 2, Curiosity, Perseverance, Ingenuity, and a fleet of orbiters.',
        'Mars’s elliptical orbit causes its distance from Earth to swing between 0.37 AU and 2.68 AU.',
        'Served as a key May 2026 gravity-assist slingshot for NASA’s Psyche mission.'
      ]
    },
    {
      id: 'ceres',
      name: '1 Ceres',
      category: 'dwarf',
      badge: 'Dwarf Planet · Asteroid Belt',
      color: '#9b968f',
      visualRadius: { balanced: 0.44, linear: 0.25 },
      orbit: { a: 2.7675, e: 0.0758, i: 10.593, O: 80.305, w: 73.597, M0: 77.372, periodDays: 1681.6 },
      tiltDeg: 4.0,
      rotationDays: 0.378,
      stats: {
        semiMajorAxis: '2.768 AU (414.0M km)',
        orbitalPeriod: '4.60 Earth Years',
        diameter: '939 km',
        meanSpeed: '17.90 km/s',
        moons: '0',
        temperature: '-105°C (Mean Surface)'
      },
      summary: 'The largest object in the Main Asteroid Belt and the only dwarf planet in the inner Solar System. NASA’s Dawn mission discovered bright sodium-carbonate brine deposits in Occator Crater, pointing to a subsurface cryo-brine reservoir.',
      highlights: [
        'Accounts for roughly a third of the total mass of the entire Asteroid Belt.',
        'Orbited by NASA’s ion-propelled Dawn spacecraft from 2015 until 2018.'
      ]
    },
    {
      id: 'jupiter',
      name: 'Jupiter',
      category: 'planet',
      badge: 'Gas Giant',
      color: '#d9a87e',
      visualRadius: { balanced: 2.35, linear: 1.35 },
      orbit: { a: 5.2044, e: 0.0489, i: 1.303, O: 100.464, w: 273.867, M0: 20.020, periodDays: 4332.59 },
      tiltDeg: 3.13,
      rotationDays: 0.4135,
      stats: {
        semiMajorAxis: '5.204 AU (778.5M km)',
        orbitalPeriod: '11.86 Earth Years',
        diameter: '139,820 km (11× Earth)',
        meanSpeed: '13.07 km/s',
        moons: '95 Confirmed',
        temperature: '-110°C (1-bar Cloud Tops)'
      },
      summary: 'The king of planets — a massive hydrogen-helium gas giant more than twice as massive as all other planets combined. Its rapid 9.9-hour rotation whips ammonia clouds into fierce jet streams and the centuries-old Great Red Spot anticyclone.',
      highlights: [
        'Currently orbited by NASA’s Juno spacecraft (studying its deep interior and polar auroras).',
        'Destination of both NASA’s Europa Clipper (arriving 2030) and ESA’s JUICE (arriving 2031).',
        'Its immense gravity acts as a cosmic slingshot, accelerating Voyager, Pioneer, and New Horizons toward the outer cosmos.'
      ],
      moons: [
        {
          id: 'io',
          name: 'Io',
          badge: 'Galilean Moon',
          color: '#f2d36b',
          visualRadius: 0.24,
          orbitRadiusScene: 3.45,
          periodDays: 1.77,
          stats: {
            distanceFromJupiter: '421,700 km (5.20 AU from Sun)',
            orbitalPeriod: '1.77 Days',
            diameter: '3,643 km'
          },
          summary: 'The most volcanically active body in the Solar System, kneaded by intense tidal heating between Jupiter and Europa.'
        },
        {
          id: 'europa',
          name: 'Europa',
          badge: 'Galilean Ocean Moon',
          color: '#c9d7e3',
          visualRadius: 0.22,
          orbitRadiusScene: 4.35,
          periodDays: 3.55,
          stats: {
            distanceFromJupiter: '671,100 km (5.20 AU from Sun)',
            orbitalPeriod: '3.55 Days',
            diameter: '3,122 km'
          },
          summary: 'A cracked icy world concealing a global saltwater ocean beneath its crust containing twice the water of all Earth’s oceans combined — primary target of Europa Clipper.'
        }
      ]
    },
    {
      id: 'saturn',
      name: 'Saturn',
      category: 'planet',
      badge: 'Ringed Gas Giant',
      color: '#e5cb94',
      visualRadius: { balanced: 1.95, linear: 1.15 },
      hasRings: true,
      orbit: { a: 9.5826, e: 0.0565, i: 2.485, O: 113.665, w: 339.392, M0: 317.020, periodDays: 10759.22 },
      tiltDeg: 26.73,
      rotationDays: 0.444,
      stats: {
        semiMajorAxis: '9.583 AU (1.43B km)',
        orbitalPeriod: '29.45 Earth Years',
        diameter: '116,460 km (Rings span 282,000 km)',
        meanSpeed: '9.68 km/s',
        moons: '146 Confirmed',
        temperature: '-140°C (1-bar Cloud Tops)'
      },
      summary: 'Famous for its dazzling ring system of billions of water-ice and rock fragments, Saturn is a low-density gas giant crowned by a bizarre hexagonal jet stream at its north pole. Explored for 13 extraordinary years by the Cassini–Huygens mission.',
      highlights: [
        'Its largest moon Titan has a thick nitrogen atmosphere and liquid methane rivers and seas.',
        'Enceladus vents water-ice plumes from a warm subsurface ocean directly into Saturn’s E ring.',
        'Saturn’s mean density (0.687 g/cm³) is lower than liquid water.'
      ],
      moons: [
        {
          id: 'titan',
          name: 'Titan',
          badge: 'Moon of Saturn',
          color: '#e2a856',
          visualRadius: 0.30,
          orbitRadiusScene: 5.0,
          periodDays: 15.95,
          stats: {
            distanceFromSaturn: '1,221,870 km (9.58 AU from Sun)',
            orbitalPeriod: '15.95 Days',
            diameter: '5,149 km'
          },
          summary: 'Larger than Mercury and wrapped in a golden nitrogen-methane haze. ESA’s Huygens probe landed on Titan’s frozen hydrocarbon plains in 2005.'
        }
      ]
    },
    {
      id: 'uranus',
      name: 'Uranus',
      category: 'planet',
      badge: 'Ice Giant',
      color: '#7edce2',
      visualRadius: { balanced: 1.38, linear: 0.80 },
      hasFaintRing: true,
      orbit: { a: 19.2184, e: 0.0472, i: 0.773, O: 74.006, w: 96.998, M0: 142.238, periodDays: 30688.5 },
      tiltDeg: 97.77,
      rotationDays: -0.718,
      stats: {
        semiMajorAxis: '19.22 AU (2.87B km)',
        orbitalPeriod: '84.02 Earth Years',
        diameter: '50,724 km',
        meanSpeed: '6.80 km/s',
        moons: '28 Confirmed',
        temperature: '-195°C (Coldest Planetary Atmosphere)'
      },
      summary: 'A pale cyan ice giant composed mostly of water, ammonia, and methane ices above a rocky core. Knocked onto its side by a colossal ancient collision, Uranus rolls around the Sun with a 97.8° axial tilt, creating 42-year-long polar seasons.',
      highlights: [
        'Visited only once in human history — by NASA’s Voyager 2 flyby in January 1986.',
        'Possesses 13 narrow, dark rings and a lopsided magnetic field tilted 59° from its spin axis.'
      ]
    },
    {
      id: 'neptune',
      name: 'Neptune',
      category: 'planet',
      badge: 'Ice Giant',
      color: '#4674ff',
      visualRadius: { balanced: 1.34, linear: 0.78 },
      orbit: { a: 30.1104, e: 0.0086, i: 1.770, O: 131.784, w: 273.187, M0: 256.228, periodDays: 60195.0 },
      tiltDeg: 28.32,
      rotationDays: 0.671,
      stats: {
        semiMajorAxis: '30.11 AU (4.50B km)',
        orbitalPeriod: '164.8 Earth Years',
        diameter: '49,244 km',
        meanSpeed: '5.43 km/s',
        moons: '16 Confirmed (Triton)',
        temperature: '-200°C (1-bar Level)'
      },
      summary: 'The outermost major planet, patrolling 30 AU from the Sun in deep cobalt twilight. Driven by internal heat, Neptune unleashes the fastest supersonic winds in the Solar System — exceeding 2,100 km/h across its methane cloud decks.',
      highlights: [
        'First planet predicted by mathematics (Le Verrier & Adams, 1846) before being seen in a telescope.',
        'Sunlight at Neptune is 900 times dimmer than on Earth (~4 hours 10 minutes light-travel time).',
        'Visited only by Voyager 2 in August 1989, which discovered active nitrogen geysers on Triton.'
      ]
    },
    {
      id: 'pluto',
      name: 'Pluto',
      category: 'dwarf',
      badge: 'Dwarf Planet · Kuiper Belt',
      color: '#d8b79e',
      visualRadius: { balanced: 0.45, linear: 0.25 },
      orbit: { a: 39.482, e: 0.2488, i: 17.16, O: 110.299, w: 113.834, M0: 14.53, periodDays: 90560.0 },
      tiltDeg: 122.53,
      rotationDays: 6.387,
      stats: {
        semiMajorAxis: '39.48 AU (29.7–49.3 AU)',
        orbitalPeriod: '247.9 Earth Years',
        diameter: '2,377 km',
        meanSpeed: '4.67 km/s',
        moons: '5 (Charon, Styx, Nix, Kerberos, Hydra)',
        temperature: '-229°C (Mean Surface)'
      },
      summary: 'The iconic king of the Kuiper Belt, revealed in stunning detail by NASA’s New Horizons flyby in 2015. Pluto boasts towering water-ice mountains, a vast nitrogen-glacier heart (Tombaugh Regio), and a tenuous blue nitrogen haze.',
      highlights: [
        'Follows an inclined (17.2°) elliptical orbit ranging from 29.7 AU to 49.3 AU.',
        'Forms a binary system with Charon; their shared center of mass lies in space outside Pluto.'
      ]
    }
  ];

  /**
   * Cosmic Regions & Deep-Cosmos Landmarks
   */
  const COSMIC_LANDMARKS = [
    {
      id: 'asteroid-belt',
      name: 'Main Asteroid Belt',
      category: 'cosmos',
      badge: 'Circumstellar Disc · 2.2–3.2 AU',
      color: '#a89f91',
      auPos: { x: -2.4, y: 0.05, z: 1.4 }, // ~2.78 AU
      stats: {
        distanceFromSun: '2.2 to 3.2 AU',
        width: '~1.0 AU (150M km)',
        objects: '1.1M+ Asteroids > 1 km',
        totalMass: '~3% of Earth’s Moon'
      },
      summary: 'A vast torus of rocky and metallic remnants between Mars and Jupiter that never coalesced into a planet due to Jupiter’s gravitational perturbations. Traversed safely by Pioneer 10, Voyager, Juno, Dawn, Lucy, and Psyche.',
      highlights: [
        'Contrary to sci-fi depictions, asteroids are separated by millions of kilometers on average.',
        'Home to dwarf planet Ceres and giant protoplanets Vesta, Pallas, and Hygiea.'
      ]
    },
    {
      id: 'kuiper-belt',
      name: 'Kuiper Belt',
      category: 'cosmos',
      badge: 'Icy Outer Frontier · 30–55 AU',
      color: '#6fb4e8',
      auPos: { x: 35.0, y: 1.2, z: -22.0 }, // ~41.3 AU
      stats: {
        distanceFromSun: '30 to 55 AU',
        lightTimeFromSun: '4.1 to 7.6 Hours',
        knownWorlds: 'Pluto, Eris, Haumea, Makemake, Arrokoth',
        composition: 'Frozen Volatiles (CH₄, NH₃, H₂O)'
      },
      summary: 'A frigid doughnut-shaped frontier beyond Neptune filled with hundreds of thousands of icy bodies left over from the Solar System’s birth 4.6 billion years ago. Currently being traversed by NASA’s New Horizons spacecraft.',
      highlights: [
        '20 times wider and 20–200 times more massive than the Main Asteroid Belt.',
        'Source of most short-period comets that dive into the inner Solar System.'
      ]
    },
    {
      id: 'heliopause',
      name: 'Heliopause (Interstellar Boundary)',
      category: 'cosmos',
      badge: 'Cosmic Boundary · ~121 AU',
      color: '#4de1ff',
      auPos: { x: 88.0, y: 26.0, z: -79.0 }, // ~121 AU
      radiusAU: 121,
      stats: {
        distanceFromSun: '~121 AU (~18.1 Billion km)',
        lightTimeFromSun: '~16.8 Hours',
        crossedBy: 'Voyager 1 (2012) & Voyager 2 (2018)',
        phenomenon: 'Solar Wind Meets Interstellar Medium'
      },
      summary: 'The magnetic and plasma bubble marking the outer edge of the Sun’s heliosphere. Here, the outward pressure of the solar wind is finally halted by the cold, dense plasma of interstellar space inside the Milky Way’s Orion Arm.',
      highlights: [
        'Voyager 1 crossed the Heliopause on August 25, 2012 at ~121.6 AU.',
        'Voyager 2 crossed it on November 5, 2018 at ~119 AU.',
        'Beyond this boundary, cosmic radiation from distant supernovae surges dramatically.'
      ]
    },
    {
      id: 'oort-proxima',
      name: 'Oort Cloud & Proxima Centauri',
      category: 'cosmos',
      badge: 'Interstellar Cosmos · 2,000 – 268,770 AU',
      color: '#c79dff',
      auPos: { x: -165.0, y: 95.0, z: 145.0 }, // Placed on outer cosmic marker sphere (~240 AU visual ring, labeled with true 2,000–268,770 AU)
      displayAUOverride: 268770,
      stats: {
        oortCloudSpan: '2,000 to 100,000 AU',
        nearestStar: 'Proxima Centauri (268,770 AU / 4.24 ly)',
        milkyWayCenter: 'Sagittarius A* (~1.69B AU / 26,670 ly)',
        voyagerArrivalTime: '~73,000 Years (at 17 km/s)'
      },
      summary: 'Zooming past the Heliopause reveals our Solar System’s place in the broader Milky Way cosmos. Thousands of AU outward lies the spherical Oort Cloud of icy comets, and at 268,770 AU (4.24 light-years) shines Proxima Centauri, our nearest stellar neighbor.',
      highlights: [
        'Even at Voyager 1’s blistering 61,000 km/h speed, reaching 1 light-year (63,241 AU) takes ~17,500 years.',
        'Our entire Solar System orbits the Milky Way’s supermassive black hole Sagittarius A* every 230 million years.'
      ]
    },
    {
      id: 'carina-nebula',
      name: 'Carina Nebula (NGC 3372)',
      category: 'deepcosmos',
      visualKind: 'nebula',
      badge: 'Stellar Nursery · Cosmic Cliffs',
      color: '#38bdf8',
      secondaryColor: '#f59e0b',
      auPos: { x: 245.0, y: 85.0, z: -210.0 },
      displayAUOverride: 537550000,
      stats: {
        distance: '8,500 Light-Years (~5.38 × 10⁸ AU)',
        diameter: '~300 Light-Years Across',
        famousFeatures: 'Cosmic Cliffs & Eta Carinae',
        observedBy: 'James Webb & Hubble Space Telescopes'
      },
      summary: 'One of the largest and brightest star-forming nebulae in our Milky Way galaxy, famous for JWST’s "Cosmic Cliffs" portrait. Fierce ultraviolet winds from massive newborn stars sculpt towering ridges of glowing ionized gas and cosmic dust — the remains and raw nurseries of stellar generations.',
      highlights: [
        'Home to Eta Carinae, a hyper-luminous binary star system on the brink of a colossal supernova.',
        'At 8,500 light-years (~537.5 million AU), its light left during Earth’s Neolithic era.'
      ]
    },
    {
      id: 'crab-nebula',
      name: 'Crab Nebula (M1)',
      category: 'deepcosmos',
      visualKind: 'remnant',
      badge: 'Supernova Remnant · 1054 AD',
      color: '#fb7185',
      secondaryColor: '#38bdf8',
      auPos: { x: -290.0, y: -65.0, z: -185.0 },
      displayAUOverride: 411066500,
      stats: {
        distance: '6,500 Light-Years (~4.11 × 10⁸ AU)',
        supernovaObserved: '1054 AD ("Guest Star")',
        expansionSpeed: '~1,500 km/s',
        centralObject: 'Crab Pulsar (Spinning 30.2× / sec)'
      },
      summary: 'The expanding cosmic remains of a massive star that exploded in a supernova witnessed by astronomers in 1054 AD. At its heart spins a city-sized neutron star (the Crab Pulsar) blasting relativistic synchrotron radiation through a web of glowing hydrogen and sulfur filaments.',
      highlights: [
        'Expands outward by roughly 1,500 kilometers every single second (~315 AU per year).',
        'Studied across X-ray, optical, and infrared wavelengths by Chandra, Hubble, and JWST.'
      ]
    },
    {
      id: 'veil-nebula',
      name: 'Veil Nebula (Cygnus Loop)',
      category: 'deepcosmos',
      visualKind: 'remnant',
      badge: 'Supernova Remnant · Shockwave',
      color: '#22d3ee',
      secondaryColor: '#f472b6',
      auPos: { x: 210.0, y: -115.0, z: 230.0 },
      displayAUOverride: 151778400,
      stats: {
        distance: '2,400 Light-Years (~1.52 × 10⁸ AU)',
        explosionAge: '~10,000 – 20,000 Years Ago',
        span: '~110 Light-Years Wide',
        composition: 'Shock-Heated Oxygen, Hydrogen & Sulfur'
      },
      summary: 'Delicate, lace-like ribbons of glowing plasma marking the blast wave of a star ~20× more massive than the Sun that detonated up to 20,000 years ago. As the supersonic debris slams into interstellar gas, it heats cosmic remains into luminous turquoise and crimson arcs.',
      highlights: [
        'Seeds the surrounding Milky Way with heavy elements — iron, oxygen, and carbon — needed for future planets.'
      ]
    },
    {
      id: 'orion-nebula',
      name: 'Orion Nebula (M42)',
      category: 'deepcosmos',
      visualKind: 'nebula',
      badge: 'Diffuse Emission Nebula',
      color: '#a855f7',
      secondaryColor: '#38bdf8',
      auPos: { x: -195.0, y: 45.0, z: 265.0 },
      displayAUOverride: 84996000,
      stats: {
        distance: '1,344 Light-Years (~8.50 × 10⁷ AU)',
        width: '~24 Light-Years Across',
        protoplanetaryDisks: '150+ "Proplyds" Imaged by Hubble & JWST',
        visibility: 'Visible to the Naked Eye in Orion’s Sword'
      },
      summary: 'The closest massive star-forming region to Earth and our Solar System’s window into how suns and planetary systems are born. Inside its glowing violet-teal clouds, hundreds of infant stars are surrounded by dusty protoplanetary disks.',
      highlights: [
        'Powered by the four blazing young O/B stars of the Trapezium Cluster at its core.'
      ]
    },
    {
      id: 'sagittarius-a',
      name: 'Milky Way Core (Sagittarius A*)',
      category: 'deepcosmos',
      visualKind: 'galaxy_core',
      badge: 'Galactic Center · Supermassive Black Hole',
      color: '#fbbf24',
      secondaryColor: '#ff7b29',
      auPos: { x: 420.0, y: -35.0, z: -260.0 },
      displayAUOverride: 1686637000,
      stats: {
        distance: '26,670 Light-Years (~1.69 × 10⁹ AU)',
        blackHoleMass: '4.15 Million Solar Masses',
        solarOrbitPeriod: '~230 Million Years',
        imagedBy: 'Event Horizon Telescope (2022)'
      },
      summary: 'The gravitational anchor of our entire Milky Way galaxy — a dense golden bulge of ancient stars cradling Sagittarius A*, a 4.15-million-solar-mass supermassive black hole. Our Sun and all its planets whirl around this core at 220 km/s.',
      highlights: [
        'Directly imaged by the global Event Horizon Telescope array in May 2022.',
        'Star S2 whips around Sagittarius A* at ~7,650 km/s (2.5% the speed of light).'
      ]
    },
    {
      id: 'andromeda-m31',
      name: 'Andromeda Galaxy (M31)',
      category: 'deepcosmos',
      visualKind: 'galaxy',
      badge: 'Spiral Galaxy · Local Group',
      color: '#93c5fd',
      secondaryColor: '#fde68a',
      auPos: { x: -480.0, y: 175.0, z: -380.0 },
      displayAUOverride: 160442417000,
      stats: {
        distance: '2.537 Million Light-Years (~1.60 × 10¹¹ AU)',
        diameter: '~152,000 Light-Years',
        stars: '~1 Trillion Stars',
        approachSpeed: '~110 km/s Toward Milky Way'
      },
      summary: 'Our largest galactic neighbor — a colossal barred spiral galaxy containing roughly one trillion stars. Together with the Milky Way, Andromeda dominates the Local Group and is slowly drifting toward a grand galactic merger ~4.5 billion years from now.',
      highlights: [
        'The farthest object in the cosmos easily visible to the unaided human eye under dark skies.',
        'Light arriving from Andromeda today set out before early hominids walked Earth.'
      ]
    },
    {
      id: 'whirlpool-m51',
      name: 'Whirlpool Galaxy (M51)',
      category: 'deepcosmos',
      visualKind: 'galaxy',
      badge: 'Grand-Design Spiral Galaxy',
      color: '#60a5fa',
      secondaryColor: '#f472b6',
      auPos: { x: 460.0, y: 210.0, z: 390.0 },
      displayAUOverride: 1960471000000,
      stats: {
        distance: '31 Million Light-Years (~1.96 × 10¹² AU)',
        diameter: '~76,900 Light-Years',
        companion: 'Interacting with Dwarf Galaxy NGC 5195',
        type: 'Grand-Design Spiral (SA(s)bc)'
      },
      summary: 'A textbook grand-design spiral galaxy whose sweeping star-forming arms are sculpted by tidal gravity from its smaller companion galaxy NGC 5195. Crimson knots of glowing hydrogen trace massive stellar nurseries winding down to its bright core.',
      highlights: [
        'First galaxy in which spiral structure was discovered (Lord Rosse, 1845).'
      ]
    },
    {
      id: 'sombrero-m104',
      name: 'Sombrero Galaxy (M104)',
      category: 'deepcosmos',
      visualKind: 'galaxy_edge',
      badge: 'Lenticular / Spiral Galaxy · Virgo Edge',
      color: '#fcd34d',
      secondaryColor: '#94a3b8',
      auPos: { x: -430.0, y: -195.0, z: 420.0 },
      displayAUOverride: 1852961000000,
      stats: {
        distance: '29.3 Million Light-Years (~1.85 × 10¹² AU)',
        diameter: '~49,000 Light-Years',
        centralBlackHole: '~1 Billion Solar Masses',
        globularClusters: '~2,000 (10× Milky Way)'
      },
      summary: 'An iconic edge-on galaxy with a luminous golden stellar bulge bisected by a crisp dark ring of cold cosmic dust and ~2,000 ancient globular star clusters. JWST’s mid-infrared eyes revealed clumpy polycyclic aromatic hydrocarbons shimmering inside its outer dust ring.',
      highlights: [
        'Harbors one of the most massive nearby supermassive black holes (~1 billion solar masses).'
      ]
    }
  ];

  /**
   * Current & Historic Space Missions
   * Positions are either:
   * - type: 'interstellar' -> outbound radial trajectory anchored to Dec 2026 AU & velocity (AU/yr)
   * - type: 'heliocentric' -> Keplerian orbit around the Sun
   * - type: 'planet_orbit' -> orbiting or stationed at a parent planet/body
   * - type: 'l2' -> Sun-Earth L2 point (~1.01 AU, 1.5M km sunward/anti-sunward)
   */
  const SPACE_MISSIONS = [
    // ==================== ACTIVE / CURRENT MISSIONS ====================
    {
      id: 'voyager-1',
      name: 'Voyager 1',
      status: 'active',
      modelType: 'voyager',
      agency: 'NASA / JPL',
      launchYear: 1977,
      badge: 'Active · Interstellar Space',
      color: '#00f5d4',
      trajectory: {
        type: 'interstellar',
        refEpochDays: dateToJ2000Days(new Date(Date.UTC(2026, 11, 2))),
        refDistanceAU: 172.5,
        speedAUPerYear: 3.59,
        eclipticLonDeg: 255.6,
        eclipticLatDeg: 35.1
      },
      stats: {
        launchDate: 'September 5, 1977',
        speed: '16.99 km/s (61,160 km/h)',
        target: 'Jupiter, Saturn, Interstellar Medium',
        powerSource: '3 Plutonium-238 RTGs',
        milestone: 'Crossed 1 Light-Day from Earth (~173 AU)'
      },
      summary: 'Humanity’s farthest spacecraft and our first emissary in interstellar space. After dazzling flybys of Jupiter (1979) and Saturn (1980), Voyager 1 soared 35° north of the ecliptic, crossed the Heliopause in 2012, and in late 2026 reached ~1 light-day from Earth.',
      highlights: [
        'Carries the iconic Golden Record — a copper-gold phonograph greeting potential cosmic civilizations.',
        'Radio commands traveling at the speed of light take ~24 hours just to reach Voyager 1.',
        'Captured the legendary "Pale Blue Dot" family portrait of the Solar System in 1990.'
      ]
    },
    {
      id: 'voyager-2',
      name: 'Voyager 2',
      status: 'active',
      modelType: 'voyager',
      agency: 'NASA / JPL',
      launchYear: 1977,
      badge: 'Active · Interstellar Space',
      color: '#00d9ff',
      trajectory: {
        type: 'interstellar',
        refEpochDays: dateToJ2000Days(new Date(Date.UTC(2026, 11, 2))),
        refDistanceAU: 144.6,
        speedAUPerYear: 3.24,
        eclipticLonDeg: 290.1,
        eclipticLatDeg: -48.0
      },
      stats: {
        launchDate: 'August 20, 1977',
        speed: '15.37 km/s (55,340 km/h)',
        target: 'Grand Tour (Jupiter, Saturn, Uranus, Neptune)',
        powerSource: '3 Plutonium-238 RTGs',
        milestone: 'Only spacecraft to visit Uranus & Neptune'
      },
      summary: 'The only spacecraft in history to visit all four giant planets — Jupiter, Saturn, Uranus, and Neptune — via a once-in-176-year planetary alignment. Plunging 48° south of the ecliptic, it crossed the Heliopause into interstellar space in November 2018.',
      highlights: [
        'Discovered active cryovolcanism on Neptune’s moon Triton and 11 new moons at Uranus.',
        'Communicates exclusively through NASA’s 70-meter Deep Space Network dish in Canberra, Australia.'
      ]
    },
    {
      id: 'new-horizons',
      name: 'New Horizons',
      status: 'active',
      modelType: 'dish',
      agency: 'NASA / Johns Hopkins APL',
      launchYear: 2006,
      badge: 'Active · Kuiper Belt Extended Mission',
      color: '#38bdf8',
      trajectory: {
        type: 'interstellar',
        refEpochDays: dateToJ2000Days(new Date(Date.UTC(2026, 11, 2))),
        refDistanceAU: 64.3,
        speedAUPerYear: 2.89,
        eclipticLonDeg: 291.5,
        eclipticLatDeg: 2.2
      },
      stats: {
        launchDate: 'January 19, 2006',
        speed: '13.70 km/s (49,300 km/h)',
        target: 'Pluto, Arrokoth & Kuiper Belt',
        powerSource: 'GPHS-RTG Nuclear Battery',
        milestone: 'First close-up exploration of Pluto (2015)'
      },
      summary: 'Launched as the fastest spacecraft ever to depart Earth, New Horizons unlocked the Pluto–Charon system in 2015 and performed the farthest planetary flyby in history at contact binary Arrokoth (44 AU) in 2019. Now at ~64+ AU, it measures interstellar dust and ultraviolet cosmic background.',
      highlights: [
        'Currently deep inside and exiting the Kuiper Belt on an interstellar escape trajectory.',
        'Expected to remain operational out past 100 AU into the 2040s.'
      ]
    },
    {
      id: 'juno',
      name: 'Juno',
      status: 'active',
      modelType: 'juno',
      agency: 'NASA / JPL',
      launchYear: 2011,
      badge: 'Active · Orbiting Jupiter',
      color: '#34d399',
      trajectory: {
        type: 'planet_orbit',
        parentId: 'jupiter',
        offsetAU: 0.015,
        orbitRadiusScene: 3.1,
        inclination: 1.4,
        periodDays: 38.0
      },
      stats: {
        launchDate: 'August 5, 2011',
        speed: 'Up to 58 km/s at Perijove',
        target: 'Jupiter, Io, Europa, Ganymede, Rings',
        powerSource: '3 Giant 9-meter Solar Arrays',
        milestone: 'Farthest solar-powered orbiter'
      },
      summary: 'Spin-stabilized with three colossal 9-meter solar wings, Juno has orbited Jupiter since July 2016. In its second extended mission through 2026, Juno dives into Jupiter’s inner radiation belts, mapping its fuzzy core, faint rings, and inner moons.',
      highlights: [
        'Revealed cyclones clustered in geometric polygons at Jupiter’s north and south poles.',
        'Captured ultra-close flybys of Ganymede, Europa, Io, and inner ring-moons.'
      ]
    },
    {
      id: 'lucy',
      name: 'Lucy',
      status: 'active',
      modelType: 'lucy',
      agency: 'NASA / SwRI',
      launchYear: 2021,
      badge: 'Active · En Route to Jupiter Trojans',
      color: '#2dd4bf',
      trajectory: {
        type: 'heliocentric',
        orbit: { a: 3.38, e: 0.56, i: 6.1, O: 45, w: 300, M0: 192, periodDays: 2270 }
      },
      stats: {
        launchDate: 'October 16, 2021',
        speed: '16.5 km/s (Heliocentric)',
        target: 'Jupiter L4 & L5 Trojan Asteroids',
        powerSource: 'Twin 7.3m Circular Solar Arrays',
        milestone: '12-Year Tour of 11 Asteroids'
      },
      summary: 'A 12-year fossil-hunting voyage to the Jupiter Trojan asteroids — ancient planetary building blocks trapped at Jupiter’s L4 and L5 Lagrange points. After flying past Dinkinesh (2023) and Donaldjohanson (2025), Lucy is cruising toward its 2027 Trojan encounters.',
      highlights: [
        'Carries twin circular solar wings spanning 7.3 meters across each.',
        'At ~5.26 AU from the Sun (~6.18 AU from Earth) in December 2026.'
      ]
    },
    {
      id: 'psyche',
      name: 'Psyche',
      status: 'active',
      modelType: 'solar_wings',
      agency: 'NASA / ASU / JPL',
      launchYear: 2023,
      badge: 'Active · Ion Cruise to 16 Psyche',
      color: '#4ade80',
      trajectory: {
        type: 'heliocentric',
        orbit: { a: 2.24, e: 0.24, i: 3.1, O: 140, w: 220, M0: 108, periodDays: 1225 }
      },
      stats: {
        launchDate: 'October 13, 2023',
        speed: '21.8 km/s (Hall-effect Ion Drive)',
        target: 'Metal-Rich Asteroid 16 Psyche (2029)',
        powerSource: 'Cross-shaped Solar Arrays + Xenon Ion',
        milestone: 'Mars Gravity Assist Completed May 2026'
      },
      summary: 'Propelled by blue-glowing Hall-effect xenon ion thrusters, Psyche is cruising through ~1.93 AU toward 16 Psyche — a 220-km asteroid thought to be the exposed nickel-iron core of an early protoplanet.',
      highlights: [
        'Completed its Mars gravity assist in May 2026 and also tested NASA’s Deep Space Optical Communications laser link.',
        'Scheduled to enter orbit around 16 Psyche in August 2029.'
      ]
    },
    {
      id: 'europa-clipper',
      name: 'Europa Clipper',
      status: 'active',
      modelType: 'clipper',
      agency: 'NASA / JPL',
      launchYear: 2024,
      badge: 'Active · Dec 2026 Earth Gravity Assist',
      color: '#22d3ee',
      trajectory: {
        type: 'planet_orbit',
        parentId: 'earth',
        offsetAU: 0.008,
        orbitRadiusScene: 1.95,
        inclination: 0.7,
        periodDays: 2.5
      },
      stats: {
        launchDate: 'October 14, 2024',
        speed: '33.6 km/s relative to Sun',
        target: 'Jupiter’s Ocean Moon Europa (2030)',
        powerSource: '5-panel Mega Solar Wings (30.5m span)',
        milestone: 'Earth Flyby Gravity Assist (Dec 3, 2026)'
      },
      summary: 'NASA’s largest planetary science spacecraft ever built, spanning 30.5 meters tip-to-tip. Right in early December 2026, Europa Clipper is skimming past Earth on a crucial gravity-assist slingshot before heading out across the Solar System to reach Jupiter in April 2030.',
      highlights: [
        'Will perform nearly 50 close flybys of Europa to study ice-shell thickness and subsurface ocean habitability.',
        'Passing within ~0.0001–0.01 AU of Earth during its December 2026 slingshot!'
      ]
    },
    {
      id: 'hera',
      name: 'Hera',
      status: 'active',
      modelType: 'solar_wings',
      agency: 'ESA',
      launchYear: 2024,
      badge: 'Active · At Didymos Binary Asteroid',
      color: '#38bdf8',
      trajectory: {
        type: 'heliocentric',
        orbit: { a: 1.64, e: 0.38, i: 3.4, O: 73, w: 319, M0: 332, periodDays: 770 }
      },
      stats: {
        launchDate: 'October 7, 2024',
        speed: '26.4 km/s (Heliocentric)',
        target: 'Didymos & Dimorphos (~1.08 AU from Sun)',
        powerSource: 'Dual Solar Arrays + 2 CubeSats',
        milestone: 'Arrived at Didymos System Nov 2026'
      },
      summary: 'Europe’s planetary defense detective mission! Having arrived at the Didymos–Dimorphos binary asteroid system in November 2026 (~1.08 AU from Sun, ~1.27 AU from Earth), Hera is mapping the aftermath of NASA’s 2022 DART kinetic asteroid deflection impact.',
      highlights: [
        'Deploys two miniature CubeSats — Milani and Juventas — to probe Dimorphos’s interior with radar.',
        'Turns the DART asteroid deflection test into a fully measured planetary-defense technique.'
      ]
    },
    {
      id: 'juice',
      name: 'JUICE (Jupiter Icy Moons Explorer)',
      status: 'active',
      modelType: 'solar_wings',
      agency: 'ESA',
      launchYear: 2023,
      badge: 'Active · Inner Cruise to Jupiter',
      color: '#60a5fa',
      trajectory: {
        type: 'heliocentric',
        orbit: { a: 0.96, e: 0.14, i: 1.5, O: 15, w: 120, M0: 25, periodDays: 344 }
      },
      stats: {
        launchDate: 'April 14, 2023',
        speed: '31.2 km/s (Heliocentric)',
        target: 'Ganymede, Callisto & Europa (2031)',
        powerSource: '85 m² Cross-Shaped Solar Arrays',
        milestone: 'Earth Flyby Completed Sept 2026'
      },
      summary: 'ESA’s flagship mission to Jupiter’s ocean-bearing Galilean moons. Following a Venus flyby and its September 2026 Earth gravity assist, JUICE (~0.89 AU from Sun, ~0.42 AU from Earth) will perform one more Earth assist in 2029 before arriving at Jupiter in 2031.',
      highlights: [
        'Will become the first spacecraft in history to enter orbit around a moon other than Earth’s (Ganymede).',
        'Carries ice-penetrating radar, laser altimeter, and magnetometers to probe subsurface oceans.'
      ]
    },
    {
      id: 'bepicolombo',
      name: 'BepiColombo',
      status: 'active',
      modelType: 'bepi',
      agency: 'ESA / JAXA',
      launchYear: 2018,
      badge: 'Active · Orbiting Mercury',
      color: '#34d399',
      trajectory: {
        type: 'planet_orbit',
        parentId: 'mercury',
        offsetAU: 0.002,
        orbitRadiusScene: 1.4,
        inclination: 1.1,
        periodDays: 0.45
      },
      stats: {
        launchDate: 'October 20, 2018',
        speed: '47.4 km/s (at Mercury ~0.39 AU)',
        target: 'Mercury (Dual Orbiters: MPO & Mio)',
        powerSource: 'Solar-Electric Propulsion + High-Temp Arrays',
        milestone: 'Entered Mercury Orbit Nov 21, 2026!'
      },
      summary: 'After an intricate 8-year journey with nine planetary flybys (Earth, Venus, and six at Mercury), BepiColombo triumphantly entered orbit around Mercury on November 21, 2026! In December 2026 it prepares to separate ESA’s MPO and JAXA’s Mio magnetospheric orbiter.',
      highlights: [
        'Only the third spacecraft ever to visit Mercury and second to orbit it.',
        'Engineered to survive temperatures above 350°C just 0.39 AU from the Sun.'
      ]
    },
    {
      id: 'parker-solar',
      name: 'Parker Solar Probe',
      status: 'active',
      modelType: 'parker',
      agency: 'NASA / Johns Hopkins APL',
      launchYear: 2018,
      badge: 'Active · Touching the Sun',
      color: '#f472b6',
      trajectory: {
        type: 'heliocentric',
        orbit: { a: 0.388, e: 0.881, i: 3.39, O: 5, w: 90, M0: 145, periodDays: 88.0 }
      },
      stats: {
        launchDate: 'August 12, 2018',
        speed: 'Up to 192 km/s (692,000 km/h) — Fastest Human Object',
        target: 'Solar Corona (Perihelion 0.046 AU)',
        powerSource: 'Water-Cooled Retractable Solar Arrays',
        milestone: 'Flying directly through the Sun’s outer atmosphere'
      },
      summary: 'Humanity’s fastest-ever machine, plunging inside the Sun’s corona as close as 0.046 AU (6.1 million km) from the solar surface. Shielded by an 11.4-cm carbon-composite heat shield enduring 1,400°C, it unravels how the corona heats to millions of degrees and accelerates the solar wind.',
      highlights: [
        'Swings between 0.046 AU at perihelion and ~0.73 AU (near Venus) every 88 days.',
        'Reaches ~192 km/s (0.064% the speed of light) at closest solar approach.'
      ]
    },
    {
      id: 'jwst',
      name: 'James Webb Space Telescope',
      status: 'active',
      modelType: 'jwst',
      agency: 'NASA / ESA / CSA',
      launchYear: 2021,
      badge: 'Active · Sun–Earth L2 Point',
      color: '#fcd34d',
      trajectory: {
        type: 'l2',
        distanceFromEarthAU: 0.0101,
        orbitRadiusScene: 2.8
      },
      stats: {
        launchDate: 'December 25, 2021',
        distanceFromSun: '1.010 AU (1.5M km beyond Earth)',
        mirrorDiameter: '6.5 meters (18 Gold Beryllium Segments)',
        sunshield: '5-Layer Kapton Tennis-Court Shield',
        milestone: 'Imaging first galaxies 300 Myr after Big Bang'
      },
      summary: 'Humanity’s premier infrared space observatory, stationed at the Sun–Earth L2 Lagrange point ~0.01 AU (1.5 million km) beyond Earth. Its tennis-court-sized 5-layer sunshield chills its 6.5-meter gold-coated mirror to -233°C so it can peer back 13.5 billion years in cosmic history.',
      highlights: [
        'Revealed the earliest known galaxies, stellar nurseries, and exoplanet atmospheric chemistry.',
        'Stays permanently shaded from the Sun, Earth, and Moon at L2.'
      ]
    },
    {
      id: 'osiris-apex',
      name: 'OSIRIS-APEX',
      status: 'active',
      modelType: 'solar_wings',
      agency: 'NASA / Univ. of Arizona',
      launchYear: 2016,
      badge: 'Active · En Route to Asteroid Apophis',
      color: '#2dd4bf',
      trajectory: {
        type: 'heliocentric',
        orbit: { a: 1.04, e: 0.19, i: 5.5, O: 205, w: 120, M0: 315, periodDays: 387 }
      },
      stats: {
        launchDate: 'September 8, 2016 (as OSIRIS-REx)',
        speed: '29.2 km/s (Heliocentric)',
        target: 'Asteroid 99942 Apophis (2029)',
        powerSource: 'Dual Solar Arrays',
        milestone: 'Returned asteroid Bennu sample (2023)'
      },
      summary: 'After delivering pristine rocks from asteroid Bennu to Utah in 2023, the spacecraft was renamed OSIRIS-APEX and redirected toward asteroid Apophis. It will rendezvous with Apophis immediately after the 340-meter asteroid’s historic 2029 close flyby past Earth.',
      highlights: [
        'Will study how Earth’s tidal gravity reshapes Apophis during its 31,600-km Earth pass in April 2029.'
      ]
    },
    {
      id: 'hubble',
      name: 'Hubble Space Telescope',
      status: 'active',
      modelType: 'hubble',
      agency: 'NASA / ESA',
      launchYear: 1990,
      badge: 'Active · Low Earth Orbit',
      color: '#60a5fa',
      trajectory: {
        type: 'planet_orbit',
        parentId: 'earth',
        offsetAU: 0.000004,
        orbitRadiusScene: 1.65,
        inclination: 0.5,
        periodDays: 0.066
      },
      stats: {
        launchDate: 'April 24, 1990',
        altitude: '525 km (~1.000 AU from Sun)',
        observations: '1.6+ Million Cosmic Observations',
        mirror: '2.4-meter UV/Optical/Near-IR',
        milestone: '36+ Years of Transformative Astronomy'
      },
      summary: 'One of the most consequential scientific instruments ever built. Orbiting Earth every 95 minutes for over 36 years, Hubble pinned down the expansion rate of the universe, imaged the Hubble Ultra Deep Field, and works today in tandem with JWST.',
      highlights: [
        'Measured the accelerating expansion of the cosmos driven by dark energy.',
        'Serviced five times in orbit by Space Shuttle astronauts.'
      ]
    },

    // ==================== PAST / HISTORIC MISSIONS ====================
    {
      id: 'pioneer-10',
      name: 'Pioneer 10',
      status: 'past',
      modelType: 'dish',
      agency: 'NASA / Ames',
      launchYear: 1972,
      endYear: 2003,
      badge: 'Historic · Silent in Interstellar Space',
      color: '#f59e0b',
      trajectory: {
        type: 'interstellar',
        refEpochDays: dateToJ2000Days(new Date(Date.UTC(2026, 11, 2))),
        refDistanceAU: 142.0,
        speedAUPerYear: 2.51,
        eclipticLonDeg: 79.4,
        eclipticLatDeg: 3.1
      },
      stats: {
        launchDate: 'March 3, 1972',
        lastSignal: 'January 23, 2003',
        speed: '11.9 km/s (~2.51 AU/yr)',
        target: 'First Asteroid Belt & Jupiter Flyby (1973)',
        plaque: 'Gold-Anodized Pioneer Plaque'
      },
      summary: 'The trailblazer of the outer Solar System. Pioneer 10 proved spacecraft could safely traverse the Asteroid Belt and survive Jupiter’s lethal radiation belts in 1973. Though its RTG power faded in 2003, it silently coasts ~142 AU from the Sun toward Taurus/Aldebaran.',
      highlights: [
        'Carries Carl Sagan & Frank Drake’s famous Pioneer Plaque depicting human figures and Earth’s pulsar map.',
        'First human-made object placed on an interstellar solar-system escape trajectory.'
      ]
    },
    {
      id: 'pioneer-11',
      name: 'Pioneer 11',
      status: 'past',
      modelType: 'dish',
      agency: 'NASA / Ames',
      launchYear: 1973,
      endYear: 1995,
      badge: 'Historic · Silent in Outer Heliosphere',
      color: '#fbbf24',
      trajectory: {
        type: 'interstellar',
        refEpochDays: dateToJ2000Days(new Date(Date.UTC(2026, 11, 2))),
        refDistanceAU: 120.0,
        speedAUPerYear: 2.38,
        eclipticLonDeg: 288.9,
        eclipticLatDeg: 14.3
      },
      stats: {
        launchDate: 'April 6, 1973',
        lastSignal: 'November 24, 1995',
        speed: '11.3 km/s (~2.38 AU/yr)',
        target: 'Jupiter (1974) & First Saturn Flyby (1979)',
        milestone: 'Discovered Saturn’s F Ring'
      },
      summary: 'Scouted the path for Voyager 1 & 2, executing humanity’s very first flyby of Saturn in September 1979 and discovering Saturn’s narrow F-ring. Now silent at ~120 AU near the Heliopause boundary, heading toward the constellation Scutum.',
      highlights: [
        'Flew within 21,000 km of Saturn’s cloud tops — the closest look at Saturn until Cassini arrived 25 years later.'
      ]
    },
    {
      id: 'cassini',
      name: 'Cassini–Huygens',
      status: 'past',
      modelType: 'cassini',
      agency: 'NASA / ESA / ASI',
      launchYear: 1997,
      endYear: 2017,
      badge: 'Historic · 1997–2017 (Saturn)',
      color: '#fb923c',
      trajectory: {
        type: 'planet_orbit',
        parentId: 'saturn',
        offsetAU: 0.012,
        orbitRadiusScene: 3.8,
        inclination: 1.2,
        periodDays: 16.0
      },
      stats: {
        missionSpan: '1997 – Sept 15, 2017 (20 Years)',
        location: 'Saturn System (~9.58 AU)',
        discoveries: 'Enceladus Plumes, Titan Methane Seas',
        dataReturned: '453,048 Images · 635 GB Science Data',
        finale: 'Grand Finale Plunge into Saturn'
      },
      summary: 'One of the greatest voyages of planetary exploration. Cassini orbited Saturn for 13 years, deployed the Huygens lander onto Titan, discovered icy geysers erupting from Enceladus’s ocean, and dove 22 times between Saturn and its rings before vaporizing in Saturn’s atmosphere to protect its moons.',
      highlights: [
        'Observed seasonal changes across Saturn’s rings and Titan’s hydrocarbon lakes.',
        'Demonstrated that Enceladus has hydrothermal vents and liquid water — a prime astrobiology target.'
      ]
    },
    {
      id: 'galileo',
      name: 'Galileo',
      status: 'past',
      modelType: 'dish',
      agency: 'NASA / JPL',
      launchYear: 1989,
      endYear: 2003,
      badge: 'Historic · 1989–2003 (Jupiter)',
      color: '#f59e0b',
      trajectory: {
        type: 'planet_orbit',
        parentId: 'jupiter',
        offsetAU: 0.01,
        orbitRadiusScene: 3.9,
        inclination: -1.1,
        periodDays: 21.0
      },
      stats: {
        missionSpan: '1989 – Sept 21, 2003',
        location: 'Jupiter System (~5.20 AU)',
        discoveries: 'Subsurface Oceans on Europa, Ganymede, Callisto',
        milestone: 'First Asteroid Moon (Dactyl) & Jupiter Entry Probe'
      },
      summary: 'The first spacecraft to orbit an outer gas giant and release an atmospheric entry probe into Jupiter. Over eight years at Jupiter, Galileo revolutionized astrobiology by detecting strong magnetic signatures of salty oceans hidden beneath Europa, Ganymede, and Callisto.',
      highlights: [
        'Witnessed Comet Shoemaker–Levy 9 slamming into Jupiter in 1994.',
        'Intentionally deorbited into Jupiter in 2003 to prevent contaminating Europa.'
      ]
    },
    {
      id: 'rosetta',
      name: 'Rosetta & Philae',
      status: 'past',
      modelType: 'solar_wings',
      agency: 'ESA',
      launchYear: 2004,
      endYear: 2016,
      badge: 'Historic · 2004–2016 (Comet 67P)',
      color: '#fbbf24',
      trajectory: {
        type: 'heliocentric',
        orbit: { a: 3.46, e: 0.641, i: 7.04, O: 50.1, w: 12.8, M0: 215, periodDays: 2352 }
      },
      stats: {
        missionSpan: '2004 – Sept 30, 2016',
        target: 'Comet 67P/Churyumov–Gerasimenko',
        orbitRange: '1.24 AU to 5.68 AU (Mean 3.46 AU)',
        milestone: 'First Spacecraft to Orbit & Land on a Comet'
      },
      summary: 'Chased Comet 67P for 10 years across 6.4 billion km, becoming the first spacecraft to escort a comet around the Sun and deploy a lander (Philae) onto its duck-shaped icy nucleus. Concluded in 2016 with a controlled touchdown on the comet.',
      highlights: [
        'Detected organic molecules including glycine and phosphorus in Comet 67P’s coma.',
        'Showed comets carry complex prebiotic chemistry from the dawn of the Solar System.'
      ]
    },
    {
      id: 'dawn',
      name: 'Dawn',
      status: 'past',
      modelType: 'solar_wings',
      agency: 'NASA / JPL',
      launchYear: 2007,
      endYear: 2018,
      badge: 'Historic · 2007–2018 (Vesta & Ceres)',
      color: '#f59e0b',
      trajectory: {
        type: 'planet_orbit',
        parentId: 'ceres',
        offsetAU: 0.002,
        orbitRadiusScene: 1.25,
        inclination: 0.9,
        periodDays: 0.75
      },
      stats: {
        missionSpan: '2007 – Nov 1, 2018',
        location: 'Orbiting Dwarf Planet Ceres (~2.77 AU)',
        propulsion: 'Xenon Ion Engines (11.5 km/s Δv)',
        milestone: 'First to Orbit Two Alien Worlds (Vesta & Ceres)'
      },
      summary: 'Equipped with ultra-efficient ion thrusters, Dawn achieved a feat once thought impossible: entering orbit around giant asteroid Vesta (2011–2012), firing its engines again, and entering orbit around dwarf planet Ceres (2015–2018). Dawn remains silently in permanent orbit around Ceres.',
      highlights: [
        'Uncovered Ceres’s cryovolcano Ahuna Mons and bright salt domes in Occator Crater.'
      ]
    },
    {
      id: 'viking-1',
      name: 'Viking 1 & 2',
      status: 'past',
      modelType: 'lander',
      agency: 'NASA / Langley & JPL',
      launchYear: 1975,
      endYear: 1982,
      badge: 'Historic · 1975–1982 (Mars)',
      color: '#fb923c',
      trajectory: {
        type: 'planet_orbit',
        parentId: 'mars',
        offsetAU: 0.0001,
        orbitRadiusScene: 1.45,
        inclination: 0.6,
        periodDays: 1.02
      },
      stats: {
        missionSpan: '1975 – Nov 1982',
        location: 'Chryse & Utopia Planitia, Mars (~1.52 AU)',
        milestone: 'First Long-Duration Mars Surface Landers',
        duration: 'Viking 1 Lander operated 6+ years'
      },
      summary: 'Humanity’s first sustained foothold on the Martian surface. Both Viking twin orbiters and landers arrived at Mars in 1976, transmitting the first crisp color panoramas of Mars’s rocky plains and conducting the first automated astrobiology soil experiments.',
      highlights: [
        'Mapped 97% of Mars from orbit and monitored Martian seasons for over six years.'
      ]
    },
    {
      id: 'magellan',
      name: 'Magellan',
      status: 'past',
      modelType: 'dish',
      agency: 'NASA / JPL',
      launchYear: 1989,
      endYear: 1994,
      badge: 'Historic · 1989–1994 (Venus)',
      color: '#fbbf24',
      trajectory: {
        type: 'planet_orbit',
        parentId: 'venus',
        offsetAU: 0.0001,
        orbitRadiusScene: 1.6,
        inclination: 1.2,
        periodDays: 0.13
      },
      stats: {
        missionSpan: '1989 – Oct 13, 1994',
        location: 'Venus (~0.72 AU)',
        instrument: 'Synthetic Aperture Radar (SAR)',
        milestone: 'Radar-Mapped 98% of Venus’s Surface'
      },
      summary: 'Deployed from Space Shuttle Atlantis, Magellan peered straight through Venus’s impenetrable sulfuric-acid clouds with synthetic aperture radar, revealing vast lava plains, coronae, and towering volcanoes across 98% of the planet.',
      highlights: [
        'Pioneered "aerobraking" to circularize spacecraft orbits using a planet’s upper atmosphere.'
      ]
    },
    {
      id: 'kepler',
      name: 'Kepler Space Telescope',
      status: 'past',
      modelType: 'hubble',
      agency: 'NASA / Ames',
      launchYear: 2009,
      endYear: 2018,
      badge: 'Historic · 2009–2018 (Exoplanet Hunter)',
      color: '#f59e0b',
      trajectory: {
        type: 'heliocentric',
        orbit: { a: 1.013, e: 0.03, i: 0.45, O: -11, w: 114, M0: 295, periodDays: 372.5 }
      },
      stats: {
        missionSpan: '2009 – Oct 30, 2018',
        location: 'Earth-Trailing Heliocentric Orbit (~1.01 AU)',
        discoveries: '2,700+ Confirmed Exoplanets',
        milestone: 'Proved Planets Outnumber Stars in Milky Way'
      },
      summary: 'Staring tirelessly at 150,000 stars in Cygnus from an Earth-trailing solar orbit, Kepler detected tiny dips in starlight as alien worlds transited their suns — forever transforming our view of the cosmos by proving Earth-sized planets are everywhere.',
      highlights: [
        'Discovered Kepler-186f, Kepler-452b, and thousands of multi-planet systems across our galaxy.'
      ]
    },
    {
      id: 'spitzer',
      name: 'Spitzer Space Telescope',
      status: 'past',
      modelType: 'hubble',
      agency: 'NASA / JPL',
      launchYear: 2003,
      endYear: 2020,
      badge: 'Historic · 2003–2020 (Infrared)',
      color: '#fb923c',
      trajectory: {
        type: 'heliocentric',
        orbit: { a: 1.022, e: 0.04, i: 0.8, O: -11, w: 114, M0: 255, periodDays: 377.4 }
      },
      stats: {
        missionSpan: '2003 – Jan 30, 2020 (16+ Years)',
        location: 'Earth-Trailing Solar Orbit (~1.02 AU)',
        discoveries: 'TRAPPIST-1 Seven-Planet System',
        milestone: 'First Direct Light Detected from Exoplanets'
      },
      summary: 'One of NASA’s Four Great Observatories, trailing Earth along its solar orbit so it could stay cryogenically cold away from Earth’s heat. Spitzer pierced cosmic dust clouds in infrared light and revealed all seven Earth-sized worlds of TRAPPIST-1.',
      highlights: [
        'Discovered Saturn’s giant outer Phoebe ring and mapped the Milky Way’s stellar nurseries.'
      ]
    },
    {
      id: 'mariner-10',
      name: 'Mariner 10',
      status: 'past',
      modelType: 'solar_wings',
      agency: 'NASA / JPL',
      launchYear: 1973,
      endYear: 1975,
      badge: 'Historic · 1973–1975 (Venus & Mercury)',
      color: '#fbbf24',
      trajectory: {
        type: 'heliocentric',
        orbit: { a: 0.54, e: 0.28, i: 3.2, O: 55, w: 40, M0: 210, periodDays: 145 }
      },
      stats: {
        missionSpan: '1973 – March 24, 1975',
        location: 'Inner Solar System (~0.46–0.74 AU)',
        milestone: 'First Gravity-Assist Slingshot & First Mercury Photos'
      },
      summary: 'The first spacecraft ever to use a planet’s gravity (Venus) to alter its course to another world (Mercury), pioneering the gravitational slingshot technique used by nearly every deep-space mission since.',
      highlights: [
        'Photographed ~45% of Mercury’s cratered surface across three flybys in 1974–1975.'
      ]
    },
    {
      id: 'apollo-11',
      name: 'Apollo 11 (Eagle & Columbia)',
      status: 'past',
      modelType: 'lander',
      agency: 'NASA',
      launchYear: 1969,
      endYear: 1969,
      badge: 'Historic · July 1969 (First Lunar Landing)',
      color: '#fde68a',
      trajectory: {
        type: 'planet_orbit',
        parentId: 'earth',
        offsetAU: 0.00257,
        orbitRadiusScene: 2.35,
        inclination: 0.25,
        periodDays: 27.32,
        phaseOffset: 1.9
      },
      stats: {
        missionDates: 'July 16 – July 24, 1969',
        destination: 'Sea of Tranquility, The Moon (0.00257 AU from Earth)',
        crew: 'Armstrong, Aldrin & Collins',
        milestone: 'First Humans to Walk on Another World'
      },
      summary: 'The watershed voyage that carried Neil Armstrong, Buzz Aldrin, and Michael Collins 384,400 km (0.00257 AU) to the Moon. On July 20, 1969, Lunar Module Eagle touched down on Tranquility Base while Command Module Columbia orbited overhead.',
      highlights: [
        'Returned 21.55 kg of lunar basalt samples that unlocked the origin of the Earth–Moon system.'
      ]
    }
  ];

  // Concentric AU Distance Rings for visual scale intuition
  const AU_RINGS = [
    { au: 0.5, label: '0.5 AU' },
    { au: 1.0, label: '1.0 AU (Earth)' },
    { au: 2.0, label: '2 AU' },
    { au: 5.0, label: '5 AU (Jupiter)' },
    { au: 10.0, label: '10 AU (Saturn)' },
    { au: 30.0, label: '30 AU (Neptune)' },
    { au: 65.0, label: '65 AU (New Horizons)' },
    { au: 121.0, label: '121 AU (Heliopause)' },
    { au: 175.0, label: '175 AU (Voyager 1)' }
  ];

  return {
    AU_KM,
    LIGHT_SPEED_KMS,
    AU_LIGHT_MINUTES,
    dateToJ2000Days,
    keplerToHeliocentricAU,
    sampleOrbitAU,
    auToSceneRadius,
    mapAUVectorToScene,
    CELESTIAL_BODIES,
    COSMIC_LANDMARKS,
    SPACE_MISSIONS,
    AU_RINGS
  };
})();
