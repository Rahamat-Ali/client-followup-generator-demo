/* Client Follow-Up & Payment Reminder Generator — CreatorLab Tools (FREE lead magnet, App #17)
   Pure HTML/CSS/JS. Demo mode (EN+BN) + BYOK Gemini/OpenAI. Key in localStorage only.
   Technical checks: (1) Live AI / Demo mode badge, (2) real Gemini (gemini-2.5-flash,
   fallback gemini-1.5-flash) + OpenAI (gpt-4o-mini) calls with friendly error + demo
   fallback, (3) universal languages with own key, (4) README 3-step setup in package. */
"use strict";
const $ = (id) => (typeof document !== "undefined" ? document.getElementById(id) : null);
const els = {
  form: $("generatorForm"), generateBtn: $("generateBtn"), status: $("status"),
  errorBanner: $("errorBanner"),
  resultsSection: $("resultsSection"), results: $("results"), resultsMeta: $("resultsMeta"),
  regenerate: $("regenerate"), copyAll: $("copyAll"), downloadTxt: $("downloadTxt"),
  modeBadge: $("modeBadge"), modeBadge2: $("modeBadge2"),
  openSettings: $("openSettings"), closeSettings: $("closeSettings"), modal: $("settingsModal"),
  provider: $("provider"), apiKey: $("apiKey"), model: $("model"), modelHint: $("modelHint"),
  toggleKey: $("toggleKey"), clearKey: $("clearKey"), saveSettings: $("saveSettings"),
  settingsStatus: $("settingsStatus"), toast: $("toast"),
};
const STORAGE_KEY = "client-followup-generator-settings";
const DEFAULT_MODELS = { gemini: "gemini-2.5-flash", openai: "gpt-4o-mini" };
const GEMINI_FALLBACK_MODEL = "gemini-1.5-flash";
let lastPack = null, lastInput = null, variation = 0;

/* ---------- Settings + mode badge (check 1) ---------- */
function loadSettings() {
  try {
    const s = JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}");
    return { provider: s.provider === "openai" ? "openai" : "gemini", apiKey: s.apiKey || "", model: s.model || "" };
  } catch { return { provider: "gemini", apiKey: "", model: "" }; }
}
function settingsFromForm() {
  const provider = els.provider.value === "openai" ? "openai" : "gemini";
  return { provider, apiKey: els.apiKey.value.trim(), model: els.model.value.trim() || DEFAULT_MODELS[provider] };
}
function modeBadgeText(settings) {
  return settings && settings.apiKey
    ? `🟢 Live AI Active (${settings.provider === "openai" ? "OpenAI" : "Gemini"})`
    : "🟡 Free Demo Mode";
}
function refreshModeBadge() {
  const s = loadSettings();
  const text = modeBadgeText(s);
  for (const badge of [els.modeBadge, els.modeBadge2]) {
    if (!badge) continue;
    badge.textContent = text;
    badge.classList.toggle("badge-live", !!s.apiKey);
    badge.classList.toggle("badge-demo", !s.apiKey);
  }
}
function openSettings() {
  const s = loadSettings();
  els.provider.value = s.provider; els.apiKey.value = s.apiKey;
  els.model.value = s.model || DEFAULT_MODELS[s.provider];
  updateModelHint(false);
  els.modal.classList.remove("hidden"); els.apiKey.focus();
}
function closeSettings() { els.modal.classList.add("hidden"); els.openSettings.focus(); }
function updateModelHint(reset = true) {
  const provider = els.provider.value === "openai" ? "openai" : "gemini";
  if (reset && (!els.model.value.trim() || Object.values(DEFAULT_MODELS).includes(els.model.value.trim()) || els.model.value.trim() === GEMINI_FALLBACK_MODEL))
    els.model.value = DEFAULT_MODELS[provider];
  els.modelHint.textContent = provider === "gemini"
    ? `Default: ${DEFAULT_MODELS.gemini} (falls back to ${GEMINI_FALLBACK_MODEL} if unavailable). Change only if your provider account uses a different model.`
    : `Default: ${DEFAULT_MODELS.openai}. Change only if your provider account uses a different model.`;
}
function showToast(m) {
  els.toast.textContent = m; els.toast.classList.remove("hidden");
  setTimeout(() => els.toast.classList.add("hidden"), 2200);
}
async function copyText(text, message = "Copied to clipboard") {
  try { await navigator.clipboard.writeText(text); showToast(message); }
  catch {
    const ta = document.createElement("textarea"); ta.value = text; document.body.appendChild(ta);
    ta.select(); document.execCommand("copy"); ta.remove(); showToast(message);
  }
}

/* ---------- Helpers ---------- */
function clean(t) { return String(t || "").trim().replace(/\s+/g, " "); }
function cleanBlock(t) { return String(t || "").trim().replace(/\r\n/g, "\n"); }
function escapeHtml(s) {
  return String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}
function parseNumber(v) {
  if (v === null || v === undefined) return 0;
  const s = String(v).trim().toLowerCase().replace(/,/g, "").replace(/[$€£৳₹₱]/g, "");
  const m = s.match(/^([\d.]+)\s*([kmb])?/);
  if (!m) return 0;
  const mult = m[2] === "k" ? 1e3 : m[2] === "m" ? 1e6 : m[2] === "b" ? 1e9 : 1;
  const n = parseFloat(m[1]) * mult;
  return Number.isFinite(n) ? n : 0;
}
const CURRENCIES = {
  USD: "$", EUR: "€", GBP: "£", BDT: "৳", INR: "₹",
  AUD: "A$", CAD: "C$", AED: "AED ", PKR: "Rs ", PHP: "₱",
};
function money(n, currency = "USD") {
  const sym = CURRENCIES[currency] || `${currency} `;
  const rounded = Math.round((Number(n) || 0) * 100) / 100;
  return `${sym}${rounded.toLocaleString("en-US", { minimumFractionDigits: rounded % 1 ? 2 : 0, maximumFractionDigits: 2 })}`;
}
const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));
function splitList(t) {
  return String(t || "").split(/[\n,;•]+/).map((x) => clean(x.replace(/^[-*]\s*/, ""))).filter(Boolean);
}
function packCard(title, sub, bodyText) {
  return `<article class="pack-card"><div class="pack-head"><div><h3>${escapeHtml(title)}</h3><p>${escapeHtml(sub)}</p></div>
    <button class="btn btn-ghost copy-block" type="button" data-copy="${escapeHtml(bodyText)}">Copy</button></div>
    <pre class="pack-body">${escapeHtml(bodyText)}</pre></article>`;
}
function checkCard(title, checks, nextStep) {
  return `<article class="pack-card"><div class="pack-head"><div><h3>${escapeHtml(title)}</h3><p>${checks.filter((c) => c.ok).length}/${checks.length}</p></div></div>
    <ul class="check-list">${checks.map((c) => `<li class="${c.ok ? "ok" : "warn"}">${c.ok ? "✓" : "△"} ${escapeHtml(c.label)}</li>`).join("")}</ul>
    <p class="delivery">${escapeHtml(nextStep)}</p></article>`;
}
function listOr(v, fb, max) {
  const arr = Array.isArray(v) ? v.map((x) => clean(x)).filter(Boolean) : [];
  return (arr.length ? arr : fb).slice(0, max);
}
function textOr(v, fb) { return cleanBlock(v) || fb; }


/* ---------- Demo wording (EN + BN) ---------- */
function daysLate(input) {
  if (!input.dueDate) return 0;
  const due = new Date(input.dueDate + "T00:00:00");
  if (Number.isNaN(due.getTime())) return 0;
  const today = new Date(); today.setHours(0, 0, 0, 0);
  return Math.max(0, Math.round((today - due) / 86400000));
}
function demoResult(input) {
  const bn = input.language === "Bangla";
  const client = input.clientName, project = input.project;
  const sender = input.senderName || "";
  const amt = input.amountNum > 0 ? money(input.amountNum, input.currency) : "";
  const late = daysLate(input);
  const due = input.dueDate || "";
  const type = input.messageType;
  const sign = sender ? (bn ? `\n\nশুভেচ্ছা,\n${sender}` : `\n\nBest regards,\n${sender}`) : (bn ? "\n\nশুভেচ্ছা" : "\n\nBest regards");
  let emails, dm, subjects, timeline, nextStep;
  if (bn) {
    if (type === "Overdue invoice reminder") {
      emails = [
        `বিষয়: ${project} — পেমেন্টের ছোট্ট রিমাইন্ডার\n\nহ্যালো ${client},\n\nআশা করি ভালো আছেন। ${project}-এর ইনভয়েস${amt ? ` (${amt})` : ""}${due ? `, যার ডিউ ডেট ছিল ${due}` : ""}, সেটির কথা মনে করিয়ে দিচ্ছি${late ? ` — এখন ${late} দিন পেরিয়ে গেছে` : ""}। হয়তো ব্যস্ততায় চোখ এড়িয়ে গেছে।\n\nসুবিধামতো সময়ে পেমেন্টটা করে দিলে কৃতজ্ঞ থাকব। কোনো প্রশ্ন থাকলে জানাবেন।${sign}`,
        `বিষয়: ${project} — ইনভয়েস${amt ? ` ${amt}` : ""} এখনো বাকি\n\nহ্যালো ${client},\n\n${project}-এর ইনভয়েস${amt ? ` (${amt})` : ""}${due ? ` ${due} তারিখে ডিউ ছিল` : " ডিউ হয়ে গেছে"}${late ? ` এবং এখন ${late} দিন ওভারডিউ` : ""}। কাজটি সম্পন্ন করে ডেলিভারি দেওয়া হয়েছে, তাই পেমেন্টটা এই সপ্তাহে পেলে ভালো হয়।\n\nপেমেন্টে কোনো সমস্যা থাকলে জানান — আমরা একটা সমাধান বের করতে পারি। নাহলে আজ/কালের মধ্যে পেমেন্ট করে কনফার্ম করলে উপকৃত হব।${sign}`,
        `বিষয়: জরুরি: ${project} — বকেয়া পেমেন্ট${amt ? ` ${amt}` : ""}\n\nহ্যালো ${client},\n\nএটি ${project}-এর বকেয়া ইনভয়েস${amt ? ` (${amt})` : ""} নিয়ে আমার শেষ রিমাইন্ডার${late ? ` — ${late} দিন ওভারডিউ` : ""}। পেমেন্ট না পেলে পরবর্তী কাজ/সাপোর্ট স্থগিত রাখতে হবে, যা আমি চাই না।\n\nঅনুগ্রহ করে ৩ কর্মদিবসের মধ্যে পেমেন্ট করুন অথবা কবে পেমেন্ট হবে তা লিখিতভাবে জানান।${sign}`,
      ];
      dm = `হ্যালো ${client} 👋 ${project}-এর ইনভয়েস${amt ? ` (${amt})` : ""}টা মনে করিয়ে দিচ্ছি${late ? ` — ${late} দিন ওভারডিউ` : ""}। সুবিধামতো পেমেন্ট করে দিলে খুব উপকার হয়। কোনো সমস্যা থাকলে জানাবেন!`;
      subjects = [`${project} — পেমেন্টের ছোট্ট রিমাইন্ডার`, `ইনভয়েস${amt ? ` ${amt}` : ""} বাকি: ${project}`, `${client}, ${project}-এর পেমেন্ট আপডেট?`, `জরুরি: বকেয়া ইনভয়েস — ${project}`];
      timeline = ["দিন ০ (ডিউ ডেট): ভদ্র রিমাইন্ডার + ইনভয়েস আবার পাঠান", "দিন ৩: ছোট DM/ইমেইল — পেমেন্ট পৌঁছেছে কিনা জিজ্ঞেস করুন", "দিন ৭: ফার্ম ইমেইল (ভ্যারিয়েন্ট ২) + নির্দিষ্ট তারিখ চান", "দিন ১৪: ফাইনাল নোটিস (ভ্যারিয়েন্ট ৩) — কাজ স্থগিতের কথা জানান", "দিন ২১+: চুক্তি অনুযায়ী লেট ফি / আইনি পরামর্শ বিবেচনা করুন"].join("\n");
    } else if (type === "Friendly check-in") {
      emails = [
        `বিষয়: ${project} — কেমন চলছে?\n\nহ্যালো ${client},\n\nআশা করি ভালো আছেন। ${project} নিয়ে খোঁজ নিতে লিখছি — সব ঠিকঠাক চলছে তো? কোনো সাহায্য বা ছোটখাটো আপডেট লাগলে জানাবেন, আমি আছি।${sign}`,
        `বিষয়: ${client}, ${project}-এর পরের ধাপ?\n\nহ্যালো ${client},\n\n${project}-এর কাজটা কেমন লাগল জানতে ইচ্ছে করছিল। ফলাফল ভালো হলে পরের ধাপ নিয়েও কথা বলতে পারি — নতুন আইডিয়া থাকলে শেয়ার করুন, আমি প্রস্তাব তৈরি করে দেব।${sign}`,
        `বিষয়: ছোট্ট আপডেট চেক — ${project}\n\nহ্যালো ${client},\n\nশুধু চেক করছি ${project} নিয়ে সব ঠিক আছে কিনা। কোনো পরিবর্তন, প্রশ্ন বা নতুন প্রয়োজন থাকলে এক লাইনে জানালেই হবে।${sign}`,
      ];
      dm = `হ্যালো ${client} 👋 ${project} কেমন চলছে? কোনো আপডেট বা সাহায্য লাগলে জানাবেন!`;
      subjects = [`${project} — কেমন চলছে?`, `${client}, ছোট্ট চেক-ইন`, `${project}-এর পরের ধাপ নিয়ে ভাবছেন?`];
      timeline = ["প্রতি ২–৪ সপ্তাহে একবার হালকা চেক-ইন (স্প্যাম নয়)", "ভালো ফলাফল পেলে টেস্টিমোনিয়াল/রেফারেল চান", "নতুন প্রয়োজন শুনলে ২৪ ঘণ্টায় ছোট প্রস্তাব পাঠান", "৩ বার উত্তর না পেলে ২ মাস বিরতি দিন"].join("\n");
    } else {
      emails = [
        `বিষয়: ${project} — প্রস্তাবটি নিয়ে আপডেট?\n\nহ্যালো ${client},\n\nআশা করি ভালো আছেন। ${project} নিয়ে পাঠানো প্রস্তাব${amt ? ` (${amt})` : ""}টির কথা মনে করিয়ে দিচ্ছি। কোনো প্রশ্ন থাকলে বা স্কোপ/বাজেটে পরিবর্তন চাইলে জানাবেন — আমি মানিয়ে নিতে পারি।\n\nসুবিধামতো একটা ছোট কলেও কথা বলতে পারি।${sign}`,
        `বিষয়: ${client}, ${project} শুরু করার জন্য প্রস্তুত\n\nহ্যালো ${client},\n\n${project}-এর প্রস্তাব${amt ? ` (${amt})` : ""} নিয়ে সিদ্ধান্ত জানতে লিখছি। আমার ক্যালেন্ডারে এই মাসে সীমিত স্লট আছে, তাই তারিখ ধরে রাখতে চাইলে এই সপ্তাহে কনফার্ম করলে ভালো হয়।\n\nবাজেট বা স্কোপ নিয়ে দ্বিধা থাকলে বলুন — ছোট করে শুরু করার অপশনও আছে।${sign}`,
        `বিষয়: শেষ চেক — ${project} প্রস্তাব\n\nহ্যালো ${client},\n\n${project} নিয়ে আর বিরক্ত করতে চাই না, তাই এটাই শেষ ফলো-আপ। এখন সময় না হলে সমস্যা নেই — ভবিষ্যতে প্রয়োজন হলে জানাবেন, প্রস্তাব${amt ? ` (${amt})` : ""}টি তখন আপডেট করে দেব।\n\nএক লাইনে জানালেই হবে: এগোব, পরে, নাকি এখন নয়।${sign}`,
      ];
      dm = `হ্যালো ${client} 👋 ${project}-এর প্রস্তাব${amt ? ` (${amt})` : ""}টা দেখেছেন? প্রশ্ন থাকলে জানাবেন, ছোট কলেও কথা বলতে পারি।`;
      subjects = [`${project} — প্রস্তাবটি নিয়ে আপডেট?`, `${client}, ${project} শুরু করব?`, `শেষ চেক: ${project}`, `${project} — ছোট করে শুরু করার অপশন`];
      timeline = ["দিন ২–৩: ভদ্র ফলো-আপ (ভ্যারিয়েন্ট ১)", "দিন ৭: ভ্যালু যোগ করুন — উদাহরণ/আইডিয়া পাঠান (ভ্যারিয়েন্ট ২)", "দিন ১৪: শেষ চেক (ভ্যারিয়েন্ট ৩) — সহজ হ্যাঁ/না চান", "উত্তর না পেলে: ১ মাস পর একবার চেক-ইন, তারপর থামুন"].join("\n");
    }
    nextStep = "পরের ধাপ: ভ্যারিয়েন্ট ১ আজই পাঠান, ক্যালেন্ডারে পরের ফলো-আপের তারিখ বসান, আর উত্তর এলে স্কোপ/পেমেন্ট লিখিতভাবে কনফার্ম করুন।";
  } else {
    if (type === "Overdue invoice reminder") {
      emails = [
        `Subject: Friendly reminder — ${project} invoice${amt ? ` (${amt})` : ""}\n\nHi ${client},\n\nHope you're well. Just a friendly reminder about the invoice for ${project}${amt ? ` (${amt})` : ""}${due ? `, which was due on ${due}` : ""}${late ? ` — it's now ${late} day${late === 1 ? "" : "s"} overdue` : ""}. It may have slipped through a busy inbox.\n\nI'd really appreciate payment when you get a moment. Any questions, just reply here.${sign}`,
        `Subject: ${project} — invoice${amt ? ` ${amt}` : ""} still outstanding\n\nHi ${client},\n\nFollowing up on the ${project} invoice${amt ? ` (${amt})` : ""}${due ? ` due ${due}` : ""}${late ? `, now ${late} days overdue` : ""}. The work has been delivered, so I'd appreciate payment this week.\n\nIf there's an issue with payment, please tell me and we'll work out a plan. Otherwise, could you pay and confirm today or tomorrow?${sign}`,
        `Subject: Final reminder — ${project} payment${amt ? ` ${amt}` : ""} overdue\n\nHi ${client},\n\nThis is my final reminder about the outstanding ${project} invoice${amt ? ` (${amt})` : ""}${late ? `, ${late} days overdue` : ""}. If payment isn't received, I'll need to pause further work/support, which I'd rather not do.\n\nPlease pay within 3 business days, or reply in writing with the date payment will be made.${sign}`,
      ];
      dm = `Hi ${client} 👋 Quick reminder on the ${project} invoice${amt ? ` (${amt})` : ""}${late ? ` — ${late} days overdue` : ""}. Could you process it when you get a chance? Happy to resend the invoice if helpful.`;
      subjects = [`Friendly reminder — ${project} invoice${amt ? ` (${amt})` : ""}`, `${project}: payment update?`, `Invoice${amt ? ` ${amt}` : ""} outstanding — ${project}`, `Final reminder — ${project} payment overdue`];
      timeline = ["Day 0 (due date): polite reminder + resend the invoice", "Day 3: short DM/email — ask if payment is on its way", "Day 7: firm email (variant 2) + ask for a specific date", "Day 14: final notice (variant 3) — mention pausing work", "Day 21+: late fee per your agreement / consider professional advice"].join("\n");
    } else if (type === "Friendly check-in") {
      emails = [
        `Subject: How is ${project} going?\n\nHi ${client},\n\nHope you're well. Just checking in on ${project} — is everything running smoothly? If you need a small update or a hand with anything, I'm here.${sign}`,
        `Subject: ${client}, what's next after ${project}?\n\nHi ${client},\n\nI'd love to hear how ${project} is performing. If the results are good, we could talk about the next step — share any new idea and I'll put together a short proposal.${sign}`,
        `Subject: Quick check-in — ${project}\n\nHi ${client},\n\nJust checking everything is fine with ${project}. Any changes, questions or new needs — a one-line reply is plenty.${sign}`,
      ];
      dm = `Hi ${client} 👋 How is ${project} going? Let me know if you need any update or help!`;
      subjects = [`How is ${project} going?`, `${client}, quick check-in`, `Thinking about the next step after ${project}?`];
      timeline = ["Check in lightly every 2–4 weeks (not spam)", "Good results? Ask for a testimonial / referral", "New need mentioned? Send a short proposal within 24h", "No reply 3 times? Pause for 2 months"].join("\n");
    } else {
      emails = [
        `Subject: ${project} — any update on the proposal?\n\nHi ${client},\n\nHope you're well. Just following up on the proposal I sent for ${project}${amt ? ` (${amt})` : ""}. If you have questions, or want the scope/budget adjusted, I'm happy to adapt.\n\nWe can also jump on a short call whenever suits you.${sign}`,
        `Subject: ${client}, ready to start ${project} when you are\n\nHi ${client},\n\nChecking in on the ${project} proposal${amt ? ` (${amt})` : ""}. My calendar has limited slots this month, so confirming this week helps me hold your start date.\n\nIf budget or scope is the hesitation, tell me — we can start smaller and grow from there.${sign}`,
        `Subject: Last check — ${project} proposal\n\nHi ${client},\n\nI don't want to keep nudging, so this is my last follow-up on ${project}. If the timing isn't right, no problem at all — just let me know and I'll update the proposal${amt ? ` (${amt})` : ""} when you're ready.\n\nA one-line reply is perfect: go ahead, later, or not now.${sign}`,
      ];
      dm = `Hi ${client} 👋 Did you get a chance to look at the ${project} proposal${amt ? ` (${amt})` : ""}? Happy to answer questions or jump on a short call.`;
      subjects = [`${project} — any update on the proposal?`, `${client}, shall we start ${project}?`, `Last check: ${project}`, `${project} — option to start smaller`];
      timeline = ["Day 2–3: polite follow-up (variant 1)", "Day 7: add value — example/idea + variant 2", "Day 14: last check (variant 3) — make yes/no easy", "Still no reply: one check-in after a month, then stop"].join("\n");
    }
    nextStep = "Next step: send variant 1 today, put the next follow-up date in your calendar, and confirm scope/payment in writing when they reply.";
  }
  return { emails, dm, subjects, timeline, nextStep };
}
function packChecks(pack, input) {
  const bn = input.language === "Bangla";
  const items = [
    [!!input.clientName, bn ? "ক্লায়েন্টের নাম আছে" : "Client named personally"],
    [!!input.project, bn ? "প্রজেক্ট নির্দিষ্ট করে বলা আছে" : "Project named specifically"],
    [input.messageType === "Friendly check-in" || input.amountNum > 0, bn ? "অ্যামাউন্ট দেওয়া আছে (প্রযোজ্য হলে)" : "Amount included where relevant"],
    [input.messageType !== "Overdue invoice reminder" || !!input.dueDate, bn ? "ডিউ ডেট দেওয়া আছে" : "Due date included for invoice"],
    [pack.emails.length === 3, bn ? "৩টি ভ্যারিয়েন্ট তৈরি" : "3 variants ready (gentle → firm)"],
    [!!pack.dm && pack.subjects.length >= 3, bn ? "DM + সাবজেক্ট লাইন তৈরি" : "Short DM + subject lines ready"],
  ];
  return items.map(([ok, label]) => ({ ok: !!ok, label }));
}
function buildPrompt(input) {
  const amt = input.amountNum > 0 ? money(input.amountNum, input.currency) : "(no amount given)";
  return `You write client follow-up messages for a freelancer. Be polite, clear and never threatening or deceptive. No guarantee that the client will reply or pay.
Client: ${input.clientName} | Sender: ${input.senderName || "(unnamed)"} | Project: ${input.project} | Type: ${input.messageType} | Amount: ${amt} | Due date: ${input.dueDate || "(none)"} | Days overdue: ${daysLate(input)} | Tone: ${input.tone}
Write EVERYTHING in ${input.language}, in a ${input.tone} tone. If the language is not English, write naturally in that language.
Return ONLY valid JSON (no markdown fences) with exactly these keys:
{
  "emails": ["gentle email with subject line", "firmer email with subject line", "final/last-check email with subject line"],
  "dm": "one short DM/message version, 2-3 sentences",
  "subjects": ["4 subject lines"],
  "timeline": "escalation / follow-up timeline, one step per line, line breaks as \\n",
  "nextStep": "one concrete next step"
}`;
}
function normalizeAIPack(obj, input) {
  const fb = demoResult(input);
  const emails = Array.isArray(obj?.emails) ? obj.emails.map((x) => cleanBlock(x)).filter(Boolean) : [];
  return {
    emails: (emails.length ? emails : fb.emails).slice(0, 3),
    dm: textOr(obj?.dm, fb.dm),
    subjects: listOr(obj?.subjects, fb.subjects, 6),
    timeline: textOr(obj?.timeline, fb.timeline),
    nextStep: clean(obj?.nextStep) || fb.nextStep,
  };
}
function packToText(pack, input) {
  return [
    `CLIENT FOLLOW-UP PACK — ${input.clientName} (${input.project})`,
    `Type: ${input.messageType}${input.amountNum > 0 ? ` · Amount: ${money(input.amountNum, input.currency)}` : ""}${input.dueDate ? ` · Due: ${input.dueDate}` : ""}`,
    ``, `EMAIL 1 — GENTLE`, pack.emails[0] || "",
    ``, `EMAIL 2 — FIRM`, pack.emails[1] || "",
    ``, `EMAIL 3 — FINAL`, pack.emails[2] || "",
    ``, `SHORT DM`, pack.dm,
    ``, `SUBJECT LINES`, ...pack.subjects.map((s) => `- ${s}`),
    ``, `ESCALATION TIMELINE`, pack.timeline,
    ``, pack.nextStep,
    ``, `Review before sending. These messages do not guarantee a reply or payment.`,
  ].join("\n");
}
function render(pack, input) {
  const bn = input.language === "Bangla";
  const labels = bn ? ["ইমেইল ১ — ভদ্র", "ইমেইল ২ — ফার্ম", "ইমেইল ৩ — ফাইনাল"] : ["Email 1 — Gentle", "Email 2 — Firm", "Email 3 — Final"];
  els.results.innerHTML = [
    ...pack.emails.map((e, i) => packCard(labels[i] || `Email ${i + 1}`, bn ? "কপি করে পাঠান" : "Copy, personalise, send", e)),
    packCard(bn ? "ছোট DM" : "Short DM", bn ? "WhatsApp / Messenger / LinkedIn" : "WhatsApp / Messenger / LinkedIn", pack.dm),
    packCard(bn ? "সাবজেক্ট লাইন" : "Subject lines", bn ? "পছন্দমতো বেছে নিন" : "Pick the one that fits", pack.subjects.map((s) => `- ${s}`).join("\n")),
    packCard(bn ? "এসক্যালেশন টাইমলাইন" : "Escalation timeline", bn ? "কবে কোনটা পাঠাবেন" : "When to send what", pack.timeline),
    checkCard(bn ? "ফলো-আপ চেক" : "Follow-up check", packChecks(pack, input), pack.nextStep),
  ].join("");
  els.resultsSection.classList.remove("hidden");
}
function readInput() {
  const v = (id) => clean($(id).value);
  return {
    clientName: v("clientName"), senderName: v("senderName"), project: v("project"),
    messageType: v("messageType"), amount: v("amount"), amountNum: parseNumber(v("amount")),
    currency: v("currency") || "USD", dueDate: v("dueDate"),
    tone: v("tone"), language: v("language"),
  };
}
function validateInput(input) {
  if (!input.clientName) return ["Please enter the client name (e.g. Sarah from Bloom Studio).", "clientName"];
  if (!input.project) return ["Please enter the project (e.g. logo + brand identity package).", "project"];
  return null;
}
const SAMPLES = [
  { clientName: "Sarah from Bloom Studio", senderName: "Alex Rahman", project: "logo + brand identity package", messageType: "Overdue invoice reminder", amount: "850", currency: "USD", dueDate: "2026-12-14", tone: "Friendly & professional", language: "English" },
  { clientName: "Karim, Dhaka Foods", senderName: "Rahim Uddin", project: "মেনু ডিজাইন ও সোশ্যাল মিডিয়া পোস্ট", messageType: "Proposal follow-up", amount: "25000", currency: "BDT", dueDate: "", tone: "Friendly & professional", language: "Bangla" },
  { clientName: "James at Northwind", senderName: "Alex Rahman", project: "landing page redesign", messageType: "Friendly check-in", amount: "", currency: "USD", dueDate: "", tone: "Warm & casual", language: "English" },
];

/* ---------- AI (checks 2 + 3): real fetch, friendly errors, any language ---------- */
function parseAIJson(text) {
  const cleaned = String(text || "").replace(/```json|```/g, "").trim();
  const start = cleaned.indexOf("{"), end = cleaned.lastIndexOf("}");
  if (start < 0 || end <= start) throw new Error("AI returned no JSON");
  return JSON.parse(cleaned.slice(start, end + 1));
}
function friendlyError(err) {
  const msg = String(err?.message || err || "");
  let detail = "network or provider error";
  if (/\b(400|401|403)\b|api key|invalid|permission|unauthorized/i.test(msg)) detail = "the API key was rejected";
  else if (/\b429\b|quota|rate limit/i.test(msg)) detail = "provider quota / rate limit reached";
  else if (/\b404\b|not found|model/i.test(msg)) detail = "the selected model was not found for this key";
  else if (/failed to fetch|network/i.test(msg)) detail = "network error — check your connection";
  return `API Key error: Please check your key in Settings or clear it to use Demo Mode. (${detail}) Showing the demo result instead.`;
}
async function fetchGemini(model, apiKey, prompt) {
  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`, {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }], generationConfig: { temperature: 0.7 } }),
  });
  if (!res.ok) throw new Error(`Gemini ${res.status}: ${(await res.text()).slice(0, 200)}`);
  const data = await res.json();
  return data?.candidates?.[0]?.content?.parts?.map((x) => x.text || "").join("") || "";
}
async function callAI(input, settings) {
  const prompt = buildPrompt(input);
  const model = settings.model || DEFAULT_MODELS[settings.provider];
  let text = "";
  if (settings.provider === "gemini") {
    try {
      text = await fetchGemini(model, settings.apiKey, prompt);
    } catch (err) {
      // Fallback model only when the default is unavailable for this key/account.
      if (model === DEFAULT_MODELS.gemini && /\b(400|404)\b|not found|model/i.test(String(err?.message || err))) {
        text = await fetchGemini(GEMINI_FALLBACK_MODEL, settings.apiKey, prompt);
      } else throw err;
    }
  } else {
    const res = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${settings.apiKey}` },
      body: JSON.stringify({ model, messages: [{ role: "user", content: prompt }], temperature: 0.7 }),
    });
    if (!res.ok) throw new Error(`OpenAI ${res.status}: ${(await res.text()).slice(0, 200)}`);
    const data = await res.json();
    text = data?.choices?.[0]?.message?.content || "";
  }
  if (!clean(text)) throw new Error("AI returned an empty response");
  return normalizeAIPack(parseAIJson(text), input);
}

async function generate() {
  const input = readInput();
  els.errorBanner.classList.add("hidden"); els.errorBanner.textContent = "";
  const problem = validateInput(input);
  if (problem) {
    els.status.textContent = problem[0];
    const f = $(problem[1]); if (f) f.focus();
    return;
  }
  lastInput = input;
  const settings = loadSettings();
  els.generateBtn.disabled = true;
  try {
    if (settings.apiKey) {
      els.status.textContent = `🟢 Live AI Active (${settings.provider === "openai" ? "OpenAI" : "Gemini"}) — writing your follow-up pack in ${input.language}…`;
      try {
        lastPack = await callAI(input, settings);
        els.status.textContent = "Done — AI follow-up pack generated. Review it before sending; nothing is sent automatically.";
      } catch (err) {
        lastPack = demoResult(input);
        const friendly = friendlyError(err);
        els.errorBanner.textContent = friendly;
        els.errorBanner.classList.remove("hidden");
        els.status.textContent = friendly;
      }
    } else {
      lastPack = demoResult(input);
      els.status.textContent = input.language === "Bangla" || input.language === "English"
        ? "Done — demo follow-up pack generated. Add your API key in Settings for Live AI in any language."
        : `Done — demo mode supports English + Bangla, so this is in English. Add your Gemini/OpenAI key in Settings for ${input.language}.`;
    }
    render(lastPack, input);
    els.resultsSection.scrollIntoView({ behavior: "smooth", block: "start" });
  } finally { els.generateBtn.disabled = false; }
}
function applySample(i) {
  const s = SAMPLES[i]; if (!s) return;
  for (const [id, value] of Object.entries(s)) { const el = $(id); if (el) el.value = value; }
  variation = 0; generate();
}

/* ---------- Events ---------- */
if (typeof document !== "undefined" && els.form) {
  els.form.addEventListener("submit", (e) => { e.preventDefault(); variation = 0; generate(); });
  els.regenerate.addEventListener("click", () => { variation += 1; generate(); });
  els.copyAll.addEventListener("click", () => { if (lastPack) copyText(packToText(lastPack, lastInput), "Full pack copied"); });
  els.downloadTxt.addEventListener("click", () => {
    if (!lastPack) return;
    const blob = new Blob([packToText(lastPack, lastInput)], { type: "text/plain" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob); a.download = "client-followup-pack.txt"; a.click();
    URL.revokeObjectURL(a.href);
  });
  els.results.addEventListener("click", (e) => {
    const btn = e.target.closest(".copy-block");
    if (btn) copyText(btn.dataset.copy || "");
    const printBtn = e.target.closest(".print-invoice");
    if (printBtn) window.print();
  });
  document.querySelectorAll(".chip").forEach((chip) =>
    chip.addEventListener("click", () => applySample(Number(chip.dataset.sample))));
  els.openSettings.addEventListener("click", openSettings);
  els.closeSettings.addEventListener("click", closeSettings);
  els.modal.addEventListener("click", (e) => { if (e.target === els.modal) closeSettings(); });
  els.provider.addEventListener("change", () => updateModelHint(true));
  els.toggleKey.addEventListener("click", () => {
    const show = els.apiKey.type === "password";
    els.apiKey.type = show ? "text" : "password";
    els.toggleKey.textContent = show ? "Hide" : "Show";
  });
  els.saveSettings.addEventListener("click", () => {
    const s = settingsFromForm();
    localStorage.setItem(STORAGE_KEY, JSON.stringify(s));
    refreshModeBadge();
    els.settingsStatus.textContent = s.apiKey
      ? `Saved. ${modeBadgeText(s)} — your key stays in this browser.`
      : "Saved. 🟡 Free Demo Mode — no key added.";
    showToast(s.apiKey ? "Live AI Active" : "Demo Mode");
  });
  els.clearKey.addEventListener("click", () => {
    localStorage.removeItem(STORAGE_KEY); els.apiKey.value = "";
    refreshModeBadge();
    els.settingsStatus.textContent = "Key removed. 🟡 Free Demo Mode.";
  });
  refreshModeBadge();
}
if (typeof module !== "undefined" && module.exports) {
  module.exports = { demoResult, normalizeAIPack, parseAIJson, buildPrompt, packChecks, packToText, validateInput, parseNumber, money, escapeHtml, splitList, modeBadgeText, friendlyError, DEFAULT_MODELS, GEMINI_FALLBACK_MODEL, SAMPLES, CURRENCIES , daysLate };
}
