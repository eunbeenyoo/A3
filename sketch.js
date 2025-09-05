// === Space Drift + Cockpit Overlay + Asteroid Belt + Window-fit Interface (+ Pixel Radar) ===

let imgs = [];            // planets
let asteroidImgs = [];    // asteroid sprites
let planets = [];
let asteroids = [];
let worldZ;
let spacecraft;
let cockpitSound;

// cockpit overlay (fixed)
let cockpitScale = 1;
let cockpitMode  = 'cover';
let cockpitOffX = 0;
let cockpitOffYNormal = -57; // windowed (주소창 있을 때)
let cockpitOffYFull   = -8;  // fullscreen
let cockpitDraw = { cx:0, cy:0, w:0, h:0 };

// HUD
let hudOffsetX = 0, hudOffsetY = 0;
let hudRatioFromCenter = 0.24;
let hudTextSize = 14;
let hudAlign = 'center';

// --- interface readouts (임의 값) ---
let IFACE = {
  fuel: 83, power: 73, o2: 87, co2: 0.6, cabinTemp: 20.3, cabinPress: 101.3,
  hull: 62, rad: 0.12, drift: '+0.002 AU/hr @ 217°', link: 'LOST', sync: '— — —',
  rcs: 'ONLINE', main: 'STANDBY', relVel: '0.3 m/s',
};

// Asteroid belt region (after planet 6)
let BELT_START_Z = 0;
let BELT_END_Z   = 0;
const ASTEROID_COUNT = 50;
const BELT_LOCK_MARGIN = 2000;

// Belt vertical spread
const BELT_Y_MIN = -0.60;
const BELT_Y_MAX =  0.60;

// slow drift / rotation
const VX_MIN = 0.00025, VX_MAX = 0.00200;
const VY_ABS = 0.00040;
const ROT_MIN = -0.00040, ROT_MAX = 0.00040;

// === Interface image (window HUD) ===
let hudImg;
let showHUD = true;
// 창문 안쪽 여백(콕핏 PNG 안에서 실제 투명창 크기 추정 비율)
const WINDOW_INSET_X = 1.0;
const WINDOW_INSET_Y = 1.0;

// ★ Radar (픽셀 레이더 오버레이) =====================
const RADAR_PANEL = { xRatio: 0.00, yRatio: 0.38, wRatio: 0.52, hRatio: 0.30 };
const RADAR_CENTER_NUDGE = { x: 0, y: 0 };
const SHIP_MARKER = { offsetX: 5, offsetY: 82, size: 20 };

const RADAR_SPREAD = 1.35;
const RADAR_PX_PLANET = 9;
const RADAR_PX_AST = 4;
const RADAR_GLOW = 10;
const RADAR_AHEAD_MAX = 4500;   // 앞쪽에서 이 거리까지만 표시

// === Radar view & tuning (여기 숫자만 만지면 됨) =====================
const RADAR_CLIP_L = -220;  // 왼쪽 더 보이게 하려면 더 음수값
const RADAR_CLIP_R =  12;   // 오른쪽을 더 자르려면 +값
const RADAR_CLIP_T = -10;   // 위 여백
const RADAR_CLIP_B =  0;    // 아래 여백
const RADAR_X_BIAS = -18;   // (현재 미사용) 좌우 바이어스
const RADAR_CLIP_DEBUG = false;
// ===================================================================

// === Left helper screen (작은 왼쪽 하단 스크린) ======================
const HELP_PANEL = {
  xRatio: -0.355,
  yRatio:  0.405,
  wRatio:  0.23,
  hRatio:  0.18
};
const HELP_PAD = { l: 12, r: 12, t: 10, b: 10 };
const HELP_TEXT_SIZE = 12;
const HELP_COLOR = [160, 255, 220];

const HELP_TEXT_NUDGE_X = -40;   // +면 오른쪽, –면 왼쪽
const HELP_TEXT_NUDGE_Y = 0;   // +면 아래,   –면 위
// ===================================================================

function preload() {
  for (let i = 1; i <= 6; i++) imgs.push(loadImage(`images/${i}.png`));
  for (let i = 1; i <= 5; i++) asteroidImgs.push(loadImage(`images/asteroid${i}.png`));
  spacecraft = loadImage("images/spacecraft.png");
  hudImg = loadImage("images/interface.png");

  soundFormats('wav','mp3','ogg');
  cockpitSound = loadSound('sounds/spacecraft.wav');
}

function setup() {
  const cnv = createCanvas(windowWidth, windowHeight);
  cnv.parent("app");
  pixelDensity(1);
  noSmooth();
  imageMode(CENTER);
  textFont("monospace");

  loadHUD();

  planets = [
    { img: imgs[0], name:"P-1", x:-0.30, y: 0.10, z:1200, size:500, side:"left"  },
    { img: imgs[1], name:"P-2", x: 0.20, y:-0.30, z:2200, size:120, side:"right" },
    { img: imgs[2], name:"P-3", x: 0.55, y: 0.20, z:3200, size:110, side:"right" },
    { img: imgs[3], name:"P-4", x:-0.40, y:-0.40, z:4200, size:150, side:"left"  },
    { img: imgs[4], name:"P-5", x: 0.35, y: 0.08, z:5200, size:130, side:"right" },
    { img: imgs[5], name:"P-6", x:-0.18, y: 0.32, z:6200, size:115, side:"left"  },
  ];

  const lastZ = planets[planets.length - 1].z; // 6200
  BELT_START_Z = lastZ + 2000;        // 8200
  BELT_END_Z   = BELT_START_Z + 3000; // 11200

  initAsteroids();

  worldZ = planets[0].z - 800;
}

function draw() {
  background(8, 10, 20);
  drawStars();

  drawAsteroidBelt();
  planets.sort((a, b) => (b.z - worldZ) - (a.z - worldZ));
  for (const p of planets) drawPlanet(p);

  drawCockpitOverlay();

  // 작은 왼쪽 하단 스크린(조작 안내)
  drawHelpScreen();

  // 레이더
  drawPixelRadar();

  if (showHUD) {
    drawInterfaceInWindow();
    drawInterfaceCopy();
  }
}

/* ---------- Stars ---------- */
function drawStars() {
  randomSeed(2025);
  strokeWeight(1);
  for (let i = 0; i < 260; i++) {
    stroke(random(150, 255));
    point(random(width), random(height));
  }
}

/* ---------- Planets ---------- */
function drawPlanet(p) {
  const dz = p.z - worldZ;
  if (dz < -800) return;

  const scl = 520 / max(60, dz);
  const drawSize = constrain(p.size * scl, 6, min(width, height) * 0.8);

  let baseX = width/2 + p.x * width * 0.6;
  let baseY = height/2 + p.y * height * 0.6;

  let focus = map(dz, 2000, 500, 0, 1, true);
  let sx = lerp(baseX, width/2, focus);
  let sy = lerp(baseY, height/2, focus);

  const near = 500;
  if (dz < near) {
    let prog = map(dz, near, -600, 0, 1, true);
    let slide = prog * (width * 0.6);
    sx += (p.side === "left" ? -slide : slide);
  }

  const a = map(dz, 4000, 200, 100, 255, true);
  tint(255, a);

  push();
  translate(sx, sy);
  const wiggle = sin(frameCount * 0.012 + p.z * 0.001) * 1.1;
  image(p.img, wiggle, 0, drawSize, drawSize);
  pop();

  noTint();
}

/* ---------- Asteroids ---------- */
function initAsteroids() {
  asteroids.length = 0;
  for (let i = 0; i < ASTEROID_COUNT; i++) {
    const vx = random(VX_MIN, VX_MAX);
    const vy = random(-VY_ABS, VY_ABS);
    const rotS = random(ROT_MIN, ROT_MAX);
    asteroids.push({
      img: random(asteroidImgs),
      x: random(-1.2, 1.2),
      y: random(BELT_Y_MIN, BELT_Y_MAX),
      z: random(BELT_START_Z, BELT_END_Z),
      size: random(28, 90),
      rot: random(TWO_PI),
      rotSpeed: rotS,
      vx, vy,
      radarOffsetX: random(-20, 20),
      radarOffsetY: random(-15, 15)
    });
  }
}

function drawAsteroidBelt() {
  const camZ = Math.min(worldZ, BELT_END_Z - BELT_LOCK_MARGIN);
  const dt = deltaTime / 1000;

  for (const A of asteroids) {
    const dz = A.z - camZ;
    if (dz < -2000 || dz > 20000) continue;

    A.x += A.vx * dt;
    A.y += A.vy * dt;

    if (A.x > 1.35)  A.x -= 2.7;
    if (A.x < -1.35) A.x += 2.7;
    if (A.y > 0.5)  A.y = -0.5;
    if (A.y < -0.5) A.y =  0.5;

    A.rot += A.rotSpeed * dt;

    const scl = 520 / max(180, dz);
    const drawSize = constrain(A.size * scl, 2, min(width, height) * 0.22);

    const sx = width/2 + A.x * width * 0.75;
    const sy = height/2 + A.y * height * 0.75;

    noTint();
    push();
    translate(sx, sy);
    rotate(A.rot);
    image(A.img, 0, 0, drawSize, drawSize);
    pop();
  }
}

/* ---------- Interface image inside window ---------- */
function drawInterfaceInWindow() {
  if (!hudImg) return;
  const hasCockpit = cockpitDraw.w > 0 && cockpitDraw.h > 0;
  const cx = hasCockpit ? cockpitDraw.cx : width / 2;
  const cy = hasCockpit ? cockpitDraw.cy : height / 2;
  const w  = hasCockpit ? cockpitDraw.w  : width;
  const h  = hasCockpit ? cockpitDraw.h  : height;

  const winW = w * WINDOW_INSET_X;
  const winH = h * WINDOW_INSET_Y;

  const sImg = Math.max(winW / hudImg.width, winH / hudImg.height);
  const drawW = hudImg.width * sImg;
  const drawH = hudImg.height * sImg;

  imageMode(CENTER);
  noTint();
  image(hudImg, cx, cy, drawW, drawH);
}

/* ---------- Cockpit Overlay (RESTORE SHIP SHAPE) ---------- */
function drawCockpitOverlay() {
  if (!spacecraft) return;

  const baseW = (spacecraft && spacecraft.width)  ? spacecraft.width  : 144;
  const baseH = (spacecraft && spacecraft.height) ? spacecraft.height : 90;

  resetMatrix();
  imageMode(CENTER);
  noTint();

  const sBase = (cockpitMode === 'cover')
    ? Math.max(width / baseW, height / baseH)
    : Math.min(width / baseW, height / baseH);

  const s = sBase * cockpitScale;
  const drawW = baseW * s;
  const drawH = baseH * s;

  const cyOffset = fullscreen() ? cockpitOffYFull : cockpitOffYNormal;
  const cx = width / 2 + cockpitOffX;
  const cy = height / 2 + cyOffset;

  image(spacecraft, cx, cy, drawW, drawH);

  cockpitDraw.cx = cx;
  cockpitDraw.cy = cy;
  cockpitDraw.w  = drawW;
  cockpitDraw.h  = drawH;
}

/* ---------- Input ---------- */
function mouseWheel(e) {
  worldZ += e.deltaY * 0.75;
  const lockZ = BELT_END_Z - BELT_LOCK_MARGIN;
  worldZ = constrain(worldZ, 0, lockZ);
  return false;
}

let dragY = null;
function mousePressed(){ 
  dragY = mouseY; 
  if (cockpitSound && !cockpitSound.isPlaying()) {
    cockpitSound.setLoop(true);
    cockpitSound.setVolume(0.6);
    cockpitSound.play();
  }
}
function mouseDragged(){
  const dy = mouseY - dragY;
  worldZ += dy * 1.2;
  const lockZ = BELT_END_Z - BELT_LOCK_MARGIN;
  worldZ = constrain(worldZ, 0, lockZ);
  dragY = mouseY;
}
function mouseReleased(){ dragY = null; }

function keyPressed() {
  // 남겨둔 단축키만 처리: R / F / I
  if (key === 'r' || key === 'R') {
    worldZ = planets[0].z - 800;
  }
  if (key === 'f' || key === 'F') {
    fullscreen(!fullscreen());
  }
  if (key === 'i' || key === 'I') {
    showHUD = !showHUD; // HUD on/off (toggle)
  }
}

/* ---------- HUD 저장/복원 ---------- */
function saveHUD() {
  try {
    const data = { hudOffsetX, hudOffsetY, hudTextSize, hudAlign, hudRatioFromCenter };
    localStorage.setItem('spaceHud', JSON.stringify(data));
  } catch (_) {}
}
function loadHUD() {
  try {
    const raw = localStorage.getItem('spaceHud');
    if (!raw) return;
    const d = JSON.parse(raw);
    if (typeof d.hudOffsetX === 'number') hudOffsetX = d.hudOffsetX;
    if (typeof d.hudOffsetY === 'number') hudOffsetY = d.hudOffsetY;
    if (typeof d.hudTextSize === 'number') hudTextSize = d.hudTextSize;
    if (typeof d.hudAlign === 'string')   hudAlign = d.hudAlign;
    if (typeof d.hudRatioFromCenter === 'number') hudRatioFromCenter = d.hudRatioFromCenter;
  } catch (_) {}
}

/* ---------- Resize ---------- */
function windowResized() {
  resizeCanvas(windowWidth, windowHeight);
}

/* ---------- Interface Text (큰 창) ---------- */
function drawInterfaceCopy() {
  if (cockpitDraw.w === 0) return;

  const insetX = cockpitDraw.w * 0.085;
  const insetY = cockpitDraw.h * 0.085;
  const winX = cockpitDraw.cx - cockpitDraw.w/2 + insetX;
  const winY = cockpitDraw.cy - cockpitDraw.h/2 + insetY;
  const winW = cockpitDraw.w - insetX*2;
  const winH = cockpitDraw.h - insetY*2;

  const FUEL_BAR_BOTTOM = winY + winH * 0.3;
  const RIGHT_SAFE_X = winX + winW * 0.82;

  push();
  resetMatrix();
  noStroke();

  drawingContext.shadowBlur = 8;
  drawingContext.shadowColor = 'rgba(160,255,220,0.85)';
  fill(180, 255, 220);
  textFont('monospace');

  // LEFT
  let lx = winX + winW * -0.01;
  let ly = FUEL_BAR_BOTTOM + winH * 0.04;
  const lh = 20;
  textSize(14);
  textAlign(LEFT, TOP);
  const leftLines = [
    `FUEL: ${IFACE.fuel}%   •   POWER: ${IFACE.power}%`,
    `PROP: MAIN ${IFACE.main}   |   RCS ${IFACE.rcs}`,
    `LIFE: O₂ ${IFACE.o2}%   CO₂ ${IFACE.co2}%`,
    `CABIN: ${IFACE.cabinTemp}°C   ${IFACE.cabinPress} kPa`,
    `HULL: ${IFACE.hull}%  (micrometeoroid pitting)`,
    `RADIATION: ${IFACE.rad} mSv/hr`,
    `NAV: NO FIX   |   Star match < 3%`,
    `DRIFT: ${IFACE.drift}`,
    `COMMS: LINK ${IFACE.link}   SYNC: ${IFACE.sync}`,
  ];
  leftLines.forEach((s, i) => text(s, Math.round(lx), Math.round(ly + i*lh)));

  // RIGHT
  let rx = RIGHT_SAFE_X - winW * -0.2;
  let ry = winY + winH * 0.28;
  textAlign(RIGHT, CENTER);
  textSize(14);
  text('Beacon: standby', Math.round(rx), Math.round(ry));
  text(`Relative vel: ${IFACE.relVel}`, Math.round(rx), Math.round(ry + 22));
  text('Proximity: dust impacts detected', Math.round(rx), Math.round(ry + 44));

  // CENTER BOTTOM
  const bcx = winX + winW/2;
  const bcy = winY + winH * 0.72;
  textAlign(CENTER, TOP);
  textSize(14);
  text('No coordinates found.', Math.round(bcx), Math.round(bcy));
  text('Passive scan running…  retarget failed', Math.round(bcx), Math.round(bcy + 22));
  pop();
}

/* ---------- Left Helper Screen (controls & tips) ---------- */
function drawHelpScreen() {
  if (cockpitDraw.w === 0) return;

  const px = cockpitDraw.cx + cockpitDraw.w * HELP_PANEL.xRatio;
  const py = cockpitDraw.cy + cockpitDraw.h * HELP_PANEL.yRatio;
  const pw = cockpitDraw.w  * HELP_PANEL.wRatio;
  const ph = cockpitDraw.h  * HELP_PANEL.hRatio;

  const cx = px + HELP_PAD.l;
  const cy = py + HELP_PAD.t;


  push();
  resetMatrix();
  fill(HELP_COLOR[0], HELP_COLOR[1], HELP_COLOR[2]);
  drawingContext.shadowBlur = 6;
  drawingContext.shadowColor = 'rgba(160,255,220,0.65)';
  textFont('monospace');
  textSize(HELP_TEXT_SIZE);
  textAlign(LEFT, TOP);

  const L = [
    'Scroll to drift',
    '[R] reset',
    '[F] fullscreen',
    '[I] HUD on/off',
  ];
  const lh = HELP_TEXT_SIZE + 4;
  for (let i = 0; i < L.length; i++) {
    text(L[i], Math.round(cx + HELP_TEXT_NUDGE_X), Math.round(cy + HELP_TEXT_NUDGE_Y + i * lh));
  }
  pop();
}

/* ------------------------- Pixel Radar (정확 클립 + 가장자리 클램프) --------------------------- */
function drawPixelRadar() {
  if (cockpitDraw.w === 0) return;

  const px = cockpitDraw.cx + cockpitDraw.w * RADAR_PANEL.xRatio;
  const py = cockpitDraw.cy + cockpitDraw.h * RADAR_PANEL.yRatio;
  const pw = cockpitDraw.w  * RADAR_PANEL.wRatio;
  const ph = cockpitDraw.h  * RADAR_PANEL.hRatio;

  const RAD = Math.min(pw, ph) * 0.42;

  const rcx = px + RADAR_CENTER_NUDGE.x;
  const rcy = py + RADAR_CENTER_NUDGE.y;

  const ox = rcx + SHIP_MARKER.offsetX + 1;
  const oy = rcy + SHIP_MARKER.offsetY;

  const clipX = px + RADAR_CLIP_L;
  const clipY = py + RADAR_CLIP_T;
  const clipW = pw - (RADAR_CLIP_L + RADAR_CLIP_R);
  const clipH = ph - (RADAR_CLIP_T + RADAR_CLIP_B);
  if (clipW <= 4 || clipH <= 4) return;

  drawingContext.save();
  drawingContext.beginPath();
  drawingContext.rect(clipX, clipY, clipW, clipH);
  drawingContext.clip();

  if (RADAR_CLIP_DEBUG) {
    push(); noFill(); stroke(0,255,255,150); strokeWeight(1);
    rect(clipX, clipY, clipW, clipH); pop();
  }

  // ship marker
  push();
  noStroke();
  drawingContext.shadowBlur = 6;
  drawingContext.shadowColor = 'rgba(80,255,120,0.9)';
  fill(60, 240, 100);
  rectMode(CENTER);
  rect(
    Math.round(constrain(ox, clipX + 1, clipX + clipW - 1)),
    Math.round(constrain(oy, clipY + 1, clipY + clipH - 1)),
    SHIP_MARKER.size, SHIP_MARKER.size
  );
  pop();

  function lateralForPlanet(p, dz) {
    const near = 500;
    let lateral = p.x * RAD * 0.85 * RADAR_SPREAD;
    let focus = map(dz, 2000, 500, 0, 1, true);
    lateral = lerp(lateral, 0, focus * 0.35);
    if (dz < near) {
      let prog = map(dz, near, -600, 0, 1, true);
      let slide = prog * (RAD * 0.9);
      lateral += (p.side === 'left' ? -slide : slide) * 0.35;
    }
    return lateral;
  }

  planets.forEach(p => {
    const dz = p.z - worldZ;
    if (dz < 0 || dz > RADAR_AHEAD_MAX) return;

    const rx = ox + lateralForPlanet(p, dz);
    const ry = oy - map(dz, 0, RADAR_AHEAD_MAX, 0, RAD * 0.9);
    const cx = constrain(rx, clipX + 1, clipX + clipW - 1);
    const cy = constrain(ry, clipY + 1, clipY + clipH - 1);

    push();
    noStroke();
    drawingContext.shadowBlur = RADAR_GLOW;
    drawingContext.shadowColor = 'rgba(255,80,80,0.95)';
    fill(255, 60, 60);
    rectMode(CENTER);
    rect(Math.round(cx), Math.round(cy), RADAR_PX_PLANET, RADAR_PX_PLANET);
    pop();
  });

  asteroids.forEach(A => {
    const dz = A.z - worldZ;
    if (dz < 0 || dz > RADAR_AHEAD_MAX) return;

    const rx = ox + (A.x * RAD * 0.9) + A.radarOffsetX;
    const ry = oy - map(dz, 0, RADAR_AHEAD_MAX, 0, RAD * 0.9) + A.radarOffsetY;
    const cx = constrain(rx, clipX + 1, clipX + clipW - 1);
    const cy = constrain(ry, clipY + 1, clipY + clipH - 1);

    push();
    noStroke();
    drawingContext.shadowBlur = 3;
    drawingContext.shadowColor = 'rgba(255,255,255,0.8)';
    fill(255);
    rectMode(CENTER);
    rect(Math.round(cx), Math.round(cy), RADAR_PX_AST, RADAR_PX_AST);
    pop();
  });

  drawingContext.restore();
}

// --- 모바일 터치 대응 (sketch.js 안에 두기) ---
function touchStarted() {
  if (touches.length > 0) {
    dragY = touches[0].y;
  }
}

function touchMoved() {
  if (touches.length > 0 && dragY !== null) {
    const dy = touches[0].y - dragY;
    worldZ += dy * 1.2;
    const lockZ = BELT_END_Z - BELT_LOCK_MARGIN;
    worldZ = constrain(worldZ, 0, lockZ);
    dragY = touches[0].y;
  }
  return false; // 페이지 자체 스크롤 방지
}

function touchEnded() {
  dragY = null;
}