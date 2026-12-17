/*
 * Helcrafters Technology Solutions: the 3D background scene.
 * Source file. The site loads the bundled copy at assets/js/scene.js;
 * rebuild it with `npm run build` after editing this file.
 */
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  Color,
  EdgesGeometry,
  FogExp2,
  Group,
  IcosahedronGeometry,
  LineBasicMaterial,
  LineSegments,
  Mesh,
  MeshBasicMaterial,
  PerspectiveCamera,
  PlaneGeometry,
  Points,
  PointsMaterial,
  Scene,
  ShaderMaterial,
  SphereGeometry,
  TorusGeometry,
  Vector2,
  Vector3,
  WebGLRenderer
} from "three";

const canvas = document.getElementById("scene");
const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const ready = () => window.dispatchEvent(new Event("scene-ready"));

function webglAvailable() {
  try {
    const c = document.createElement("canvas");
    return !!(window.WebGLRenderingContext && (c.getContext("webgl2") || c.getContext("webgl")));
  } catch (e) {
    return false;
  }
}

if (!canvas || !webglAvailable()) {
  document.documentElement.classList.add("no-webgl");
  ready();
} else {
  init();
}

function init() {
  const CYAN = new Color("#13e8e9");
  const VIOLET = new Color("#7b5cff");
  const BG = new Color("#03032b");

  const isSmall = () => window.innerWidth < 760;
  const lowPower = (navigator.hardwareConcurrency || 4) <= 4 || isSmall();

  const renderer = new WebGLRenderer({ canvas, antialias: !lowPower, alpha: false, powerPreference: "high-performance" });
  renderer.setClearColor(BG, 1);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, lowPower ? 1.5 : 2));

  const scene = new Scene();
  scene.fog = new FogExp2(BG, 0.045);

  const camera = new PerspectiveCamera(50, 1, 0.1, 200);
  camera.position.set(0, 0, 9);

  /* ---------- Glow sprite texture ---------- */
  function makeSprite() {
    const c = document.createElement("canvas");
    c.width = c.height = 64;
    const g = c.getContext("2d");
    const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    grd.addColorStop(0, "rgba(255,255,255,1)");
    grd.addColorStop(0.25, "rgba(255,255,255,0.8)");
    grd.addColorStop(0.6, "rgba(255,255,255,0.15)");
    grd.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = grd;
    g.fillRect(0, 0, 64, 64);
    return new CanvasTexture(c);
  }
  const sprite = makeSprite();

  /* ---------- The core ---------- */
  const core = new Group();
  scene.add(core);

  // Inner energy sphere with a fresnel rim (cyan to violet)
  const fresnelMat = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uA: { value: CYAN },
      uB: { value: VIOLET },
      uPulse: { value: 0 }
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform float uPulse;
      varying vec3 vN;
      varying vec3 vView;
      varying float vWave;
      void main() {
        vec3 p = position;
        float w = sin(p.y * 4.0 + uTime * 1.6) * cos(p.x * 3.0 - uTime * 1.2);
        p += normal * (w * 0.06 + uPulse * 0.25);
        vWave = w;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        vN = normalize(normalMatrix * normal);
        vView = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uA;
      uniform vec3 uB;
      uniform float uPulse;
      varying vec3 vN;
      varying vec3 vView;
      varying float vWave;
      void main() {
        float f = pow(1.0 - max(dot(vN, vView), 0.0), 2.2);
        vec3 col = mix(uA, uB, clamp(vWave * 0.5 + 0.5, 0.0, 1.0));
        float a = f * 0.95 + 0.06 + uPulse * 0.4;
        gl_FragColor = vec4(col * a, a);
      }
    `
  });
  const inner = new Mesh(new SphereGeometry(1.05, 64, 48), fresnelMat);
  core.add(inner);

  // Outer wireframe shell
  const shellGeo = new IcosahedronGeometry(1.6, 1);
  const shell = new LineSegments(
    new EdgesGeometry(shellGeo),
    new LineBasicMaterial({ color: CYAN, transparent: true, opacity: 0.55, blending: AdditiveBlending, depthWrite: false })
  );
  core.add(shell);

  // Glowing nodes on the shell's vertices
  const nodePos = uniqueVertices(shellGeo, 1.6);
  const nodesGeo = new BufferGeometry();
  nodesGeo.setAttribute("position", new BufferAttribute(nodePos, 3));
  const nodes = new Points(
    nodesGeo,
    new PointsMaterial({ size: 0.22, map: sprite, color: CYAN, transparent: true, blending: AdditiveBlending, depthWrite: false })
  );
  shell.add(nodes);

  // Second, counter-rotating faint shell
  const shell2 = new LineSegments(
    new EdgesGeometry(new IcosahedronGeometry(2.05, 0)),
    new LineBasicMaterial({ color: VIOLET, transparent: true, opacity: 0.35, blending: AdditiveBlending, depthWrite: false })
  );
  core.add(shell2);

  // Orbit rings with satellites
  const rings = [];
  const ringDefs = [
    { r: 2.6, tilt: [1.2, 0.2, 0], speed: 0.6, color: CYAN },
    { r: 3.0, tilt: [0.4, 1.1, 0.3], speed: -0.42, color: VIOLET },
    { r: 3.4, tilt: [1.9, -0.5, 0.6], speed: 0.3, color: CYAN }
  ];
  ringDefs.forEach((d) => {
    const g = new Group();
    g.rotation.set(d.tilt[0], d.tilt[1], d.tilt[2]);
    const torus = new Mesh(
      new TorusGeometry(d.r, 0.008, 6, 180),
      new MeshBasicMaterial({ color: d.color, transparent: true, opacity: 0.45, blending: AdditiveBlending, depthWrite: false })
    );
    g.add(torus);
    const satGeo = new BufferGeometry();
    satGeo.setAttribute("position", new BufferAttribute(new Float32Array([d.r, 0, 0]), 3));
    const sat = new Points(
      satGeo,
      new PointsMaterial({ size: 0.45, map: sprite, color: d.color, transparent: true, blending: AdditiveBlending, depthWrite: false })
    );
    const satHolder = new Group();
    satHolder.add(sat);
    g.add(satHolder);
    core.add(g);
    rings.push({ group: g, holder: satHolder, speed: d.speed });
  });

  // Shockwave ring for click / tap pulses
  const shock = new Mesh(
    new TorusGeometry(1, 0.02, 8, 120),
    new MeshBasicMaterial({ color: CYAN, transparent: true, opacity: 0, blending: AdditiveBlending, depthWrite: false })
  );
  core.add(shock);

  /* ---------- Data network around the core ---------- */
  const netCount = lowPower ? 70 : 130;
  const netR = 4.6;
  const netPts = new Float32Array(netCount * 3);
  for (let i = 0; i < netCount; i++) {
    // Fibonacci sphere with jitter
    const y = 1 - (i / (netCount - 1)) * 2;
    const rad = Math.sqrt(1 - y * y);
    const th = i * 2.399963;
    const r = netR * (0.85 + Math.random() * 0.3);
    netPts[i * 3] = Math.cos(th) * rad * r;
    netPts[i * 3 + 1] = y * r;
    netPts[i * 3 + 2] = Math.sin(th) * rad * r;
  }
  const linePos = [];
  const maxD = lowPower ? 2.1 : 1.8;
  for (let i = 0; i < netCount; i++) {
    for (let j = i + 1; j < netCount; j++) {
      const dx = netPts[i * 3] - netPts[j * 3];
      const dy = netPts[i * 3 + 1] - netPts[j * 3 + 1];
      const dz = netPts[i * 3 + 2] - netPts[j * 3 + 2];
      if (dx * dx + dy * dy + dz * dz < maxD * maxD) {
        linePos.push(netPts[i * 3], netPts[i * 3 + 1], netPts[i * 3 + 2], netPts[j * 3], netPts[j * 3 + 1], netPts[j * 3 + 2]);
      }
    }
  }
  const network = new Group();
  const netLinesGeo = new BufferGeometry();
  netLinesGeo.setAttribute("position", new BufferAttribute(new Float32Array(linePos), 3));
  network.add(
    new LineSegments(
      netLinesGeo,
      new LineBasicMaterial({ color: CYAN, transparent: true, opacity: 0.12, blending: AdditiveBlending, depthWrite: false })
    )
  );
  const netPtsGeo = new BufferGeometry();
  netPtsGeo.setAttribute("position", new BufferAttribute(netPts, 3));
  network.add(
    new Points(
      netPtsGeo,
      new PointsMaterial({ size: 0.12, map: sprite, color: new Color("#8fe9ff"), transparent: true, opacity: 0.9, blending: AdditiveBlending, depthWrite: false })
    )
  );
  core.add(network);

  /* ---------- Starfield / particle dust ---------- */
  const starCount = lowPower ? 900 : 2200;
  const starPos = new Float32Array(starCount * 3);
  const starCol = new Float32Array(starCount * 3);
  const tmp = new Color();
  for (let i = 0; i < starCount; i++) {
    const r = 12 + Math.random() * 45;
    const th = Math.random() * Math.PI * 2;
    const ph = Math.acos(2 * Math.random() - 1);
    starPos[i * 3] = r * Math.sin(ph) * Math.cos(th);
    starPos[i * 3 + 1] = r * Math.cos(ph) * 0.7;
    starPos[i * 3 + 2] = r * Math.sin(ph) * Math.sin(th) - 10;
    tmp.copy(CYAN).lerp(VIOLET, Math.random()).lerp(new Color(1, 1, 1), Math.random() * 0.4);
    starCol[i * 3] = tmp.r;
    starCol[i * 3 + 1] = tmp.g;
    starCol[i * 3 + 2] = tmp.b;
  }
  const starGeo = new BufferGeometry();
  starGeo.setAttribute("position", new BufferAttribute(starPos, 3));
  starGeo.setAttribute("color", new BufferAttribute(starCol, 3));
  const stars = new Points(
    starGeo,
    new PointsMaterial({ size: 0.22, map: sprite, vertexColors: true, transparent: true, opacity: 0.85, blending: AdditiveBlending, depthWrite: false, sizeAttenuation: true })
  );
  scene.add(stars);

  /* ---------- Neon grid floor ---------- */
  const gridMat = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: CYAN },
      uColor2: { value: VIOLET }
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vW;
      void main() {
        vUv = uv;
        vec4 w = modelMatrix * vec4(position, 1.0);
        vW = w.xyz;
        gl_Position = projectionMatrix * viewMatrix * w;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uColor;
      uniform vec3 uColor2;
      varying vec2 vUv;
      varying vec3 vW;
      float gridLine(vec2 p, float w) {
        vec2 g = abs(fract(p - 0.5) - 0.5) / fwidth(p);
        return 1.0 - min(min(g.x, g.y), 1.0);
      }
      void main() {
        vec2 p = vW.xz * 0.9;
        p.y += uTime * 0.6;
        float l = gridLine(p, 1.0);
        float d = length(vW.xz - vec2(0.0, -6.0));
        float fade = smoothstep(26.0, 2.0, d);
        vec3 col = mix(uColor, uColor2, smoothstep(0.0, 22.0, d));
        float a = l * fade * 0.55;
        gl_FragColor = vec4(col * a, a);
      }
    `
  });
  const grid = new Mesh(new PlaneGeometry(80, 80, 1, 1), gridMat);
  grid.rotation.x = -Math.PI / 2;
  grid.position.set(0, -4.2, -6);
  scene.add(grid);

  /* ---------- Interaction state ---------- */
  const pointer = new Vector2(0, 0);
  const pointerSmooth = new Vector2(0, 0);
  let scrollP = 0;
  let scrollSmooth = 0;
  let lastScrollY = window.scrollY;
  let scrollVel = 0;
  let pulse = 0;
  let shockT = 1;

  window.addEventListener(
    "pointermove",
    (e) => {
      pointer.set((e.clientX / window.innerWidth) * 2 - 1, -(e.clientY / window.innerHeight) * 2 + 1);
    },
    { passive: true }
  );

  // Click or tap on empty space (not on links/buttons/forms) sends a pulse through the core
  window.addEventListener("pointerdown", (e) => {
    if (e.target.closest("a, button, input, textarea, select, label, .glass")) return;
    pulse = 1;
    shockT = 0;
  });

  function updateScroll() {
    const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    scrollP = Math.min(1, Math.max(0, window.scrollY / max));
    scrollVel += (window.scrollY - lastScrollY) * 0.002;
    lastScrollY = window.scrollY;
  }
  window.addEventListener("scroll", updateScroll, { passive: true });
  updateScroll();

  /* ---------- Layout per screen size ---------- */
  let layout = {};
  function resize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // Keep the core a sensible size on tall phones
    camera.fov = w / h < 0.8 ? 62 : 50;
    camera.updateProjectionMatrix();
    if (w < 760) {
      layout = { x0: 0, y0: 2.35, s0: 0.56, x1: 0, y1: 0.6, s1: 0.8, z1: -7 };
    } else if (w < 1100) {
      layout = { x0: 2.3, y0: 0.2, s0: 0.78, x1: 1.8, y1: 0.3, s1: 0.9, z1: -6 };
    } else {
      layout = { x0: 3.2, y0: 0.1, s0: 0.95, x1: 3.4, y1: 0.2, s1: 0.95, z1: -5 };
    }
  }
  window.addEventListener("resize", resize);
  resize();

  /* ---------- Animation loop ---------- */
  const lerp = (a, b, t) => a + (b - a) * t;
  const smooth = (t) => t * t * (3 - 2 * t);
  let t = 0;
  let last = performance.now();
  let running = true;
  const camTarget = new Vector3();

  function frame(now) {
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    t += dt;

    pointerSmooth.lerp(pointer, 0.05);
    scrollSmooth = lerp(scrollSmooth, scrollP, 0.08);
    scrollVel *= 0.92;
    pulse *= 0.93;

    // Core path: right of the hero text, then drifts left while scrolling, then back to centre near the end
    const a = smooth(Math.min(1, scrollSmooth * 3));
    const b = smooth(Math.max(0, (scrollSmooth - 0.7) / 0.3));
    core.position.x = lerp(lerp(layout.x0, layout.x1, a), 0, b * 0.7);
    core.position.y = lerp(layout.y0, layout.y1, a) + Math.sin(t * 0.8) * 0.12;
    // Past the hero the core recedes into the background so text stays easy to read
    core.position.z = lerp(0, layout.z1, a) * (1 - b * 0.6);
    const s = lerp(layout.s0, layout.s1, a) * (1 + pulse * 0.12);
    core.scale.setScalar(s);

    const spin = 1 + Math.abs(scrollVel) * 6;
    shell.rotation.y += dt * 0.25 * spin;
    shell.rotation.x += dt * 0.12 * spin;
    shell2.rotation.y -= dt * 0.18 * spin;
    shell2.rotation.z += dt * 0.1 * spin;
    network.rotation.y += dt * 0.05 * spin;
    network.rotation.x = Math.sin(t * 0.1) * 0.2;
    rings.forEach((r) => {
      r.holder.rotation.z += dt * r.speed * spin;
    });

    // Core leans toward the pointer
    core.rotation.y = lerp(core.rotation.y, pointerSmooth.x * 0.6 + scrollSmooth * Math.PI, 0.08);
    core.rotation.x = lerp(core.rotation.x, -pointerSmooth.y * 0.4, 0.08);

    fresnelMat.uniforms.uTime.value = t;
    fresnelMat.uniforms.uPulse.value = pulse;
    gridMat.uniforms.uTime.value = t;

    // Shockwave
    if (shockT < 1) {
      shockT = Math.min(1, shockT + dt * 1.2);
      shock.scale.setScalar(1 + shockT * 4);
      shock.material.opacity = (1 - shockT) * 0.9;
      shock.rotation.x = Math.PI / 2 + pointerSmooth.y;
    } else {
      shock.material.opacity = 0;
    }

    stars.rotation.y = t * 0.01 + scrollSmooth * 0.6;
    stars.rotation.x = scrollSmooth * 0.25;

    // Camera parallax and a slow dolly while scrolling
    camTarget.set(pointerSmooth.x * 0.8, pointerSmooth.y * 0.5 - scrollSmooth * 1.2, 9 - scrollSmooth * 1.5);
    camera.position.lerp(camTarget, 0.05);
    camera.lookAt(0, -scrollSmooth * 0.8, 0);
    grid.position.y = -4.2 - scrollSmooth * 1.5;

    renderer.render(scene, camera);
    if (running && !reduceMotion) requestAnimationFrame(frame);
  }

  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      running = false;
    } else if (!running) {
      running = true;
      last = performance.now();
      if (!reduceMotion) requestAnimationFrame(frame);
    }
  });

  if (reduceMotion) {
    // One still frame, redrawn on resize and scroll so the layout stays right
    const still = () => {
      scrollSmooth = scrollP;
      frame(performance.now());
    };
    window.addEventListener("resize", still);
    window.addEventListener("scroll", still, { passive: true });
    still();
  } else {
    requestAnimationFrame(frame);
  }
  // Expose a hook for automated visual checks
  window.__hcScene = { renderer, scene, camera };
  ready();
}

function uniqueVertices(geo, radius) {
  const p = geo.attributes.position.array;
  const seen = new Set();
  const out = [];
  for (let i = 0; i < p.length; i += 3) {
    const k = `${p[i].toFixed(3)},${p[i + 1].toFixed(3)},${p[i + 2].toFixed(3)}`;
    if (seen.has(k)) continue;
    seen.add(k);
    const v = new Vector3(p[i], p[i + 1], p[i + 2]).setLength(radius);
    out.push(v.x, v.y, v.z);
  }
  return new Float32Array(out);
}
