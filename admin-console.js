const ADMIN_PAGE_MODE = document.body.dataset.adminPage || "overview";
const SOURCE_DIMENSION_ORDER = [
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
const THIRD_DIMENSION_ORDER = [
  "压力感知",
  "职业倦怠 · 情绪耗竭",
  "职业倦怠 · 去人格化",
  "职业倦怠 · 低效能感",
  ...SOURCE_DIMENSION_ORDER,
  "作答一致性识别"
];
const QUESTION_META_MAP = buildQuestionMetaMap(window.SURVEY_DATA?.sections || []);

const state = {
  submissions: [],
  filtered: [],
  selectedId: "",
  filters: {
    keyword: "",
    department: "",
    employment: "",
    support: "",
    fake: "",
    dateFrom: "",
    dateTo: ""
  }
};

const refreshBtn = document.getElementById("refreshBtn");
const summaryRoot = document.getElementById("summaryRoot");
const distributionRoot = document.getElementById("distributionRoot");
const filterRoot = document.getElementById("filterRoot");
const detailStatsRoot = document.getElementById("detailStatsRoot");
const recordListRoot = document.getElementById("recordListRoot");
const detailRoot = document.getElementById("detailRoot");
const detailHint = document.getElementById("detailHint");
const recordCountText = document.getElementById("recordCountText");

refreshBtn?.addEventListener("click", loadSubmissions);
filterRoot?.addEventListener("input", onFilterChange);
filterRoot?.addEventListener("change", onFilterChange);
recordListRoot?.addEventListener("click", event => {
  const card = event.target.closest("[data-submission-id]");
  if (!card) return;
  state.selectedId = card.dataset.submissionId;
  renderRecordList();
  renderDetail();
});

loadSubmissions();

async function loadSubmissions() {
  if (detailRoot) {
    detailRoot.className = "admin-detail-empty";
    detailRoot.textContent = "正在加载数据...";
  }

  try {
    const response = await fetch("/api/submissions");
    if (!response.ok) throw new Error("加载失败");
    const data = await response.json();
    state.submissions = Array.isArray(data.submissions) ? data.submissions : [];
    if (ADMIN_PAGE_MODE === "detail") {
      applyFilters();
    } else {
      state.filtered = state.submissions.slice();
      renderOverview();
    }
  } catch (error) {
    console.error(error);
    if (summaryRoot) summaryRoot.innerHTML = "";
    if (distributionRoot) distributionRoot.innerHTML = "";
    if (recordListRoot) recordListRoot.innerHTML = "";
    if (detailRoot) {
      detailRoot.className = "admin-detail-empty";
      detailRoot.innerHTML = "无法连接数据后台。请通过 <code>node server.js</code> 或 <code>npm start</code> 启动服务后再访问本页。";
    }
    if (recordCountText) recordCountText.textContent = "0 条";
    if (detailHint) detailHint.textContent = "加载失败";
  }
}

function onFilterChange(event) {
  const target = event.target;
  if (!target.name) return;
  state.filters[target.name] = target.value.trim();
  applyFilters();
}

function applyFilters() {
  const keyword = state.filters.keyword.toLowerCase();
  state.filtered = state.submissions.filter(item => {
    const receivedAt = new Date(item.receivedAt || item.submittedAt || "");
    const fromTime = state.filters.dateFrom ? new Date(`${state.filters.dateFrom}T00:00:00`).getTime() : null;
    const toTime = state.filters.dateTo ? new Date(`${state.filters.dateTo}T23:59:59`).getTime() : null;
    const recordTime = Number.isNaN(receivedAt.getTime()) ? null : receivedAt.getTime();
    const searchable = [
      item.departmentProxy,
      item.employmentTypeDisplay,
      item.supportIntent,
      item.openAnswer,
      item.topStressor?.name,
      item.submissionId
    ].join(" ").toLowerCase();

    if (keyword && !searchable.includes(keyword)) return false;
    if (state.filters.department && item.departmentProxy !== state.filters.department) return false;
    if (state.filters.employment && item.employmentTypeDisplay !== state.filters.employment) return false;
    if (state.filters.support && item.supportIntent !== state.filters.support) return false;
    if (state.filters.fake && String(Boolean(item.fakeScoreExceeded)) !== state.filters.fake) return false;
    if (fromTime !== null && (recordTime === null || recordTime < fromTime)) return false;
    if (toTime !== null && (recordTime === null || recordTime > toTime)) return false;
    return true;
  });

  if (!state.filtered.some(item => item.submissionId === state.selectedId)) {
    state.selectedId = state.filtered[0]?.submissionId || "";
  }

  renderDetailPage();
}

function renderOverview() {
  renderSummary(state.submissions);
  renderDistributions(state.submissions);
}

function renderDetailPage() {
  renderFilters();
  renderDetailStats();
  renderRecordList();
  renderDetail();
}

function renderDetailStats() {
  if (!detailStatsRoot) return;
  const list = state.filtered;

  if (!list.length) {
    detailStatsRoot.innerHTML = `
      <section class="admin-filter-card admin-stats-shell">
        <div class="card-title">
          <h3>筛选统计</h3>
          <span>以下结果基于当前筛选条件自动更新</span>
        </div>
        <div class="admin-empty-inline">当前筛选条件下暂无数据。</div>
      </section>
    `;
    return;
  }

  const statCards = buildDetailStatCards(list);
  const thirdBusinessRows = buildThirdBusinessAverageRows(list);
  const top3Rows = buildTop3StressorDistribution(list);

  detailStatsRoot.innerHTML = `
    <section class="admin-filter-card admin-stats-shell">
      <div class="card-title">
        <h3>筛选统计</h3>
        <span>以下结果基于当前筛选条件自动更新</span>
      </div>
      <div class="admin-detail-stats-grid">
        ${statCards.map(card => `
          <article class="admin-summary-card admin-detail-stat-card">
            <span>${escapeHtml(card.label)}</span>
            <strong>${escapeHtml(String(card.value))}</strong>
            <small>${escapeHtml(card.note)}</small>
          </article>
        `).join("")}
      </div>
      <div class="admin-detail-charts-grid">
        ${renderBarDistributionCard("第三部分全部业务维度平均分", "按业务顺序展示当前筛选结果中各维度平均分，满分为 5 分。", thirdBusinessRows, { axisTicks: [5, 4, 3, 2, 1, 0], maxValue: 5 })}
        ${renderBarDistributionCard("Top3 核心压力源人数分布", "统计当前筛选结果中进入个人 Top3 核心压力源的累计人数。", top3Rows, { axisTicks: buildCountAxisTicks(top3Rows), maxValue: getMaxChartValue(top3Rows) })}
      </div>
    </section>
  `;
}

function renderSummary(list) {
  if (!summaryRoot) return;
  const supportCount = list.filter(item => item.supportIntent === "是的，我需要帮助").length;
  const fakeCount = list.filter(item => item.fakeScoreExceeded).length;
  const cards = [
    { label: "提交总数", value: list.length, note: "当前后台已收集记录" },
    { label: "整体压力均值", value: formatAverage(list.map(item => item.overallPressure).filter(isFiniteNumber)), note: "按全部有效作答统计" },
    { label: "异常维度均值", value: formatAverage(list.map(item => item.psychOutlierCount).filter(isFiniteNumber)), note: "第二部分异常维度数量平均值" },
    { label: "实名支持人数", value: supportCount, note: "回答“是的，我需要帮助”" },
    { label: "一致性高风险", value: fakeCount, note: "作答一致性识别分 > 4" }
  ];

  summaryRoot.innerHTML = cards.map(card => `
    <article class="admin-summary-card">
      <span>${escapeHtml(card.label)}</span>
      <strong>${escapeHtml(String(card.value))}</strong>
      <small>${escapeHtml(card.note)}</small>
    </article>
  `).join("");
}

function renderDistributions(list) {
  if (!distributionRoot) return;
  const pressureDistribution = buildPressureDistribution(list);
  const supportDistribution = buildGroupDistribution(list.map(item => item.supportIntent || "未填写"));
  const stressDistribution = buildStressSourceDistribution(list);
  const employmentDistribution = buildGroupDistribution(list.map(item => item.employmentTypeDisplay || "未填写"));

  distributionRoot.innerHTML = [
    renderBarDistributionCard("整体压力分布", "竖向展示 1-10 分所有分段，即使某分段当前为 0 也保留。", pressureDistribution),
    renderBarDistributionCard("压力源维度分布", "竖向展示全部 13 个压力源维度的平均分。", stressDistribution),
    renderPieDistributionCard("实名支持意愿分布", "按问卷原始选项统计。", supportDistribution),
    renderPieDistributionCard("用工形式分布", "按第一部分基础字段统计。", employmentDistribution)
  ].join("");
}

function renderFilters() {
  if (!filterRoot) return;
  const departmentOptions = buildOptions(state.submissions.map(item => item.departmentProxy));
  const employmentOptions = buildOptions(state.submissions.map(item => item.employmentTypeDisplay));
  const supportOptions = buildOptions(state.submissions.map(item => item.supportIntent));

  filterRoot.innerHTML = `
    <div class="card-title">
      <h3>筛选与检索</h3>
      <span>支持按岗位、用工形式、支持意愿、作答一致性和日期组合筛选</span>
    </div>
    <div class="admin-filter-grid">
      ${renderFilterField("关键词", "keyword", "search", state.filters.keyword, { placeholder: "岗位、开放题、压力源、记录 ID" })}
      ${renderFilterSelect("岗位/部门（近似）", "department", state.filters.department, departmentOptions)}
      ${renderFilterSelect("用工形式", "employment", state.filters.employment, employmentOptions)}
      ${renderFilterSelect("实名支持意愿", "support", state.filters.support, supportOptions)}
      ${renderFilterSelect("是否 fakeScore > 4", "fake", state.filters.fake, [["", "全部"], ["true", "是"], ["false", "否"]])}
      ${renderFilterField("开始日期", "dateFrom", "date", state.filters.dateFrom)}
      ${renderFilterField("结束日期", "dateTo", "date", state.filters.dateTo)}
    </div>
    <div class="admin-filter-actions">
      <button class="btn btn-primary" type="button" id="applyFiltersBtn">筛选</button>
    </div>
  `;
}

function renderFilterField(label, name, type, value, extra = {}) {
  return `
    <label class="admin-filter-field">
      <span>${escapeHtml(label)}</span>
      <input class="input" type="${type}" name="${name}" value="${escapeHtml(value || "")}" placeholder="${escapeHtml(extra.placeholder || "")}">
    </label>
  `;
}

function renderFilterSelect(label, name, value, options) {
  return `
    <label class="admin-filter-field">
      <span>${escapeHtml(label)}</span>
      <select class="input" name="${name}">
        ${options.map(([optionValue, optionLabel]) => `
          <option value="${escapeHtml(optionValue)}" ${optionValue === value ? "selected" : ""}>${escapeHtml(optionLabel)}</option>
        `).join("")}
      </select>
    </label>
  `;
}

function renderBarDistributionCard(title, note, rows, options = {}) {
  const axisTicks = Array.isArray(options.axisTicks) && options.axisTicks.length ? options.axisTicks : [100, 75, 50, 25, 0];
  const maxValue = Number.isFinite(Number(options.maxValue)) && Number(options.maxValue) > 0 ? Number(options.maxValue) : null;
  return `
    <article class="admin-distribution-card admin-distribution-card-bar">
      <div class="card-title">
        <h3>${escapeHtml(title)}</h3>
        <span>${escapeHtml(note)}</span>
      </div>
      ${rows.length ? `
        <div class="admin-bar-shell">
          <div class="admin-bar-axis">
            ${axisTicks.map(tick => `<span>${tick}</span>`).join("")}
          </div>
          <div class="admin-bar-stage">
            <div class="admin-bar-grid">
              ${axisTicks.map(() => '<i></i>').join("")}
            </div>
            <div class="admin-bar-scroll">
              <div class="admin-bar-chart" style="--bar-count:${rows.length}">
                ${rows.map(row => `
                  <div class="admin-bar-col">
                    <div class="admin-bar-value">${escapeHtml(row.valueLabel || "--")}</div>
                    <div class="admin-bar-track">
                      <div class="admin-bar-fill" style="height:${resolveBarHeight(row, maxValue)}%"></div>
                    </div>
                    <div class="admin-bar-label">
                      <strong>${escapeHtml(row.label)}</strong>
                    </div>
                  </div>
                `).join("")}
              </div>
            </div>
          </div>
        </div>
      ` : '<div class="admin-empty-inline">暂无数据</div>'}
    </article>
  `;
}

function renderPieDistributionCard(title, note, rows) {
  return `
    <article class="admin-distribution-card admin-distribution-card-pie">
      <div class="card-title">
        <h3>${escapeHtml(title)}</h3>
        <span>${escapeHtml(note)}</span>
      </div>
      ${rows.length ? `
        <div class="admin-pie-layout">
          <div class="admin-pie-shell">${renderPieChart(rows)}</div>
          <div class="admin-pie-legend">
            ${rows.map((row, index) => `
              <div class="admin-pie-legend-item">
                <span class="admin-pie-swatch" style="background:${getPieColor(index)}"></span>
                <strong>${escapeHtml(row.label)}</strong>
                <small>${escapeHtml(`${row.count} 条 · ${row.percent.toFixed(1)}%`)}</small>
              </div>
            `).join("")}
          </div>
        </div>
      ` : '<div class="admin-empty-inline">暂无数据</div>'}
    </article>
  `;
}

function renderPieChart(rows) {
  const radius = 76;
  const circumference = 2 * Math.PI * radius;
  let offset = 0;
  const segments = rows.map((row, index) => {
    const length = circumference * row.percent / 100;
    const segment = `<circle cx="100" cy="100" r="${radius}" fill="none" stroke="${getPieColor(index)}" stroke-width="28" stroke-dasharray="${length} ${circumference - length}" stroke-dashoffset="${-offset}" transform="rotate(-90 100 100)" stroke-linecap="butt"></circle>`;
    offset += length;
    return segment;
  }).join("");
  const topRow = rows[0];
  return `
    <svg viewBox="0 0 200 200" class="admin-pie-chart" aria-label="${escapeHtml(topRow?.label || "pie")}">
      <circle cx="100" cy="100" r="${radius}" fill="none" stroke="rgba(76, 59, 42, 0.08)" stroke-width="28"></circle>
      ${segments}
      <circle cx="100" cy="100" r="48" fill="#fbf7f1"></circle>
      <text x="100" y="94" text-anchor="middle" class="admin-pie-value">${topRow ? `${topRow.percent.toFixed(1)}%` : "0%"}</text>
      <text x="100" y="114" text-anchor="middle" class="admin-pie-label">${escapeHtml(topRow?.label || "暂无数据")}</text>
    </svg>
  `;
}

function getPieColor(index) {
  const palette = ["#8d2f31", "#c8674e", "#d8a04b", "#6f8752", "#4d718f", "#7f5a96", "#b86b83"];
  return palette[index % palette.length];
}

function renderRecordList() {
  if (!recordListRoot || !recordCountText) return;
  const list = state.filtered;
  recordCountText.textContent = `${list.length} 条`;

  if (!list.length) {
    recordListRoot.innerHTML = '<div class="admin-empty-inline">当前筛选条件下没有记录。</div>';
    return;
  }

  recordListRoot.innerHTML = list.map(item => `
    <article class="admin-record-card ${item.submissionId === state.selectedId ? "is-active" : ""}" data-submission-id="${escapeHtml(item.submissionId)}">
      <div class="admin-record-name">${escapeHtml(getDisplayName(item))}</div>
      <div class="admin-record-role">${escapeHtml(item.departmentProxy || "未填写")}</div>
    </article>
  `).join("");
}

function renderDetail() {
  if (!detailRoot || !detailHint) return;
  const target = state.filtered.find(item => item.submissionId === state.selectedId);
  if (!target) {
    detailRoot.className = "admin-detail-empty";
    detailRoot.textContent = "请选择一条记录查看详情。";
    detailHint.textContent = "暂无选中记录";
    return;
  }

  detailHint.textContent = `记录 ID：${target.submissionId}`;
  detailRoot.className = "admin-detail-grid";
  detailRoot.innerHTML = `
    <section class="admin-detail-actions">
      <a class="btn btn-secondary admin-inline-action" href="./index.html?adminPreview=1&submissionId=${encodeURIComponent(target.submissionId)}&returnTo=detail" target="_blank" rel="noopener noreferrer">查看该填写人的完整报告</a>
    </section>
    <section class="admin-detail-overview">
      ${renderDetailFact("提交时间", formatDateTime(target.receivedAt || target.submittedAt))}
      ${renderDetailFact("岗位/部门（近似）", target.departmentProxy || "未填写")}
      ${renderDetailFact("用工形式", target.employmentTypeDisplay || "未填写")}
      ${renderDetailFact("整体压力评分", formatNumber(target.overallPressure, 0))}
      ${renderDetailFact("实名支持意愿", target.supportIntent || "未填写")}
      ${renderDetailFact("一致性识别分", formatNumber(target.fakeScore, 2))}
      ${renderDetailFact("是否 fakeScore > 4", target.fakeScoreExceeded ? "是" : "否")}
      ${renderDetailFact("异常维度数量", String(target.psychOutlierCount ?? 0))}
    </section>

    <section class="admin-detail-section">
      <div class="card-title">
        <h3>Top3 压力源</h3>
        <span>按当前报告结果直接展示</span>
      </div>
      <div class="admin-topstress-grid">
        ${(target.topStressors || []).length ? target.topStressors.map((item, index) => `
          <article class="admin-topstress-card">
            <span>Top${index + 1}</span>
            <strong>${escapeHtml(item.name || "未生成")}</strong>
            <small>得分 ${escapeHtml(formatNumber(item.score, 2))}</small>
          </article>
        `).join("") : '<div class="admin-empty-inline">暂无压力源结果</div>'}
      </div>
    </section>

    <section class="admin-detail-section admin-detail-two-col">
      <article class="admin-data-table-card">
        <div class="card-title">
          <h3>第二部分维度得分</h3>
          <span>仅将超出均值 + 标准差的维度判定为异常</span>
        </div>
        ${renderDimensionTable(normalizePsychResults(target.report?.psychResults || []), true)}
      </article>
      <article class="admin-data-table-card">
        <div class="card-title">
          <h3>第三部分维度得分</h3>
          <span>包含作答一致性识别</span>
        </div>
        ${renderDimensionTable(buildThirdDimensionRows(target), false)}
      </article>
    </section>

    <section class="admin-detail-section admin-detail-two-col">
      <article class="admin-text-panel">
        <div class="card-title">
          <h3>文本信息</h3>
          <span>保留报告中的原始文本</span>
        </div>
        ${renderTextBlock("专业解析", target.report?.psychInterpretation || "未生成")}
        ${renderTextBlock("开放题原文", target.openAnswer || "未填写")}
      </article>
      <article class="admin-text-panel">
        <div class="card-title">
          <h3>报告建议原文</h3>
          <span>${Array.isArray(target.report?.guidanceSections) ? target.report.guidanceSections.length : 0} 条</span>
        </div>
        ${renderGuidance(target.report?.guidanceSections || [])}
      </article>
    </section>

    <section class="admin-detail-section">
      <div class="card-title">
        <h3>原始答案快照</h3>
        <span>${Object.keys(target.answers || {}).length} 题，可展开 / 收起</span>
      </div>
      <details class="admin-raw-details" open>
        <summary>展开 / 收起全部题目答案</summary>
        ${renderRawAnswerTable(target.answers || {})}
      </details>
    </section>
  `;
}

function renderDetailFact(label, value) {
  return `
    <article class="admin-fact-card">
      <span>${escapeHtml(label)}</span>
      <strong>${escapeHtml(String(value))}</strong>
    </article>
  `;
}

function renderDimensionTable(list, includeStatus) {
  if (!Array.isArray(list) || !list.length) {
    return '<div class="admin-empty-inline">暂无数据</div>';
  }

  return `
    <div class="admin-table-shell">
      <table class="admin-data-table">
        <thead>
          <tr>
            <th>维度</th>
            <th>得分</th>
            ${includeStatus ? "<th>结果</th>" : ""}
          </tr>
        </thead>
        <tbody>
          ${list.map(item => `
            <tr>
              <td>${escapeHtml(item.name || "-")}</td>
              <td>${escapeHtml(formatNumber(item.score, 2))}</td>
              ${includeStatus ? `<td>${escapeHtml(item.statusLabel || "正常")}</td>` : ""}
            </tr>
          `).join("")}
        </tbody>
      </table>
    </div>
  `;
}

function normalizePsychResults(list) {
  return (Array.isArray(list) ? list : []).map(item => {
    const score = Number(item?.score || 0);
    const high = Number(item?.high);
    const status = Number.isFinite(high) && score > high ? "high" : "normal";
    return {
      ...item,
      score,
      status,
      statusLabel: status === "high" ? "异常" : "正常"
    };
  });
}

function buildThirdDimensionRows(target) {
  const reportRows = Array.isArray(target?.report?.thirdDimensionResults) ? target.report.thirdDimensionResults : [];
  const scoreMap = target?.thirdPartScores && typeof target.thirdPartScores === "object" ? target.thirdPartScores : {};
  const reportMap = new Map(reportRows.map(item => [item?.name, item]));

  const orderedRows = THIRD_DIMENSION_ORDER.map(name => {
    const reportItem = reportMap.get(name);
    const scoreFromMap = scoreMap[name];
    if (!reportItem && scoreFromMap === undefined) return null;
    return {
      name,
      score: reportItem?.score ?? scoreFromMap ?? ""
    };
  }).filter(Boolean);

  const extraRows = reportRows
    .filter(item => item?.name && !THIRD_DIMENSION_ORDER.includes(item.name))
    .map(item => ({ name: item.name, score: item.score ?? "" }));

  return orderedRows.concat(extraRows);
}

function renderTextBlock(title, content) {
  return `
    <div class="admin-copy-block">
      <strong>${escapeHtml(title)}</strong>
      <p>${escapeHtml(content)}</p>
    </div>
  `;
}

function renderGuidance(list) {
  if (!Array.isArray(list) || !list.length) {
    return '<div class="admin-empty-inline">暂无建议内容</div>';
  }
  return `
    <div class="admin-guidance-list">
      ${list.map(item => `
        <article class="admin-guidance-card">
          <strong>${escapeHtml(item.title || "未命名")}</strong>
          <p>${escapeHtml(item.body || "")}</p>
        </article>
      `).join("")}
    </div>
  `;
}

function renderRawAnswerTable(source) {
  const rows = Object.entries(source)
    .sort((left, right) => Number(left[0]) - Number(right[0]))
    .map(([key, value]) => {
      const meta = QUESTION_META_MAP.get(Number(key));
      return `
        <tr>
          <td class="admin-answer-key">Q${escapeHtml(key)}</td>
          <td class="admin-answer-title">${escapeHtml(meta?.title || "未找到题目内容")}</td>
          <td class="admin-answer-cell">${escapeHtml(toDisplayValue(value))}</td>
        </tr>
      `;
    }).join("");

  if (!rows) {
    return '<div class="admin-empty-inline">暂无原始答案</div>';
  }

  return `
    <div class="admin-table-shell admin-raw-shell">
      <table class="admin-data-table admin-raw-answer-table">
        <thead>
          <tr>
            <th>题号</th>
            <th>题目内容</th>
            <th>答案</th>
          </tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>
    </div>
  `;
}

function buildOptions(values) {
  const items = Array.from(new Set(values.filter(Boolean))).sort((a, b) => String(a).localeCompare(String(b), "zh-CN"));
  return [["", "全部"]].concat(items.map(item => [item, item]));
}

function buildGroupDistribution(values) {
  const total = values.length;
  if (!total) return [];
  const map = new Map();
  values.forEach(value => {
    const key = value || "未填写";
    map.set(key, (map.get(key) || 0) + 1);
  });
  return Array.from(map.entries())
    .map(([label, count]) => ({ label, count, percent: count / total * 100 }))
    .sort((a, b) => b.count - a.count);
}

function buildPressureDistribution(list) {
  const scores = list.map(item => item.overallPressure).filter(isFiniteNumber);
  const total = scores.length;
  const buckets = new Map();
  for (let score = 1; score <= 10; score += 1) buckets.set(score, 0);
  scores.forEach(score => {
    const normalized = Math.max(1, Math.min(10, Math.round(score)));
    buckets.set(normalized, (buckets.get(normalized) || 0) + 1);
  });
  return Array.from(buckets.entries()).map(([label, count]) => {
    const percent = total ? count / total * 100 : 0;
    return {
      label: `${label} 分`,
      note: `${count} 条记录`,
      valueLabel: `${percent.toFixed(1)}%`,
      percent
    };
  });
}

function buildStressSourceDistribution(list) {
  return SOURCE_DIMENSION_ORDER.map(name => {
    const scores = list
      .map(item => getSourceScore(item, name))
      .filter(isFiniteNumber);
    const avgScore = scores.length ? scores.reduce((sum, value) => sum + value, 0) / scores.length : 0;
    return {
      label: name,
      note: `${scores.length} 份有效记录`,
      valueLabel: scores.length ? `${avgScore.toFixed(2)} 分` : "--",
      percent: avgScore / 5 * 100
    };
  });
}

function buildDetailStatCards(list) {
  const total = list.length;
  const abnormalCount = list.filter(item => Number(item.psychOutlierCount || 0) > 0).length;
  const abnormalRate = total ? abnormalCount / total * 100 : 0;
  return [
    { label: "当前筛选人数", value: total, note: "满足当前筛选条件的填写记录" },
    { label: "身心健康异常总人数", value: abnormalCount, note: "第二部分存在至少 1 个异常维度" },
    { label: "身心健康异常占比", value: `${abnormalRate.toFixed(1)}%`, note: "异常人数 / 当前筛选人数" }
  ];
}

function buildThirdBusinessAverageRows(list) {
  const businessDimensions = THIRD_DIMENSION_ORDER.slice(0, -1);
  return businessDimensions.map(name => {
    const scores = list
      .map(item => getThirdDimensionScore(item, name))
      .filter(isFiniteNumber);
    const average = scores.length ? scores.reduce((sum, value) => sum + Number(value), 0) / scores.length : 0;
    return {
      label: name,
      note: `${scores.length} 份有效记录`,
      value: average,
      valueLabel: scores.length ? `${average.toFixed(2)} 分` : "--"
    };
  });
}

function buildTop3StressorDistribution(list) {
  const counter = new Map(SOURCE_DIMENSION_ORDER.map(name => [name, 0]));
  list.forEach(item => {
    const seen = new Set();
    (Array.isArray(item.topStressors) ? item.topStressors : []).slice(0, 3).forEach(entry => {
      const name = entry?.name;
      if (!name || seen.has(name)) return;
      seen.add(name);
      counter.set(name, (counter.get(name) || 0) + 1);
    });
  });
  return Array.from(counter.entries()).map(([label, count]) => ({
    label,
    note: `${count} 人进入 Top3`,
    value: count,
    valueLabel: `${count} 人`
  }));
}

function getThirdDimensionScore(item, name) {
  const found = Array.isArray(item?.report?.thirdDimensionResults)
    ? item.report.thirdDimensionResults.find(entry => entry?.name === name)
    : null;
  if (found && isFiniteNumber(found.score)) return Number(found.score);
  const fallback = item?.thirdPartScores?.[name];
  return isFiniteNumber(fallback) ? Number(fallback) : null;
}

function buildCountAxisTicks(rows) {
  const max = getMaxChartValue(rows);
  const steps = max <= 4 ? max : 4;
  if (max <= 0) return [1, 0];
  const ticks = [];
  for (let index = steps; index >= 0; index -= 1) {
    ticks.push(Math.round(max * index / steps));
  }
  return Array.from(new Set(ticks));
}

function getMaxChartValue(rows) {
  const max = Math.max(...rows.map(row => Number(row.value || 0)), 0);
  return max > 0 ? max : 1;
}

function resolveBarHeight(row, maxValue) {
  if (maxValue) {
    const value = Number(row.value || 0);
    return Math.max(0, Math.min(100, value / maxValue * 100));
  }
  return Math.max(0, Math.min(100, Number(row.percent || 0)));
}

function getSourceScore(item, name) {
  const found = Array.isArray(item?.report?.sourceResults)
    ? item.report.sourceResults.find(entry => entry?.name === name)
    : null;
  if (found && isFiniteNumber(found.score)) return Number(found.score);
  const fallback = item?.thirdPartScores?.[name];
  return isFiniteNumber(fallback) ? Number(fallback) : null;
}

function buildQuestionMetaMap(sections) {
  const map = new Map();
  sections.forEach(section => {
    (section.questions || []).forEach(question => {
      map.set(Number(question.id), {
        id: Number(question.id),
        title: sanitizeQuestionTitle(question.title || "")
      });
    });
  });
  return map;
}

function sanitizeQuestionTitle(title) {
  return String(title || "")
    .replace(/【反向】|\[反向\]|（反向）|\(反向\)|［反向］|该题按反向计分处理/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function toDisplayValue(value) {
  if (value === undefined || value === null || value === "") return "";
  if (typeof value === "object") {
    return value.value === "其他" ? `其他：${value.extra || ""}` : value.value || "";
  }
  return String(value);
}

function getDisplayName(item) {
  return item.departmentProxy || item.profile?.jobTitle || item.submissionId || "未提供标识";
}

function formatAverage(values) {
  if (!values.length) return "--";
  const total = values.reduce((sum, value) => sum + Number(value), 0);
  return (total / values.length).toFixed(2);
}

function formatNumber(value, digits = 2) {
  return isFiniteNumber(value) ? Number(value).toFixed(digits) : "--";
}

function formatDateTime(value) {
  if (!value) return "--";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function pad(value) {
  return String(value).padStart(2, "0");
}

function isFiniteNumber(value) {
  return Number.isFinite(Number(value));
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function renderFilters() {
  if (!filterRoot) return;
  const departmentOptions = buildOptions(state.submissions.map(item => item.departmentProxy));
  const employmentOptions = buildOptions(state.submissions.map(item => item.employmentTypeDisplay));
  const supportOptions = buildOptions(state.submissions.map(item => item.supportIntent));

  filterRoot.innerHTML = `
    <div class="card-title">
      <h3>筛选与检索</h3>
      <span>输入或切换条件后将自动刷新结果，无需再手动点击筛选。</span>
    </div>
    <div class="admin-filter-grid">
      ${renderFilterField("关键词", "keyword", "search", state.filters.keyword, { placeholder: "岗位、开放题、压力源、记录 ID" })}
      ${renderFilterSelect("岗位/部门（近似）", "department", state.filters.department, departmentOptions)}
      ${renderFilterSelect("用工形式", "employment", state.filters.employment, employmentOptions)}
      ${renderFilterSelect("实名支持意愿", "support", state.filters.support, supportOptions)}
      ${renderFilterSelect("是否 fakeScore > 4", "fake", state.filters.fake, [["", "全部"], ["true", "是"], ["false", "否"]])}
      ${renderFilterField("开始日期", "dateFrom", "date", state.filters.dateFrom)}
      ${renderFilterField("结束日期", "dateTo", "date", state.filters.dateTo)}
    </div>
  `;
}

function renderBarDistributionCard(title, note, rows, options = {}) {
  const axisTicks = Array.isArray(options.axisTicks) && options.axisTicks.length ? options.axisTicks : [100, 75, 50, 25, 0];
  const maxValue = Number.isFinite(Number(options.maxValue)) && Number(options.maxValue) > 0 ? Number(options.maxValue) : null;
  const highlightRows = rows
    .filter(row => Number.isInteger(row.highlightRank))
    .sort((left, right) => left.highlightRank - right.highlightRank);

  return `
    <article class="admin-distribution-card admin-distribution-card-bar">
      <div class="card-title">
        <h3>${escapeHtml(title)}</h3>
        <span>${escapeHtml(note)}</span>
      </div>
      ${highlightRows.length ? `
        <div class="admin-top-legend" aria-label="TOP 3 维度">
          ${highlightRows.map(row => `
            <span class="admin-top-chip is-top">
              TOP ${row.highlightRank} · ${escapeHtml(row.label)}
            </span>
          `).join("")}
        </div>
      ` : ""}
      ${rows.length ? `
        <div class="admin-bar-shell" style="--axis-count:${axisTicks.length}">
          <div class="admin-bar-axis">
            ${axisTicks.map(tick => `<span>${tick}</span>`).join("")}
          </div>
          <div class="admin-bar-stage">
            <div class="admin-bar-grid">
              ${axisTicks.map(() => "<i></i>").join("")}
            </div>
            <div class="admin-bar-scroll">
              <div class="admin-bar-chart" style="--bar-count:${rows.length}">
                ${rows.map(row => `
                  <div class="admin-bar-col ${resolveBarAccentClass(row)}">
                    <div class="admin-bar-value">${escapeHtml(row.valueLabel || "--")}</div>
                    <div class="admin-bar-track">
                      <div class="admin-bar-fill" style="height:${resolveBarHeight(row, maxValue)}%"></div>
                    </div>
                    <div class="admin-bar-label">
                      ${Number.isInteger(row.highlightRank) ? `<span class="admin-bar-rank">TOP ${row.highlightRank}</span>` : ""}
                      <strong>${escapeHtml(row.label)}</strong>
                    </div>
                  </div>
                `).join("")}
              </div>
            </div>
          </div>
        </div>
      ` : '<div class="admin-empty-inline">暂无数据</div>'}
    </article>
  `;
}

function buildStressSourceDistribution(list) {
  const rows = SOURCE_DIMENSION_ORDER.map(name => {
    const scores = list
      .map(item => getSourceScore(item, name))
      .filter(isFiniteNumber);
    const avgScore = scores.length ? scores.reduce((sum, value) => sum + value, 0) / scores.length : 0;
    return {
      label: name,
      note: `${scores.length} 份有效记录`,
      value: avgScore,
      valueLabel: scores.length ? `${avgScore.toFixed(2)} 分` : "--",
      percent: avgScore / 5 * 100
    };
  });
  return annotateTopRows(rows);
}

function buildThirdBusinessAverageRows(list) {
  const businessDimensions = THIRD_DIMENSION_ORDER.slice(0, -1);
  const rows = businessDimensions.map(name => {
    const scores = list
      .map(item => getThirdDimensionScore(item, name))
      .filter(isFiniteNumber);
    const average = scores.length ? scores.reduce((sum, value) => sum + Number(value), 0) / scores.length : 0;
    return {
      label: name,
      note: `${scores.length} 份有效记录`,
      value: average,
      valueLabel: scores.length ? `${average.toFixed(2)} 分` : "--"
    };
  });
  return annotateTopRows(rows);
}

function resolveBarHeight(row, maxValue) {
  if (maxValue) {
    const value = Number(row.value || 0);
    return Math.max(0, Math.min(100, value / maxValue * 100));
  }
  return Math.max(0, Math.min(100, Number(row.percent || 0)));
}

function resolveBarAccentClass(row) {
  if (Number.isInteger(row.highlightRank)) return "is-top";
  return "";
}

function annotateTopRows(rows, count = 3) {
  const ranked = rows
    .map((row, index) => ({ row, index }))
    .filter(item => isFiniteNumber(item.row.value) && Number(item.row.value) > 0)
    .sort((left, right) => {
      const difference = Number(right.row.value) - Number(left.row.value);
      return difference || left.index - right.index;
    })
    .slice(0, count);

  const rankMap = new Map(ranked.map((item, index) => [item.row.label, index + 1]));
  return rows.map(row => ({
    ...row,
    highlightRank: rankMap.get(row.label) || null
  }));
}
