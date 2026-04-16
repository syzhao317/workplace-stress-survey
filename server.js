const http = require("http");
const fs = require("fs");
const path = require("path");
const { URL } = require("url");

const PORT = process.env.PORT || 8080;
const ROOT_DIR = __dirname;
const DATA_DIR = process.env.DATA_DIR ? path.resolve(process.env.DATA_DIR) : path.join(ROOT_DIR, "data");
const SUBMISSIONS_FILE = path.join(DATA_DIR, "submissions.json");

const BASIC_FIELD_FALLBACK_IDS = {
  "性别": 1,
  "年龄": 2,
  "婚姻状况": 3,
  "工龄": 4,
  "司龄": 5,
  "目前岗位": 6,
  "用工形式": 7
};

const BASIC_FIELD_LABELS = ["性别", "年龄", "婚姻状况", "工龄", "司龄", "目前岗位", "用工形式"];
const SECOND_DIMENSION_LABELS = ["敌对", "焦虑", "精神病性", "偏执", "强迫症状", "人际关系敏感", "抑郁"];
const THIRD_DIMENSION_LABELS = [
  "压力感知",
  "职业倦怠 · 情绪耗竭",
  "职业倦怠 · 去人格化",
  "职业倦怠 · 低效能感",
  "责任压力",
  "角色冲突",
  "工作与生活冲突",
  "工作量",
  "工作内容",
  "工作能力",
  "职业发展",
  "直线经理",
  "职场人际",
  "工作氛围",
  "工作环境",
  "家庭因素",
  "经济压力"
];
const CLOSING_QUESTION_LABELS = ["整体压力评分", "导致压力的主要原因", "实名支持意愿"];

const MANAGEMENT_EXPORT_HEADERS = [
  "提交ID",
  "提交时间",
  "接收时间",
  "访问页面",
  "岗位/部门（近似）",
  "用工形式",
  "整体压力评分",
  "一致性识别分",
  "是否 fakeScore > 4",
  "偏离常模维度数量",
  "Top1 压力源",
  "Top1 压力源得分",
  "Top2 压力源",
  "Top2 压力源得分",
  "Top3 压力源",
  "Top3 压力源得分",
  "实名支持意愿",
  "开放题原文"
];

const EXPORT_HEADERS = MANAGEMENT_EXPORT_HEADERS.concat(
  BASIC_FIELD_LABELS.map(label => `第一部分-${label}`),
  SECOND_DIMENSION_LABELS.map(label => `第二部分-${label}`),
  THIRD_DIMENSION_LABELS.map(label => `第三部分-${label}`),
  CLOSING_QUESTION_LABELS.map(label => `结尾题-${label}`)
);

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".pdf": "application/pdf",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".ico": "image/x-icon",
  ".txt": "text/plain; charset=utf-8"
};

ensureDataStore();

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, `http://${req.headers.host || "localhost"}`);

    if (url.pathname === "/api/health" && req.method === "GET") {
      return sendJson(res, 200, { ok: true, now: new Date().toISOString() });
    }

    if (url.pathname === "/api/submissions" && req.method === "GET") {
      const submissions = getDerivedSubmissions();
      return sendJson(res, 200, { ok: true, total: submissions.length, submissions });
    }

    if ((url.pathname === "/api/submissions/export" || url.pathname === "/api/submissions/export.xls") && req.method === "GET") {
      const submissions = getDerivedSubmissions();
      return sendExcel(res, submissions);
    }

    if (url.pathname === "/api/submissions" && req.method === "POST") {
      const payload = await readJsonBody(req);
      if (!payload || typeof payload !== "object") {
        return sendJson(res, 400, { ok: false, error: "请求体必须是 JSON 对象。" });
      }
      if (!payload.submissionId) {
        return sendJson(res, 400, { ok: false, error: "缺少 submissionId。" });
      }

      const submissions = readSubmissions();
      const existingIndex = submissions.findIndex(item => item.submissionId === payload.submissionId);
      const normalized = {
        ...payload,
        receivedAt: new Date().toISOString(),
        remoteAddress: req.socket.remoteAddress || ""
      };

      if (existingIndex >= 0) submissions[existingIndex] = normalized;
      else submissions.unshift(normalized);

      writeSubmissions(submissions);
      return sendJson(res, 200, { ok: true, submissionId: payload.submissionId });
    }

    return serveStatic(url.pathname, res);
  } catch (error) {
    console.error(error);
    sendJson(res, 500, { ok: false, error: "服务器内部错误。" });
  }
});

server.listen(PORT, () => {
  console.log(`Work stress backend running at http://localhost:${PORT}`);
});

function getDerivedSubmissions() {
  return readSubmissions()
    .sort((a, b) => {
      const left = Date.parse(b.receivedAt || b.submittedAt || 0);
      const right = Date.parse(a.receivedAt || a.submittedAt || 0);
      return left - right;
    })
    .map(deriveSubmission);
}

function deriveSubmission(item) {
  const overallPressure = toFiniteNumber(
    firstDefined(
      pickValue(item, ["closingQuestions", "整体压力评分"]),
      pickValue(item, ["report", "overallPressure"]),
      readRawAnswer(item, 140)
    )
  );
  const fakeScore = toFiniteNumber(firstDefined(pickValue(item, ["report", "fakeScore"]), ""));
  const supportIntent = firstDefined(
    pickValue(item, ["report", "supportText"]),
    pickValue(item, ["closingQuestions", "实名支持意愿"]),
    readRawAnswer(item, 142),
    "未填写"
  );
  const openAnswer = firstDefined(
    pickValue(item, ["closingQuestions", "导致压力的主要原因"]),
    readRawAnswer(item, 141),
    ""
  );
  const topStressors = buildTopStressors(item);
  const urgentAlert = String(firstDefined(pickValue(item, ["report", "urgentAlert"]), "")).trim();
  const psychOutlierCount = toFiniteNumber(
    firstDefined(
      pickValue(item, ["report", "psychOutlierCount"]),
      Array.isArray(item.report?.psychOutliers) ? item.report.psychOutliers.length : ""
    )
  );

  return {
    ...item,
    departmentProxy: firstDefined(
      pickValue(item, ["firstPartAnswers", "目前岗位"]),
      pickValue(item, ["profile", "jobTitle"]),
      readRawAnswer(item, 6),
      "未填写"
    ),
    employmentTypeDisplay: firstDefined(
      pickValue(item, ["firstPartAnswers", "用工形式"]),
      pickValue(item, ["profile", "employmentType"]),
      readRawAnswer(item, 7),
      "未填写"
    ),
    overallPressure: overallPressure === "" ? "" : Number(overallPressure),
    fakeScore: fakeScore === "" ? "" : Number(fakeScore),
    fakeScoreExceeded: fakeScore !== "" ? Number(fakeScore) > 4 : false,
    psychOutlierCount: psychOutlierCount === "" ? 0 : Number(psychOutlierCount),
    supportIntent,
    openAnswer,
    urgentAlert,
    hasUrgentAlert: Boolean(urgentAlert),
    topStressors,
    topStressor: topStressors[0] || { name: "未生成", score: "" }
  };
}

function buildTopStressors(item) {
  const reportTopSources = Array.isArray(item.report?.topSources) ? item.report.topSources : [];
  if (reportTopSources.length) {
    return reportTopSources
      .slice(0, 3)
      .map(entry => ({ name: entry?.name || "未生成", score: toFiniteNumber(entry?.score) }));
  }

  const sourceResults = Array.isArray(item.report?.sourceResults) ? item.report.sourceResults : [];
  return sourceResults
    .slice()
    .sort((a, b) => toSortableNumber(b?.score) - toSortableNumber(a?.score))
    .slice(0, 3)
    .map(entry => ({ name: entry?.name || "未生成", score: toFiniteNumber(entry?.score) }));
}

function ensureDataStore() {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  if (!fs.existsSync(SUBMISSIONS_FILE)) fs.writeFileSync(SUBMISSIONS_FILE, "[]", "utf8");
}

function readSubmissions() {
  ensureDataStore();
  try {
    const raw = fs.readFileSync(SUBMISSIONS_FILE, "utf8");
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeSubmissions(submissions) {
  ensureDataStore();
  fs.writeFileSync(SUBMISSIONS_FILE, JSON.stringify(submissions, null, 2), "utf8");
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let raw = "";
    req.setEncoding("utf8");
    req.on("data", chunk => {
      raw += chunk;
      if (raw.length > 5 * 1024 * 1024) {
        reject(new Error("请求体过大。"));
        req.destroy();
      }
    });
    req.on("end", () => {
      try {
        resolve(raw ? JSON.parse(raw) : null);
      } catch (error) {
        reject(error);
      }
    });
    req.on("error", reject);
  });
}

function serveStatic(pathname, res) {
  const safePath = pathname === "/" ? "/index.html" : decodeURIComponent(pathname);
  const resolvedPath = path.normalize(path.join(ROOT_DIR, safePath));

  if (!resolvedPath.startsWith(ROOT_DIR)) {
    return sendText(res, 403, "Forbidden");
  }

  fs.stat(resolvedPath, (error, stats) => {
    if (error || !stats.isFile()) {
      return sendText(res, 404, "Not Found");
    }

    const ext = path.extname(resolvedPath).toLowerCase();
    res.writeHead(200, { "Content-Type": MIME_TYPES[ext] || "application/octet-stream" });
    fs.createReadStream(resolvedPath).pipe(res);
  });
}

function sendJson(res, statusCode, data) {
  res.writeHead(statusCode, { "Content-Type": MIME_TYPES[".json"] });
  res.end(JSON.stringify(data));
}

function sendText(res, statusCode, text) {
  res.writeHead(statusCode, { "Content-Type": MIME_TYPES[".txt"] });
  res.end(text);
}

function sendExcel(res, submissions) {
  const rows = buildExportRows(submissions);
  const tableRows = [
    `<tr>${EXPORT_HEADERS.map(header => `<th>${escapeHtml(header)}</th>`).join("")}</tr>`,
    ...rows.map(row => `<tr>${EXPORT_HEADERS.map(header => `<td>${escapeHtml(row[header] ?? "")}</td>`).join("")}</tr>`)
  ].join("");
  const html = `<!DOCTYPE html><html><head><meta charset="UTF-8"></head><body><table border="1">${tableRows}</table></body></html>`;
  const filename = `职场压力测评数据_${formatFileTimestamp(new Date())}.xls`;
  res.writeHead(200, {
    "Content-Type": "application/vnd.ms-excel; charset=utf-8",
    "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(filename)}`
  });
  res.end("\uFEFF" + html);
}

function buildExportRows(submissions) {
  return submissions.map(item => {
    const row = {
      "提交ID": item.submissionId || "",
      "提交时间": item.submittedAt || "",
      "接收时间": item.receivedAt || "",
      "访问页面": item.page || "",
      "岗位/部门（近似）": item.departmentProxy || "未填写",
      "用工形式": item.employmentTypeDisplay || "未填写",
      "整体压力评分": item.overallPressure === "" ? "" : item.overallPressure,
      "一致性识别分": item.fakeScore === "" ? "" : item.fakeScore,
      "是否 fakeScore > 4": item.fakeScoreExceeded ? "是" : "否",
      "偏离常模维度数量": item.psychOutlierCount ?? 0,
      "Top1 压力源": item.topStressors[0]?.name || "",
      "Top1 压力源得分": item.topStressors[0]?.score ?? "",
      "Top2 压力源": item.topStressors[1]?.name || "",
      "Top2 压力源得分": item.topStressors[1]?.score ?? "",
      "Top3 压力源": item.topStressors[2]?.name || "",
      "Top3 压力源得分": item.topStressors[2]?.score ?? "",
      "实名支持意愿": item.supportIntent || "未填写",
      "开放题原文": item.openAnswer || ""
    };

    BASIC_FIELD_LABELS.forEach(label => {
      row[`第一部分-${label}`] = firstDefined(
        pickValue(item, ["firstPartAnswers", label]),
        readRawAnswer(item, BASIC_FIELD_FALLBACK_IDS[label]),
        ""
      );
    });

    SECOND_DIMENSION_LABELS.forEach(label => {
      row[`第二部分-${label}`] = firstDefined(
        pickValue(item, ["secondPartScores", label]),
        findScoreByName(item.report?.psychResults, label),
        ""
      );
    });

    THIRD_DIMENSION_LABELS.forEach(label => {
      row[`第三部分-${label}`] = firstDefined(
        pickValue(item, ["thirdPartScores", label]),
        findScoreByName(item.report?.thirdDimensionResults, label),
        ""
      );
    });

    CLOSING_QUESTION_LABELS.forEach(label => {
      const fallbackValue = label === "导致压力的主要原因"
        ? item.openAnswer
        : label === "实名支持意愿"
          ? item.supportIntent
          : item.overallPressure;
      row[`结尾题-${label}`] = firstDefined(
        pickValue(item, ["closingQuestions", label]),
        fallbackValue,
        ""
      );
    });

    return row;
  });
}

function pickValue(source, pathParts) {
  return pathParts.reduce((current, key) => (current && current[key] !== undefined ? current[key] : ""), source);
}

function findScoreByName(list, name) {
  const found = Array.isArray(list) ? list.find(item => item.name === name) : null;
  return found ? found.score : "";
}

function firstDefined(...values) {
  for (const value of values) {
    if (value !== undefined && value !== null && value !== "") return value;
  }
  return values.length ? values[values.length - 1] : "";
}

function readRawAnswer(item, questionId) {
  const raw = item?.answers?.[String(questionId)] ?? item?.answers?.[questionId];
  if (raw === undefined || raw === null) return "";
  if (typeof raw === "object") {
    return raw.value === "其他" ? `其他：${raw.extra || ""}` : raw.value || "";
  }
  return raw;
}

function toFiniteNumber(value) {
  const numeric = Number(value);
  return Number.isFinite(numeric) ? numeric : "";
}

function toSortableNumber(value) {
  const numeric = Number(value);
  return Number.isFinite(numeric) ? numeric : -Infinity;
}

function formatFileTimestamp(date) {
  return `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}_${pad(date.getHours())}${pad(date.getMinutes())}${pad(date.getSeconds())}`;
}

function pad(value) {
  return String(value).padStart(2, "0");
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}
