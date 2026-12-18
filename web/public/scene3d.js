import * as THREE from '/vendor/three.module.min.js';

function initHeroScene() {
  const canvas = document.getElementById('hhtech-3d-canvas');
  if (!canvas) return;

  const stage = canvas.parentElement;
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
    });
  } catch {
    return;
  }

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.setClearColor(0x000000, 0);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 100);
  camera.position.set(0, 0.15, 6.4);

  // Studio 3-point lighting calibrated for physical metallic + iridescent core
  const hemiLight = new THREE.HemisphereLight(0xe2e8f0, 0x05070c, 1.05);
  scene.add(hemiLight);

  const keyLight = new THREE.DirectionalLight(0xf8fafc, 2.6);
  keyLight.position.set(4.5, 5.5, 5.2);
  scene.add(keyLight);

  const rimCyan = new THREE.PointLight(0x22d3ee, 110, 24, 2);
  rimCyan.position.set(-3.4, 2.2, 3.2);
  scene.add(rimCyan);

  const fillCold = new THREE.DirectionalLight(0x38bdf8, 1.5);
  fillCold.position.set(4.0, -3.5, -4.0);
  scene.add(fillCold);

  const rig = new THREE.Group();
  scene.add(rig);

  // 1. Inner sculpted Neural-Quant faceted core
  const coreGeo = new THREE.IcosahedronGeometry(1.12, 1);
  const coreMat = new THREE.MeshPhysicalMaterial({
    color: 0x0b1628,
    metalness: 0.88,
    roughness: 0.16,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
    iridescence: 0.78,
    iridescenceIOR: 1.42,
    emissive: 0x062938,
    emissiveIntensity: 0.55,
    flatShading: true,
  });
  const coreMesh = new THREE.Mesh(coreGeo, coreMat);
  rig.add(coreMesh);

  // 2. GLSL Fresnel Energy Halo shader around core
  const haloGeo = new THREE.SphereGeometry(1.42, 48, 36);
  const haloMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.FrontSide,
    uniforms: {
      uTime: { value: 0 },
      uPulse: { value: 0 },
      uColorA: { value: new THREE.Color(0x22d3ee) },
      uColorB: { value: new THREE.Color(0x0ea5e9) },
    },
    vertexShader: /* glsl */ `
      varying vec3 vViewNormal;
      varying vec3 vViewDir;
      varying vec3 vLocalPos;

      void main() {
        vLocalPos = position;
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        vViewNormal = normalize(normalMatrix * normal);
        vViewDir = normalize(-mvPosition.xyz);
        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uPulse;
      uniform vec3 uColorA;
      uniform vec3 uColorB;
      varying vec3 vViewNormal;
      varying vec3 vViewDir;
      varying vec3 vLocalPos;

      void main() {
        float ndotv = clamp(dot(normalize(vViewNormal), normalize(vViewDir)), 0.0, 1.0);
        float fresnel = pow(1.0 - ndotv, 2.8);
        float wave = 0.5 + 0.5 * sin(vLocalPos.y * 5.0 - uTime * 2.2 + vLocalPos.x * 2.0);
        vec3 glowColor = mix(uColorB, uColorA, wave);
        float alpha = fresnel * (0.42 + 0.18 * wave + uPulse * 0.28);
        gl_FragColor = vec4(glowColor * (0.85 + uPulse * 0.5), alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  const haloMesh = new THREE.Mesh(haloGeo, haloMat);
  rig.add(haloMesh);

  // 3. Precision outer architectural lattice
  const cageGeo = new THREE.EdgesGeometry(new THREE.IcosahedronGeometry(1.78, 1));
  const cageMat = new THREE.LineBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.34,
  });
  const cageLines = new THREE.LineSegments(cageGeo, cageMat);
  rig.add(cageLines);

  // 4. Orbital precision rings
  const ringsGroup = new THREE.Group();
  rig.add(ringsGroup);

  const ringSpec = [
    { radius: 2.18, tube: 0.012, tiltX: 1.08, tiltY: 0.32, color: 0x22d3ee, opacity: 0.68 },
    { radius: 2.52, tube: 0.008, tiltX: -0.62, tiltY: 0.94, color: 0xe2e8f0, opacity: 0.26 },
    { radius: 2.84, tube: 0.007, tiltX: 0.35, tiltY: -1.15, color: 0x0ea5e9, opacity: 0.36 },
  ];
  const ringMeshes = ringSpec.map((spec) => {
    const geo = new THREE.TorusGeometry(spec.radius, spec.tube, 12, 128);
    const mat = new THREE.MeshBasicMaterial({
      color: spec.color,
      transparent: true,
      opacity: spec.opacity,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.rotation.set(spec.tiltX, spec.tiltY, 0);
    ringsGroup.add(mesh);
    return mesh;
  });

  // 5. Orbiting satellite micro-nodes (InstancedMesh)
  const satCount = 18;
  const satGeo = new THREE.OctahedronGeometry(0.065, 0);
  const satMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    metalness: 0.65,
    roughness: 0.2,
    emissive: 0x22d3ee,
    emissiveIntensity: 0.85,
  });
  const satInstanced = new THREE.InstancedMesh(satGeo, satMat, satCount);
  const satData = [];
  const dummy = new THREE.Object3D();
  for (let i = 0; i < satCount; i++) {
    satData.push({
      radius: 2.15 + (i % 3) * 0.34,
      speed: (i % 2 === 0 ? 1 : -1) * (0.28 + (i % 5) * 0.07),
      phase: (i / satCount) * Math.PI * 2,
      tilt: ((i % 4) - 1.5) * 0.45,
      scale: i % 3 === 0 ? 1.25 : 0.85,
    });
  }
  rig.add(satInstanced);

  // 6. GPU Particle Data Field
  const particleCount = 380;
  const positions = new Float32Array(particleCount * 3);
  const scales = new Float32Array(particleCount);
  for (let i = 0; i < particleCount; i++) {
    const r = 2.6 + Math.random() * 4.4;
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(2 * Math.random() - 1);
    positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    positions[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta) * 0.72;
    positions[i * 3 + 2] = r * Math.cos(phi) - 0.6;
    scales[i] = 0.6 + Math.random() * 1.4;
  }
  const particleGeo = new THREE.BufferGeometry();
  particleGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  particleGeo.setAttribute('aScale', new THREE.BufferAttribute(scales, 1));

  const particleMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
      uColor: { value: new THREE.Color(0x38bdf8) },
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform float uPixelRatio;
      attribute float aScale;
      varying float vAlpha;

      void main() {
        vec3 p = position;
        p.y += sin(uTime * 0.55 + position.x * 0.8) * 0.14;
        vec4 mvPosition = modelViewMatrix * vec4(p, 1.0);
        gl_PointSize = aScale * 18.0 * uPixelRatio / max(1.0, -mvPosition.z);
        vAlpha = smoothstep(10.0, 2.5, -mvPosition.z) * 0.52;
        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      varying float vAlpha;

      void main() {
        vec2 centered = gl_PointCoord - vec2(0.5);
        float dist = length(centered);
        if (dist > 0.5) discard;
        float soft = smoothstep(0.5, 0.05, dist);
        gl_FragColor = vec4(uColor, soft * vAlpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  const particles = new THREE.Points(particleGeo, particleMat);
  scene.add(particles);

  // Pointer & drag interaction state
  let targetRotX = 0.18;
  let targetRotY = -0.28;
  let dragOffsetX = 0;
  let dragOffsetY = 0;
  let isDragging = false;
  let lastPointerX = 0;
  let lastPointerY = 0;
  let scrollProgress = 0;
  let pulseEnergy = 0;
  let modeTargetSpin = 0.28;
  let modeTargetTilt = 0.18;
  const targetHaloColorA = new THREE.Color(0x22d3ee);
  const targetHaloColorB = new THREE.Color(0x0ea5e9);

  const MODE_PRESETS = {
    ai: { spin: 0.34, tilt: 0.18, colorA: 0x22d3ee, colorB: 0x0ea5e9 },
    quant: { spin: 0.62, tilt: 0.42, colorA: 0x10b981, colorB: 0x22d3ee },
    partners: { spin: 0.24, tilt: -0.14, colorA: 0x38bdf8, colorB: 0xf59e0b },
  };

  window.addEventListener('pointermove', (evt) => {
    const nx = (evt.clientX / Math.max(1, window.innerWidth)) * 2 - 1;
    const ny = (evt.clientY / Math.max(1, window.innerHeight)) * 2 - 1;
    targetRotY = nx * 0.42;
    targetRotX = -ny * 0.26;
    if (isDragging) {
      const dx = evt.clientX - lastPointerX;
      const dy = evt.clientY - lastPointerY;
      dragOffsetY += dx * 0.0065;
      dragOffsetX += dy * 0.0045;
      lastPointerX = evt.clientX;
      lastPointerY = evt.clientY;
    }
  });

  canvas.addEventListener('pointerdown', (evt) => {
    isDragging = true;
    lastPointerX = evt.clientX;
    lastPointerY = evt.clientY;
    pulseEnergy = Math.min(1, pulseEnergy + 0.55);
  });

  window.addEventListener('pointerup', () => {
    isDragging = false;
  });

  window.addEventListener('scroll', () => {
    scrollProgress = Math.min(1, window.scrollY / Math.max(1, window.innerHeight));
  }, { passive: true });

  window.addEventListener('hhtech:focus-product', () => {
    pulseEnergy = 1.0;
  });

  window.addEventListener('hhtech:mode', (evt) => {
    const key = evt?.detail?.mode;
    const preset = MODE_PRESETS[key];
    if (!preset) return;
    modeTargetSpin = preset.spin;
    modeTargetTilt = preset.tilt;
    targetHaloColorA.setHex(preset.colorA);
    targetHaloColorB.setHex(preset.colorB);
    pulseEnergy = 1.0;
  });

  function updateSize() {
    const box = stage ? stage.getBoundingClientRect() : canvas.getBoundingClientRect();
    const w = Math.max(260, Math.round(box.width));
    const h = Math.max(260, Math.round(box.height));
    camera.aspect = w / h;
    camera.fov = w < 520 ? 48 : 42;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
    particleMat.uniforms.uPixelRatio.value = Math.min(window.devicePixelRatio || 1, 2);
  }

  updateSize();
  if (typeof ResizeObserver !== 'undefined' && stage) {
    const ro = new ResizeObserver(updateSize);
    ro.observe(stage);
  } else {
    window.addEventListener('resize', updateSize);
  }

  const timer = new THREE.Timer();
  timer.connect(document);

  let isVisible = true;
  if (typeof IntersectionObserver !== 'undefined') {
    const io = new IntersectionObserver(
      (entries) => {
        isVisible = entries.some((e) => e.isIntersecting);
        if (isVisible && !reducedMotion) {
          renderer.setAnimationLoop(renderFrame);
        } else {
          renderer.setAnimationLoop(null);
        }
      },
      { threshold: 0.05 }
    );
    io.observe(canvas);
  }

  function updateScene(elapsed, delta) {
    pulseEnergy = Math.max(0, pulseEnergy - delta * 1.4);
    haloMat.uniforms.uTime.value = elapsed;
    haloMat.uniforms.uPulse.value = pulseEnergy;
    haloMat.uniforms.uColorA.value.lerp(targetHaloColorA, Math.min(1, delta * 3.5));
    haloMat.uniforms.uColorB.value.lerp(targetHaloColorB, Math.min(1, delta * 3.5));
    particleMat.uniforms.uTime.value = elapsed;

    coreMesh.rotation.y += delta * (modeTargetSpin + pulseEnergy * 0.9);
    coreMesh.rotation.x = Math.sin(elapsed * 0.45) * 0.22 + modeTargetTilt * 0.35;
    cageLines.rotation.y -= delta * 0.14;
    cageLines.rotation.z = Math.cos(elapsed * 0.3) * 0.15;

    ringMeshes[0].rotation.z += delta * 0.35;
    ringMeshes[1].rotation.z -= delta * 0.22;
    ringMeshes[2].rotation.x += delta * 0.18;

    for (let i = 0; i < satCount; i++) {
      const s = satData[i];
      const ang = elapsed * s.speed + s.phase;
      dummy.position.set(
        Math.cos(ang) * s.radius,
        Math.sin(ang * 1.2) * Math.sin(s.tilt) * s.radius * 0.65,
        Math.sin(ang) * s.radius
      );
      dummy.rotation.set(ang, ang * 0.7, 0);
      dummy.scale.setScalar(s.scale * (1 + pulseEnergy * 0.2));
      dummy.updateMatrix();
      satInstanced.setMatrixAt(i, dummy.matrix);
    }
    satInstanced.instanceMatrix.needsUpdate = true;

    const smoothX = targetRotX + dragOffsetX + scrollProgress * 0.25;
    const smoothY = targetRotY + dragOffsetY + elapsed * 0.06;
    rig.rotation.x += (smoothX - rig.rotation.x) * Math.min(1, delta * 4.5);
    rig.rotation.y += (smoothY - rig.rotation.y) * Math.min(1, delta * 4.5);
    camera.position.z += (6.4 + scrollProgress * 1.15 - camera.position.z) * Math.min(1, delta * 4.0);
    rimCyan.intensity = 105 + pulseEnergy * 65;
    particles.rotation.y = elapsed * 0.025;
  }

  function renderFrame() {
    timer.update();
    const delta = Math.min(0.05, timer.getDelta());
    const elapsed = timer.getElapsed();
    updateScene(elapsed, delta);
    renderer.render(scene, camera);
  }

  updateScene(0, 0.016);
  renderer.render(scene, camera);
  canvas.dataset.webglReady = 'true';

  if (!reducedMotion && isVisible) {
    renderer.setAnimationLoop(renderFrame);
  }
}

initHeroScene();
