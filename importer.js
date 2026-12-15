(function (global) {
  "use strict";

  const DAYS = ["月", "火", "水", "木", "金", "土", "日"];
  const aliases = {
    "月": "月", "月曜": "月", "月曜日": "月", "mon": "月", "monday": "月",
    "火": "火", "火曜": "火", "火曜日": "火", "tue": "火", "tues": "火", "tuesday": "火",
    "水": "水", "水曜": "水", "水曜日": "水", "wed": "水", "wednesday": "水",
    "木": "木", "木曜": "木", "木曜日": "木", "thu": "木", "thur": "木", "thurs": "木", "thursday": "木",
    "金": "金", "金曜": "金", "金曜日": "金", "fri": "金", "friday": "金",
    "土": "土", "土曜": "土", "土曜日": "土", "sat": "土", "saturday": "土",
    "日": "日", "日曜": "日", "日曜日": "日", "sun": "日", "sunday": "日",
    "随時": "随時", "オンデマンド": "随時", "フルオンデマンド": "随時",
    "集中": "随時", "集中講義": "随時", "od": "随時", "ondemand": "随時", "online": "随時",
    "他": "随時", "その他": "随時", "other": "随時",
    "od他": "随時", "od・他": "随時", "od/他": "随時", "オンデマンド他": "随時",
  };

  const DAY_PATTERN =
    "月(?:曜日|曜)?|火(?:曜日|曜)?|水(?:曜日|曜)?|木(?:曜日|曜)?|金(?:曜日|曜)?|土(?:曜日|曜)?|日(?:曜日|曜)?|Monday|Mon|Tuesday|Tues?|Wednesday|Wed|Thursday|Thurs?|Friday|Fri|Saturday|Sat|Sunday|Sun";
  const newDayRx = new RegExp("^(" + DAY_PATTERN + ")$", "i");
  const slotRx = new RegExp(
    "^[\\[【(（]?\\s*(" + DAY_PATTERN + ")\\s*(?:[,、:：/・_\\-]|の)?\\s*(?:第\\s*)?([1-7])\\s*(?:時限|限|コマ)?\\s*[\\]】)）]?\\s*[:：,、\\t・\\-]*\\s*(.*)$",
    "i"
  );
  const reverseSlotRx = new RegExp(
    "^[\\[【(（]?\\s*([1-7])\\s*(?:時限|限|コマ)?\\s*(" + DAY_PATTERN + ")\\s*[\\]】)）]?\\s*[:：,、\\t・\\-]*\\s*(.*)$",
    "i"
  );

  function norm(s) {
    return String(s || "").normalize("NFKC").replace(/\u3000/g, " ").replace(/\u200b/g, "").trim();
  }
  function dayFrom(text) {
    return aliases[norm(text).replace(/[.。]/g, "").replace(/\s+/g, "").toLowerCase()];
  }
  function periodFrom(text) {
    const m = norm(text).match(/^(?:第\s*)?([1-7])\s*(?:時限|限|コマ|period)?$/i);
    return m ? Number(m[1]) : undefined;
  }
  function slotFrom(text) {
    const s = norm(text);
    const a = s.match(slotRx);
    const b = s.match(reverseSlotRx);
    if (a && !a[3].trim()) return { day: dayFrom(a[1]), period: Number(a[2]) };
    if (b && !b[3].trim()) return { day: dayFrom(b[2]), period: Number(b[1]) };
    if (dayFrom(s) === "随時") return { day: "随時", period: 0 };
    return undefined;
  }
  function validName(name) {
    return !!name && name !== "-" && name !== "—" && name !== "空き" && name !== "なし" && name !== "未登録";
  }
  function courseBits(value) {
    const s = norm(value).replace(/^[-•●]\s+/, "");
    const parts = s.split(/\s*(?:[|｜]|\s\/\s|\t)\s*/);
    const explicit = s.match(/^(.*?)\s*(?:担当教員|担当|教員)\s*[:：]\s*(.*)$/);
    if (explicit) return { name: explicit[1].trim(), teacher: explicit[2].trim() };
    return { name: (parts[0] || "").trim(), teacher: (parts[1] || "").trim() };
  }
  function parseDelimited(text, delimiter) {
    const rows = [];
    let row = [], field = "", quoted = false;
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (c === '"') {
        if (quoted && text[i + 1] === '"') { field += '"'; i++; }
        else if (quoted || field === "") { quoted = !quoted; }
        else field += c;
      } else if (c === delimiter && !quoted) {
        row.push(field.trim());
        field = "";
      } else if ((c === "\n" || c === "\r") && !quoted) {
        if (c === "\r" && text[i + 1] === "\n") i++;
        row.push(field.trim());
        if (row.some((x) => x !== "")) rows.push(row);
        row = [];
        field = "";
      } else {
        field += c;
      }
    }
    row.push(field.trim());
    if (row.some((x) => x !== "")) rows.push(row);
    return rows;
  }
  function makeCandidate(day, period, value, teacher) {
    const bits = courseBits(value);
    return { day, period, name: bits.name, teacher: teacher === undefined ? bits.teacher : norm(teacher) };
  }
  function dedupe(items) {
    const keys = new Set();
    return items.filter((i) => {
      const key = [i.day, i.period, i.name.replace(/\s/g, ""), i.teacher].join("|");
      if (!validName(i.name) || keys.has(key)) return false;
      keys.add(key);
      return true;
    }).slice(0, 100);
  }

  function parseText(raw, allowUnplaced) {
    if (allowUnplaced === undefined) allowUnplaced = true;
    const text = String(raw || "").replace(/^\ufeff/, "").replace(/\r\n/g, "\n");
    const result = [];
    if (!text.trim()) return { candidates: [], unplaced: 0, recognized: "" };

    const delimiter = text.includes("\t") ? "\t" : text.includes(",") ? "," : null;
    if (delimiter) {
      const rows = parseDelimited(text, delimiter);
      const header = rows[0] || [];
      const days = header.map(dayFrom);
      if (days.filter((d) => d && d !== "随時").length >= 2) {
        for (const row of rows.slice(1)) {
          const p = periodFrom(row[0] || "");
          if (!p) continue;
          for (let i = 0; i < row.length; i++) {
            const d = days[i];
            if (d && d !== "随時" && validName(norm(row[i] || ""))) result.push(makeCandidate(d, p, row[i]));
          }
        }
        if (result.length) return { candidates: dedupe(result), unplaced: 0, recognized: "時間割の表" };
      }
      const normalized = header.map((h) => norm(h).toLowerCase().replace(/\s/g, ""));
      const find = (regex) => normalized.findIndex((x) => regex.test(x));
      const di = find(/^(曜日|曜|day)$/);
      const pi = find(/^(時限|限|コマ|period|時刻)$/);
      const si = find(/^(曜日時限|曜日・時限|曜限|時間割|slot)$/);
      const ni = find(/^(授業名|科目名|科目|授業|講義名|course|class|title|name)$/);
      const ti = find(/^(教員名|教員|担当教員|担当|担当者|teacher|instructor)$/);
      if (ni >= 0 && (di >= 0 || si >= 0)) {
        for (const row of rows.slice(1)) {
          if (!row[ni]) continue;
          const combo = si >= 0 ? slotFrom(row[si] || "") : undefined;
          const d = (combo && combo.day) || (di >= 0 ? dayFrom(row[di] || "") : undefined);
          const p = (combo && combo.period) || (pi >= 0 ? periodFrom(row[pi] || "") : undefined);
          if (d && (p || d === "随時")) result.push(makeCandidate(d, p || 0, row[ni], ti >= 0 ? row[ti] : ""));
          else if (allowUnplaced) result.push(makeCandidate("随時", 0, row[ni], ti >= 0 ? row[ti] : ""));
        }
        if (result.length) {
          return {
            candidates: dedupe(result),
            unplaced: result.filter((c) => c.day === "随時").length,
            recognized: "ヘッダー付きリスト",
          };
        }
      }
      const positional = rows.filter((r) => r.length >= 3 && dayFrom(r[0]) && (periodFrom(r[1]) || dayFrom(r[0]) === "随時"));
      if (positional.length) {
        for (const r of positional) result.push(makeCandidate(dayFrom(r[0]), periodFrom(r[1]) || 0, r[2], r[3] || ""));
        return { candidates: dedupe(result), unplaced: 0, recognized: "曜日・時限・授業名のリスト" };
      }
      const combined = rows.filter((r) => r.length >= 2 && slotFrom(r[0]));
      if (combined.length) {
        for (const r of combined) {
          const s = slotFrom(r[0]);
          result.push(makeCandidate(s.day, s.period, r[1], r[2] || ""));
        }
        return { candidates: dedupe(result), unplaced: 0, recognized: "曜日時限・授業名のリスト" };
      }
    }

    let currentDay, pending, unplaced = 0;
    for (const rawLine of text.split("\n")) {
      const line = norm(rawLine);
      if (!line || /^[-=━─]+$/.test(line) || /^(時間割|授業一覧|履修科目一覧|科目一覧|曜日\s*時限\s*授業名.*)$/.test(line)) continue;
      if (newDayRx.test(line)) { currentDay = dayFrom(line); pending = undefined; continue; }
      const s = line.match(slotRx), r = line.match(reverseSlotRx);
      if (s || r) {
        const d = dayFrom(s ? s[1] : r[2]);
        const p = Number(s ? s[2] : r[1]);
        const title = (s ? s[3] : r[3]).trim();
        currentDay = d;
        if (title) { result.push(makeCandidate(d, p, title)); pending = undefined; }
        else pending = { day: d, period: p };
        continue;
      }
      const od = line.match(/^(?:フル)?オンデマンド(?:授業)?\s*[:：\-・|]?\s*(.+)$/) || line.match(/^(?:随時|集中(?:講義)?)\s*[:：\-・|]\s*(.+)$/);
      if (od) { result.push(makeCandidate("随時", 0, od[1])); continue; }
      const periodLine = line.match(/^(?:第\s*)?([1-7])\s*(?:時限|限|コマ)?\s*[:：\-・|,\t ]+\s*(.*)$/);
      if (periodLine && currentDay && currentDay !== "随時") {
        if (periodLine[2]) { result.push(makeCandidate(currentDay, Number(periodLine[1]), periodLine[2])); pending = undefined; }
        else pending = { day: currentDay, period: Number(periodLine[1]) };
        continue;
      }
      if (currentDay && currentDay !== "随時" && periodFrom(line)) { pending = { day: currentDay, period: periodFrom(line) }; continue; }
      if (pending) { result.push(makeCandidate(pending.day, pending.period, line)); pending = undefined; continue; }
      if (allowUnplaced && line.length >= 2 && !/^\d{4}年度/.test(line)) { result.push(makeCandidate("随時", 0, line)); unplaced++; }
    }
    return { candidates: dedupe(result), unplaced, recognized: result.length ? "テキスト" : "未検出" };
  }

  const cx = (b) => (b.x0 + b.x1) / 2;
  const cy = (b) => (b.y0 + b.y1) / 2;
  const median = (v) => { const a = [...v].sort((x, y) => x - y); return a.length ? a[Math.floor(a.length / 2)] : 0; };

  function detectLayout(ocr) {
    const header = ocr.words.filter((w) => cy(w) < ocr.height * 0.48 && dayFrom(w.text) && dayFrom(w.text) !== "随時");
    const groups = [];
    const yTol = Math.max(12, ocr.height * 0.017);
    for (const w of header.sort((a, b) => cy(a) - cy(b))) {
      const g = groups.find((x) => Math.abs(cy(x[0]) - cy(w)) < yTol);
      if (g) g.push(w);
      else groups.push([w]);
    }
    const headerGroups = groups
      .map((g) => {
        const seen = new Set();
        const items = g.sort((a, b) => cx(a) - cx(b)).filter((w) => {
          const d = dayFrom(w.text);
          if (seen.has(d)) return false;
          seen.add(d);
          return true;
        });
        const days = items.map((w) => DAYS.indexOf(dayFrom(w.text)));
        return {
          items,
          days,
          good:
            days.every((d, i) => i === 0 || d > days[i - 1]) &&
            (days.length >= 3 || (days.length === 2 && days[0] <= 1 && cy(items[0]) < ocr.height * 0.28)),
        };
      })
      .filter((g) => g.good)
      .sort((a, b) => b.items.length - a.items.length || cy(a.items[0]) - cy(b.items[0]));

    const g = headerGroups[0];
    if (!g) return null;
    const steps = [];
    for (let i = 1; i < g.items.length; i++) steps.push((cx(g.items[i]) - cx(g.items[i - 1])) / (g.days[i] - g.days[i - 1]));
    const xStep = median(steps);
    if (!xStep || xStep < ocr.width * 0.06 || xStep > ocr.width * 0.35) return null;

    let minDay = g.days[0], maxDay = g.days[g.days.length - 1];
    let xCenter = median(g.items.map((w, i) => cx(w) - (g.days[i] - minDay) * xStep));
    if (minDay > 0 && xCenter - xStep * (minDay + 0.5) >= 0) {
      xCenter -= xStep * minDay;
      minDay = 0;
    }
    const yHeader = median(g.items.map(cy));
    const left = Math.max(0, xCenter - xStep * 0.5);
    const fit = Math.floor((ocr.width - left) / xStep + 0.12);

    // Check if the column immediately to the right of 土 (or the last detected day) is 「他」(オンデマンド・随時)
    const nextColIndex = maxDay + 1;
    const expectedOtherX = xCenter + (nextColIndex - minDay) * xStep;
    const hasOtherHeader = ocr.words.some(
      (w) =>
        Math.abs(cy(w) - yHeader) < yTol * 1.4 &&
        Math.abs(cx(w) - expectedOtherX) < xStep * 0.45 &&
        dayFrom(w.text) === "随時"
    );

    let layoutDays;
    if (hasOtherHeader) {
      layoutDays = DAYS.slice(minDay, maxDay + 1).concat(["随時"]);
    } else {
      if (fit >= 5 && fit <= 7 && left < ocr.width * 0.3) {
        maxDay = Math.max(maxDay, Math.min(6, minDay + fit - 1));
      }
      layoutDays = DAYS.slice(minDay, maxDay + 1);
    }
    const right = Math.min(ocr.width, xCenter + (layoutDays.length - 0.5) * xStep);
    const markers = ocr.words.filter((w) => cx(w) < left + Math.min(14, xStep * 0.12) && cy(w) > yHeader + yTol && periodFrom(w.text));
    const seenPeriods = new Set();
    const aligned = markers
      .sort((a, b) => (b.y1 - b.y0) - (a.y1 - a.y0) || cx(a) - cx(b))
      .filter((w) => {
        const p = periodFrom(w.text);
        if (seenPeriods.has(p)) return false;
        seenPeriods.add(p);
        return true;
      })
      .sort((a, b) => periodFrom(a.text) - periodFrom(b.text));
    if (aligned.length < (g.items.length === 2 ? 3 : 2)) return null;

    const slopes = [];
    for (let i = 1; i < aligned.length; i++) {
      const dy = (cy(aligned[i]) - cy(aligned[i - 1])) / (periodFrom(aligned[i].text) - periodFrom(aligned[i - 1].text));
      if (dy > ocr.height * 0.045 && dy < ocr.height * 0.35) slopes.push(dy);
    }
    const yStep = median(slopes);
    if (!yStep) return null;
    const startPeriod = periodFrom(aligned[0].text), endPeriod = periodFrom(aligned[aligned.length - 1].text);
    const yCenter = median(aligned.map((w) => cy(w) - (periodFrom(w.text) - startPeriod) * yStep));
    const top = Math.max(yHeader + yTol, yCenter - yStep * 0.5);
    const bottom = Math.min(ocr.height, yCenter + (endPeriod - startPeriod + 0.5) * yStep);
    if (bottom - top < yStep * 0.7 * (endPeriod - startPeriod + 1)) return null;
    return { left, right, top, bottom, days: layoutDays, startPeriod, endPeriod };
  }

  function joinWords(words) {
    const list = [...words].sort((a, b) => a.x0 - b.x0);
    let output = "";
    for (const w of list) {
      const t = norm(w.text);
      if (!t) continue;
      const last = output.slice(-1);
      if (output && /[a-zA-Z0-9]/.test(last) && /^[a-zA-Z0-9]/.test(t)) output += " ";
      output += t;
    }
    return output.replace(/[\s]+/g, " ").trim();
  }

  const isRoomLine = (s) => {
    const t = norm(s);
    if (!t) return false;
    return (
      /^(?:教室|場所|校舎|号館|単位|科目コード|Room)\s*[:：]/i.test(t) ||
      /^\d{1,3}号(?:館)?/.test(t) ||
      /^館\s*[-−ー–]\s*\d/.test(t) ||
      /^(?:\d{2}\s*[:：]\s*)?\d{1,3}[A-Za-z]?\s*[-−ー–]\s*(?:[A-Za-z]{0,2}\d{1,4}|\d{1,2}F)(?:[\s/／(（教室号館\-−ー–]|$)/i.test(t) ||
      /^[（(]?(?:演習室|教室|講義室|実験室|教育実|講堂|地下|別館|号館|コンピュータ|AV教室|PC室)/.test(t) ||
      /^\d{1,2}\s*[（(](?:演習室|教育実|講義室|実験室)/.test(t) ||
      /^(?:東伏見|上井草|戸山|所沢)(?:スポーツ|体育|アリーナ|グラウンド)/.test(t) ||
      /^(?:スポーツホール|体育館|アリーナ|グラウンド|プール|道場|武道場)/.test(t)
    );
  };

  const isNoise = (s) =>
    !s ||
    /^[\s\d:：.\-ー–/|｜\[\]()（）~〜～▼▲▽△+＋]+$/.test(s) ||
    /^(?:[1-7](?:限|時限)|空き|空欄|未登録|授業なし|ホーム|シラバス|ニュース|サークル|学割|マイペ.*|時間割|課題|予定|最新情報|サークル応援枠|Google|AD|Ad|PR|広告)$/i.test(s) ||
    isRoomLine(s) ||
    !!dayFrom(s);

  function joinTitleLines(lines) {
    let out = "";
    for (const part of lines) {
      const s = norm(part);
      if (!s) continue;
      if (!out) { out = s; continue; }
      const last = out.slice(-1);
      const first = s[0];
      // Join ASCII words cleanly (avoid splitting a wrapped English word like "Semina" + "r", add space before new capitalized word)
      if (/[a-zA-Z0-9)]/.test(last) && /^[A-Z(]/.test(first)) out += " " + s;
      else out += s;
    }
    return out.replace(/\s+/g, " ").replace(/\s+0$/, "").trim();
  }

  function rgbToHex(r, g, b) {
    const h = (n) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, "0");
    return "#" + h(r) + h(g) + h(b);
  }

  function sampleCellColor(ocr, x0, y0, x1, y1) {
    if (!ocr || !ocr.pixels || !ocr.pixelWidth || !ocr.pixelHeight || !ocr.width || !ocr.height) return "";
    const sx = ocr.pixelWidth / ocr.width;
    const sy = ocr.pixelHeight / ocr.height;
    const px0 = Math.max(0, Math.floor((x0 + (x1 - x0) * 0.12) * sx));
    const px1 = Math.min(ocr.pixelWidth - 1, Math.ceil((x1 - (x1 - x0) * 0.12) * sx));
    const py0 = Math.max(0, Math.floor((y0 + (y1 - y0) * 0.10) * sy));
    // Focus on upper 65% of the cell to avoid white classroom boxes at the bottom
    const py1 = Math.min(ocr.pixelHeight - 1, Math.ceil((y0 + (y1 - y0) * 0.68) * sy));
    if (px1 <= px0 || py1 <= py0) return "";

    const data = ocr.pixels;
    const pw = ocr.pixelWidth;
    const stepX = Math.max(1, Math.floor((px1 - px0) / 14));
    const stepY = Math.max(1, Math.floor((py1 - py0) / 14));
    const colored = [];
    const lightNeutral = [];

    for (let y = py0; y <= py1; y += stepY) {
      for (let x = px0; x <= px1; x += stepX) {
        const idx = (y * pw + x) * 4;
        const r = data[idx], g = data[idx + 1], b = data[idx + 2];
        const max = Math.max(r, g, b), min = Math.min(r, g, b);
        const lum = 0.299 * r + 0.587 * g + 0.114 * b;
        const sat = max - min;
        // Skip dark text & dark-mode empty background
        if (lum < 75) continue;
        // Skip pure white card borders / classroom boxes
        if (lum > 246 && sat < 10) continue;
        if (sat >= 16) colored.push([r, g, b]);
        else if (lum >= 165 && lum <= 242) lightNeutral.push([r, g, b]);
      }
    }

    const pool = colored.length >= 6 ? colored : lightNeutral;
    if (!pool.length) return "";
    let r = median(pool.map((p) => p[0]));
    let g = median(pool.map((p) => p[1]));
    let b = median(pool.map((p) => p[2]));

    // Ensure dark text remains readable if a deep color was sampled
    const lum = 0.299 * r + 0.587 * g + 0.114 * b;
    if (lum < 155) {
      const mix = (175 - lum) / (255 - lum);
      r = r + (255 - r) * mix;
      g = g + (255 - g) * mix;
      b = b + (255 - b) * mix;
    }
    return rgbToHex(r, g, b);
  }

  function candidatesFromGrid(ocr, layout) {
    const rows = layout.endPeriod - layout.startPeriod + 1, cols = layout.days.length;
    if (rows < 1 || cols < 1 || layout.right <= layout.left || layout.bottom <= layout.top) return [];
    const cellWidth = (layout.right - layout.left) / cols, cellHeight = (layout.bottom - layout.top) / rows;
    const buckets = Array.from({ length: rows }, () => Array.from({ length: cols }, () => []));
    for (const w of ocr.words) {
      const x = cx(w), y = cy(w);
      if (x < layout.left || x >= layout.right || y < layout.top || y >= layout.bottom) continue;
      const col = Math.min(cols - 1, Math.floor((x - layout.left) / cellWidth));
      const row = Math.min(rows - 1, Math.floor((y - layout.top) / cellHeight));
      buckets[row][col].push(w);
    }
    const candidates = [];
    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < cols; col++) {
        const words = buckets[row][col];
        if (!words.length) continue;
        const lines = [];
        const typicalHeight = median(words.map((w) => w.y1 - w.y0)) || 12;
        for (const w of words.sort((a, b) => cy(a) - cy(b) || a.x0 - b.x0)) {
          const found = lines.find(
            (l) => Math.abs(cy(l[0]) - cy(w)) < typicalHeight * 0.6 || (l[0].line === w.line && Math.abs(cy(l[0]) - cy(w)) < typicalHeight * 0.9)
          );
          if (found) found.push(w);
          else lines.push([w]);
        }
        const raw = lines.map(joinWords).filter(Boolean);
        let teacher = (raw.find((s) => /^(担当教員|担当|教員)\s*[:：]/.test(s)) || "").replace(/^(担当教員|担当|教員)\s*[:：]\s*/, "");

        // Collect wrapped title lines from top until a room/footer/teacher line appears
        const titleLines = [];
        for (const line of raw) {
          if (/^(担当教員|担当|教員)\s*[:：]/.test(line)) break;
          if (isRoomLine(line)) break;
          if (isNoise(line)) continue;
          if (/先生$|教授$/.test(line) && titleLines.length > 0) {
            if (!teacher) teacher = line;
            break;
          }
          titleLines.push(line);
        }
        if (!titleLines.length) continue;

        let name = joinTitleLines(titleLines);
        const explicit = courseBits(name);
        name = explicit.name;
        teacher = teacher || explicit.teacher;
        if (name.length < 2) continue;

        const day = layout.days[col];
        const period = day === "随時" ? 0 : layout.startPeriod + row;
        const cLeft = layout.left + col * cellWidth;
        const cTop = layout.top + row * cellHeight;
        const color = sampleCellColor(ocr, cLeft, cTop, cLeft + cellWidth, cTop + cellHeight);
        candidates.push({ day, period, name: name.slice(0, 240), teacher, color, raw: raw.join("\n") });
      }
    }

    // Also detect below-grid 「オンデマンド」 heading OR left-margin 「OD」 row (WasedaTime-style apps)
    const odHeading = ocr.words
      .filter(
        (w) =>
          cy(w) >= layout.bottom - cellHeight * 0.15 &&
          cy(w) <= layout.bottom + cellHeight * 1.25 &&
          /^(?:(?:フル)?オンデマンド(?:授業)?|随時|集中講義|OD|OD他)$/i.test(norm(w.text).replace(/\s+/g, ""))
      )
      .sort((a, b) => cy(a) - cy(b))[0];

    if (odHeading) {
      const isLeftRowLabel =
        cx(odHeading) < layout.left + cellWidth * 0.15 &&
        /^(?:OD|OD他|随時|他)$/i.test(norm(odHeading.text).replace(/\s+/g, ""));
      const bandTop = isLeftRowLabel ? Math.max(layout.bottom - 4, cy(odHeading) - cellHeight * 0.52) : odHeading.y1;
      let bandBottom = Math.min(
        ocr.height,
        isLeftRowLabel ? cy(odHeading) + cellHeight * 0.52 : bandTop + cellHeight * 0.65
      );
      // Stop above any footer/banner headings if detected
      const stopper = ocr.words
        .filter(
          (w) =>
            cy(w) > bandTop + 10 &&
            /^(?:最新情報|サークル応援枠|登録単位数|時間割|課題|予定|ホーム|シラバス|スケジュール)$/.test(norm(w.text))
        )
        .sort((a, b) => cy(a) - cy(b))[0];
      if (stopper) bandBottom = Math.min(bandBottom, stopper.y0 - 4);

      const odCols = Array.from({ length: cols }, () => []);
      for (const w of ocr.words) {
        const x = cx(w), y = cy(w);
        if (y <= bandTop || y >= bandBottom) continue;
        if (x < layout.left - cellWidth * 0.5 || x >= layout.right + cellWidth * 0.25) continue;
        const col = Math.max(0, Math.min(cols - 1, Math.floor((x - layout.left) / cellWidth)));
        odCols[col].push(w);
      }
      for (let col = 0; col < cols; col++) {
        const words = odCols[col];
        if (!words.length) continue;
        const lines = [];
        const typicalHeight = median(words.map((w) => w.y1 - w.y0)) || 12;
        for (const w of words.sort((a, b) => cy(a) - cy(b) || a.x0 - b.x0)) {
          const found = lines.find(
            (l) => Math.abs(cy(l[0]) - cy(w)) < typicalHeight * 0.6 || (l[0].line === w.line && Math.abs(cy(l[0]) - cy(w)) < typicalHeight * 0.9)
          );
          if (found) found.push(w);
          else lines.push([w]);
        }
        const raw = lines.map(joinWords).filter(Boolean);
        const titleLines = [];
        for (const line of raw) {
          if (isRoomLine(line)) break;
          if (isNoise(line)) continue;
          titleLines.push(line);
        }
        if (!titleLines.length) continue;
        const name = joinTitleLines(titleLines);
        if (name.length < 2) continue;
        const cLeft = layout.left + col * cellWidth;
        const color = sampleCellColor(ocr, cLeft, bandTop, cLeft + cellWidth, bandBottom);
        candidates.push({ day: "随時", period: 0, name: name.slice(0, 240), teacher: "", color, raw: raw.join("\n") });
      }
    }

    return dedupe(candidates);
  }

  let tessLoading = null;
  function loadTesseract() {
    if (global.Tesseract) return Promise.resolve(global.Tesseract);
    if (tessLoading) return tessLoading;
    tessLoading = new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = new URL("./ocr/tesseract.min.js", global.location.href).href;
      script.onload = () => (global.Tesseract ? resolve(global.Tesseract) : reject(new Error("OCRエンジンを読み込めませんでした。")));
      script.onerror = () => { script.remove(); reject(new Error("OCRエンジンを読み込めませんでした。")); };
      document.head.appendChild(script);
    }).catch((e) => { tessLoading = null; throw e; });
    return tessLoading;
  }

  function loadImage(src) {
    return new Promise((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error("画像を開けません。PNGまたはJPEGでお試しください。"));
      image.src = src;
    });
  }

  async function recognizeImage(src, progress, signal) {
    const image = await loadImage(src);
    if (signal && signal.aborted) throw new Error("中断しました。");
    const mobile = global.matchMedia("(max-width: 690px)").matches;
    const scale = Math.min(
      3,
      Math.max(1, (mobile ? 1600 : 1800) / image.naturalWidth),
      (mobile ? 2400 : 3000) / Math.max(image.naturalWidth, image.naturalHeight)
    );
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
    const context = canvas.getContext("2d");
    if (!context) throw new Error("画像の処理に失敗しました。");
    context.fillStyle = "#fff";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, 0, 0, canvas.width, canvas.height);

    const tess = await loadTesseract();
    const base = new URL("./ocr/", global.location.href).href.replace(/\/$/, "");
    let worker;
    let rejectAbort = () => {};
    const abortPromise = new Promise((_, reject) => { rejectAbort = reject; });
    let timeout;
    let timedOut = false;
    const cancel = () => {
      rejectAbort(new Error("中断しました。"));
      if (worker) void worker.terminate().catch(() => {});
    };
    if (signal) signal.addEventListener("abort", cancel, { once: true });

    try {
      const work = (async () => {
        if (signal && signal.aborted) throw new Error("中断しました。");
        worker = await tess.createWorker(["jpn", "eng"], 1, {
          workerPath: base + "/worker.min.js",
          corePath: base + "/tesseract-core-lstm.js",
          langPath: base + "/lang",
          workerBlobURL: false,
          logger: progress,
          errorHandler: (err) => rejectAbort(new Error(String(err))),
        });
        if ((signal && signal.aborted) || timedOut) {
          await worker.terminate();
          throw new Error("中断しました。");
        }
        await worker.setParameters({ tessedit_pageseg_mode: "11", preserve_interword_spaces: "1", user_defined_dpi: "300" });
        const { data } = await worker.recognize(canvas, {}, { text: true, blocks: true });
        const words = [];
        let lineIndex = 0;
        for (const block of data.blocks || []) {
          for (const p of block.paragraphs || []) {
            for (const line of p.lines || []) {
              const thisLine = lineIndex++;
              for (const w of line.words || []) {
                const b = w.bbox;
                if (!b || !w.text || !w.text.trim()) continue;
                words.push({ text: w.text, x0: b.x0, y0: b.y0, x1: b.x1, y1: b.y1, line: thisLine, confidence: Number(w.confidence) || 0 });
              }
            }
          }
        }
        const sampleScale = Math.min(1, 480 / Math.max(canvas.width, canvas.height));
        const pw = Math.max(1, Math.round(canvas.width * sampleScale));
        const ph = Math.max(1, Math.round(canvas.height * sampleScale));
        const sc = document.createElement("canvas");
        sc.width = pw;
        sc.height = ph;
        const sctx = sc.getContext("2d");
        let pixels = null;
        if (sctx) {
          sctx.drawImage(canvas, 0, 0, pw, ph);
          try { pixels = sctx.getImageData(0, 0, pw, ph).data; } catch (_) {}
        }
        return { text: data.text || "", words, width: canvas.width, height: canvas.height, pixels, pixelWidth: pw, pixelHeight: ph };
      })();
      const timer = new Promise((_, reject) => {
        timeout = setTimeout(() => {
          timedOut = true;
          reject(new Error("画像の読み取りに時間がかかりすぎています。画像を小さくするか、テキストから取り込んでください。"));
        }, 180000);
      });
      return await Promise.race([work, abortPromise, timer]);
    } finally {
      if (signal) signal.removeEventListener("abort", cancel);
      if (timeout) clearTimeout(timeout);
      if (worker) await worker.terminate().catch(() => {});
    }
  }

  global.KeikenImporter = {
    parseText,
    detectLayout,
    candidatesFromGrid,
    recognizeImage,
  };
})(window);
