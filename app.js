const canvas = document.querySelector("#gameCanvas");
const ctx = canvas.getContext("2d");
const cameraPreview = document.querySelector("#cameraPreview");
const scoreEl = document.querySelector("#score");
const bestScoreEl = document.querySelector("#bestScore");
const startPanel = document.querySelector("#startPanel");
const startButton = document.querySelector("#startButton");
const restartButton = document.querySelector("#restartButton");
const statusEl = document.querySelector("#status");

const STORAGE_KEY = "pointer-block-breaker-best";
const POINTER_RADIUS = 34;

let running = false;
let lastFrameTime = performance.now();
let score = 0;
let bestScore = Number(localStorage.getItem(STORAGE_KEY) || 0);
let spawnTimer = 0;
let blocks = [];
let particles = [];
let pointerPoints = [];
let cameraStream;

bestScoreEl.textContent = bestScore;

function setStatus(message) {
  statusEl.textContent = message;
}

function fitCanvas() {
  const rect = canvas.getBoundingClientRect();
  const dpr = window.devicePixelRatio || 1;
  canvas.width = Math.round(rect.width * dpr);
  canvas.height = Math.round(rect.height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

function rand(min, max) {
  return Math.random() * (max - min) + min;
}

function resetGame() {
  score = 0;
  spawnTimer = 0;
  blocks = [];
  particles = [];
  pointerPoints = [];
  scoreEl.textContent = "0";
}

function createBlock(width) {
  const size = rand(42, 76);
  return {
    x: rand(size, Math.max(size, width - size)),
    y: -size,
    size,
    speed: rand(125, 230) + Math.min(score * 3, 160),
    rotation: rand(-0.4, 0.4),
    spin: rand(-1.8, 1.8),
    hue: rand(18, 52),
  };
}

function createBurst(x, y, hue) {
  for (let i = 0; i < 18; i += 1) {
    particles.push({
      x,
      y,
      vx: rand(-210, 210),
      vy: rand(-230, 120),
      life: rand(0.34, 0.7),
      maxLife: 0.7,
      radius: rand(3, 8),
      hue,
    });
  }
}

function updateScore(value) {
  score += value;
  scoreEl.textContent = score;

  if (score > bestScore) {
    bestScore = score;
    bestScoreEl.textContent = bestScore;
    localStorage.setItem(STORAGE_KEY, String(bestScore));
  }
}

function collideBlockWithPointer(block) {
  const hitRadius = block.size * 0.58 + POINTER_RADIUS;
  return pointerPoints.some((point) => {
    const dx = point.x - block.x;
    const dy = point.y - block.y;
    return Math.hypot(dx, dy) < hitRadius;
  });
}

function update(delta) {
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;

  spawnTimer -= delta;
  if (spawnTimer <= 0) {
    blocks.push(createBlock(width));
    spawnTimer = Math.max(0.34, 0.9 - score * 0.012);
  }

  blocks = blocks.filter((block) => {
    block.y += block.speed * delta;
    block.rotation += block.spin * delta;

    if (collideBlockWithPointer(block)) {
      updateScore(1);
      createBurst(block.x, block.y, block.hue);
      return false;
    }

    return block.y < height + block.size;
  });

  particles = particles.filter((particle) => {
    particle.x += particle.vx * delta;
    particle.y += particle.vy * delta;
    particle.vy += 420 * delta;
    particle.life -= delta;
    return particle.life > 0;
  });
}

function drawBackground(width, height) {
  ctx.clearRect(0, 0, width, height);
  const gradient = ctx.createLinearGradient(0, 0, 0, height);
  gradient.addColorStop(0, "#182631");
  gradient.addColorStop(0.58, "#14181d");
  gradient.addColorStop(1, "#0f1216");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, width, height);

  ctx.strokeStyle = "rgba(246, 243, 234, 0.08)";
  ctx.lineWidth = 1;
  for (let y = 80; y < height; y += 80) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
    ctx.stroke();
  }
}

function drawBlocks() {
  for (const block of blocks) {
    ctx.save();
    ctx.translate(block.x, block.y);
    ctx.rotate(block.rotation);
    ctx.fillStyle = `hsl(${block.hue} 92% 58%)`;
    ctx.strokeStyle = "rgba(255, 255, 255, 0.5)";
    ctx.lineWidth = 3;
    ctx.shadowColor = `hsl(${block.hue} 92% 48% / 0.55)`;
    ctx.shadowBlur = 18;
    ctx.fillRect(-block.size / 2, -block.size / 2, block.size, block.size);
    ctx.strokeRect(-block.size / 2, -block.size / 2, block.size, block.size);
    ctx.restore();
  }
}

function drawParticles() {
  for (const particle of particles) {
    const alpha = Math.max(0, particle.life / particle.maxLife);
    ctx.fillStyle = `hsl(${particle.hue} 95% 62% / ${alpha})`;
    ctx.beginPath();
    ctx.arc(particle.x, particle.y, particle.radius * alpha, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawPointers() {
  for (const point of pointerPoints) {
    ctx.save();
    ctx.shadowColor = "rgba(116, 223, 255, 0.65)";
    ctx.shadowBlur = 18;
    ctx.fillStyle = "rgba(116, 223, 255, 0.22)";
    ctx.strokeStyle = "rgba(246, 243, 234, 0.9)";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(point.x, point.y, POINTER_RADIUS, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#f6f3ea";
    ctx.beginPath();
    ctx.arc(point.x, point.y, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function draw() {
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  drawBackground(width, height);
  drawBlocks();
  drawParticles();
  drawPointers();
}

function loop(time) {
  if (!running) return;

  const delta = Math.min((time - lastFrameTime) / 1000, 0.05);
  lastFrameTime = time;
  update(delta);
  draw();
  requestAnimationFrame(loop);
}

function getCanvasPoint(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    id: event.pointerId,
    x: event.clientX - rect.left,
    y: event.clientY - rect.top,
  };
}

function setPointer(event) {
  const point = getCanvasPoint(event);
  const index = pointerPoints.findIndex((item) => item.id === point.id);

  if (index >= 0) {
    pointerPoints[index] = point;
  } else {
    pointerPoints.push(point);
  }
}

function removePointer(event) {
  pointerPoints = pointerPoints.filter((point) => point.id !== event.pointerId);
}

async function startCameraPreview() {
  if (cameraStream) return;

  setStatus("카메라 연결 중");
  cameraStream = await navigator.mediaDevices.getUserMedia({
    video: {
      width: { ideal: 640 },
      height: { ideal: 480 },
      facingMode: "user",
    },
    audio: false,
  });
  cameraPreview.srcObject = cameraStream;
  cameraPreview.classList.add("is-visible");
  await cameraPreview.play();
}

async function startGame() {
  if (running) return;

  try {
    startButton.disabled = true;
    startButton.textContent = "카메라 켜는 중";
    await startCameraPreview();
    resetGame();
    fitCanvas();
    startPanel.classList.add("is-hidden");
    setStatus("마우스나 터치로 블럭을 깨세요");
    running = true;
    lastFrameTime = performance.now();
    requestAnimationFrame(loop);
  } catch (error) {
    console.error(error);
    startButton.disabled = false;
    startButton.textContent = "시작";
    setStatus("카메라를 시작할 수 없습니다. 권한을 확인해주세요.");
  }
}

function restartGame() {
  resetGame();
  setStatus(running ? "다시 시작" : "시작 버튼을 눌러주세요");
}

window.addEventListener("resize", fitCanvas);
startButton.addEventListener("click", startGame);
restartButton.addEventListener("click", restartGame);
canvas.addEventListener("pointerdown", (event) => {
  canvas.setPointerCapture(event.pointerId);
  setPointer(event);
});
canvas.addEventListener("pointermove", setPointer);
canvas.addEventListener("pointerup", removePointer);
canvas.addEventListener("pointercancel", removePointer);
canvas.addEventListener("pointerleave", removePointer);

fitCanvas();
draw();
