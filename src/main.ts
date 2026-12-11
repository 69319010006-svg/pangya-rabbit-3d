import * as THREE from 'three';
import './style.css';
import { CLUBS, SwingPhase, WindState } from './game/types';
import { createCourse, HOLE_POS, HOLE_RADIUS, TEE_POS } from './game/course';
import { createRabbitCharacter } from './game/rabbit';

// --- Setup Renderer & Scene ---
const app = document.getElementById('app')!;
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
app.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x38bdf8);
scene.fog = new THREE.Fog(0x7dd3fc, 160, 420);

const camera = new THREE.PerspectiveCamera(52, window.innerWidth / window.innerHeight, 0.1, 1000);

// --- Lighting ---
const hemiLight = new THREE.HemisphereLight(0xffffff, 0x16a34a, 0.85);
scene.add(hemiLight);

const dirLight = new THREE.DirectionalLight(0xfffbeb, 1.3);
dirLight.position.set(45, 80, 35);
dirLight.castShadow = true;
dirLight.shadow.mapSize.set(2048, 2048);
dirLight.shadow.camera.near = 10;
dirLight.shadow.camera.far = 300;
const d = 120;
dirLight.shadow.camera.left = -d;
dirLight.shadow.camera.right = d;
dirLight.shadow.camera.top = d;
dirLight.shadow.camera.bottom = -d;
scene.add(dirLight);

// --- Course & Rabbit ---
const course = createCourse();
scene.add(course.group);

const rabbit = createRabbitCharacter();
scene.add(rabbit.group);

// --- Golf Ball & Trail ---
const ball = new THREE.Mesh(
  new THREE.SphereGeometry(0.22, 16, 16),
  new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3 })
);
ball.castShadow = true;
scene.add(ball);

const trailPoints: THREE.Vector3[] = [];
const trailGeo = new THREE.BufferGeometry();
const trailMat = new THREE.LineBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0.8 });
const trailLine = new THREE.Line(trailGeo, trailMat);
scene.add(trailLine);

// --- Hole-in Celebration Confetti Particles ---
interface ConfettiParticle {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  life: number;
}
const confettiList: ConfettiParticle[] = [];
const confettiColors = [0xffe066, 0xff4d94, 0x38bdf8, 0x4ade80, 0xffffff];

function spawnHoleConfetti(origin: THREE.Vector3) {
  for (let i = 0; i < 55; i++) {
    const mat = new THREE.MeshBasicMaterial({
      color: confettiColors[i % confettiColors.length],
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(0.35, 0.35), mat);
    mesh.position.set(origin.x, origin.y + 0.5, origin.z);
    const angle = Math.random() * Math.PI * 2;
    const speed = 3 + Math.random() * 8;
    const vel = new THREE.Vector3(
      Math.cos(angle) * speed,
      8 + Math.random() * 10,
      Math.sin(angle) * speed
    );
    scene.add(mesh);
    confettiList.push({ mesh, vel, life: 2.8 + Math.random() * 1.2 });
  }
}

// Aiming Guide Line
const aimLineGeo = new THREE.BufferGeometry().setFromPoints([
  new THREE.Vector3(0, 0.1, 0),
  new THREE.Vector3(0, 0.1, -18),
]);
const aimLine = new THREE.Line(
  aimLineGeo,
  new THREE.LineDashedMaterial({ color: 0xfacc15, dashSize: 1.2, gapSize: 0.6 })
);
aimLine.computeLineDistances();
scene.add(aimLine);

// --- Game State (Pair Mode) ---
interface PlayerState {
  name: string;
  strokes: number;
  points: number;
  finished: boolean;
}

const players: PlayerState[] = [
  { name: 'Player 1', strokes: 0, points: 0, finished: false },
  { name: 'Player 2', strokes: 0, points: 0, finished: false },
];
let currentPlayerIdx = 0;
let matchStarted = false;

let clubIndex = 0;
let aimAngle = 0; // 0 = straight toward -Z
let phase: SwingPhase = 'aim';

const ballPos = TEE_POS.clone();
ballPos.y = 0.22;
const ballVel = new THREE.Vector3();
const lastSafePos = ballPos.clone();

const wind: WindState = {
  speedMps: Math.floor(Math.random() * 6) + 1,
  angleRad: Math.random() * Math.PI * 2,
};

// Swing Meter State (0..100%)
let meterValue = 10; // starts at Pangya zone
let meterDir = 1;
let lockedPower = 0;

// --- Build HUD ---
const hud = document.createElement('div');
hud.id = 'hud';
hud.innerHTML = `
  <div class="hud-top">
    <div class="hole-card">
      <div class="hole-title">BLUE LAGOON - HOLE 1 (PAIR MODE)</div>
      <div class="hole-sub" id="hole-stats">PAR 4 • 230y • Dist: 230y</div>
      <div class="player-turn-badge" id="turn-badge">Turn: Player 1 (Stroke 0 | 0 pts)</div>
    </div>
    <div class="wind-card">
      <div class="wind-arrow" id="wind-arrow">↑</div>
      <div class="wind-info">
        <div>WIND</div>
        <div class="wind-speed" id="wind-speed">${wind.speedMps} m/s</div>
      </div>
    </div>
  </div>

  <div class="center-banner" id="center-banner">PANGYA!</div>

  <div class="hud-bottom">
    <div class="pangya-bar-container">
      <div class="club-circle" id="club-btn" title="Click to switch club">
        <div class="club-name" id="club-name">1W</div>
        <div class="club-dist" id="club-dist">230y</div>
      </div>
      <div class="swing-panel">
        <div class="swing-labels">
          <span>PANGYA ZONE</span>
          <span id="half-dist">115y</span>
          <span id="max-dist">230y</span>
        </div>
        <div class="swing-bar" id="swing-bar">
          <div class="pangya-zone"></div>
          <div class="power-fill" id="power-fill"></div>
          <div class="power-marker" id="power-marker"></div>
          <div class="cursor-needle" id="cursor-needle"></div>
        </div>
      </div>
    </div>

    <div class="controls-hint">
      <div><kbd>←</kbd> <kbd>→</kbd> เล็งทิศทาง • <kbd>↑</kbd> <kbd>↓</kbd> เปลี่ยนไม้</div>
      <div><kbd>Space</kbd> หรือคลิกแถบเพื่อตี 3 จังหวะ • <kbd>H</kbd> คู่มือ</div>
      <button class="action-btn" id="reset-btn">เริ่มหลุมใหม่</button>
      <button class="guide-toggle-btn" id="guide-btn">📖 คู่มือการตี</button>
    </div>
  </div>

  <div class="guide-panel" id="guide-panel">
    <div class="guide-header">
      <h2>📖 รายละเอียดโหมดการตี &amp; กติกา</h2>
      <button class="guide-close-btn" id="guide-close-btn" title="ปิด">✕</button>
    </div>
    <div class="guide-section">
      <h3>1. ระบบการตี 3 จังหวะ (3-Click Swing)</h3>
      <ul>
        <li><strong>จังหวะที่ 1:</strong> กด <kbd>Space</kbd> หรือคลิกแถบพลัง เพื่อเริ่มวิ่งเข็ม</li>
        <li><strong>จังหวะที่ 2:</strong> กดอีกครั้งเพื่อล็อก <strong>ความแรง (Power)</strong> ที่ต้องการ</li>
        <li><strong>จังหวะที่ 3:</strong> กดให้ตรง <strong>PANGYA ZONE (แถบสีชมพู)</strong> เพื่อตีแม่นยำ 100% (หากกดพลาด ลูกจะเฉซ้าย/ขวา)</li>
      </ul>
    </div>
    <div class="guide-section">
      <h3>2. ประเภทไม้กอล์ฟ (Clubs)</h3>
      <ul>
        <li><strong>1W / 3W (Wood):</strong> ตีไกลสุด (200y–230y) เหมาะสำหรับตีออกจากจุด Tee-off</li>
        <li><strong>3I – 9I (Iron):</strong> ระยะกลาง (115y–175y) คุมระยะเข้ากรีนได้แม่นยำ</li>
        <li><strong>PW / SW (Wedge):</strong> ตีโด่งระยะสั้น (70y–95y) ลูกหยุดไว เหมาะขึ้นกรีนหรือตีออกจากทราย</li>
        <li><strong>PT (Putter):</strong> ใช้กลิ้งลูกบนกรีน (ระบบสลับให้เมื่อขึ้นกรีน)</li>
      </ul>
    </div>
    <div class="guide-section">
      <h3>3. สภาพพื้นผิวและลม</h3>
      <ul>
        <li><strong>Fairway / Green:</strong> ลูกกระดอนและกลิ้งได้ดี</li>
        <li><strong>Rough / Bunker (ทราย):</strong> แรงเสียดทานสูง ลูกจะหยุดเร็วกว่าปกติ</li>
        <li><strong>Water:</strong> หากลูกตกน้ำ จะถูกปรับกลับมาตีที่จุดเดิมก่อนหน้า</li>
        <li><strong>Wind (ลม):</strong> ดูทิศทางลูกศรและหน่วย <strong>m/s</strong> มุมขวาบน เพื่อเผื่อทิศทางลม</li>
      </ul>
    </div>
    <div class="guide-section">
      <h3>4. กติกาการเล่นแบบคู่ (Pair Mode) &amp; การนับแต้ม</h3>
      <ul>
        <li><strong>สลับกันเล่น:</strong> ผู้เล่นคนที่ 1 ตีจนลงหลุม จากนั้นผู้เล่นคนที่ 2 จะเริ่มตีจากจุด Tee-off จนลงหลุม</li>
        <li><strong>การตัดสินแพ้-ชนะ:</strong> ใครใช้ <strong>จำนวนครั้งที่ตี (Strokes) น้อยกว่า</strong> เป็นฝ่ายชนะ!</li>
        <li><strong>แต้มโบนัส (Pangya Points):</strong>
          <br>• ตีติด <strong>PANGYA!</strong> ได้ <strong>+100 pts</strong>
          <br>• ลงหลุม: HIO (+1000), Eagle (+500), Birdie (+300), Par (+150), Bogey (+50)
          <br>• <em>หากสโตรกเท่ากัน จะตัดสินจาก Pangya Points ที่มากกว่า!</em>
        </li>
      </ul>
    </div>
  </div>

  <div class="setup-modal" id="setup-modal">
    <div class="setup-card">
      <h2>🐰 Pangya 3D - แข่งขันแบบคู่</h2>
      <p>กรอกชื่อผู้เล่นทั้ง 2 คนก่อนเริ่มแข่งขัน (ผู้ที่ตีจำนวนครั้งน้อยกว่าชนะ หากเท่ากันวัดที่ Pangya Points)</p>
      <div class="input-group">
        <label for="p1-input">ชื่อผู้เล่นที่ 1 (Player 1)</label>
        <input type="text" id="p1-input" value="กระต่ายน้อย 1" maxlength="16" />
      </div>
      <div class="input-group">
        <label for="p2-input">ชื่อผู้เล่นที่ 2 (Player 2)</label>
        <input type="text" id="p2-input" value="กระต่ายน้อย 2" maxlength="16" />
      </div>
      <button class="start-match-btn" id="start-match-btn">เริ่มการแข่งขัน!</button>
    </div>
  </div>
`;
app.appendChild(hud);

const holeStatsEl = document.getElementById('hole-stats')!;
const turnBadgeEl = document.getElementById('turn-badge')!;
const windArrowEl = document.getElementById('wind-arrow')!;
const setupModal = document.getElementById('setup-modal')!;
const p1Input = document.getElementById('p1-input') as HTMLInputElement;
const p2Input = document.getElementById('p2-input') as HTMLInputElement;
const startMatchBtn = document.getElementById('start-match-btn')!;
const centerBannerEl = document.getElementById('center-banner')!;
const clubBtn = document.getElementById('club-btn')!;
const clubNameEl = document.getElementById('club-name')!;
const clubDistEl = document.getElementById('club-dist')!;
const halfDistEl = document.getElementById('half-dist')!;
const maxDistEl = document.getElementById('max-dist')!;
const swingBarEl = document.getElementById('swing-bar')!;
const powerFillEl = document.getElementById('power-fill')!;
const powerMarkerEl = document.getElementById('power-marker')!;
const cursorNeedleEl = document.getElementById('cursor-needle')!;
const resetBtn = document.getElementById('reset-btn')!;
const guideBtn = document.getElementById('guide-btn')!;
const guidePanel = document.getElementById('guide-panel')!;
const guideCloseBtn = document.getElementById('guide-close-btn')!;

function toggleGuide(force?: boolean) {
  const isOpen = force !== undefined ? force : !guidePanel.classList.contains('open');
  guidePanel.classList.toggle('open', isOpen);
}

guideBtn.addEventListener('click', () => toggleGuide());
guideCloseBtn.addEventListener('click', () => toggleGuide(false));

windArrowEl.style.transform = `rotate(${(wind.angleRad * 180) / Math.PI}deg)`;

function showBanner(text: string, isPangya = false, durationMs = 1500) {
  centerBannerEl.textContent = text;
  centerBannerEl.classList.toggle('pangya', isPangya);
  centerBannerEl.classList.add('show');
  if (durationMs > 0) {
    setTimeout(() => {
      centerBannerEl.classList.remove('show');
    }, durationMs);
  }
}

function updateHUD() {
  const club = CLUBS[clubIndex];
  clubNameEl.textContent = club.name;
  clubDistEl.textContent = `${club.maxDistanceYards}y`;
  halfDistEl.textContent = `${Math.round(club.maxDistanceYards / 2)}y`;
  maxDistEl.textContent = `${club.maxDistanceYards}y`;

  const distToHole = Math.round(Math.hypot(ballPos.x - HOLE_POS.x, ballPos.z - HOLE_POS.z));
  const p = players[currentPlayerIdx];
  holeStatsEl.textContent = `PAR 4 • 230y • Dist: ${distToHole}y`;
  turnBadgeEl.textContent = `Turn: ${p.name} (Stroke ${p.strokes} | ${p.points} pts)`;
}

function positionRabbitAndBall() {
  ball.position.copy(ballPos);
  // Stand to the left of the ball relative to aimAngle
  const offset = new THREE.Vector3(-1.1, 0, 0.2).applyAxisAngle(new THREE.Vector3(0, 1, 0), aimAngle);
  rabbit.group.position.set(ballPos.x + offset.x, 0, ballPos.z + offset.z);
  rabbit.group.rotation.y = aimAngle;

  aimLine.position.set(ballPos.x, 0.05, ballPos.z);
  aimLine.rotation.y = aimAngle;
  aimLine.visible = phase === 'aim' || phase === 'power' || phase === 'impact';
}

function resetTurnForPlayer() {
  phase = 'aim';
  aimAngle = 0;
  clubIndex = 0;
  ballPos.copy(TEE_POS);
  ballPos.y = 0.22;
  lastSafePos.copy(ballPos);
  ballVel.set(0, 0, 0);
  trailPoints.length = 0;
  trailGeo.setFromPoints(trailPoints);
  powerMarkerEl.style.display = 'none';
  powerFillEl.style.width = '0%';
  meterValue = 10;
  cursorNeedleEl.style.left = '10%';
  updateHUD();
  positionRabbitAndBall();
}

function resetHole() {
  players.forEach((p) => {
    p.strokes = 0;
    p.points = 0;
    p.finished = false;
  });
  currentPlayerIdx = 0;
  matchStarted = false;
  centerBannerEl.classList.remove('show');
  setupModal.classList.remove('hidden');
  resetTurnForPlayer();
}

startMatchBtn.addEventListener('click', () => {
  players[0].name = p1Input.value.trim() || 'Player 1';
  players[1].name = p2Input.value.trim() || 'Player 2';
  matchStarted = true;
  setupModal.classList.add('hidden');
  updateHUD();
  showBanner(`ตาของ ${players[0].name}! (กด H ดูวิธีนับแต้ม)`, false, 2200);
});

function triggerSwingAction() {
  if (!matchStarted || guidePanel.classList.contains('open')) return;
  if (phase === 'aim') {
    phase = 'power';
    meterValue = 10;
    meterDir = 1;
    powerMarkerEl.style.display = 'none';
    rabbit.setPose('power');
  } else if (phase === 'power') {
    lockedPower = Math.max(0.15, meterValue / 100);
    powerMarkerEl.style.left = `${meterValue}%`;
    powerMarkerEl.style.display = 'block';
    phase = 'impact';
    meterDir = -1;
  } else if (phase === 'impact') {
    // Check if inside Pangya Zone (6% .. 14%)
    const isPangya = meterValue >= 6 && meterValue <= 14;
    const accuracyOffset = isPangya ? 0 : (meterValue - 10) * 0.004;

    if (isPangya) {
      players[currentPlayerIdx].points += 100;
      showBanner('PANGYA! (+100 pts)', true, 1400);
    } else {
      showBanner('NICE SHOT!', false, 900);
    }

    launchBall(lockedPower, accuracyOffset);
  }
}

function launchBall(powerRatio: number, accuracyOffset: number) {
  players[currentPlayerIdx].strokes++;
  lastSafePos.copy(ballPos);
  trailPoints.length = 0;
  trailPoints.push(ballPos.clone());

  const club = CLUBS[clubIndex];
  const g = 24; // tuned gravity for crisp arcade feel
  const loftRad = (club.loftDeg * Math.PI) / 180;

  // Calculate initial speed so maxDistanceYards matches projectile range
  const targetDist = club.maxDistanceYards * powerRatio;
  let speed: number;
  if (club.isPutter) {
    speed = targetDist * 1.15;
  } else {
    const sin2 = Math.max(0.25, Math.sin(2 * loftRad));
    speed = Math.sqrt((targetDist * g) / sin2) * 0.88;
  }

  const shotAngle = aimAngle + accuracyOffset;
  const vx = -Math.sin(shotAngle) * speed * Math.cos(loftRad);
  const vz = -Math.cos(shotAngle) * speed * Math.cos(loftRad);
  const vy = club.isPutter ? 0 : speed * Math.sin(loftRad);

  ballVel.set(vx, vy, vz);
  phase = club.isPutter ? 'rolling' : 'flying';
  rabbit.setPose('swing');
  updateHUD();
}

// --- Input Listeners ---
window.addEventListener('keydown', (e) => {
  if (e.code === 'KeyH') {
    toggleGuide();
    return;
  }
  if (e.code === 'Escape' && guidePanel.classList.contains('open')) {
    toggleGuide(false);
    return;
  }
  if (guidePanel.classList.contains('open')) {
    return;
  }
  if (e.code === 'Space') {
    e.preventDefault();
    triggerSwingAction();
  } else if (phase === 'aim') {
    if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
      aimAngle += 0.04;
      positionRabbitAndBall();
    } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
      aimAngle -= 0.04;
      positionRabbitAndBall();
    } else if (e.code === 'ArrowUp' || e.code === 'KeyW') {
      clubIndex = (clubIndex - 1 + CLUBS.length) % CLUBS.length;
      updateHUD();
    } else if (e.code === 'ArrowDown' || e.code === 'KeyS') {
      clubIndex = (clubIndex + 1) % CLUBS.length;
      updateHUD();
    }
  }
});

swingBarEl.addEventListener('click', () => triggerSwingAction());
clubBtn.addEventListener('click', () => {
  if (phase === 'aim') {
    clubIndex = (clubIndex + 1) % CLUBS.length;
    updateHUD();
  }
});
resetBtn.addEventListener('click', resetHole);

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// --- Main Loop ---
const clock = new THREE.Clock();
updateHUD();
positionRabbitAndBall();

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);
  const elapsed = clock.getElapsedTime();

  course.update(elapsed);

  if (phase === 'aim') {
    rabbit.setPose('idle', elapsed);
  } else if (phase === 'power') {
    meterValue += meterDir * 115 * dt;
    if (meterValue >= 100) {
      meterValue = 100;
      meterDir = -1;
    } else if (meterValue <= 0) {
      meterValue = 0;
      meterDir = 1;
    }
    powerFillEl.style.width = `${meterValue}%`;
    cursorNeedleEl.style.left = `${meterValue}%`;
  } else if (phase === 'impact') {
    meterValue += meterDir * 125 * dt;
    if (meterValue <= 0) {
      // Missed impact -> auto-hit with slice
      launchBall(lockedPower, -0.08);
    }
    cursorNeedleEl.style.left = `${Math.max(0, meterValue)}%`;
  } else if (phase === 'flying' || phase === 'rolling') {
    const g = 24;
    if (phase === 'flying') {
      ballVel.y -= g * dt;
      // Wind effect
      ballVel.x += Math.sin(wind.angleRad) * wind.speedMps * 0.35 * dt;
      ballVel.z += Math.cos(wind.angleRad) * wind.speedMps * 0.35 * dt;
    }

    ballPos.addScaledVector(ballVel, dt);
    trailPoints.push(ballPos.clone());
    if (trailPoints.length > 60) trailPoints.shift();
    trailGeo.setFromPoints(trailPoints);

    // Ground collision
    if (ballPos.y <= 0.22) {
      ballPos.y = 0.22;
      const surface = course.getSurfaceAt(ballPos.x, ballPos.z);

      if (surface === 'water') {
        showBanner('WATER HAZARD!', false, 1400);
        ballPos.copy(lastSafePos);
        ballVel.set(0, 0, 0);
        phase = 'aim';
        aimAngle = Math.atan2(ballPos.x - HOLE_POS.x, ballPos.z - HOLE_POS.z);
        positionRabbitAndBall();
        updateHUD();
      } else {
        if (Math.abs(ballVel.y) > 2.0) {
          const bounce = surface === 'bunker' ? 0.15 : surface === 'rough' ? 0.35 : 0.52;
          ballVel.y = -ballVel.y * bounce;
          ballVel.x *= 0.8;
          ballVel.z *= 0.8;
        } else {
          ballVel.y = 0;
          phase = 'rolling';
        }

        // Rolling friction
        const friction = surface === 'bunker' ? 0.82 : surface === 'rough' ? 0.9 : surface === 'green' ? 0.975 : 0.95;
        ballVel.x *= Math.pow(friction, dt * 60);
        ballVel.z *= Math.pow(friction, dt * 60);

        // Check Hole-in
        const distToHole = Math.hypot(ballPos.x - HOLE_POS.x, ballPos.z - HOLE_POS.z);
        if (distToHole <= HOLE_RADIUS && ballVel.length() < 18) {
          phase = 'holed';
          ballVel.set(0, 0, 0);
          ballPos.set(HOLE_POS.x, 0.05, HOLE_POS.z);
          spawnHoleConfetti(HOLE_POS);

          const p = players[currentPlayerIdx];
          p.finished = true;
          const bonus =
            p.strokes === 1 ? 1000 : p.strokes === 2 ? 500 : p.strokes === 3 ? 300 : p.strokes === 4 ? 150 : 50;
          p.points += bonus;

          const label =
            p.strokes === 1 ? 'HOLE IN ONE!' : p.strokes === 2 ? 'EAGLE!' : p.strokes === 3 ? 'BIRDIE!' : p.strokes === 4 ? 'PAR!' : `+${p.strokes - 4}`;
          showBanner(`${p.name}: ${label} (+${bonus} pts)`, p.strokes <= 3, 2500);
          updateHUD();

          setTimeout(() => {
            if (currentPlayerIdx === 0) {
              currentPlayerIdx = 1;
              resetTurnForPlayer();
              showBanner(`ตาของ ${players[1].name}!`, false, 1800);
            } else {
              const [p1, p2] = players;
              let winnerText = 'เสมอกัน!';
              if (p1.strokes < p2.strokes || (p1.strokes === p2.strokes && p1.points > p2.points)) {
                winnerText = `🏆 ${p1.name} ชนะ!`;
              } else if (p2.strokes < p1.strokes || (p2.strokes === p1.strokes && p2.points > p1.points)) {
                winnerText = `🏆 ${p2.name} ชนะ!`;
              }
              showBanner(`${winnerText} (${p1.strokes} vs ${p2.strokes} สโตรก)`, true, 0);
            }
          }, 2800);
        } else if (phase === 'rolling' && ballVel.length() < 0.35) {
          ballVel.set(0, 0, 0);
          phase = 'aim';
          // Auto-select Putter if on green
          if (surface === 'green') {
            clubIndex = CLUBS.length - 1;
          }
          // Face toward the hole
          aimAngle = Math.atan2(ballPos.x - HOLE_POS.x, ballPos.z - HOLE_POS.z);
          powerMarkerEl.style.display = 'none';
          powerFillEl.style.width = '0%';
          cursorNeedleEl.style.left = '10%';
          positionRabbitAndBall();
          updateHUD();
        }
      }
    }
    ball.position.copy(ballPos);
  } else if (phase === 'holed') {
    rabbit.setPose('celebrate', elapsed);
  }

  // Update Confetti Particles
  for (let i = confettiList.length - 1; i >= 0; i--) {
    const c = confettiList[i];
    c.vel.y -= 18 * dt;
    c.mesh.position.addScaledVector(c.vel, dt);
    c.mesh.rotation.x += 6 * dt;
    c.mesh.rotation.y += 5 * dt;
    c.life -= dt;
    if (c.life <= 0 || c.mesh.position.y < 0) {
      scene.remove(c.mesh);
      confettiList.splice(i, 1);
    }
  }

  // --- Camera Follow ---
  if (phase === 'flying' || phase === 'rolling') {
    const camOffset = new THREE.Vector3(0, 4.5, 11);
    const targetCamPos = ballPos.clone().add(camOffset);
    camera.position.lerp(targetCamPos, 0.08);
    camera.lookAt(ballPos.x, ballPos.y + 0.8, ballPos.z);
  } else {
    const backOffset = new THREE.Vector3(0, 3.8, 9.5).applyAxisAngle(new THREE.Vector3(0, 1, 0), aimAngle);
    const targetCamPos = ballPos.clone().add(backOffset);
    camera.position.lerp(targetCamPos, 0.1);
    const lookTarget = ballPos.clone().add(
      new THREE.Vector3(0, 1.5, -12).applyAxisAngle(new THREE.Vector3(0, 1, 0), aimAngle)
    );
    camera.lookAt(lookTarget);
  }

  renderer.render(scene, camera);
}

animate();
