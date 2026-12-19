// เปลี่ยนเป็น Web App URL ที่ได้จากการ Deploy Google Apps Script (Code.gs)
const API_URL = 'https://script.google.com/macros/s/AKfycbyDmT2VgLvVKMjztelDKNkFoakcF_Ns-8O-g7Hx-xgnVWtBli57QRmB29p9Qy8KzSpW/exec';
const CACHE_KEY = 'score_interview_cache_v1';

let allData = [];
let filteredData = [];

const els = {
  btnRefresh: document.getElementById('btnRefresh'),
  btnExportCsv: document.getElementById('btnExportCsv'),
  btnResetFilters: document.getElementById('btnResetFilters'),
  lastUpdated: document.getElementById('lastUpdated'),
  alertBox: document.getElementById('alertBox'),
  resultSummary: document.getElementById('resultSummary'),
  searchInput: document.getElementById('searchInput'),
  filterProgram: document.getElementById('filterProgram'),
  filterCategory: document.getElementById('filterCategory'),
  filterRoute: document.getElementById('filterRoute'),
  filterResult: document.getElementById('filterResult'),
  tableBody: document.getElementById('tableBody'),
  kpiTotal: document.getElementById('kpiTotal'),
  kpiBreakdown: document.getElementById('kpiBreakdown'),
  kpiEvaluated: document.getElementById('kpiEvaluated'),
  kpiPending: document.getElementById('kpiPending'),
  kpiPass: document.getElementById('kpiPass'),
  kpiFail: document.getElementById('kpiFail'),
  kpiAvg: document.getElementById('kpiAvg'),
  detailModal: document.getElementById('detailModal'),
  modalBadge: document.getElementById('modalBadge'),
  modalTitle: document.getElementById('modalTitle'),
  modalSubtitle: document.getElementById('modalSubtitle'),
  modalBody: document.getElementById('modalBody'),
  btnCloseModal: document.getElementById('btnCloseModal'),
  btnCloseModalFooter: document.getElementById('btnCloseModalFooter'),
};

function init() {
  bindEvents();

  // แสดง cache ชั่วคราวก่อนเพื่อให้เปิดหน้าเว็บไว
  const cached = readCache();
  if (cached && Array.isArray(cached.items) && cached.items.length > 0) {
    allData = cached.items;
    populateFilterOptions(allData);
    applyFilters();
    updateTimestamp(cached.updatedAt, true);
  }

  fetchData(false);
}

function bindEvents() {
  els.btnRefresh.addEventListener('click', () => fetchData(true));
  els.btnExportCsv.addEventListener('click', exportFilteredCsv);
  els.btnResetFilters.addEventListener('click', resetFilters);

  [els.searchInput, els.filterProgram, els.filterCategory, els.filterRoute, els.filterResult]
    .forEach((el) => {
      el.addEventListener('input', applyFilters);
      el.addEventListener('change', applyFilters);
    });

  els.btnCloseModal.addEventListener('click', closeModal);
  els.btnCloseModalFooter.addEventListener('click', closeModal);
  els.detailModal.addEventListener('click', (e) => {
    if (e.target === els.detailModal) closeModal();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeModal();
  });
}

async function fetchData(forceShowLoading) {
  if (!API_URL || API_URL.includes('YOUR_DEPLOY_ID')) {
    showAlert('กรุณาตั้งค่า API_URL ในไฟล์ app.js ให้เป็น URL ของ Google Apps Script Web App ก่อนครับ', 'error');
    return;
  }

  if (forceShowLoading || allData.length === 0) {
    els.tableBody.innerHTML = `
      <tr>
        <td colspan="9" class="px-4 py-10 text-center text-slate-400">กำลังซิงก์ข้อมูลล่าสุดจาก Google Sheets...</td>
      </tr>
    `;
  }

  els.btnRefresh.disabled = true;
  els.btnRefresh.classList.add('opacity-60');

  try {
    const res = await fetch(`${API_URL}?t=${Date.now()}`, { cache: 'no-store' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const json = await res.json();
    if (!json.ok) throw new Error(json.error || 'API returned ok: false');

    allData = Array.isArray(json.items) ? json.items : [];
    saveCache(json);
    hideAlert();
    populateFilterOptions(allData);
    applyFilters();
    updateTimestamp(json.updatedAt, false);
  } catch (err) {
    console.error(err);
    showAlert(`ไม่สามารถดึงข้อมูลล่าสุดได้: ${err.message}`, 'error');
  } finally {
    els.btnRefresh.disabled = false;
    els.btnRefresh.classList.remove('opacity-60');
  }
}

function populateFilterOptions(items) {
  const prev = {
    program: els.filterProgram.value,
    category: els.filterCategory.value,
    route: els.filterRoute.value,
    result: els.filterResult.value,
  };

  const programs = uniqueSorted(items.map((d) => d.program).filter(Boolean));
  const categories = uniqueSorted(items.map((d) => d.category).filter((v) => v && v !== '-'));
  const routes = uniqueSorted(items.map((d) => d.route).filter(Boolean));
  const hasEmptyRoute = items.some((d) => !d.route);
  const results = uniqueSorted(items.map((d) => d.result).filter((v) => v && v !== '-'));

  setSelectOptions(els.filterProgram, programs, 'ทั้งหมด', prev.program);
  setSelectOptions(els.filterCategory, categories, 'ทั้งหมด', prev.category);

  const routeOptions = routes.map((r) => ({ value: r, label: r }));
  if (hasEmptyRoute) routeOptions.push({ value: '__EMPTY__', label: '(ยังไม่ระบุเส้นทาง)' });
  setSelectOptions(els.filterRoute, routeOptions, 'ทั้งหมด', prev.route);

  setSelectOptions(els.filterResult, results, 'ทั้งหมด', prev.result);
}

function setSelectOptions(selectEl, options, defaultLabel, currentValue) {
  selectEl.innerHTML = `<option value="">${defaultLabel}</option>`;
  options.forEach((opt) => {
    const value = typeof opt === 'string' ? opt : opt.value;
    const label = typeof opt === 'string' ? opt : opt.label;
    const optionEl = document.createElement('option');
    optionEl.value = value;
    optionEl.textContent = label;
    selectEl.appendChild(optionEl);
  });
  if ([...selectEl.options].some((o) => o.value === currentValue)) {
    selectEl.value = currentValue;
  }
}

function resetFilters() {
  els.searchInput.value = '';
  els.filterProgram.value = '';
  els.filterCategory.value = '';
  els.filterRoute.value = '';
  els.filterResult.value = '';
  applyFilters();
}

function applyFilters() {
  const q = els.searchInput.value.trim().toLowerCase();
  const program = els.filterProgram.value;
  const category = els.filterCategory.value;
  const route = els.filterRoute.value;
  const result = els.filterResult.value;

  filteredData = allData.filter((item) => {
    if (program && item.program !== program) return false;
    if (category && item.category !== category) return false;
    if (route) {
      if (route === '__EMPTY__' && item.route) return false;
      if (route !== '__EMPTY__' && item.route !== route) return false;
    }
    if (result && item.result !== result) return false;

    if (q) {
      const hay = [
        item.id,
        item.queue,
        item.nameTh,
        item.nameEn,
        item.table,
        item.committee,
        item.route,
      ]
        .join(' ')
        .toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  renderKPI(filteredData);
  renderTable(filteredData);
  els.resultSummary.textContent = `แสดง ${filteredData.length} รายการ จากทั้งหมด ${allData.length} รายการ`;
}

function renderKPI(items) {
  const total = items.length;
  const paeCount = items.filter((d) => d.program === 'PAE').length;
  const aneCount = items.filter((d) => d.program === 'ANE').length;

  const pendingCount = items.filter((d) => d.evalStatus.includes('รอ')).length;
  const evaluatedCount = total - pendingCount;

  const passCount = items.filter((d) => d.result === 'ผ่าน').length;
  const failCount = items.filter((d) => d.result === 'ไม่ผ่าน').length;

  const scores = items
    .map((d) => d.interviewTotal)
    .filter((v) => typeof v === 'number' && Number.isFinite(v));

  const avg = scores.length
    ? (scores.reduce((sum, v) => sum + v, 0) / scores.length).toFixed(2)
    : '-';

  els.kpiTotal.textContent = total.toLocaleString('th-TH');
  els.kpiBreakdown.textContent = `PAE: ${paeCount} · ANE: ${aneCount}`;
  els.kpiEvaluated.textContent = evaluatedCount.toLocaleString('th-TH');
  els.kpiPending.textContent = `รอประเมิน: ${pendingCount} คน`;
  els.kpiPass.textContent = passCount.toLocaleString('th-TH');
  els.kpiFail.textContent = `ไม่ผ่าน: ${failCount} คน`;
  els.kpiAvg.textContent = avg;
}

function renderTable(items) {
  if (!items.length) {
    els.tableBody.innerHTML = `
      <tr>
        <td colspan="9" class="px-4 py-10 text-center text-slate-400">ไม่พบข้อมูลตามตัวกรองที่เลือก</td>
      </tr>
    `;
    return;
  }

  els.tableBody.innerHTML = items.map((item, index) => {
    const writtenText =
      item.writtenScore !== null
        ? (item.writtenMax ? `${item.writtenScore}/${item.writtenMax}` : item.writtenScore)
        : '-';
    const interviewText = item.interviewTotal !== null ? item.interviewTotal : '-';
    const badgeClass = getResultBadgeClass(item.result);
    const progClass = item.program === 'PAE'
      ? 'bg-navy-800 text-white'
      : 'bg-aero-50 text-aero-600 border border-aero-500/30';

    return `
      <tr class="hover:bg-aero-50/50 transition">
        <td class="px-4 py-3 whitespace-nowrap">
          <div class="font-semibold text-navy-800">${escapeHtml(item.id || '-')}</div>
          <div class="text-xs text-slate-400">${escapeHtml(item.queue)}</div>
        </td>
        <td class="px-4 py-3">
          <div class="font-semibold text-slate-900">${escapeHtml(item.nameTh || '-')}</div>
          <div class="text-xs text-slate-400">${escapeHtml(item.nameEn)}</div>
        </td>
        <td class="px-4 py-3 whitespace-nowrap">
          <span class="inline-block text-xs font-bold px-2.5 py-1 rounded-md ${progClass}">
            ${escapeHtml(item.program)}
          </span>
        </td>
        <td class="px-4 py-3 whitespace-nowrap text-slate-600">${escapeHtml(item.category)}</td>
        <td class="px-4 py-3 whitespace-nowrap text-center font-medium text-slate-700">${escapeHtml(String(writtenText))}</td>
        <td class="px-4 py-3 whitespace-nowrap text-center font-bold text-navy-800">${escapeHtml(String(interviewText))}</td>
        <td class="px-4 py-3 whitespace-nowrap text-slate-700">${escapeHtml(item.route || '-')}</td>
        <td class="px-4 py-3 whitespace-nowrap text-center">
          <span class="inline-block text-xs font-semibold px-2.5 py-1 rounded-full ${badgeClass}">
            ${escapeHtml(item.result)}
          </span>
        </td>
        <td class="px-4 py-3 whitespace-nowrap text-center">
          <button
            type="button"
            data-index="${index}"
            class="btn-detail px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-navy-800 hover:text-white text-navy-800 text-xs font-semibold transition"
          >
            ดูคะแนน
          </button>
        </td>
      </tr>
    `;
  }).join('');

  els.tableBody.querySelectorAll('.btn-detail').forEach((btn) => {
    btn.addEventListener('click', () => {
      const idx = Number(btn.dataset.index);
      openModal(filteredData[idx]);
    });
  });
}

function openModal(item) {
  if (!item) return;

  els.modalBadge.textContent = `${item.program} · ${item.sourceSheet} · คิว ${item.queue}`;
  els.modalTitle.textContent = `${item.nameTh} (${item.id})`;
  els.modalSubtitle.textContent = `${item.nameEn || '-'} · เลขบัตร: ${item.maskedId} · โต๊ะ: ${item.table} · เวลา: ${item.time}`;

  const photoHtml = item.photos && item.photos.length
    ? `
      <div>
        <h3 class="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">รูปถ่ายหลักฐาน</h3>
        <div class="flex flex-wrap gap-2">
          ${item.photos.map((p) => `
            <a href="${escapeAttr(p.url)}" target="_blank" rel="noopener noreferrer"
               class="px-3 py-1.5 rounded-lg bg-aero-50 hover:bg-aero-500 hover:text-white text-aero-600 border border-aero-500/30 text-xs font-semibold transition">
              เปิด${escapeHtml(p.label)} ↗
            </a>
          `).join('')}
        </div>
      </div>
    `
    : '';

  const detailsHtml = item.details && item.details.length
    ? `
      <div>
        <h3 class="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">รายละเอียดคะแนนย่อย</h3>
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
          ${item.details.map((d) => `
            <div class="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-slate-50 border border-slate-200/70">
              <span class="text-xs text-slate-600">${escapeHtml(d.label)}</span>
              <span class="text-sm font-bold text-navy-800 shrink-0">${escapeHtml(String(d.value))}</span>
            </div>
          `).join('')}
        </div>
      </div>
    `
    : '';

  els.modalBody.innerHTML = `
    <div class="grid grid-cols-2 sm:grid-cols-4 gap-3">
      <div class="p-3 rounded-xl bg-slate-50 border border-slate-200">
        <div class="text-xs text-slate-500">เส้นทาง</div>
        <div class="font-bold text-navy-800 mt-0.5">${escapeHtml(item.route || '-')}</div>
      </div>
      <div class="p-3 rounded-xl bg-slate-50 border border-slate-200">
        <div class="text-xs text-slate-500">ผลสอบ</div>
        <div class="font-bold text-aero-600 mt-0.5">${escapeHtml(item.result)}</div>
      </div>
      <div class="p-3 rounded-xl bg-slate-50 border border-slate-200">
        <div class="text-xs text-slate-500">รวมข้อเขียน</div>
        <div class="font-bold text-navy-800 mt-0.5">${item.writtenScore !== null ? item.writtenScore : '-'}</div>
      </div>
      <div class="p-3 rounded-xl bg-slate-50 border border-slate-200">
        <div class="text-xs text-slate-500">รวมสัมภาษณ์</div>
        <div class="font-bold text-navy-800 mt-0.5">${item.interviewTotal !== null ? item.interviewTotal : '-'}</div>
      </div>
    </div>

    ${detailsHtml}

    <div class="space-y-2">
      <div class="p-3 rounded-xl bg-slate-50 border border-slate-200">
        <div class="text-xs font-bold text-slate-500">กรรมการผู้ประเมิน</div>
        <div class="text-slate-800 mt-1 whitespace-pre-line">${escapeHtml(item.committee)}</div>
      </div>
      <div class="p-3 rounded-xl bg-amber-50/70 border border-amber-200">
        <div class="text-xs font-bold text-amber-800">ข้อเสนอแนะกรรมการ</div>
        <div class="text-slate-800 mt-1 whitespace-pre-line">${escapeHtml(item.comment)}</div>
      </div>
    </div>

    ${photoHtml}
  `;

  els.detailModal.classList.remove('hidden');
}

function closeModal() {
  els.detailModal.classList.add('hidden');
}

function exportFilteredCsv() {
  if (!filteredData.length) {
    showAlert('ไม่มีข้อมูลสำหรับ Export ตามตัวกรองปัจจุบัน', 'warn');
    return;
  }

  const headers = [
    'ชีต', 'รหัสผู้สมัคร', 'คิว', 'ชื่อ-สกุล (ไทย)', 'หลักสูตร', 'ประเภท',
    'เส้นทาง', 'ผลสอบ', 'รวมข้อเขียน', 'รวมสัมภาษณ์', 'โต๊ะสัมภาษณ์', 'กรรมการผู้ประเมิน', 'ข้อเสนอแนะกรรมการ'
  ];

  const rows = filteredData.map((d) => [
    d.sourceSheet,
    d.id,
    d.queue,
    d.nameTh,
    d.program,
    d.category,
    d.route,
    d.result,
    d.writtenScore ?? '',
    d.interviewTotal ?? '',
    d.table,
    d.committee,
    d.comment,
  ]);

  const csvContent = '\uFEFF' + [headers, ...rows]
    .map((row) => row.map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`).join(','))
    .join('\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `score-interview-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

function getResultBadgeClass(result) {
  if (result === 'ผ่าน') return 'bg-emerald-100 text-emerald-800';
  if (result === 'ไม่ผ่าน') return 'bg-rose-100 text-rose-800';
  if (result === 'ประเมินแล้ว') return 'bg-sky-100 text-sky-800';
  return 'bg-slate-100 text-slate-600';
}

function uniqueSorted(arr) {
  return [...new Set(arr)].sort((a, b) => a.localeCompare(b, 'th'));
}

function updateTimestamp(isoString, fromCache) {
  if (!isoString) return;
  const d = new Date(isoString);
  const formatted = Number.isNaN(d.getTime())
    ? isoString
    : d.toLocaleString('th-TH', { dateStyle: 'short', timeStyle: 'short' });
  els.lastUpdated.textContent = `อัปเดตล่าสุด: ${formatted}${fromCache ? ' (แคช)' : ''}`;
}

function saveCache(payload) {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify({
      updatedAt: payload.updatedAt,
      items: payload.items,
    }));
  } catch (_) {}
}

function readCache() {
  try {
    return JSON.parse(localStorage.getItem(CACHE_KEY) || 'null');
  } catch (_) {
    return null;
  }
}

function showAlert(msg, type = 'info') {
  const styles = {
    error: 'bg-rose-50 text-rose-800 border-rose-200',
    warn: 'bg-amber-50 text-amber-800 border-amber-200',
    info: 'bg-sky-50 text-sky-800 border-sky-200',
  };
  els.alertBox.className = `rounded-xl px-4 py-3 text-sm font-medium border ${styles[type] || styles.info}`;
  els.alertBox.textContent = msg;
  els.alertBox.classList.remove('hidden');
}

function hideAlert() {
  els.alertBox.classList.add('hidden');
}

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function escapeAttr(str) {
  return escapeHtml(str);
}

init();
