(function () {
  "use strict";

  const DAYS = ["月", "火", "水", "木", "金", "土", "日"];
  const MOBILE_DAYS = DAYS.slice(0, 6);
  const PERIODS = [1, 2, 3, 4, 5, 6, 7];
  const SCALE = ["そう思う", "ややそう思う", "どちらともいえない", "あまりそう思わない", "そう思わない"];
  const SCALE_DISPLAY_ORDER = [4, 3, 2, 1, 0];
  const AI_USAGE_SCALE = ["使えない", "どちらかといえば使えない", "どちらともいえない", "どちらかといえば使える", "使える"];
  const TEXTBOOK_OPTIONS = ["買わなくてOK", "あると便利", "必須"];
  const ATTEND_FREQ = ["毎回", "時々"];
  const ATTEND_WAYS = ["点呼", "出席カード", "パスワード入力", "リアペ・提出物", "動画視聴", "その他"];
  const TASK_FREQ = ["毎回", "時々"];
  const TASK_TYPES = ["小テスト", "問題演習", "リアクションペーパー", "予習", "音読・録音", "その他"];
  const EXAM_MODE = ["教場（対面）", "オンライン"];
  const EXAM_REF = ["参照可", "参照不可"];
  const EXAM_FORMATS = ["論述", "選択・穴埋め", "計算", "口頭・実技", "その他"];
  const REPORT_TIMING = ["通常課題", "中間", "期末"];
  const REPORT_LENGTH = [
    "短め（〜200字 / 〜100 words）",
    "普通（200〜600字 / 100〜300 words）",
    "長い（600〜3,000字 / 300〜1,500 words）",
    "とても長い（3,000字〜 / 1,500 words〜）",
  ];
  const PRESENT_TYPES = ["個人プレゼン", "グループプレゼン", "ディスカッション・GW"];
  const LIKERT = [
    "内容が面白い",
    "説明がわかりやすい",
    "課題や試験の負担が軽い",
    "先生が優しい",
    "授業に行っていないので、細かいところはよくわからない",
  ];
  const METHODS = [
    "出席確認",
    "小テストや一定期間ごとに出される課題",
    "グループワークや発表",
    "オンデマンド動画",
    "中間試験",
    "期末試験",
    "レポート",
    "その他",
  ];
  const RATINGS = [
    {
      key: "content",
      label: "授業の内容に関して",
      short: "内容",
      low: "退屈...寝てしまいそう...",
      mid: "普通",
      high: "面白い！神！",
      guide: {
        1: "退屈...寝てしまいそう...",
        2: "やや物足りない",
        3: "普通",
        4: "面白い・ためになる",
        5: "面白い！神！",
      },
    },
    {
      key: "credit",
      label: "単位に関して",
      short: "単位",
      low: "半分は落とすといっても過言ではない",
      mid: "普通",
      high: "ほぼすべての人が単位を取れる",
      guide: {
        1: "半分は落とすといっても過言ではない",
        2: "やや厳しい",
        3: "普通（やれば取れる）",
        4: "取りやすい",
        5: "ほぼすべての人が単位を取れる",
      },
    },
    {
      key: "grade",
      label: "成績に関して",
      short: "成績",
      low: "どんなにがんばってもAかB",
      mid: "普通",
      high: "適当にやってもA+とれる",
      guide: {
        1: "どんなにがんばってもAかB",
        2: "やや辛い",
        3: "普通",
        4: "良い成績が狙いやすい",
        5: "適当にやってもA+とれる",
      },
    },
  ];
  const VISIBLE_LIKERT_INDICES = [1, 2, 3, 4]; // index 0「内容が面白い」は非表示（GAS列互換のため配列長は維持）
  const LIKERT_OPTIONAL_INDICES = new Set([3]); // 「先生が優しい」は任意
  const REQUIRED_LIKERT_INDICES = [1, 2, 4];
  const REQUIRED_PER_COURSE = 7;
  const EXAMPLE_TEXT =
    "月2 ミクロ経済学入門\n火1 線形代数入門\n水3 経済数学入門\n木2 日本経済論\n金4 ゲーム理論入門\nオンデマンド 政治の世界";
  const EXAMPLE_CSV =
    "曜日,時限,授業名,担当教員\n月,2,ミクロ経済学入門,\n火,1,線形代数入門,\n木,2,日本経済論,";

  const STORAGE_KEY = "keiken-pages-state-v1";
  const DEVICE_KEY = "keiken-pages-device-v1";
  const GAS_ENDPOINT = ((window.KEIKEN_CONFIG && window.KEIKEN_CONFIG.GAS_ENDPOINT) || "").trim();
  const IS_LINE_BROWSER = /Line\//i.test(navigator.userAgent || "");

  /* ---------- Utilities ---------- */
  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function uniqueId() {
    if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
    return Math.random().toString(36).slice(2) + Date.now().toString(36);
  }

  function getDeviceId() {
    try {
      const saved = localStorage.getItem(DEVICE_KEY);
      if (saved && /^[a-f0-9]{32,64}$/.test(saved)) return saved;
      const arr = new Uint8Array(24);
      crypto.getRandomValues(arr);
      const id = Array.from(arr, (b) => b.toString(16).padStart(2, "0")).join("");
      localStorage.setItem(DEVICE_KEY, id);
      return id;
    } catch (_) {
      return uniqueId().replace(/[^a-zA-Z0-9]/g, "");
    }
  }

  function blankReview() {
    return {
      content: null,
      credit: null,
      grade: null,
      methods: [],
      methodsNone: false,
      methodOther: "",
      likert: LIKERT.map(() => null),
      aiUsage: null,
      textbook: "",
      attendFreq: "",
      attendWays: [],
      taskFreq: "",
      taskTypes: [],
      midExamMode: "",
      midExamRef: "",
      midExamFormats: [],
      finalExamMode: "",
      finalExamRef: "",
      finalExamFormats: [],
      reportTiming: [],
      reportLength: "",
      presentTypes: [],
      atmosphere: "",
      advice: "",
      tips: "",
    };
  }

  function rateDone(x) {
    return typeof x === "number" && x >= 1 && x <= 5 && Number.isInteger(x);
  }

  function completeCount(r) {
    const likert = Array.isArray(r.likert) ? r.likert : [];
    const reqLikert = REQUIRED_LIKERT_INDICES.filter(
      (idx) => typeof likert[idx] === "number" && likert[idx] >= 0 && likert[idx] < SCALE.length
    ).length;
    return (
      Number(rateDone(r.content)) +
      Number(rateDone(r.credit)) +
      Number(rateDone(r.grade)) +
      Number(r.methodsNone || (r.methods && r.methods.length > 0)) +
      reqLikert
    );
  }

  function coursePercent(c) {
    return Math.round((completeCount(c.review) / REQUIRED_PER_COURSE) * 100);
  }

  function stats(draft) {
    const courseDone = draft.courses.reduce((sum, c) => sum + completeCount(c.review), 0);
    const required = draft.courses.length * REQUIRED_PER_COURSE;
    const done = courseDone;
    const finished = draft.courses.filter((c) => completeCount(c.review) === REQUIRED_PER_COURSE).length;
    return {
      done,
      required,
      percent: required > 0 ? Math.floor((100 * done) / required) : 0,
      finished,
      total: draft.courses.length,
      canSubmit: finished >= 1,
      allFinished: draft.courses.length > 0 && finished === draft.courses.length,
    };
  }

  function slotLabel(slot) {
    return slot.day === "随時" ? "オンデマンド・集中" : slot.day + "曜" + slot.period + "限";
  }

  function courseSlots(c) {
    return c.slots.map(slotLabel).join("・");
  }

  function courseSlotsWithTerm(c) {
    const base = courseSlots(c);
    return c.term ? c.term + " / " + base : base;
  }

  function getTerms(courses) {
    const seen = [];
    for (const c of courses) {
      const t = (c.term || "").trim();
      if (t && !seen.includes(t)) seen.push(t);
    }
    if (seen.length > 0 && courses.some((c) => !(c.term || "").trim())) {
      seen.push("未設定");
    }
    return seen;
  }

  function compactSlotLabel(c) {
    const parts = [];
    for (const s of c.slots.filter((x) => x.day === "日")) parts.push("日" + s.period);
    return parts.join("・");
  }

  function sortedCourses(courses) {
    const idx = (c) =>
      Math.min(...c.slots.map((s) => (s.day === "随時" ? 99 : DAYS.indexOf(s.day) * 8 + s.period)), 100);
    return [...courses].sort((a, b) => idx(a) - idx(b) || a.name.localeCompare(b.name, "ja"));
  }

  function methodsText(r) {
    if (r.methodsNone) return "該当なし";
    return (r.methods || [])
      .map((m) => (m === "その他" && r.methodOther && r.methodOther.trim() ? r.methodOther.trim() : m))
      .join(", ");
  }

  function attendDetailText(r) {
    const parts = [];
    if (r.attendFreq) parts.push(r.attendFreq);
    if (r.attendWays && r.attendWays.length) parts.push(r.attendWays.join("・"));
    return parts.join(" / ");
  }

  function taskDetailText(r) {
    const parts = [];
    if (r.taskFreq) parts.push(r.taskFreq);
    if (r.taskTypes && r.taskTypes.length) parts.push(r.taskTypes.join("・"));
    return parts.join(" / ");
  }

  function examDetailText(r) {
    const fmt = (mode, ref, formats) => {
      const p = [];
      if (mode) p.push(mode);
      if (ref) p.push(ref);
      if (formats && formats.length) p.push(formats.join("・"));
      return p.join(" / ");
    };
    const mid = fmt(r.midExamMode, r.midExamRef, r.midExamFormats);
    const fin = fmt(r.finalExamMode, r.finalExamRef, r.finalExamFormats);
    const out = [];
    if (mid) out.push("中間: " + mid);
    if (fin) out.push("期末: " + fin);
    if (out.length) return out.join(" ｜ ");
    return fmt(r.examMode, r.examRef, r.examFormats);
  }

  function reportDetailText(r) {
    const parts = [];
    if (r.reportTiming && r.reportTiming.length) parts.push(r.reportTiming.join("・"));
    if (r.reportLength) parts.push("字数:" + r.reportLength);
    return parts.join(" / ");
  }

  function presentDetailText(r) {
    return (r.presentTypes && r.presentTypes.length) ? r.presentTypes.join("・") : "";
  }

  function toCourses(candidates, existing, defaultTerm) {
    const result = existing.map((c) => ({ ...c, slots: c.slots.map((s) => ({ ...s })) }));
    const fallbackTerm = String(defaultTerm || "").trim().slice(0, 60);
    for (const x of candidates) {
      const name = String(x.name || "").trim();
      if (!name) continue;
      const teacher = String(x.teacher || "").trim();
      const term = String(x.term !== undefined ? x.term : fallbackTerm).trim().slice(0, 60);
      if (x.day !== "随時" && !DAYS.includes(x.day)) continue;
      const slot = { day: x.day, period: x.day === "随時" ? 0 : Math.max(1, Math.min(7, Number(x.period) || 1)) };
      let course = result.find(
        (c) =>
          c.name.normalize("NFKC").replace(/\s/g, "") === name.normalize("NFKC").replace(/\s/g, "") &&
          c.teacher.normalize("NFKC").trim() === teacher.normalize("NFKC").trim() &&
          String(c.term || "").trim() === term
      );
      const color = typeof x.color === "string" && /^#[0-9a-fA-F]{6}$/.test(x.color) ? x.color : "";
      if (!course) {
        course = { id: uniqueId(), name, teacher, term, color, slots: [], review: blankReview(), attachments: [] };
        result.push(course);
      } else if (color && !course.color) {
        course.color = color;
      }
      if (!course.slots.some((s) => s.day === slot.day && s.period === slot.period)) course.slots.push(slot);
    }
    return result;
  }

  function formatBytes(n) {
    return n >= 1024 * 1024 ? (n / 1024 / 1024).toFixed(1) + " MB" : Math.max(1, Math.round(n / 1024)) + " KB";
  }

  /* ---------- State & Persistence ---------- */
  const deviceId = getDeviceId();

  function loadInitialDraft() {
    try {
      const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
      if (raw && typeof raw.lineName === "string" && Array.isArray(raw.courses)) {
        raw.courses.forEach((c) => {
          if (!Array.isArray(c.attachments)) c.attachments = [];
        });
        if (!Array.isArray(raw.uploadedSheets)) raw.uploadedSheets = [];
        if (!Array.isArray(raw.deletedSheets)) raw.deletedSheets = [];
        return raw;
      }
    } catch (_) {}
    return { lineName: "", courses: [], uploadedSheets: [], deletedSheets: [], submittedAt: null, submittedHash: null };
  }

  const state = {
    draft: loadInitialDraft(),
    step: 1,
    mode: "grid",
    mobileView: "week",
    selectedDay: "月",
    selectedTerm: "",
    hideLineBanner: false,
    showRestorePicker: false,
    activeCourseId: null,
    editing: null, // { course?, slot?, returnTo? }
    showSuccess: false,
    toast: "",
    submitError: "",
    syncStatus: GAS_ENDPOINT ? "idle" : "local", // idle | pending | saving | saved | offline | local
    syncError: "",
    busySubmitting: false,
    confirmSubmit: false,
    uploadState: "",
    fileError: "",
    // Import panel state (Section 2)
    imp: {
      mode: "image",
      text: "",
      termLabel: "",
      candidates: [],
      sheets: [],
      activeSheetId: null,
      description: "",
      error: "",
      aiNote: "",
      img: "",
      imgName: "",
      reading: false,
      progress: 0,
      stage: "",
      ocr: null,
      layout: null,
      aligning: false,
      firstPoint: null,
      dayMode: "6",
      startPeriod: 1,
      endPeriod: 7,
      abort: null,
      objectURL: null,
    },
  };

  if (state.draft.courses.length > 0) state.step = 3;
  else if (state.draft.lineName.trim()) state.step = 2;

  function draftHash() {
    return JSON.stringify({ lineName: state.draft.lineName, courses: state.draft.courses });
  }

  function saveLocal() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state.draft));
    } catch (_) {}
  }

  let syncTimer = null;
  let syncInFlight = null;

  function buildSyncPayload(action) {
    const s = stats(state.draft);
    return {
      action: action,
      deviceId: deviceId,
      lineName: state.draft.lineName.trim(),
      overall: { total: s.total, finished: s.finished, percent: s.percent },
      courses: state.draft.courses.map((c) => ({
        id: c.id,
        name: c.name,
        teacher: c.teacher,
        slotsText: courseSlotsWithTerm(c),
        percent: coursePercent(c),
        content: c.review.content,
        credit: c.review.credit,
        grade: c.review.grade,
        methodsText: methodsText(c.review),
        likertLabels: c.review.likert.map((i) => (i === null ? "" : SCALE[i] || "")),
        atmosphere: c.review.atmosphere,
        advice: c.review.advice,
        attachmentLinks: (c.attachments || []).map((a) => a.url || a.name).join("\n"),
        tips: c.review.tips,
        aiUsageLabel: typeof c.review.aiUsage === "number" ? (AI_USAGE_SCALE[c.review.aiUsage] || "") : "",
        attendDetail: attendDetailText(c.review),
        taskDetail: taskDetailText(c.review),
        examDetail: examDetailText(c.review),
        reportDetail: reportDetailText(c.review),
        presentDetail: presentDetailText(c.review),
        textbook: c.review.textbook || "",
      })),
    };
  }

  async function postGas(payload) {
    let res;
    try {
      res = await fetch(GAS_ENDPOINT, {
        method: "POST",
        mode: "cors",
        redirect: "follow",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify(payload),
      });
    } catch (_) {
      throw new Error("サーバーに接続できませんでした。時間をおいて再度お試しください。");
    }
    const text = await res.text();
    let data;
    try {
      data = JSON.parse(text);
    } catch (_) {
      throw new Error("GASから正しい応答が返りませんでした。デプロイ設定が「全員」になっているか、URLの末尾が /exec か確認してください。");
    }
    if (!res.ok || !data.ok) {
      throw new Error(data.error || "通信に失敗しました。");
    }
    return data;
  }

  function updateSyncIndicatorDOM() {
    document.querySelectorAll("[data-sync-indicator]").forEach((el) => {
      const compact = el.hasAttribute("data-compact");
      el.className = "save-indicator save-" + state.syncStatus + (compact ? " compact" : "");
      el.innerHTML = syncLabelHTML(compact);
    });
  }

  function syncLabelHTML(compact) {
    const map = {
      local: ["お試しモード（端末保存）", "端末保存"],
      idle: ["自動保存オン", "自動保存"],
      pending: ["自動保存待機中…", "保存待ち"],
      saving: ["保存中…", "保存中"],
      saved: ["保存済み", "保存済み"],
      offline: ["保存に失敗（再試行可）", "未同期"],
    };
    const pair = map[state.syncStatus] || map.idle;
    const retry = !compact && state.syncStatus === "offline"
      ? ' <button type="button" data-action="retry-sync">再試行</button>'
      : "";
    return '<span class="save-label-full">' + pair[0] + '</span><span class="save-label-short">' + pair[1] + "</span>" + retry;
  }

  async function syncNow(isSubmit) {
    saveLocal();
    if (!GAS_ENDPOINT) {
      if (isSubmit) {
        state.draft.submittedAt = new Date().toLocaleString("ja-JP", { timeZone: "Asia/Tokyo" });
        state.draft.submittedHash = draftHash();
        saveLocal();
      }
      return true;
    }
    if (syncTimer) { clearTimeout(syncTimer); syncTimer = null; }
    if (syncInFlight) {
      try { await syncInFlight; } catch (_) {}
    }
    state.syncStatus = "saving";
    state.syncError = "";
    updateSyncIndicatorDOM();

    const task = (async () => {
      try {
        const res = await postGas(buildSyncPayload(isSubmit ? "submit" : "sync"));
        if (isSubmit) {
          state.draft.submittedAt = res.submittedAt || res.updatedAt;
          state.draft.submittedHash = draftHash();
          saveLocal();
        }
        state.syncStatus = "saved";
        updateSyncIndicatorDOM();
        return true;
      } catch (err) {
        state.syncStatus = "offline";
        state.syncError = err.message || "通信に失敗しました。";
        updateSyncIndicatorDOM();
        if (!state.activeCourseId) render();
        if (isSubmit) throw err;
        return false;
      }
    })();
    syncInFlight = task;
    try {
      return await task;
    } finally {
      syncInFlight = null;
    }
  }

  function scheduleSync(delay) {
    saveLocal();
    if (!GAS_ENDPOINT) return;
    state.syncStatus = "pending";
    updateSyncIndicatorDOM();
    if (syncTimer) clearTimeout(syncTimer);
    syncTimer = setTimeout(() => {
      syncTimer = null;
      void syncNow(false);
    }, delay == null ? 2500 : delay);
  }

  function flushPendingSyncOnLeave() {
    saveLocal();
    if (!GAS_ENDPOINT) return;
    if (!syncTimer && state.syncStatus !== "pending" && state.syncStatus !== "offline") return;
    if (syncTimer) { clearTimeout(syncTimer); syncTimer = null; }
    const body = JSON.stringify(buildSyncPayload("sync"));
    try {
      if (navigator.sendBeacon) {
        const blob = new Blob([body], { type: "text/plain;charset=utf-8" });
        if (navigator.sendBeacon(GAS_ENDPOINT, blob)) {
          state.syncStatus = "saved";
          return;
        }
      }
    } catch (_) {}
    try {
      void fetch(GAS_ENDPOINT, {
        method: "POST",
        mode: "cors",
        keepalive: true,
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: body,
      });
    } catch (_) {}
  }

  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") flushPendingSyncOnLeave();
  });
  window.addEventListener("pagehide", () => {
    flushPendingSyncOnLeave();
  });

  /* ---------- HTML Helpers ---------- */
  function miniStarsHTML(value) {
    let out = '<span class="mini-stars" aria-label="' + (value === null ? "未回答" : value + "点 / 5点") + '">';
    for (let v = 1; v <= 5; v++) {
      const lit = value !== null && v <= value;
      out += '<span class="' + (lit ? "star-lit" : "star-dim") + '" style="font-size:13px;line-height:1">' + (lit ? "★" : "☆") + "</span>";
    }
    return out + "</span>";
  }

  function progressHTML(percent, small) {
    return (
      '<div class="progress-track' +
      (small ? " small" : "") +
      (percent === 100 ? " full" : "") +
      '" aria-hidden="true"><div style="width:' +
      percent +
      '%"></div></div>'
    );
  }

  function tileColorStyle(hex) {
    if (!hex || !/^#[0-9a-fA-F]{6}$/.test(hex)) return "";
    const r = parseInt(hex.slice(1, 3), 16);
    const g = parseInt(hex.slice(3, 5), 16);
    const b = parseInt(hex.slice(5, 7), 16);
    const dr = Math.max(0, Math.round(r * 0.82));
    const dg = Math.max(0, Math.round(g * 0.82));
    const db = Math.max(0, Math.round(b * 0.82));
    const border = "#" + [dr, dg, db].map((n) => n.toString(16).padStart(2, "0")).join("");
    return ' style="--tilebg:' + hex + ';--tileborder:' + border + '"';
  }

  function tileHTML(c, showSlot) {
    const percent = coursePercent(c);
    const tone = [...c.name].reduce((sum, ch) => sum + ch.charCodeAt(0), 0) % 5;
    const statusCls = percent === 100 ? " tile-complete" : percent > 0 ? " tile-progress" : " tile-new";
    const statusLabel = percent === 100 ? "✓ 回答完了" : percent === 0 ? "未回答" : "回答中";
    return (
      '<button type="button" class="course-tile tone-' + tone + statusCls + '"' + tileColorStyle(c.color) + ' data-open-course="' + esc(c.id) + '">' +
        '<div class="tile-stars">' +
          '<div><span>内容</span>' + miniStarsHTML(c.review.content) + "</div>" +
          '<div><span>単位</span>' + miniStarsHTML(c.review.credit) + "</div>" +
        "</div>" +
        '<div class="tile-info">' +
          '<strong class="tile-name">' + esc(c.name) + "</strong>" +
          (c.teacher ? '<span class="tile-teacher">' + esc(c.teacher) + "</span>" : "") +
          (showSlot ? '<span class="tile-slot">' + esc(courseSlots(c)) + "</span>" : "") +
        "</div>" +
        '<div class="tile-bottom">' +
          '<div class="tile-progress-text"><span>' + statusLabel + "</span><strong>" + percent + "<small>%</small></strong></div>" +
          progressHTML(percent, true) +
        "</div>" +
      "</button>"
    );
  }

  function compactTileHTML(c, other, slot) {
    const percent = coursePercent(c);
    const tone = [...c.name].reduce((sum, ch) => sum + ch.charCodeAt(0), 0) % 5;
    const statusCls = percent === 100 ? " tile-complete" : percent > 0 ? " tile-progress" : " tile-new";
    const r = (val, label) =>
      '<span class="compact-rating"><span>' + label + '</span><span class="' +
      (val === null ? "compact-unrated" : "compact-star") + '">' +
      (val === null ? "☆–" : "★" + val) + "</span></span>";
    const placement = other ? compactSlotLabel(c) : slot ? slot.day + "曜" + slot.period + "限" : "";
    return (
      '<button type="button" class="compact-course-tile tone-' + tone + statusCls + '"' + tileColorStyle(c.color) + ' title="' + esc(c.name) + '" data-open-course="' + esc(c.id) + '">' +
        '<div class="compact-ratings" aria-hidden="true">' + r(c.review.content, "内") + r(c.review.credit, "単") + "</div>" +
        '<div class="compact-course-name">' + esc(c.name) + "</div>" +
        (other && placement ? '<span class="compact-other-slot">' + esc(placement) + "</span>" : "") +
        '<div class="compact-completion"><strong>' + percent + '<small>%</small></strong><span class="compact-progress"><i style="width:' + percent + '%"></i></span></div>' +
      "</button>"
    );
  }

  /* ---------- Section Renderers ---------- */
  function renderStepNav() {
    const s = stats(state.draft);
    const hasLine = state.draft.lineName.trim().length > 0;
    const steps = [
      { id: 1, title: "LINE名", done: hasLine || state.step > 1 },
      { id: 2, title: "時間割の取り込み", done: state.draft.courses.length > 0 },
      { id: 3, title: "授業評価", done: !!state.draft.submittedAt || s.allFinished },
    ];
    return (
      '<nav class="step-nav" aria-label="回答ステップ">' +
      steps
        .map((item) => {
          const cur = state.step === item.id;
          return (
            '<button type="button" class="step-tab' + (cur ? " is-current" : "") + (item.done ? " is-done" : "") +
            '" data-step="' + item.id + '"' + (cur ? ' aria-current="step"' : "") + ">" +
              '<span class="step-num">' + (item.done && !cur ? "✓" : item.id) + "</span>" +
              '<span class="step-text">' + item.title + "</span>" +
            "</button>"
          );
        })
        .join("") +
      "</nav>"
    );
  }

  function renderStep1() {
    return (
      '<section class="panel form-section-panel">' +
        '<div class="form-section-head">' +
          '<span class="step-label">セクション 1 / 3</span>' +
          "<h2>LINE名の入力</h2>" +
          "<p>LINE名は任意なので、空欄のまま進むこともできます。</p>" +
        "</div>" +
        '<form id="step1-form">' +
          '<label class="field-label">' +
            '<span>LINE名 <span class="optional-badge">任意</span></span>' +
            '<input id="profile-line" type="text" maxlength="150" autocomplete="nickname" placeholder="LINEで使っている名前（未入力でも可）" value="' + esc(state.draft.lineName) + '" />' +
          "</label>" +
          '<p class="privacy-note">' +
            (GAS_ENDPOINT
              ? "他の会員にはLINE名や添付資料は公開されません。"
              : "現在はローカルお試しモードです。") +
          "</p>" +
          '<div class="form-section-footer">' +
            "<span></span>" +
            '<button type="submit" id="step1-next" class="primary-button">次へ（時間割の取り込み） →</button>' +
          "</div>" +
        "</form>" +
      "</section>"
    );
  }

  function saveCurrentImpToSheet() {
    const imp = state.imp;
    if (!imp.activeSheetId) return;
    const sh = imp.sheets.find((x) => x.id === imp.activeSheetId);
    if (!sh) return;
    sh.termLabel = imp.termLabel;
    sh.candidates = imp.candidates;
    sh.description = imp.description;
    sh.ocr = imp.ocr;
    sh.layout = imp.layout;
    sh.dayMode = imp.dayMode;
    sh.startPeriod = imp.startPeriod;
    sh.endPeriod = imp.endPeriod;
  }

  function loadSheetIntoImp(sh) {
    const imp = state.imp;
    if (!sh) {
      imp.activeSheetId = null;
      imp.img = "";
      imp.imgName = "";
      imp.objectURL = null;
      imp.termLabel = "";
      imp.candidates = [];
      imp.description = "";
      imp.ocr = null;
      imp.layout = null;
      imp.aligning = false;
      imp.firstPoint = null;
      return;
    }
    imp.activeSheetId = sh.id;
    imp.img = sh.img;
    imp.imgName = sh.imgName;
    imp.objectURL = sh.objectURL;
    imp.termLabel = sh.termLabel || "";
    imp.candidates = sh.candidates || [];
    imp.description = sh.description || "";
    imp.ocr = sh.ocr || null;
    imp.layout = sh.layout || null;
    imp.dayMode = sh.dayMode || "6";
    imp.startPeriod = sh.startPeriod || 1;
    imp.endPeriod = sh.endPeriod || 7;
    imp.aligning = false;
    imp.firstPoint = null;
  }

  function renderStep2() {
    const imp = state.imp;
    saveCurrentImpToSheet();
    const existing = state.draft.courses.length;
    const savedSheets = Array.isArray(state.draft.uploadedSheets) ? state.draft.uploadedSheets : [];
    const deletedSheets = Array.isArray(state.draft.deletedSheets) ? state.draft.deletedSheets : [];
    const hasUploaded = savedSheets.length > 0 || imp.sheets.length > 0 || existing > 0;
    const totalValidCount = imp.sheets.length > 0
      ? imp.sheets.reduce((sum, sh) => sum + (sh.candidates || []).filter((c) => c.name.trim()).length, 0)
      : imp.candidates.filter((c) => c.name.trim()).length;

    let body = "";
    if (imp.mode === "image") {
      body +=
        '<input id="imp-image-input" type="file" accept="image/*" hidden />' +
        '<div class="drop-zone drop-zone-hero' + (hasUploaded ? " has-image" : "") + '" id="imp-drop-zone" role="button" tabindex="0" data-action="pick-image">' +
          '<div class="drop-zone-icon" aria-hidden="true">' +
            '<svg width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">' +
              '<rect x="3" y="3" width="18" height="18" rx="2" ry="2"></rect>' +
              '<circle cx="8.5" cy="8.5" r="1.5"></circle>' +
              '<polyline points="21 15 16 10 5 21"></polyline>' +
            "</svg>" +
          "</div>" +
          '<strong class="drop-zone-title">' + (hasUploaded ? "別の学期の時間割をアップロード" : "時間割のスクリーンショットをアップロード") + "</strong>" +
          '<p class="drop-zone-sub">ここをタップして画像を選択、またはドラッグ＆ドロップ（PNG・JPEGなど）</p>' +
          '<span class="primary-button drop-zone-cta">' + (hasUploaded ? "別の学期の時間割をアップロード" : "時間割の画像を選ぶ") + "</span>" +
          '<small class="drop-zone-note">時間割の授業名と曜日・時限を自動で読み取ります（読み取り後に確認・修正できます）。</small>' +
        "</div>";

      if (savedSheets.length > 0 || imp.sheets.length > 0) {
        let seq = 0;
        body += '<div class="uploaded-sheet-list">';
        savedSheets.forEach((sh) => {
          seq += 1;
          const aliveCount = (sh.courseIds || []).filter((id) => state.draft.courses.some((c) => c.id === id)).length;
          const cnt = aliveCount || sh.count || 0;
          const meta = [sh.termLabel ? sh.termLabel.trim() : "", cnt ? cnt + "件" : ""].filter(Boolean).join(" · ");
          body +=
            '<div class="uploaded-sheet-pill is-saved">' +
              '<div class="uploaded-sheet-main static">' +
                "<strong>" + seq + "枚目の時間割</strong>" +
                (meta ? "<span>" + esc(meta) + "</span>" : "") +
              "</div>" +
              '<button type="button" class="icon-button uploaded-sheet-del" aria-label="' + seq + '枚目の時間割を削除" data-del-saved-sheet="' + esc(sh.id) + '">✕</button>' +
            "</div>";
        });
        imp.sheets.forEach((sh) => {
          seq += 1;
          const cnt = (sh.candidates || []).filter((c) => c.name.trim()).length;
          const isAct = sh.id === imp.activeSheetId;
          const meta = [sh.termLabel ? sh.termLabel.trim() : "", cnt ? cnt + "件" : ""].filter(Boolean).join(" · ");
          body +=
            '<div class="uploaded-sheet-pill' + (isAct ? " active" : "") + '">' +
              '<button type="button" class="uploaded-sheet-main" data-select-sheet="' + esc(sh.id) + '">' +
                "<strong>" + seq + "枚目の時間割</strong>" +
                (meta ? "<span>" + esc(meta) + "</span>" : "") +
              "</button>" +
              '<button type="button" class="icon-button uploaded-sheet-del" aria-label="' + seq + '枚目の時間割を削除" data-del-sheet="' + esc(sh.id) + '">✕</button>' +
            "</div>";
        });
        body += "</div>";
      }
      if (deletedSheets.length > 0) {
        body +=
          '<div class="restore-sheet-wrap">' +
            '<button type="button" class="restore-sheet-toggle" data-action="toggle-restore-picker">' +
              (state.showRestorePicker ? "復元リストを閉じる" : "時間割を復元する") +
            "</button>" +
            (state.showRestorePicker
              ? '<div class="restore-sheet-list">' +
                  deletedSheets.map((ds) => {
                    const cnt = ds.kind === "saved" ? (ds.courses || []).length : ((ds.sheet && ds.sheet.candidates) || []).filter((c) => c.name.trim()).length;
                    const meta = [ds.termLabel || "", cnt ? cnt + "件" : ""].filter(Boolean).join(" · ");
                    return (
                      '<div class="restore-sheet-item">' +
                        "<span><strong>" + esc(ds.label || "削除した時間割") + "</strong>" + (meta ? "<small>" + esc(meta) + "</small>" : "") + "</span>" +
                        '<button type="button" class="secondary-button restore-btn" data-restore-sheet="' + esc(ds.id) + '">復元</button>' +
                      "</div>"
                    );
                  }).join("") +
                "</div>"
              : "") +
          "</div>";
      }

      if (imp.reading) {
        body +=
          '<div class="ocr-progress">' +
            "<div><strong>" + esc(imp.stage) + "…</strong><span>" + imp.progress + "%</span></div>" +
            progressHTML(imp.progress, false) +
            "<small>初回は日本語OCRデータの読み込みに少し時間がかかる場合があります。</small>" +
            '<button type="button" class="text-button" data-action="abort-ocr">読み取りを中止</button>' +
          "</div>";
      }
      if (imp.img && !imp.reading) {
        const openAttr = imp.ocr && !imp.layout ? " open" : "";
        body += '<details class="image-details"' + openAttr + "><summary>元画像と認識範囲を確認</summary>";
        if (imp.ocr) {
          body +=
            '<div class="align-controls">' +
              '<label>曜日<select id="imp-day-count">' +
                '<option value="5"' + (imp.dayMode === "5" ? " selected" : "") + ">月〜金</option>" +
                '<option value="6"' + (imp.dayMode === "6" ? " selected" : "") + ">月〜土</option>" +
                '<option value="6+other"' + (imp.dayMode === "6+other" ? " selected" : "") + ">月〜土＋他（随時）</option>" +
                '<option value="7"' + (imp.dayMode === "7" ? " selected" : "") + ">月〜日</option>" +
              "</select></label>" +
              '<label>開始時限<select id="imp-start-period">' +
                PERIODS.map((p) => '<option value="' + p + '"' + (imp.startPeriod === p ? " selected" : "") + ">" + p + "限</option>").join("") +
              "</select></label>" +
              '<label>終了時限<select id="imp-end-period">' +
                PERIODS.filter((p) => p >= imp.startPeriod).map((p) => '<option value="' + p + '"' + (imp.endPeriod === p ? " selected" : "") + ">" + p + "限</option>").join("") +
              "</select></label>" +
              '<button type="button" class="secondary-button" data-action="start-align">範囲を手動指定</button>' +
              (imp.layout ? '<button type="button" class="text-button" data-action="regrid">設定を反映</button>' : "") +
            "</div>";
        }
        if (imp.aligning) {
          body +=
            '<div class="notice">' +
            (imp.firstPoint
              ? "授業コマ全体の右下をクリック（タップ）してください。"
              : "曜日・時限の見出しを除く授業コマ全体の左上をクリック（タップ）してください。") +
            "</div>";
        }
        let overlay = "";
        if (imp.ocr && imp.layout && !imp.aligning) {
          const L = imp.layout;
          const cells = L.days.length * (L.endPeriod - L.startPeriod + 1);
          overlay =
            '<div class="grid-overlay" style="left:' + (100 * L.left / imp.ocr.width) + "%;top:" + (100 * L.top / imp.ocr.height) +
            "%;width:" + (100 * (L.right - L.left) / imp.ocr.width) + "%;height:" + (100 * (L.bottom - L.top) / imp.ocr.height) +
            "%;grid-template-columns:repeat(" + L.days.length + ",1fr);grid-template-rows:repeat(" + (L.endPeriod - L.startPeriod + 1) + ',1fr)">' +
            "<i></i>".repeat(cells) + "</div>";
        }
        const pt = imp.ocr && imp.firstPoint
          ? '<span class="pick-point" style="left:' + (100 * imp.firstPoint.x / imp.ocr.width) + "%;top:" + (100 * imp.firstPoint.y / imp.ocr.height) + '%"></span>'
          : "";
        body +=
          '<div class="image-scroller"><div id="imp-image-wrap" class="image-wrap' + (imp.aligning ? " aligning" : "") +
          '" style="max-width:' + (imp.ocr && imp.ocr.height > imp.ocr.width ? 460 : 760) + 'px">' +
            '<img src="' + esc(imp.img) + '" alt="読み取る時間割の画像" draggable="false" />' +
            overlay + pt +
          "</div></div></details>";
      }
      if (imp.ocr && !imp.reading) {
        body +=
          '<details class="raw-details"><summary>OCRが読み取った文字を表示</summary><pre>' + esc(imp.ocr.text || "文字なし") + "</pre>" +
          '<button type="button" class="secondary-button" data-action="ocr-to-text">テキストとして修正する</button></details>';
        if (!imp.layout) {
          body += '<button type="button" class="secondary-button" style="margin-top:10px" data-action="start-align">画像の範囲を手動指定する</button>';
        }
      }
    } else {
      body +=
        '<div class="text-import-top">' +
          "<p>読み取ったテキストを修正して再取り込みできます。</p>" +
          '<button type="button" class="text-button" data-imp-mode="image">← 画像取り込みに戻る</button>' +
        "</div>" +
        '<textarea id="imp-textarea" class="import-textarea" rows="6" placeholder="' + esc(EXAMPLE_TEXT) + '">' + esc(imp.text) + "</textarea>" +
        '<div class="text-import-actions">' +
          "<span></span>" +
          '<button type="button" id="imp-parse-btn" class="primary-button"' + (imp.text.trim() ? "" : " disabled") + ' data-action="parse-text">読み取る</button>' +
        "</div>";
    }

    if (imp.aiNote) {
      body += '<div class="notice"><span>' + esc(imp.aiNote) + "</span></div>";
    }
    if (imp.error) {
      body += '<div class="notice error-notice" role="alert"><span>' + esc(imp.error) + "</span></div>";
    }

    if (!imp.reading && (imp.description || imp.candidates.length > 0)) {
      const sheetIdx = imp.sheets.findIndex((x) => x.id === imp.activeSheetId);
      const sheetHeading = sheetIdx >= 0 && imp.sheets.length > 1 ? (sheetIdx + 1) + "枚目の時間割の授業候補" : "読み取った授業候補";
      body +=
        '<section class="candidate-section">' +
          '<div class="section-heading"><div><h3>' + sheetHeading + ' <span class="count-pill">' + imp.candidates.length + "件</span></h3>" +
          "<p>" + esc(imp.description || "授業名・曜日・時限を確認してください。") + "</p></div>" +
          '<button type="button" class="secondary-button" data-action="add-candidate">+ 行を追加</button></div>' +
          '<div class="term-input-row">' +
            '<label class="field-label term-field"><span>この時間割の学期名 <span class="optional-badge">任意・複数学期の区別用</span></span>' +
            '<input id="imp-term-label" type="text" maxlength="60" placeholder="例：2026年 春学期 / 2026年 秋学期" value="' + esc(imp.termLabel) + '" /></label>' +
          "</div>" +
          '<div class="candidate-head"><span>曜日</span><span>時限</span><span>授業名</span><span>担当教員（任意）</span><span></span></div>' +
          imp.candidates
            .map((c, idx) => {
              return (
                '<div class="candidate-row">' +
                  '<label class="mobile-label"><span>曜日</span><select data-cand-day="' + idx + '">' +
                    DAYS.map((d) => '<option value="' + d + '"' + (c.day === d ? " selected" : "") + ">" + d + "曜</option>").join("") +
                    '<option value="随時"' + (c.day === "随時" ? " selected" : "") + ">随時</option>" +
                  "</select></label>" +
                  '<label class="mobile-label"><span>時限</span><select data-cand-period="' + idx + '"' + (c.day === "随時" ? " disabled" : "") + ">" +
                    (c.day === "随時"
                      ? '<option value="0">—</option>'
                      : PERIODS.map((p) => '<option value="' + p + '"' + (c.period === p ? " selected" : "") + ">" + p + "限</option>").join("")) +
                  "</select></label>" +
                  '<label class="mobile-label candidate-name"><span>授業名</span><input type="text" maxlength="240" placeholder="授業名" data-cand-name="' + idx + '" value="' + esc(c.name) + '" /></label>' +
                  '<label class="mobile-label candidate-teacher"><span>担当教員（任意）</span><input type="text" maxlength="150" placeholder="任意" data-cand-teacher="' + idx + '" value="' + esc(c.teacher) + '" /></label>' +
                  '<button type="button" class="icon-button danger-text" aria-label="削除" data-cand-del="' + idx + '">✕</button>' +
                  (c.raw ? '<details class="candidate-raw"><summary>元の認識文字</summary><span>' + esc(c.raw) + "</span></details>" : "") +
                "</div>"
              );
            })
            .join("") +
        "</section>";
    }

    const skipBelow =
      '<div class="skip-only-wrap">' +
        '<button type="button" class="secondary-button skip-only-button" data-step="3">' +
          (existing > 0 ? "アンケートへ進む →" : "スキップして手入力する →") +
        "</button>" +
      "</div>";

    return (
      '<section class="panel form-section-panel">' +
        '<div class="form-section-head">' +
          '<span class="step-label">セクション 2 / 3</span>' +
          "<h2>時間割の取り込み</h2>" +
          "<p>時間割のスクリーンショットをアップロードすると、授業をまとめて登録できます。</p>" +
        "</div>" +
        body +
        skipBelow +
        '<div class="form-section-footer">' +
          '<button type="button" class="secondary-button" data-step="1">← LINE名に戻る</button>' +
          '<div class="form-section-footer-right">' +
            (totalValidCount > 0
              ? '<button type="button" class="primary-button" id="imp-apply-btn"' + (imp.reading ? " disabled" : "") + ' data-action="apply-import">' + totalValidCount + "件を取り込んで次へ →</button>"
              : "") +
          "</div>" +
        "</div>" +
      "</section>"
    );
  }

  function renderTimetable() {
    const terms = getTerms(state.draft.courses);
    let activeTerm = state.selectedTerm;
    if (terms.length > 1) {
      if (!activeTerm || !terms.includes(activeTerm)) activeTerm = terms[0];
    } else {
      activeTerm = "";
    }
    const courses = activeTerm
      ? state.draft.courses.filter((c) => ((c.term || "").trim() || "未設定") === activeTerm)
      : state.draft.courses;
    const days = courses.some((c) => c.slots.some((s) => s.day === "日")) ? DAYS : DAYS.slice(0, 6);
    if (!days.includes(state.selectedDay)) state.selectedDay = "月";
    const regular = courses.filter((c) => c.slots.some((s) => s.day !== "随時"));
    const alternate = courses.filter((c) => c.slots.some((s) => s.day === "随時"));
    const otherCourses = sortedCourses(courses.filter((c) => c.slots.some((s) => s.day === "日" || s.day === "随時")));

    let mainHTML = "";
    if (terms.length > 1) {
      mainHTML +=
        '<div class="term-tabs" role="tablist" aria-label="学期の切り替え">' +
          terms.map((t) => {
            const list = state.draft.courses.filter((c) => ((c.term || "").trim() || "未設定") === t);
            const done = list.filter((c) => coursePercent(c) === 100).length;
            return (
              '<button type="button" class="term-tab' + (activeTerm === t ? " active" : "") + '" data-select-term="' + esc(t) + '">' +
                '<span>' + esc(t) + '</span><small>' + done + "/" + list.length + "</small>" +
              "</button>"
            );
          }).join("") +
        "</div>";
    }
    if (state.mode === "grid") {
      // Mobile controls
      mainHTML +=
        '<div class="mobile-grid-controls">' +
          '<div class="mobile-view-switch segmented">' +
            '<button type="button" class="' + (state.mobileView === "week" ? "active" : "") + '" data-mobile-view="week">週全体</button>' +
            '<button type="button" class="' + (state.mobileView === "day" ? "active" : "") + '" data-mobile-view="day">曜日別</button>' +
          "</div>" +
        "</div>";

      // Mobile week view
      if (state.mobileView === "week") {
        let cells = '<div class="compact-corner" style="grid-column:1;grid-row:1">限</div>';
        MOBILE_DAYS.forEach((day, i) => {
          cells += '<div class="compact-day-heading' + (day === "土" ? " compact-weekend" : "") + '" style="grid-column:' + (i + 2) + ';grid-row:1">' + day + "</div>";
        });
        cells += '<div class="compact-day-heading compact-other-heading" style="grid-column:8;grid-row:1">他</div>';
        PERIODS.forEach((p, row) => {
          cells += '<div class="compact-period" style="grid-column:1;grid-row:' + (row + 2) + '"><strong>' + p + "</strong></div>";
          MOBILE_DAYS.forEach((day, i) => {
            const list = courses.filter((c) => c.slots.some((s) => s.day === day && s.period === p));
            cells += '<div class="compact-week-cell" style="grid-column:' + (i + 2) + ";grid-row:" + (row + 2) + '">';
            if (list.length) {
              cells += list.map((c) => compactTileHTML(c, false, { day, period: p })).join("");
            } else {
              cells += '<button type="button" class="compact-empty" aria-label="' + day + "曜" + p + '限を追加" data-add-day="' + day + '" data-add-period="' + p + '">+</button>';
            }
            cells += "</div>";
          });
          // 「他」列も各行に1マスずつ配置して横線を完全に揃える
          cells += '<div class="compact-week-cell compact-other-cell" style="grid-column:8;grid-row:' + (row + 2) + '">';
          if (row < PERIODS.length - 1) {
            if (otherCourses[row]) {
              cells += compactTileHTML(otherCourses[row], true);
            } else {
              cells += '<button type="button" class="compact-empty" aria-label="その他の授業を追加" data-add-day="随時" data-add-period="0">+</button>';
            }
          } else {
            const rest = otherCourses.slice(row);
            if (rest.length) {
              cells += rest.map((c) => compactTileHTML(c, true)).join("");
            } else {
              cells += '<button type="button" class="compact-empty" aria-label="その他の授業を追加" data-add-day="随時" data-add-period="0">+</button>';
            }
          }
          cells += "</div>";
        });
        mainHTML +=
          '<div class="mobile-week-view"><div class="compact-week-grid">' + cells + "</div>" +
          '<div class="compact-week-note"><span><span class="compact-note-star">★</span> 内＝内容　単＝単位</span><span>他＝随時・集中・日曜（時限は独立）</span></div></div>';
      } else {
        // Mobile day view
        const dayCourses = regular.filter((c) => c.slots.some((s) => s.day === state.selectedDay));
        mainHTML +=
          '<div class="mobile-day-view">' +
            '<div class="day-tabs" style="grid-template-columns:repeat(' + days.length + ',minmax(0,1fr))">' +
              days.map((day) => {
                const cs = regular.filter((c) => c.slots.some((s) => s.day === day));
                const done = cs.filter((c) => coursePercent(c) === 100).length;
                return '<button type="button" class="' + (state.selectedDay === day ? "selected-day" : "") + '" data-select-day="' + day + '"><strong>' + day + "</strong><small>" + (cs.length ? done + "/" + cs.length : "—") + "</small></button>";
              }).join("") +
            "</div>" +
            '<div class="mobile-day-caption"><strong>' + state.selectedDay + "曜日</strong><span>" +
              dayCourses.filter((c) => coursePercent(c) === 100).length + " / " + dayCourses.length + " 授業完了</span></div>" +
            '<div class="mobile-day-rows">' +
              PERIODS.map((p) => {
                const cs = dayCourses.filter((c) => c.slots.some((s) => s.day === state.selectedDay && s.period === p));
                return (
                  '<div class="mobile-day-row">' +
                    '<div class="mobile-period"><strong>' + p + "</strong><small>限</small></div>" +
                    '<div class="mobile-day-cell">' +
                      (cs.length
                        ? cs.map((c) => tileHTML(c, false)).join("")
                        : '<button type="button" class="mobile-empty-cell" data-add-day="' + state.selectedDay + '" data-add-period="' + p + '">+ 授業を追加</button>') +
                    "</div>" +
                  "</div>"
                );
              }).join("") +
            "</div>" +
          "</div>";
      }

      // Desktop week grid
      let desk = '<div class="day-heading period-heading">時限</div>';
      days.forEach((d) => {
        desk += '<div class="day-heading' + (d === "土" || d === "日" ? " weekend" : "") + '"><span>' + d + "</span><small>曜</small></div>";
      });
      PERIODS.forEach((p) => {
        desk += '<div class="period-label"><strong>' + p + "</strong><small>限</small></div>";
        days.forEach((day) => {
          const inCell = regular.filter((c) => c.slots.some((s) => s.day === day && s.period === p));
          desk += '<div class="timetable-cell' + (inCell.length ? " filled" : "") + '">';
          if (inCell.length) {
            desk += inCell.map((c) => tileHTML(c, false)).join("");
          } else {
            desk += '<button type="button" class="empty-cell" aria-label="' + day + "曜" + p + '限を追加" data-add-day="' + day + '" data-add-period="' + p + '">+</button>';
          }
          desk += "</div>";
        });
      });
      mainHTML +=
        '<div class="timetable-scroll desktop-week" tabindex="0"><div class="timetable" style="grid-template-columns:48px repeat(' +
        days.length + ",minmax(130px,1fr));min-width:" + (48 + days.length * 130) + 'px">' + desk + "</div></div>";
    } else {
      mainHTML +=
        '<div class="course-list">' +
        (regular.length
          ? sortedCourses(regular).map((c) => tileHTML(c, true)).join("")
          : '<div class="empty-list"><p>まだ授業が登録されていません。</p><button type="button" class="secondary-button" data-add-day="月" data-add-period="1">+ 授業を手動で追加</button></div>') +
        "</div>";
    }

    const ondemandHidden = state.mode === "grid" && state.mobileView === "week" ? " mobile-week-hidden" : "";
    const ondemandHTML =
      '<div class="ondemand-area' + ondemandHidden + '">' +
        '<div class="section-heading"><div><h3>オンデマンド・集中</h3><p>固定の曜日・時限がない授業はこちらに追加してください。</p></div>' +
        '<button type="button" class="secondary-button" data-add-day="随時" data-add-period="0">+ 授業を追加</button></div>' +
        (alternate.length
          ? '<div class="ondemand-grid">' + alternate.map((c) => tileHTML(c, false)).join("") + "</div>"
          : '<div class="ondemand-empty">まだ登録された授業はありません。</div>') +
      "</div>";

    return mainHTML + ondemandHTML;
  }

  function renderStep3() {
    const s = stats(state.draft);
    return (
      '<section class="panel schedule-panel' + (s.total ? " has-courses" : "") + '" id="schedule-panel">' +
        '<div class="schedule-heading">' +
          '<h2>時間割から授業を選択 <span class="course-total">' + s.total + " 授業</span></h2>" +
          '<button type="button" class="secondary-button compact-btn" data-action="add-another-term">+ 別の学期を追加</button>' +
        "</div>" +
        (state.toast
          ? '<div class="notice success-notice"><span>' + esc(state.toast) + '</span><button type="button" class="text-button" data-action="close-toast">閉じる</button></div>'
          : "") +
        '<div class="timetable-meta">' +
          '<div class="timetable-legend"><span><i class="legend-new"></i>未回答</span><span><i class="legend-in-progress"></i>回答中</span><span><i class="legend-complete"></i>完了</span></div>' +
          '<div class="view-switch segmented">' +
            '<button type="button" class="' + (state.mode === "grid" ? "active" : "") + '" data-mode="grid">時間割</button>' +
            '<button type="button" class="' + (state.mode === "list" ? "active" : "") + '" data-mode="list">一覧</button>' +
          "</div>" +
        "</div>" +
        renderTimetable() +
      "</section>"
    );
  }

  function renderSubmitDock() {
    if (state.step !== 3) return "";
    const s = stats(state.draft);
    const submitted = !!state.draft.submittedAt && state.draft.submittedHash === draftHash();

    let hintText = "";
    if (s.canSubmit) {
      hintText = s.allFinished
        ? "すべての必須項目が入力されました。"
        : "このまま送信できます。";
    } else {
      hintText = "1授業以上の必須" + REQUIRED_PER_COURSE + "項目を回答すると送信できます。";
    }

    const sendLabel = state.busySubmitting
      ? "送信中…"
      : submitted
      ? "提出済み"
      : state.draft.submittedAt
      ? "再提出する"
      : "送信する";

    return (
      '<footer class="submit-dock"><div class="submit-inner">' +
        (state.submitError || (state.syncStatus === "offline" && state.syncError)
          ? '<div class="notice error-notice" role="alert"><span>' + esc(state.submitError || ("自動保存エラー: " + state.syncError)) + '</span>' +
            (state.syncStatus === "offline" ? '<button type="button" class="text-button" data-action="retry-sync">再試行</button>' : "") + "</div>"
          : "") +
        '<div class="overall-row">' +
          '<div class="overall-info">' +
            '<span class="overall-label">全体達成度</span>' +
            '<span class="overall-number">' + s.percent + "<small>%</small></span>" +
            '<span class="overall-count"><strong>' + s.finished + "</strong> / " + s.total + " 授業 完了</span>" +
          "</div>" +
        "</div>" +
        progressHTML(s.percent, false) +
        '<div class="submit-actions">' +
          '<div class="submit-explanation">' +
            (submitted
              ? '<span class="submitted-note">✓ 提出済み · ' + esc(String(state.draft.submittedAt).slice(0, 16)) + "</span>"
              : '<span class="save-indicator save-' + state.syncStatus + ' compact" data-sync-indicator data-compact>' + syncLabelHTML(true) + "</span>" +
                '<span class="submit-secondary-text">' + esc(hintText) + "</span>") +
          "</div>" +
          '<div class="submit-button-group">' +
            '<button type="button" class="primary-button send-button' + (submitted ? " already-sent" : "") + '" data-action="submit"' +
              (!s.canSubmit || state.busySubmitting || submitted ? " disabled" : "") + ">" +
              sendLabel +
            "</button>" +
          "</div>" +
        "</div>" +
      "</div></footer>"
    );
  }

  /* ---------- Modals ---------- */
  function renderReviewModal() {
    const c = state.draft.courses.find((x) => x.id === state.activeCourseId);
    if (!c) return "";
    const r = c.review;
    const percent = coursePercent(c);
    const files = c.attachments || [];
    const ordered = sortedCourses(state.draft.courses);
    const curIdx = ordered.findIndex((x) => x.id === c.id);
    const prevCourse = curIdx > 0 ? ordered[curIdx - 1] : null;
    const nextCourse = curIdx >= 0 && curIdx < ordered.length - 1 ? ordered[curIdx + 1] : null;

    return (
      '<div class="modal-backdrop drawer-backdrop" data-backdrop-close="review">' +
        '<div class="modal modal-drawer" role="dialog" aria-modal="true" aria-label="' + esc(c.name) + '">' +
          '<header class="modal-header">' +
            "<div><h2>" + esc(c.name) + "</h2><p>" + esc(courseSlotsWithTerm(c) + (c.teacher ? " / " + c.teacher : "")) + "</p></div>" +
            '<button type="button" class="icon-button modal-close" aria-label="閉じる" data-action="close-review">✕</button>' +
          "</header>" +
          '<div class="modal-content" id="review-scroll">' +
            '<div class="review-progress-panel">' +
              '<div class="review-progress-top">' +
                '<div><div class="muted-label">この授業の達成度</div>' +
                '<div class="review-progress-number"><strong id="rv-pct">' + percent + "<span>%</span></strong></div></div>" +
                '<button type="button" class="text-button" data-action="edit-active-course">授業情報を編集</button>' +
              "</div>" +
              progressHTML(percent, false) +
            "</div>" +

            '<div class="quick-teacher-row">' +
              '<label class="field-label"><span>担当教員 <span class="optional-badge">任意・わかれば入力</span></span>' +
                '<input type="text" maxlength="150" data-course-teacher value="' + esc(c.teacher || "") + '" />' +
              "</label>" +
            "</div>" +

            '<section class="question-section">' +
              '<div class="question-section-heading"><h3>5段階評価</h3></div>' +
              RATINGS.map((field) => {
                const val = r[field.key];
                return (
                  '<div class="rating-question">' +
                    '<div class="rating-top"><span>' + field.label + ' <span class="required-badge">必須</span></span></div>' +
                    '<div class="rating-stars">' +
                      [1, 2, 3, 4, 5].map((v) =>
                        '<button type="button" class="' + (val !== null && v <= val ? "selected" : "") + '" data-rate-key="' + field.key + '" data-rate-val="' + v + '">' +
                          '<span style="font-size:28px;line-height:1">' + (val !== null && v <= val ? "★" : "☆") + "</span>" +
                          "<span>" + v + "</span>" +
                        "</button>"
                      ).join("") +
                    "</div>" +
                    '<div class="rating-legend"><span>1：' + field.low + '</span><span class="rating-legend-mid">3：' + field.mid + '</span><span>5：' + field.high + "</span></div>" +
                  "</div>"
                );
              }).join("") +
            "</section>" +

            '<section class="question-section">' +
              '<div class="question-section-heading"><h3>以下の中で、あるものだけを選んでください！（複数選択可） <span class="required-badge">必須</span></h3></div>' +
              '<div class="method-options">' +
                (function () {
                  const chipSingle = (field, list, cur) =>
                    '<div class="detail-chips">' +
                    list.map((val) =>
                      '<button type="button" class="detail-chip' + (cur === val ? " active" : "") + '" data-detail-single="' + field + '" data-detail-val="' + esc(val) + '">' + esc(val) + "</button>"
                    ).join("") +
                    "</div>";
                  const chipMulti = (field, list, curArr) => {
                    const arr = Array.isArray(curArr) ? curArr : [];
                    return '<div class="detail-chips">' +
                      list.map((val) =>
                        '<button type="button" class="detail-chip' + (arr.includes(val) ? " active" : "") + '" data-detail-multi="' + field + '" data-detail-val="' + esc(val) + '">' + esc(val) + "</button>"
                      ).join("") +
                      "</div>";
                  };
                  const examBox = (title, modeKey, refKey, fmtKey) =>
                    '<div class="detail-subbox">' +
                      '<div class="detail-subhead">' + title + ' <span class="optional-badge">任意</span></div>' +
                      '<div class="detail-subrow"><span>実施形態</span>' + chipSingle(modeKey, EXAM_MODE, r[modeKey]) + "</div>" +
                      '<div class="detail-subrow"><span>持ち込み</span>' + chipSingle(refKey, EXAM_REF, r[refKey]) + "</div>" +
                      '<div class="detail-subrow"><span>出題形式（複数可）</span>' + chipMulti(fmtKey, EXAM_FORMATS, r[fmtKey]) + "</div>" +
                    "</div>";

                  return METHODS.map((m) => {
                    const chk = r.methods.includes(m);
                    let sub = "";
                    if (chk && m === "出席確認") {
                      sub =
                        '<div class="detail-subbox">' +
                          '<div class="detail-subhead">出席確認の詳細 <span class="optional-badge">任意</span></div>' +
                          '<div class="detail-subrow"><span>頻度</span>' + chipSingle("attendFreq", ATTEND_FREQ, r.attendFreq) + "</div>" +
                          '<div class="detail-subrow"><span>取り方（複数可）</span>' + chipMulti("attendWays", ATTEND_WAYS, r.attendWays) + "</div>" +
                        "</div>";
                    } else if (chk && m === "小テストや一定期間ごとに出される課題") {
                      sub =
                        '<div class="detail-subbox">' +
                          '<div class="detail-subhead">課題・小テストの詳細 <span class="optional-badge">任意</span></div>' +
                          '<div class="detail-subrow"><span>頻度</span>' + chipSingle("taskFreq", TASK_FREQ, r.taskFreq) + "</div>" +
                          '<div class="detail-subrow"><span>内容（複数可）</span>' + chipMulti("taskTypes", TASK_TYPES, r.taskTypes) + "</div>" +
                        "</div>";
                    } else if (chk && m === "グループワークや発表") {
                      sub =
                        '<div class="detail-subbox">' +
                          '<div class="detail-subhead">発表・グループワークの詳細 <span class="optional-badge">任意</span></div>' +
                          '<div class="detail-subrow"><span>形式（複数可）</span>' + chipMulti("presentTypes", PRESENT_TYPES, r.presentTypes) + "</div>" +
                        "</div>";
                    } else if (chk && m === "中間試験") {
                      sub = examBox("中間試験の詳細", "midExamMode", "midExamRef", "midExamFormats");
                    } else if (chk && m === "期末試験") {
                      sub = examBox("期末試験の詳細", "finalExamMode", "finalExamRef", "finalExamFormats");
                    } else if (chk && m === "レポート") {
                      sub =
                        '<div class="detail-subbox">' +
                          '<div class="detail-subhead">レポートの詳細 <span class="optional-badge">任意</span></div>' +
                          '<div class="detail-subrow"><span>種類（複数可）</span>' + chipMulti("reportTiming", REPORT_TIMING, r.reportTiming) + "</div>" +
                          '<div class="detail-subrow"><span>1回あたりの平均文字数（英語は語数目安）</span>' + chipSingle("reportLength", REPORT_LENGTH, r.reportLength) + "</div>" +
                        "</div>";
                    } else if (chk && m === "その他") {
                      sub =
                        '<div class="detail-subbox">' +
                          '<label class="field-label"><span>その他の内容 <span class="optional-badge">任意</span></span><input type="text" maxlength="500" data-review-text="methodOther" value="' + esc(r.methodOther) + '" /></label>' +
                        "</div>";
                    }
                    return (
                      '<div class="method-item">' +
                        '<label class="method-option' + (chk ? " checked" : "") + '"><input type="checkbox" data-method="' + esc(m) + '"' + (chk ? " checked" : "") + " /><span>" + esc(m) + "</span></label>" +
                        sub +
                      "</div>"
                    );
                  }).join("");
                })() +
                '<div class="method-item">' +
                  '<label class="method-option none-option' + (r.methodsNone ? " checked" : "") + '"><input type="checkbox" data-method-none' + (r.methodsNone ? " checked" : "") + " /><span>該当なし</span></label>" +
                "</div>" +
              "</div>" +
            "</section>" +

            '<section class="question-section">' +
              '<div class="question-section-heading"><h3>以下の中で、もっともよく当てはまるものをお答えください！</h3></div>' +
              VISIBLE_LIKERT_INDICES.map((i) => {
                const q = LIKERT[i];
                const isOpt = LIKERT_OPTIONAL_INDICES.has(i);
                const badge = isOpt
                  ? '<span class="optional-badge">任意</span>'
                  : '<span class="required-badge">必須</span>';
                return (
                  '<fieldset class="likert-question"><legend>' + esc(q) + " " + badge + "</legend>" +
                    '<div class="likert-options">' +
                      SCALE_DISPLAY_ORDER.map((j) =>
                        '<button type="button" class="' + (r.likert[i] === j ? "chosen" : "") + '" data-likert-q="' + i + '" data-likert-v="' + j + '">' + SCALE[j] + "</button>"
                      ).join("") +
                    "</div>" +
                  "</fieldset>"
                );
              }).join("") +
              '<fieldset class="likert-question" style="margin-top:16px;padding-top:14px;border-top:1px solid #eceef1">' +
                '<legend>課題や勉強などで生成AIは使えますか？ <span class="optional-badge">任意</span></legend>' +
                '<div class="likert-options">' +
                  AI_USAGE_SCALE.map((label, idx) =>
                    '<button type="button" class="' + (r.aiUsage === idx ? "chosen" : "") + '" data-ai-usage="' + idx + '">' + label + "</button>"
                  ).join("") +
                "</div>" +
              "</fieldset>" +
              '<fieldset class="likert-question" style="margin-top:14px">' +
                '<legend>教科書・参考書の購入は必要ですか？ <span class="optional-badge">任意</span></legend>' +
                '<div class="textbook-options">' +
                  TEXTBOOK_OPTIONS.map((label) =>
                    '<button type="button" class="' + (r.textbook === label ? "chosen" : "") + '" data-detail-single="textbook" data-detail-val="' + esc(label) + '">' + esc(label) + "</button>"
                  ).join("") +
                "</div>" +
              "</fieldset>" +
            "</section>" +

            '<section class="question-section">' +
              '<div class="question-section-heading"><h3>自由記述・試験対策資料（任意）</h3></div>' +
              '<label class="field-label text-question">' +
                '<span>先生や、授業の雰囲気について教えてください。 <span class="optional-badge">任意</span></span>' +
                '<textarea rows="4" maxlength="4000" data-review-text="atmosphere">' + esc(r.atmosphere) + "</textarea>" +
              "</label>" +
              '<label class="field-label text-question">' +
                '<span>来年度の履修者に、最も伝えたいことを簡潔にお伝えください！ <span class="optional-badge">任意</span></span>' +
                '<textarea rows="3" maxlength="4000" data-review-text="advice">' + esc(r.advice) + "</textarea>" +
              "</label>" +
              '<div class="field-label text-question">' +
                '<span>【試験対策用】良ければ、授業のスライドや、メモやノートやプリントなどを写真にして送ってください！ <span class="optional-badge">任意</span></span>' +
                '<p class="file-disclaimer">先生から配布しないでと言った資料を含めるのはなるべく控えてください。容量が大きい場合は直接幹事長にlineして送ってください！</p>' +
                '<input id="rv-file-input" type="file" hidden multiple accept="image/*,application/pdf,.pdf" />' +
                '<button type="button" class="attachment-upload" data-action="pick-material"' + (state.uploadState ? " disabled" : "") + ">" +
                  "<span><strong>" + esc(state.uploadState || "資料を添付する") + "</strong><small>画像・PDFなど（複数選択可）</small></span>" +
                  "<span>↑</span>" +
                "</button>" +
                (state.fileError ? '<div class="notice error-notice"><span>' + esc(state.fileError) + "</span></div>" : "") +
                '<div class="attachment-list">' +
                  files.map((a) =>
                    '<div class="attachment-item">' +
                      "<div><strong>" + esc(a.name) + "</strong><small>" + formatBytes(a.size) + (a.url ? "・アップロード済み" : "・ローカル記録") + "</small></div>" +
                      '<button type="button" class="icon-button danger-text" aria-label="削除" data-del-file="' + esc(a.id) + '">✕</button>' +
                    "</div>"
                  ).join("") +
                "</div>" +
              "</div>" +
              '<label class="field-label text-question">' +
                '<span>【試験対策用】試験対策のコツやここが試験に出るぞ！などがあれば教えてください！ <span class="optional-badge">任意</span></span>' +
                '<textarea rows="4" maxlength="4000" data-review-text="tips">' + esc(r.tips) + "</textarea>" +
              "</label>" +
            "</section>" +
            '<div class="review-bottom-nav">' +
              (prevCourse
                ? '<button type="button" class="secondary-button review-nav-btn" data-action="next-course" data-next-id="' + esc(prevCourse.id) + '">← 前へ</button>'
                : '<button type="button" class="secondary-button review-nav-btn" data-action="close-review">← 戻る</button>') +
              '<span class="save-indicator save-' + state.syncStatus + ' compact" data-sync-indicator data-compact>' + syncLabelHTML(true) + "</span>" +
              (nextCourse
                ? '<button type="button" class="primary-button review-nav-btn" data-action="next-course" data-next-id="' + esc(nextCourse.id) + '">次へ →</button>'
                : '<button type="button" class="primary-button review-nav-btn" data-action="close-review">閉じる</button>') +
            "</div>" +
          "</div>" +
        "</div>" +
      "</div>"
    );
  }

  function renderCourseEditorModal() {
    if (!state.editing) return "";
    const ed = state.editing;
    return (
      '<div class="modal-backdrop" data-backdrop-close="editor">' +
        '<div class="modal" role="dialog" aria-modal="true" aria-label="' + (ed.course ? "授業情報を編集" : "授業を追加") + '">' +
          '<header class="modal-header">' +
            "<div><h2>" + (ed.course ? "授業情報を編集" : "授業を追加") + "</h2><p>同じ授業が週に複数回ある場合は、コマを追加できます。</p></div>" +
            '<button type="button" class="icon-button modal-close" aria-label="閉じる" data-action="close-editor">✕</button>' +
          "</header>" +
          '<div class="modal-content">' +
            '<label class="field-label"><span>授業名 <span class="required-badge">必須</span></span>' +
              '<input id="ed-name" type="text" maxlength="240" placeholder="例：ミクロ経済学入門" value="' + esc(ed.name) + '" /></label>' +
            '<label class="field-label"><span>担当教員 <span class="optional-badge">任意</span></span>' +
              '<input id="ed-teacher" type="text" maxlength="150" placeholder="クラスの区別がつくよう、わかれば入力" value="' + esc(ed.teacher) + '" /></label>' +
            '<div class="field-label"><span>曜日・時限</span><div class="slot-editor">' +
              ed.slots.map((s, i) =>
                '<div class="slot-row">' +
                  '<select data-ed-day="' + i + '">' +
                    DAYS.map((d) => '<option value="' + d + '"' + (s.day === d ? " selected" : "") + ">" + d + "曜日</option>").join("") +
                    '<option value="随時"' + (s.day === "随時" ? " selected" : "") + ">オンデマンド・集中</option>" +
                  "</select>" +
                  '<select data-ed-period="' + i + '"' + (s.day === "随時" ? " disabled" : "") + ">" +
                    (s.day === "随時" ? '<option value="0">—</option>' : PERIODS.map((p) => '<option value="' + p + '"' + (s.period === p ? " selected" : "") + ">" + p + "限</option>").join("")) +
                  "</select>" +
                  '<button type="button" class="icon-button"' + (ed.slots.length === 1 ? " disabled" : "") + ' data-ed-del-slot="' + i + '">✕</button>' +
                "</div>"
              ).join("") +
            '</div><button type="button" class="secondary-button add-slot" data-action="ed-add-slot"' + (ed.slots.length >= 14 ? " disabled" : "") + ">+ コマを追加</button></div>" +
            (ed.error ? '<div class="notice error-notice"><span>' + esc(ed.error) + "</span></div>" : "") +
            (ed.course ? '<div class="delete-zone"><button type="button" class="danger-button" data-action="ed-delete-course">この授業を削除</button></div>' : "") +
          "</div>" +
          '<footer class="modal-footer">' +
            '<button type="button" class="secondary-button" data-action="close-editor">キャンセル</button>' +
            '<button type="button" id="ed-save-btn" class="primary-button" data-action="ed-save"' + (ed.name.trim() ? "" : " disabled") + ">" + (ed.course ? "変更を保存" : "授業を追加") + "</button>" +
          "</footer>" +
        "</div>" +
      "</div>"
    );
  }

  function renderSubmitConfirmModal() {
    if (!state.confirmSubmit) return "";
    const s = stats(state.draft);
    const unfinished = s.total - s.finished;
    const lineLabel = state.draft.lineName.trim() || "未入力（任意）";
    return (
      '<div class="modal-backdrop" data-backdrop-close="confirm-submit">' +
        '<div class="modal" role="dialog" aria-modal="true" aria-label="送信の確認">' +
          '<header class="modal-header">' +
            '<div><h2>回答を送信しますか？</h2><p>内容を確認して「送信する」を押してください。</p></div>' +
            '<button type="button" class="icon-button modal-close" aria-label="閉じる" data-action="cancel-submit">✕</button>' +
          "</header>" +
          '<div class="modal-content">' +
            '<div class="confirm-summary">' +
              '<div class="confirm-row"><span>LINE名</span><strong>' + esc(lineLabel) + "</strong></div>" +
              '<div class="confirm-row"><span>回答完了した授業</span><strong>' + s.finished + " / " + s.total + " 授業</strong></div>" +
            "</div>" +
            (unfinished > 0
              ? '<p class="confirm-note">未完了の授業が ' + unfinished + " 授業残っていますが、このまま送信できます。送信後に残りを入力して再提出することも可能です。</p>"
              : '<p class="confirm-note">すべての授業の必須項目が回答済みです。送信後に内容を修正して再提出することもできます。</p>') +
          "</div>" +
          '<footer class="modal-footer">' +
            '<button type="button" class="secondary-button" data-action="cancel-submit">キャンセル</button>' +
            '<button type="button" class="primary-button" data-action="confirm-submit">' + (state.draft.submittedAt ? "再提出する" : "送信する") + "</button>" +
          "</footer>" +
        "</div>" +
      "</div>"
    );
  }

  function renderSuccessModal() {
    if (!state.showSuccess) return "";
    const s = stats(state.draft);
    return (
      '<div class="modal-backdrop" data-backdrop-close="success">' +
        '<div class="modal" role="dialog" aria-modal="true" aria-label="提出が完了しました">' +
          '<header class="modal-header"><div><h2>提出が完了しました</h2><p>ご協力ありがとうございます。</p></div>' +
          '<button type="button" class="icon-button modal-close" data-action="close-success">✕</button></header>' +
          '<div class="modal-content"><div class="submission-success">' +
            "<strong>" + s.finished + "授業の評価を提出しました。</strong>" +
            "<p>" + (GAS_ENDPOINT ? "回答は保存されました。あとから内容を編集して再提出することもできます。" : "ローカルお試しモードでの送信が完了しました。") + "</p>" +
          "</div></div>" +
          '<footer class="modal-footer"><button type="button" class="primary-button" data-action="close-success">時間割に戻る</button></footer>' +
        "</div>" +
      "</div>"
    );
  }

  /* ---------- Full Render ---------- */
  function render(preserveReviewScroll) {
    const rvEl = document.getElementById("review-scroll");
    const rvScrollTop = preserveReviewScroll && rvEl ? rvEl.scrollTop : 0;

    const app = document.getElementById("app");
    app.innerHTML =
      '<div class="site-shell">' +
        '<header class="site-header"><div class="header-inner">' +
          '<button type="button" class="brand-button" data-step="' + (state.draft.courses.length ? 3 : 1) + '">' +
            '<div class="brand"><img src="./keiken-logo.png" alt="けーけん" class="brand-logo" /><span class="brand-title">授業評価アンケート</span></div>' +
          "</button>" +
          (state.step !== 3 ? '<div class="header-status"><span class="save-indicator save-' + state.syncStatus + '" data-sync-indicator>' + syncLabelHTML(false) + "</span></div>" : "") +
        "</div></header>" +
        '<main class="page-main ' + (state.step === 3 ? "survey-main" : "form-step-main") + '">' +
          renderStepNav() +
          (state.step === 1 ? renderStep1() : state.step === 2 ? renderStep2() : renderStep3()) +
          '<p class="page-footer-text">早稲田大学 経済研究会 · 授業評価アンケート</p>' +
        "</main>" +
        renderSubmitDock() +
        renderReviewModal() +
        renderCourseEditorModal() +
        renderSubmitConfirmModal() +
        renderSuccessModal() +
      "</div>";

    if (preserveReviewScroll) {
      const nextRv = document.getElementById("review-scroll");
      if (nextRv) nextRv.scrollTop = rvScrollTop;
    }
    bindDynamicInputs();
  }

  /* ---------- OCR & Import Actions ---------- */
  function imageToResizedBase64(src, maxSide) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, maxSide / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
        const w = Math.max(1, Math.round(img.naturalWidth * scale));
        const h = Math.max(1, Math.round(img.naturalHeight * scale));
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        if (!ctx) { reject(new Error("画像変換に失敗しました。")); return; }
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);
        const dataUrl = canvas.toDataURL("image/jpeg", 0.86);
        const idx = dataUrl.indexOf(",");
        resolve({ mime: "image/jpeg", base64: idx >= 0 ? dataUrl.slice(idx + 1) : dataUrl });
      };
      img.onerror = () => reject(new Error("画像を読み込めませんでした。"));
      img.src = src;
    });
  }

  async function runOCR(src, name, isObjectURL) {
    const imp = state.imp;
    saveCurrentImpToSheet();
    if (imp.abort) imp.abort.abort();
    const newSheet = {
      id: uniqueId(),
      imgName: name,
      img: src,
      objectURL: isObjectURL ? src : null,
      termLabel: "",
      candidates: [],
      description: "",
      ocr: null,
      layout: null,
      dayMode: "6",
      startPeriod: 1,
      endPeriod: 7,
    };
    imp.sheets.push(newSheet);
    imp.activeSheetId = newSheet.id;
    imp.mode = "image";
    imp.img = src;
    imp.imgName = name;
    imp.objectURL = isObjectURL ? src : null;
    imp.termLabel = "";
    imp.reading = true;
    imp.ocr = null;
    imp.layout = null;
    imp.candidates = [];
    imp.description = "";
    imp.error = "";
    imp.aiNote = "";
    imp.progress = 0;
    imp.stage = "画像認識を準備中";
    imp.aligning = false;
    imp.firstPoint = null;
    const ctrl = new AbortController();
    imp.abort = ctrl;
    render();

    try {
      // 1. GAS + Gemini API が有効なら高精度AI読み取りを優先
      if (GAS_ENDPOINT) {
        try {
          imp.stage = "AIで時間割を読み取り中";
          imp.progress = 35;
          render();
          const encoded = await imageToResizedBase64(src, 1600);
          if (ctrl.signal.aborted) return;
          imp.progress = 65;
          render();
          const aiRes = await postGas({
            action: "ocr_timetable",
            mime: encoded.mime,
            base64: encoded.base64,
          });
          if (ctrl.signal.aborted) return;
          if (aiRes && aiRes.ok && Array.isArray(aiRes.courses)) {
            imp.progress = 100;
            imp.stage = "読み取り完了";
            imp.candidates = aiRes.courses;
            if (aiRes.term) imp.termLabel = aiRes.term;
            else if (!imp.termLabel && state.draft.courses.length > 0) {
              imp.termLabel = "時間割 " + (getTerms(state.draft.courses).length + 1);
            }
            imp.description = imp.candidates.length
              ? "AIで " + imp.candidates.length + " 件の授業を読み取りました。内容を確認し、必要に応じて修正してください。"
              : "授業を検出できませんでした。別の画像を選ぶか、スキップして手入力してください。";
            return;
          }
        } catch (aiErr) {
          if (ctrl.signal.aborted) return;
          // APIキー未設定や一時エラー時はローカルOCRに自動フォールバック（理由は画面に表示）
          imp.aiNote = "AI読み取りに失敗したため端末内OCRに切り替えました（原因: " + (aiErr && aiErr.message ? aiErr.message : "通信エラー") + "）";
          imp.stage = "端末内OCRに切り替えて読み取り中";
          imp.progress = 10;
          render();
        }
      }

      // 2. フォールバック: ブラウザ内OCR (Tesseract.js)
      const result = await window.KeikenImporter.recognizeImage(
        src,
        (x) => {
          if (ctrl.signal.aborted) return;
          const rec = x.status === "recognizing text";
          imp.stage = rec ? "時間割の文字を読み取り中" : "日本語OCRを準備中";
          imp.progress = Math.min(99, rec ? 30 + Math.round(x.progress * 69) : Math.max(5, Math.round(x.progress * 25)));
          render();
        },
        ctrl.signal
      );
      if (ctrl.signal.aborted) return;
      imp.ocr = result;
      imp.progress = 100;
      imp.stage = "読み取り完了";
      const detected = window.KeikenImporter.detectLayout(result);
      if (detected) {
        imp.layout = detected;
        imp.dayMode = detected.days.includes("随時") ? "6+other" : String(detected.days.length);
        imp.startPeriod = detected.startPeriod;
        imp.endPeriod = detected.endPeriod;
        imp.candidates = window.KeikenImporter.candidatesFromGrid(result, detected);
        imp.description = imp.candidates.length
          ? "曜日と時限の位置を自動推定しました。読み取った授業名と位置を確認・修正してください。"
          : "文字は認識できましたが、授業の位置を確定できませんでした。画像の範囲を指定してください。";
      } else {
        imp.candidates = window.KeikenImporter.parseText(result.text, false).candidates;
        imp.description = imp.candidates.length
          ? "文字列から曜日・時限を推定しました。位置を確認してください。"
          : "曜日と時限を自動特定できませんでした。下のボタンから時間割本体の範囲を指定してください。";
      }
      if (!result.text.trim()) imp.error = "文字を検出できませんでした。より鮮明なスクリーンショットを使用してください。";
    } catch (err) {
      if (!ctrl.signal.aborted) imp.error = err.message || "画像の読み取りに失敗しました。";
    } finally {
      if (imp.abort === ctrl) {
        imp.reading = false;
        saveCurrentImpToSheet();
        render();
      }
    }
  }

  function handleImageFile(file) {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      state.imp.error = "画像ファイル（PNG・JPEGなど）を選択してください。";
      render();
      return;
    }

    void runOCR(URL.createObjectURL(file), file.name, true);
  }

  async function handleTextFile(file) {
    if (!file) return;
    state.imp.error = "";

    try {
      const bytes = await file.arrayBuffer();
      let val = new TextDecoder("utf-8").decode(bytes);
      if (val.includes("\ufffd")) val = new TextDecoder("shift_jis").decode(bytes);
      state.imp.text = val;
      const res = window.KeikenImporter.parseText(val);
      state.imp.candidates = res.candidates;
      state.imp.description = res.candidates.length
        ? res.recognized + "から候補を取り込みました。"
        : "授業名を認識できませんでした。入力例の形式をお試しください。";
    } catch (_) {
      state.imp.error = "ファイルを開けませんでした。";
    }
    render();
  }

  async function handleMaterialUpload(fileList) {
    const c = state.draft.courses.find((x) => x.id === state.activeCourseId);
    if (!c || !fileList || !fileList.length) return;
    const selected = Array.from(fileList);
    state.fileError = "";
    try {
      for (let i = 0; i < selected.length; i++) {
        const f = selected[i];
        state.uploadState = (i + 1) + "/" + selected.length + " 件をアップロード中…";
        render(true);

        if (GAS_ENDPOINT) {
          const base64 = await new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => {
              const str = String(reader.result || "");
              const idx = str.indexOf(",");
              resolve(idx >= 0 ? str.slice(idx + 1) : str);
            };
            reader.onerror = () => reject(new Error("ファイルの読み込みに失敗しました。"));
            reader.readAsDataURL(f);
          });
          const res = await postGas({
            action: "upload",
            deviceId: deviceId,
            lineName: state.draft.lineName.trim() || "未入力",
            courseName: c.name,
            name: f.name,
            mime: f.type || "application/octet-stream",
            base64: base64,
          });
          c.attachments.push(res.file);
        } else {
          c.attachments.push({ id: uniqueId(), name: f.name, size: f.size, url: "" });
        }
        saveLocal();
      }
      state.uploadState = "";
      render(true);
      void syncNow(false);
    } catch (err) {
      state.uploadState = "";
      state.fileError = err.message || "アップロードに失敗しました。";
      render(true);
    }
  }

  /* ---------- Event Binding ---------- */
  function bindDynamicInputs() {
    // Section 1 LINE name (no re-render on keystroke)
    const lineInput = document.getElementById("profile-line");
    if (lineInput) {
      lineInput.addEventListener("input", () => {
        state.draft.lineName = lineInput.value;
        scheduleSync();
      });
    }
    const step1Form = document.getElementById("step1-form");
    if (step1Form) {
      step1Form.addEventListener("submit", (e) => {
        e.preventDefault();
        state.step = 2;
        render();
        window.scrollTo({ top: 0, behavior: "smooth" });
      });
    }

    // Section 2 file inputs & drop zone
    const imgInput = document.getElementById("imp-image-input");
    if (imgInput) {
      imgInput.addEventListener("change", () => {
        handleImageFile(imgInput.files && imgInput.files[0]);
        imgInput.value = "";
      });
    }
    const dropZone = document.getElementById("imp-drop-zone");
    if (dropZone) {
      dropZone.addEventListener("dragover", (e) => { e.preventDefault(); dropZone.classList.add("dragging"); });
      dropZone.addEventListener("dragleave", () => dropZone.classList.remove("dragging"));
      dropZone.addEventListener("drop", (e) => {
        e.preventDefault();
        dropZone.classList.remove("dragging");
        handleImageFile(e.dataTransfer && e.dataTransfer.files[0]);
      });
      dropZone.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          document.getElementById("imp-image-input")?.click();
        }
      });
    }
    const textFile = document.getElementById("imp-text-file");
    if (textFile) {
      textFile.addEventListener("change", () => {
        void handleTextFile(textFile.files && textFile.files[0]);
        textFile.value = "";
      });
    }
    const impTA = document.getElementById("imp-textarea");
    if (impTA) {
      impTA.addEventListener("input", () => {
        state.imp.text = impTA.value;
        const pbtn = document.getElementById("imp-parse-btn");
        if (pbtn) pbtn.disabled = !impTA.value.trim();
      });
    }
    const imgWrap = document.getElementById("imp-image-wrap");
    if (imgWrap) {
      imgWrap.addEventListener("click", (e) => {
        const imp = state.imp;
        if (!imp.aligning || !imp.ocr) return;
        const box = imgWrap.getBoundingClientRect();
        const pt = {
          x: Math.max(0, Math.min(imp.ocr.width, ((e.clientX - box.left) / box.width) * imp.ocr.width)),
          y: Math.max(0, Math.min(imp.ocr.height, ((e.clientY - box.top) / box.height) * imp.ocr.height)),
        };
        if (!imp.firstPoint) {
          imp.firstPoint = pt;
          render();
          return;
        }
        if (pt.x <= imp.firstPoint.x + 20 || pt.y <= imp.firstPoint.y + 20) {
          imp.firstPoint = null;
          imp.error = "右下が左上より下・右にくるように指定してください。";
          render();
          return;
        }
        imp.error = "";
        imp.aligning = false;
        const fp = imp.firstPoint;
        imp.firstPoint = null;
        imp.layout = {
          left: fp.x, top: fp.y, right: pt.x, bottom: pt.y,
          days: imp.dayMode === "6+other" ? DAYS.slice(0, 6).concat(["随時"]) : DAYS.slice(0, Number(imp.dayMode) || 6),
          startPeriod: imp.startPeriod,
          endPeriod: imp.endPeriod,
        };
        imp.candidates = window.KeikenImporter.candidatesFromGrid(imp.ocr, imp.layout);
        imp.description = "指定範囲から授業の位置を計算しました。候補を確認し、必要に応じて修正してください。";
        render();
      });
    }

    const dayCnt = document.getElementById("imp-day-count");
    if (dayCnt) dayCnt.addEventListener("change", () => { state.imp.dayMode = dayCnt.value; });
    const spEl = document.getElementById("imp-start-period");
    if (spEl) spEl.addEventListener("change", () => {
      state.imp.startPeriod = Number(spEl.value);
      if (state.imp.endPeriod < state.imp.startPeriod) state.imp.endPeriod = state.imp.startPeriod;
      render();
    });
    const epEl = document.getElementById("imp-end-period");
    if (epEl) epEl.addEventListener("change", () => { state.imp.endPeriod = Number(epEl.value); });
    const termInput = document.getElementById("imp-term-label");
    if (termInput) termInput.addEventListener("input", () => { state.imp.termLabel = termInput.value; });

    // Candidate inputs
    document.querySelectorAll("[data-cand-name]").forEach((el) => {
      el.addEventListener("input", () => {
        state.imp.candidates[Number(el.dataset.candName)].name = el.value;
      });
    });
    document.querySelectorAll("[data-cand-teacher]").forEach((el) => {
      el.addEventListener("input", () => {
        state.imp.candidates[Number(el.dataset.candTeacher)].teacher = el.value;
      });
    });
    document.querySelectorAll("[data-cand-day]").forEach((el) => {
      el.addEventListener("change", () => {
        const idx = Number(el.dataset.candDay);
        const day = el.value;
        state.imp.candidates[idx].day = day;
        state.imp.candidates[idx].period = day === "随時" ? 0 : state.imp.candidates[idx].period || 1;
        render();
      });
    });
    document.querySelectorAll("[data-cand-period]").forEach((el) => {
      el.addEventListener("change", () => {
        state.imp.candidates[Number(el.dataset.candPeriod)].period = Number(el.value);
      });
    });

    // Inline teacher name in review drawer (no re-render on keystroke)
    const inlineTeacher = document.querySelector("[data-course-teacher]");
    if (inlineTeacher) {
      inlineTeacher.addEventListener("input", () => {
        const c = state.draft.courses.find((x) => x.id === state.activeCourseId);
        if (!c) return;
        c.teacher = inlineTeacher.value;
        scheduleSync();
      });
    }

    // Review textareas & methodOther (no re-render on keystroke)
    document.querySelectorAll("[data-review-text]").forEach((el) => {
      el.addEventListener("input", () => {
        const c = state.draft.courses.find((x) => x.id === state.activeCourseId);
        if (!c) return;
        const field = el.dataset.reviewText;
        c.review[field] = el.value;
        const counter = document.querySelector('[data-count-for="' + field + '"]');
        if (counter) counter.textContent = el.value.length + "/4000";
        scheduleSync();
      });
    });

    // Review file input
    const rvFile = document.getElementById("rv-file-input");
    if (rvFile) {
      rvFile.addEventListener("change", () => {
        void handleMaterialUpload(rvFile.files);
        rvFile.value = "";
      });
    }

    // Course editor inputs
    const edName = document.getElementById("ed-name");
    if (edName) {
      edName.addEventListener("input", () => {
        if (!state.editing) return;
        state.editing.name = edName.value;
        const sbtn = document.getElementById("ed-save-btn");
        if (sbtn) sbtn.disabled = !edName.value.trim();
      });
    }
    const edTeacher = document.getElementById("ed-teacher");
    if (edTeacher) {
      edTeacher.addEventListener("input", () => {
        if (state.editing) state.editing.teacher = edTeacher.value;
      });
    }
    document.querySelectorAll("[data-ed-day]").forEach((el) => {
      el.addEventListener("change", () => {
        if (!state.editing) return;
        const i = Number(el.dataset.edDay);
        const day = el.value;
        state.editing.slots[i] = { day, period: day === "随時" ? 0 : state.editing.slots[i].period || 1 };
        render();
      });
    });
    document.querySelectorAll("[data-ed-period]").forEach((el) => {
      el.addEventListener("change", () => {
        if (!state.editing) return;
        state.editing.slots[Number(el.dataset.edPeriod)].period = Number(el.value);
      });
    });
  }

  /* ---------- Delegated Click & Change Events ---------- */
  document.addEventListener("click", (e) => {
    const target = e.target;
    if (!(target instanceof HTMLElement)) return;

    // Backdrop click
    if (target.dataset.backdropClose) {
      const kind = target.dataset.backdropClose;
      if (kind === "review") { state.activeCourseId = null; state.fileError = ""; void syncNow(false); render(); }
      else if (kind === "editor") {
        const ret = state.editing && state.editing.returnTo;
        state.editing = null;
        if (ret) state.activeCourseId = ret;
        render();
      } else if (kind === "confirm-submit") { state.confirmSubmit = false; render(); }
      else if (kind === "success") { state.showSuccess = false; render(); }
      return;
    }

    const btn = target.closest("button, [data-action]");
    if (!btn) return;

    if (btn.dataset.step) {
      state.step = Number(btn.dataset.step);
      render();
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    if (btn.dataset.impMode) {
      if (state.imp.abort) state.imp.abort.abort();
      state.imp.mode = btn.dataset.impMode;
      state.imp.candidates = [];
      state.imp.description = "";
      state.imp.error = "";
      render();
      return;
    }
    if (btn.dataset.mode) {
      state.mode = btn.dataset.mode;
      render();
      return;
    }
    if (btn.dataset.mobileView) {
      state.mobileView = btn.dataset.mobileView;
      render();
      return;
    }
    if (btn.dataset.selectDay) {
      state.selectedDay = btn.dataset.selectDay;
      render();
      return;
    }
    if (btn.dataset.selectTerm) {
      state.selectedTerm = btn.dataset.selectTerm;
      render();
      return;
    }
    if (btn.dataset.openCourse) {
      state.activeCourseId = btn.dataset.openCourse;
      state.fileError = "";
      render();
      return;
    }
    if (btn.dataset.addDay) {
      const day = btn.dataset.addDay;
      const period = Number(btn.dataset.addPeriod || 0);
      const terms = getTerms(state.draft.courses);
      const curTerm = terms.length > 1 ? (state.selectedTerm && terms.includes(state.selectedTerm) ? state.selectedTerm : terms[0]) : (terms[0] || "");
      state.editing = { course: null, name: "", teacher: "", term: curTerm === "未設定" ? "" : curTerm, slots: [{ day, period }], error: "" };
      render();
      return;
    }
    if (btn.dataset.candDel !== undefined) {
      state.imp.candidates.splice(Number(btn.dataset.candDel), 1);
      render();
      return;
    }
    if (btn.dataset.edDelSlot !== undefined && state.editing) {
      state.editing.slots.splice(Number(btn.dataset.edDelSlot), 1);
      render();
      return;
    }
    if (btn.dataset.rateKey) {
      const c = state.draft.courses.find((x) => x.id === state.activeCourseId);
      if (!c) return;
      const k = btn.dataset.rateKey;
      const v = Number(btn.dataset.rateVal);
      c.review[k] = c.review[k] === v ? null : v;
      scheduleSync();
      render(true);
      return;
    }
    if (btn.dataset.likertQ !== undefined) {
      const c = state.draft.courses.find((x) => x.id === state.activeCourseId);
      if (!c) return;
      const q = Number(btn.dataset.likertQ);
      const v = Number(btn.dataset.likertV);
      c.review.likert[q] = c.review.likert[q] === v ? null : v;
      scheduleSync();
      render(true);
      return;
    }
    if (btn.dataset.aiUsage !== undefined) {
      const c = state.draft.courses.find((x) => x.id === state.activeCourseId);
      if (!c) return;
      const v = Number(btn.dataset.aiUsage);
      c.review.aiUsage = c.review.aiUsage === v ? null : v;
      scheduleSync();
      render(true);
      return;
    }
    if (btn.dataset.detailSingle) {
      const c = state.draft.courses.find((x) => x.id === state.activeCourseId);
      if (!c) return;
      const field = btn.dataset.detailSingle;
      const val = btn.dataset.detailVal || "";
      c.review[field] = c.review[field] === val ? "" : val;
      scheduleSync();
      render(true);
      return;
    }
    if (btn.dataset.detailMulti) {
      const c = state.draft.courses.find((x) => x.id === state.activeCourseId);
      if (!c) return;
      const field = btn.dataset.detailMulti;
      const val = btn.dataset.detailVal || "";
      const cur = Array.isArray(c.review[field]) ? c.review[field] : [];
      c.review[field] = cur.includes(val) ? cur.filter((x) => x !== val) : cur.concat([val]);
      scheduleSync();
      render(true);
      return;
    }
    if (btn.dataset.delFile) {
      const c = state.draft.courses.find((x) => x.id === state.activeCourseId);
      if (!c) return;
      const a = c.attachments.find((x) => x.id === btn.dataset.delFile);
      if (!a || !window.confirm("「" + a.name + "」を削除しますか？")) return;
      c.attachments = c.attachments.filter((x) => x.id !== a.id);
      if (GAS_ENDPOINT && a.url) {
        void postGas({ action: "delete_file", fileId: a.id }).catch(() => {});
      }
      render(true);
      void syncNow(false);
      return;
    }

    if (btn.dataset.selectSheet) {
      saveCurrentImpToSheet();
      const sh = state.imp.sheets.find((x) => x.id === btn.dataset.selectSheet);
      if (sh) loadSheetIntoImp(sh);
      render();
      return;
    }
    if (btn.dataset.delSavedSheet) {
      const targetId = btn.dataset.delSavedSheet;
      const savedList = Array.isArray(state.draft.uploadedSheets) ? state.draft.uploadedSheets : [];
      const idx = savedList.findIndex((x) => x.id === targetId);
      if (idx >= 0) {
        const removed = savedList.splice(idx, 1)[0];
        const idSet = new Set(removed.courseIds || []);
        const removedCourses = state.draft.courses.filter((c) => idSet.has(c.id));
        state.draft.courses = state.draft.courses.filter((c) => !idSet.has(c.id));
        if (!Array.isArray(state.draft.deletedSheets)) state.draft.deletedSheets = [];
        state.draft.deletedSheets.unshift({
          id: uniqueId(),
          kind: "saved",
          label: removed.label || (idx + 1) + "枚目の時間割",
          termLabel: removed.termLabel || "",
          imgName: removed.imgName || "",
          courses: removedCourses,
          sheetMeta: removed,
        });
        render();
        void syncNow(false);
      }
      return;
    }
    if (btn.dataset.delSheet) {
      saveCurrentImpToSheet();
      const targetId = btn.dataset.delSheet;
      const idx = state.imp.sheets.findIndex((x) => x.id === targetId);
      if (idx >= 0) {
        const removed = state.imp.sheets.splice(idx, 1)[0];
        const savedCount = (state.draft.uploadedSheets || []).length;
        if (!Array.isArray(state.draft.deletedSheets)) state.draft.deletedSheets = [];
        state.draft.deletedSheets.unshift({
          id: uniqueId(),
          kind: "pending",
          label: (savedCount + idx + 1) + "枚目の時間割",
          termLabel: removed.termLabel || "",
          sheet: removed,
        });
        if (state.imp.activeSheetId === targetId) {
          const nextSh = state.imp.sheets[Math.max(0, idx - 1)] || state.imp.sheets[0] || null;
          loadSheetIntoImp(nextSh);
        }
        saveLocal();
        render();
      }
      return;
    }
    if (btn.dataset.restoreSheet) {
      const targetId = btn.dataset.restoreSheet;
      const delList = Array.isArray(state.draft.deletedSheets) ? state.draft.deletedSheets : [];
      const idx = delList.findIndex((x) => x.id === targetId);
      if (idx >= 0) {
        const rec = delList.splice(idx, 1)[0];
        if (rec.kind === "saved") {
          const existingIds = new Set(state.draft.courses.map((c) => c.id));
          (rec.courses || []).forEach((c) => {
            if (!existingIds.has(c.id)) state.draft.courses.push(c);
          });
          if (!Array.isArray(state.draft.uploadedSheets)) state.draft.uploadedSheets = [];
          state.draft.uploadedSheets.push(rec.sheetMeta || {
            id: uniqueId(),
            label: rec.label,
            termLabel: rec.termLabel || "",
            imgName: rec.imgName || "",
            courseIds: (rec.courses || []).map((c) => c.id),
            count: (rec.courses || []).length,
          });
          if (delList.length === 0) state.showRestorePicker = false;
          render();
          void syncNow(false);
        } else if (rec.sheet) {
          state.imp.sheets.push(rec.sheet);
          loadSheetIntoImp(rec.sheet);
          if (delList.length === 0) state.showRestorePicker = false;
          saveLocal();
          render();
        }
      }
      return;
    }

    const action = btn.dataset.action;
    if (!action) return;

    if (action === "retry-sync") { void syncNow(false); }
    else if (action === "pick-image") { document.getElementById("imp-image-input")?.click(); }
    else if (action === "sample-image") { void runOCR("./sample-timetable.png", "サンプル時間割.png", false); }
    else if (action === "abort-ocr") {
      if (state.imp.abort) state.imp.abort.abort();
      state.imp.reading = false;
      render();
    }
    else if (action === "start-align") { state.imp.aligning = true; state.imp.firstPoint = null; state.imp.error = ""; render(); }
    else if (action === "regrid") {
      const imp = state.imp;
      if (imp.ocr && imp.layout) {
        imp.layout = { ...imp.layout, days: imp.dayMode === "6+other" ? DAYS.slice(0, 6).concat(["随時"]) : DAYS.slice(0, Number(imp.dayMode) || 6), startPeriod: imp.startPeriod, endPeriod: imp.endPeriod };
        imp.candidates = window.KeikenImporter.candidatesFromGrid(imp.ocr, imp.layout);
        imp.description = "指定範囲から授業の位置を再計算しました。";
        render();
      }
    }
    else if (action === "ocr-to-text") {
      state.imp.text = state.imp.ocr ? state.imp.ocr.text : "";
      state.imp.mode = "text";
      state.imp.candidates = [];
      state.imp.description = "";
      render();
    }
    else if (action === "pick-text-file") { document.getElementById("imp-text-file")?.click(); }
    else if (action === "fill-example-text") { state.imp.text = EXAMPLE_TEXT; render(); }
    else if (action === "fill-example-csv") { state.imp.text = EXAMPLE_CSV; render(); }
    else if (action === "parse-text") {
      const res = window.KeikenImporter.parseText(state.imp.text);
      state.imp.candidates = res.candidates;
      state.imp.description = res.candidates.length ? res.recognized + "から候補を取り込みました。" : "授業名を認識できませんでした。入力例を確認してください。";
      render();
    }
    else if (action === "add-candidate") { state.imp.candidates.push({ day: "月", period: 1, name: "", teacher: "" }); render(); }
    else if (action === "close-line-banner") {
      state.hideLineBanner = true;
      render();
    }
    else if (action === "toggle-restore-picker") {
      state.showRestorePicker = !state.showRestorePicker;
      render();
    }
    else if (action === "add-another-term") {
      const imp = state.imp;
      if (imp.abort) imp.abort.abort();
      imp.sheets.forEach((sh) => { if (sh.objectURL) URL.revokeObjectURL(sh.objectURL); });
      imp.sheets = [];
      imp.activeSheetId = null;
      imp.mode = "image";
      imp.img = "";
      imp.imgName = "";
      imp.objectURL = null;
      imp.ocr = null;
      imp.layout = null;
      imp.candidates = [];
      imp.description = "";
      imp.error = "";
      imp.aiNote = "";
      imp.termLabel = "";
      state.step = 2;
      render();
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
    else if (action === "apply-import" || action === "apply-import-more") {
      saveCurrentImpToSheet();
      const imp = state.imp;
      const before = state.draft.courses.length;
      const sheetsToApply = imp.sheets.length > 0
        ? imp.sheets
        : [{ termLabel: imp.termLabel, candidates: imp.candidates }];

      let next = state.draft.courses;
      let lastTerm = "";
      const multi = sheetsToApply.length > 1 || before > 0;
      if (multi && before > 0 && getTerms(next).length === 0) {
        next = next.map((c) => ({ ...c, term: c.term || "1枚目の時間割" }));
      }
      if (!Array.isArray(state.draft.uploadedSheets)) state.draft.uploadedSheets = [];
      let termSeq = getTerms(next).length;
      for (let i = 0; i < sheetsToApply.length; i++) {
        const sh = sheetsToApply[i];
        const valid = (sh.candidates || []).filter((c) => c.name.trim());
        if (!valid.length) continue;
        let term = String(sh.termLabel || "").trim();
        if (!term && multi) {
          termSeq += 1;
          term = termSeq + "枚目の時間割";
        }
        const prevIds = new Set(next.map((c) => c.id));
        next = toCourses(valid, next, term);
        if (next.length > 100) { imp.error = "一度に登録できる授業は100件までです。"; render(); return; }
        const addedIds = next.filter((c) => !prevIds.has(c.id)).map((c) => c.id);
        state.draft.uploadedSheets.push({
          id: sh.id || uniqueId(),
          label: (state.draft.uploadedSheets.length + 1) + "枚目の時間割",
          termLabel: term,
          imgName: sh.imgName || "",
          courseIds: addedIds,
          count: addedIds.length || valid.length,
        });
        if (term) lastTerm = term;
      }

      state.draft.courses = next;
      const added = next.length - before;
      if (lastTerm) state.selectedTerm = lastTerm;

      // Clear uploaded sheet queue now that they're applied
      imp.sheets.forEach((sh) => { if (sh.objectURL) URL.revokeObjectURL(sh.objectURL); });
      imp.sheets = [];
      loadSheetIntoImp(null);

      state.step = 3;
      state.toast = added > 0
        ? added + "件の授業を追加しました。"
        : "既存の授業と統合しました（回答は保持されています）。";
      render();
      window.scrollTo({ top: 0, behavior: "smooth" });
      void syncNow(false);
    }
    else if (action === "close-toast") { state.toast = ""; render(); }
    else if (action === "pick-material") { document.getElementById("rv-file-input")?.click(); }
    else if (action === "close-review") { state.activeCourseId = null; state.fileError = ""; void syncNow(false); render(); }
    else if (action === "next-course") {
      state.activeCourseId = btn.dataset.nextId || null;
      state.fileError = "";
      void syncNow(false);
      render();
    }
    else if (action === "edit-active-course") {
      const c = state.draft.courses.find((x) => x.id === state.activeCourseId);
      if (!c) return;
      state.editing = { course: c, returnTo: c.id, name: c.name, teacher: c.teacher, slots: c.slots.map((s) => ({ ...s })), error: "" };
      state.activeCourseId = null;
      render();
    }
    else if (action === "close-editor") {
      const ret = state.editing && state.editing.returnTo;
      state.editing = null;
      if (ret) state.activeCourseId = ret;
      render();
    }
    else if (action === "ed-add-slot" && state.editing) {
      state.editing.slots.push({ day: "月", period: 1 });
      render();
    }
    else if (action === "ed-save" && state.editing) {
      const ed = state.editing;
      if (!ed.name.trim()) { ed.error = "授業名を入力してください。"; render(); return; }
      if (!ed.course && state.draft.courses.length >= 100) { ed.error = "授業は100件まで登録できます。"; render(); return; }
      const uniqueSlots = ed.slots.filter((s, i) => ed.slots.findIndex((x) => x.day === s.day && x.period === s.period) === i);
      const nextCourse = {
        id: ed.course ? ed.course.id : uniqueId(),
        name: ed.name.trim(),
        teacher: ed.teacher.trim(),
        term: ed.course ? ed.course.term || "" : ed.term || "",
        color: ed.course ? ed.course.color || "" : "",
        slots: uniqueSlots.length ? uniqueSlots : [{ day: "随時", period: 0 }],
        review: ed.course ? ed.course.review : blankReview(),
        attachments: ed.course ? ed.course.attachments : [],
      };
      if (ed.course) {
        state.draft.courses = state.draft.courses.map((c) => (c.id === nextCourse.id ? nextCourse : c));
      } else {
        state.draft.courses.push(nextCourse);
      }
      state.editing = null;
      state.activeCourseId = nextCourse.id;
      render();
      void syncNow(false);
    }
    else if (action === "ed-delete-course" && state.editing && state.editing.course) {
      if (!window.confirm("この授業とその回答・添付資料を削除しますか？")) return;
      const id = state.editing.course.id;
      state.draft.courses = state.draft.courses.filter((c) => c.id !== id);
      state.editing = null;
      state.activeCourseId = null;
      state.toast = "授業を時間割から削除しました。";
      render();
      void syncNow(false);
    }
    else if (action === "next-incomplete") {
      const next = sortedCourses(state.draft.courses).find((c) => coursePercent(c) < 100);
      if (next) { state.activeCourseId = next.id; render(); }
      else if (!state.draft.courses.length) { state.step = 2; render(); }
    }
    else if (action === "submit") {
      const s = stats(state.draft);
      if (!s.canSubmit || state.busySubmitting) return;
      state.submitError = "";
      state.confirmSubmit = true;
      render();
    }
    else if (action === "cancel-submit") {
      state.confirmSubmit = false;
      render();
    }
    else if (action === "confirm-submit") {
      const s = stats(state.draft);
      if (!s.canSubmit || state.busySubmitting) return;
      state.confirmSubmit = false;
      state.submitError = "";
      state.busySubmitting = true;
      render();
      void syncNow(true)
        .then(() => { state.busySubmitting = false; state.showSuccess = true; render(); })
        .catch((err) => { state.busySubmitting = false; state.submitError = err.message || "送信に失敗しました。"; render(); });
    }
    else if (action === "close-success") { state.showSuccess = false; render(); }
  });

  // Checkboxes in review drawer
  document.addEventListener("change", (e) => {
    const target = e.target;
    if (!(target instanceof HTMLInputElement)) return;
    const c = state.draft.courses.find((x) => x.id === state.activeCourseId);
    if (!c) return;
    if (target.dataset.method) {
      const m = target.dataset.method;
      const has = c.review.methods.includes(m);
      c.review.methods = has ? c.review.methods.filter((x) => x !== m) : [...c.review.methods, m];
      c.review.methodsNone = false;
      scheduleSync();
      render(true);
    } else if (target.hasAttribute("data-method-none")) {
      c.review.methodsNone = target.checked;
      if (target.checked) { c.review.methods = []; c.review.methodOther = ""; }
      scheduleSync();
      render(true);
    }
  });

  // Escape key closes active modal
  document.addEventListener("keydown", (e) => {
    if (e.key !== "Escape") return;
    if (state.editing) {
      const ret = state.editing.returnTo;
      state.editing = null;
      if (ret) state.activeCourseId = ret;
      render();
    } else if (state.activeCourseId) {
      state.activeCourseId = null;
      state.fileError = "";
      void syncNow(false);
      render();
    } else if (state.confirmSubmit) {
      state.confirmSubmit = false;
      render();
    } else if (state.showSuccess) {
      state.showSuccess = false;
      render();
    }
  });

  render();
  // 端末に保存済みの回答がある場合、ページを開いた瞬間に自動同期して未反映分を回収する
  if (GAS_ENDPOINT && state.draft.courses.length > 0) {
    void syncNow(false);
  }
})();
