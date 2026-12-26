const META_TOQUES = 50;
let toques = 0;
let fase = 'landing'; // 'landing' -> 'juego' -> 'final' -> 'secreto'
let audioCtx = null;

function obtenerStage(id) {
  const el = document.getElementById(id);
  return {
    el,
    bg: el.querySelector('.video-bg'),
    fg: el.querySelector('.video-fg')
  };
}

const stageLanding = obtenerStage('stage-landing');
const stageJuego = obtenerStage('stage-juego');
const stageFinal = obtenerStage('stage-final');
const stageSecreto = obtenerStage('stage-secreto');

const juegoOverlay = document.getElementById('juego-overlay');
const botonRegalo = document.getElementById('regalo-juego');
const escenaRegalo = botonRegalo.querySelector('.regalo-escena');
const tapaGrupo = botonRegalo.querySelector('.tapa-grupo');
const auraAnillo = document.getElementById('aura-anillo');
const progresoTexto = document.getElementById('juego-progreso');
const barraRelleno = document.getElementById('barra-relleno');
const destello = document.getElementById('destello');
const mensaje = document.getElementById('mensaje');

const btnAdivina = document.getElementById('btn-adivina');
const formAdivina = document.getElementById('form-adivina');
const inputNombre = document.getElementById('input-nombre');
const errorNombre = document.getElementById('error-nombre');

const URL_VIDEO_JUEGO = 'https://pub-1942ee7a3cb84662b77f526ee1aec5f7.r2.dev/yo%20phone%20linging%20-%20m1s3n%20(720p%2C%20h264)%20(1).mp4';
const URL_VIDEO_FINAL = 'https://pub-1942ee7a3cb84662b77f526ee1aec5f7.r2.dev/%F0%9D%98%B8%F0%9D%98%B0%20%F0%9D%98%A2%F0%9D%98%AA%20%F0%9D%98%AF%F0%9D%98%AA%20-%20%F0%9D%98%B4%F0%9D%98%A9%F0%9D%98%A2%F0%9D%98%AF%F0%9D%98%A8%F0%9D%98%A9%F0%9D%98%A2%F0%9D%98%AA%20%F0%9D%98%A4%F0%9D%98%B3%F0%9D%98%A2%F0%9D%98%A3%20(%E6%88%91%E6%84%9B%E4%BD%A0%20-%20%E4%B8%8A%E6%B5%B7%E8%9F%B9)%20(%F0%9D%98%B4%F0%9D%98%B1%F0%9D%98%A6%F0%9D%98%A5%20%F0%9D%98%B6%F0%9D%98%B1)%20%20%F0%9D%98%B5%F0%9D%98%AA%F0%9D%98%AC%F0%9D%98%B5%F0%9D%98%B0%F0%9D%98%AC%20%F0%9D%98%B4%F0%9D%98%B0%F0%9D%98%AF%F0%9D%98%A8%20%F0%9D%98%B9%20%F0%9D%98%B4%F0%9D%98%B6%F0%9D%98%AF%F0%9D%98%A2%F0%9D%98%B0%F0%9D%98%B0%F0%9D%98%AC%F0%9D%98%A2%F0%9D%98%AE%F0%9D%98%AA%20%F0%9D%98%B4%F0%9D%98%A9%F0%9D%98%AA%F0%9D%98%B3%F0%9D%98%B0%F0%9D%98%AC%F0%9D%98%B0%20%F0%9D%98%A5%F0%9D%98%A2%F0%9D%98%AF%F0%9D%98%A4%F0%9D%98%A6%20-%20calcif3r.%20(720p%2C%20h264).mp4';
const URL_VIDEO_SECRETO = 'https://pub-1942ee7a3cb84662b77f526ee1aec5f7.r2.dev/copy_757AA992-B6E2-46BD-B085-F186C13B7286.mov';

/* --- Controladores para sincronizar cada vídeo principal y su fondo borroso --- */
function cargarStage(stage, url) {
  if (stage.fg.getAttribute('src') !== url) {
    stage.bg.src = url;
    stage.fg.src = url;
    stage.bg.load();
    stage.fg.load();
  }
}

function reproducirStage(stage, muted) {
  stage.bg.muted = true;
  stage.fg.muted = muted;
  stage.bg.currentTime = stage.fg.currentTime || 0;
  stage.el.classList.remove('oculto');
  stage.el.classList.add('visible');
  stage.bg.play().catch(() => {});
  stage.fg.play().catch(() => {});
}

function pausarStage(stage) {
  stage.bg.pause();
  stage.fg.pause();
  stage.el.classList.remove('visible');
  stage.el.classList.add('oculto');
}

// Mantener el fondo borroso alineado con el vídeo principal si uno tarda más en cargar
[stageLanding, stageJuego, stageFinal, stageSecreto].forEach((stage) => {
  stage.fg.addEventListener('timeupdate', () => {
    if (Math.abs(stage.bg.currentTime - stage.fg.currentTime) > 0.35) {
      stage.bg.currentTime = stage.fg.currentTime;
    }
  });
});

/* --- Motor de partículas y textos en Canvas --- */
const canvas = document.getElementById('fx-canvas');
const ctx = canvas.getContext('2d');
let ancho = 0;
let alto = 0;
let rafId = null;
const particulas = [];
const textos = [];
const COLORES = ['#ffe08a', '#fff4c2', '#ff6b7a', '#ffd166', '#ffffff', '#ff9f43'];

function ajustarCanvas() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  ancho = window.innerWidth;
  alto = window.innerHeight;
  canvas.width = ancho * dpr;
  canvas.height = alto * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
ajustarCanvas();
window.addEventListener('resize', ajustarCanvas, { passive: true });

function iniciarBucleFX() {
  if (rafId !== null) return;
  let ultimo = performance.now();

  function tick(ahora) {
    const dt = Math.min((ahora - ultimo) / 1000, 0.05);
    ultimo = ahora;

    ctx.clearRect(0, 0, ancho, alto);

    for (let i = particulas.length - 1; i >= 0; i--) {
      const p = particulas[i];
      p.vida += dt;
      if (p.vida >= p.maxVida) {
        particulas.splice(i, 1);
        continue;
      }
      p.vy += p.gravedad * dt;
      p.vx *= 0.985;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.vRot * dt;

      const alpha = 1 - p.vida / p.maxVida;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = p.color;

      if (p.tipo === 'confeti') {
        ctx.fillRect(-p.tam, -p.tam * 0.45, p.tam * 2, p.tam * 0.9);
      } else {
        ctx.beginPath();
        ctx.arc(0, 0, p.tam, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    for (let i = textos.length - 1; i >= 0; i--) {
      const t = textos[i];
      t.vida += dt;
      if (t.vida >= t.maxVida) {
        textos.splice(i, 1);
        continue;
      }
      t.y += t.vy * dt;
      const progreso = t.vida / t.maxVida;
      const escala = progreso < 0.18 ? 0.7 + (progreso / 0.18) * 0.5 : 1.2 - progreso * 0.25;

      ctx.save();
      ctx.globalAlpha = 1 - progreso;
      ctx.translate(t.x, t.y);
      ctx.scale(escala, escala);
      ctx.font = `bold ${t.tam}px "Noto Sans CJK SC", sans-serif`;
      ctx.textAlign = 'center';
      ctx.lineWidth = 4;
      ctx.strokeStyle = 'rgba(0, 0, 0, 0.7)';
      ctx.strokeText(t.texto, 0, 0);
      ctx.fillStyle = t.color;
      ctx.fillText(t.texto, 0, 0);
      ctx.restore();
    }

    if (particulas.length > 0 || textos.length > 0) {
      rafId = requestAnimationFrame(tick);
    } else {
      rafId = null;
    }
  }

  rafId = requestAnimationFrame(tick);
}

function emitirChispas(x, y, cantidad, explosion = false) {
  for (let i = 0; i < cantidad; i++) {
    const angulo = Math.random() * Math.PI * 2;
    const velocidad = explosion
      ? 140 + Math.random() * 420
      : 80 + Math.random() * 210;

    particulas.push({
      x,
      y,
      vx: Math.cos(angulo) * velocidad,
      vy: Math.sin(angulo) * velocidad - (explosion ? 150 : 60),
      gravedad: explosion ? 520 : 380,
      rot: Math.random() * Math.PI * 2,
      vRot: (Math.random() - 0.5) * 12,
      tam: explosion ? 4 + Math.random() * 5 : 2.5 + Math.random() * 3.5,
      color: COLORES[(Math.random() * COLORES.length) | 0],
      tipo: explosion && Math.random() > 0.35 ? 'confeti' : 'chispa',
      vida: 0,
      maxVida: (explosion ? 0.95 : 0.45) + Math.random() * 0.45
    });
  }
  iniciarBucleFX();
}

function emitirTexto(x, y, texto, color = '#ffe08a', tam = 24) {
  textos.push({
    x: x + (Math.random() - 0.5) * 28,
    y: y - 18,
    vy: -95 - Math.random() * 35,
    texto,
    color,
    tam,
    vida: 0,
    maxVida: 0.65
  });
  iniciarBucleFX();
}

/* --- Audio reutilizable --- */
function obtenerAudio() {
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) audioCtx = new Ctx();
  if (audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
  return audioCtx;
}

function reproducirSonidoToque(nivel) {
  const audio = obtenerAudio();
  if (!audio) return;

  const ahora = audio.currentTime;
  const osc = audio.createOscillator();
  const gain = audio.createGain();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(260 + nivel * 42, ahora);
  osc.frequency.exponentialRampToValueAtTime(420 + nivel * 62, ahora + 0.08);
  gain.gain.setValueAtTime(0.001, ahora);
  gain.gain.exponentialRampToValueAtTime(0.09, ahora + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.001, ahora + 0.11);

  osc.connect(gain).connect(audio.destination);
  osc.start(ahora);
  osc.stop(ahora + 0.12);
}

function reproducirSonidoExplosion() {
  const audio = obtenerAudio();
  if (!audio) return;

  const inicio = audio.currentTime;
  const whoosh = audio.createOscillator();
  const gWhoosh = audio.createGain();
  whoosh.type = 'sine';
  whoosh.frequency.setValueAtTime(170, inicio);
  whoosh.frequency.exponentialRampToValueAtTime(680, inicio + 0.25);
  gWhoosh.gain.setValueAtTime(0.001, inicio);
  gWhoosh.gain.exponentialRampToValueAtTime(0.15, inicio + 0.04);
  gWhoosh.gain.exponentialRampToValueAtTime(0.001, inicio + 0.34);
  whoosh.connect(gWhoosh).connect(audio.destination);
  whoosh.start(inicio);
  whoosh.stop(inicio + 0.35);

  [523.25, 659.25, 783.99, 1046.5].forEach((freq, idx) => {
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    const t = inicio + 0.08 + idx * 0.055;
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, t);
    gain.gain.setValueAtTime(0.001, t);
    gain.gain.exponentialRampToValueAtTime(0.075, t + 0.025);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 1.05);
    osc.connect(gain).connect(audio.destination);
    osc.start(t);
    osc.stop(t + 1.1);
  });
}

/* --- Paso 1 -> Paso 2: Landing -> Minijuego --- */
stageLanding.el.addEventListener('pointerdown', () => {
  if (fase !== 'landing') return;
  fase = 'juego';

  obtenerAudio();

  cargarStage(stageJuego, URL_VIDEO_JUEGO);
  reproducirStage(stageJuego, false);

  pausarStage(stageLanding);

  juegoOverlay.style.display = 'flex';
  requestAnimationFrame(() => {
    juegoOverlay.classList.add('visible');
    juegoOverlay.setAttribute('aria-hidden', 'false');
  });

  // Precargar el siguiente vídeo en silencio
  cargarStage(stageFinal, URL_VIDEO_FINAL);
}, { once: true });

/* --- Paso 2 -> Paso 3: Explosión -> Carta --- */
function explotarRegalo() {
  fase = 'final';
  botonRegalo.classList.add('bloqueado');
  juegoOverlay.classList.add('finalizando');

  reproducirSonidoExplosion();

  escenaRegalo.animate([
    { transform: 'scale(1, 1) rotate(0deg)' },
    { transform: 'scale(1.1, 0.9) rotate(-8deg)' },
    { transform: 'scale(0.92, 1.12) rotate(8deg)' },
    { transform: 'scale(1.24, 0.84) rotate(0deg)' }
  ], { duration: 320, easing: 'ease-in-out' });

  window.setTimeout(() => {
    tapaGrupo.animate([
      { transform: 'translate(0, 0) rotate(0deg)', opacity: 1 },
      { transform: 'translate(55px, -220px) rotate(36deg) scale(1.15)', opacity: 0 }
    ], { duration: 750, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'forwards' });

    const cx = window.innerWidth / 2;
    const cy = window.innerHeight / 2;
    emitirChispas(cx, cy, 85, true);
    emitirTexto(cx, cy - 30, 'BOOM!', '#fff4c2', 38);
    destello.classList.add('activo');

    juegoOverlay.animate([
      { transform: 'translate(0, 0)' },
      { transform: 'translate(-8px, 6px)' },
      { transform: 'translate(7px, -5px)' },
      { transform: 'translate(0, 0)' }
    ], { duration: 240 });

    juegoOverlay.classList.add('salir');
    pausarStage(stageJuego);

    reproducirStage(stageFinal, false);

    mensaje.classList.add('visible');
    mensaje.setAttribute('aria-hidden', 'false');

    // Precarga el vídeo secreto en segundo plano
    cargarStage(stageSecreto, URL_VIDEO_SECRETO);
  }, 280);
}

/* --- Interacción instantánea del minijuego --- */
botonRegalo.addEventListener('pointerdown', (e) => {
  e.stopPropagation();
  if (fase !== 'juego') return;

  toques++;
  const progreso = toques / META_TOQUES;

  progresoTexto.textContent = `${toques} / ${META_TOQUES}`;
  barraRelleno.style.width = `${progreso * 100}%`;

  botonRegalo.style.setProperty('--escala', (1 + progreso * 0.32).toFixed(2));
  botonRegalo.style.setProperty('--brillo', (0.35 + progreso * 1.1).toFixed(2));
  botonRegalo.style.setProperty('--brillo-opacidad', (progreso * 0.95).toFixed(2));

  const fuerza = 5 + toques * 1.1;
  escenaRegalo.animate([
    { transform: 'scale(1, 1) rotate(0deg)' },
    { transform: `scale(1.1, 0.9) rotate(${-fuerza}deg)` },
    { transform: `scale(0.95, 1.07) rotate(${fuerza * 0.8}deg)` },
    { transform: 'scale(1, 1) rotate(0deg)' }
  ], { duration: 190, easing: 'ease-out' });

  auraAnillo.animate([
    { opacity: 0.85, transform: 'scale(0.7)' },
    { opacity: 0, transform: `scale(${1.2 + progreso * 0.5})` }
  ], { duration: 360, easing: 'ease-out' });

  const mensajes = ['+1', '+1', '继续!', '+1', '加油!', '+1', '快开了!', '要炸了!', '最后一下!', 'BOOM!'];
  emitirChispas(e.clientX, e.clientY, 12, false);
  emitirTexto(e.clientX, e.clientY, mensajes[toques - 1] || '+1', toques >= 7 ? '#ffbe3b' : '#ffe08a', toques >= 7 ? 28 : 22);
  reproducirSonidoToque(toques);

  if (toques >= META_TOQUES) {
    explotarRegalo();
  }
});

/* --- Paso 3 -> Paso 4: "猜猜我是谁" -> Vídeo secreto --- */
btnAdivina.addEventListener('click', () => {
  btnAdivina.style.display = 'none';
  formAdivina.style.display = 'flex';
  inputNombre.focus();
});

formAdivina.addEventListener('submit', (e) => {
  e.preventDefault();
  const respuesta = inputNombre.value.trim().toLowerCase();

  if (respuesta === 'james') {
    fase = 'secreto';
    errorNombre.textContent = '';

    mensaje.classList.add('oculto');
    mensaje.setAttribute('aria-hidden', 'true');
    pausarStage(stageFinal);

    reproducirStage(stageSecreto, false);

    emitirChispas(window.innerWidth / 2, window.innerHeight / 2, 50, true);
  } else {
    errorNombre.textContent = '不对哦，再猜一次！';
    inputNombre.animate([
      { transform: 'translateX(0)' },
      { transform: 'translateX(-8px)' },
      { transform: 'translateX(8px)' },
      { transform: 'translateX(-5px)' },
      { transform: 'translateX(0)' }
    ], { duration: 260 });
    inputNombre.focus();
  }
});