// Widget "Florecida" para Scriptable — muestra el último ramo que mandó Frito.
// Cómo usarlo: Scriptable → + → pega todo esto → nómbralo "Florecida".
// Luego en la pantalla de inicio: mantener presionado → + → Scriptable → tamaño mediano o grande
// → toca el widget → Script: Florecida.

const API_KEY = "AIzaSyDfceqSbP6xCFcZcS036Tr9nYxanAycLMw";
const PROJECT = "c4sino-782f5";
const APP_URL = "https://anzastiguiheviajosh43-star.github.io/ramo/";
const PINK = new Color("#ffd5e2");

async function token() {
  const K = "ramo-refresh";
  if (Keychain.contains(K)) {
    const r = new Request("https://securetoken.googleapis.com/v1/token?key=" + API_KEY);
    r.method = "POST";
    r.headers = { "Content-Type": "application/x-www-form-urlencoded" };
    r.body = "grant_type=refresh_token&refresh_token=" + encodeURIComponent(Keychain.get(K));
    try {
      const j = await r.loadJSON();
      if (j.id_token) { Keychain.set(K, j.refresh_token); return j.id_token; }
    } catch (e) {}
  }
  const r = new Request("https://identitytoolkit.googleapis.com/v1/accounts:signUp?key=" + API_KEY);
  r.method = "POST";
  r.headers = { "Content-Type": "application/json" };
  r.body = JSON.stringify({ returnSecureToken: true });
  const j = await r.loadJSON();
  Keychain.set(K, j.refreshToken);
  return j.idToken;
}

async function latest() {
  const r = new Request(`https://firestore.googleapis.com/v1/projects/${PROJECT}/databases/(default)/documents/ramo_xime/latest`);
  r.headers = { Authorization: "Bearer " + (await token()) };
  const j = await r.loadJSON();
  const f = j.fields || {};
  const num = v => v ? Number(v.integerValue || v.doubleValue || 0) : 0;
  return { img: f.img && f.img.stringValue, json: f.__j && f.__j.stringValue, created: num(f.created) };
}

const w = new ListWidget();
w.backgroundColor = Color.black();
w.url = APP_URL;
w.setPadding(10, 10, 10, 10);
const fam = config.widgetFamily || "large";

let d = null;
try { d = await latest(); } catch (e) {}

if (d && d.img) {
  const im = Image.fromData(Data.fromBase64String(d.img.split(",")[1]));
  let to = "", msg = "";
  try { const o = JSON.parse(d.json); to = o.to || ""; msg = o.msg || ""; } catch (e) {}
  const when = d.created ? new Date(d.created).toLocaleDateString("es-MX", { day: "numeric", month: "short" }) : "";

  if (fam === "medium") {
    const row = w.addStack();
    row.layoutHorizontally();
    row.centerAlignContent();
    const pic = row.addImage(im);
    pic.imageSize = new Size(108, 144);
    row.addSpacer(12);
    const col = row.addStack();
    col.layoutVertically();
    const t = col.addText(to ? "Para " + to : "Tu ramo");
    t.font = Font.italicSystemFont(19); t.textColor = PINK;
    col.addSpacer(5);
    const m = col.addText(msg);
    m.font = Font.systemFont(13); m.textColor = Color.white(); m.lineLimit = 5;
    col.addSpacer(5);
    const f = col.addText(when);
    f.font = Font.systemFont(11); f.textColor = new Color("#ffffff", 0.5);
  } else {
    const pic = w.addImage(im);
    pic.centerAlignImage();
    if (fam === "large") {
      w.addSpacer(4);
      const t = w.addText((to ? "Para " + to : "Tu ramo") + (when ? " · " + when : ""));
      t.font = Font.italicSystemFont(14); t.textColor = PINK; t.centerAlignText();
    }
  }
} else {
  w.addSpacer();
  const t = w.addText("Todavía no llega ningún ramo");
  t.font = Font.italicSystemFont(16); t.textColor = PINK; t.centerAlignText();
  w.addSpacer();
}

w.refreshAfterDate = new Date(Date.now() + 15 * 60 * 1000);
if (config.runsInWidget) Script.setWidget(w);
else if (fam === "medium") await w.presentMedium();
else await w.presentLarge();
Script.complete();
