import type * as THREE_NS from 'three';

export interface CourtroomStation {
  num: number;
  title: string;
  text: string;
  chips: string[];
  marker: [number, number, number];
  focus: [number, number, number];
  zoom?: number;
  ring: [number, number, number];
}

export type CourtroomStationsMap = Record<number, CourtroomStation>;

export interface CourtroomOptions {
  stations?: CourtroomStationsMap;
  showFlow?: boolean;
  onSelect?: (id: number | null) => void;
  onHover?: (id: number | null) => void;
}

export interface CourtroomController {
  select: (id: number | null) => void;
  setFlow: (on: boolean) => void;
  resetView: () => void;
  dispose: () => void;
  readonly selected: number | null;
}

export const DEFAULT_STATIONS: CourtroomStationsMap = {
  1: {
    num: 1,
    title: 'Case registry',
    text: 'Court Staff register cases, schedule hearings and upload private PDFs.',
    chips: ['Case registration', 'Hearing schedule', 'PDF upload'],
    marker: [-3.9, 2.6, 0.6],
    focus: [-3.6, 1.2, 0.6],
    zoom: 2.0,
    ring: [-4.1, 0.6, 2.2],
  },
  2: {
    num: 2,
    title: 'Judge bench',
    text: 'Assigned Judges review hearing audio, timestamped transcripts and cited summaries.',
    chips: ['Draft transcript', 'Human review', 'Cited summary'],
    marker: [-0.9, 3.6, -3.7],
    focus: [-0.6, 1.4, -3.0],
    zoom: 1.7,
    ring: [-0.6, -3.2, 3.6],
  },
  3: {
    num: 3,
    title: 'Document archive',
    text: 'Scanned bundles and orders are stored privately with exact page numbers preserved.',
    chips: ['OCR', 'Page citations', 'Private storage'],
    marker: [4.6, 3.3, -4.3],
    focus: [4.4, 1.2, -3.8],
    zoom: 2.1,
    ring: [4.4, -3.8, 2.4],
  },
  4: {
    num: 4,
    title: 'Citizen updates',
    text: 'Litigants see public-safe case status, hearing dates and plain-language explanations.',
    chips: ['Case status', 'Hearing dates', 'Hindi and English'],
    marker: [1.0, 2.5, 4.6],
    focus: [1.4, 1.0, 4.2],
    zoom: 2.1,
    ring: [1.1, 4.6, 2.5],
  },
};

export function createCourtroom(
  THREE: typeof THREE_NS,
  container: HTMLElement,
  opts: CourtroomOptions = {},
): CourtroomController {
  const REV = parseInt(THREE.REVISION, 10);
  const LM = REV >= 155 ? Math.PI : 1;
  const reduceMotion =
    typeof window !== 'undefined' &&
    Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
  const stations = opts.stations ?? DEFAULT_STATIONS;

  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    alpha: true,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.domElement.style.cssText =
    'display:block;width:100%;height:100%;touch-action:pan-y;outline:none';
  renderer.domElement.setAttribute('role', 'img');
  renderer.domElement.setAttribute(
    'aria-label',
    'Interactive 3D courtroom with four stations: case registry, judge bench, document archive and citizen gallery',
  );
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-10, 10, 10, -10, -80, 120);

  const mats: Record<string, THREE_NS.MeshStandardMaterial> = {};
  const mat = (hex: number, o: THREE_NS.MeshStandardMaterialParameters = {}) => {
    const k = `${hex}${JSON.stringify(o)}`;
    if (!mats[k]) {
      mats[k] = new THREE.MeshStandardMaterial({
        color: hex,
        roughness: 0.82,
        metalness: 0.0,
        ...o,
      });
    }
    return mats[k];
  };

  const srgb = (tex: THREE_NS.CanvasTexture) => {
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  };

  const box = (
    w: number,
    h: number,
    d: number,
    color: number,
    x = 0,
    y = 0,
    z = 0,
    parent?: THREE_NS.Object3D,
    o: {
      mat?: THREE_NS.Material;
      m?: THREE_NS.MeshStandardMaterialParameters;
      cast?: boolean;
      recv?: boolean;
    } = {},
  ) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), o.mat ?? mat(color, o.m));
    m.position.set(x, y, z);
    m.castShadow = o.cast !== false;
    m.receiveShadow = o.recv !== false;
    if (parent) parent.add(m);
    return m;
  };

  const cyl = (
    rt: number,
    rb: number,
    h: number,
    color: number,
    x: number,
    y: number,
    z: number,
    parent?: THREE_NS.Object3D,
    seg = 14,
    o: { mat?: THREE_NS.Material; m?: THREE_NS.MeshStandardMaterialParameters } = {},
  ) => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), o.mat ?? mat(color, o.m));
    m.position.set(x, y, z);
    m.castShadow = true;
    m.receiveShadow = true;
    if (parent) parent.add(m);
    return m;
  };

  const sph = (
    r: number,
    color: number,
    x: number,
    y: number,
    z: number,
    parent?: THREE_NS.Object3D,
    o: { m?: THREE_NS.MeshStandardMaterialParameters } = {},
  ) => {
    const m = new THREE.Mesh(new THREE.SphereGeometry(r, 18, 14), mat(color, o.m));
    m.position.set(x, y, z);
    m.castShadow = true;
    if (parent) parent.add(m);
    return m;
  };

  const rnd = (() => {
    let s = 7;
    return () => (s = (s * 16807) % 2147483647) / 2147483647;
  })();

  const C = {
    plaster: 0xe9dec9,
    wood: 0x8b5c3b,
    woodDark: 0x5d3a24,
    woodLight: 0xa97650,
    floorEdge: 0xa8926f,
    brick: 0xd4574a,
    cream: 0xf3ecdd,
    steel: 0x9aa1a8,
    steelDark: 0x6e757c,
    suit: 0x1d1b1c,
    suit2: 0x2b2a2e,
    skinA: 0xc8956f,
    skinB: 0xe0b48f,
    skinC: 0x8e5b3d,
    paper: 0xf6f2e8,
  };

  function canvasTex(
    w: number,
    h: number,
    draw: (g: CanvasRenderingContext2D, w: number, h: number) => void,
  ) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const ctx = c.getContext('2d');
    if (ctx) draw(ctx, w, h);
    const t = new THREE.CanvasTexture(c);
    srgb(t);
    t.anisotropy = 4;
    return t;
  }

  const floorTex = canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = '#cdb99b';
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 8; i++) {
      g.fillStyle = i % 2 ? 'rgba(120,90,50,0.05)' : 'rgba(255,255,255,0.05)';
      g.fillRect(0, i * 64, w, 64);
      g.fillStyle = 'rgba(90,65,35,0.28)';
      g.fillRect(0, i * 64, w, 2);
      for (let k = 0; k < 3; k++) {
        g.fillStyle = 'rgba(90,65,35,0.2)';
        g.fillRect((i * 97 + k * 173) % 500, i * 64, 2, 64);
      }
    }
  });
  floorTex.wrapS = THREE.RepeatWrapping;
  floorTex.wrapT = THREE.RepeatWrapping;
  floorTex.repeat.set(3.2, 2.8);

  function screenTex(title: string, rows: Array<[string, string]>, accent = '#D4574A') {
    return canvasTex(512, 320, (g, w, h) => {
      g.fillStyle = '#14100d';
      g.fillRect(0, 0, w, h);
      g.fillStyle = '#1f1914';
      g.fillRect(0, 0, w, 46);
      g.fillStyle = accent;
      g.beginPath();
      g.arc(26, 23, 8, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#f3ecdd';
      g.font = '600 22px sans-serif';
      g.fillText(title, 46, 31);
      rows.forEach((r, i) => {
        const y = 70 + i * 46;
        g.fillStyle = i === 1 ? 'rgba(212,87,74,0.22)' : 'rgba(243,236,221,0.05)';
        g.fillRect(16, y - 20, w - 32, 38);
        g.fillStyle = '#b9ae9a';
        g.font = '500 17px monospace';
        g.fillText(r[0], 28, y + 4);
        g.fillStyle = '#f3ecdd';
        g.font = '500 19px sans-serif';
        g.fillText(r[1], 128, y + 5);
      });
    });
  }

  const emblemTex = canvasTex(256, 256, (g, w) => {
    g.lineCap = 'round';
    g.lineJoin = 'round';
    const s = w / 64;
    g.strokeStyle = '#f3ecdd';
    g.lineWidth = 7 * s;
    g.beginPath();
    g.arc(32 * s, 32 * s, 21 * s, -0.78, 0.78 + Math.PI, true);
    g.stroke();
    g.strokeStyle = '#d4574a';
    g.fillStyle = '#d4574a';
    g.lineWidth = 3.4 * s;
    g.beginPath();
    g.moveTo(34 * s, 23 * s);
    g.lineTo(34 * s, 43 * s);
    g.moveTo(27 * s, 43 * s);
    g.lineTo(41 * s, 43 * s);
    g.moveTo(25.5 * s, 27 * s);
    g.lineTo(42.5 * s, 27 * s);
    g.stroke();
    g.lineWidth = 2 * s;
    g.beginPath();
    g.moveTo(25.5 * s, 27 * s);
    g.lineTo(25.5 * s, 32 * s);
    g.moveTo(42.5 * s, 27 * s);
    g.lineTo(42.5 * s, 32 * s);
    g.stroke();
    (
      [
        [25.5, 33],
        [42.5, 33],
      ] as const
    ).forEach(([x, y]) => {
      g.beginPath();
      g.arc(x * s, y * s, 3.6 * s, 0, Math.PI);
      g.closePath();
      g.fill();
    });
    g.beginPath();
    g.arc(46.4 * s, 17.6 * s, 4.6 * s, 0, Math.PI * 2);
    g.fill();
  });

  const glowTex = canvasTex(64, 256, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, 'rgba(255,235,190,0.9)');
    gr.addColorStop(1, 'rgba(255,235,190,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, w, h);
    const gx = g.createLinearGradient(0, 0, w, 0);
    gx.addColorStop(0, 'rgba(0,0,0,1)');
    gx.addColorStop(0.5, 'rgba(0,0,0,0)');
    gx.addColorStop(1, 'rgba(0,0,0,1)');
    g.globalCompositeOperation = 'destination-out';
    g.fillStyle = gx;
    g.fillRect(0, 0, w, h);
  });

  const shadowTex = canvasTex(256, 256, (g, w) => {
    const r = g.createRadialGradient(w / 2, w / 2, 10, w / 2, w / 2, w / 2);
    r.addColorStop(0, 'rgba(0,0,0,0.65)');
    r.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = r;
    g.fillRect(0, 0, w, w);
  });

  scene.add(new THREE.HemisphereLight(0xfff1dc, 0x3a2a20, 0.62 * LM));
  const key = new THREE.DirectionalLight(0xffe6bd, 1.15 * LM);
  key.position.set(-9, 15, 8);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, {
    left: -13,
    right: 13,
    top: 13,
    bottom: -13,
    near: 1,
    far: 50,
  });
  key.shadow.bias = -0.0004;
  key.shadow.radius = 4;
  scene.add(key);

  const fill = new THREE.DirectionalLight(0xbfd2ff, 0.18 * LM);
  fill.position.set(10, 6, 10);
  scene.add(fill);

  const RX = 6.5;
  const RZ0 = -5;
  const RZ1 = 6;
  const WH = 5.2;
  const ROOM = new THREE.Group();
  scene.add(ROOM);

  const sh = new THREE.Mesh(
    new THREE.PlaneGeometry(30, 26),
    new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false }),
  );
  sh.rotation.x = -Math.PI / 2;
  sh.position.set(0, -0.62, 0.5);
  scene.add(sh);

  const floorMat = new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.7 });
  const slab = new THREE.Mesh(new THREE.BoxGeometry(RX * 2, 0.5, RZ1 - RZ0), [
    mat(C.floorEdge),
    mat(C.floorEdge),
    floorMat,
    mat(0x7c6a4f),
    mat(C.floorEdge),
    mat(C.floorEdge),
  ]);
  slab.position.set(0, -0.25, (RZ0 + RZ1) / 2);
  slab.receiveShadow = true;
  ROOM.add(slab);

  box(RX * 2 + 0.5, WH, 0.45, C.plaster, 0, WH / 2, RZ0 - 0.225, ROOM, { cast: false });
  box(0.45, WH, RZ1 - RZ0 + 0.45, C.plaster, -RX - 0.225, WH / 2, (RZ0 + RZ1) / 2 - 0.225, ROOM, {
    cast: false,
  });
  box(RX * 2 + 0.5, 0.18, 0.55, C.woodDark, 0, WH + 0.09, RZ0 - 0.225, ROOM, { cast: false });
  box(0.55, 0.18, RZ1 - RZ0 + 0.45, C.woodDark, -RX - 0.225, WH + 0.09, (RZ0 + RZ1) / 2 - 0.225, ROOM, {
    cast: false,
  });

  function wainscot(len: number) {
    const g = new THREE.Group();
    box(len, 1.95, 0.14, C.wood, 0, 0.975, 0, g);
    box(len, 0.12, 0.22, C.woodDark, 0, 1.99, 0.03, g);
    box(len, 0.16, 0.2, C.woodDark, 0, 0.08, 0.03, g);
    const n = Math.floor(len / 1.45);
    for (let i = 0; i < n; i++) {
      const x = -len / 2 + (i + 0.5) * (len / n);
      box(len / n - 0.34, 1.32, 0.05, C.woodLight, x, 1.0, 0.09, g, { cast: false });
      box(len / n - 0.5, 1.16, 0.03, C.wood, x, 1.0, 0.115, g, { cast: false });
    }
    return g;
  }

  const w1 = wainscot(RX * 2);
  w1.position.set(0, 0, RZ0 + 0.07);
  ROOM.add(w1);
  const w2 = wainscot(RZ1 - RZ0);
  w2.rotation.y = Math.PI / 2;
  w2.position.set(-RX + 0.07, 0, (RZ0 + RZ1) / 2);
  ROOM.add(w2);

  [-6.2, -1.8, 2.2, 6.2].forEach((x) => {
    box(0.55, WH, 0.34, C.wood, x, WH / 2, RZ0 + 0.17, ROOM, { cast: false });
    box(0.7, 0.22, 0.42, C.woodDark, x, WH - 0.2, RZ0 + 0.2, ROOM, { cast: false });
    box(0.7, 0.2, 0.42, C.woodDark, x, 0.1, RZ0 + 0.2, ROOM, { cast: false });
  });
  [-4.7, 0.2, 5.4].forEach((z) => {
    box(0.34, WH, 0.55, C.wood, -RX + 0.17, WH / 2, z, ROOM, { cast: false });
    box(0.42, 0.22, 0.7, C.woodDark, -RX + 0.2, WH - 0.2, z, ROOM, { cast: false });
    box(0.42, 0.2, 0.7, C.woodDark, -RX + 0.2, 0.1, z, ROOM, { cast: false });
  });

  function archWindow(w: number, h: number) {
    const g = new THREE.Group();
    const shp = new THREE.Shape();
    shp.moveTo(-w / 2, 0);
    shp.lineTo(-w / 2, h);
    shp.absarc(0, h, w / 2, Math.PI, 0, true);
    shp.lineTo(w / 2, 0);
    shp.lineTo(-w / 2, 0);
    const frameS = new THREE.Shape();
    const fw = w + 0.3;
    const fh = h;
    frameS.moveTo(-fw / 2, -0.15);
    frameS.lineTo(-fw / 2, fh);
    frameS.absarc(0, fh, fw / 2, Math.PI, 0, true);
    frameS.lineTo(fw / 2, -0.15);
    frameS.lineTo(-fw / 2, -0.15);
    const frame = new THREE.Mesh(
      new THREE.ExtrudeGeometry(frameS, { depth: 0.14, bevelEnabled: false }),
      mat(C.woodDark),
    );
    g.add(frame);
    const glassMat = new THREE.MeshBasicMaterial({ color: 0xfff1d0 });
    const glass = new THREE.Mesh(new THREE.ShapeGeometry(shp), glassMat);
    glass.position.z = 0.16;
    g.add(glass);
    const bars = mat(C.woodDark);
    box(0.07, h + w / 2, 0.06, 0, 0, (h + w / 2) / 2, 0.19, g, { mat: bars, cast: false });
    box(w, 0.07, 0.06, 0, 0, h * 0.35, 0.19, g, { mat: bars, cast: false });
    box(w, 0.07, 0.06, 0, 0, h * 0.7, 0.19, g, { mat: bars, cast: false });
    box(w + 0.5, 0.14, 0.3, 0, 0, -0.1, 0.1, g, { mat: mat(C.woodLight), cast: false });
    return g;
  }

  const winA = archWindow(1.25, 2.1);
  winA.position.set(-4.0, 2.25, RZ0 + 0.01);
  ROOM.add(winA);
  const winB = archWindow(1.25, 2.1);
  winB.position.set(0.4, 2.25, RZ0 + 0.01);
  ROOM.add(winB);
  const winC = archWindow(1.25, 2.1);
  winC.rotation.y = Math.PI / 2;
  winC.position.set(-RX + 0.01, 2.25, 0.9);
  ROOM.add(winC);
  const winD = archWindow(1.25, 2.1);
  winD.rotation.y = Math.PI / 2;
  winD.position.set(-RX + 0.01, 2.25, 3.9);
  ROOM.add(winD);

  const shaftMat = new THREE.MeshBasicMaterial({
    map: glowTex,
    transparent: true,
    opacity: 0.2,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  function shaft(x: number, y: number, z: number, dir: THREE_NS.Vector3, w = 1.5, len = 7) {
    const geo = new THREE.PlaneGeometry(w, len);
    geo.translate(0, -len / 2, 0);
    const m = new THREE.Mesh(geo, shaftMat);
    m.position.set(x, y, z);
    m.lookAt(x + dir.x, y + dir.y, z + dir.z);
    scene.add(m);
    return m;
  }

  const shafts = [
    shaft(-4.0, 3.4, RZ0 + 0.3, new THREE.Vector3(0.45, -1, 0.9)),
    shaft(0.4, 3.4, RZ0 + 0.3, new THREE.Vector3(0.45, -1, 0.9)),
    shaft(-RX + 0.3, 3.4, 0.9, new THREE.Vector3(0.9, -1, 0.35)),
  ];
  shafts.forEach((s) => {
    s.rotation.z = 0;
  });

  const emblem = new THREE.Mesh(
    new THREE.PlaneGeometry(1.5, 1.5),
    new THREE.MeshBasicMaterial({ map: emblemTex, transparent: true }),
  );
  emblem.position.set(-1.8, 3.35, RZ0 + 0.06);
  ROOM.add(emblem);

  const clock = cyl(0.42, 0.42, 0.1, 0, 4.45, 3.9, RZ0 + 0.14, ROOM, 28, { mat: mat(C.cream) });
  clock.rotation.x = Math.PI / 2;
  clock.position.set(3.0, 3.55, RZ0 + 0.12);
  const clockRim = cyl(0.5, 0.5, 0.08, 0, 0, 0, 0, ROOM, 28, { mat: mat(C.woodDark) });
  clockRim.rotation.x = Math.PI / 2;
  clockRim.position.set(3.0, 3.55, RZ0 + 0.09);
  const hand1 = box(0.05, 0.32, 0.03, 0x1a1410, 3.0, 3.66, RZ0 + 0.2, ROOM, { cast: false });
  const hand2 = box(0.04, 0.24, 0.03, 0x1a1410, 3.08, 3.55, RZ0 + 0.2, ROOM, { cast: false });
  hand2.rotation.z = -1.1;

  interface PersonRig {
    armL: THREE_NS.Group;
    armR: THREE_NS.Group;
    head: THREE_NS.Mesh;
  }

  function person(
    o: {
      suit?: number;
      skin?: number;
      hair?: number;
      seated?: boolean;
      robe?: boolean;
      tie?: number | null;
      female?: boolean;
      grey?: boolean;
      scale?: number;
      hairless?: boolean;
    } = {},
  ) {
    const {
      suit = C.suit,
      skin = C.skinA,
      hair = 0x1a1410,
      seated = false,
      robe = false,
      tie = null,
      female = false,
      grey = false,
      scale = 1,
      hairless = false,
    } = o;
    const g = new THREE.Group();
    const legH = 0.82;
    const body = new THREE.Group();
    g.add(body);
    const shW = robe ? 0.74 : 0.62;
    if (seated) {
      box(0.24, 0.2, 0.62, suit, -0.14, 0.58, 0.28, body);
      box(0.24, 0.2, 0.62, suit, 0.14, 0.58, 0.28, body);
      box(0.2, 0.58, 0.22, suit, -0.14, 0.29, 0.56, body);
      box(0.2, 0.58, 0.22, suit, 0.14, 0.29, 0.56, body);
      box(0.22, 0.1, 0.34, 0x120f0e, -0.14, 0.05, 0.64, body);
      box(0.22, 0.1, 0.34, 0x120f0e, 0.14, 0.05, 0.64, body);
    } else {
      box(0.22, legH, 0.26, suit, -0.14, legH / 2, 0, body);
      box(0.22, legH, 0.26, suit, 0.14, legH / 2, 0, body);
      box(0.24, 0.1, 0.38, 0x120f0e, -0.14, 0.05, 0.05, body);
      box(0.24, 0.1, 0.38, 0x120f0e, 0.14, 0.05, 0.05, body);
    }
    const base = seated ? 0.58 : legH;
    const torsoH = 0.78;
    box(shW, torsoH, 0.36, suit, 0, base + torsoH / 2, 0, body);
    if (robe) {
      const skirt = box(shW + 0.08, 0.5, 0.42, suit, 0, base - 0.05, 0, body);
      if (seated) skirt.position.y = base + 0.02;
    }
    if (!robe) box(0.2, 0.44, 0.02, 0xefe9de, 0, base + 0.52, 0.19, body);
    if (tie) box(0.07, 0.34, 0.02, tie, 0, base + 0.48, 0.2, body);
    if (robe) box(0.3, 0.3, 0.02, 0xf1ece0, 0, base + 0.62, 0.19, body);
    cyl(0.07, 0.08, 0.12, skin, 0, base + torsoH + 0.05, 0, body, 10);
    const head = sph(0.2, skin, 0, base + torsoH + 0.26, 0.0, body);
    head.scale.set(0.95, 1.08, 1);
    if (!hairless) {
      const hairMat = grey ? 0xc9c6c0 : hair;
      const cap = new THREE.Mesh(
        new THREE.SphereGeometry(0.215, 18, 12, 0, Math.PI * 2, 0, Math.PI * (female ? 0.62 : 0.52)),
        mat(hairMat),
      );
      cap.position.set(0, base + torsoH + 0.29, -0.02);
      cap.castShadow = true;
      body.add(cap);
      if (female) box(0.3, 0.32, 0.12, hairMat, 0, base + torsoH + 0.12, -0.14, body);
    }
    const armL = new THREE.Group();
    const armR = new THREE.Group();
    armL.position.set(-shW / 2 - 0.08, base + torsoH - 0.08, 0);
    armR.position.set(shW / 2 + 0.08, base + torsoH - 0.08, 0);
    [armL, armR].forEach((a) => {
      box(0.15, 0.6, 0.17, suit, 0, -0.28, 0, a);
      sph(0.075, skin, 0, -0.62, 0, a);
      body.add(a);
    });
    const rig: PersonRig = { armL, armR, head };
    g.userData.rig = rig;
    g.scale.setScalar(scale);
    g.traverse((m) => {
      if ((m as THREE_NS.Mesh).isMesh) m.castShadow = true;
    });
    return { group: g, rig };
  }

  const animated: Array<(t: number) => void> = [];

  function panelledBox(w: number, h: number, d: number, main = C.wood, panel = C.woodLight) {
    const g = new THREE.Group();
    box(w, h, d, main, 0, h / 2, 0, g);
    box(w + 0.08, 0.07, d + 0.08, C.woodDark, 0, h + 0.03, 0, g);
    const nz = Math.max(1, Math.round(w / 0.9));
    for (let i = 0; i < nz; i++) {
      const x = -w / 2 + (i + 0.5) * (w / nz);
      box(w / nz - 0.2, h - 0.3, 0.04, panel, x, h / 2 - 0.02, d / 2 + 0.02, g, { cast: false });
      box(w / nz - 0.36, h - 0.46, 0.03, main, x, h / 2 - 0.02, d / 2 + 0.04, g, { cast: false });
    }
    const nx = Math.max(1, Math.round(d / 0.9));
    for (let i = 0; i < nx; i++) {
      const z = -d / 2 + (i + 0.5) * (d / nx);
      box(0.04, h - 0.3, d / nx - 0.2, panel, w / 2 + 0.02, h / 2 - 0.02, z, g, { cast: false });
      box(0.03, h - 0.46, d / nx - 0.36, main, w / 2 + 0.04, h / 2 - 0.02, z, g, { cast: false });
    }
    return g;
  }

  function papers(
    parent: THREE_NS.Object3D,
    x: number,
    y: number,
    z: number,
    n = 6,
    w = 0.5,
    d = 0.36,
  ) {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    for (let i = 0; i < n; i++) {
      const p = box(w, 0.022, d, C.paper, (rnd() - 0.5) * 0.04, i * 0.024, (rnd() - 0.5) * 0.04, g);
      p.rotation.y = (rnd() - 0.5) * 0.12;
    }
    parent.add(g);
    return g;
  }

  function chair(parent: THREE_NS.Object3D, x: number, z: number, ry = 0, color = 0x2a1d16) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = ry;
    box(0.62, 0.1, 0.6, color, 0, 0.5, 0.05, g);
    box(0.6, 0.8, 0.12, color, 0, 0.95, -0.28, g);
    cyl(0.05, 0.05, 0.5, 0x1a1210, 0, 0.25, 0.05, g, 8);
    box(0.5, 0.04, 0.5, 0x1a1210, 0, 0.02, 0.05, g);
    parent.add(g);
    return g;
  }

  function monitor(
    parent: THREE_NS.Object3D,
    x: number,
    y: number,
    z: number,
    ry: number,
    tex: THREE_NS.CanvasTexture,
  ) {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.rotation.y = ry;
    box(0.9, 0.58, 0.05, 0x1b1816, 0, 0.5, 0, g);
    const scr = new THREE.Mesh(
      new THREE.PlaneGeometry(0.84, 0.52),
      new THREE.MeshBasicMaterial({ map: tex }),
    );
    scr.position.set(0, 0.5, 0.03);
    g.add(scr);
    box(0.1, 0.22, 0.08, 0x1b1816, 0, 0.12, -0.02, g);
    box(0.34, 0.03, 0.22, 0x1b1816, 0, 0.015, -0.02, g);
    parent.add(g);
    return g;
  }

  function mic(parent: THREE_NS.Object3D, x: number, y: number, z: number, ry = 0) {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.rotation.y = ry;
    cyl(0.06, 0.07, 0.04, 0x1a1a1a, 0, 0.02, 0, g, 12);
    cyl(0.012, 0.012, 0.34, 0x1a1a1a, 0, 0.2, 0, g, 6);
    const t = cyl(0.016, 0.016, 0.16, 0x1a1a1a, 0, 0.38, 0.06, g, 6);
    t.rotation.x = 1.1;
    parent.add(g);
    return g;
  }

  const S: Record<number, THREE_NS.Group> = {
    1: new THREE.Group(),
    2: new THREE.Group(),
    3: new THREE.Group(),
    4: new THREE.Group(),
  };
  Object.values(S).forEach((grp) => scene.add(grp));

  // Station 2: Judge bench
  {
    const g = S[2]!;
    box(7.4, 0.5, 2.6, C.woodDark, -0.6, 0.25, -3.55, g);
    box(7.2, 0.04, 2.45, 0x7c2f2a, -0.6, 0.52, -3.55, g, { cast: false });
    box(1.8, 0.25, 0.7, C.woodDark, -3.9, 0.125, -1.95, g);
    box(1.8, 0.12, 0.7, C.wood, -3.9, 0.06, -1.55, g);
    const bench = panelledBox(4.6, 1.1, 0.9);
    bench.position.set(-0.9, 0.52, -3.0);
    g.add(bench);
    box(4.8, 0.08, 1.05, C.woodDark, -0.9, 1.66, -3.0, g);
    const wing = panelledBox(0.8, 0.9, 1.9);
    wing.position.set(-3.45, 0.52, -3.4);
    g.add(wing);
    const wing2 = panelledBox(0.8, 0.9, 1.9);
    wing2.position.set(1.65, 0.52, -3.4);
    g.add(wing2);
    chair(g, -0.9, -3.95, 0, 0x181214);
    const judge = person({ suit: 0x15121a, robe: true, seated: true, grey: true, skin: C.skinB });
    judge.group.position.set(-0.9, 0.52, -4.1);
    g.add(judge.group);
    judge.rig.armL.rotation.x = -1.1;
    judge.rig.armR.rotation.x = -1.1;
    animated.push((t) => {
      judge.rig.head.rotation.y = Math.sin(t * 0.6) * 0.18;
      judge.rig.armR.rotation.x = -1.1 + Math.sin(t * 1.4) * 0.06;
    });
    const lap = new THREE.Group();
    lap.position.set(-1.7, 1.72, -3.0);
    lap.rotation.y = 0.35;
    g.add(lap);
    box(0.75, 0.04, 0.5, 0x2a2725, 0, 0.02, 0, lap);
    const lscr = new THREE.Group();
    lscr.position.set(0, 0.04, -0.24);
    lscr.rotation.x = -0.25;
    lap.add(lscr);
    box(0.75, 0.5, 0.03, 0x2a2725, 0, 0.25, 0, lscr);
    const tr = new THREE.Mesh(
      new THREE.PlaneGeometry(0.69, 0.44),
      new THREE.MeshBasicMaterial({
        map: screenTex('Hearing transcript', [
          ['00:01:12', 'Counsel for petitioner'],
          ['00:01:40', 'Draft, needs review'],
          ['00:02:05', 'Counsel for respondent'],
          ['00:02:31', 'Next date: listed'],
        ]),
      }),
    );
    tr.position.set(0, 0.25, 0.02);
    lscr.add(tr);
    papers(g, -0.1, 1.7, -3.1, 5);
    box(0.5, 0.07, 0.3, C.woodDark, 0.5, 1.74, -2.7, g);
    const gav = new THREE.Group();
    gav.position.set(0.9, 1.72, -2.75);
    g.add(gav);
    box(0.26, 0.05, 0.26, C.woodDark, 0, 0.025, 0, gav);
    const gh = box(0.04, 0.04, 0.26, C.woodLight, 0, 0.12, 0, gav);
    gh.rotation.y = 0.5;
    box(0.1, 0.1, 0.1, C.woodLight, 0.05, 0.17, 0.08, gav);
    mic(g, -0.2, 1.7, -2.65, 0.6);

    const tdesk = panelledBox(1.5, 0.82, 0.85);
    tdesk.position.set(2.55, 0, -1.2);
    tdesk.rotation.y = -Math.PI / 2;
    g.add(tdesk);
    const ttop = box(1.4, 0.06, 0.9, C.woodDark, 2.55, 0.86, -1.2, g);
    ttop.rotation.y = -Math.PI / 2;
    chair(g, 3.45, -1.2, -Math.PI / 2, 0x1d1411);
    const steno = person({ suit: 0x3a2f2a, seated: true, female: true, skin: C.skinC, hair: 0x120d0a });
    steno.group.position.set(3.45, 0, -1.2);
    steno.group.rotation.y = -Math.PI / 2;
    g.add(steno.group);
    steno.rig.armL.rotation.x = -1.3;
    steno.rig.armR.rotation.x = -1.3;
    animated.push((t) => {
      steno.rig.armL.rotation.x = -1.3 + Math.sin(t * 9) * 0.05;
      steno.rig.armR.rotation.x = -1.3 + Math.cos(t * 8) * 0.05;
    });
    monitor(
      g,
      2.5,
      0.88,
      -1.15,
      Math.PI / 2 + 0.5,
      screenTex('Live transcript', [
        ['00:03:02', 'Witness sworn in'],
        ['00:03:19', 'Speaker 1 (draft)'],
        ['00:03:44', 'Speaker 2 (draft)'],
        ['00:04:01', 'Awaiting review'],
      ]),
    );
    papers(g, 2.4, 0.9, -1.65, 3, 0.3, 0.22);
  }

  // Station 1: Case registry
  {
    const g = S[1]!;
    const desk = panelledBox(1.0, 0.82, 2.4);
    desk.position.set(-3.9, 0, 0.6);
    g.add(desk);
    box(1.15, 0.06, 2.55, C.woodDark, -3.9, 0.86, 0.6, g);
    chair(g, -4.95, 0.6, Math.PI / 2, 0x1d1411);
    const clerk = person({ suit: 0x2c2b36, seated: true, female: true, skin: C.skinB, hair: 0x2a1a12 });
    clerk.group.position.set(-4.95, 0, 0.35);
    clerk.group.rotation.y = Math.PI / 2 + 0.05;
    g.add(clerk.group);
    clerk.rig.armL.rotation.x = -1.25;
    clerk.rig.armR.rotation.x = -1.25;
    animated.push((t) => {
      clerk.rig.armR.rotation.x = -1.25 + Math.sin(t * 7) * 0.05;
      clerk.rig.head.rotation.y = Math.sin(t * 0.5) * 0.12;
    });
    monitor(
      g,
      -4.1,
      0.9,
      0.2,
      Math.PI / 2 + 0.75,
      screenTex('Case registry', [
        ['CR-2041/26', 'Registered, Listed'],
        ['CR-2042/26', 'Documents uploaded'],
        ['CR-2043/26', 'Hearing scheduled'],
        ['CR-2044/26', 'Awaiting scrutiny'],
      ]),
    );
    papers(g, -3.8, 0.9, 1.35, 7, 0.34, 0.26);
    papers(g, -3.75, 0.9, 1.0, 4, 0.34, 0.26);
    box(0.3, 0.05, 0.22, 0x2a2018, -3.7, 0.92, -0.2, g);
    cyl(0.06, 0.06, 0.1, C.brick, -3.7, 1.0, -0.2, g, 10);
    const bundles = new THREE.Group();
    bundles.position.set(-RX + 0.5, 1.2, 3.0);
    g.add(bundles);
    box(0.5, 0.07, 2.2, C.woodDark, 0, 0, 0, bundles);
    for (let i = 0; i < 5; i++) {
      const b = box(0.38, 0.3, 0.34, i % 2 ? 0xa63a33 : 0xd8c9a8, 0, 0.19, -0.9 + i * 0.44, bundles);
      b.rotation.y = (rnd() - 0.5) * 0.2;
      box(0.4, 0.03, 0.05, 0xe8dec6, 0, 0.19, -0.9 + i * 0.44, bundles);
    }
  }

  // Station 3: Document archive
  {
    const g = S[3]!;
    for (let i = 0; i < 4; i++) {
      const c = new THREE.Group();
      c.position.set(3.05 + i * 0.98, 0, RZ0 + 0.7);
      g.add(c);
      box(0.9, 2.1, 0.7, C.steel, 0, 1.05, 0, c);
      box(0.94, 0.05, 0.74, C.steelDark, 0, 2.12, 0, c);
      for (let k = 0; k < 4; k++) {
        box(0.78, 0.42, 0.03, 0xb4bac0, 0, 0.35 + k * 0.5, 0.36, c);
        box(0.3, 0.05, 0.05, 0x3a3f44, 0, 0.45 + k * 0.5, 0.4, c);
        box(0.22, 0.1, 0.02, 0xf1ece0, 0, 0.3 + k * 0.5, 0.385, c, { cast: false });
      }
      if (i === 1) {
        box(0.78, 0.3, 0.55, 0x8a9096, 0, 1.35, 0.55, c);
        for (let f = 0; f < 6; f++) {
          box(0.04, 0.26, 0.42, f % 2 ? 0xe6d8b4 : 0xc9553f, -0.3 + f * 0.12, 1.55, 0.58, c);
        }
      }
    }
    papers(g, 3.0, 2.16, RZ0 + 0.7, 8, 0.55, 0.4);
    papers(g, 4.9, 2.16, RZ0 + 0.7, 5, 0.5, 0.4);
    (
      [
        [2.4, -4.2, 14],
        [2.3, -3.6, 9],
        [6.0, -3.3, 11],
      ] as const
    ).forEach(([x, z, n]) => {
      const p = papers(g, x, 0, z, n, 0.6, 0.44);
      p.rotation.y = rnd() * 0.5;
    });
    box(0.8, 0.5, 0.6, 0x9a7a52, 5.7, 0.25, -3.5, g);
    papers(g, 5.7, 0.5, -3.5, 5, 0.6, 0.45);
    const arch = person({ suit: 0x35402f, skin: C.skinC, hair: 0x15100d });
    arch.group.position.set(2.6, 0, -2.6);
    arch.group.rotation.y = 0.4;
    g.add(arch.group);
    arch.rig.armL.rotation.x = -0.9;
    arch.rig.armR.rotation.x = -1.0;
    box(0.36, 0.04, 0.26, C.paper, 2.6, 1.15, -2.2, g);
    animated.push((t) => {
      arch.rig.armR.rotation.x = -1.0 + Math.sin(t * 1.6) * 0.15;
    });
  }

  // Station 4: Citizen gallery & lawyers
  {
    const g = S[4]!;
    const rail = new THREE.Group();
    g.add(rail);
    const z0 = 2.9;
    const x0 = -2.2;
    const x1 = 6.0;
    box(x1 - x0, 0.1, 0.18, C.woodDark, (x0 + x1) / 2, 1.08, z0, rail);
    box(x1 - x0, 0.1, 0.22, C.woodDark, (x0 + x1) / 2, 0.08, z0, rail);
    for (let x = x0 + 0.15; x < x1; x += 0.24) {
      cyl(0.05, 0.05, 0.9, C.wood, x, 0.58, z0, rail, 8);
    }
    [x0, x1, (x0 + x1) / 2 - 1.2].forEach((x) => box(0.2, 1.25, 0.24, C.woodDark, x, 0.62, z0, rail));
    const zA = 2.9;
    box(0.18, 0.1, 5.2, C.woodDark, x0, 1.08, zA - 2.7, rail);
    for (let z = zA - 5.1; z < zA - 0.1; z += 0.24) {
      cyl(0.05, 0.05, 0.9, C.wood, x0, 0.58, z, rail, 8);
    }
    function bench(x: number, z: number, n = 3) {
      const b = new THREE.Group();
      b.position.set(x, 0, z);
      g.add(b);
      box(n * 0.78, 0.1, 0.55, C.woodLight, 0, 0.52, 0, b);
      box(n * 0.78, 0.95, 0.1, C.wood, 0, 0.95, -0.3, b);
      box(0.08, 0.95, 0.65, C.woodDark, -n * 0.39, 0.5, -0.05, b);
      box(0.08, 0.95, 0.65, C.woodDark, n * 0.39, 0.5, -0.05, b);
      return b;
    }
    bench(1.0, 4.0, 4);
    bench(1.0, 5.1, 4);
    bench(5.0, 4.0, 2);

    const cit = [
      { x: 0.0, z: 4.15, suit: 0x4a5a6e, skin: C.skinC },
      { x: 0.9, z: 4.15, suit: 0x7a4a3a, skin: C.skinA, female: true, hair: 0x120d0a },
      { x: 1.9, z: 4.15, suit: 0x3b4a3a, skin: C.skinB, grey: true },
      { x: 0.5, z: 5.25, suit: 0x5a3b52, skin: C.skinA, female: true, hair: 0x2a1a12 },
      { x: 1.5, z: 5.25, suit: 0x2c3a52, skin: C.skinC },
      { x: 5.0, z: 4.15, suit: 0x5b4a2a, skin: C.skinB, grey: true },
    ];
    cit.forEach((c, i) => {
      const p = person({
        suit: c.suit,
        skin: c.skin,
        seated: true,
        female: c.female,
        hair: c.hair ?? 0x1a1410,
        grey: c.grey,
      });
      p.group.position.set(c.x, 0, c.z - 0.25);
      p.group.rotation.y = Math.PI;
      g.add(p.group);
      p.rig.armL.rotation.x = -0.9;
      p.rig.armR.rotation.x = -0.9;
      animated.push((t) => {
        p.rig.head.rotation.y = Math.sin(t * 0.4 + i * 1.7) * 0.25;
      });
    });

    box(0.12, 0.2, 0.02, 0x101010, 0.95, 1.12, 3.78, g);
    const pgMat = new THREE.MeshBasicMaterial({ color: 0xffd9a0 });
    const pg = new THREE.Mesh(new THREE.PlaneGeometry(0.1, 0.17), pgMat);
    pg.position.set(0.95, 1.12, 3.765);
    pg.rotation.y = Math.PI;
    g.add(pg);
    animated.push((t) => {
      pgMat.color.setHSL(0.09, 0.9, 0.62 + Math.sin(t * 3) * 0.12);
    });

    (
      [
        [-0.5, 1.2, 0],
        [2.0, 0.2, 0.1],
      ] as const
    ).forEach(([x, z, ry], i) => {
      const pod = panelledBox(0.9, 1.1, 0.7);
      pod.position.set(x, 0, z);
      g.add(pod);
      const slant = box(0.9, 0.06, 0.6, C.woodDark, x, 1.14, z, g);
      slant.rotation.x = -0.2;
      mic(g, x, 1.16, z - 0.08, 0);
      const lw = person({
        suit: i ? 0x1f2a3a : C.suit2,
        skin: i ? C.skinC : C.skinA,
        tie: C.brick,
      });
      lw.group.position.set(x, 0, z + 0.62);
      lw.group.rotation.y = Math.PI + ry;
      g.add(lw.group);
      lw.rig.armL.rotation.x = -0.75;
      lw.rig.armR.rotation.x = -0.75;
      animated.push((t) => {
        lw.rig.armR.rotation.x = -0.75 + Math.sin(t * 1.3 + i) * 0.22;
        lw.rig.head.rotation.y = Math.sin(t * 0.7 + i) * 0.15;
      });
      papers(g, x, 1.2, z - 0.05, 3, 0.3, 0.22);
    });
  }

  const dustN = 110;
  const dustPos = new Float32Array(dustN * 3);
  const dustSeed: number[] = [];
  for (let i = 0; i < dustN; i++) {
    dustPos.set([(rnd() - 0.5) * 12, 0.5 + rnd() * 4, RZ0 + rnd() * 10], i * 3);
    dustSeed.push(rnd() * 6.28);
  }
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
  const dust = new THREE.Points(
    dustGeo,
    new THREE.PointsMaterial({
      color: 0xfff0cf,
      size: 2.2,
      sizeAttenuation: false,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
    }),
  );
  scene.add(dust);

  const anchors: Record<number, THREE_NS.Vector3> = {
    1: new THREE.Vector3(-3.9, 1.3, 0.6),
    2: new THREE.Vector3(-0.9, 2.0, -3.0),
    3: new THREE.Vector3(4.4, 2.4, -4.3),
    4: new THREE.Vector3(1.0, 1.2, 4.3),
  };
  const flowPts = [
    anchors[1]!,
    new THREE.Vector3(-4.0, 2.8, -1.8),
    anchors[3]!,
    new THREE.Vector3(2.5, 3.2, -1.2),
    anchors[2]!,
    new THREE.Vector3(0.5, 2.6, 1.0),
    anchors[4]!,
  ];
  const curve = new THREE.CatmullRomCurve3(
    flowPts.map((p) => p.clone()),
    false,
    'catmullrom',
    0.5,
  );
  const flowGroup = new THREE.Group();
  scene.add(flowGroup);
  flowGroup.add(
    new THREE.Mesh(
      new THREE.TubeGeometry(curve, 120, 0.018, 6, false),
      new THREE.MeshBasicMaterial({ color: C.brick, transparent: true, opacity: 0.55 }),
    ),
  );
  const pulses: Array<{ m: THREE_NS.Mesh; o: number }> = [];
  for (let i = 0; i < 7; i++) {
    const p = new THREE.Mesh(
      new THREE.BoxGeometry(0.3, 0.025, 0.22),
      new THREE.MeshBasicMaterial({ color: i % 2 ? 0xfff1d6 : 0xff8a78 }),
    );
    flowGroup.add(p);
    pulses.push({ m: p, o: i / 7 });
  }
  flowGroup.visible = opts.showFlow !== false;

  const ids = Object.keys(stations).map(Number);
  const info: Record<
    number,
    {
      ring: THREE_NS.Mesh<THREE_NS.RingGeometry, THREE_NS.MeshBasicMaterial>;
      fillDisc: THREE_NS.Mesh<THREE_NS.CircleGeometry, THREE_NS.MeshBasicMaterial>;
      el: HTMLButtonElement;
      lift: number;
      glow: number;
    }
  > = {};

  let hover: number | null = null;
  let selected: number | null = null;

  function setHover(id: number | null) {
    if (hover !== id) {
      hover = id;
      opts.onHover?.(id);
      renderer.domElement.style.cursor = id ? 'pointer' : 'grab';
    }
  }

  function select(id: number | null) {
    selected = id;
    opts.onSelect?.(id);
  }

  ids.forEach((id) => {
    const st = stations[id]!;
    S[id]?.traverse((m) => {
      if ((m as THREE_NS.Mesh).isMesh) m.userData.station = id;
    });
    const ringGeo = new THREE.RingGeometry(st.ring[2] - 0.12, st.ring[2], 56);
    const ringMat = new THREE.MeshBasicMaterial({
      color: C.brick,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(st.ring[0], 0.03, st.ring[1]);
    scene.add(ring);

    const fillMat = new THREE.MeshBasicMaterial({
      color: C.brick,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    const fillDisc = new THREE.Mesh(new THREE.CircleGeometry(st.ring[2] - 0.12, 56), fillMat);
    fillDisc.rotation.x = -Math.PI / 2;
    fillDisc.position.copy(ring.position);
    fillDisc.position.y = 0.025;
    scene.add(fillDisc);

    const el = document.createElement('button');
    el.type = 'button';
    el.className = 'cr-marker';
    el.setAttribute('aria-label', `${st.num}. ${st.title}`);
    el.textContent = String(st.num).padStart(2, '0');
    container.appendChild(el);

    const tip = document.createElement('span');
    tip.className = 'cr-tip';
    tip.textContent = st.title;
    el.appendChild(tip);

    el.addEventListener('mouseenter', () => setHover(id));
    el.addEventListener('mouseleave', () => setHover(null));
    el.addEventListener('focus', () => setHover(id));
    el.addEventListener('blur', () => setHover(null));
    el.addEventListener('click', (e) => {
      e.stopPropagation();
      select(selected === id ? null : id);
    });

    info[id] = { ring, fillDisc, el, lift: 0, glow: 0 };
  });

  const view = {
    yaw: Math.PI / 4,
    targetYaw: Math.PI / 4,
    zoom: 1,
    targetZoom: 1,
    tx: 0,
    ty: 1.5,
    tz: 0.5,
    ttx: 0,
    tty: 1.5,
    ttz: 0.5,
  };
  const EL = 0.56;
  const DIST = 40;
  const BASE_H = 9.4;

  function resize() {
    const w = container.clientWidth || 800;
    const h = container.clientHeight || 500;
    renderer.setSize(w, h, false);
    const asp = w / h;
    const halfH = Math.max(BASE_H, (13.6 / asp) * 0.62);
    camera.userData.halfH = halfH;
    camera.userData.asp = asp;
  }

  function placeCamera() {
    const hh = (camera.userData.halfH as number) / view.zoom;
    const a = camera.userData.asp as number;
    camera.left = -hh * a;
    camera.right = hh * a;
    camera.top = hh;
    camera.bottom = -hh;
    camera.updateProjectionMatrix();
    camera.position.set(
      view.tx + Math.sin(view.yaw) * Math.cos(EL) * DIST,
      view.ty + Math.sin(EL) * DIST,
      view.tz + Math.cos(view.yaw) * Math.cos(EL) * DIST,
    );
    camera.lookAt(view.tx, view.ty, view.tz);
  }

  const ray = new THREE.Raycaster();
  const mouse = new THREE.Vector2();
  let dragging = false;
  let dragX = 0;
  let moved = 0;
  let lastInput = 0;

  function pick(e: PointerEvent): number | null {
    const r = renderer.domElement.getBoundingClientRect();
    mouse.set(
      ((e.clientX - r.left) / r.width) * 2 - 1,
      -((e.clientY - r.top) / r.height) * 2 + 1,
    );
    ray.setFromCamera(mouse, camera);
    const hits = ray.intersectObjects(
      ids.map((i) => S[i]!),
      true,
    );
    for (const h of hits) {
      if (typeof h.object.userData.station === 'number') {
        return h.object.userData.station as number;
      }
    }
    return null;
  }

  const dom = renderer.domElement;
  dom.addEventListener('pointerdown', (e) => {
    dragging = true;
    dragX = e.clientX;
    moved = 0;
    lastInput = performance.now();
    dom.setPointerCapture?.(e.pointerId);
    dom.style.cursor = 'grabbing';
  });
  dom.addEventListener('pointermove', (e) => {
    lastInput = performance.now();
    if (dragging) {
      const dx = e.clientX - dragX;
      dragX = e.clientX;
      moved += Math.abs(dx);
      view.targetYaw = THREE.MathUtils.clamp(
        view.targetYaw - dx * 0.006,
        Math.PI / 4 - 0.55,
        Math.PI / 4 + 0.55,
      );
    } else {
      setHover(pick(e));
    }
  });
  dom.addEventListener('pointerup', (e) => {
    dragging = false;
    dom.style.cursor = hover ? 'pointer' : 'grab';
    if (moved < 6) {
      const id = pick(e);
      select(id && id !== selected ? id : null);
    }
  });
  dom.addEventListener('pointerleave', () => {
    if (!dragging) setHover(null);
  });
  dom.style.cursor = 'grab';

  function focusFor(id: number | null) {
    if (!id) {
      view.ttx = 0;
      view.tty = 1.5;
      view.ttz = 0.5;
      view.targetZoom = 1;
      return;
    }
    const st = stations[id];
    if (!st) return;
    view.ttx = st.focus[0];
    view.tty = st.focus[1];
    view.ttz = st.focus[2];
    view.targetZoom = st.zoom ?? 1.9;
  }

  const clock0 = performance.now();
  let raf = 0;
  let visible = true;
  const v3 = new THREE.Vector3();

  function frame() {
    raf = requestAnimationFrame(frame);
    if (!visible) return;
    const t = (performance.now() - clock0) / 1000;
    const idle = !dragging && performance.now() - lastInput > 2500 && !reduceMotion && selected === null;
    if (idle) view.targetYaw = Math.PI / 4 + Math.sin(t * 0.25) * 0.16;
    focusFor(selected);
    const k = reduceMotion ? 1 : 0.085;
    view.yaw += (view.targetYaw - view.yaw) * k;
    view.zoom += (view.targetZoom - view.zoom) * k;
    view.tx += (view.ttx - view.tx) * k;
    view.ty += (view.tty - view.ty) * k;
    view.tz += (view.ttz - view.tz) * k;
    placeCamera();
    animated.forEach((f) => f(reduceMotion ? 0 : t));
    hand2.rotation.z = -t * 0.02 - 1.1;
    hand1.rotation.z = -t * 0.0017;

    ids.forEach((id) => {
      const s = info[id]!;
      const grp = S[id]!;
      const active = hover === id || selected === id;
      s.lift += ((active ? 0.14 : 0) - s.lift) * 0.14;
      grp.position.y = s.lift;
      const target = selected === id ? 0.95 : hover === id ? 0.65 : 0;
      s.glow += (target - s.glow) * 0.16;
      s.ring.material.opacity = s.glow;
      s.fillDisc.material.opacity = s.glow * 0.14;
      s.ring.scale.setScalar(1 + Math.sin(t * 3) * 0.015 * s.glow);

      const st = stations[id]!;
      v3.set(st.marker[0], st.marker[1] + s.lift, st.marker[2]).project(camera);
      const x = (v3.x * 0.5 + 0.5) * container.clientWidth;
      const y = (-v3.y * 0.5 + 0.5) * container.clientHeight;
      s.el.style.transform = `translate(${x}px, ${y}px) translate(-50%, -50%)`;
      s.el.classList.toggle('is-active', active);
      s.el.classList.toggle('is-selected', selected === id);
    });

    pulses.forEach((p) => {
      const u = (((t * 0.07 + p.o) % 1) + 1) % 1;
      curve.getPointAt(u, p.m.position);
      p.m.rotation.y = t * 2 + p.o * 6;
      p.m.rotation.z = Math.sin(t * 3 + p.o * 9) * 0.25;
    });

    const pa = dust.geometry.attributes.position as THREE_NS.BufferAttribute;
    const arr = pa.array as Float32Array;
    for (let i = 0; i < dustN; i++) {
      arr[i * 3 + 1] = (arr[i * 3 + 1] ?? 0) + Math.sin(t * 0.4 + (dustSeed[i] ?? 0)) * 0.0016 + 0.0009;
      arr[i * 3] = (arr[i * 3] ?? 0) + Math.cos(t * 0.3 + (dustSeed[i] ?? 0)) * 0.0012;
      if ((arr[i * 3 + 1] ?? 0) > 4.8) arr[i * 3 + 1] = 0.4;
    }
    pa.needsUpdate = true;
    shaftMat.opacity = 0.17 + Math.sin(t * 0.6) * 0.03;
    renderer.render(scene, camera);
  }

  const ro = new ResizeObserver(() => resize());
  ro.observe(container);
  resize();
  const io = new IntersectionObserver((en) => {
    visible = en[0]?.isIntersecting ?? true;
  });
  io.observe(container);
  placeCamera();
  frame();

  return {
    select,
    setFlow(on: boolean) {
      flowGroup.visible = Boolean(on);
    },
    resetView() {
      view.targetYaw = Math.PI / 4;
      select(null);
    },
    dispose() {
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      scene.traverse((o) => {
        if ((o as THREE_NS.Mesh).geometry) (o as THREE_NS.Mesh).geometry.dispose();
      });
      Object.values(mats).forEach((m) => m.dispose());
      renderer.dispose();
      Object.values(info).forEach((s) => s.el.remove());
      dom.remove();
    },
    get selected() {
      return selected;
    },
  };
}
