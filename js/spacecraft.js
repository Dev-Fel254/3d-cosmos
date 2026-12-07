/**
 * Cosmos 3D — Procedural 3D Spacecraft Mesh Builders
 * Builds distinct, recognizable 3D miniature models for NASA/ESA/JAXA missions.
 */

window.COSMOS_SPACECRAFT = (function () {
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xf4c44e,
    metalness: 0.85,
    roughness: 0.25
  });
  const silverMat = new THREE.MeshStandardMaterial({
    color: 0xd9e2ec,
    metalness: 0.78,
    roughness: 0.28
  });
  const darkCarbonMat = new THREE.MeshStandardMaterial({
    color: 0x262c36,
    metalness: 0.4,
    roughness: 0.6
  });
  const solarMat = new THREE.MeshStandardMaterial({
    color: 0x1e4ea8,
    emissive: 0x0b2255,
    emissiveIntensity: 0.45,
    metalness: 0.65,
    roughness: 0.22
  });
  const whiteDishMat = new THREE.MeshStandardMaterial({
    color: 0xf3f6fa,
    metalness: 0.25,
    roughness: 0.45,
    side: THREE.DoubleSide
  });

  function addDish(group, radius, posY = 0) {
    const dishGeo = new THREE.ConeGeometry(radius, radius * 0.36, 20, 1, true);
    const dish = new THREE.Mesh(dishGeo, whiteDishMat);
    dish.position.y = posY;
    dish.rotation.x = Math.PI;
    group.add(dish);

    const feed = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.04, radius * 0.55, 8), silverMat);
    feed.position.y = posY + radius * 0.25;
    group.add(feed);
  }

  function buildSpacecraftMesh(mission, glowTex) {
    const root = new THREE.Group();
    const model = new THREE.Group();
    const type = mission.modelType || 'solar_wings';

    if (type === 'voyager') {
      // Decagonal bus + 3.7m high-gain dish + long magnetometer boom + RTG boom
      const bus = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.12, 10), goldMat);
      model.add(bus);
      addDish(model, 0.36, 0.12);
      const magBoom = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 1.15, 6), silverMat);
      magBoom.rotation.z = Math.PI / 2;
      magBoom.position.x = 0.6;
      model.add(magBoom);
      const rtgBoom = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.55, 6), darkCarbonMat);
      rtgBoom.rotation.z = Math.PI / 2;
      rtgBoom.rotation.y = 0.7;
      rtgBoom.position.set(-0.3, -0.05, 0.22);
      model.add(rtgBoom);
    } else if (type === 'jwst') {
      // 5-layer diamond sunshield + 18-segment gold primary mirror
      const shieldGeo = new THREE.BoxGeometry(0.76, 0.03, 0.48);
      for (let i = 0; i < 3; i++) {
        const layer = new THREE.Mesh(shieldGeo, i === 0 ? silverMat : new THREE.MeshStandardMaterial({
          color: 0xd8b4f8,
          metalness: 0.7,
          roughness: 0.3
        }));
        layer.position.y = -0.08 + i * 0.035;
        layer.scale.set(1 - i * 0.06, 1, 1 - i * 0.06);
        model.add(layer);
      }
      const mirror = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.04, 6), goldMat);
      mirror.rotation.x = Math.PI / 2;
      mirror.position.set(0, 0.2, 0.05);
      model.add(mirror);
      const tripod = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.28, 3, 1, true), darkCarbonMat);
      tripod.rotation.x = Math.PI / 2;
      tripod.position.set(0, 0.2, 0.2);
      model.add(tripod);
    } else if (type === 'juno') {
      // Hexagonal body + 3 giant radial solar wings
      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.14, 6), goldMat);
      model.add(body);
      addDish(model, 0.16, 0.1);
      for (let k = 0; k < 3; k++) {
        const ang = (k * Math.PI * 2) / 3;
        const wing = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.02, 0.16), solarMat);
        wing.position.set(Math.cos(ang) * 0.45, 0, Math.sin(ang) * 0.45);
        wing.rotation.y = -ang;
        model.add(wing);
      }
    } else if (type === 'lucy') {
      // Twin circular solar arrays
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, 0.18), goldMat);
      model.add(body);
      addDish(model, 0.15, 0.12);
      [-0.44, 0.44].forEach((xPos) => {
        const fan = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.015, 20), solarMat);
        fan.position.x = xPos;
        model.add(fan);
      });
    } else if (type === 'parker') {
      // Hexagonal carbon heat shield + angled solar wings
      const shield = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.05, 6), darkCarbonMat);
      shield.position.y = 0.16;
      model.add(shield);
      const bus = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.15, 0.24, 6), silverMat);
      model.add(bus);
      [-0.26, 0.26].forEach((xPos) => {
        const wing = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.02, 0.1), solarMat);
        wing.position.set(xPos, -0.05, 0);
        wing.rotation.z = xPos > 0 ? -0.4 : 0.4;
        model.add(wing);
      });
    } else if (type === 'clipper') {
      // Long central vault + mega 5-panel solar wings
      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.28, 8), goldMat);
      model.add(body);
      addDish(model, 0.2, 0.18);
      [-0.58, 0.58].forEach((xPos) => {
        const wing = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.02, 0.22), solarMat);
        wing.position.x = xPos;
        model.add(wing);
      });
    } else if (type === 'hubble') {
      // Silver telescope cylinder + twin solar wings
      const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.56, 14), silverMat);
      tube.rotation.x = Math.PI / 2;
      model.add(tube);
      [-0.36, 0.36].forEach((xPos) => {
        const wing = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.02, 0.16), solarMat);
        wing.position.x = xPos;
        model.add(wing);
      });
    } else if (type === 'cassini') {
      const bus = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.34, 10), goldMat);
      model.add(bus);
      addDish(model, 0.28, 0.22);
      const huygens = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.1, 14), silverMat);
      huygens.rotation.z = Math.PI / 2;
      huygens.position.x = 0.22;
      model.add(huygens);
      const mag = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.72, 6), silverMat);
      mag.rotation.z = Math.PI / 2;
      mag.position.x = -0.45;
      model.add(mag);
    } else if (type === 'dish') {
      const bus = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.14, 6), goldMat);
      model.add(bus);
      addDish(model, 0.3, 0.12);
      const rtg = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.42, 8), darkCarbonMat);
      rtg.rotation.z = Math.PI / 2;
      rtg.position.x = -0.28;
      model.add(rtg);
    } else if (type === 'lander') {
      const deck = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 0.12, 8), goldMat);
      model.add(deck);
      addDish(model, 0.16, 0.14);
      for (let k = 0; k < 4; k++) {
        const a = (k * Math.PI) / 2 + Math.PI / 4;
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.25, 6), silverMat);
        leg.position.set(Math.cos(a) * 0.22, -0.12, Math.sin(a) * 0.22);
        leg.rotation.z = Math.cos(a) * 0.45;
        leg.rotation.x = -Math.sin(a) * 0.45;
        model.add(leg);
      }
    } else {
      // Standard solar_wings & bepi
      const bus = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.18, 0.2), goldMat);
      model.add(bus);
      addDish(model, 0.18, 0.14);
      [-0.44, 0.44].forEach((xPos) => {
        const wing = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.02, 0.18), solarMat);
        wing.position.x = xPos;
        model.add(wing);
      });
    }

    model.scale.setScalar(1.35);
    root.add(model);

    // Status Halo Sprite (Cyan/Emerald for active, Amber/Gold for historic)
    const spriteMat = new THREE.SpriteMaterial({
      map: glowTex,
      color: new THREE.Color(mission.color),
      transparent: true,
      opacity: mission.status === 'active' ? 0.85 : 0.65,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    const halo = new THREE.Sprite(spriteMat);
    halo.scale.set(2.2, 2.2, 1);
    root.add(halo);

    // Generous invisible hit sphere for smooth raycasting even from far away
    const hitGeo = new THREE.SphereGeometry(1.6, 12, 12);
    const hitMat = new THREE.MeshBasicMaterial({ visible: false });
    const hitMesh = new THREE.Mesh(hitGeo, hitMat);
    hitMesh.userData.selectId = mission.id;
    hitMesh.userData.selectType = 'mission';
    root.add(hitMesh);

    return { root, model, halo, hitMesh };
  }

  return { buildSpacecraftMesh };
})();
