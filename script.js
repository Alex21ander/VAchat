const SUPABASE_URL = "https://zohhimpltawkaflzxdxe.supabase.co";
const SUPABASE_KEY = "sb_publishable_1Ic64s3vJf3Q3eKr1w8fSQ_6oE_23gy";

const db = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
});

const $ = id => document.getElementById(id);

// Утилиты
function debounce(fn, ms = 250) {
  let t = null;
  return (...args) => { clearTimeout(t); t = setTimeout(() => fn(...args), ms); };
}
const app = $("app");
const authForm = $("authForm");
const loginTab = $("loginTab");
const registerTab = $("registerTab");
const role = $("role");
const username = $("username");
const password = $("password");
const className = $("className");
const classPassword = $("classPassword");
const teacherCode = $("teacherCode");
const teacherCodeField = $("teacherCodeField");
const classHint = $("classHint");
const submitBtn = $("submitBtn");
const message = $("message");

let mode = "login";
let currentUser = null;
let currentProfile = null;
let currentClass = null;
let realtimeChannel = null;
let presenceRefreshTimer = null;
let membershipTimer = null;

const loadedChats = new Set();
const chatRenderState = new Map();
const chatRenderChains = new Map();
const chatLoadState = new Map();
let currentRenderedKey = null;

// ======================================
// ОПРЕДЕЛЕНИЕ УСТРОЙСТВА
// ======================================

function isPhoneDevice() {
  if (typeof navigator === "undefined") return false;
  if (navigator.maxTouchPoints === 0) return false;
  const ua = navigator.userAgent || "";
  const isMobileUA = /Android.*Mobile|iPhone|iPod|Windows Phone|webOS|BlackBerry|Opera Mini/i.test(ua);
  const minScreen = Math.min(window.screen?.width || 9999, window.screen?.height || 9999);
  return isMobileUA && minScreen <= 600;
}

// ======================================
// SPLASH
// ======================================

const SPLASH_MIN_TIME = 900;
const splashStart = performance.now();

function hideSplash() {
  const splash = document.getElementById("splash");
  if (!splash) return;
  splash.classList.add("hide");
  setTimeout(() => splash.remove(), 600);
}

function finishSplash() {
  const elapsed = performance.now() - splashStart;
  setTimeout(hideSplash, Math.max(0, SPLASH_MIN_TIME - elapsed));
}

// ======================================
// УВЕДОМЛЕНИЯ
// ======================================

let notificationsGranted = false;

function getNotificationsEnabled() {
  return localStorage.getItem("vachat_notifications") !== "off";
}

function setNotificationsEnabled(v) {
  localStorage.setItem("vachat_notifications", v ? "on" : "off");
}

async function requestNotificationPermission() {
  if (!("Notification" in window)) return false;
  if (Notification.permission === "granted") {
    notificationsGranted = true;
    return true;
  }
  if (Notification.permission === "denied") return false;
  try {
    const result = await Notification.requestPermission();
    notificationsGranted = result === "granted";
    return notificationsGranted;
  } catch (_) { return false; }
}

const NOTIFICATION_ICON = "data:image/svg+xml," + encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="8" fill="#10b981"/><path d="M9 8h14a4 4 0 0 1 4 4v6a4 4 0 0 1-4 4h-8l-5 4v-4a4 4 0 0 1-4-4v-6a4 4 0 0 1 4-4z" fill="#fff"/></svg>'
);

function notify(title, body, tag) {
  if (!getNotificationsEnabled()) return;
  if (!notificationsGranted) return;
  if (document.visibilityState === "visible" && document.hasFocus()) return;
  try {
    const n = new Notification(title, {
      body,
      icon: NOTIFICATION_ICON,
      tag: tag || "va-chat",
      silent: false
    });
    n.onclick = () => { window.focus(); n.close(); };
    setTimeout(() => n.close(), 8000);
  } catch (err) {
    console.warn("Notification error:", err);
  }
}

// ======================================
// ИКОНКИ
// ======================================

const ICONS = {
  attach: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21.44 11.05l-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48"/></svg>',
  send: '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor"><path d="M2 21l21-9L2 3v7l15 2-15 2z"/></svg>',
  back: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 18 9 12 15 6"/></svg>',
  sun: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41"/></svg>',
  moon: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>',
  logout: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg>',
  bell: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>',
  gear: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>',
  close: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><line x1="6" y1="6" x2="18" y2="18"/><line x1="18" y1="6" x2="6" y2="18"/></svg>',
  logo: '<svg viewBox="0 0 32 32" width="24" height="24" fill="none"><path d="M9 5h14a7 7 0 0 1 7 7v8a7 7 0 0 1-7 7h-8l-7 5v-5a7 7 0 0 1-6-7v-8a7 7 0 0 1 7-7z" fill="#fff"/><circle cx="12" cy="16" r="1.7" fill="#10b981"/><circle cx="16" cy="16" r="1.7" fill="#10b981"/><circle cx="20" cy="16" r="1.7" fill="#10b981"/></svg>',
  emptyChat: '<svg viewBox="0 0 140 120" fill="none" xmlns="http://www.w3.org/2000/svg"><defs><linearGradient id="eg1" x1="20" y1="30" x2="120" y2="100"><stop stop-color="#10b981"/><stop offset="1" stop-color="#06b6d4"/></linearGradient><radialGradient id="eg2" cx="0.5" cy="0.5" r="0.5"><stop stop-color="#10b981" stop-opacity=".22"/><stop offset="1" stop-color="#06b6d4" stop-opacity="0"/></radialGradient></defs><circle cx="70" cy="60" r="55" fill="url(#eg2)"/><path d="M38 38h64a9 9 0 0 1 9 9v28a9 9 0 0 1-9 9H74l-14 12v-12H38a9 9 0 0 1-9-9V47a9 9 0 0 1 9-9z" fill="url(#eg1)"/><circle cx="56" cy="60" r="3.4" fill="#fff"/><circle cx="70" cy="60" r="3.4" fill="#fff"/><circle cx="84" cy="60" r="3.4" fill="#fff"/></svg>',
  checkSingle: '<svg viewBox="0 0 14 14" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="display:inline-block;vertical-align:-1px;"><polyline points="2 7 5 10 12 3"/></svg>',
  checkDouble: '<svg viewBox="0 0 20 14" width="18" height="12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="display:inline-block;vertical-align:-1px;"><polyline points="1 7 4 10 11 3"/><polyline points="7 7 10 10 17 3"/></svg>',
  playBig: '<svg viewBox="0 0 24 24" width="44" height="44" fill="#fff"><path d="M8 5v14l11-7z"/></svg>',
  play: '<svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>',
  pause: '<svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor"><path d="M6 4h4v16H6zM14 4h4v16h-4z"/></svg>',
  download: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>',
  fullscreen: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M8 3H5a2 2 0 0 0-2 2v3m18 0V5a2 2 0 0 0-2-2h-3m0 18h3a2 2 0 0 0 2-2v-3M3 16v3a2 2 0 0 0 2 2h3"/></svg>',
  exitFs: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M8 3v3a2 2 0 0 1-2 2H3m18 0h-3a2 2 0 0 1-2-2V3m0 18v-3a2 2 0 0 1 2-2h3M3 16h3a2 2 0 0 1 2 2v3"/></svg>',
  volume: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" fill="currentColor"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07M19.07 4.93a10 10 0 0 1 0 14.14"/></svg>',
  muted: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" fill="currentColor"/><line x1="23" y1="9" x2="17" y2="15"/><line x1="17" y1="9" x2="23" y2="15"/></svg>',
  pip: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="4" width="20" height="16" rx="2"/><rect x="12" y="12" width="8" height="6" rx="1" fill="currentColor"/></svg>',
  mic: '<svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor"><path d="M12 14a3 3 0 0 0 3-3V5a3 3 0 0 0-6 0v6a3 3 0 0 0 3 3z"/><path d="M19 11a7 7 0 0 1-14 0H3a9 9 0 0 0 8 8.94V23h2v-3.06A9 9 0 0 0 21 11h-2z"/></svg>',
  copy: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>',
  edit: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>',
  trash: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>'
};

const LOGO_OPTIONS = {
  "default": ICONS.logo,
  "star": '<svg viewBox="0 0 32 32" width="24" height="24" fill="none"><path d="M16 3l4.5 9.5L31 13l-7.5 7 2 10.5-9.5-5-9.5 5 2-10.5-7.5-7 10.5-.5L16 3z" fill="#fff"/></svg>',
  "cap": '<svg viewBox="0 0 32 32" width="24" height="24" fill="none"><path d="M16 3L2 10l14 7 14-7-14-7zM6 14v7c0 2 4 4 10 4s10-2 10-4v-7l-10 5-10-5z" fill="#fff"/></svg>',
  "bolt": '<svg viewBox="0 0 32 32" width="24" height="24" fill="none"><path d="M18 2L4 18h10l-2 12 14-16H16l2-12z" fill="#fff"/></svg>'
};

window.currentBrandIconElement = null;

function renderBrandLogo(container) {
  if (!container) return;
  const logoKey = localStorage.getItem("vachat_logo_key") || "default";
  container.innerHTML = LOGO_OPTIONS[logoKey] || LOGO_OPTIONS.default;
  container.querySelectorAll("svg path").forEach(p => p.setAttribute("fill", "#fff"));
}

function icon(name, className = "") {
  const span = document.createElement("span");
  span.className = "icon" + (className ? " " + className : "");
  span.innerHTML = ICONS[name] || "";
  return span;
}

// ======================================
// ХЕЛПЕРЫ
// ======================================

function makeElement(tag, className = "", text = "") {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (text !== undefined && text !== null) el.textContent = String(text);
  return el;
}

function makeButton(text, className, callback) {
  const button = makeElement("button", className, text);
  button.type = "button";
  button.addEventListener("click", callback);
  return button;
}

function makeButtonCharging(btn, onComplete, durationMs = 1000) {
  let animId = null;
  let startTime = 0;
  let isCharging = false;

  const updateProgress = (time) => {
    if (!startTime) startTime = time;
    const elapsed = time - startTime;
    const progress = Math.min((elapsed / durationMs) * 100, 100);

    btn.style.setProperty("--progress", progress);

    if (progress >= 100) {
      btn.classList.remove("is-charging");
      btn.classList.add("is-charged");
      if (navigator.vibrate) navigator.vibrate(50);
      onComplete();

      setTimeout(() => {
        btn.classList.remove("is-charged");
        btn.style.setProperty("--progress", 0);
      }, 300);
    } else {
      animId = requestAnimationFrame(updateProgress);
    }
  };

  const start = (e) => {
    if (e.type === "touchstart" && e.cancelable) e.preventDefault();
    if (isCharging) return;
    isCharging = true;
    btn.classList.add("is-charging", "charging-btn");
    btn.style.setProperty("--progress", 0);
    startTime = 0;
    animId = requestAnimationFrame(updateProgress);
  };

  const cancel = () => {
    if (!isCharging) return;
    isCharging = false;
    if (animId) cancelAnimationFrame(animId);

    if (!btn.classList.contains("is-charged")) {
      btn.classList.remove("is-charging");
      let currentProgress = parseFloat(btn.style.getPropertyValue("--progress")) || 0;
      const resetInterval = setInterval(() => {
        currentProgress -= 15;
        if (currentProgress <= 0) {
          currentProgress = 0;
          clearInterval(resetInterval);
          btn.classList.remove("charging-btn");
        }
        btn.style.setProperty("--progress", currentProgress);
      }, 16);
    }
  };

  btn.addEventListener("mousedown", start);
  btn.addEventListener("touchstart", start, { passive: false });
  btn.addEventListener("mouseup", cancel);
  btn.addEventListener("mouseleave", cancel);
  btn.addEventListener("touchend", cancel);
  btn.addEventListener("touchcancel", cancel);
}

function showMessage(text, type = "") {
  if (!message) return;
  message.textContent = text;
  message.className = "message";
  if (type) message.classList.add(type);
  if (type === "error") {
    message.classList.remove("shake");
    void message.offsetWidth;
    message.classList.add("shake");
  }
}

function setBusy(busy) {
  submitBtn.disabled = busy;
  submitBtn.textContent = busy ? "Подожди..." : mode === "login" ? "Войти" : "Зарегистрироваться";
}

function formatBytes(bytes) {
  if (bytes < 1024) return bytes + " Б";
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + " КБ";
  return (bytes / (1024 * 1024)).toFixed(1) + " МБ";
}

function formatVideoTime(sec) {
  if (!isFinite(sec) || sec < 0) sec = 0;
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${String(s).padStart(2, "0")}`;
}

function setMode(nextMode) {
  mode = nextMode;
  loginTab.classList.toggle("active", mode === "login");
  registerTab.classList.toggle("active", mode === "register");
  loginTab.setAttribute("aria-selected", String(mode === "login"));
  registerTab.setAttribute("aria-selected", String(mode === "register"));
  password.autocomplete = mode === "login" ? "current-password" : "new-password";
  teacherCodeField.classList.toggle("hidden", mode !== "register" || role.value !== "teacher");
  teacherCode.required = mode === "register" && role.value === "teacher";
  classHint.textContent = mode === "register"
    ? role.value === "teacher"
      ? "Ты создашь новый класс с указанным названием и паролем."
      : "Введи название существующего класса и пароль, который сообщил учитель."
    : "Для входа укажи свой класс и его пароль.";
  setBusy(false);
  showMessage("");
}

loginTab.addEventListener("click", () => setMode("login"));
registerTab.addEventListener("click", () => setMode("register"));
role.addEventListener("change", () => setMode(mode));

function usernameEmail(name) {
  const normalized = name.trim().toLocaleLowerCase("ru-RU");
  if (!/^[a-zа-яё0-9_-]{3,24}$/u.test(normalized)) {
    throw new Error("Имя пользователя должно содержать от 3 до 24 символов.");
  }
  if (/^[a-z0-9_-]+$/.test(normalized)) return normalized + "@vachat.example.com";
  const bytes = new TextEncoder().encode(normalized);
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  const encoded = btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
  return encoded + "@ru.vachat.example.com";
}

function readableError(error) {
  const text = error?.message || "Неизвестная ошибка";
  if (/invalid login credentials/i.test(text)) return "Неверное имя пользователя или пароль.";
  if (/user already registered/i.test(text)) return "Это имя уже зарегистрировано. Попробуй войти.";
  if (/email not confirmed/i.test(text)) return "Подтверди email.";
  if (/row-level security|permission denied/i.test(text)) return "Supabase запретил это действие.";
  return text;
}

function formatTime(value) {
  return new Date(value).toLocaleString("ru-RU", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
}

function sameDay(a, b) {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

function dayLabel(value) {
  const d = new Date(value);
  const today = new Date();
  const yesterday = new Date(today);
  yesterday.setDate(today.getDate() - 1);
  if (sameDay(d, today)) return "Сегодня";
  if (sameDay(d, yesterday)) return "Вчера";
  return d.toLocaleDateString("ru-RU", { day: "numeric", month: "long" });
}

function initials(name) { return (name || "?").trim().slice(0, 1).toUpperCase(); }

function avatarHue(name) {
  let h = 0;
  for (const ch of (name || "?")) h = (h * 31 + ch.codePointAt(0)) % 360;
  return h;
}

// ======================================
// ТЕМА
// ======================================

const RETRO_KEY = "vachat_retro_unlocked";
function isRetroUnlocked() {
  try { return localStorage.getItem(RETRO_KEY) === "1"; } catch { return false; }
}
const PARTY_KEY = "vachat_party_unlocked";
function isPartyUnlocked() {
  try { return localStorage.getItem(PARTY_KEY) === "1"; } catch { return false; }
}
function getSavedTheme() {
  const saved = localStorage.getItem("vachat_theme");
  if (saved === "retro" && isRetroUnlocked()) return "retro";
  if (saved === "party" && isPartyUnlocked()) return "party";
  if (saved === "void") return "dark";
  return saved === "dark" || saved === "newyear" ? saved : "light";
}

// Секрет VOID: повторные выборы тёмной темы постепенно погружают интерфейс во тьму.
let darkThemeSecretClicks = Number(localStorage.getItem("vachat_dark_secret_clicks") || 0);
let darkThemeVeil = null;
function clearDarkThemeSecret(reset = false) {
  if (darkThemeVeil) { darkThemeVeil.remove(); darkThemeVeil = null; }
  if (reset) {
    darkThemeSecretClicks = 0;
    try { localStorage.removeItem("vachat_dark_secret_clicks"); } catch (_) {}
  }
}
function playThemeBoot(theme) {
  // У ретро уже есть собственная CRT-загрузка в своём стиле.
  if (theme === "retro" || !document.body) return;
  const boot = document.createElement("div");
  boot.className = "va-theme-boot va-theme-boot-" + theme;
  boot.setAttribute("aria-hidden", "true");
  const core = document.createElement("span");
  core.className = "va-theme-boot-core";
  boot.append(core);
  document.body.append(boot);
  const app = document.getElementById("app");
  if (app) {
    const frames = theme === "void"
      ? [
          { opacity: .78, filter: "brightness(.28)", transform: "scale(.992)" },
          { opacity: 1, filter: "brightness(1.16)", transform: "scale(1.004)", offset: .55 },
          { opacity: 1, filter: "brightness(1)", transform: "scale(1)" }
        ]
      : [
          { opacity: .55, filter: "brightness(.72) blur(2px)", transform: "scale(.985)" },
          { opacity: 1, filter: "brightness(1.22) blur(0)", transform: "scale(1.008)", offset: .58 },
          { opacity: 1, filter: "brightness(1)", transform: "scale(1)" }
        ];
    app.animate(frames, { duration: theme === "void" ? 760 : 880, easing: "cubic-bezier(.2,.8,.2,1)" });
  }
  setTimeout(() => boot.remove(), 1050);
}

function handleDarkThemeSecret() {
  // Шесть нажатий открывают VOID; седьмое возвращает обычную тёмную тему.
  darkThemeSecretClicks += 1;
  if (darkThemeSecretClicks >= 7) {
    clearDarkThemeSecret(true);
    applyTheme("dark");
    playThemeBoot("dark");
    return "dark";
  }
  try { localStorage.setItem("vachat_dark_secret_clicks", String(darkThemeSecretClicks)); } catch (_) {}
  if (darkThemeSecretClicks < 6) {
    applyTheme("dark");
    clearDarkThemeSecret(false);
    if (darkThemeSecretClicks > 1) {
      darkThemeVeil = document.createElement("div");
      darkThemeVeil.className = "va-dark-secret-veil";
      darkThemeVeil.style.setProperty("--dark-depth", String(0.08 + darkThemeSecretClicks * 0.045));
      document.body.append(darkThemeVeil);
    }
    playThemeBoot("dark");
    return "dark";
  }
  clearDarkThemeSecret(false);
  applyTheme("void");
  playThemeBoot("void");
  const toast = document.createElement("div");
  toast.className = "va-void-toast";
  toast.textContent = "VOID // ДОСТУП ОТКРЫТ";
  document.body.append(toast);
  setTimeout(() => toast.remove(), 3000);
  return "void";
}

let snowLayer = null;
let snowTimer = null;

function startSnow() {
  if (snowLayer || !document.body) return;
  snowLayer = document.createElement("div");
  snowLayer.className = "va-snow";
  document.body.append(snowLayer);
  const glyphs = ["❄", "❅", "❆", "✻", "✼"];
  const createFlake = () => {
    if (!snowLayer || document.hidden || snowLayer.childElementCount > 170) return;
    const flake = document.createElement("span");
    flake.className = "va-snowflake";
    flake.textContent = glyphs[Math.floor(Math.random() * glyphs.length)];
    flake.style.left = Math.random() * 100 + "vw";
    flake.style.fontSize = 8 + Math.random() * 14 + "px";
    flake.style.opacity = 0.35 + Math.random() * 0.55;
    flake.style.animationDuration = 6 + Math.random() * 8 + "s";
    flake.style.animationDelay = Math.random() * 4 + "s";
    flake.style.setProperty("--drift", (Math.random() * 120 - 60) + "px");
    snowLayer.append(flake);
    setTimeout(() => flake.remove(), 18000);
  };
  for (let i = 0; i < 70; i++) createFlake();
  snowTimer = setInterval(createFlake, 180);
}

function stopSnow() {
  if (snowTimer) { clearInterval(snowTimer); snowTimer = null; }
  if (snowLayer) { snowLayer.remove(); snowLayer = null; }
}

function syncSnow() {
  try {
    if (!document.body) return;
    if (document.documentElement.dataset.theme === "newyear") startSnow();
    else stopSnow();
  } catch (err) {
    console.warn("Snow error:", err);
  }
}

// ---------- Тема «Вечеринка»: конфетти по тапу, искры за курсором, диско-шар ----------
let partyOn = false;
let partyBall = null;
let partyTrailTs = 0;
const PARTY_EMOJI = ["🎉", "🎈", "✨", "🥳", "🍕", "🦆", "🌈", "🍩", "🪩", "🎸", "🦄", "💥"];
// Анимации всегда включены. Чтобы снова уважать системную настройку «уменьшить движение» — поставьте true.
const RESPECT_REDUCED_MOTION = false;
const reducedMotion = () => RESPECT_REDUCED_MOTION && !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);

function partyBurst(x, y, n = 10) {
  if (reducedMotion()) n = Math.min(n, 3);
  for (let i = 0; i < n; i++) {
    const s = document.createElement("span");
    s.className = "va-confetti";
    s.textContent = PARTY_EMOJI[Math.floor(Math.random() * PARTY_EMOJI.length)];
    const ang = Math.random() * Math.PI * 2, dist = 50 + Math.random() * 110;
    s.style.left = x + "px";
    s.style.top = y + "px";
    s.style.fontSize = 16 + Math.random() * 16 + "px";
    s.style.setProperty("--dx", Math.cos(ang) * dist + "px");
    s.style.setProperty("--dy", Math.sin(ang) * dist - 40 + "px");
    s.style.setProperty("--rot", Math.random() * 720 - 360 + "deg");
    document.body.append(s);
    setTimeout(() => s.remove(), 1100);
  }
}
function onPartyPointerDown(e) {
  const t = e.target;
  if (t && t.closest && t.closest(".va-boss-overlay, input, textarea, select")) return;
  partyBurst(e.clientX, e.clientY, t && t.closest && t.closest("button, a") ? 6 : 10);
}
function onPartyPointerMove(e) {
  if (e.pointerType !== "mouse") return;
  const now = performance.now();
  if (now - partyTrailTs < 70) return;
  partyTrailTs = now;
  const s = document.createElement("span");
  s.className = "va-trail";
  s.textContent = "✨";
  s.style.left = e.clientX + "px";
  s.style.top = e.clientY + "px";
  document.body.append(s);
  setTimeout(() => s.remove(), 700);
}
function startParty() {
  if (partyOn) return;
  partyOn = true;
  document.addEventListener("pointerdown", onPartyPointerDown, true);
  if (!reducedMotion()) document.addEventListener("pointermove", onPartyPointerMove, { passive: true });
  partyBall = document.createElement("button");
  partyBall.type = "button";
  partyBall.className = "va-disco-ball";
  partyBall.textContent = "🪩";
  partyBall.title = "Диско-режим";
  partyBall.setAttribute("aria-label", "Включить или выключить диско-режим");
  partyBall.addEventListener("click", () => {
    const on = document.documentElement.classList.toggle("va-disco");
    partyBall.classList.toggle("on", on);
    const r = partyBall.getBoundingClientRect();
    partyBurst(r.left + r.width / 2, r.top + r.height / 2, on ? 16 : 6);
  });
  document.body.append(partyBall);
}
function stopParty() {
  if (!partyOn) return;
  partyOn = false;
  document.removeEventListener("pointerdown", onPartyPointerDown, true);
  document.removeEventListener("pointermove", onPartyPointerMove);
  if (partyBall) { partyBall.remove(); partyBall = null; }
  document.documentElement.classList.remove("va-disco");
}
function syncParty() {
  try {
    if (!document.body) return;
    if (document.documentElement.dataset.theme === "party") startParty();
    else stopParty();
  } catch (err) {
    console.warn("Party error:", err);
  }
}

function applyTheme(theme) {
  document.documentElement.dataset.theme = theme;
  localStorage.setItem("vachat_theme", theme);
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) {
    meta.setAttribute("content",
      theme === "dark" ? "#0b1220" :
      theme === "newyear" ? "#0f172a" :
      theme === "retro" ? "#3b2a20" :
      theme === "party" ? "#d946ef" : theme === "void" ? "#05050a" : "#10b981");
  }
  if (document.body) { syncSnow(); syncParty(); }
  else document.addEventListener("DOMContentLoaded", () => { syncSnow(); syncParty(); }, { once: true });
    // переинициализация новогодних эффектов при смене темы
  if (typeof initNewYearFX === "function") {
    // вызываем после того, как theme установлен
    setTimeout(() => {
      ensureTree();
      ensureSnowGround();
    }, 50);
  }
    setTimeout(() => {
    if (typeof ensureTree === "function") ensureTree();
    if (typeof ensureSnowGround === "function") ensureSnowGround();
  }, 100);
}

applyTheme(getSavedTheme());

// ======================================
// ПАСХАЛКИ: ↑ ↑ ↓ ↓ → → БОСС «V» → ретро-тема
//           ← ← → → ↑ → БОСС «A» → тема «Вечеринка»
// (на телефоне — те же 5 свайпов подряд)
// ======================================

const BOSS_COMBO = ["ArrowUp", "ArrowUp", "ArrowDown", "ArrowDown", "ArrowRight"];
const BOSS_CFG = { hp: 40, regenMs: 500, timeSec: 25, jumpEvery: 6 };
let bossActive = false;

function startBossFight() {
  if (bossActive) return;
  bossActive = true;

  const el = (tag, cls, text) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  };

  const overlay = el("div", "va-boss-overlay");
  overlay.setAttribute("role", "dialog");
  overlay.setAttribute("aria-label", "Босс V");
  const scan = el("div", "va-boss-scanlines");

  const hud = el("div", "va-boss-hud");
  const title = el("div", "va-boss-title", "БОСС: V");
  const timerEl = el("div", "va-boss-timer", BOSS_CFG.timeSec.toFixed(1) + "с");
  const hpWrap = el("div", "va-boss-hp");
  const hpFill = el("div", "va-boss-hp-fill");
  hpWrap.append(hpFill);
  const fleeBtn = el("button", "va-boss-flee", "Сбежать");
  fleeBtn.type = "button";
  hud.append(title, hpWrap, timerEl, fleeBtn);

  const arena = el("div", "va-boss-arena");
  const warning = el("div", "va-boss-warning", "⚠ ВНИМАНИЕ ⚠");
  const boss = el("button", "va-boss-v", "V");
  boss.type = "button";
  boss.setAttribute("aria-label", "Босс V — жми, чтобы бить");
  boss.hidden = true;
  const hint = el("div", "va-boss-hint", "Закликай букву V, пока не кончилось время!");
  hint.hidden = true;
  arena.append(warning, boss, hint);

  overlay.append(scan, hud, arena);
  document.body.append(overlay);

  let hp = BOSS_CFG.hp, hits = 0, playing = false, finished = false;
  let regenTimer = null, tickTimer = null, endAt = 0;
  const timeouts = [];
  const later = (fn, ms) => { const t = setTimeout(fn, ms); timeouts.push(t); return t; };

  const renderHp = () => { hpFill.style.width = Math.max(0, hp / BOSS_CFG.hp * 100) + "%"; };
  renderHp();

  function cleanup() {
    clearInterval(regenTimer); clearInterval(tickTimer);
    timeouts.forEach(clearTimeout);
    document.removeEventListener("keydown", onKey, true);
    bossActive = false;
  }
  function close() {
    cleanup();
    overlay.classList.add("hide");
    setTimeout(() => overlay.remove(), 400);
  }
  function onKey(e) { if (e.key === "Escape") { e.stopPropagation(); close(); } }
  document.addEventListener("keydown", onKey, true);
  fleeBtn.addEventListener("click", close);

  function floatText(x, y, text) {
    const f = el("span", "va-boss-dmg", text);
    f.style.left = x + "px"; f.style.top = y + "px";
    arena.append(f);
    setTimeout(() => f.remove(), 700);
  }
  function sparks(n) {
    const r = boss.getBoundingClientRect(), a = arena.getBoundingClientRect();
    for (let i = 0; i < n; i++) {
      const s = el("span", "va-boss-spark");
      s.style.left = (r.left - a.left + r.width / 2) + "px";
      s.style.top = (r.top - a.top + r.height / 2) + "px";
      const ang = Math.random() * Math.PI * 2, dist = 60 + Math.random() * 160;
      s.style.setProperty("--dx", Math.cos(ang) * dist + "px");
      s.style.setProperty("--dy", Math.sin(ang) * dist + "px");
      arena.append(s);
      setTimeout(() => s.remove(), 900);
    }
  }
  function moveBoss() {
    boss.style.left = (22 + Math.random() * 56) + "%";
    boss.style.top = (28 + Math.random() * 44) + "%";
  }

  function showResult(win) {
    const panel = el("div", "va-boss-result" + (win ? " win" : " lose"));
    panel.append(el("div", "va-boss-result-title", win ? "ПОБЕДА!" : "БОСС ПОБЕДИЛ"));
    panel.append(el("div", "va-boss-result-text", win
      ? "Ты разблокировал эксклюзивную тему «Ретро» 📼 — она уже включена и теперь есть в настройках."
      : "Не хватило скорости. Нужно бить быстрее, чем V восстанавливает здоровье."));
    const row = el("div", "va-boss-result-row");
    if (!win) {
      const again = el("button", "va-boss-btn", "Ещё раз");
      again.type = "button";
      again.addEventListener("click", () => { close(); setTimeout(startBossFight, 450); });
      row.append(again);
    }
    const ok = el("button", "va-boss-btn" + (win ? "" : " ghost"), win ? "Круто!" : "Закрыть");
    ok.type = "button";
    ok.addEventListener("click", close);
    row.append(ok);
    panel.append(row);
    arena.append(panel);
    ok.focus();
  }

  function finish(win) {
    if (finished) return;
    finished = true; playing = false;
    clearInterval(regenTimer); clearInterval(tickTimer);
    boss.disabled = true;
    hint.hidden = true;
    if (win) {
      hp = 0; renderHp();
      boss.classList.add("dying");
      sparks(36);
      later(() => sparks(24), 300);
      try { localStorage.setItem(RETRO_KEY, "1"); } catch {}
      applyTheme("retro");
      later(() => { boss.hidden = true; showResult(true); }, 1100);
      later(() => { try { showToast("Тема «Ретро» разблокирована", "Включить или сменить её можно в настройках"); } catch {} }, 1300);
    } else {
      boss.classList.add("laugh");
      later(() => showResult(false), 700);
    }
  }

  boss.addEventListener("pointerdown", e => {
    if (!playing) return;
    e.preventDefault();
    hp -= 1; hits += 1;
    renderHp();
    boss.classList.remove("hit"); void boss.offsetWidth; boss.classList.add("hit");
    const a = arena.getBoundingClientRect();
    floatText(e.clientX - a.left, e.clientY - a.top, "-1");
    if (hits % 3 === 0) sparks(4);
    if (hp <= 0) return finish(true);
    if (hits % BOSS_CFG.jumpEvery === 0) moveBoss();
  });
  // клавиатура: Enter/Пробел на кнопке тоже бьют
  boss.addEventListener("keydown", e => {
    if ((e.key === "Enter" || e.key === " ") && playing && !e.repeat) {
      e.preventDefault();
      boss.dispatchEvent(new PointerEvent("pointerdown", { clientX: boss.getBoundingClientRect().left + 40, clientY: boss.getBoundingClientRect().top + 40, bubbles: true }));
    }
  });

  // сценарий: предупреждение → появление босса → бой
  later(() => {
    warning.classList.add("out");
    boss.hidden = false;
    moveBoss();
    boss.classList.add("enter");
    hint.hidden = false;
  }, 1700);
  later(() => {
    playing = true;
    endAt = Date.now() + BOSS_CFG.timeSec * 1000;
    regenTimer = setInterval(() => { if (playing && hp < BOSS_CFG.hp) { hp += 1; renderHp(); } }, BOSS_CFG.regenMs);
    tickTimer = setInterval(() => {
      const left = Math.max(0, endAt - Date.now());
      timerEl.textContent = (left / 1000).toFixed(1) + "с";
      timerEl.classList.toggle("low", left < 5000);
      if (left <= 0) finish(false);
    }, 100);
    boss.focus({ preventScroll: true });
  }, 2500);
  later(() => { hint.classList.add("fade"); }, 6500);
}

const BOSS_A_COMBO = ["ArrowLeft", "ArrowLeft", "ArrowRight", "ArrowRight", "ArrowUp"];

// ======================================
// БОСС «A» — «Поймай букву А» (разблокирует тему «Вечеринка»)
// ======================================
const BOSS_A_CFG = { hp: 12, lives: 3, timeSec: 40, goldenChance: 0.1, decoyChance: 0.3 };
const BOSS_A_DECOYS = ["Б", "Я", "Ы", "Ж", "Ф", "Щ"];
const BOSS_A_TAUNTS = {
  start: ["Я — первая буква алфавита. Попробуй поймай!", "Ку-ку! Кто тут хочет тему?"],
  spawn: ["Я тут, я там!", "Поймай меня, если сможешь!", "Ку-ку! 👋", "А вот и я!"],
  hit: ["Ай! Это была моя любимая засечка!", "Ой-ёй-ёй!", "За что?! Я же просто буква!", "Больно... ну, чуть-чуть."],
  gold: ["ЗОЛОТАЯ А?! Так нечестно!", "Это был мой блестящий бок!"],
  decoy: ["Это не я, это {l}! Хи-хи 😆", "Промазал по {l}!", "{l} передаёт привет 👋"],
  miss: ["Мимо! Ха-ха!", "Спасибо, подлечился! +1", "Слишком медленно 🐌"],
  win: ["Ладно-ладно, забирай свою тему!"],
  lose: ["Ха-ха! Я победил! 🏆"]
};

function startBossA() {
  if (bossActive) return;
  bossActive = true;

  const C = BOSS_A_CFG;
  const el = (tag, cls, text) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  };
  const pick = arr => arr[Math.floor(Math.random() * arr.length)];

  const overlay = el("div", "va-boss-overlay boss-a");
  overlay.setAttribute("role", "dialog");
  overlay.setAttribute("aria-label", "Босс A");

  const hud = el("div", "va-boss-hud");
  const title = el("div", "va-boss-title", "БОСС: A");
  const hpWrap = el("div", "va-boss-hp");
  const hpFill = el("div", "va-boss-hp-fill");
  hpWrap.append(hpFill);
  const timerEl = el("div", "va-boss-timer", C.timeSec.toFixed(1) + "с");
  const fleeBtn = el("button", "va-boss-flee", "Сбежать");
  fleeBtn.type = "button";
  hud.append(title, hpWrap, timerEl, fleeBtn);

  const arena = el("div", "va-boss-arena");
  const warning = el("div", "va-boss-warning", "⚠ ВНИМАНИЕ ⚠");
  const stage = el("div", "va-bossa-stage");
  stage.hidden = true;
  const row = el("div", "va-bossa-row");
  const face = el("div", "va-bossa-face");
  face.append(el("span", "", "A"), el("span", "va-bossa-shades", "😎"));
  const bubble = el("div", "va-bossa-bubble", "…");
  bubble.setAttribute("aria-live", "polite");
  row.append(face, bubble);
  const livesEl = el("div", "va-bossa-lives");
  const grid = el("div", "va-bossa-grid");
  const holes = [];
  for (let i = 0; i < 9; i++) {
    const btn = el("button", "va-bossa-hole");
    btn.type = "button";
    btn.setAttribute("aria-label", "Нора " + (i + 1));
    const mole = el("span", "va-bossa-mole");
    mole.setAttribute("aria-hidden", "true");
    btn.append(mole, el("span", "va-bossa-hole-num", String(i + 1)));
    grid.append(btn);
    holes.push({ btn, mole });
  }
  const hint = el("div", "va-boss-hint", "Лови букву А! Остальные буквы — ловушки. Клавиши 1–9 тоже работают.");
  hint.hidden = true;
  stage.append(row, livesEl, grid);
  arena.append(warning, stage, hint);
  overlay.append(hud, arena);
  document.body.append(overlay);

  let hp = C.hp, lives = C.lives, playing = false, finished = false;
  let spawnTimer = null, tickTimer = null, endAt = 0, lastHole = -1;
  const moles = new Array(9).fill(null);
  const timeouts = [];
  const later = (fn, ms) => { const t = setTimeout(fn, ms); timeouts.push(t); return t; };

  const renderHp = () => { hpFill.style.width = Math.max(0, hp / C.hp * 100) + "%"; };
  const renderLives = () => {
    livesEl.textContent = "❤️".repeat(lives) + "🖤".repeat(C.lives - lives);
    livesEl.setAttribute("aria-label", "Жизней: " + lives);
  };
  renderHp(); renderLives();

  function say(text) {
    bubble.textContent = text;
    bubble.classList.remove("pop"); void bubble.offsetWidth; bubble.classList.add("pop");
  }
  function ouch() {
    face.classList.remove("ouch"); void face.offsetWidth; face.classList.add("ouch");
  }

  function clearMoles() {
    moles.forEach((m, i) => {
      if (m) clearTimeout(m.timer);
      moles[i] = null;
      holes[i].mole.classList.remove("up", "hit");
    });
  }
  function cleanup() {
    clearTimeout(spawnTimer); clearInterval(tickTimer);
    timeouts.forEach(clearTimeout);
    clearMoles();
    document.removeEventListener("keydown", onKey, true);
    bossActive = false;
  }
  function close() {
    cleanup();
    overlay.classList.add("hide");
    setTimeout(() => overlay.remove(), 400);
  }
  function onKey(e) {
    if (e.key === "Escape") { e.stopPropagation(); close(); return; }
    if (/^[1-9]$/.test(e.key) && playing && !e.repeat) {
      e.preventDefault(); e.stopPropagation();
      hit(Number(e.key) - 1);
    }
  }
  document.addEventListener("keydown", onKey, true);
  fleeBtn.addEventListener("click", close);

  function holeCenter(i) {
    const r = holes[i].btn.getBoundingClientRect(), a = arena.getBoundingClientRect();
    return { x: r.left - a.left + r.width / 2, y: r.top - a.top + r.height / 2 };
  }
  function floatText(i, text) {
    const { x, y } = holeCenter(i);
    const f = el("span", "va-boss-dmg", text);
    f.style.left = x + "px"; f.style.top = y + "px";
    arena.append(f);
    setTimeout(() => f.remove(), 700);
  }
  function sparks(i, n, color) {
    const { x, y } = holeCenter(i);
    for (let k = 0; k < n; k++) {
      const s = el("span", "va-boss-spark");
      s.style.left = x + "px"; s.style.top = y + "px";
      if (color) s.style.background = color;
      const ang = Math.random() * Math.PI * 2, dist = 50 + Math.random() * 130;
      s.style.setProperty("--dx", Math.cos(ang) * dist + "px");
      s.style.setProperty("--dy", Math.sin(ang) * dist + "px");
      arena.append(s);
      setTimeout(() => s.remove(), 900);
    }
  }

  function showResult(win, reason) {
    const panel = el("div", "va-boss-result" + (win ? " win" : " lose"));
    panel.append(el("div", "va-boss-result-title", win ? "ПОБЕДА!" : "БОСС A ПОБЕДИЛ"));
    panel.append(el("div", "va-boss-result-text", win
      ? "Ты разблокировал эксклюзивную тему «Вечеринка» 🪩 — она уже включена. Тапай по экрану, жми на диско-шар и смотри, что будет!"
      : reason));
    const btns = el("div", "va-boss-result-row");
    if (!win) {
      const again = el("button", "va-boss-btn", "Ещё раз");
      again.type = "button";
      again.addEventListener("click", () => { close(); setTimeout(startBossA, 450); });
      btns.append(again);
    }
    const ok = el("button", "va-boss-btn" + (win ? "" : " ghost"), win ? "Круто!" : "Закрыть");
    ok.type = "button";
    ok.addEventListener("click", close);
    btns.append(ok);
    panel.append(btns);
    arena.append(panel);
    ok.focus();
  }

  function finish(win, reason) {
    if (finished) return;
    finished = true; playing = false;
    clearTimeout(spawnTimer); clearInterval(tickTimer);
    clearMoles();
    hint.hidden = true;
    holes.forEach(h => { h.btn.disabled = true; });
    if (win) {
      hp = 0; renderHp();
      say(pick(BOSS_A_TAUNTS.win));
      face.classList.add("dead");
      for (let k = 0; k < 4; k++) later(() => sparks(4, 14, k % 2 ? "#22d3ee" : "#f472b6"), k * 220);
      try { localStorage.setItem(PARTY_KEY, "1"); } catch {}
      applyTheme("party");
      later(() => { stage.hidden = true; showResult(true); }, 1300);
      later(() => { try { showToast("Тема «Вечеринка» разблокирована", "Включить или сменить её можно в настройках"); } catch {} }, 1500);
    } else {
      say(pick(BOSS_A_TAUNTS.lose));
      face.classList.add("laugh");
      later(() => showResult(false, reason), 900);
    }
  }

  function hit(i) {
    if (!playing) return;
    const m = moles[i];
    if (!m) return;
    clearTimeout(m.timer);
    moles[i] = null;
    const mole = holes[i].mole;
    mole.classList.add("hit");
    later(() => { if (!moles[i]) mole.classList.remove("up", "hit"); }, 220);
    if (m.type === "decoy") {
      lives -= 1; renderLives();
      floatText(i, "💔");
      grid.classList.remove("shake"); void grid.offsetWidth; grid.classList.add("shake");
      say(pick(BOSS_A_TAUNTS.decoy).replace("{l}", m.letter));
      if (lives <= 0) finish(false, "Ты слишком часто тыкал не в ту букву. Ищи именно А!");
      return;
    }
    const dmg = m.type === "gold" ? 3 : 1;
    hp = Math.max(0, hp - dmg); renderHp();
    floatText(i, "-" + dmg);
    sparks(i, m.type === "gold" ? 14 : 5, m.type === "gold" ? "#fbbf24" : "#f472b6");
    ouch();
    say(pick(m.type === "gold" ? BOSS_A_TAUNTS.gold : BOSS_A_TAUNTS.hit));
    if (hp <= 0) finish(true);
  }

  holes.forEach((h, i) => {
    h.btn.addEventListener("pointerdown", e => { if (!playing) return; e.preventDefault(); hit(i); });
    h.btn.addEventListener("keydown", e => {
      if ((e.key === "Enter" || e.key === " ") && !e.repeat) { e.preventDefault(); hit(i); }
    });
  });

  function spawn() {
    if (!playing) return;
    const progress = 1 - hp / C.hp;                 // 0 → 1 по мере потери здоровья
    const interval = 900 - progress * 380;
    const stay = 1250 - progress * 500;
    const maxLive = progress > 0.5 ? 2 : 1;
    const live = moles.filter(Boolean).length;
    if (live < maxLive) {
      const free = [];
      for (let i = 0; i < 9; i++) if (!moles[i] && i !== lastHole) free.push(i);
      const i = pick(free);
      lastHole = i;
      const r = Math.random();
      const type = r < C.goldenChance ? "gold" : r < C.goldenChance + C.decoyChance ? "decoy" : "a";
      const letter = type === "decoy" ? pick(BOSS_A_DECOYS) : "A";
      const mole = holes[i].mole;
      mole.className = "va-bossa-mole " + type;
      mole.textContent = letter;
      requestAnimationFrame(() => mole.classList.add("up"));
      const lifetime = type === "gold" ? stay * 0.75 : stay;
      const timer = setTimeout(() => {
        if (moles[i] !== rec) return;
        moles[i] = null;
        mole.classList.remove("up");
        if (type !== "decoy") {                      // убежавшая А лечит босса
          hp = Math.min(C.hp, hp + 1); renderHp();
          say(pick(BOSS_A_TAUNTS.miss));
        }
      }, lifetime);
      const rec = { type, letter, timer };
      moles[i] = rec;
      if (Math.random() < 0.25) say(pick(BOSS_A_TAUNTS.spawn));
    }
    spawnTimer = setTimeout(spawn, interval);
  }

  // сценарий: предупреждение → появление босса → игра
  later(() => {
    warning.classList.add("out");
    stage.hidden = false;
    stage.classList.add("enter");
    hint.hidden = false;
    say(pick(BOSS_A_TAUNTS.start));
  }, 1500);
  later(() => {
    playing = true;
    endAt = Date.now() + C.timeSec * 1000;
    tickTimer = setInterval(() => {
      const left = Math.max(0, endAt - Date.now());
      timerEl.textContent = (left / 1000).toFixed(1) + "с";
      timerEl.classList.toggle("low", left < 5000);
      if (left <= 0) finish(false, "Время вышло, а босс A всё ещё в строю. Лови быстрее — особенно золотую А!");
    }, 100);
    spawn();
  }, 2400);
  later(() => hint.classList.add("fade"), 8000);
}

(function initBossCombo() {
  const COMBOS = [
    { seq: BOSS_COMBO, run: () => startBossFight() },
    { seq: BOSS_A_COMBO, run: () => startBossA() }
  ];
  const maxLen = Math.max(...COMBOS.map(c => c.seq.length));
  let buf = [], resetTimer = null;
  const push = key => {
    if (bossActive) return;
    clearTimeout(resetTimer);
    buf.push(key);
    if (buf.length > maxLen) buf.shift();
    for (const c of COMBOS) {
      const n = c.seq.length;
      if (buf.length >= n && c.seq.every((k, idx) => buf[buf.length - n + idx] === k)) {
        buf = [];
        c.run();
        return;
      }
    }
    resetTimer = setTimeout(() => { buf = []; }, 2500);
  };
  document.addEventListener("keydown", e => {
    if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
    const t = e.target;
    if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.tagName === "SELECT" || t.isContentEditable)) return;
    if (e.key.startsWith("Arrow")) push(e.key);
  });

  // свайпы на телефоне
  let sx = 0, sy = 0;
  document.addEventListener("touchstart", e => {
    if (e.touches.length !== 1) return;
    sx = e.touches[0].clientX; sy = e.touches[0].clientY;
  }, { passive: true });
  document.addEventListener("touchend", e => {
    const t = e.changedTouches[0];
    if (!t) return;
    const dx = t.clientX - sx, dy = t.clientY - sy;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 70) return;
    if (Math.abs(dy) > Math.abs(dx) * 1.5) push(dy < 0 ? "ArrowUp" : "ArrowDown");
    else if (Math.abs(dx) > Math.abs(dy) * 1.5) push(dx > 0 ? "ArrowRight" : "ArrowLeft");
  }, { passive: true });
})();

// ======================================
// МОДАЛЬНЫЕ
// ======================================

function openModal(title, content, buttons = []) {
  const previousFocus = document.activeElement;
  const overlay = makeElement("div", "va-modal-overlay");
  const modal = makeElement("div", "va-modal");
  modal.setAttribute("role", "dialog");
  modal.setAttribute("aria-modal", "true");
  const header = makeElement("div", "va-modal-header");
  header.append(makeElement("h2", "", title));
  const closeModal = () => {
    document.removeEventListener("keydown", onKey);
    overlay.remove();
    if (previousFocus && previousFocus.isConnected) previousFocus.focus?.();
  };
  const onKey = e => { if (e.key === "Escape") closeModal(); };
  const close = makeButton("", "va-modal-close", closeModal);
  close.setAttribute("aria-label", "Закрыть");
  close.append(icon("close"));
  header.append(close);
  const body = makeElement("div", "va-modal-body");
  body.append(content);
  const footer = makeElement("div", "va-modal-footer");
  buttons.forEach(b => footer.append(makeButton(b.text, b.className || "va-secondary-btn", () => b.callback(overlay))));
  modal.append(header, body);
  if (buttons.length) modal.append(footer);
  overlay.append(modal);
  overlay.addEventListener("click", e => { if (e.target === overlay) closeModal(); });
  // если оверлей удалили снаружи (b.callback(overlay) → overlay.remove()), слушатель тоже снимется
  new MutationObserver((_, obs) => { if (!overlay.isConnected) { document.removeEventListener("keydown", onKey); obs.disconnect(); } })
    .observe(document.body, { childList: true });
  document.addEventListener("keydown", onKey);
  document.body.append(overlay);
  close.focus?.();
  return { overlay, body, modal, close: closeModal };
}

// ======================================
// ФАЙЛЫ
// ======================================

function chooseImage() {
  return new Promise(resolve => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = "image/*";
    input.style.display = "none";
    document.body.append(input);
    input.addEventListener("change", () => {
      const file = input.files?.[0] || null;
      input.remove();
      resolve(file);
    }, { once: true });
    input.click();
  });
}

function chooseChatMedia() {
  return new Promise(resolve => {
    const input = document.createElement("input");
    input.type = "file";
    input.multiple = true;
    input.accept = "*/*";
    input.style.display = "none";
    document.body.append(input);
    input.addEventListener("change", () => {
      const files = input.files ? Array.from(input.files) : [];
      input.remove();
      resolve(files);
    }, { once: true });
    input.click();
  });
}

async function uploadImage(file, folder) {
  if (!file) return null;
  if (!file.type.startsWith("image/") || /svg/i.test(file.type)) throw new Error("Можно загружать только изображения (JPG, PNG, WebP, GIF).");
  if (file.size > 5 * 1024 * 1024) throw new Error("Изображение должно быть не больше 5 МБ.");
  const ext = (file.name.split(".").pop() || "jpg").toLowerCase().replace(/[^a-z0-9]/g, "") || "jpg";
  const path = `${folder}/${crypto.randomUUID()}.${ext}`;
  const { error } = await db.storage.from("chat-media").upload(path, file, { cacheControl: "3600", upsert: false, contentType: file.type });
  if (error) throw error;
  return path;
}

// в uploadChatMedia
const ALLOWED_EXT = {
  image: ["jpg", "jpeg", "png", "gif", "webp", "heic", "heif", "avif"],
  video: ["mp4", "webm", "mov", "m4v", "ogv"],
  audio: ["webm", "ogg", "oga", "opus", "mp3", "m4a", "aac", "wav", "flac", "weba", "mp4"]
};

async function uploadChatMedia(file, folder) {
  if (!file) return null;
  const isImage = file.type.startsWith("image/") && !/svg/i.test(file.type);
  const isVideo = file.type.startsWith("video/");
  const isAudio = file.type.startsWith("audio/");
  const kind = isImage ? "image" : isVideo ? "video" : isAudio ? "audio" : "file";
  const maxSize = isVideo ? 50 * 1024 * 1024 : isAudio ? 15 * 1024 * 1024 : isImage ? 10 * 1024 * 1024 : 25 * 1024 * 1024;
  if (file.size > maxSize) throw new Error(isVideo ? "Видео не больше 50 МБ." : isAudio ? "Аудио не больше 15 МБ." : isImage ? "Изображение не больше 10 МБ." : "Файл не больше 25 МБ.");

  const fallbackExt = isVideo ? "mp4" : isAudio ? "webm" : isImage ? "jpg" : "bin";
  let ext = (file.name.split(".").pop() || fallbackExt).toLowerCase().replace(/[^a-z0-9]/g, "");
  const allowed = kind === "file" ? /^[a-z0-9]{1,10}$/.test(ext) : (ALLOWED_EXT[kind] || []).includes(ext);
  if (!allowed) ext = fallbackExt;

  // Сохраняем исходное имя в пути: оно понадобится для красивой карточки файла в сообщении.
  let originalName = (file.name || `file.${ext}`).normalize("NFKC");
  if (!/\.[a-z0-9]{1,10}$/i.test(originalName)) originalName += `.${ext}`;
  const safeName = originalName.replace(/[^\p{L}\p{N}._() -]/gu, "_").replace(/\s+/g, "_").slice(0, 90);
  const contentType = isAudio ? "application/octet-stream" : (file.type || "application/octet-stream");
  const prefix = isAudio ? "audio-" : "";
  const path = `${folder}/${prefix}${crypto.randomUUID()}_${safeName}`;
  const { error } = await db.storage.from("chat-media").upload(path, file, { cacheControl: "3600", upsert: false, contentType });
  if (error) throw error;
  return path;
}

function isAudioMedia(path) {
  const name = (path || "").split("/").pop() || "";
  if (/^audio-/i.test(name)) return true; // префикс ставит uploadChatMedia для любых аудио
  return /\.(ogg|oga|opus|mp3|m4a|aac|wav|flac|weba)$/i.test(name);
}
// Определяем реальный формат по первым байтам — сервер отдаёт аудио как octet-stream,
// а Safari/iOS с таким типом не играет.
function sniffAudioMime(buf, path) {
  const b = new Uint8Array(buf.slice(0, 12));
  const s = String.fromCharCode(...b);
  if (b[0] === 0x1A && b[1] === 0x45 && b[2] === 0xDF && b[3] === 0xA3) return "audio/webm";
  if (s.startsWith("OggS")) return "audio/ogg";
  if (s.startsWith("RIFF")) return "audio/wav";
  if (s.slice(4, 8) === "ftyp") return "audio/mp4";
  if (s.startsWith("fLaC")) return "audio/flac";
  if (s.startsWith("ID3") || (b[0] === 0xFF && (b[1] & 0xE0) === 0xE0)) return "audio/mpeg";
  const ext = ((path || "").split(".").pop() || "").toLowerCase();
  return { webm: "audio/webm", weba: "audio/webm", ogg: "audio/ogg", oga: "audio/ogg", opus: "audio/ogg", mp3: "audio/mpeg",
           m4a: "audio/mp4", mp4: "audio/mp4", aac: "audio/aac", wav: "audio/wav", flac: "audio/flac" }[ext] || "audio/webm";
}
function isVideoMedia(path) {
  return /\.(mp4|webm|mov|m4v|ogv)$/i.test(path || "") && !isAudioMedia(path);
}
function isImageMedia(path) {
  return /\.(png|jpe?g|gif|webp|avif|bmp|heic|heif)$/i.test(path || "");
}
function getStoredFileName(path) {
  const base = (path || "").split("/").pop() || "Вложение";
  // Новые загрузки имеют вид UUID_исходное-имя; старые — UUID.ext.
  const underscore = base.indexOf("_");
  return underscore >= 0 ? base.slice(underscore + 1) : base.replace(/^[0-9a-f-]{20,}_?/i, "") || base;
}
function getFileExtension(path) {
  return ((getStoredFileName(path).split(".").pop() || "").toLowerCase());
}

const imageUrlCache = new Map();
const IMAGE_URL_CACHE_MS = 50 * 60 * 1000;
async function getImageUrl(path) {
  if (!path) return null;
  const cached = imageUrlCache.get(path);
  if (cached && cached.expiresAt > Date.now()) return cached.promise;
  imageUrlCache.delete(path);
  const promise = db.storage.from("chat-media").createSignedUrl(path, 3600)
    .then(({ data, error }) => { if (error) throw error; return data?.signedUrl || null; })
    .catch(error => { console.warn("Image URL error:", error.message); imageUrlCache.delete(path); return null; });
  imageUrlCache.set(path, { promise, expiresAt: Date.now() + IMAGE_URL_CACHE_MS });
  return promise;
}

async function makeAvatar(profile, sizeClass = "") {
  const avatar = makeElement("span", "avatar" + (sizeClass ? " " + sizeClass : ""));
  const name = profile?.username || "?";
  avatar.style.setProperty("--hue", avatarHue(name));
  if (profile?.avatar_path) {
    const url = await getImageUrl(profile.avatar_path);
    if (url) {
      const img = makeElement("img");
      img.src = url;
      img.alt = "Аватар " + name;
      img.loading = "lazy";
      img.decoding = "async";
      avatar.append(img);
      return avatar;
    }
  }
  avatar.textContent = initials(name);
  return avatar;
}

async function changeAvatar() {
  try {
    const file = await chooseImage();
    if (!file) return;
    const path = await uploadImage(file, `avatars/${currentUser.id}`);
    const { error } = await db.from("profiles").update({ avatar_path: path }).eq("id", currentUser.id);
    if (error) throw error;
    currentProfile.avatar_path = path;
    await showMessenger();
  } catch (error) {
    showMessage("Не удалось изменить аватарку: " + readableError(error), "error");
  }
}

// ======================================
// ВИДЕОПЛЕЕР
// ======================================

const VIDEO_SPEEDS = [0.5, 0.75, 1, 1.25, 1.5, 2];

function createVideoPlayer(url, label = "Видео") {
  const wrapper = makeElement("div", "va-player");
  wrapper.tabIndex = 0;

  const video = document.createElement("video");
  video.src = url;
  video.playsInline = true;
  video.preload = "metadata";
  video.setAttribute("aria-label", label);
  wrapper.append(video);

  const loading = makeElement("div", "vplayer-loading hidden");
  loading.innerHTML = '<div class="vplayer-spinner"></div>';
  wrapper.append(loading);

  const seekLeft = makeElement("div", "vplayer-seek-indicator left");
  seekLeft.innerHTML = "« 10";
  const seekRight = makeElement("div", "vplayer-seek-indicator right");
  seekRight.innerHTML = "10 »";
  wrapper.append(seekLeft, seekRight);

  const bigPlay = makeElement("button", "vplayer-big-play");
  bigPlay.type = "button";
  bigPlay.innerHTML = ICONS.playBig;
  bigPlay.setAttribute("aria-label", "Воспроизвести");
  wrapper.append(bigPlay);

  const controls = makeElement("div", "vplayer-controls");
  const progress = makeElement("div", "vplayer-progress");
  const progressBuffer = makeElement("div", "vplayer-progress-buffer");
  const progressFilled = makeElement("div", "vplayer-progress-filled");
  const progressKnob = makeElement("div", "vplayer-progress-knob");
  progress.append(progressBuffer, progressFilled, progressKnob);
  controls.append(progress);

  const bottom = makeElement("div", "vplayer-bottom");
  const playBtn = makeElement("button", "vplayer-btn");
  playBtn.type = "button";
  playBtn.innerHTML = ICONS.play;
  playBtn.setAttribute("aria-label", "Воспроизвести / пауза");

  const timeEl = makeElement("span", "vplayer-time", "0:00 / 0:00");
  const spacer = makeElement("div", "vplayer-spacer");

  let muteBtn = null;
  if (!isPhoneDevice()) {
    muteBtn = makeElement("button", "vplayer-btn");
    muteBtn.type = "button";
    muteBtn.innerHTML = ICONS.volume;
    muteBtn.title = "Звук";
    muteBtn.addEventListener("click", e => {
      e.stopPropagation();
      video.muted = !video.muted;
      muteBtn.innerHTML = video.muted ? ICONS.muted : ICONS.volume;
    });
  }

  const speedBtn = makeElement("button", "vplayer-btn vplayer-speed", "1×");
  speedBtn.type = "button";
  speedBtn.title = "Скорость";

  const speedMenu = makeElement("div", "vplayer-speed-menu hidden");
  VIDEO_SPEEDS.forEach(s => {
    const item = makeButton(`${s}×`, "vplayer-speed-item" + (s === 1 ? " active" : ""), () => {
      video.playbackRate = s;
      speedBtn.textContent = `${s}×`;
      speedMenu.querySelectorAll(".vplayer-speed-item").forEach(el => el.classList.remove("active"));
      item.classList.add("active");
      speedMenu.classList.add("hidden");
    });
    speedMenu.append(item);
  });
  speedBtn.addEventListener("click", e => {
    e.stopPropagation();
    if (speedMenu.classList.contains("hidden")) {
      speedMenu.classList.remove("hidden");
      const closeHandler = ev => {
        if (!speedMenu.contains(ev.target) && !speedBtn.contains(ev.target)) {
          speedMenu.classList.add("hidden");
          document.removeEventListener("click", closeHandler);
        }
      };
      setTimeout(() => document.addEventListener("click", closeHandler), 0);
    } else speedMenu.classList.add("hidden");
  });

  const downloadBtn = makeElement("button", "vplayer-btn");
  downloadBtn.type = "button";
  downloadBtn.title = "Скачать";
  downloadBtn.innerHTML = ICONS.download;
  downloadBtn.addEventListener("click", async e => {
    e.stopPropagation();
    downloadBtn.disabled = true;
    try {
      const resp = await fetch(url);
      const blob = await resp.blob();
      const blobUrl = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = blobUrl;
      a.download = "video." + (blob.type.includes("webm") ? "webm" : "mp4");
      document.body.append(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(blobUrl), 1500);
    } catch (err) { window.open(url, "_blank", "noopener"); }
    finally { downloadBtn.disabled = false; }
  });

  let pipBtn = null;
  if (document.pictureInPictureEnabled) {
    pipBtn = makeElement("button", "vplayer-btn");
    pipBtn.type = "button";
    pipBtn.title = "Картинка в картинке";
    pipBtn.innerHTML = ICONS.pip;
    pipBtn.addEventListener("click", async e => {
      e.stopPropagation();
      try {
        if (document.pictureInPictureElement) await document.exitPictureInPicture();
        else await video.requestPictureInPicture();
      } catch (_) {}
    });
  }

  const fsBtn = makeElement("button", "vplayer-btn");
  fsBtn.type = "button";
  fsBtn.title = "Полный экран";
  fsBtn.innerHTML = ICONS.fullscreen;

  bottom.append(playBtn, timeEl, spacer);
  if (muteBtn) bottom.append(muteBtn);
  bottom.append(speedBtn, speedMenu, downloadBtn);
  if (pipBtn) bottom.append(pipBtn);
  bottom.append(fsBtn);
  controls.append(bottom);
  wrapper.append(controls);

  let hideTimer = null;

  function showControls() {
    wrapper.classList.add("controls-visible");
    if (hideTimer) clearTimeout(hideTimer);
    if (!video.paused) hideTimer = setTimeout(() => wrapper.classList.remove("controls-visible"), 3000);
  }

  function updateTime() {
    timeEl.textContent = `${formatVideoTime(video.currentTime)} / ${formatVideoTime(video.duration)}`;
    const pct = video.duration ? (video.currentTime / video.duration) * 100 : 0;
    progressFilled.style.width = pct + "%";
    progressKnob.style.left = pct + "%";
    if (video.buffered.length) {
      const buffEnd = video.buffered.end(video.buffered.length - 1);
      const bPct = video.duration ? (buffEnd / video.duration) * 100 : 0;
      progressBuffer.style.width = bPct + "%";
    }
  }

  video.addEventListener("loadedmetadata", updateTime);
  video.addEventListener("timeupdate", updateTime);
  video.addEventListener("progress", updateTime);
  video.addEventListener("play", () => {
    playBtn.innerHTML = ICONS.pause;
    bigPlay.classList.add("hidden");
    wrapper.classList.add("is-playing");
    showControls();
  });
  video.addEventListener("pause", () => {
    playBtn.innerHTML = ICONS.play;
    if (video.currentTime === 0 || video.ended) bigPlay.classList.remove("hidden");
    wrapper.classList.remove("is-playing");
    wrapper.classList.add("controls-visible");
    if (hideTimer) clearTimeout(hideTimer);
  });
  video.addEventListener("ended", () => {
    bigPlay.classList.remove("hidden");
    playBtn.innerHTML = ICONS.play;
    wrapper.classList.add("controls-visible");
  });
  video.addEventListener("waiting", () => loading.classList.remove("hidden"));
  video.addEventListener("canplay", () => loading.classList.add("hidden"));
  video.addEventListener("playing", () => loading.classList.add("hidden"));

  function togglePlay() {
    if (video.paused) video.play().catch(err => console.warn("play error", err));
    else video.pause();
  }

  function flashSeek(direction) {
    const el = direction === "left" ? seekLeft : seekRight;
    el.classList.add("show");
    setTimeout(() => el.classList.remove("show"), 500);
  }
  function seekBy(delta) {
    if (!video.duration) return;
    video.currentTime = Math.max(0, Math.min(video.duration, video.currentTime + delta));
    updateTime();
  }

  let tapTimer = null;
  video.addEventListener("click", e => {
    const rect = video.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const third = rect.width / 3;
    if (tapTimer) {
      clearTimeout(tapTimer); tapTimer = null;
      if (x < third) { seekBy(-10); flashSeek("left"); }
      else if (x > third * 2) { seekBy(10); flashSeek("right"); }
      else togglePlay();
    } else {
      tapTimer = setTimeout(() => { tapTimer = null; togglePlay(); }, 240);
    }
  });

  playBtn.addEventListener("click", e => { e.stopPropagation(); togglePlay(); });
  bigPlay.addEventListener("click", e => { e.stopPropagation(); togglePlay(); });
  controls.addEventListener("click", e => e.stopPropagation());

  let isDragging = false;
  function seekTo(clientX) {
    const rect = progress.getBoundingClientRect();
    const x = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    if (video.duration) video.currentTime = x * video.duration;
    updateTime();
  }
  progress.addEventListener("pointerdown", e => {
    isDragging = true; progress.setPointerCapture(e.pointerId); seekTo(e.clientX); e.stopPropagation();
  });
  progress.addEventListener("pointermove", e => { if (isDragging) seekTo(e.clientX); });
  progress.addEventListener("pointerup", e => {
    isDragging = false;
    try { progress.releasePointerCapture(e.pointerId); } catch (_) {}
  });
  progress.addEventListener("pointercancel", () => { isDragging = false; });

  function requestFs() {
    if (wrapper.requestFullscreen) {
      wrapper.requestFullscreen().catch(() => {
        if (video.webkitEnterFullscreen) video.webkitEnterFullscreen();
      });
    } else if (video.webkitEnterFullscreen) video.webkitEnterFullscreen();
    else if (video.requestFullscreen) video.requestFullscreen();
  }
  fsBtn.addEventListener("click", e => {
    e.stopPropagation();
    if (document.fullscreenElement === wrapper) document.exitFullscreen?.();
    else requestFs();
  });
  document.addEventListener("fullscreenchange", () => {
    const isFs = document.fullscreenElement === wrapper;
    wrapper.classList.toggle("is-fullscreen", isFs);
    fsBtn.innerHTML = isFs ? ICONS.exitFs : ICONS.fullscreen;
  });

  wrapper.addEventListener("keydown", e => {
    if (["INPUT", "TEXTAREA"].includes(document.activeElement?.tagName)) return;
    switch (e.key) {
      case " ": case "k": case "K": e.preventDefault(); togglePlay(); break;
      case "ArrowLeft": e.preventDefault(); seekBy(-5); flashSeek("left"); break;
      case "ArrowRight": e.preventDefault(); seekBy(5); flashSeek("right"); break;
      case "f": case "F":
        e.preventDefault();
        if (document.fullscreenElement === wrapper) document.exitFullscreen?.();
        else requestFs();
        break;
      case "m": case "M":
        e.preventDefault();
        video.muted = !video.muted;
        if (muteBtn) muteBtn.innerHTML = video.muted ? ICONS.muted : ICONS.volume;
        break;
    }
  });

  wrapper.addEventListener("mouseenter", showControls);
  wrapper.addEventListener("mousemove", showControls);
  wrapper.addEventListener("touchstart", showControls, { passive: true });

  return wrapper;
}

// ======================================
// АВТОРИЗАЦИЯ
// ======================================

authForm.addEventListener("submit", async event => {
  event.preventDefault();
  showMessage("");
  setBusy(true);
  const name = username.value.trim();
  const pass = password.value;
  const selectedRole = role.value;
  const group = className.value.trim();
  const groupPass = classPassword.value;

  let accountCreated = false;      // signUp прошёл — в базе уже есть аккаунт
  let registrationDone = false;    // профиль и класс готовы — откатывать больше нельзя
  try {
    let authData;
    if (mode === "register") {
      const result = await db.auth.signUp({ email: usernameEmail(name), password: pass });
      if (result.error) throw result.error;
      authData = result.data;
      accountCreated = !!authData.user;
      if (!authData.session || !authData.user) throw new Error("Аккаунт создан, но вход ещё не выполнен.");
      const { error } = await db.rpc("setup_profile", {
        p_username: name, p_role: selectedRole,
        p_teacher_code: selectedRole === "teacher" ? teacherCode.value : ""
      });
      if (error) throw error;
      currentProfile = { id: authData.user.id, username: name, role: selectedRole, avatar_path: null, nickname_color: "emerald", nickname_effect: "none" };
    } else {
      const result = await db.auth.signInWithPassword({ email: usernameEmail(name), password: pass });
      if (result.error) throw result.error;
      authData = result.data;
      const { data: profile, error } = await db.from("profiles").select("id, username, role, avatar_path, nickname_color, nickname_effect").eq("id", authData.user.id).single();
      if (error) throw error;
      if (profile.role !== selectedRole) {
        await db.auth.signOut();
        throw new Error("Выбрана неверная роль для этого аккаунта.");
      }
      currentProfile = profile;
    }
    let classId;
    if (mode === "register" && selectedRole === "teacher") {
      const { data, error } = await db.rpc("create_class", { p_name: group, p_password: groupPass });
      if (error) throw error;
      classId = data;
    } else {
      const { data, error } = await db.rpc("join_class", { p_name: group, p_password: groupPass });
      if (error) throw error;
      classId = data;
    }
    registrationDone = true;
    currentUser = authData.user;
    currentClass = { id: classId, name: group };
    localStorage.setItem("vachat_class_id", classId);
    await showMessenger();
  } catch (error) {
    let text = readableError(error);
    if (mode === "register" && accountCreated && !registrationDone) {
      // регистрация не дошла до конца — стираем всё, что успело создаться
      let removed = false;
      try {
        const { error: delError } = await db.rpc("delete_my_account");
        removed = !delError;
        if (delError) console.warn("Откат регистрации не удался:", delError);
      } catch (e) { console.warn("Откат регистрации не удался:", e); }
      try { await db.auth.signOut(); } catch (_) {}
      currentUser = null; currentProfile = null; currentClass = null;
      localStorage.removeItem("vachat_class_id");
      text += removed ? " Аккаунт не создан." : " Аккаунт мог остаться недозавершённым — попробуй позже или напиши админу.";
    }
    showMessage(text, "error");
  } finally {
    setBusy(false);
  }
});

// ======================================
// ПАСХАЛКА
// ======================================

function triggerEasterEgg() {
  const overlay = makeElement("div", "va-easter-overlay");
  const content = makeElement("div", "va-easter-content");
  const glow = makeElement("div", "va-easter-glow");
  const particles = makeElement("div", "va-easter-particles");
  for (let i = 0; i < 40; i++) {
    const p = makeElement("span", "va-easter-particle");
    p.style.setProperty("--angle", (Math.random() * 360) + "deg");
    p.style.setProperty("--distance", (160 + Math.random() * 260) + "px");
    p.style.setProperty("--delay", (Math.random() * 0.6) + "s");
    p.style.setProperty("--size", (3 + Math.random() * 5) + "px");
    particles.append(p);
  }
  const letterV = makeElement("div", "va-easter-letter va-easter-v", "V");
  const letterA = makeElement("div", "va-easter-letter va-easter-a", "A");
  content.append(glow, particles, letterV, letterA);
  overlay.append(content);
  document.body.append(overlay);
  function close() { overlay.classList.add("hide"); setTimeout(() => overlay.remove(), 600); }
  overlay.addEventListener("click", close);
  setTimeout(close, 4200);
}

// ======================================
// МЕССЕНДЖЕР
// ======================================


// Ники с пользовательским оформлением и отдельным стилем администратора.
const NICK_COLORS = new Set(["emerald", "cyan", "pink", "gold", "violet", "rainbow"]);
const NICK_EFFECTS = new Set(["none", "glow", "pulse", "shimmer"]);
function decorateNickname(element, profile) {
  if (!element || !profile) return element;
  element.classList.add("va-nickname");
  element.classList.remove("nick-emerald","nick-cyan","nick-pink","nick-gold","nick-violet","nick-rainbow","nick-glow","nick-pulse","nick-shimmer","nick-admin-legend");
  if (profile.isAdmin) {
    element.classList.add("nick-admin-legend");
    element.textContent = "👑 " + (profile.username || "Администратор");
    element.title = "Администратор VA Chat";
    return element;
  }
  const color = NICK_COLORS.has(profile.nickname_color) ? profile.nickname_color : "emerald";
  const effect = NICK_EFFECTS.has(profile.nickname_effect) ? profile.nickname_effect : "none";
  element.classList.add("nick-" + color);
  if (effect !== "none") element.classList.add("nick-" + effect);
  element.textContent = profile.username || "Участник";
  return element;
}
function applyGlobalChatShake() {
  const target = document.querySelector(".messenger") || document.getElementById("app");
  if (!target) return;
  target.classList.remove("va-admin-shake");
  void target.offsetWidth;
  target.classList.add("va-admin-shake");
  setTimeout(() => target.classList.remove("va-admin-shake"), 950);
}

async function showMessenger() {
  if (presenceRefreshTimer) { clearInterval(presenceRefreshTimer); presenceRefreshTimer = null; }
  if (membershipTimer) { clearInterval(membershipTimer); membershipTimer = null; }
  if (realtimeChannel) { await db.removeChannel(realtimeChannel); realtimeChannel = null; }

  chatRenderState.clear();
  currentRenderedKey = null;
  await loadAdminFlag();

  app.replaceChildren();

  const shell = makeElement("section", "messenger");
  const topbar = makeElement("header", "topbar");
  const brand = makeElement("div", "brand");
  const brandIcon = makeElement("div", "brand-icon");

  window.currentBrandIconElement = brandIcon;
  renderBrandLogo(brandIcon);

  brandIcon.style.cursor = "pointer";
  brandIcon.setAttribute("title", "VA Chat");

  let brandClicks = 0;
  let brandClickTimer = null;
  // Мгновенная реакция на физическое нажатие — до события click.
  brandIcon.addEventListener("pointerdown", () => {
    brandIcon.classList.add("is-pressed");
  });
  const releaseBrandPress = () => brandIcon.classList.remove("is-pressed");
  brandIcon.addEventListener("pointerup", releaseBrandPress);
  brandIcon.addEventListener("pointercancel", releaseBrandPress);
  brandIcon.addEventListener("pointerleave", releaseBrandPress);
  brandIcon.addEventListener("click", () => {
    releaseBrandPress();
    brandClicks++;
    brandIcon.classList.remove("bump");
    void brandIcon.offsetWidth;
    brandIcon.classList.add("bump");
    if (brandClickTimer) clearTimeout(brandClickTimer);
    brandClickTimer = setTimeout(() => { brandClicks = 0; }, 1600);
    if (brandClicks >= 5) {
      brandClicks = 0;
      clearTimeout(brandClickTimer);
      triggerEasterEgg();
    }
  });
  brand.append(brandIcon);

  const brandText = makeElement("div");
  brandText.append(makeElement("h1", "", "VA Chat"), makeElement("p", "", "Школьный мессенджер"));
  brand.append(brandText);

  const identity = makeElement("div", "user-identity");
  const identityNick = makeElement("span", "user-identity-nick");
  decorateNickname(identityNick, currentProfile);
  identity.append(identityNick, document.createTextNode(" · " +
    (currentProfile.role === "teacher" ? "Учитель" : "Ученик") + (currentProfile.isAdmin ? " · АДМИН" : "")));

  let holdTimer = null;
  const triggerWaves = () => {
    const rect = identity.getBoundingClientRect();
    const centerX = rect.left + rect.width / 2;
    const centerY = rect.top + rect.height / 2;

    let count = 0;
    const waveInterval = setInterval(() => {
      const wave = makeElement("div", "va-wave");
      wave.style.left = centerX + "px";
      wave.style.top = centerY + "px";
      wave.style.width = "100px";
      wave.style.height = "100px";
      document.body.append(wave);
      setTimeout(() => wave.remove(), 2000);

      count++;
      if (count > 8) clearInterval(waveInterval);
    }, 150);

    if (navigator.vibrate) navigator.vibrate([50, 50, 50]);
  };
  const startHold = (e) => {
    if (e.type === "touchstart" && e.cancelable) e.preventDefault();
    identity.classList.add("is-pressed");
    if (holdTimer) clearTimeout(holdTimer);
    holdTimer = setTimeout(() => { triggerWaves(); identity.classList.add("waves-active"); holdTimer = null; }, 650);
  };
  const cancelHold = () => {
    identity.classList.remove("is-pressed");
    if (holdTimer) { clearTimeout(holdTimer); holdTimer = null; }
    setTimeout(() => identity.classList.remove("waves-active"), 900);
  };
  identity.addEventListener("mousedown", startHold);
  identity.addEventListener("touchstart", startHold, { passive: false });
  identity.addEventListener("mouseup", cancelHold);
  identity.addEventListener("mouseleave", cancelHold);
  identity.addEventListener("touchend", cancelHold);
  identity.addEventListener("touchcancel", cancelHold);
  identity.addEventListener("contextmenu", (e) => e.preventDefault());

  const callsButton = makeButton("", "secondary-btn calls-open-btn", () => openCallsModal());
  callsButton.append(icon("bell"), document.createTextNode(currentProfile.role === "teacher" ? " Мои вызовы" : " Вызовы"));
  callsButton.setAttribute("aria-label", "Вызовы");

  const settingsBtn = makeButton("", "secondary-btn settings-btn", () => openSettingsModal());
  settingsBtn.append(icon("gear"), document.createTextNode(" Настройки"));
  settingsBtn.setAttribute("aria-label", "Настройки");

  topbar.append(brand, identity, callsButton);
  if (currentProfile.isAdmin) {
    const adminBtn = makeButton("", "secondary-btn admin-btn", () => openAdminPanel());
    adminBtn.append(icon("shield"), document.createTextNode(" Админ"));
    adminBtn.setAttribute("aria-label", "Админ-панель");
    topbar.append(adminBtn);
  }
  topbar.append(settingsBtn);

  const tabs = makeElement("div", "chat-tabs");
  const classTab = makeButton("Классный чат", "chat-tab active", () => switchTab("class"));
  const personalTab = makeButton("Личные сообщения", "chat-tab", () => switchTab("personal"));
  tabs.append(classTab, personalTab);

  const layout = makeElement("div", "chat-layout");
  const sidebar = makeElement("aside", "sidebar");
  const panel = makeElement("section", "chat-panel");
  const heading = makeElement("header", "chat-heading");
  const messages = makeElement("div", "chat-messages");
  const attachmentPreview = makeElement("div", "attachment-preview-wrap hidden");
  messages.setAttribute("aria-live", "polite");

  const status = makeElement("div", "status-line");
  const composer = makeElement("form", "composer");

  const textarea = makeElement("textarea");
  textarea.placeholder = "Напиши сообщение...";
  textarea.maxLength = 2000;
  textarea.setAttribute("aria-label", "Текст сообщения");

  function autoResizeTextarea() {
    textarea.style.height = "40px";
    textarea.style.height = Math.min(140, Math.max(40, textarea.scrollHeight)) + "px";
    textarea.classList.toggle("is-multiline", textarea.scrollHeight > 44);
  }

  function getSendMode() {
    return localStorage.getItem("vachat_send_mode") === "ctrlenter" ? "ctrlenter" : "enter";
  }
  function setSendMode(m) {
    localStorage.setItem("vachat_send_mode", m);
  }

  const attachBtn = makeButton("", "attach-btn", async () => {
    const files = await chooseChatMedia();
    if (files && files.length) {
      // Повторное открытие выбора добавляет файлы, а не заменяет уже выбранные.
      const known = new Set(selectedFiles.map(file => `${file.name}:${file.size}:${file.lastModified}`));
      const added = files.filter(file => {
        const key = `${file.name}:${file.size}:${file.lastModified}`;
        if (known.has(key)) return false;
        known.add(key);
        return true;
      });
      selectedFiles = [...selectedFiles, ...added];
      showAttachmentPreview(selectedFiles);
      status.textContent = `Прикреплено файлов: ${selectedFiles.length}`;
    }
  });
  attachBtn.append(icon("attach"));
  attachBtn.setAttribute("title", "Прикрепить файлы (можно несколько)");

  const voiceBtn = makeElement("button", "voice-rec-btn");
  voiceBtn.type = "button";
  voiceBtn.innerHTML = ICONS.mic;
  voiceBtn.title = "Записать голосовое";
  voiceBtn.setAttribute("aria-label", "Записать голосовое");

  const sendBtn = makeElement("button", "send-btn");
  sendBtn.type = "button";
  sendBtn.append(icon("send"), makeElement("span", "send-text", "Отправить"));
  sendBtn.setAttribute("aria-label", "Отправить сообщение");

  makeButtonCharging(sendBtn, () => {
    if (composer.requestSubmit) composer.requestSubmit();
    else composer.dispatchEvent(new Event("submit", { cancelable: true, bubbles: true }));
  }, 800);

  composer.append(textarea, attachBtn, voiceBtn, sendBtn);
  panel.append(heading, messages, attachmentPreview, composer, status);
  layout.append(sidebar, panel);
  shell.append(topbar, tabs, layout);
  app.append(shell);

  let activeMode = "class";
  let selectedPerson = null;
  let selectedGroup = null;
  let selectedFiles = [];

  const drafts = new Map();
  function chatKey() {
    if (activeMode === "personal") return "private:" + (selectedPerson?.id || "");
    if (activeMode === "group") return "group:" + (selectedGroup?.id || "");
    return "class:" + currentClass.id;
  }
  function saveDraft() {
    const key = chatKey();
    const val = textarea.value;
    if (val && val.trim()) drafts.set(key, val);
    else drafts.delete(key);
  }
  function restoreDraft() {
    const key = chatKey();
    textarea.value = drafts.get(key) || "";
    autoResizeTextarea();
  }

  textarea.addEventListener("input", () => { autoResizeTextarea(); saveDraft(); });
  autoResizeTextarea();

  textarea.addEventListener("keydown", (e) => {
    if (e.key !== "Enter") return;
    if (e.isComposing) return;
    const smode = getSendMode();
    const wantSend = smode === "enter"
      ? (!e.ctrlKey && !e.metaKey && !e.shiftKey)
      : (e.ctrlKey || e.metaKey);
    if (wantSend) {
      e.preventDefault();
      if (composer.requestSubmit) composer.requestSubmit();
      else composer.dispatchEvent(new Event("submit", { cancelable: true, bubbles: true }));
    }
  });

  let classmates = [];
  let customChats = [];
  let presenceRows = [];
  let presencePanel = null;
  let presenceCollapsed = localStorage.getItem("vachat_presence_collapsed") === "1";

  // ------------------------------
  // ГОЛОСОВЫЕ
  // ------------------------------
  let mediaRecorder = null;
  let recChunks = [];
  let recTimer = null;
  let recSeconds = 0;
  const voiceIdleTitle = voiceBtn.title || "Голосовое сообщение";
  voiceBtn.addEventListener("click", async () => {
    if (mediaRecorder && mediaRecorder.state === "recording") {
      mediaRecorder.stop();
      return;
    }
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      status.textContent = "Этот браузер не умеет записывать голосовые.";
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      // Chrome/Firefox пишут webm/ogg, Safari/iOS — только mp4: выбираем то, что реально поддерживается
      const candidates = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg;codecs=opus", "audio/ogg"];
      const mime = candidates.find(t => MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(t)) || "";
      const recorder = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined);
      mediaRecorder = recorder;
      recChunks = [];
      const startedAt = Date.now();
      recorder.ondataavailable = e => { if (e.data && e.data.size) recChunks.push(e.data); };
      recorder.onstop = () => {
        clearInterval(recTimer);
        voiceBtn.classList.remove("recording");
        voiceBtn.title = voiceIdleTitle;
        stream.getTracks().forEach(t => t.stop());
        const baseType = (recorder.mimeType || mime || "audio/webm").split(";")[0];
        const blob = new Blob(recChunks, { type: baseType });
        if (blob.size < 500) return;
        const ext = /mp4|aac/.test(baseType) ? "m4a" : /ogg/.test(baseType) ? "ogg" : "webm";
        const secs = Math.max(1, Math.round((Date.now() - startedAt) / 1000));
        // длительность зашита в имя: у webm из MediaRecorder в метаданных её нет
        const file = new File([blob], `voice-${Date.now()}-${secs}s.${ext}`, { type: baseType });
        selectedFiles = [file];
        showAttachmentPreview(selectedFiles);
        status.textContent = "Голосовое готово — нажми «Отправить».";
      };
      recorder.start();
      voiceBtn.classList.add("recording");
      recSeconds = 0;
      voiceBtn.title = "Идёт запись… Нажми, чтобы остановить";
      recTimer = setInterval(() => { recSeconds++; voiceBtn.title = `Запись ${recSeconds}с — нажми, чтобы остановить`; }, 1000);
    } catch (err) {
      status.textContent = "Нет доступа к микрофону: " + err.message;
    }
  });

  // ------------------------------
  // ПРЕВЬЮ ВЛОЖЕНИЙ
  // ------------------------------
  function showAttachmentPreview(files) {
    attachmentPreview.replaceChildren();
    if (!files || !files.length) { attachmentPreview.classList.add("hidden"); return; }
    files.forEach((file, idx) => {
      const isVideo = file.type.startsWith("video/");
      const isAudio = file.type.startsWith("audio/");
      const item = makeElement("div", "attachment-item");
      const thumb = makeElement("div", "attachment-thumb");
      const url = URL.createObjectURL(file);
      if (isVideo) {
        const v = document.createElement("video");
        v.src = url; v.muted = true; v.playsInline = true; v.preload = "metadata";
        thumb.append(v);
      } else if (isAudio) {
        thumb.innerHTML = ICONS.mic;
        thumb.style.display = "flex";
        thumb.style.alignItems = "center";
        thumb.style.justifyContent = "center";
        thumb.style.color = "var(--primary-strong)";
      } else if (file.type.startsWith("image/")) {
        const img = document.createElement("img");
        img.src = url; img.alt = file.name;
        thumb.append(img);
      } else {
        thumb.classList.add("attachment-file-icon");
        const ext = (file.name.split(".").pop() || "FILE").slice(0, 5).toUpperCase();
        thumb.append(makeElement("span", "attachment-file-ext", ext));
      }
      const info = makeElement("div", "attachment-info");
      const name = makeElement("span", "attachment-name", file.name);
      name.title = file.name;
      info.append(
        name,
        makeElement("span", "attachment-size", `${formatBytes(file.size)} · ${isVideo ? "Видео" : isAudio ? "Аудио" : file.type.startsWith("image/") ? "Изображение" : "Документ / файл"}`)
      );
      const removeBtn = makeButton("", "attachment-remove", () => {
        selectedFiles = selectedFiles.filter((selected, selectedIndex) => selectedIndex !== idx);
        showAttachmentPreview(selectedFiles);
        status.textContent = selectedFiles.length ? `Прикреплено файлов: ${selectedFiles.length}` : "Вложения удалены.";
      });
      removeBtn.append(icon("close"));
      item.append(thumb, info, removeBtn);
      attachmentPreview.append(item);
      setTimeout(() => URL.revokeObjectURL(url), 30000);
    });
    attachmentPreview.classList.remove("hidden");
  }

  function clearAttachmentPreview() {
    attachmentPreview.replaceChildren();
    attachmentPreview.classList.add("hidden");
    selectedFiles = [];
  }

  // ------------------------------
  // НАСТРОЙКИ
  // ------------------------------
  async function openSettingsModal() {
    const content = makeElement("div", "settings-content");

    const profileSection = makeElement("section", "settings-section");
    profileSection.append(makeElement("h3", "settings-section-title", "Профиль"));
    const profileCard = makeElement("div", "settings-profile");
    const avatarWrap = makeElement("div", "settings-avatar-wrap");
    avatarWrap.append(await makeAvatar(currentProfile, "avatar-lg"));
    const avatarOverlay = makeElement("button", "settings-avatar-edit");
    avatarOverlay.type = "button";
    avatarOverlay.setAttribute("aria-label", "Изменить аватарку");
    avatarOverlay.textContent = "📷";
    avatarOverlay.addEventListener("click", async () => { closeSettings(); await changeAvatar(); });
    avatarWrap.append(avatarOverlay);
    const profileInfo = makeElement("div", "settings-profile-info");
    const settingsNick = makeElement("div", "settings-profile-name");
    decorateNickname(settingsNick, currentProfile);
    profileInfo.append(
      settingsNick,
      makeElement("div", "settings-profile-sub",
        (currentProfile.role === "teacher" ? "Учитель" : "Ученик") +
        (currentClass ? " · " + currentClass.name : ""))
    );
    profileCard.append(avatarWrap, profileInfo);
    profileSection.append(profileCard);

    const nicknameSection = makeElement("section", "settings-section");
    nicknameSection.append(makeElement("h3", "settings-section-title", "Оформление ника"));
    const nicknamePreview = makeElement("div", "nickname-preview-card");
    const nicknamePreviewName = makeElement("div", "settings-profile-name");
    decorateNickname(nicknamePreviewName, currentProfile);
    nicknamePreview.append(makeElement("span", "nickname-preview-caption", "Так видят твой ник"), nicknamePreviewName);
    const nicknameColorLabel = makeElement("label", "nickname-field-label", "Цвет ника");
    const nicknameColor = makeElement("select", "nickname-select");
    [["emerald","Изумрудный"],["cyan","Голубой"],["pink","Розовый"],["gold","Золотой"],["violet","Фиолетовый"],["rainbow","Радужный"]].forEach(([v,l]) => { const o=makeElement("option","",l); o.value=v; nicknameColor.append(o); });
    const nicknameEffectLabel = makeElement("label", "nickname-field-label", "Анимация");
    const nicknameEffect = makeElement("select", "nickname-select");
    [["none","Без анимации"],["glow","Мягкое свечение"],["pulse","Пульсация"],["shimmer","Перелив"]].forEach(([v,l]) => { const o=makeElement("option","",l); o.value=v; nicknameEffect.append(o); });
    nicknameColor.value = NICK_COLORS.has(currentProfile.nickname_color) ? currentProfile.nickname_color : "emerald";
    nicknameEffect.value = NICK_EFFECTS.has(currentProfile.nickname_effect) ? currentProfile.nickname_effect : "none";
    const updateNicknamePreview = () => decorateNickname(nicknamePreviewName, {...currentProfile,nickname_color:nicknameColor.value,nickname_effect:nicknameEffect.value});
    nicknameColor.addEventListener("change", updateNicknamePreview);
    nicknameEffect.addEventListener("change", updateNicknamePreview);
    const nicknameSave = makeButton("Сохранить оформление", "va-primary-btn nickname-save-btn", async () => {
      if (currentProfile.isAdmin) return;
      nicknameSave.disabled = true;
      try {
        const changes = {nickname_color:nicknameColor.value,nickname_effect:nicknameEffect.value};
        const {error} = await db.from("profiles").update(changes).eq("id",currentUser.id);
        if (error) throw error;
        Object.assign(currentProfile,changes);
        await loadClassmates();
        decorateNickname(nicknamePreviewName,currentProfile);
        if (activeMode === "class") await loadClassMessages();
        else if (activeMode === "group") await loadGroupMessages();
        else await refreshSidebar();
        status.textContent = "Оформление ника сохранено.";
      } catch(error) {
        alert("Не удалось сохранить ник. Сначала выполни SQL-файл va_chat_admin_nicknames.sql.\n"+readableError(error));
      } finally { nicknameSave.disabled=false; }
    });
    if (currentProfile.isAdmin) {
      nicknameColor.disabled=true; nicknameEffect.disabled=true; nicknameSave.disabled=true;
      nicknamePreview.append(makeElement("div","admin-nick-note","👑 У администратора особый королевский ник."));
    }
    nicknameSection.append(nicknamePreview,nicknameColorLabel,nicknameColor,nicknameEffectLabel,nicknameEffect,nicknameSave);

    const appearanceSection = makeElement("section", "settings-section");
    appearanceSection.append(makeElement("h3", "settings-section-title", "Внешний вид"));

    const themeOptions = [
      { key: "light", label: "Светлая", sticker: "☀️" },
      { key: "dark", label: "Тёмная", sticker: "🌙" },
      { key: "newyear", label: "Новогодняя", sticker: "🎄" }
    ];
    if (isRetroUnlocked()) themeOptions.push({ key: "retro", label: "Ретро", sticker: "📼" });
    if (isPartyUnlocked()) themeOptions.push({ key: "party", label: "Вечеринка", sticker: "🪩" });
    const themeGrid = makeElement("div", "settings-theme-grid");
    themeGrid.style.display = "grid";
    themeGrid.style.gridTemplateColumns = "repeat(auto-fit, minmax(84px, 1fr))";
    themeGrid.style.gap = "10px";

    themeOptions.forEach(opt => {
      const current = getSavedTheme() === opt.key;
      const btn = makeElement("button", "settings-theme-option" + (current ? " active" : ""));
      btn.type = "button";
      btn.style.display = "flex";
      btn.style.flexDirection = "column";
      btn.style.alignItems = "center";
      btn.style.gap = "6px";
      btn.style.padding = "12px 6px";
      btn.style.borderRadius = "14px";
      btn.style.border = "2px solid " + (current ? "var(--primary-strong)" : "var(--border)");
      btn.style.background = current ? "var(--primary-soft)" : "var(--surface-2)";
      btn.style.cursor = "pointer";
      btn.style.font = "inherit";
      btn.style.color = "var(--text)";
      const iconWrap = makeElement("span", "settings-theme-sticker", opt.sticker);
      iconWrap.setAttribute("aria-hidden", "true");
      btn.append(iconWrap, makeElement("span", "settings-theme-label", opt.label));
      btn.addEventListener("click", () => {
        let actualTheme = opt.key;
        if (opt.key === "dark") actualTheme = handleDarkThemeSecret();
        else {
          clearDarkThemeSecret(true);
          applyTheme(opt.key);
          playThemeBoot(opt.key);
        }
        themeGrid.querySelectorAll(".settings-theme-option").forEach(b => {
          const active = b.dataset.themeKey === (actualTheme === "void" ? "dark" : actualTheme);
          b.classList.toggle("active", active);
          b.style.border = "2px solid " + (active ? "var(--primary-strong)" : "var(--border)");
          b.style.background = active ? "var(--primary-soft)" : "var(--surface-2)";
        });
        status.textContent = "Тема: " + (actualTheme === "void" ? "VOID" : opt.label);
      });
      btn.dataset.themeKey = opt.key;
      themeGrid.append(btn);
    });
    appearanceSection.append(themeGrid);

    const sendRow = makeElement("div", "settings-row");
    const sendLeft = makeElement("div", "settings-row-left");
    sendLeft.append(makeElement("div", "settings-row-text", "Отправка по Enter"));
    const sendToggle = makeElement("button", "settings-toggle" + (getSendMode() === "enter" ? " is-on" : ""));
    sendToggle.type = "button";
    sendToggle.innerHTML = '<span class="settings-toggle-knob"></span>';
    sendToggle.addEventListener("click", () => {
      const next = getSendMode() === "enter" ? "ctrlenter" : "enter";
      setSendMode(next);
      sendToggle.classList.toggle("is-on", next === "enter");
      sendLeft.querySelector(".settings-row-text").textContent =
        next === "enter" ? "Отправка по Enter" : "Отправка по Ctrl+Enter";
    });
    sendRow.append(sendLeft, sendToggle);
    appearanceSection.append(sendRow);

    const logoSection = makeElement("section", "settings-section");
    logoSection.append(makeElement("h3", "settings-section-title", "Иконка приложения"));
    const logoGrid = makeElement("div", "settings-logo-grid");
    Object.keys(LOGO_OPTIONS).forEach(key => {
      const currentKey = localStorage.getItem("vachat_logo_key") || "default";
      const btn = makeElement("button", "settings-logo-option" + (currentKey === key ? " active" : ""));
      btn.type = "button";
      btn.innerHTML = LOGO_OPTIONS[key];
      btn.querySelectorAll("svg path").forEach(p => p.setAttribute("fill", "#fff"));
      btn.setAttribute("aria-label", "Логотип " + key);
      btn.addEventListener("click", () => {
        localStorage.setItem("vachat_logo_key", key);
        logoGrid.querySelectorAll(".settings-logo-option").forEach(b => b.classList.remove("active"));
        btn.classList.add("active");
        renderBrandLogo(window.currentBrandIconElement);
        status.textContent = "Иконка изменена";
      });
      logoGrid.append(btn);
    });
    logoSection.append(logoGrid);

    const notifSection = makeElement("section", "settings-section");
    notifSection.append(makeElement("h3", "settings-section-title", "Уведомления"));
    const notifRow = makeElement("div", "settings-row");
    const notifLeft = makeElement("div", "settings-row-left");
    const notifIconWrap = makeElement("div", "settings-row-icon");
    notifIconWrap.innerHTML = ICONS.bell;
    notifLeft.append(notifIconWrap, makeElement("div", "settings-row-text", "Push-уведомления"));
    let notifEnabled = getNotificationsEnabled();
    const notifToggle = makeElement("button", "settings-toggle");
    notifToggle.type = "button";
    notifToggle.innerHTML = '<span class="settings-toggle-knob"></span>';
    function renderNotifToggle() {
      notifToggle.classList.toggle("is-on", notifEnabled);
      notifToggle.setAttribute("aria-checked", String(notifEnabled));
    }
    renderNotifToggle();
    notifToggle.addEventListener("click", async () => {
      if (!notifEnabled) {
        const granted = await requestNotificationPermission();
        if (!granted) {
          alert("Не удалось получить разрешение. Проверь настройки браузера.");
          return;
        }
        notifEnabled = true;
        setNotificationsEnabled(true);
        renderNotifToggle();
        notify("VA Chat", "Уведомления включены", "welcome");
      } else {
        notifEnabled = false;
        setNotificationsEnabled(false);
        renderNotifToggle();
      }
    });
    notifRow.append(notifLeft, notifToggle);
    notifSection.append(notifRow);

    const aboutSection = makeElement("section", "settings-section");
    aboutSection.append(makeElement("h3", "settings-section-title", "О приложении"));
    const aboutCard = makeElement("div", "settings-about");
    aboutCard.append(
      makeElement("div", "settings-about-brand", "VA Chat"),
      makeElement("p", "settings-about-text", "Школьный мессенджер для общения с классом. Версия 1.1")
    );
    aboutSection.append(aboutCard);

    const logoutWrap = makeElement("section", "settings-section");
    const logoutBtn = makeButton("", "settings-logout-btn", async () => { closeSettings(); await logout(); });
    logoutBtn.append(icon("logout"), document.createTextNode(" Выйти из аккаунта"));
    logoutWrap.append(logoutBtn);

    content.append(profileSection, nicknameSection, appearanceSection, logoSection, notifSection, aboutSection, logoutWrap);
    const settingsModal = openModal("Настройки", content);
    function closeSettings() { settingsModal.close(); }
  }

  // ------------------------------
  // UI ХЕЛПЕРЫ
  // ------------------------------
  function setActiveTab(which) {
    classTab.classList.toggle("active", which === "class");
    personalTab.classList.toggle("active", which === "personal");
  }

  function setHeading(title, subtitle, extra = null) {
    heading.replaceChildren();
    if (layout.classList.contains("mobile-chat-open")) {
      const backBtn = makeButton("", "mobile-back-btn", showMobileChatList);
      backBtn.append(icon("back"));
      backBtn.setAttribute("aria-label", "Назад к списку чатов");
      heading.append(backBtn);
    }
    const titleBlock = makeElement("div", "chat-heading-title");
    titleBlock.append(makeElement("h2", "", title), makeElement("p", "", subtitle));
    heading.append(titleBlock);
    if (extra) heading.append(extra);
  }

  async function showMobileChatList() {
    saveDraft();
    selectedPerson = null; selectedGroup = null;
    layout.classList.remove("mobile-chat-open");
    setHeading(activeMode === "personal" ? "Личные сообщения" : "Мои чаты", "Выбери чат, чтобы открыть переписку");
    showEmpty("Выбери чат из списка, чтобы увидеть сообщения.");
    status.textContent = "Список чатов";
    await refreshSidebar();
  }

  function showEmpty(text) {
    currentRenderedKey = null;
    const wrap = makeElement("div", "empty-block");
    const illustration = makeElement("div", "empty-illustration");
    illustration.innerHTML = ICONS.emptyChat;
    wrap.append(illustration, makeElement("p", "empty-state", text));
    messages.replaceChildren(wrap);
  }

  function showMessageSkeleton(count = 4) {
    const wrap = makeElement("div", "skeleton-messages");
    for (let i = 0; i < count; i++) {
      const item = makeElement("div", "skeleton-message" + (i % 2 ? " mine" : ""));
      item.innerHTML = `<div class="skeleton-avatar"></div><div class="skeleton-body"><div class="skeleton-line short"></div><div class="skeleton-line"></div></div>`;
      wrap.append(item);
    }
    messages.replaceChildren(wrap);
  }

  function sidebarButton(label, iconText, callback, active = false) {
    const button = makeButton("", "person-item" + (active ? " active" : ""), callback);
    button.append(makeElement("span", "avatar", iconText), makeElement("span", "person-name", label));
    return button;
  }

  function localDateString() {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  }

  function isPresentToday(row) {
    return Boolean(row && row.is_at_school && row.presence_date === localDateString());
  }

  async function loadPresence() {
    const { data, error } = await db.from("school_presence").select("user_id, is_at_school, presence_date");
    if (error) throw error;
    presenceRows = data || [];
  }

  async function setMyPresence(isAtSchool) {
    const today = localDateString();
    const existing = presenceRows.find(row => row.user_id === currentUser.id);
    let result;
    if (existing) {
      result = await db.from("school_presence").update({ is_at_school: isAtSchool, presence_date: today }).eq("user_id", currentUser.id);
    } else {
      result = await db.from("school_presence").insert({ user_id: currentUser.id, is_at_school: isAtSchool, presence_date: today });
    }
    if (result.error) throw result.error;
    await loadPresence();
    renderPresencePanel();
  }

  function renderPresencePanel() {
    if (!presencePanel) return;
    presencePanel.replaceChildren();
    presencePanel.classList.toggle("is-collapsed", presenceCollapsed);

    const header = makeElement("div", "presence-panel-header");
    const title = makeElement("p", "sidebar-caption", "Присутствие в школе");
    const toggle = makeButton(
      presenceCollapsed ? "Показать" : "Свернуть",
      "presence-collapse-toggle",
      () => {
        presenceCollapsed = !presenceCollapsed;
        localStorage.setItem("vachat_presence_collapsed", presenceCollapsed ? "1" : "0");
        renderPresencePanel();
      }
    );
    toggle.setAttribute("aria-expanded", String(!presenceCollapsed));
    toggle.setAttribute("aria-label", presenceCollapsed ? "Развернуть панель отметки в школе" : "Свернуть панель отметки в школе");
    header.append(title, toggle);
    presencePanel.append(header);

    const content = makeElement("div", "presence-panel-content");
    if (presenceCollapsed) { presencePanel.append(content); return; }

    const ownRow = presenceRows.find(row => row.user_id === currentUser.id);
    const ownPresent = isPresentToday(ownRow);
    content.append(makeElement("div",
      "presence-own-status" + (ownPresent ? " is-present" : ""),
      ownPresent ? "● Сейчас ты в школе" : "● Сейчас ты не в школе"));

    const controls = makeElement("div", "presence-controls");
    const arriveButton = makeButton("Я в школе", "presence-btn presence-btn-in" + (ownPresent ? " active" : ""), async () => {
      arriveButton.disabled = true;
      try { await setMyPresence(true); }
      catch (error) { status.textContent = "Не удалось: " + readableError(error); }
      finally { arriveButton.disabled = false; }
    });
    const absentButton = makeButton("Не в школе", "presence-btn presence-btn-out" + (!ownPresent ? " active" : ""), async () => {
      absentButton.disabled = true;
      try { await setMyPresence(false); }
      catch (error) { status.textContent = "Не удалось: " + readableError(error); }
      finally { absentButton.disabled = false; }
    });
    controls.append(arriveButton, absentButton);
    content.append(controls);

    const list = makeElement("div", "presence-list");
    for (const person of classmates) {
      const row = presenceRows.find(item => item.user_id === person.id);
      const present = isPresentToday(row);
      const item = makeElement("div", "presence-person");
      item.style.flexWrap = "wrap";
      const identity = makeElement("div", "presence-person-identity");
      const presenceName = makeElement("span", "presence-person-name");
      decorateNickname(presenceName, person);
      identity.append(
        presenceName,
        makeElement("span", "presence-person-role" + (person.role === "teacher" ? " is-teacher" : ""), person.role === "teacher" ? "Учитель" : "Ученик")
      );
      item.append(identity, makeElement("span", "presence-pill" + (present ? " is-present" : ""), present ? "В школе" : "Не в школе"));
      list.append(item);
    }
    if (!classmates.length) list.append(makeElement("p", "presence-empty", "Пока нет других участников класса."));
    content.append(list);
    presencePanel.append(content);
  }

  // ------------------------------
  // ВЫЗОВЫ
  // ------------------------------
  async function openCreateCallModal(student) {
    const content = makeElement("div");
    content.append(makeElement("p", "call-modal-description", `Ученик: ${student.username}. Укажи, зачем нужно подойти.`));
    const field = makeElement("div", "va-field");
    field.append(makeElement("label", "", "Причина вызова"));
    const reason = makeElement("textarea", "", "");
    reason.rows = 4; reason.maxLength = 500;
    reason.placeholder = "Например: обсудить домашнее задание...";
    field.append(reason);
    content.append(field);
    const modal = openModal("Вызвать ученика", content, [{
      text: "Отправить вызов", className: "va-primary-btn",
      callback: async overlay => {
        const text = reason.value.trim();
        if (text.length < 3) { reason.focus(); status.textContent = "Напиши причину вызова."; return; }
        const send = overlay.querySelector(".va-primary-btn");
        if (send) send.disabled = true;
        try {
          const { error } = await db.from("teacher_calls").insert({ class_id: currentClass.id, teacher_id: currentUser.id, student_id: student.id, reason: text });
          if (error) throw error;
          modal.close();
          status.textContent = `Вызов для ${student.username} отправлен.`;
        } catch (error) {
          if (send) send.disabled = false;
          status.textContent = "Не удалось отправить вызов: " + readableError(error);
        }
      }
    }]);
    reason.focus();
  }

  async function loadMyCalls() {
    const column = currentProfile.role === "teacher" ? "teacher_id" : "student_id";
    const { data, error } = await db.from("teacher_calls")
      .select("id, class_id, teacher_id, student_id, reason, created_at, acknowledged_at")
      .eq(column, currentUser.id).eq("class_id", currentClass.id)
      .order("created_at", { ascending: false }).limit(30);
    if (error) throw error;
    return data || [];
  }

  async function openCallsModal() {
    const content = makeElement("div", "teacher-calls-list");
    const modal = openModal(currentProfile.role === "teacher" ? "Отправленные вызовы" : "Вызовы учителя", content);
    content.append(makeElement("p", "call-modal-description", "Здесь отображаются вызовы по текущему классу."));
    try {
      const calls = await loadMyCalls();
      if (!calls.length) { content.append(makeElement("p", "presence-empty", "Вызовов пока нет.")); return; }
      for (const call of calls) {
        const card = makeElement("article", "teacher-call-card");
        const otherId = currentProfile.role === "teacher" ? call.student_id : call.teacher_id;
        const other = classmates.find(p => p.id === otherId);
        const personName = other?.username || (currentProfile.role === "teacher" ? "Ученик" : "Учитель");
        card.append(
          makeElement("strong", "", currentProfile.role === "teacher" ? `Кому: ${personName}` : `От: ${personName}`),
          makeElement("p", "", call.reason),
          makeElement("time", "message-time", formatTime(call.created_at))
        );
        if (currentProfile.role === "student") {
          card.append(makeElement("span", call.acknowledged_at ? "call-acknowledged" : "call-pending", call.acknowledged_at ? "✓ Отмечено как прочитанное" : "Ожидает подтверждения"));
          if (!call.acknowledged_at) {
            card.append(makeButton("Понятно", "va-primary-btn", async event => {
              const button = event?.currentTarget || null;
              if (button) button.disabled = true;
              try {
                const { data, error } = await db.rpc("acknowledge_teacher_call", { p_call_id: call.id });
                if (error) throw error;
                if (data !== true) throw new Error("Supabase не подтвердил изменение.");
                call.acknowledged_at = new Date().toISOString();
                modal.close();
                await openCallsModal();
              } catch (error) {
                if (button) button.disabled = false;
                status.textContent = "Не удалось подтвердить вызов: " + readableError(error);
              }
            }));
          }
        } else {
          card.append(makeElement("span", call.acknowledged_at ? "call-acknowledged" : "call-pending", call.acknowledged_at ? "✓ Ученик прочитал" : "Ожидает прочтения"));
        }
        content.append(card);
      }
    } catch (error) {
      content.append(makeElement("p", "message error", "Не удалось загрузить вызовы: " + readableError(error)));
    }
  }

  // ------------------------------
  // SIDEBAR
  // ------------------------------
  async function renderSidebarNow() {
    const chatsWrapper = makeElement("div", "sidebar-chats");
    chatsWrapper.append(makeElement("h2", "", activeMode === "personal" ? "Одноклассники" : "Мои чаты"));

    const unreadKeys = activeMode === "personal"
      ? classmates.map(p => ["private", currentClass.id, p.id, `private:${p.id}`])
      : [["class", currentClass.id, null, `class:${currentClass.id}`],
         ...customChats.map(c => ["group", c.id, null, `group:${c.id}`])];
    const unreadValues = await Promise.all(unreadKeys.map(([type, id, peer]) =>
      countUnread(type, id, peer).catch(() => 0)
    ));
    const unreadCounts = new Map(unreadKeys.map((key, i) => [key[3], unreadValues[i]]));

    if (activeMode !== "personal") {
      const classButton = sidebarButton("Классный чат", "К", () => openClassChat(), activeMode === "class");
      addUnreadBadge(classButton, unreadCounts.get(`class:${currentClass.id}`) || 0);
      chatsWrapper.append(classButton);
      chatsWrapper.append(makeButton("+ Создать групповой чат", "create-chat-btn", createCustomChat));
      chatsWrapper.append(makeElement("p", "sidebar-caption", "Групповые чаты"));
      const chatButtons = await Promise.all(customChats.map(async chat => {
        const button = makeButton("", "person-item" + (selectedGroup?.id === chat.id ? " active" : ""), () => openCustomChat(chat));
        button.append(await makeAvatar({ username: chat.name, avatar_path: chat.image_path }), makeElement("span", "person-name", chat.name));
        addUnreadBadge(button, unreadCounts.get(`group:${chat.id}`) || 0);
        return button;
      }));
      chatsWrapper.append(...chatButtons);
    } else {
      const personRows = await Promise.all(classmates.map(async person => {
        const personRow = makeElement("div", "person-row-with-action");
        const button = makeButton("", "person-item" + (selectedPerson?.id === person.id ? " active" : ""), () => openPersonalChat(person));
        const personName = makeElement("span", "person-name");
        decorateNickname(personName, person);
        button.append(await makeAvatar(person), personName);
        addUnreadBadge(button, unreadCounts.get(`private:${person.id}`) || 0);
        personRow.append(button);
        if (currentProfile.role === "teacher" && person.role === "student") {
          personRow.append(makeButton("Вызвать", "teacher-call-mini-btn", () => openCreateCallModal(person)));
          personRow.append(makeButton("Убрать", "teacher-call-mini-btn teacher-remove-btn", () => removeStudentFromClass(person)));
        }
        return personRow;
      }));
      chatsWrapper.append(...personRows);
      if (!classmates.length) chatsWrapper.append(makeElement("p", "empty-state", "В классе пока нет других участников."));
    }

    if (!presencePanel) presencePanel = makeElement("section", "presence-panel");
    renderPresencePanel();
    sidebar.replaceChildren(chatsWrapper, presencePanel);
  }

  let sidebarRefreshPromise = null;
  let sidebarRefreshPending = false;
  async function refreshSidebar() {
    if (sidebarRefreshPromise) { sidebarRefreshPending = true; return sidebarRefreshPromise; }
    sidebarRefreshPromise = (async () => {
      do { sidebarRefreshPending = false; await renderSidebarNow(); } while (sidebarRefreshPending);
    })();
    try { await sidebarRefreshPromise; } finally { sidebarRefreshPromise = null; }
  }

  async function loadClassmates() {
    const { data: memberships, error } = await db.from("class_members").select("user_id").eq("class_id", currentClass.id);
    if (error) throw error;
    const ids = [...new Set((memberships || []).map(r => r.user_id).filter(id => id !== currentUser.id))];
    if (!ids.length) { classmates = []; return; }
    const { data, error: e } = await db.from("profiles").select("id, username, avatar_path, role, nickname_color, nickname_effect").in("id", ids).order("username");
    if (e) throw e;
    classmates = data || [];
  }

  async function removeStudentFromClass(person) {
    if (!confirm(`Убрать «${person.username}» из класса ${currentClass.name}?\n\nУченик сразу потеряет доступ к чатам класса и выйдет из его групп. Вернуться он сможет только с паролем класса.`)) return;
    const { error } = await db.rpc("teacher_remove_student", { p_class: String(currentClass.id), p_user: person.id });
    if (error) { status.textContent = "Не удалось убрать ученика: " + readableError(error); return; }
    try {
      await loadClassmates();
      await loadCustomChats();
      if (selectedPerson?.id === person.id) await switchTab("class");
      await refreshSidebar();
    } catch (err) { console.warn(err); }
    status.textContent = `«${person.username}» убран из класса.`;
  }

  async function loadCustomChats() {
    const { data, error } = await db.from("custom_chats").select("id, name, image_path, created_by, class_id").eq("class_id", currentClass.id).order("created_at", { ascending: false });
    if (error) throw error;
    customChats = data || [];
  }

  async function getChatReadAt(type, chatId, peerId = null) {
    const { data, error } = await db.rpc("vachat_get_other_read_at", { p_type: type, p_chat_id: chatId, p_peer_id: peerId });
    if (error) throw error;
    return data || null;
  }

  async function markChatRead(type, chatId, peerId = null) {
    const values = { user_id: currentUser.id, chat_type: type, chat_id: chatId, peer_id: peerId, last_read_at: new Date().toISOString() };
    const { error } = await db.from("chat_read_states").upsert(values, { onConflict: "user_id,chat_type,chat_id,peer_id" });
    if (error) throw error;
  }

  async function countUnread(type, chatId, peerId = null) {
    let readQuery = db.from("chat_read_states").select("last_read_at")
      .eq("user_id", currentUser.id).eq("chat_type", type).eq("chat_id", chatId);
    if (peerId) readQuery = readQuery.eq("peer_id", peerId);
    else readQuery = readQuery.is("peer_id", null);
    const { data: state, error: stateError } = await readQuery.maybeSingle();
    if (stateError) throw stateError;
    let query;
    if (type === "class") query = db.from("messages").select("id", { count: "exact", head: true }).eq("class_id", chatId).neq("user_id", currentUser.id);
    else if (type === "group") query = db.from("custom_chat_messages").select("id", { count: "exact", head: true }).eq("chat_id", chatId).neq("sender_id", currentUser.id);
    else query = db.from("private_messages").select("id", { count: "exact", head: true }).eq("class_id", currentClass.id).eq("sender_id", peerId).eq("recipient_id", currentUser.id);
    if (state?.last_read_at) query = query.gt("created_at", state.last_read_at);
    const { count, error } = await query;
    if (error) throw error;
    return count || 0;
  }

  function addUnreadBadge(container, count) {
    if (!count) return;
    container.append(makeElement("span", "unread-badge", count > 99 ? "99+" : String(count)));
  }

  let sidebarRefreshTimer = null;
  function scheduleSidebarRefresh() {
    if (sidebarRefreshTimer) clearTimeout(sidebarRefreshTimer);
    sidebarRefreshTimer = setTimeout(() => {
      sidebarRefreshTimer = null;
      refreshSidebar().catch(() => {});
    }, 220);
  }

  async function refreshUnreadBadges() {
    if (activeMode === "personal") return;
    scheduleSidebarRefresh();
  }

  // ------------------------------
  // РЕНДЕР СООБЩЕНИЙ
  // ------------------------------
  function getChatRenderKey(kind) {
    if (kind === "class") return "class:" + currentClass.id;
    if (kind === "group") return "group:" + (selectedGroup?.id || "");
    if (kind === "personal") return "private:" + (selectedPerson?.id || "");
    return "";
  }

  function computeMessagesSignature(rows) {
    return (rows || []).map(m => `${m.id}|${m.created_at}|${m.body || ""}|${m.image_path || ""}|${m.sender_id || m.user_id || ""}`).join(",");
  }


  const AUDIO_RATES = [1, 1.5, 2];
  const livePlayers = new Set();

  function createAudioMessagePlayer(url, path = "") {
    livePlayers.forEach(p => { if (!p.wrap.isConnected) p.destroy(); });

    const fileName = getStoredFileName(path);
    const isVoice = !path || /^voice-/i.test(fileName);
    const hintMatch = fileName.match(/-(\d{1,5})s\.[a-z0-9]+$/i);
    const hintDuration = hintMatch ? Number(hintMatch[1]) : 0;
    const BARS = 30;

    const wrap = makeElement("div", "va-audio-message" + (isVoice ? "" : " is-file"));
    const audio = document.createElement("audio");
    audio.className = "va-audio-element";
    audio.preload = "none";
    audio.playsInline = true;
    audio.setAttribute("aria-label", isVoice ? "Голосовое сообщение" : fileName);

    let objectUrl = null, loadPromise = null, failed = false, pendingSeek = null, durFix = null;
    let rate = AUDIO_RATES.includes(Number(localStorage.getItem("vachat_audio_rate"))) ? Number(localStorage.getItem("vachat_audio_rate")) : 1;

    const fmt = n => {
      if (!Number.isFinite(n) || n < 0) return "0:00";
      const v = Math.floor(n);
      return Math.floor(v / 60) + ":" + String(v % 60).padStart(2, "0");
    };
    // у webm из MediaRecorder duration бывает Infinity — тогда берём длительность из имени файла
    const dur = () => (Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : hintDuration);

    const play = makeButton("", "va-audio-play", () => togglePlay());
    play.innerHTML = ICONS.play;
    play.setAttribute("aria-label", "Воспроизвести");

    const wave = makeElement("div", "va-audio-wave");
    wave.tabIndex = 0;
    wave.setAttribute("role", "slider");
    wave.setAttribute("aria-label", "Перемотка");
    wave.setAttribute("aria-valuemin", "0");
    let seed = 7;
    for (const ch of path || url) seed = (seed * 31 + ch.charCodeAt(0)) % 9973;
    for (let i = 0; i < BARS; i++) {
      const bar = makeElement("span", "va-audio-bar");
      bar.style.setProperty("--bar-height", (18 + ((i * 17 + seed) % 25) + ((i * seed) % 9)) + "%");
      wave.append(bar);
    }
    const bars = [...wave.children];

    const time = makeElement("span", "va-audio-time", fmt(hintDuration));
    const speed = makeButton(rate + "×", "va-audio-speed", () => {
      rate = AUDIO_RATES[(AUDIO_RATES.indexOf(rate) + 1) % AUDIO_RATES.length];
      audio.playbackRate = rate;
      speed.textContent = rate + "×";
      try { localStorage.setItem("vachat_audio_rate", String(rate)); } catch {}
    });
    speed.setAttribute("aria-label", "Скорость воспроизведения");
    const dl = makeElement("a", "va-audio-dl");
    dl.href = url; dl.target = "_blank"; dl.rel = "noopener noreferrer";
    dl.setAttribute("aria-label", "Открыть или скачать");
    dl.innerHTML = ICONS.download;

    if (!isVoice) wrap.append(makeElement("div", "va-audio-title", fileName));
    wrap.append(play, wave, time, speed, dl, audio);

    function update() {
      const d = dur();
      let cur = pendingSeek != null ? pendingSeek * d : audio.currentTime;
      if (d && cur > d) cur = d;
      const ratio = d ? Math.min(1, cur / d) : 0;
      if (!failed) time.textContent = (cur > 0 || !audio.paused) ? fmt(cur) + (d ? " / " + fmt(d) : "") : fmt(d);
      bars.forEach((bar, i) => bar.classList.toggle("played", (i + 0.5) / BARS <= ratio));
      play.innerHTML = audio.paused ? ICONS.play : ICONS.pause;
      play.setAttribute("aria-label", audio.paused ? "Воспроизвести" : "Пауза");
      wave.setAttribute("aria-valuemax", String(Math.round(d)));
      wave.setAttribute("aria-valuenow", String(Math.round(cur)));
      wrap.classList.toggle("is-playing", !audio.paused);
    }

    function showFail() {
      failed = true;
      wrap.classList.add("is-error");
      time.textContent = "Ошибка";
      play.disabled = true;
    }

    // Качаем файл целиком и отдаём плееру blob с правильным MIME-типом:
    // так работают и Safari, и перемотка, и «неправильный» тип от сервера.
    function ensureLoaded() {
      if (audio.src) return Promise.resolve();
      if (loadPromise) return loadPromise;
      wrap.classList.add("is-loading");
      loadPromise = (async () => {
        audio.preload = "metadata";
        try {
          const res = await fetch(url);
          if (!res.ok) throw new Error("HTTP " + res.status);
          const buf = await res.arrayBuffer();
          objectUrl = URL.createObjectURL(new Blob([buf], { type: sniffAudioMime(buf, path) }));
          audio.src = objectUrl;
        } catch (err) {
          console.warn("Audio fetch fallback:", err);
          audio.src = url;
        }
        await new Promise(resolve => {
          const done = () => { audio.removeEventListener("loadedmetadata", done); audio.removeEventListener("error", done); resolve(); };
          audio.addEventListener("loadedmetadata", done);
          audio.addEventListener("error", done);
          setTimeout(done, 10000);
        });
        if (durFix) await durFix;
      })().finally(() => wrap.classList.remove("is-loading"));
      return loadPromise;
    }

    audio.addEventListener("loadedmetadata", () => {
      if (audio.duration === Infinity && !durFix) {
        durFix = new Promise(resolve => {
          const fix = () => {
            audio.removeEventListener("timeupdate", fix);
            if (audio.currentTime > 1e6 || audio.currentTime > dur()) audio.currentTime = 0;
            resolve(); update();
          };
          audio.addEventListener("timeupdate", fix);
          audio.currentTime = 1e101;
          setTimeout(fix, 1500); // страховка: если timeupdate не пришёл
        });
      }
      update();
    });

    async function togglePlay() {
      if (!audio.paused) { audio.pause(); return; }
      document.querySelectorAll(".va-audio-element").forEach(other => { if (other !== audio) other.pause(); });
      try {
        await ensureLoaded();
        if (failed || !audio.src) return;
        if (pendingSeek != null) { audio.currentTime = pendingSeek * dur(); pendingSeek = null; }
        audio.playbackRate = rate;
        await audio.play();
      } catch (err) {
        // NotAllowedError: iOS потерял «жест» пока грузили — файл уже готов, следующий тап сыграет сразу
        if (err && err.name !== "NotAllowedError" && err.name !== "AbortError") showFail();
      }
      update();
    }

    function seekTo(ratio) {
      ratio = Math.max(0, Math.min(1, ratio));
      const d = dur();
      if (!d || failed) return;
      if (!audio.src) {
        pendingSeek = ratio;
        update();
        return;
      }
      audio.currentTime = ratio * d;
      update();
    }

    let dragging = false;
    const ratioOf = e => { const r = wave.getBoundingClientRect(); return (e.clientX - r.left) / r.width; };
    wave.addEventListener("pointerdown", e => {
      dragging = true;
      try { wave.setPointerCapture(e.pointerId); } catch {}
      if (e.pointerType !== "touch") seekTo(ratioOf(e));
    });
    wave.addEventListener("pointermove", e => { if (dragging) seekTo(ratioOf(e)); });
    wave.addEventListener("pointerup", e => { if (dragging) { dragging = false; seekTo(ratioOf(e)); } });
    wave.addEventListener("pointercancel", () => { dragging = false; });
    wave.addEventListener("keydown", e => {
      const d = dur();
      if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
        e.preventDefault();
        const cur = pendingSeek != null ? pendingSeek * d : audio.currentTime;
        seekTo((cur + (e.key === "ArrowRight" ? 5 : -5)) / (d || 1));
      } else if (e.key === "Home") { e.preventDefault(); seekTo(0); }
      else if (e.key === "End") { e.preventDefault(); seekTo(1); }
      else if (e.key === " " || e.key === "Enter") { e.preventDefault(); togglePlay(); }
    });

    audio.addEventListener("timeupdate", update);
    audio.addEventListener("pause", update);
    audio.addEventListener("ended", () => { audio.currentTime = 0; update(); });
    audio.addEventListener("play", () => {
      update();
      if ("mediaSession" in navigator) {
        try {
          navigator.mediaSession.metadata = new MediaMetadata({ title: isVoice ? "Голосовое сообщение" : fileName, artist: "VA Chat" });
          navigator.mediaSession.setActionHandler("play", () => audio.play());
          navigator.mediaSession.setActionHandler("pause", () => audio.pause());
        } catch {}
      }
    });
    audio.addEventListener("error", () => { if (audio.getAttribute("src")) showFail(); });

    // голосовые подгружаем заранее, когда они появились на экране: тап по ▶ тогда срабатывает мгновенно
    if (isVoice && "IntersectionObserver" in window) {
      const io = new IntersectionObserver(entries => {
        if (entries.some(en => en.isIntersecting)) { io.disconnect(); ensureLoaded().catch(() => {}); }
      }, { rootMargin: "200px" });
      io.observe(wrap);
    }

    livePlayers.add({
      wrap, audio,
      destroy() {
        audio.pause();
        if (objectUrl) URL.revokeObjectURL(objectUrl);
        audio.removeAttribute("src");
        livePlayers.forEach(p => { if (p.audio === audio) livePlayers.delete(p); });
      }
    });
    update();
    return wrap;
  }

  async function buildMessageBubble(item, kind, otherReadAt) {
    const mine = item.sender_id === currentUser.id || item.user_id === currentUser.id;
    const bubble = makeElement("article", "chat-message" + (mine ? " mine" : ""));
    bubble.dataset.createdAt = item.created_at;
    bubble.dataset.messageId = item.id;

    if (kind !== "personal") {
      const authorRow = makeElement("div", "message-author-row");
      const author = mine ? currentProfile : (item.profiles || null);
      const authorName = makeElement("div", "message-author");
      decorateNickname(authorName, author || { username: "Участник" });
      authorRow.append(await makeAvatar(author || { username: "Участник" }), authorName);
      bubble.append(authorRow);
    }

    if (item.body) bubble.append(makeElement("div", "message-body", item.body));
    if (item.image_path) {
      const url = await getImageUrl(item.image_path);
      if (url && isAudioMedia(item.image_path)) {
        bubble.append(createAudioMessagePlayer(url, item.image_path));
      } else if (url && isVideoMedia(item.image_path)) {
        bubble.append(createVideoPlayer(url, "Видео в сообщении"));
      } else if (url && isImageMedia(item.image_path)) {
        const img = makeElement("img", "message-image");
        img.src = url; img.alt = "Изображение"; img.loading = "lazy"; img.decoding = "async";
        img.tabIndex = 0;
        img.setAttribute("role", "button");
        img.setAttribute("aria-label", "Открыть изображение в чате");
        const openImage = () => {
          const overlay = makeElement("div", "va-image-lightbox");
          const close = makeButton("×", "va-image-lightbox-close", () => {
            overlay.remove(); document.removeEventListener("keydown", onKey);
          });
          close.setAttribute("aria-label", "Закрыть изображение");
          const full = makeElement("img", "va-image-lightbox-img");
          full.src = url; full.alt = "Изображение из сообщения";
          overlay.append(close, full);
          overlay.addEventListener("click", e => { if (e.target === overlay) { overlay.remove(); document.removeEventListener("keydown", onKey); } });
          const onKey = e => { if (e.key === "Escape" && overlay.isConnected) { overlay.remove(); document.removeEventListener("keydown", onKey); } };
          document.addEventListener("keydown", onKey);
          document.body.append(overlay);
          close.focus({ preventScroll: true });
        };
        img.addEventListener("click", openImage);
        img.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); openImage(); } });
        bubble.append(img);
      } else if (url) {
        const fileCard = makeElement("a", "message-file-card");
        fileCard.href = url; fileCard.target = "_blank"; fileCard.rel = "noopener noreferrer";
        const ext = getFileExtension(item.image_path).slice(0, 5).toUpperCase() || "FILE";
        const fileIcon = makeElement("span", "message-file-icon", ext);
        const fileInfo = makeElement("span", "message-file-info");
        fileInfo.append(
          makeElement("strong", "message-file-name", getStoredFileName(item.image_path)),
          makeElement("small", "message-file-caption", "Открыть или скачать файл")
        );
        const downloadIcon = makeElement("span", "message-file-download", "↗");
        fileCard.append(fileIcon, fileInfo, downloadIcon);
        fileCard.download = getStoredFileName(item.image_path);
        bubble.append(fileCard);
      } else bubble.append(makeElement("p", "message-image-error", "Не удалось загрузить вложение."));
    }

    const footer = makeElement("div", "message-footer");
    footer.append(makeElement("time", "message-time", formatTime(item.created_at)));
    if (mine) {
      const isRead = otherReadAt && new Date(otherReadAt) >= new Date(item.created_at);
      const receipt = makeElement("span", "read-receipt" + (isRead ? " is-read" : ""));
      receipt.innerHTML = isRead ? ICONS.checkDouble : ICONS.checkSingle;
      receipt.title = isRead ? "Прочитано" : "Отправлено";
      receipt.setAttribute("aria-label", isRead ? "Прочитано" : "Отправлено");
      footer.append(receipt);
    }

    // ✅ меню — через pointerdown, чтобы работало и на телефоне
    bubble.addEventListener("pointerdown", (e) => {
      if (e.button !== 2) return; // только правая кнопка
      e.preventDefault();
      e.stopPropagation();
      const items = [];
      if (item.body) items.push({ label: "Копировать текст", icon: ICONS.copy, action: () => navigator.clipboard?.writeText(item.body) });
      if (mine) items.push({ label: "Изменить", icon: ICONS.edit, action: () => editMessage(item.id, kind, item.body) });
      const canDelete = mine
        || (kind === "class" && currentProfile.role === "teacher")
        || (kind === "group" && selectedGroup?.created_by === currentUser.id);
      if (canDelete) items.push({ sep: true }, { label: "Удалить", icon: ICONS.trash, danger: true, action: () => deleteMessage(item.id, kind) });
      if (items.length) openContextMenu(e.clientX, e.clientY, items);
    });

    // fallback: длинный тап для тач-устройств
    let touchTimer = null;
    bubble.addEventListener("touchstart", (e) => {
      touchTimer = setTimeout(() => {
        const t = e.touches[0];
        const items = [];
        if (item.body) items.push({ label: "Копировать текст", icon: ICONS.copy, action: () => navigator.clipboard?.writeText(item.body) });
        if (mine) items.push({ label: "Изменить", icon: ICONS.edit, action: () => editMessage(item.id, kind, item.body) });
        const canDelete = mine
          || (kind === "class" && currentProfile.role === "teacher")
          || (kind === "group" && selectedGroup?.created_by === currentUser.id);
        if (canDelete) items.push({ sep: true }, { label: "Удалить", icon: ICONS.trash, danger: true, action: () => deleteMessage(item.id, kind) });
        if (items.length) openContextMenu(t.clientX, t.clientY, items);
      }, 500);
    }, { passive: true });
    bubble.addEventListener("touchend", () => clearTimeout(touchTimer));
    bubble.addEventListener("touchcancel", () => clearTimeout(touchTimer));
    bubble.addEventListener("touchmove", () => clearTimeout(touchTimer));

    // fallback: обычный contextmenu (не мешаем другим)
    bubble.addEventListener("contextmenu", (e) => {
      e.preventDefault();
      e.stopPropagation();
      const items = [];
      if (item.body) items.push({ label: "Копировать текст", icon: ICONS.copy, action: () => navigator.clipboard?.writeText(item.body) });
      if (mine) items.push({ label: "Изменить", icon: ICONS.edit, action: () => editMessage(item.id, kind, item.body) });
      const canDelete = mine
        || (kind === "class" && currentProfile.role === "teacher")
        || (kind === "group" && selectedGroup?.created_by === currentUser.id);
      if (canDelete) items.push({ sep: true }, { label: "Удалить", icon: ICONS.trash, danger: true, action: () => deleteMessage(item.id, kind) });
      if (items.length) openContextMenu(e.clientX, e.clientY, items);
    });

    bubble.append(footer);
    return bubble;
  }

  function openContextMenu(x, y, items) {
  closeContextMenu();
  const menu = makeElement("div", "va-ctx-menu");
  items.forEach(it => {
    if (it.sep) { menu.append(makeElement("div", "va-ctx-sep")); return; }
    const btn = makeElement("button", "va-ctx-item" + (it.danger ? " danger" : ""));
    btn.type = "button";
    if (it.icon) { const ic = makeElement("span", "va-ctx-icon"); ic.innerHTML = it.icon; btn.append(ic); }
    btn.append(document.createTextNode(it.label));
    btn.addEventListener("click", (e) => { e.stopPropagation(); closeContextMenu(); it.action(); });
    menu.append(btn);
  });
  document.body.append(menu);

  // временно скрываем, чтобы измерить размер
  menu.style.visibility = "hidden";
  const rect = menu.getBoundingClientRect();
  menu.style.left = Math.min(x, window.innerWidth - rect.width - 8) + "px";
  menu.style.top = Math.min(y, window.innerHeight - rect.height - 8) + "px";
  menu.style.visibility = "visible";

  // закрытие: клик вне меню, Escape, скролл
  setTimeout(() => {
    document.addEventListener("click", closeContextMenu, { once: true });
    document.addEventListener("scroll", closeContextMenu, { once: true, capture: true });
    document.addEventListener("keydown", function esc(e) {
      if (e.key === "Escape") { closeContextMenu(); document.removeEventListener("keydown", esc); }
    });
  }, 0);
}
  function closeContextMenu() {
    document.querySelectorAll(".va-ctx-menu").forEach(m => m.remove());
  }

  async function editMessage(id, kind, oldText) {
    const newText = prompt("Изменить сообщение:", oldText || "");
    if (newText === null) return;
    const trimmed = newText.trim();
    if (!trimmed) return;
    const table = kind === "class" ? "messages" : kind === "personal" ? "private_messages" : "custom_chat_messages";
    const { error } = await db.from(table).update({ body: trimmed }).eq("id", id);
    if (error) { status.textContent = "Не удалось изменить: " + readableError(error); return; }
    if (kind === "class") await loadClassMessages();
    else if (kind === "personal") await loadPersonalMessages();
    else await loadGroupMessages();
  }

  function withRenderLock(renderKey, fn) {
    const chain = chatRenderChains.get(renderKey) || Promise.resolve();
    const next = chain.then(fn).catch(err => {
      console.error("Render error:", err);
    });
    chatRenderChains.set(renderKey, next);
    return next;
  }

  async function renderMessages(rows, kind) {
    const renderKey = getChatRenderKey(kind);
    return withRenderLock(renderKey, async () => {
      const signature = computeMessagesSignature(rows);
      const prev = chatRenderState.get(renderKey);
      const keyChanged = currentRenderedKey !== renderKey;
      if (!keyChanged && prev && prev.signature === signature) return;

      let otherReadAt = null;
      if (kind === "class") otherReadAt = await getChatReadAt("class", currentClass.id);
      else if (kind === "group" && selectedGroup) otherReadAt = await getChatReadAt("group", selectedGroup.id);
      else if (kind === "personal" && selectedPerson) otherReadAt = await getChatReadAt("private", currentClass.id, selectedPerson.id);

      if (!rows?.length) {
        const wrap = makeElement("div", "empty-block");
        const illustration = makeElement("div", "empty-illustration");
        illustration.innerHTML = ICONS.emptyChat;
        wrap.append(illustration, makeElement("p", "empty-state", "Пока сообщений нет. Напиши первое!"));
        messages.replaceChildren(wrap);
        chatRenderState.set(renderKey, { signature, count: 0, ids: "", lastDay: null, data: rows });
        currentRenderedKey = renderKey;
        return;
      }

      const prevIds = prev?.ids || "";
      const idsConcat = rows.map(m => String(m.id)).join(",");

      const canAppend = !keyChanged && prev && prev.count > 0 && rows.length > prev.count
        && rows.slice(0, prev.count).map(m => String(m.id)).join(",") === prevIds;

      const wasAtBottom = messages.scrollHeight - messages.scrollTop - messages.clientHeight < 120;

      if (canAppend) {
        const newRows = rows.slice(prev.count);
        const fragment = document.createDocumentFragment();
        let lastDay = prev.lastDay ? new Date(prev.lastDay) : null;
        for (const item of newRows) {
          const itemDate = new Date(item.created_at);
          if (!lastDay || !sameDay(lastDay, itemDate)) {
            fragment.append(makeElement("div", "date-divider", dayLabel(item.created_at)));
          }
          lastDay = itemDate;
          fragment.append(await buildMessageBubble(item, kind, otherReadAt));
        }
        messages.append(fragment);
        if (wasAtBottom) messages.scrollTop = messages.scrollHeight;
        chatRenderState.set(renderKey, { signature, count: rows.length, ids: idsConcat, lastDay: rows[rows.length - 1].created_at, data: rows });
        currentRenderedKey = renderKey;
        return;
      }

      messages.classList.add("no-anim");
      const fragment = document.createDocumentFragment();
      let lastDay = null;
      for (const item of rows) {
        const itemDate = new Date(item.created_at);
        if (!lastDay || !sameDay(lastDay, itemDate)) {
          fragment.append(makeElement("div", "date-divider", dayLabel(item.created_at)));
        }
        lastDay = itemDate;
        fragment.append(await buildMessageBubble(item, kind, otherReadAt));
      }
      messages.replaceChildren(fragment);
      messages.scrollTop = messages.scrollHeight;
      requestAnimationFrame(() => messages.classList.remove("no-anim"));
      chatRenderState.set(renderKey, { signature, count: rows.length, ids: idsConcat, lastDay: rows[rows.length - 1].created_at, data: rows });
      currentRenderedKey = renderKey;
    });
  }

  async function updateReadReceipts(kind) {
    let otherReadAt = null;
    if (kind === "class") otherReadAt = await getChatReadAt("class", currentClass.id);
    else if (kind === "group" && selectedGroup) otherReadAt = await getChatReadAt("group", selectedGroup.id);
    else if (kind === "personal" && selectedPerson) otherReadAt = await getChatReadAt("private", currentClass.id, selectedPerson.id);
    if (!otherReadAt) return;
    const otherTime = new Date(otherReadAt);
    messages.querySelectorAll(".chat-message.mine").forEach(bubble => {
      const createdAt = bubble.dataset.createdAt;
      if (!createdAt) return;
      const isRead = otherTime >= new Date(createdAt);
      const receipt = bubble.querySelector(".read-receipt");
      if (!receipt) return;
      const alreadyRead = receipt.classList.contains("is-read");
      if (isRead && !alreadyRead) {
        receipt.classList.add("is-read");
        receipt.innerHTML = ICONS.checkDouble;
        receipt.title = "Прочитано";
        receipt.setAttribute("aria-label", "Прочитано");
      } else if (!isRead && alreadyRead) {
        receipt.classList.remove("is-read");
        receipt.innerHTML = ICONS.checkSingle;
        receipt.title = "Отправлено";
        receipt.setAttribute("aria-label", "Отправлено");
      }
    });
  }

  async function serializedLoad(key, loader) {
    let state = chatLoadState.get(key);
    if (state && state.promise) { state.pending = true; return state.promise; }
    if (!state) { state = { promise: null, pending: false }; chatLoadState.set(key, state); }
    state.promise = (async () => {
      try {
        do { state.pending = false; await loader(); } while (state.pending);
      } finally { state.promise = null; }
    })();
    return state.promise;
  }

  async function loadClassMessages() {
    return serializedLoad("load:class:" + currentClass.id, async () => {
      if (activeMode !== "class") return;
      const key = "class:" + currentClass.id;
      if (!loadedChats.has(key)) showMessageSkeleton();
      const { data, error } = await db.from("messages")
        .select("id, user_id, body, image_path, created_at, profiles(username, avatar_path, nickname_color, nickname_effect, role)")
        .eq("class_id", currentClass.id)
        .order("created_at", { ascending: true }).limit(150);
      if (error) throw error;
      if (activeMode !== "class") return;
      loadedChats.add(key);
      await renderMessages(data, "class");
      await markChatRead("class", currentClass.id);
      status.textContent = "Общий чат класса";
      await refreshUnreadBadges();
    });
  }

  async function loadPersonalMessages() {
    if (!selectedPerson) { showEmpty("Выбери одноклассника слева."); return; }
    const personId = selectedPerson.id;
    return serializedLoad("load:private:" + personId, async () => {
      if (activeMode !== "personal" || selectedPerson?.id !== personId) return;
      const key = "private:" + personId;
      if (!loadedChats.has(key)) showMessageSkeleton();
      const { data, error } = await db.from("private_messages")
        .select("id, sender_id, recipient_id, body, image_path, created_at")
        .eq("class_id", currentClass.id)
        .or(`and(sender_id.eq.${currentUser.id},recipient_id.eq.${personId}),and(sender_id.eq.${personId},recipient_id.eq.${currentUser.id})`)
        .order("created_at", { ascending: true }).limit(200);
      if (error) throw error;
      if (activeMode !== "personal" || selectedPerson?.id !== personId) return;
      loadedChats.add(key);
      await renderMessages(data, "personal");
      await markChatRead("private", currentClass.id, personId);
      status.textContent = "Личная переписка · " + selectedPerson.username;
      await refreshSidebar();
    });
  }

  async function loadGroupMessages() {
    if (!selectedGroup) return;
    const groupId = selectedGroup.id;
    return serializedLoad("load:group:" + groupId, async () => {
      if (activeMode !== "group" || selectedGroup?.id !== groupId) return;
      const key = "group:" + groupId;
      if (!loadedChats.has(key)) showMessageSkeleton();
      const { data, error } = await db.from("custom_chat_messages")
        .select("id, sender_id, body, image_path, created_at, profiles(username, avatar_path, nickname_color, nickname_effect, role)")
        .eq("chat_id", groupId)
        .order("created_at", { ascending: true }).limit(200);
      if (error) throw error;
      if (activeMode !== "group" || selectedGroup?.id !== groupId) return;
      loadedChats.add(key);
      await renderMessages(data, "group");
      await markChatRead("group", groupId);
      status.textContent = "Групповой чат · " + selectedGroup.name;
      await refreshUnreadBadges();
    });
  }

  // ------------------------------
  // ПЕРЕКЛЮЧЕНИЕ ЧАТОВ
  // ------------------------------
  async function openClassChat() {
    saveDraft();
    selectedPerson = null; selectedGroup = null;
    activeMode = "class";
    setActiveTab("class");
    if (window.matchMedia("(max-width: 760px)").matches) layout.classList.add("mobile-chat-open");
    setHeading(currentClass.name, "Общий чат");
    textarea.placeholder = "Напиши сообщение...";
    await loadClassMessages();
    restoreDraft();
    textarea.focus();
  }

  async function openPersonalChat(person) {
    saveDraft();
    selectedPerson = person; selectedGroup = null;
    activeMode = "personal";
    layout.classList.add("mobile-chat-open");
    setActiveTab("personal");
    await refreshSidebar();
    setHeading(person.username, "Личный чат");
    textarea.placeholder = "Сообщение для " + person.username + "...";
    await loadPersonalMessages();
    restoreDraft();
    textarea.focus();
  }

  async function openCustomChat(chat) {
    saveDraft();
    selectedGroup = chat; selectedPerson = null;
    activeMode = "group";
    layout.classList.add("mobile-chat-open");
    setActiveTab("");
    await refreshSidebar();
    const actions = makeElement("div", "heading-actions");
    actions.append(makeButton("Участники", "secondary-btn", showGroupMembers));
    if (chat.created_by === currentUser.id) {
      actions.append(makeButton("Настройки группы", "secondary-btn", groupSettings));
      actions.append(makeButton("Удалить чат", "secondary-btn", async () => {
        if (!confirm("Удалить групповой чат для всех?")) return;
        const { error } = await db.from("custom_chats").delete().eq("id", chat.id);
        if (error) { status.textContent = "Не удалось удалить: " + readableError(error); return; }
        selectedGroup = null;
        await loadCustomChats();
        await switchTab("class");
      }));
    } else {
      actions.append(makeButton("Выйти из чата", "secondary-btn", async () => {
        if (!confirm("Выйти из этого группового чата?")) return;
        const { error } = await db.rpc("remove_custom_chat_member", { p_chat_id: chat.id, p_user_id: currentUser.id });
        if (error) { status.textContent = "Не удалось выйти: " + readableError(error); return; }
        selectedGroup = null;
        await loadCustomChats();
        await switchTab("class");
      }));
    }
    setHeading(chat.name, "Групповой чат", actions);
    textarea.placeholder = "Сообщение в группу...";
    await loadGroupMessages();
    restoreDraft();
    textarea.focus();
  }

  async function switchTab(which) {
    saveDraft();
    selectedPerson = null; selectedGroup = null;
    activeMode = which;
    layout.classList.remove("mobile-chat-open");
    setActiveTab(which);
    if (which === "class") {
      textarea.placeholder = "Напиши сообщение...";
      if (window.matchMedia("(max-width: 760px)").matches) layout.classList.add("mobile-chat-open");
      await refreshSidebar();
      setHeading(currentClass.name, "Общий чат");
      await loadClassMessages();
      restoreDraft();
    } else {
      try {
        await loadClassmates();
        await refreshSidebar();
        setHeading("Личные сообщения", "Выбери собеседника слева");
        showEmpty("Выбери одноклассника слева, чтобы начать переписку.");
        status.textContent = "Личные сообщения";
        textarea.value = "";
        autoResizeTextarea();
      } catch (error) { status.textContent = "Ошибка загрузки списка: " + readableError(error); }
    }
  }

  // ------------------------------
  // ГРУППОВЫЕ ЧАТЫ
  // ------------------------------
  async function createCustomChat() {
    try {
      await loadClassmates();
      const content = makeElement("div");
      const nameField = makeElement("div", "va-field");
      nameField.append(makeElement("label", "", "Название группы"));
      const nameInput = makeElement("input");
      nameInput.placeholder = "Например, Проект по математике";
      nameInput.maxLength = 60;
      nameField.append(nameInput);
      const search = makeElement("input", "member-search");
      search.placeholder = "Поиск участников...";
      const list = makeElement("div", "member-select-list");
      const checkboxes = [];
      for (const person of classmates) {
        const label = makeElement("label", "member-select-item");
        const checkbox = makeElement("input");
        checkbox.type = "checkbox";
        checkbox.value = person.id;
        label.append(checkbox, makeElement("span", "", person.username));
        list.append(label);
        checkboxes.push({ person, label, checkbox });
      }
      search.addEventListener("input", () => {
        const q = search.value.toLowerCase();
        checkboxes.forEach(i => { i.label.hidden = !i.person.username.toLowerCase().includes(q); });
      });
      content.append(nameField, search, list);
      openModal("Создать групповой чат", content, [
        { text: "Отмена", className: "va-secondary-btn", callback: o => o.remove() },
        {
          text: "Создать", className: "va-primary-btn",
          callback: async overlay => {
            const name = nameInput.value.trim();
            if (!name) { alert("Введи название группы."); return; }
            const selectedIds = checkboxes.filter(i => i.checkbox.checked).map(i => i.person.id);
            try {
              const { data: chat, error } = await db.from("custom_chats")
                .insert({ class_id: currentClass.id, name, created_by: currentUser.id })
                .select("id, name, image_path, created_by, class_id").single();
              if (error) throw error;
              const memberIds = [...new Set([currentUser.id, ...selectedIds])];
              const { error: e } = await db.from("custom_chat_members").insert(memberIds.map(userId => ({ chat_id: chat.id, user_id: userId })));
              if (e) throw e;
              overlay.remove();
              await loadCustomChats();
              await openCustomChat(chat);
            } catch (error) { alert("Не удалось создать группу: " + readableError(error)); }
          }
        }
      ]);
    } catch (error) { status.textContent = "Ошибка создания группы: " + readableError(error); }
  }

  async function getGroupProfiles() {
    const { data, error } = await db.rpc("get_custom_chat_members", { p_chat_id: selectedGroup.id });
    if (error) throw error;
    return data || [];
  }

  async function showGroupMembers() {
    if (!selectedGroup) return;
    try {
      const profiles = await getGroupProfiles();
      const list = makeElement("div", "member-list");
      if (!profiles.length) list.append(makeElement("p", "empty-state", "Участников пока нет."));
      for (const p of profiles) {
        const item = makeElement("div", "member-item");
        item.append(await makeAvatar(p));
        const info = makeElement("div", "member-info");
        info.append(
          makeElement("div", "member-name", p.username),
          makeElement("div", "member-caption", p.id === selectedGroup.created_by ? "Создатель группы" : "Участник")
        );
        item.append(info);
        list.append(item);
      }
      openModal("Участники группы", list);
    } catch (error) { status.textContent = "Не удалось загрузить участников: " + readableError(error); }
  }

  async function manageGroupMembers() {
    if (!selectedGroup || selectedGroup.created_by !== currentUser.id) return;
    try {
      await loadClassmates();
      const profiles = await getGroupProfiles();
      const currentIds = new Set(profiles.map(p => p.id));
      const content = makeElement("div");
      const search = makeElement("input", "member-search");
      search.placeholder = "Поиск пользователя...";
      const list = makeElement("div", "member-select-list");
      const checkboxes = [];
      for (const person of classmates) {
        const label = makeElement("label", "member-select-item");
        const checkbox = makeElement("input");
        checkbox.type = "checkbox";
        checkbox.checked = currentIds.has(person.id);
        checkbox.value = person.id;
        label.append(checkbox, makeElement("span", "", person.username));
        list.append(label);
        checkboxes.push({ person, checkbox, label });
      }
      search.addEventListener("input", () => {
        const q = search.value.toLowerCase();
        checkboxes.forEach(i => { i.label.hidden = !i.person.username.toLowerCase().includes(q); });
      });
      content.append(search, list);
      openModal("Управление участниками", content, [
        { text: "Отмена", className: "va-secondary-btn", callback: o => o.remove() },
        {
          text: "Сохранить", className: "va-primary-btn",
          callback: async overlay => {
            try {
              const selectedIds = new Set(checkboxes.filter(i => i.checkbox.checked).map(i => i.person.id));
              for (const person of profiles) {
                if (person.id !== currentUser.id && !selectedIds.has(person.id)) {
                  const { error } = await db.rpc("remove_custom_chat_member", { p_chat_id: selectedGroup.id, p_user_id: person.id });
                  if (error) throw error;
                }
              }
              for (const id of selectedIds) {
                if (!currentIds.has(id)) {
                  const { error } = await db.rpc("add_custom_chat_member", { p_chat_id: selectedGroup.id, p_user_id: id });
                  if (error) throw error;
                }
              }
              overlay.remove();
              status.textContent = "Участники обновлены.";
              await showGroupMembers();
            } catch (error) { alert("Ошибка изменения участников: " + readableError(error)); }
          }
        }
      ]);
    } catch (error) { status.textContent = "Ошибка загрузки участников: " + readableError(error); }
  }

  async function groupSettings() {
    if (!selectedGroup || selectedGroup.created_by !== currentUser.id) return;
    const content = makeElement("div");
    const nameField = makeElement("div", "va-field");
    nameField.append(makeElement("label", "", "Название группы"));
    const nameInput = makeElement("input");
    nameInput.value = selectedGroup.name;
    nameInput.maxLength = 60;
    nameField.append(nameInput);
    const imageButton = makeButton("Изменить изображение группы", "va-secondary-btn", async () => {
      try {
        const file = await chooseImage();
        if (!file) return;
        const path = await uploadImage(file, `groups/${selectedGroup.id}/${currentUser.id}`);
        const { error } = await db.rpc("update_custom_chat", { p_chat_id: selectedGroup.id, p_name: nameInput.value.trim() || selectedGroup.name, p_image_path: path });
        if (error) throw error;
        selectedGroup.image_path = path;
        await loadCustomChats();
        await openCustomChat(selectedGroup);
        alert("Изображение группы обновлено.");
      } catch (error) { alert(readableError(error)); }
    });
    const membersButton = makeButton("Управление участниками", "va-secondary-btn", async () => { await manageGroupMembers(); });
    content.append(nameField, imageButton, membersButton);
    openModal("Настройки группы", content, [
      { text: "Закрыть", className: "va-secondary-btn", callback: o => o.remove() },
      {
        text: "Сохранить", className: "va-primary-btn",
        callback: async overlay => {
          try {
            const name = nameInput.value.trim();
            if (!name) { alert("Название группы не может быть пустым."); return; }
            const { error } = await db.rpc("update_custom_chat", { p_chat_id: selectedGroup.id, p_name: name, p_image_path: selectedGroup.image_path || null });
            if (error) throw error;
            selectedGroup.name = name;
            overlay.remove();
            await loadCustomChats();
            await openCustomChat(selectedGroup);
            status.textContent = "Настройки сохранены.";
          } catch (error) { alert(readableError(error)); }
        }
      }
    ]);
  }

  async function deleteMessage(id, kind) {
    if (!confirm("Удалить это сообщение?")) return;
    const table = kind === "class" ? "messages" : kind === "personal" ? "private_messages" : "custom_chat_messages";
    const { error } = await db.from(table).delete().eq("id", id);
    if (error) { status.textContent = "Не удалось удалить сообщение: " + readableError(error); return; }
    if (kind === "class") await loadClassMessages();
    else if (kind === "personal") await loadPersonalMessages();
    else await loadGroupMessages();
  }

  // ------------------------------
  // ОТПРАВКА
  // ------------------------------
  composer.addEventListener("submit", async event => {
    event.preventDefault();
    const body = textarea.value.trim();
    const files = selectedFiles.slice();
    if (!body && !files.length) return;
    if (body.length > 2000) { status.textContent = "Сообщение слишком длинное."; return; }
    if (activeMode === "personal" && !selectedPerson) { status.textContent = "Сначала выбери собеседника."; return; }
    if (activeMode === "group" && !selectedGroup) { status.textContent = "Сначала выбери групповой чат."; return; }
    sendBtn.disabled = true;
    try {
      let folder;
      if (activeMode === "class") folder = `class/${currentClass.id}/${currentUser.id}`;
      else if (activeMode === "group") folder = `groups/${selectedGroup.id}/${currentUser.id}`;
      else folder = `private/${currentClass.id}/${currentUser.id}/${selectedPerson.id}`;

      const basePayload = activeMode === "class"
        ? { class_id: currentClass.id, user_id: currentUser.id }
        : activeMode === "personal"
          ? { class_id: currentClass.id, sender_id: currentUser.id, recipient_id: selectedPerson.id }
          : { chat_id: selectedGroup.id, sender_id: currentUser.id };
      const table = activeMode === "class" ? "messages" : activeMode === "personal" ? "private_messages" : "custom_chat_messages";

      if (files.length === 0) {
        const { error } = await db.from(table).insert({ ...basePayload, body: body || null, image_path: null });
        if (error) throw error;
      } else {
        for (let i = 0; i < files.length; i++) {
          const path = await uploadChatMedia(files[i], folder);
          const payload = { ...basePayload, body: i === 0 ? (body || null) : null, image_path: path };
          const { error } = await db.from(table).insert(payload);
          if (error) throw error;
        }
      }

      textarea.value = "";
      drafts.delete(chatKey());
      selectedFiles = [];
      clearAttachmentPreview();
      if (window.celebrateMessage) window.celebrateMessage();
      autoResizeTextarea();
      if (activeMode === "class") await loadClassMessages();
      else if (activeMode === "personal") await loadPersonalMessages();
      else await loadGroupMessages();
    } catch (error) {
      status.textContent = "Ошибка отправки: " + readableError(error);
    } finally {
      sendBtn.disabled = false;
      if (document.activeElement?.tagName !== "TEXTAREA") textarea.focus();
    }
  });

  // ------------------------------
  // СТАРТ
  // ------------------------------
  const initialLoads = await Promise.allSettled([
    loadClassmates(),
    loadCustomChats(),
    loadPresence()
  ]);
  if (initialLoads.some(r => r.status === "rejected")) {
    status.textContent = "Часть данных не загрузилась, но чат работает.";
  }
  try { await refreshSidebar(); } catch (err) { console.warn("Sidebar error:", err); }

  if (window.matchMedia("(max-width: 760px)").matches) {
    layout.classList.remove("mobile-chat-open");
    setHeading("Мои чаты", "Выбери чат, чтобы открыть переписку");
    showEmpty("Выбери чат из списка, чтобы увидеть сообщения.");
    status.textContent = "Список чатов";
  } else {
    setHeading(currentClass.name, "Общий чат");
    await loadClassMessages();
  }

  if (currentProfile.role === "student") {
    try {
      const calls = await loadMyCalls();
      const unacknowledged = calls.filter(c => !c.acknowledged_at);
      if (unacknowledged.length > 0) {
        setTimeout(() => {
          openCallsModal();
          status.textContent = `У тебя ${unacknowledged.length} непрочитанн${unacknowledged.length === 1 ? "ый вызов" : "ых вызовов"} от учителя.`;
        }, 500);
      }
    } catch (err) { console.warn("Check calls:", err); }
  }

  if (getNotificationsEnabled()) {
    requestNotificationPermission().catch(() => {});
  }

  presenceRefreshTimer = setInterval(() => { if (!document.hidden) renderPresencePanel(); }, 60 * 1000);

  // Следим за составом класса: если аккаунт удалили или убрали из класса, выходим сразу,
  // а у остальных список людей и групп обновляется без перезагрузки.
  let lastMemberKey = null, lastGroupKey = null, watching = false;
  const isAuthGone = err => err && (err.status === 401 || /jwt|sub claim|not authenticated/i.test(err.message || ""));
  async function membershipTick() {
    if (document.hidden || watching || !currentClass || !currentUser) return;
    watching = true;
    try {
      const { data: rows, error } = await db.from("class_members").select("user_id").eq("class_id", currentClass.id);
      if (error) {
        if (isAuthGone(error)) await forceLogout("Твой аккаунт больше недоступен. Войди заново.");
        return;
      }
      const ids = new Set((rows || []).map(r => r.user_id));
      if (!ids.has(currentUser.id)) {
        const { data: me, error: meErr } = await db.from("profiles").select("id").eq("id", currentUser.id).maybeSingle();
        if (meErr && !isAuthGone(meErr)) return;
        await forceLogout(me ? "Тебя убрали из класса " + currentClass.name + "." : "Твой аккаунт удалён администратором.");
        return;
      }
      const memberKey = [...ids].sort().join(",");
      if (lastMemberKey !== null && memberKey !== lastMemberKey) {
        await loadClassmates();
        if (selectedPerson && !classmates.some(p => p.id === selectedPerson.id)) await switchTab("class");
        await refreshSidebar();
      }
      lastMemberKey = memberKey;

      const { data: chats, error: chatsErr } = await db.from("custom_chats").select("id").eq("class_id", currentClass.id);
      if (!chatsErr) {
        const groupKey = (chats || []).map(c => c.id).sort().join(",");
        if (lastGroupKey !== null && groupKey !== lastGroupKey) {
          await loadCustomChats();
          if (selectedGroup && !customChats.some(c => c.id === selectedGroup.id)) await switchTab("class");
          await refreshSidebar();
        }
        lastGroupKey = groupKey;
      }
    } catch (err) {
      console.warn("Проверка состава класса:", err);
    } finally {
      watching = false;
    }
  }
  membershipTimer = setInterval(membershipTick, 15 * 1000);
  window.__vaMembershipTick = membershipTick;
  if (!window.__vaMembershipVis) {
    window.__vaMembershipVis = true;
    document.addEventListener("visibilitychange", () => { if (!document.hidden) window.__vaMembershipTick && window.__vaMembershipTick(); });
  }
  membershipTick();

  // ------------------------------
  // REALTIME
  // ------------------------------
  const reloadClass = debounce(() => loadClassMessages().catch(error => { status.textContent = readableError(error); }), 250);
  const reloadPersonal = debounce(() => Promise.resolve(loadPersonalMessages()).catch(error => { status.textContent = readableError(error); }), 250);
  const reloadGroup = debounce(() => Promise.resolve(loadGroupMessages()).catch(error => { status.textContent = readableError(error); }), 250);

  realtimeChannel = db
    .channel("va-chat-" + currentClass.id + "-" + currentUser.id)
    .on("postgres_changes", { event: "INSERT", schema: "public", table: "messages", filter: "class_id=eq." + currentClass.id }, payload => {
      const item = payload.new;
      if (item && item.user_id !== currentUser.id) {
        const sender = classmates.find(p => p.id === item.user_id);
        notify(
          "Новое сообщение в классе",
          (sender?.username ? sender.username + ": " : "") + (item.body || "📎 Файл"),
          "class-" + item.id
        );
      }
      if (activeMode === "class") {
        reloadClass();
      } else {
        refreshUnreadBadges();
      }
    })
    .on("postgres_changes", { event: "UPDATE", schema: "public", table: "messages", filter: "class_id=eq." + currentClass.id }, () => {
      if (activeMode === "class") reloadClass();
    })
    .on("postgres_changes", { event: "DELETE", schema: "public", table: "messages", filter: "class_id=eq." + currentClass.id }, () => {
      if (activeMode === "class") reloadClass();
    })
    .on("postgres_changes", { event: "INSERT", schema: "public", table: "private_messages", filter: "class_id=eq." + currentClass.id }, payload => {
      const item = payload.new;
      if (!item) return;
      if (item.recipient_id === currentUser.id) {
        const sender = classmates.find(p => p.id === item.sender_id);
        notify(
          "Личное сообщение",
          (sender?.username ? sender.username + ": " : "") + (item.body || "📎 Файл"),
          "dm-" + item.id
        );
      }
      if (activeMode === "personal" && selectedPerson && (
        (item.sender_id === currentUser.id && item.recipient_id === selectedPerson.id) ||
        (item.sender_id === selectedPerson.id && item.recipient_id === currentUser.id)
      )) reloadPersonal();
      else scheduleSidebarRefresh();
    })
    .on("postgres_changes", { event: "UPDATE", schema: "public", table: "private_messages", filter: "class_id=eq." + currentClass.id }, () => {
      if (activeMode === "personal") reloadPersonal();
    })
    .on("postgres_changes", { event: "DELETE", schema: "public", table: "private_messages", filter: "class_id=eq." + currentClass.id }, () => {
      if (activeMode === "personal") reloadPersonal();
    })
    .on("postgres_changes", { event: "*", schema: "public", table: "custom_chat_messages" }, payload => {
      const item = payload.new || payload.old;
      if (activeMode === "group" && selectedGroup && item?.chat_id === selectedGroup.id) reloadGroup();
      else refreshUnreadBadges();
    })
    .on("postgres_changes", { event: "*", schema: "public", table: "chat_read_states" }, payload => {
      const state = payload.new || payload.old;
      if (!state || state.user_id === currentUser.id) return;
      if (
        (state.chat_type === "class" && state.chat_id === currentClass.id && activeMode === "class") ||
        (state.chat_type === "group" && selectedGroup?.id === state.chat_id && activeMode === "group") ||
        (state.chat_type === "private" && selectedPerson?.id === state.user_id && state.peer_id === currentUser.id && activeMode === "personal")
      ) {
        if (activeMode === "class") updateReadReceipts("class");
        else if (activeMode === "group") updateReadReceipts("group");
        else if (activeMode === "personal") updateReadReceipts("personal");
      }
      scheduleSidebarRefresh();
    })
    .on("postgres_changes", { event: "INSERT", schema: "public", table: "teacher_calls", filter: "class_id=eq." + currentClass.id }, payload => {
      const call = payload.new;
      if (!call) return;
      if (currentProfile.role === "student" && call.student_id === currentUser.id) {
        status.textContent = "У тебя новый вызов от учителя. Открой «Вызовы».";
        notify("Вызов от учителя", call.reason || "Тебя вызывают", "call-" + call.id);
        openCallsModal();
      } else if (currentProfile.role === "teacher" && call.teacher_id === currentUser.id) {
        status.textContent = "Вызов ученику отправлен.";
      }
    })
    .on("postgres_changes", { event: "UPDATE", schema: "public", table: "teacher_calls", filter: "class_id=eq." + currentClass.id }, payload => {
      const call = payload.new;
      if (!call) return;
      if (currentProfile.role === "teacher" && call.teacher_id === currentUser.id && call.acknowledged_at) {
        status.textContent = "✓ Ученик прочитал вызов";
      }
      if (currentProfile.role === "student" && call.student_id === currentUser.id) {
        status.textContent = "Статус вызова обновлён.";
      }
    })
    .on("postgres_changes", { event: "*", schema: "public", table: "school_presence" }, () => {
      loadPresence().then(() => renderPresencePanel()).catch(error => {
        status.textContent = "Не удалось обновить присутствие: " + readableError(error);
      });
    })
    .on("postgres_changes", { event: "INSERT", schema: "public", table: "va_admin_effects", filter: "class_id=eq." + currentClass.id }, payload => {
      const effect = payload.new;
      if (effect && effect.effect === "shake" && effect.actor_id !== currentUser.id) applyGlobalChatShake();
    })
    .subscribe(state => {
      if (state === "SUBSCRIBED") status.textContent = "Онлайн · " + currentProfile.username;
      else if (state === "CHANNEL_ERROR") status.textContent = "Не удалось подключить обновления чата.";
    });
}

// ======================================
// АДМИН-ПАНЕЛЬ (нужны admin_setup.sql и admin_setup_2.sql в Supabase)
// ======================================

ICONS.shield = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="M9 12l2 2 4-4"/></svg>';

async function loadAdminFlag() {
  if (!currentProfile) return;
  try {
    const { data, error } = await db.rpc("am_i_admin");
    currentProfile.isAdmin = !error && data === true;
  } catch (_) {
    currentProfile.isAdmin = false;
  }
}

async function adminRpc(name, args) {
  const { data, error } = await db.rpc(name, args || {});
  if (error) throw error;
  return data;
}

function adminErrorText(err) {
  const text = err?.message || "";
  if (/could not find the function|does not exist|schema cache/i.test(text)) return "Админ-функции не установлены или устарели. Выполни admin_setup.sql и admin_setup_2.sql в Supabase → SQL Editor.";
  if (/forbidden/i.test(text)) return "Нет прав администратора.";
  return readableError(err);
}

function openAdminPanel() {
  const content = makeElement("div", "admin-panel");
  const tabsRow = makeElement("div", "admin-tabs");
  const view = makeElement("div", "admin-view");
  content.append(tabsRow, view);
  const modal = openModal("Админ-панель", content);
  modal.modal.classList.add("admin-modal");

  const TABS = [
    ["stats", "Обзор", renderStats],
    ["users", "Люди", renderUsers],
    ["classes", "Классы", renderClasses],
    ["groups", "Группы", renderGroups],
    ["messages", "Сообщения", renderMessages],
    ["fun", "Розыгрыши", renderFun]
  ];
  let token = 0;
  const tabButtons = {};

  function showError(err) {
    view.replaceChildren(makeElement("p", "admin-error", adminErrorText(err)));
  }
  async function openTab(key) {
    const my = ++token;
    Object.entries(tabButtons).forEach(([k, b]) => b.classList.toggle("active", k === key));
    view.replaceChildren(makeElement("p", "admin-muted", "Загрузка…"));
    const render = TABS.find(t => t[0] === key)[2];
    try { await render(() => my === token); } catch (err) { if (my === token) showError(err); }
  }
  TABS.forEach(([key, label]) => {
    const b = makeButton(label, "admin-tab", () => openTab(key));
    tabButtons[key] = b;
    tabsRow.append(b);
  });

  // кнопка с подтверждением и вызовом RPC; onDone вызывается после успеха
  function dangerButton(label, confirmText, rpcName, args, onDone) {
    const btn = makeButton(label, "admin-btn-sm danger", async () => {
      if (!confirm(confirmText)) return;
      btn.disabled = true;
      try {
        await adminRpc(rpcName, args);
        onDone();
      } catch (err) { alert(adminErrorText(err)); btn.disabled = false; }
    });
    return btn;
  }

  async function renderFun(alive) {
    const card = makeElement("section", "admin-fun-card");
    card.append(makeElement("div","admin-fun-icon","⚡"),makeElement("h3","","Управление эффектами"),
      makeElement("p","admin-muted","Лёгкие визуальные приколы для всех участников твоего класса. Эффект не меняет сообщения и исчезает сам."));
    const shakeBtn = makeButton("🌪 Встряхнуть чат у всех","admin-fun-shake",async()=>{
      shakeBtn.disabled=true; shakeBtn.textContent="Отправляем эффект…";
      try {
        await adminRpc("admin_trigger_chat_effect",{p_class_id:currentClass.id,p_effect:"shake"});
        shakeBtn.textContent="✓ Эффект отправлен всем";
        setTimeout(()=>{if(shakeBtn.isConnected){shakeBtn.disabled=false;shakeBtn.textContent="🌪 Встряхнуть чат у всех";}},1800);
      } catch(err) { alert(adminErrorText(err)); shakeBtn.disabled=false; shakeBtn.textContent="🌪 Встряхнуть чат у всех"; }
    });
    card.append(shakeBtn,makeElement("p","admin-fun-hint","Действует около секунды. Повторный запуск ограничен сервером."));
    if(alive()) view.replaceChildren(card);
  }

  async function renderStats(alive) {
    const st = await adminRpc("admin_stats");
    if (!alive()) return;
    const items = [
      ["Пользователи", st.users], ["Учителя", st.teachers], ["Ученики", st.students], ["Админы", st.admins],
      ["Классы", st.classes], ["Сообщения в классах", st.messages], ["Личные сообщения", st.private_messages], ["Сообщения в группах", st.group_messages]
    ];
    const grid = makeElement("div", "admin-stats");
    items.forEach(([label, value]) => {
      const card = makeElement("div", "admin-stat");
      card.append(makeElement("div", "admin-stat-value", String(value ?? 0)), makeElement("div", "admin-stat-label", label));
      grid.append(card);
    });
    const purge = makeButton("Удалить недорегистрированные аккаунты", "admin-btn-sm danger", async () => {
      if (!confirm("Удалить аккаунты, у которых так и не создался профиль (старше 10 минут)? Обычно это «хвосты» неудачной регистрации.")) return;
      purge.disabled = true;
      try {
        const n = await adminRpc("admin_purge_incomplete");
        alert("Удалено аккаунтов: " + (n || 0));
        openTab("stats");
      } catch (err) { alert(adminErrorText(err)); purge.disabled = false; }
    });
    view.replaceChildren(grid, makeElement("p", "admin-muted", "Уборка мусора после неудачных регистраций:"), purge);
  }

  async function renderUsers(alive) {
    const bar = makeElement("div", "admin-toolbar");
    const search = makeElement("input", "admin-input");
    search.type = "search"; search.placeholder = "Поиск по имени…"; search.maxLength = 40;
    const filter = makeElement("select", "admin-input");
    [["all", "Все"], ["admin", "Админы"], ["teacher", "Учителя"], ["student", "Ученики"], ["none", "Без класса"]].forEach(([v, t]) => {
      const o = makeElement("option", "", t); o.value = v; filter.append(o);
    });
    bar.append(search, filter);
    const list = makeElement("div", "admin-list");
    view.replaceChildren(bar, list);
    let rows = [];

    function paint() {
      const f = filter.value;
      const shown = rows.filter(u => f === "all" || (f === "admin" ? u.is_admin : f === "none" ? !u.classes : u.role === f));
      list.replaceChildren();
      if (!shown.length) list.append(makeElement("p", "admin-muted", "Никого не найдено."));
      shown.forEach(u => {
        const row = makeElement("div", "admin-row");
        const av = makeElement("div", "admin-avatar", initials(u.username));
        av.style.background = `hsl(${avatarHue(u.username)} 60% 45%)`;
        const info = makeElement("div", "admin-info");
        const name = makeElement("div", "admin-name", u.username);
        if (u.is_admin) name.append(makeElement("span", "admin-badge", "админ"));
        info.append(name, makeElement("div", "admin-sub", (u.role === "teacher" ? "Учитель" : "Ученик") + " · " + (u.classes || "без класса")));
        row.append(av, info);
        const self = u.id === currentUser.id;
        const actions = makeElement("div", "admin-actions");
        const toggle = makeButton(u.is_admin ? "Снять права" : "Сделать админом", "admin-btn-sm" + (u.is_admin ? " danger" : ""), async () => {
          if (!confirm(u.is_admin ? `Снять права админа с «${u.username}»?` : `Сделать «${u.username}» админом?`)) return;
          toggle.disabled = true;
          try {
            await adminRpc("admin_set_admin", { p_user: u.id, p_make: !u.is_admin });
            u.is_admin = !u.is_admin;
            paint();
          } catch (err) { alert(adminErrorText(err)); toggle.disabled = false; }
        });
        const del = dangerButton("Удалить",
          `Удалить аккаунт «${u.username}» навсегда?\n\nОн сразу пропадёт из всех классов и групп, а его сообщения будут удалены. Отменить нельзя.`,
          "admin_delete_user", { p_user: u.id },
          () => { rows = rows.filter(x => x !== u); paint(); });
        if (self) { toggle.disabled = true; del.disabled = true; toggle.title = del.title = "Это ты"; }
        actions.append(toggle, del);
        row.append(actions);
        list.append(row);
      });
    }
    async function load() {
      try {
        rows = (await adminRpc("admin_list_users", { p_search: search.value.trim() })) || [];
        if (alive()) paint();
      } catch (err) { if (alive()) showError(err); }
    }
    search.addEventListener("input", debounce(load, 300));
    filter.addEventListener("change", paint);
    await load();
  }

  async function renderClasses(alive) {
    const rows = (await adminRpc("admin_list_classes")) || [];
    if (!alive()) return;
    const list = makeElement("div", "admin-list");
    if (!rows.length) list.append(makeElement("p", "admin-muted", "Классов пока нет."));
    rows.forEach(c => {
      const row = makeElement("div", "admin-row");
      const info = makeElement("div", "admin-info");
      info.append(makeElement("div", "admin-name", c.name), makeElement("div", "admin-sub", (c.teachers ? "Учитель: " + c.teachers + " · " : "") + "участников: " + c.members));
      row.append(info);
      row.append(dangerButton("Удалить класс",
        `Удалить класс «${c.name}»?\n\nУдалятся вся переписка класса, групповые чаты и вызовы. Аккаунты участников останутся, но будут без класса. Отменить нельзя.`,
        "admin_delete_class", { p_id: String(c.id) }, () => row.remove()));
      list.append(row);
    });
    view.replaceChildren(list);
  }

  async function renderGroups(alive) {
    const rows = (await adminRpc("admin_list_groups")) || [];
    if (!alive()) return;
    const list = makeElement("div", "admin-list");
    if (!rows.length) list.append(makeElement("p", "admin-muted", "Групповых чатов пока нет."));
    rows.forEach(g => {
      const row = makeElement("div", "admin-row");
      const info = makeElement("div", "admin-info");
      info.append(
        makeElement("div", "admin-name", g.name || "(без названия)"),
        makeElement("div", "admin-sub", (g.class_name ? "Класс " + g.class_name + " · " : "") + "участников: " + g.members + (g.creator ? " · создал " + g.creator : ""))
      );
      row.append(info);
      row.append(dangerButton("Удалить",
        `Удалить группу «${g.name}» вместе со всеми сообщениями?`,
        "admin_delete_group", { p_id: String(g.id) }, () => row.remove()));
      list.append(row);
    });
    view.replaceChildren(list);
  }

  async function renderMessages(alive) {
    const rows = (await adminRpc("admin_recent_messages", { p_limit: 40 })) || [];
    if (!alive()) return;
    const list = makeElement("div", "admin-list");
    list.append(makeElement("p", "admin-muted", "Последние сообщения в классных чатах. Удаление необратимо."));
    if (!rows.length) list.append(makeElement("p", "admin-muted", "Сообщений пока нет."));
    rows.forEach(m => {
      const row = makeElement("div", "admin-row");
      const info = makeElement("div", "admin-info");
      const body = (m.body || "").trim();
      info.append(
        makeElement("div", "admin-name", (m.username || "?") + (m.class_name ? " · " + m.class_name : "")),
        makeElement("div", "admin-msg", body ? (body.length > 160 ? body.slice(0, 160) + "…" : body) : (m.image_path ? "📎 вложение" : "(пусто)")),
        makeElement("div", "admin-sub", new Date(m.created_at).toLocaleString("ru-RU"))
      );
      row.append(info);
      row.append(dangerButton("Удалить", "Удалить это сообщение для всех?", "admin_delete_message", { p_id: String(m.id) }, () => row.remove()));
      list.append(row);
    });
    view.replaceChildren(list);
  }

  openTab("stats");
}

// ======================================
// ВЫХОД / ИНИЦИАЛИЗАЦИЯ
// ======================================

async function logout() {
  stopSnow();
  if (presenceRefreshTimer) { clearInterval(presenceRefreshTimer); presenceRefreshTimer = null; }
  if (membershipTimer) { clearInterval(membershipTimer); membershipTimer = null; }
  if (realtimeChannel) { try { await db.removeChannel(realtimeChannel); } catch (_) {} realtimeChannel = null; }
  try { await db.auth.signOut(); } catch (_) {}
  currentUser = null; currentProfile = null; currentClass = null;
  localStorage.removeItem("vachat_class_id");
  location.reload();
}

// выход с сообщением, которое покажется на экране входа после перезагрузки
async function forceLogout(message) {
  try { localStorage.setItem("vachat_notice", message); } catch (_) {}
  await logout();
}

async function init() {
  try {
    const { data, error } = await db.auth.getSession();
    if (error) throw error;
    if (!data.session) return;

    currentUser = data.session.user;
    const { data: profile, error: profileError } = await db.from("profiles")
      .select("id, username, role, avatar_path, nickname_color, nickname_effect").eq("id", currentUser.id).single();
    if (profileError) {
      if (profileError.code === "PGRST116") {   // профиля нет: аккаунт удалён
        try { await db.auth.signOut(); } catch (_) {}
        showMessage("Этот аккаунт удалён. Зарегистрируйся заново.", "error");
        return;
      }
      throw profileError;
    }
    currentProfile = profile;

    const savedClassId = localStorage.getItem("vachat_class_id");
    if (savedClassId) {
      const { data: membership, error: mErr } = await db.from("class_members")
        .select("class_id").eq("class_id", savedClassId).eq("user_id", currentUser.id).maybeSingle();
      if (mErr) throw mErr;
      if (membership) {
        const { data: savedClass, error: cErr } = await db.from("classes")
          .select("id, name").eq("id", savedClassId).single();
        if (cErr) throw cErr;
        currentClass = { id: savedClass.id, name: savedClass.name };
        try {
          await showMessenger();
          return;
        } catch (err) {
          console.error("showMessenger error:", err);
          showMessage("Не удалось открыть мессенджер: " + readableError(err), "error");
          return;
        }
      }
      localStorage.removeItem("vachat_class_id");
    }

    const existingCard = document.querySelector(".auth-card");
    if (existingCard && existingCard.parentElement !== app) app.append(existingCard);
    className.value = "";
    classPassword.value = "";
    username.value = profile.username;
    role.value = profile.role;
    setMode("login");
    showMessage("Ты уже вошёл в аккаунт. Введи класс и пароль.", "success");
  } catch (error) {
    console.error("init error:", error);
    showMessage(readableError(error), "error");
  }
}

setMode("login");
try {
  const notice = localStorage.getItem("vachat_notice");
  if (notice) { localStorage.removeItem("vachat_notice"); showMessage(notice, "error"); }
} catch (_) {}
init().finally(() => finishSplash());

/* =====================================================
   NEW YEAR: интерактив (ёлка, салют, тосты)
   ===================================================== */

// Эффекты (ёлка, салют, снежки, гирлянда) — часть новогодней темы, отдельная кнопка больше не нужна
const newYearEnabled = true;

function isNewYearTheme() {
  return document.documentElement.dataset.theme === "newyear";
}

/* --- Ёлка в углу --- */
function ensureTree() {
  if (!isNewYearTheme() || !newYearEnabled) {
    document.querySelector(".va-tree")?.remove();
    return;
  }
  const existing = document.querySelector(".va-tree");
  if (existing) {
    if (!document.body.contains(existing)) document.body.append(existing);
    return;
  }
  if (document.querySelector(".va-tree")) return;
  const tree = document.createElement("div");
  tree.className = "va-tree";
  tree.setAttribute("role", "button");
  tree.setAttribute("aria-label", "Ёлка — нажми, чтобы запустить салют");
  tree.innerHTML = `
    <svg viewBox="0 0 120 160" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="treeLayer1" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#22c55e"/>
          <stop offset="1" stop-color="#15803d"/>
        </linearGradient>
        <linearGradient id="treeLayer2" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#16a34a"/>
          <stop offset="1" stop-color="#166534"/>
        </linearGradient>
        <linearGradient id="treeLayer3" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#15803d"/>
          <stop offset="1" stop-color="#14532d"/>
        </linearGradient>
        <radialGradient id="treeSnow" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stop-color="rgba(255,255,255,0.9)"/>
          <stop offset="1" stop-color="rgba(255,255,255,0)"/>
        </radialGradient>
      </defs>

      <!-- Тень -->
      <ellipse cx="60" cy="156" rx="34" ry="6" fill="rgba(0,0,0,0.35)"/>

      <!-- Ствол -->
      <rect x="54" y="128" width="12" height="22" rx="3" fill="#78350f"/>
      <rect x="56" y="128" width="4" height="22" fill="#92400e" opacity="0.7"/>

      <!-- Нижний слой -->
      <polygon points="60,80 10,138 110,138" fill="url(#treeLayer3)"/>
      <!-- Средний слой -->
      <polygon points="60,52 18,110 102,110" fill="url(#treeLayer2)"/>
      <!-- Верхний слой -->
      <polygon points="60,20 26,84 94,84" fill="url(#treeLayer1)"/>

      <!-- Снег на ветках -->
      <path d="M18 110 Q30 104 40 110 T60 110 T80 110 T102 110" stroke="rgba(255,255,255,0.65)" stroke-width="3" fill="none" stroke-linecap="round"/>
      <path d="M26 84 Q36 78 46 84 T66 84 T94 84" stroke="rgba(255,255,255,0.55)" stroke-width="2.5" fill="none" stroke-linecap="round"/>

      <!-- Звезда (позиция задаётся через абсолютные координаты, без transform) -->
      <g class="tree-star">
        <polygon points="60,4 64,14 74,14 66,20 69,30 60,24 51,30 54,20 46,14 56,14"
                 fill="#fbbf24" stroke="#f59e0b" stroke-width="1"/>
        <circle cx="60" cy="17" r="3" fill="#fff" opacity="0.85"/>
      </g>

      <!-- Игрушки и гирлянда -->
      <circle class="tree-light" cx="40" cy="120" r="3.5" fill="#e11d48" color="#e11d48"/>
      <circle class="tree-light" cx="80" cy="122" r="3.5" fill="#fbbf24" color="#fbbf24"/>
      <circle class="tree-light" cx="54" cy="132" r="3" fill="#3b82f6" color="#3b82f6"/>
      <circle class="tree-light" cx="66" cy="134" r="3" fill="#22c55e" color="#22c55e"/>
      <circle class="tree-light" cx="34" cy="96" r="3" fill="#fbbf24" color="#fbbf24"/>
      <circle class="tree-light" cx="86" cy="98" r="3" fill="#e11d48" color="#e11d48"/>
      <circle class="tree-light" cx="60" cy="70" r="2.8" fill="#3b82f6" color="#3b82f6"/>
      <circle class="tree-light" cx="46" cy="60" r="2.5" fill="#fbbf24" color="#fbbf24"/>
      <circle class="tree-light" cx="74" cy="62" r="2.5" fill="#22c55e" color="#22c55e"/>
      <circle class="tree-light" cx="60" cy="44" r="2.2" fill="#e11d48" color="#e11d48"/>

      <!-- Подарки под ёлкой -->
      <rect x="18" y="144" width="14" height="10" rx="2" fill="#e11d48"/>
      <rect x="18" y="148" width="14" height="3" fill="#fbbf24"/>
      <rect x="24" y="144" width="3" height="10" fill="#fbbf24"/>

      <rect x="84" y="146" width="12" height="8" rx="2" fill="#3b82f6"/>
      <rect x="84" y="149" width="12" height="2.5" fill="#fff"/>
      <rect x="89" y="146" width="2.5" height="8" fill="#fff"/>

      <rect x="36" y="148" width="10" height="7" rx="1.5" fill="#22c55e"/>
      <rect x="36" y="151" width="10" height="2" fill="#fbbf24"/>
      <rect x="40" y="148" width="2" height="7" fill="#fbbf24"/>
    </svg>
  `;
  tree.addEventListener("click", () => {
    treeClicks += 1;
    tree.classList.remove("poke"); void tree.offsetWidth; tree.classList.add("poke");
    if (treeClicks === 1) {
      launchFireworks(window.innerWidth / 2, window.innerHeight / 2, 3);
      showToast("🎄 С Новым годом!", "Счастья, здоровья и хороших оценок!");
    } else {
      const r = tree.getBoundingClientRect();
      launchFireworks(r.left + r.width / 2, r.top, 1);
    }
    if (treeClicks >= 30) { treeClicks = 0; flySanta(); }
  });
  document.body.append(tree);
}

/* --- Снег на земле --- */
function ensureSnowGround() {
  ensureGarland();
  ensureSnowPile();
  if (!isNewYearTheme() || !newYearEnabled) {
    document.querySelector(".va-snow-ground")?.remove();
    return;
  }
  if (document.querySelector(".va-snow-ground")) return;
  const g = document.createElement("div");
  g.className = "va-snow-ground";
  document.body.append(g);
}

/* --- Салют --- */
function launchFireworks(x, y, count = 1) {
  if (!isNewYearTheme() || !newYearEnabled) return;
  const colors = ["#fbbf24", "#e11d48", "#22c55e", "#3b82f6", "#f472b6", "#fff"];
  for (let n = 0; n < count; n++) {
    const cx = x + (Math.random() - 0.5) * 160;
    const cy = y + (Math.random() - 0.5) * 160;
    for (let i = 0; i < 18; i++) {
      const p = document.createElement("div");
      p.className = "va-firework";
      const angle = (Math.PI * 2 * i) / 18 + Math.random() * 0.3;
      const dist = 60 + Math.random() * 80;
      p.style.left = cx + "px";
      p.style.top = cy + "px";
      p.style.background = colors[Math.floor(Math.random() * colors.length)];
      p.style.boxShadow = "0 0 8px currentColor";
      p.style.color = p.style.background;
      p.style.setProperty("--dx", Math.cos(angle) * dist + "px");
      p.style.setProperty("--dy", Math.sin(angle) * dist + "px");
      p.style.animationDelay = (n * 120) + "ms";
      document.body.append(p);
      setTimeout(() => p.remove(), 1200 + n * 120);
    }
  }
}

/* --- Гирлянда через весь верх экрана --- */
let _garlandW = 0;
function ensureGarland() {
  const existing = document.querySelector(".va-garland");
  if (!isNewYearTheme()) { existing?.remove(); _garlandW = 0; return; }
  buildGarland();
}
function buildGarland() {
  const w = Math.max(320, window.innerWidth);
  let el = document.querySelector(".va-garland");
  if (el && _garlandW === w) return;
  _garlandW = w;
  if (!el) { el = document.createElement("div"); el.className = "va-garland"; el.setAttribute("aria-hidden", "true"); document.body.append(el); }
  const colors = ["#e11d48", "#fbbf24", "#22c55e", "#3b82f6", "#f472b6"];
  const seg = 120, sag = 14, top = 3;
  let wire = "M0 " + top, bulbs = "", n = 0;
  for (let x = 0; x < w + seg; x += seg) {
    wire += ` Q${x + seg / 2} ${top + sag * 2} ${x + seg} ${top}`;
    for (let k = 1; k <= 4; k++) {
      const t = k / 5, mt = 1 - t;
      const px = mt * mt * x + 2 * mt * t * (x + seg / 2) + t * t * (x + seg);
      const py = mt * mt * top + 2 * mt * t * (top + sag * 2) + t * t * top;
      const c = colors[n % colors.length];
      bulbs += `<g class="gb gb${n % 3}" style="color:${c}"><rect x="${(px - 1.6).toFixed(1)}" y="${py.toFixed(1)}" width="3.2" height="3" fill="#1f2937"/><ellipse cx="${px.toFixed(1)}" cy="${(py + 7).toFixed(1)}" rx="3.4" ry="4.6" fill="${c}"/></g>`;
      n++;
    }
  }
  el.innerHTML = `<svg width="${w}" height="${top + sag + 14}" viewBox="0 0 ${w} ${top + sag + 14}" xmlns="http://www.w3.org/2000/svg"><path d="${wire}" stroke="#1f2937" stroke-width="1.4" fill="none"/>${bulbs}</svg>`;
}
window.addEventListener("resize", debounce(() => { if (isNewYearTheme()) buildGarland(); }, 200));

/* --- Дед Мороз на санях (чёрный силуэт) --- */
let treeClicks = 0;
let santaFlying = false;
const SANTA_SVG = `
<svg viewBox="0 0 480 170" xmlns="http://www.w3.org/2000/svg" fill="#000" stroke="none">
  <defs>
    <g id="vaDeer">
      <ellipse cx="0" cy="0" rx="28" ry="12"/>
      <path d="M16 -6 L33 -27 L43 -22 L30 4 Z"/>
      <ellipse cx="47" cy="-27" rx="11" ry="6.5" transform="rotate(-18 47 -27)"/>
      <path d="M-26 -5 L-37 -13 L-31 1 Z"/>
      <g fill="none" stroke="#000" stroke-linecap="round" stroke-linejoin="round">
        <path stroke-width="4.5" d="M17 8 L38 19 L52 16 M11 10 L26 26 L40 29"/>
        <path stroke-width="4.5" d="M-15 8 L-38 17 L-53 13 M-9 10 L-27 25 L-43 28"/>
        <path stroke-width="2.6" d="M43 -32 L39 -47 L31 -51 M39 -47 L41 -58 M47 -33 L52 -48 L60 -50 M52 -48 L52 -58"/>
      </g>
    </g>
  </defs>
  <!-- мешок с подарками -->
  <path d="M30 104 Q22 70 50 58 Q60 53 69 60 Q88 76 84 104 Z"/>
  <path d="M46 60 L40 47 L56 53 Z"/>
  <!-- полозья и корпус саней -->
  <g fill="none" stroke="#000" stroke-linecap="round" stroke-linejoin="round">
    <path stroke-width="5" d="M16 132 L168 132 Q192 132 194 110 Q195 100 187 97"/>
    <path stroke-width="5" d="M16 132 Q8 132 8 122"/>
    <path stroke-width="4" d="M52 132 L54 110 M130 132 L128 110"/>
  </g>
  <path d="M26 76 Q30 110 54 112 L150 112 Q178 110 188 80 L175 80 Q167 96 146 98 L60 98 Q52 96 50 76 Z"/>
  <!-- Дед Мороз -->
  <path d="M86 98 Q86 64 110 60 Q134 64 138 98 Z"/>
  <circle cx="114" cy="48" r="11"/>
  <ellipse cx="121" cy="58" rx="10" ry="9"/>
  <path d="M101 44 L116 20 L129 46 Z"/>
  <circle cx="117" cy="17" r="5.5"/>
  <rect x="99" y="41" width="32" height="6" rx="3"/>
  <path d="M120 68 L154 80" fill="none" stroke="#000" stroke-width="7" stroke-linecap="round"/>
  <!-- вожжи и упряжь -->
  <g fill="none" stroke="#000" stroke-width="1.8" stroke-linecap="round">
    <path d="M154 80 Q200 86 246 92"/>
    <path d="M188 84 Q216 90 244 92"/>
    <path d="M296 92 Q330 90 352 84"/>
  </g>
  <!-- олени -->
  <use href="#vaDeer" transform="translate(268 100) rotate(-3)"/>
  <use href="#vaDeer" transform="translate(378 88) rotate(-8)"/>
</svg>`;

function flySanta() {
  if (santaFlying) return;
  santaFlying = true;
  const rtl = Math.random() < 0.5;
  const wrap = document.createElement("div");
  wrap.className = "va-santa " + (rtl ? "rtl" : "ltr");
  wrap.style.top = (9 + Math.random() * 26) + "vh";
  wrap.setAttribute("aria-hidden", "true");
  wrap.innerHTML = '<div class="va-santa-flip">' + SANTA_SVG + "</div>";
  document.body.append(wrap);
  setTimeout(() => { wrap.remove(); santaFlying = false; }, 8600);
}

/* --- Снежки: куча в правом нижнем углу --- */
const SNOW = { held: null };

function ensureSnowPile() {
  const existing = document.querySelector(".va-snowpile");
  if (!isNewYearTheme()) {
    if (existing) existing.remove();
    cancelSnowball();
    return;
  }
  if (existing) return;
  const pile = document.createElement("div");
  pile.className = "va-snowpile";
  const hint = document.createElement("span");
  hint.className = "va-snow-hint";
  hint.textContent = "Бери снежок и бросай ❄";
  pile.append(hint);
  [[0, 0], [1, 0], [2, 0], [0.5, 1], [1.5, 1], [1, 2]].forEach(([cx, row]) => {
    const b = document.createElement("span");
    b.className = "va-snowball-src";
    b.style.setProperty("--x", cx);
    b.style.setProperty("--row", row);
    b.setAttribute("role", "button");
    b.setAttribute("aria-label", "Снежок — перетащи и брось");
    b.tabIndex = 0;
    b.addEventListener("pointerdown", e => grabSnowball(e, b));
    b.addEventListener("keydown", e => {
      if (e.key !== "Enter" && e.key !== " ") return;
      e.preventDefault();
      const r = b.getBoundingClientRect();
      throwArc(r.left + r.width / 2, r.top + r.height / 2,
        window.innerWidth * (0.25 + Math.random() * 0.5), window.innerHeight * (0.2 + Math.random() * 0.5));
      b.classList.add("taken"); setTimeout(() => b.classList.remove("taken"), 700);
    });
    pile.append(b);
  });
  document.body.append(pile);
}

function placeBall(el, x, y, scale = 1) {
  el.style.transform = `translate3d(${x}px, ${y}px, 0) scale(${scale})`;
}

function grabSnowball(e, srcEl) {
  if (e.button > 0) return;
  e.preventDefault();
  e.stopPropagation();
  if (SNOW.held) { cancelSnowball(); return; }
  srcEl.classList.add("taken");
  setTimeout(() => srcEl.classList.remove("taken"), 700);
  const r = srcEl.getBoundingClientRect();
  const el = document.createElement("div");
  el.className = "va-snowball-held";
  document.body.append(el);
  const now = performance.now();
  SNOW.held = {
    el, id: e.pointerId, armed: false,
    x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, t0: now,
    home: { x: r.left + r.width / 2, y: r.top + r.height / 2 },
    samples: [{ x: e.clientX, y: e.clientY, t: now }]
  };
  placeBall(el, e.clientX, e.clientY, 1.1);
  document.body.classList.add("va-carrying");
  window.addEventListener("pointermove", onSnowMove);
  window.addEventListener("pointerup", onSnowUp);
  window.addEventListener("pointercancel", cancelSnowball);
  window.addEventListener("keydown", onSnowKey, true);
}

function onSnowMove(e) {
  const s = SNOW.held;
  if (!s || s.armed || e.pointerId !== s.id) return;
  s.x = e.clientX; s.y = e.clientY;
  const now = performance.now();
  s.samples.push({ x: s.x, y: s.y, t: now });
  while (s.samples.length > 2 && now - s.samples[0].t > 110) s.samples.shift();
  placeBall(s.el, s.x, s.y, 1.1);
}

function onSnowUp(e) {
  const s = SNOW.held;
  if (!s || s.armed || e.pointerId !== s.id) return;
  const moved = Math.hypot(e.clientX - s.sx, e.clientY - s.sy);
  if (moved < 28 && performance.now() - s.t0 < 500) {
    // просто нажал — снежок «в руке», ждём, куда бросить
    s.armed = true;
    s.el.classList.add("armed");
    placeBall(s.el, s.home.x, s.home.y - 34, 1.15);
    document.addEventListener("pointerdown", onArmedDown, true);
    return;
  }
  // бросок «щелчком»: скорость берём из последних движений
  const a = s.samples[0], b = s.samples[s.samples.length - 1];
  const dt = Math.max(16, b.t - a.t);
  let vx = (b.x - a.x) / dt, vy = (b.y - a.y) / dt;
  const x = s.x, y = s.y;
  clearSnowHandlers(false);
  s.el.remove();
  SNOW.held = null;
  document.body.classList.remove("va-carrying");
  if (Math.hypot(vx, vy) > 0.15) flyBall(x, y, vx, vy);
  else flyBall(x, y, 0, 0.05);
}

function onArmedDown(e) {
  const s = SNOW.held;
  if (!s) return;
  e.preventDefault();
  e.stopPropagation();
  const h = ev => { ev.stopPropagation(); ev.preventDefault(); };
  document.addEventListener("click", h, { capture: true, once: true });
  setTimeout(() => document.removeEventListener("click", h, true), 600);
  if (e.target.closest?.(".va-snowball-src")) { cancelSnowball(); return; }
  const from = { x: s.home.x, y: s.home.y - 34 };
  cancelSnowball();
  throwArc(from.x, from.y, e.clientX, e.clientY);
}

function onSnowKey(e) { if (e.key === "Escape") cancelSnowball(); }

function clearSnowHandlers() {
  window.removeEventListener("pointermove", onSnowMove);
  window.removeEventListener("pointerup", onSnowUp);
  window.removeEventListener("pointercancel", cancelSnowball);
  window.removeEventListener("keydown", onSnowKey, true);
  document.removeEventListener("pointerdown", onArmedDown, true);
}

function cancelSnowball() {
  clearSnowHandlers();
  if (SNOW.held) { SNOW.held.el.remove(); SNOW.held = null; }
  document.body.classList.remove("va-carrying");
}

/* бросок по дуге в указанную точку */
function throwArc(x0, y0, x1, y1) {
  const el = document.createElement("div");
  el.className = "va-snowball-fly";
  document.body.append(el);
  const dist = Math.hypot(x1 - x0, y1 - y0);
  const dur = Math.min(950, Math.max(420, 380 + dist * 0.45));
  const h = Math.min(220, Math.max(40, dist * 0.25));
  const t0 = performance.now();
  (function step(now) {
    const p = Math.min(1, (now - t0) / dur);
    const x = x0 + (x1 - x0) * p;
    const y = y0 + (y1 - y0) * p - 4 * h * p * (1 - p);
    placeBall(el, x, y, 1.1 - 0.45 * p);
    if (p < 1) requestAnimationFrame(step);
    else { el.remove(); splat(x1, y1); }
  })(t0);
}

/* бросок с физикой (по скорости движения пальца/мыши) */
function flyBall(x, y, vx, vy) {
  const sp = Math.hypot(vx, vy), cap = 3;
  if (sp > cap) { vx *= cap / sp; vy *= cap / sp; }
  vx *= 0.7; vy *= 0.7;
  const el = document.createElement("div");
  el.className = "va-snowball-fly";
  document.body.append(el);
  const g = 0.0012, floor = window.innerHeight - 6;
  let last = performance.now(); const t0 = last;
  (function step(now) {
    const dt = Math.min(32, now - last); last = now;
    vy += g * dt; x += vx * dt; y += vy * dt;
    const life = (now - t0) / 1800;
    placeBall(el, x, y, Math.max(0.5, 1.1 - 0.5 * life));
    if (y >= floor && vy > 0) { el.remove(); splat(x, floor); return; }
    if (x < -50 || x > window.innerWidth + 50 || now - t0 > 4500) { el.remove(); return; }
    requestAnimationFrame(step);
  })(last);
}

function splat(x, y) {
  const s = document.createElement("div");
  s.className = "va-splat";
  const size = 54 + Math.random() * 34;
  s.style.left = x + "px"; s.style.top = y + "px";
  s.style.width = size + "px"; s.style.height = size + "px";
  s.style.setProperty("--rot", Math.random() * 360 + "deg");
  document.body.append(s);
  for (let i = 0; i < 9; i++) {
    const p = document.createElement("div");
    p.className = "va-firework";
    const ang = Math.random() * Math.PI * 2, d = 24 + Math.random() * 46, sz = 3 + Math.random() * 4;
    p.style.left = x + "px"; p.style.top = y + "px";
    p.style.width = sz + "px"; p.style.height = sz + "px";
    p.style.background = "#fff";
    p.style.setProperty("--dx", Math.cos(ang) * d + "px");
    p.style.setProperty("--dy", Math.sin(ang) * d + "px");
    document.body.append(p);
    setTimeout(() => p.remove(), 950);
  }
  const all = document.querySelectorAll(".va-splat");
  if (all.length > 24) all[0].remove();
  setTimeout(() => s.remove(), 7000);
}

/* --- Тост --- */
function showToast(title, text) {
  const toast = document.createElement("div");
  toast.className = "va-toast";
  toast.setAttribute("role", "status");
  const emoji = document.createElement("span");
  emoji.className = "va-toast-emoji";
  emoji.textContent = "🎉";
  const box = document.createElement("div");
  const t = document.createElement("div");
  t.textContent = title;
  const s = document.createElement("div");
  s.className = "va-toast-text";
  s.textContent = text;
  box.append(t, s);
  toast.append(emoji, box);
  document.body.append(toast);
  requestAnimationFrame(() => toast.classList.add("show"));
  setTimeout(() => {
    toast.classList.remove("show");
    setTimeout(() => toast.remove(), 300);
  }, 3200);
}

/* --- Следим за сменой темы --- */
let _prevTheme = document.documentElement.dataset.theme;
const _themeObserver = new MutationObserver(() => {
  const theme = document.documentElement.dataset.theme;
  ensureTree();
  ensureSnowGround();
  if (theme === "newyear" && _prevTheme !== "newyear") {
    // то, что раньше делала кнопка «Новогоднее настроение»
    showToast("Праздник включён!", "Салют, ёлка, снежки и снег ждут тебя ✨");
    launchFireworks(window.innerWidth / 2, window.innerHeight / 2, 2);
  }
  _prevTheme = theme;
});
_themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });

/* --- Первичный запуск при старте --- */
function initNewYearFX() {
  // небольшая задержка, чтобы тема точно применилась
  setTimeout(() => {
    ensureTree();
    ensureSnowGround();
    if (isNewYearTheme() && newYearEnabled && !localStorage.getItem("vachat_ny_greeted")) {
      localStorage.setItem("vachat_ny_greeted", "1");
      showToast("С Новым годом!", "VA Chat поздравляет тебя 🎄");
      launchFireworks(window.innerWidth / 2, window.innerHeight / 2, 2);
    }
  }, 350);
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", initNewYearFX, { once: true });
} else {
  initNewYearFX();
}

// также повторяем после полной загрузки всех ресурсов
window.addEventListener("load", initNewYearFX, { once: true });

/* --- Салют при отправке сообщения --- */
window.celebrateMessage = function () {
  if (!isNewYearTheme() || !newYearEnabled) return;
  const r = document.querySelector(".composer")?.getBoundingClientRect();
  if (!r) return;
  launchFireworks(r.left + r.width / 2, r.top + 20, 1);
};

/* --- Салют при новом годе (31 дек 23:59 → 1 янв 00:00) --- */
(function checkNewYearMoment() {
  if (!isNewYearTheme() || !newYearEnabled) return;
  const now = new Date();
  const isNY = now.getMonth() === 0 && now.getDate() === 1;
  if (isNY && !localStorage.getItem("vachat_ny_greeted")) {
    localStorage.setItem("vachat_ny_greeted", "1");
    setTimeout(() => {
      showToast("🎉 С Новым годом!", "Пусть этот год будет лучше предыдущего!");
      launchFireworks(window.innerWidth / 2, window.innerHeight / 2, 5);
    }, 800);
  }
})();

// =====================================================================
// ЭФФЕКТЫ ТЕМ, РАЗРЕЗ ПО ЛЕВОМУ ALT, ЁЛКА/СНЕЖКИ НА ТЕЛЕФОНАХ
// =====================================================================

/* --- Безопасная зона над полем ввода (чтобы ёлка и снежки не мешали писать) --- */
(function initSafeBottom() {
  const root = document.documentElement;
  const INPUT_SEL = "textarea, input, [contenteditable='true']";
  const update = () => {
    const c = document.querySelector(".composer");
    let px = 0;
    if (c && window.matchMedia("(max-width: 820px), (pointer: coarse)").matches) {
      const r = c.getBoundingClientRect();
      if (r.height > 0 && r.top < window.innerHeight) px = Math.max(0, Math.round(window.innerHeight - r.top));
    }
    root.style.setProperty("--va-safe-bottom", px + "px");
  };
  setInterval(update, 500);
  window.addEventListener("resize", update);
  window.visualViewport?.addEventListener("resize", update);
  document.addEventListener("focusin", e => {
    if (e.target.matches?.(INPUT_SEL)) { root.classList.add("va-typing"); update(); }
  });
  document.addEventListener("focusout", () => setTimeout(() => {
    const a = document.activeElement;
    if (!a || !a.matches?.(INPUT_SEL)) root.classList.remove("va-typing");
  }, 120));
  update();
})();

/* --- Эффекты тем: у каждой темы свой «воздух» --- */
(function initThemeFX() {
  const rand = (a, b) => a + Math.random() * (b - a);
  const isPhone = () => window.matchMedia("(max-width: 700px)").matches;
  const SPARK = {
    void:    { g: ["✦", "✧", "◈", "⋆"], c: "#a78bfa" },
    light:   { g: ["✿", "✦", "☀", "❀"], c: "#f59e0b" },
    dark:    { g: ["✦", "✧", "◆", "✺"], c: "#22d3ee" },
    newyear: { g: ["❄", "❅", "❆", "✨"], c: "#ffffff" },
    retro:   { g: ["■", "▪", "▲", "●"], c: "#6f4520" }
  };
  let layer = null, token = 0, cur = null, spotMove = null, sparkDown = null, balloonTimer = null;

  function mk(cls) {
    const d = document.createElement("div");
    d.className = "va-fx " + cls;
    d.setAttribute("aria-hidden", "true");
    document.body.append(d);
    return d;
  }
  function el(cls, parent, vars) {
    const n = document.createElement("div");
    n.className = cls;
    if (vars) for (const k in vars) n.style.setProperty(k, vars[k]);
    parent.append(n);
    return n;
  }
  function spark(x, y, theme, n = 6) {
    const s = SPARK[theme];
    if (!s) return;
    for (let i = 0; i < n; i++) {
      const p = document.createElement("span");
      p.className = "va-fx-spark";
      p.textContent = s.g[Math.floor(Math.random() * s.g.length)];
      const ang = Math.random() * Math.PI * 2, d = 30 + Math.random() * 70;
      p.style.left = x + "px"; p.style.top = y + "px";
      p.style.setProperty("--c", s.c);
      p.style.setProperty("--fs", (11 + Math.random() * 13) + "px");
      p.style.setProperty("--dx", Math.cos(ang) * d + "px");
      p.style.setProperty("--dy", Math.sin(ang) * d - 16 + "px");
      p.style.setProperty("--rot", (Math.random() * 360 - 180) + "deg");
      document.body.append(p);
      setTimeout(() => p.remove(), 950);
    }
  }

  function clearFX() {
    token++;
    if (layer) { layer.remove(); layer = null; }
    if (spotMove) { document.removeEventListener("pointermove", spotMove); spotMove = null; }
    if (sparkDown) { document.removeEventListener("pointerdown", sparkDown, true); sparkDown = null; }
    if (balloonTimer) { clearTimeout(balloonTimer); balloonTimer = null; }
  }

  function retroBoot() {
    const b = document.createElement("div");
    b.className = "va-retro-boot";
    ["VA-OS v1.0   (c) 1987", "ЗАГРУЗКА ТЕМЫ ........ OK", "ПАМЯТЬ 640K ............ OK", "> RETRO.SYS ГОТОВ"].forEach(t => {
      const s = document.createElement("span"); s.textContent = t; b.append(s);
    });
    document.body.append(b);
    setTimeout(() => b.remove(), 1900);
  }
  function crtOn() {
    document.getElementById("app")?.animate([
      { transform: "scale(1, 0.006)", filter: "brightness(6)", offset: 0 },
      { transform: "scale(1, 0.006)", filter: "brightness(6)", offset: 0.35 },
      { transform: "scale(1, 1)", filter: "brightness(1.7)", offset: 0.72 },
      { transform: "scale(1, 1)", filter: "brightness(1)", offset: 1 }
    ], { duration: 700, easing: "cubic-bezier(.2,.8,.2,1)" });
  }

  function build(theme, prev) {
    const my = token;
    const phone = isPhone();
    if (theme === "light") {
      layer = mk("fx-light");
      el("va-sunrays", layer);
      for (let i = 0; i < (phone ? 7 : 14); i++) {
        el("va-bubble", layer, { "--x": rand(0, 100) + "vw", "--s": rand(14, 46) + "px", "--d": rand(10, 19) + "s", "--dl": -rand(0, 19) + "s", "--dr": rand(-45, 45) + "px" });
      }
    } else if (theme === "dark") {
      layer = mk("fx-dark");
      const spot = el("va-spot", layer);
      if (!phone) {
        spotMove = e => { if (e.pointerType === "touch") return; spot.style.setProperty("--mx", e.clientX + "px"); spot.style.setProperty("--my", e.clientY + "px"); };
        document.addEventListener("pointermove", spotMove, { passive: true });
      }
      const shoot = () => {
        if (my !== token) return;
        if (!document.hidden && layer) {
          const ang = rand(22, 42), rad = ang * Math.PI / 180, dist = rand(380, 620);
          const s = el("va-shooting", layer, { "--x": rand(5, 80) + "vw", "--y": rand(2, 40) + "vh", "--a": ang + "deg", "--tx": Math.cos(rad) * dist + "px", "--ty": Math.sin(rad) * dist + "px" });
          setTimeout(() => s.remove(), 1300);
        }
        setTimeout(shoot, rand(4500, 10000));
      };
      setTimeout(shoot, 2000);
    } else if (theme === "newyear") {
      layer = mk("fx-newyear");
      el("va-aurora", layer);
      el("va-aurora b", layer);
    } else if (theme === "retro") {
      layer = mk("fx-retro");
      el("va-grain", layer);
      el("va-crt-band", layer);
      crtOn();
      if (prev && prev !== "retro") retroBoot();
    } else if (theme === "void") {
      layer = mk("fx-void");
      for (let i = 0; i < (phone ? 12 : 28); i++) el("va-void-star", layer, { "--x": rand(0, 100) + "vw", "--y": rand(0, 100) + "vh", "--d": rand(2.5, 6) + "s", "--dl": -rand(0, 6) + "s" });
    } else if (theme === "party") {
      layer = mk("fx-party");
      const colors = ["#f472b6", "#fbbf24", "#4ade80", "#22d3ee", "#a78bfa", "#fb7185"];
      for (let i = 0; i < (phone ? 16 : 34); i++) {
        el("va-cf", layer, { "--x": rand(0, 100) + "vw", "--w": rand(6, 11) + "px", "--c": colors[i % colors.length], "--d": rand(5, 10) + "s", "--dl": -rand(0, 10) + "s", "--dr": rand(-80, 80) + "px", "--rot": rand(360, 1080) + "deg" });
      }
      const beams = phone ? 2 : 4;
      for (let i = 0; i < beams; i++) el("va-laser l" + i, layer);
      const balloon = () => {
        if (my !== token) return;
        if (!document.hidden && layer && layer.querySelectorAll(".va-balloon").length < 5) {
          const b = el("va-balloon", layer, { "--x": rand(3, 92) + "vw", "--s": rand(30, 54) + "px", "--d": rand(9, 14) + "s" });
          b.textContent = ["🎈", "🎈", "🎉", "🪩", "🎁"][Math.floor(Math.random() * 5)];
          setTimeout(() => b.remove(), 15000);
        }
        balloonTimer = setTimeout(balloon, rand(2600, 4600));
      };
      balloon();
      if (prev && prev !== "party" && typeof partyBurst === "function") {
        setTimeout(() => {
          partyBurst(0, window.innerHeight * 0.9, 24);
          partyBurst(window.innerWidth, window.innerHeight * 0.9, 24);
        }, 250);
      }
    }
    if (SPARK[theme]) {
      sparkDown = e => {
        if (e.target.closest?.("input, textarea, select, .va-boss-overlay, .va-slice")) return;
        spark(e.clientX, e.clientY, theme, 6);
      };
      document.addEventListener("pointerdown", sparkDown, true);
    }
  }

  function sync() {
    const theme = document.documentElement.dataset.theme || "light";
    if (theme === cur) return;
    const prev = cur;
    cur = theme;
    clearFX();
    build(theme, prev);
  }
  new MutationObserver(sync).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  sync();
})();

/* --- Правый Alt: мессенджер разрезается молнией пополам и стягивается обратно --- */
let _slicing = false;
const SLICE_COLORS = {
  light:   ["#fde047", "rgba(253,224,71,.55)"],
  dark:    ["#22d3ee", "rgba(34,211,238,.55)"],
  newyear: ["#bae6fd", "rgba(186,230,253,.55)"],
  retro:   ["#fbbf24", "rgba(251,191,36,.5)"],
  party:   ["#e879f9", "rgba(232,121,249,.6)"]
};

function sliceMessenger() {
  const app = document.getElementById("app");
  if (_slicing || !app) return;
  _slicing = true;
  const NS = "http://www.w3.org/2000/svg";
  const W = window.innerWidth, H = window.innerHeight;
  const theme = document.documentElement.dataset.theme || "light";
  const [boltColor, boltGlow] = SLICE_COLORS[theme] || SLICE_COLORS.light;
  const D = 2000; // общая длительность, мс

  // линия разреза — зигзаг молнии сверху вниз
  const steps = Math.max(12, Math.round(H / 40)), amp = Math.min(70, W * 0.08);
  const pts = [];
  for (let i = 0; i <= steps; i++) {
    const j = (i === 0 || i === steps) ? 0 : (Math.random() - 0.5) * 2 * amp;
    pts.push([Math.round(W / 2 + j), Math.round(H * i / steps)]);
  }
  const ptsStr = pts.map(p => p.join(",")).join(" ");
  const pathD = "M" + pts.map(p => p.join(",")).join(" L");

  const root = document.createElement("div");
  root.className = "va-slice";
  root.style.setProperty("--bolt", boltColor);
  root.style.setProperty("--bolt-glow", boltGlow);
  root.setAttribute("aria-hidden", "true");
  const gap = document.createElement("div");
  gap.className = "va-slice-gap";
  root.append(gap);

  const arcsSvg = document.createElementNS(NS, "svg");
  arcsSvg.setAttribute("class", "va-slice-arcs");
  arcsSvg.setAttribute("viewBox", `0 0 ${W} ${H}`);
  const arcPath = document.createElementNS(NS, "path");
  arcsSvg.append(arcPath);
  root.append(arcsSvg);

  const makeHalf = side => {
    const half = document.createElement("div");
    half.className = "va-slice-half " + side;
    const clip = document.createElement("div");
    clip.className = "va-slice-clip";
    const poly = pts.map(p => p[0] + "px " + p[1] + "px").join(", ");
    clip.style.clipPath = side === "left"
      ? `polygon(0px 0px, ${poly}, 0px ${H}px)`
      : `polygon(${poly}, ${W}px ${H}px, ${W}px 0px)`;
    const clone = app.cloneNode(true);   // id остаётся, чтобы работали стили #app
    clone.classList.add("va-slice-clone");
    clone.setAttribute("inert", "");
    clone.style.cssText += `;position:absolute;left:0;top:0;width:${W}px;height:${H}px;margin:0;z-index:auto;`;
    clip.append(clone);
    const edge = document.createElementNS(NS, "svg");
    edge.setAttribute("class", "va-slice-edge");
    edge.setAttribute("viewBox", `0 0 ${W} ${H}`);
    const pl = document.createElementNS(NS, "polyline");
    pl.setAttribute("points", ptsStr);
    edge.append(pl);
    half.append(clip, edge);
    return { half, clone, edge };
  };
  const L = makeHalf("left"), R = makeHalf("right");
  root.append(L.half, R.half);

  // удар молнии по линии разреза + ответвления
  const boltSvg = document.createElementNS(NS, "svg");
  boltSvg.setAttribute("class", "va-slice-bolt");
  boltSvg.setAttribute("viewBox", `0 0 ${W} ${H}`);
  const main = document.createElementNS(NS, "path");
  main.setAttribute("d", pathD);
  main.setAttribute("class", "main");
  boltSvg.append(main);
  const branches = [];
  for (let k = 0; k < 5; k++) {
    const i = 1 + Math.floor(Math.random() * (pts.length - 2));
    let [x, y] = pts[i];
    const dir = Math.random() < 0.5 ? -1 : 1;
    let d = `M${x},${y}`;
    for (let s = 0; s < 4; s++) { x += dir * (14 + Math.random() * 28); y += 10 + Math.random() * 26; d += ` L${Math.round(x)},${Math.round(y)}`; }
    const b = document.createElementNS(NS, "path");
    b.setAttribute("d", d);
    b.setAttribute("class", "branch");
    boltSvg.append(b);
    branches.push(b);
  }
  root.append(boltSvg);
  const flash = document.createElement("div");
  flash.className = "va-slice-flash";
  root.append(flash);

  document.body.append(root);
  app.style.visibility = "hidden";

  // переносим прокрутку и введённый текст в копии
  const oEls = app.querySelectorAll("*");
  [L.clone, R.clone].forEach(clone => {
    const cEls = clone.querySelectorAll("*");
    for (let i = 0; i < oEls.length && i < cEls.length; i++) {
      const o = oEls[i], c = cEls[i];
      if (o.scrollTop) c.scrollTop = o.scrollTop;
      if (o.scrollLeft) c.scrollLeft = o.scrollLeft;
      if ((o.tagName === "TEXTAREA" || o.tagName === "INPUT") && o.value) c.value = o.value;
    }
  });

  // анимация удара
  [main, ...branches].forEach(p => {
    const len = p.getTotalLength();
    p.style.strokeDasharray = len;
    p.animate([{ strokeDashoffset: len }, { strokeDashoffset: 0 }], { duration: 170, easing: "ease-in", fill: "forwards" });
  });
  boltSvg.animate([{ opacity: 1 }, { opacity: 1, offset: 0.35 }, { opacity: 0 }], { duration: 560, delay: 170, fill: "forwards" });
  flash.animate([{ opacity: 0 }, { opacity: 0.85, offset: 0.18 }, { opacity: 0 }], { duration: 280 });
  flash.animate([{ opacity: 0 }, { opacity: 0.9, offset: 0.3 }, { opacity: 0 }], { duration: 300, delay: D - 130 });

  // половины расходятся, дрожат, затем резко стягиваются
  const g = Math.min(W * 0.17, 180);
  const frames = dir => [
    { transform: "translate3d(0,0,0)", offset: 0 },
    { transform: "translate3d(0,0,0)", offset: 0.088, easing: "cubic-bezier(.16,1,.3,1)" },
    { transform: `translate3d(${dir * g}px,0,0)`, offset: 0.36 },
    { transform: `translate3d(${dir * (g + 4)}px,-3px,0)`, offset: 0.46 },
    { transform: `translate3d(${dir * (g - 3)}px,2px,0)`, offset: 0.56 },
    { transform: `translate3d(${dir * (g + 3)}px,-2px,0)`, offset: 0.66 },
    { transform: `translate3d(${dir * g}px,0,0)`, offset: 0.77, easing: "cubic-bezier(.7,0,.95,.35)" },
    { transform: "translate3d(0,0,0)", offset: 1 }
  ];
  const aL = L.half.animate(frames(-1), { duration: D, fill: "forwards" });
  R.half.animate(frames(1), { duration: D, fill: "forwards" });
  [L.edge, R.edge].forEach(e => e.animate([{ opacity: 1 }, { opacity: 1, offset: 0.8 }, { opacity: 0 }], { duration: D + 160, fill: "forwards" }));

  // электрические дуги между краями разреза, пока он открыт
  const arcTimer = setInterval(() => {
    const m = getComputedStyle(L.half).transform;
    const gCur = m && m !== "none" ? -new DOMMatrixReadOnly(m).m41 : 0;
    if (gCur < 6) { arcPath.setAttribute("d", ""); return; }
    let d = "";
    for (let k = 0; k < 5; k++) {
      const idx = 1 + Math.floor(Math.random() * (pts.length - 2));
      const [px, py] = pts[idx];
      const x0 = px - gCur, x1 = px + gCur, n = 9;
      d += `M${x0.toFixed(0)},${py}`;
      for (let s = 1; s <= n; s++) {
        const t = s / n;
        d += ` L${(x0 + (x1 - x0) * t).toFixed(0)},${(py + (s === n ? 0 : (Math.random() - 0.5) * 36)).toFixed(0)}`;
      }
    }
    arcPath.setAttribute("d", d);
    arcsSvg.style.opacity = String(0.5 + Math.random() * 0.5);
  }, 60);

  let done = false;
  const finish = () => {
    if (done) return;
    done = true;
    clearInterval(arcTimer);
    root.remove();
    app.style.visibility = "";
    app.animate([
      { transform: "translate(0,0)" }, { transform: "translate(-6px,3px)" }, { transform: "translate(5px,-3px)" },
      { transform: "translate(-3px,2px)" }, { transform: "translate(0,0)" }
    ], { duration: 260 });
    _slicing = false;
  };
  aL.finished.then(() => setTimeout(finish, 170)).catch(finish);
  setTimeout(finish, D + 700);
}

document.addEventListener("keydown", e => {
  if (e.code !== "AltRight") return;
  e.preventDefault();
  if (e.repeat || e.ctrlKey || e.shiftKey || e.metaKey) return;
  sliceMessenger();
}, true);


/* --- Секретный обвал: 10 нажатий одной стрелки; ← возвращает время назад --- */
(function initVoidSequence() {
  const counts = { ArrowUp: 0, ArrowDown: 0, ArrowLeft: 0, ArrowRight: 0 };
  let collapseState = null;
  const isDesktop = () => !isPhoneDevice() && !window.matchMedia("(pointer: coarse)").matches && window.innerWidth > 700;
  const isTyping = el => !!el?.closest?.('input, textarea, select, [contenteditable="true"], .va-boss-overlay, .va-slice, video, audio, .va-video-player, .va-audio-player');
  function shakeScreen() {
    const app = document.getElementById("app");
    if (!app) return;
    app.classList.remove("va-arrow-shake");
    void app.offsetWidth;
    app.classList.add("va-arrow-shake");
    setTimeout(() => app.classList.remove("va-arrow-shake"), 230);
  }
  function rewindCollapse() {
    const state = collapseState;
    if (!state || state.rewinding) return;
    state.rewinding = true;
    clearTimeout(state.autoRestore);
    state.animations.forEach(animation => {
      try { animation.reverse(); } catch (_) { animation.cancel(); }
    });
    try { state.veilAnimation.cancel(); } catch (_) {}
    const fade = state.veil.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 1500, easing: "ease-out", fill: "forwards" });
    Promise.allSettled([...state.animations.map(a => a.finished), fade.finished]).then(() => {
      state.animations.forEach(a => { try { a.cancel(); } catch (_) {} });
      state.veil.remove();
      document.documentElement.classList.remove("va-void-awakening");
      if (state.app) { state.app.style.visibility = ""; state.app.style.opacity = ""; }
      collapseState = null;
      Object.keys(counts).forEach(k => counts[k] = 0);
      const toast = document.createElement("div");
      toast.className = "va-void-toast";
      toast.textContent = "ВРЕМЯ ПЕРЕМОТАНО · СИСТЕМА ВОССТАНОВЛЕНА";
      document.body.append(toast);
      setTimeout(() => toast.remove(), 4300);
    });
  }
  function voidCollapse() {
    if (collapseState) return;
    const app = document.getElementById("app");
    if (!app) return;
    const veil = document.createElement("div");
    veil.className = "va-void-collapse";
    veil.innerHTML = '<div class="va-void-core"><span>V</span><span>A</span><small>SYSTEM FAILURE · HOLD ← TO REWIND</small></div>';
    document.body.append(veil);
    document.documentElement.classList.add("va-void-awakening");
    const pieces = [...app.querySelectorAll('.topbar, .sidebar, .chat-panel, .chat-heading, .chat-messages, .composer, .auth-card, .settings-section, .brand-icon, .chat-tab')];
    const animations = [];
    pieces.forEach((node, i) => {
      const dx = (Math.random() - .5) * Math.min(innerWidth * .9, 760);
      const dy = (Math.random() - .5) * Math.min(innerHeight * .9, 620);
      const rot = (Math.random() - .5) * 55;
      animations.push(node.animate([
        { opacity: 1, filter: "brightness(1)", transform: "translate3d(0,0,0) rotate(0) scale(1)" },
        { opacity: .9, filter: "brightness(2.8)", offset: .12 },
        { opacity: 0, filter: "blur(7px) brightness(2)", transform: `translate3d(${dx}px,${dy}px,0) rotate(${rot}deg) scale(.25)` }
      ], { duration: 1800, delay: i * 18, easing: "cubic-bezier(.2,.8,.2,1)", fill: "forwards" }));
    });
    const veilAnimation = veil.animate([{ opacity: 0 }, { opacity: .98, offset: .7 }, { opacity: 1 }], { duration: 2100, fill: "forwards", easing: "ease-in" });
    collapseState = { app, veil, animations, veilAnimation, rewinding: false, autoRestore: null };
    // Страница остаётся в состоянии обвала, но не навсегда: можно зажать ← или дождаться автосброса.
    collapseState.autoRestore = setTimeout(rewindCollapse, 15000);
  }
  document.addEventListener("keydown", e => {
    if (!isDesktop()) return;
    if (collapseState) {
      if (e.key === "ArrowLeft") { e.preventDefault(); rewindCollapse(); }
      return;
    }
    if (e.repeat || !Object.prototype.hasOwnProperty.call(counts, e.key)) return;
    if (e.ctrlKey || e.metaKey || e.altKey || e.shiftKey || isTyping(e.target)) return;
    counts[e.key]++;
    shakeScreen();
    if (counts[e.key] >= 10) {
      Object.keys(counts).forEach(k => counts[k] = 0);
      voidCollapse();
    }
  }, true);
  // В VOID клики и движение мыши оставляют световые следы.
  document.addEventListener("pointermove", e => {
    if (document.documentElement.dataset.theme !== "void" || e.pointerType === "touch") return;
    if (Math.random() > .32) return;
    const dot = document.createElement("i");
    dot.className = "va-void-cursor";
    dot.style.left = e.clientX + "px"; dot.style.top = e.clientY + "px";
    document.body.append(dot); setTimeout(() => dot.remove(), 700);
  }, { passive: true });
  document.addEventListener("pointerdown", e => {
    if (document.documentElement.dataset.theme !== "void" || e.pointerType === "touch") return;
    const burst = document.createElement("div"); burst.className = "va-void-click";
    burst.style.left = e.clientX + "px"; burst.style.top = e.clientY + "px";
    document.body.append(burst); setTimeout(() => burst.remove(), 850);
  }, true);
})();
