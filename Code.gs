/**
 * 4SCENDIS Christmas Lotto 2026 — Google Apps Script backend
 * 1) Create a Google Sheet, then Extensions > Apps Script.
 * 2) Paste this file into Code.gs.
 * 3) Set Script Properties: ADMIN_PASSWORD to a long unique password.
 * 4) Run setup() once and authorize.
 * 5) Deploy > New deployment > Web app; Execute as: Me; Who has access: Anyone.
 * 6) Copy the /exec URL into GAS_URL in index.html.
 *
 * API uses JSONP GET so a Vercel-hosted static page can call Apps Script cross-origin.
 * Avoid sensitive personal data; protect the admin password and use HTTPS.
 */
const SHEET_ENTRIES = "Entries";
const SHEET_WINNERS = "Winners";
const SHEET_SETTINGS = "Settings";
const TOKEN_TTL_SECONDS = 21600;

function setup() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  if (!ss) throw new Error("Open this script from the target Google Sheet.");
  ensureSheet_(ss, SHEET_ENTRIES, ["Created", "Name", "WhatsApp", "Code"]);
  ensureSheet_(ss, SHEET_WINNERS, ["Published", "Name", "Code", "Prize"]);
  const settings = ensureSheet_(ss, SHEET_SETTINGS, ["Key", "Value"]);
  if (settings.getLastRow() < 2) settings.appendRow(["registration_open", "true"]);
  if (!PropertiesService.getScriptProperties().getProperty("ADMIN_PASSWORD")) {
    throw new Error("Set Script Property ADMIN_PASSWORD before setup.");
  }
}
function ensureSheet_(ss, name, headers) {
  let sh = ss.getSheetByName(name) || ss.insertSheet(name);
  if (sh.getLastRow() === 0) sh.appendRow(headers);
  return sh;
}
function doGet(e) {
  const p = (e && e.parameter) || {};
  let result;
  try { result = route_(p); }
  catch (err) { result = { ok:false, error:String(err.message || err) }; }
  const json = JSON.stringify(result);
  const callback = String(p.callback || "");
  if (callback && /^[A-Za-z_$][\w$]*$/.test(callback)) {
    return ContentService.createTextOutput(callback + "(" + json + ");")
      .setMimeType(ContentService.MimeType.JAVASCRIPT);
  }
  return ContentService.createTextOutput(json).setMimeType(ContentService.MimeType.JSON);
}
function route_(p) {
  const action = String(p.action || "");
  if (action === "register") return register_(p);
  if (action === "winners") return publicWinners_();
  if (action === "login") return login_(p);
  requireAdmin_(p.token);
  if (action === "entries") return listEntries_();
  if (action === "setRegistration") return setRegistration_(p);
  if (action === "draw") return draw_(p);
  if (action === "publish") return publish_();
  throw new Error("Unknown action.");
}
function register_(p) {
  const lock = LockService.getScriptLock(); lock.waitLock(15000);
  try {
    const ss = SpreadsheetApp.getActive();
    const settings = ss.getSheetByName(SHEET_SETTINGS);
    if (getSetting_(settings, "registration_open") !== "true") throw new Error("Registration is currently closed.");
    const name = clean_(p.name, 70);
    const phone = String(p.phone || "").replace(/[^\d+]/g, "").slice(0, 20);
    if (name.length < 2) throw new Error("Please enter your full name.");
    if (phone.replace(/\D/g, "").length < 7) throw new Error("Please enter a valid WhatsApp number.");
    const sh = ss.getSheetByName(SHEET_ENTRIES);
    const rows = sh.getLastRow() > 1 ? sh.getRange(2, 3, sh.getLastRow()-1, 1).getDisplayValues().flat() : [];
    if (rows.includes(phone)) throw new Error("This WhatsApp number already has an entry.");
    let code;
    do { code = "4SC-" + Utilities.getUuid().replace(/-/g, "").slice(0, 8).toUpperCase(); }
    while (sh.createTextFinder(code).matchEntireCell(true).findNext());
    sh.appendRow([new Date(), name, phone, code]);
    return {ok:true, code:code};
  } finally { lock.releaseLock(); }
}
function login_(p) {
  const expected = PropertiesService.getScriptProperties().getProperty("ADMIN_PASSWORD");
  if (!expected || String(p.password || "") !== expected) throw new Error("Incorrect admin password.");
  const token = Utilities.getUuid() + Utilities.getUuid();
  CacheService.getScriptCache().put("admin_" + token, "1", TOKEN_TTL_SECONDS);
  return {ok:true, token:token};
}
function requireAdmin_(token) {
  if (!token || CacheService.getScriptCache().get("admin_" + token) !== "1") throw new Error("Admin session expired. Please sign in again.");
}
function listEntries_() {
  const sh = SpreadsheetApp.getActive().getSheetByName(SHEET_ENTRIES);
  const vals = sh.getLastRow() > 1 ? sh.getRange(2,1,sh.getLastRow()-1,4).getValues() : [];
  return {ok:true, entries:vals.map(r=>({created:r[0] instanceof Date ? r[0].toISOString() : String(r[0]),name:r[1],phone:r[2],code:r[3]})).reverse()};
}
function setRegistration_(p) {
  const value = String(p.open) === "true" ? "true" : "false";
  setSetting_(SpreadsheetApp.getActive().getSheetByName(SHEET_SETTINGS), "registration_open", value);
  return {ok:true, open:value === "true"};
}
function draw_(p) {
  const count = Math.max(1, Math.min(100, parseInt(p.count,10) || 3));
  const entries = listEntries_().entries;
  if (entries.length < count) throw new Error("There are fewer entries than requested winners.");
  // Fisher-Yates shuffle using server-side randomness.
  const pool = entries.slice();
  for (let i=pool.length-1;i>0;i--) { const j=Math.floor(Math.random()*(i+1)); [pool[i],pool[j]]=[pool[j],pool[i]]; }
  const winners = pool.slice(0,count).map((x,i)=>({name:firstName_(x.name),code:x.code,prize:i===0?"Grand prize":("Prize "+(i+1))}));
  PropertiesService.getScriptProperties().setProperty("PENDING_WINNERS", JSON.stringify(winners));
  return {ok:true,winners:winners};
}
function publish_() {
  const raw = PropertiesService.getScriptProperties().getProperty("PENDING_WINNERS");
  if (!raw) throw new Error("No pending draw. Run Draw winners first.");
  const winners = JSON.parse(raw);
  const sh = SpreadsheetApp.getActive().getSheetByName(SHEET_WINNERS);
  if (sh.getLastRow() > 1) sh.getRange(2,1,sh.getLastRow()-1,4).clearContent();
  winners.forEach(w=>sh.appendRow([new Date(),w.name,w.code,w.prize]));
  return {ok:true,count:winners.length};
}
function publicWinners_() {
  const sh = SpreadsheetApp.getActive().getSheetByName(SHEET_WINNERS);
  const vals = sh && sh.getLastRow()>1 ? sh.getRange(2,1,sh.getLastRow()-1,4).getValues() : [];
  return {ok:true,winners:vals.map(r=>({name:r[1],code:r[2],prize:r[3]}))};
}
function getSetting_(sh,key) {
  const vals=sh.getDataRange().getDisplayValues();
  for(let i=1;i<vals.length;i++) if(vals[i][0]===key) return vals[i][1];
  return "";
}
function setSetting_(sh,key,value) {
  const vals=sh.getDataRange().getDisplayValues();
  for(let i=1;i<vals.length;i++) if(vals[i][0]===key){sh.getRange(i+1,2).setValue(value);return;}
  sh.appendRow([key,value]);
}
function clean_(v,max) { return String(v||"").replace(/[<>]/g,"").replace(/\s+/g," ").trim().slice(0,max); }
function firstName_(name) { return String(name||"").trim().split(/\s+/)[0] || "Winner"; }
