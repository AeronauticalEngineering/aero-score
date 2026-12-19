const API_URL = 'https://script.google.com/macros/s/AKfycbyDmT2VgLvVKMjztelDKNkFoakcF_Ns-8O-g7Hx-xgnVWtBli57QRmB29p9Qy8KzSpW/exec';

const CACHE_KEY = 'score_interview_by_program_v6';



const PROGRAMS = ['PAE', 'ANE'];

const STANDARD_RESULTS = ['ผ่าน', 'ไม่ผ่าน', 'ขาดสอบ'];



let activeProgram = 'PAE';

let allData = [];

let programsMeta = {};

let filteredData = [];



const filtersByProgram = {

  PAE: { search: '', result: '', categories: null, routeFilter: 'ALL' },

  ANE: { search: '', result: '', categories: null, routeFilter: 'ALL' },

};



const els = {

  btnRefresh: document.getElementById('btnRefresh'),

  btnExportCsv: document.getElementById('btnExportCsv'),

  lastUpdated: document.getElementById('lastUpdated'),

  alertBox: document.getElementById('alertBox'),

  resultSummary: document.getElementById('resultSummary'),

  tabCountPAE: document.getElementById('tabCountPAE'),

  tabCountANE: document.getElementById('tabCountANE'),

  activeProgramBadge: document.getElementById('activeProgramBadge'),

  activeProgramDesc: document.getElementById('activeProgramDesc'),

  searchInput: document.getElementById('searchInput'),

  filterResult: document.getElementById('filterResult'),

  resultButtons: document.querySelectorAll('.result-btn'),

  categoryChips: document.getElementById('categoryChips'),

  btnCategoryAll: document.getElementById('btnCategoryAll'),

  btnCategoryClear: document.getElementById('btnCategoryClear'),

  routeButtons: document.querySelectorAll('.route-btn'),

  mobileCards: document.getElementById('mobileCards'),

  tableBody: document.getElementById('tableBody'),

  kpiTotal: document.getElementById('kpiTotal'),

  kpiSheetTotal: document.getElementById('kpiSheetTotal'),

  kpiPass: document.getElementById('kpiPass'),

  kpiPassPct: document.getElementById('kpiPassPct'),

  kpiFail: document.getElementById('kpiFail'),

  kpiFailPct: document.getElementById('kpiFailPct'),

  kpiAbsent: document.getElementById('kpiAbsent'),

  kpiAbsentPct: document.getElementById('kpiAbsentPct'),

  kpiAvg: document.getElementById('kpiAvg'),

  detailModal: document.getElementById('detailModal'),

  modalBadge: document.getElementById('modalBadge'),

  modalTitle: document.getElementById('modalTitle'),

  modalSubtitle: document.getElementById('modalSubtitle'),

  modalBody: document.getElementById('modalBody'),

  btnCloseModal: document.getElementById('btnCloseModal'),

  btnCloseModalFooter: document.getElementById('btnCloseModalFooter'),

};



function renderIcons() {

  if (window.lucide && typeof window.lucide.createIcons === 'function') {

    window.lucide.createIcons();

  }

}



function init() {

  bindEvents();

  renderIcons();



  const cached = readCache();

  if (cached && Array.isArray(cached.items) && cached.items.length > 0) {

    applyPayload(cached, true);

  }



  fetchData(false);

}



function bindEvents() {

  els.btnRefresh.addEventListener('click', () => fetchData(true));

  els.btnExportCsv.addEventListener('click', exportActiveProgramCsv);



  document.querySelectorAll('.program-tab').forEach((btn) => {

    btn.addEventListener('click', () => {

      activeProgram = btn.dataset.program;

      syncProgramUI();

      renderFiltersForActiveProgram();

      applyFilters();

    });

  });



  els.searchInput.addEventListener('input', () => {

    filtersByProgram[activeProgram].search = els.searchInput.value;

    applyFilters();

  });



  els.filterResult.addEventListener('change', () => {

    filtersByProgram[activeProgram].result = els.filterResult.value;

    syncResultButtons();

    applyFilters();

  });



  els.resultButtons.forEach((btn) => {

    btn.addEventListener('click', () => {

      const value = btn.dataset.result || '';

      filtersByProgram[activeProgram].result = value;

      els.filterResult.value = value;

      syncResultButtons();

      applyFilters();

    });

  });



  els.btnCategoryAll.addEventListener('click', () => {

    const opts = getProgramOptions(activeProgram).categories;

    filtersByProgram[activeProgram].categories = new Set(opts);

    renderFiltersForActiveProgram();

    applyFilters();

  });



  els.btnCategoryClear.addEventListener('click', () => {

    filtersByProgram[activeProgram].categories = new Set();

    renderFiltersForActiveProgram();

    applyFilters();

  });



  els.routeButtons.forEach((btn) => {

    btn.addEventListener('click', () => {

      filtersByProgram[activeProgram].routeFilter = btn.dataset.route;

      syncRouteButtons();

      applyFilters();

    });

  });



  els.btnCloseModal.addEventListener('click', closeModal);

  els.btnCloseModalFooter.addEventListener('click', closeModal);

  els.detailModal.addEventListener('click', (e) => {

    if (e.target === els.detailModal) closeModal();

  });

}



async function fetchData(forceShowLoading) {

  if (!API_URL || API_URL.includes('YOUR_DEPLOY_ID')) {

    showAlert('กรุณาตั้งค่า API_URL ในไฟล์ app.js ก่อนครับ', 'error');

    return;

  }



  if (forceShowLoading || allData.length === 0) {

    els.tableBody.innerHTML = `<tr><td colspan="8" class="px-4 py-10 text-center text-slate-400">กำลังซิงก์ข้อมูล...</td></tr>`;

    els.mobileCards.innerHTML = `<div class="bg-white rounded-2xl p-8 text-center text-slate-400 border border-slate-200">กำลังซิงก์ข้อมูล...</div>`;

  }



  try {

    const res = await fetch(`${API_URL}?t=${Date.now()}`, { cache: 'no-store' });

    if (!res.ok) throw new Error(`HTTP ${res.status}`);

    const json = await res.json();

    if (!json.ok) throw new Error(json.error || 'API error');



    saveCache(json);

    hideAlert();

    applyPayload(json, false);

  } catch (err) {

    showAlert(`ดึงข้อมูลไม่สำเร็จ: ${err.message}`, 'error');

  }

}



function applyPayload(payload, fromCache) {

  allData = Array.isArray(payload.items) ? payload.items : [];

  programsMeta = payload.programsMeta || {};



  PROGRAMS.forEach((prog) => {

    const opts = getProgramOptions(prog);

    if (filtersByProgram[prog].categories === null) {

      filtersByProgram[prog].categories = new Set(opts.categories);

    }

  });



  updateTabCounts();

  syncProgramUI();

  renderFiltersForActiveProgram();

  applyFilters();

  updateTimestamp(payload.updatedAt, fromCache);

}



function getProgramOptions(prog) {

  const items = allData.filter((d) => d.program === prog);

  const meta = programsMeta[prog] || {};

  const categories = meta.categories?.length

    ? meta.categories

    : uniqueSorted(items.map((d) => d.category).filter((v) => v && v !== '-'));



  const dynamicResults = meta.results?.length

    ? meta.results

    : uniqueSorted(items.map((d) => d.result).filter((v) => v && v !== '-'));



  const results = Array.from(new Set([...STANDARD_RESULTS, ...dynamicResults]));

  return { categories, results, sheetTotal: items.length };

}



function updateTabCounts() {

  els.tabCountPAE.textContent = allData.filter((d) => d.program === 'PAE').length;

  els.tabCountANE.textContent = allData.filter((d) => d.program === 'ANE').length;

}



function syncProgramUI() {

  document.querySelectorAll('.program-tab').forEach((btn) => {

    const isActive = btn.dataset.program === activeProgram;

    btn.className = isActive

      ? 'program-tab px-4 py-2 rounded-xl text-sm font-bold transition flex items-center gap-2 bg-aero-500 text-white'

      : 'program-tab px-4 py-2 rounded-xl text-sm font-bold transition flex items-center gap-2 text-slate-300 hover:bg-navy-700';

  });



  const sheetName = activeProgram === 'PAE' ? 'Sheet1' : 'Sheet2';

  els.activeProgramBadge.textContent = activeProgram;

  els.activeProgramDesc.textContent = `Dashboard แยกเฉพาะหลักสูตร ${activeProgram} (${sheetName})`;

}



function syncResultButtons() {

  const current = filtersByProgram[activeProgram].result || '';

  els.resultButtons.forEach((btn) => {

    const val = btn.dataset.result || '';

    const isActive = val === current;

    if (isActive) {

      if (val === 'ผ่าน') {

        btn.className = 'result-btn px-4 py-1.5 rounded-full text-xs font-semibold bg-emerald-600 text-white shadow-xs transition';

      } else if (val === 'ไม่ผ่าน') {

        btn.className = 'result-btn px-4 py-1.5 rounded-full text-xs font-semibold bg-rose-600 text-white shadow-xs transition';

      } else if (val === 'ขาดสอบ') {

        btn.className = 'result-btn px-4 py-1.5 rounded-full text-xs font-semibold bg-amber-500 text-white shadow-xs transition';

      } else {

        btn.className = 'result-btn px-4 py-1.5 rounded-full text-xs font-semibold bg-navy-800 text-white shadow-xs transition';

      }

    } else {

      if (val === 'ผ่าน') {

        btn.className = 'result-btn px-4 py-1.5 rounded-full text-xs font-medium bg-emerald-50 text-emerald-700 hover:bg-emerald-100 transition';

      } else if (val === 'ไม่ผ่าน') {

        btn.className = 'result-btn px-4 py-1.5 rounded-full text-xs font-medium bg-rose-50 text-rose-700 hover:bg-rose-100 transition';

      } else if (val === 'ขาดสอบ') {

        btn.className = 'result-btn px-4 py-1.5 rounded-full text-xs font-medium bg-amber-50 text-amber-700 hover:bg-amber-100 transition';

      } else {

        btn.className = 'result-btn px-4 py-1.5 rounded-full text-xs font-medium bg-slate-100 text-slate-600 hover:bg-slate-200 transition';

      }

    }

  });

}



function syncRouteButtons() {

  const current = filtersByProgram[activeProgram].routeFilter || 'ALL';

  els.routeButtons.forEach((btn) => {

    const isActive = btn.dataset.route === current;

    btn.className = isActive

      ? 'route-btn px-4 py-1.5 rounded-full text-xs font-semibold bg-aero-500 text-white shadow-xs transition'

      : 'route-btn px-4 py-1.5 rounded-full text-xs font-medium bg-slate-100 text-slate-600 hover:bg-slate-200 transition';

  });

}



function renderFiltersForActiveProgram() {

  const state = filtersByProgram[activeProgram];

  const opts = getProgramOptions(activeProgram);



  els.searchInput.value = state.search;

  els.filterResult.innerHTML = `<option value="">ทั้งหมด</option>` + opts.results

    .map((r) => `<option value="${escapeAttr(r)}">${escapeHtml(r)}</option>`)

    .join('');

  els.filterResult.value = state.result;



  renderChips(els.categoryChips, opts.categories, state.categories, (val) => val, (val) => {

    toggleSet(state.categories, val);

    renderFiltersForActiveProgram();

    applyFilters();

  });



  syncResultButtons();

  syncRouteButtons();

}



function renderChips(container, values, selectedSet, labelFn, onToggle) {

  if (!values.length) {

    container.innerHTML = `<span class="text-xs text-slate-400">ไม่มีตัวเลือกในหลักสูตรนี้</span>`;

    return;

  }



  container.innerHTML = '';

  values.forEach((val) => {

    const active = selectedSet && selectedSet.has(val);

    const btn = document.createElement('button');

    btn.type = 'button';

    btn.textContent = labelFn(val);

    btn.className = active

      ? 'px-3 py-1.5 rounded-full text-xs font-semibold bg-navy-800 text-white shadow-xs transition'

      : 'px-3 py-1.5 rounded-full text-xs font-medium bg-slate-100 text-slate-600 hover:bg-slate-200 transition';

    btn.addEventListener('click', () => onToggle(val));

    container.appendChild(btn);

  });

}



function toggleSet(set, value) {

  if (set.has(value)) set.delete(value);

  else set.add(value);

}



function hasRouteValue(item) {

  const val = String(item.route ?? '').trim();

  return val !== '' && val !== '-';

}



function applyFilters() {

  const state = filtersByProgram[activeProgram];

  const programItems = allData.filter((d) => d.program === activeProgram);

  const q = state.search.trim().toLowerCase();



  filteredData = programItems.filter((item) => {

    if (state.result && String(item.result || '').trim() !== state.result) return false;

    if (state.categories) {

      if (state.categories.size === 0) return false;

      if (!state.categories.has(item.category)) return false;

    }

    if (state.routeFilter === 'HAS_ROUTE' && !hasRouteValue(item)) return false;

    if (state.routeFilter === 'NO_ROUTE' && hasRouteValue(item)) return false;



    if (q) {

      const hay = [item.id, item.queue, item.nameTh, item.nameEn, item.table, item.committee, item.route]

        .join(' ')

        .toLowerCase();

      if (!hay.includes(q)) return false;

    }

    return true;

  });



  renderKPI(filteredData, programItems.length);

  renderMobileCards(filteredData);

  renderTable(filteredData);

  els.resultSummary.textContent = `หลักสูตร ${activeProgram}: แสดง ${filteredData.length} / ${programItems.length} รายการ`;

  renderIcons();

}



function formatPercent(count, total) {

  if (!total) return '0%';

  return `${((count / total) * 100).toFixed(1)}%`;

}



function renderKPI(items, sheetTotal) {

  const total = items.length;

  const pass = items.filter((d) => String(d.result || '').trim() === 'ผ่าน').length;

  const fail = items.filter((d) => String(d.result || '').trim() === 'ไม่ผ่าน').length;

  const absent = items.filter((d) => String(d.result || '').trim() === 'ขาดสอบ').length;

  const scores = items

    .map((d) => d.interviewTotal)

    .filter((v) => typeof v === 'number' && Number.isFinite(v));

  const avg = scores.length ? (scores.reduce((a, b) => a + b, 0) / scores.length).toFixed(2) : '-';



  els.kpiTotal.textContent = total.toLocaleString('th-TH');

  els.kpiSheetTotal.textContent = `ในชีตทั้งหมด: ${sheetTotal.toLocaleString('th-TH')} คน`;

  els.kpiPass.textContent = pass.toLocaleString('th-TH');

  els.kpiPassPct.textContent = `${formatPercent(pass, total)} ของรายการที่แสดง`;

  els.kpiFail.textContent = fail.toLocaleString('th-TH');

  els.kpiFailPct.textContent = `${formatPercent(fail, total)} ของรายการที่แสดง`;

  els.kpiAbsent.textContent = absent.toLocaleString('th-TH');

  els.kpiAbsentPct.textContent = `${formatPercent(absent, total)} ของรายการที่แสดง`;

  els.kpiAvg.textContent = avg;

}



function renderMobileCards(items) {

  if (!items.length) {

    els.mobileCards.innerHTML = `<div class="bg-white rounded-2xl p-8 text-center text-slate-400 border border-slate-200">ไม่พบข้อมูลตามตัวกรองของหลักสูตร ${escapeHtml(activeProgram)}</div>`;

    return;

  }



  els.mobileCards.innerHTML = items.map((item, idx) => {

    const writtenText = item.writtenScore !== null

      ? (item.writtenMax ? `${item.writtenScore}/${item.writtenMax}` : item.writtenScore)

      : '-';

    const interviewText = item.interviewTotal !== null ? item.interviewTotal : '-';



    return `

      <article class="bg-white rounded-2xl p-4 border border-slate-200/90 shadow-sm space-y-3">

        <div class="flex items-start justify-between gap-2">

          <div>

            <div class="text-xs font-semibold text-slate-400">${escapeHtml(item.id || '-')} · คิว ${escapeHtml(item.queue)}</div>

            <h3 class="text-base font-bold text-navy-800 leading-snug mt-0.5">${escapeHtml(item.nameTh || '-')}</h3>

            <div class="text-xs text-slate-500">${escapeHtml(item.category)}</div>

          </div>

          <span class="shrink-0 inline-block text-xs font-bold px-2.5 py-1 rounded-full ${getResultBadgeClass(item.result)}">${escapeHtml(item.result)}</span>

        </div>



        <div class="grid grid-cols-3 gap-2 text-center bg-slate-50 rounded-xl p-2.5 border border-slate-100">

          <div>

            <div class="text-[11px] text-slate-500">ข้อเขียน</div>

            <div class="text-sm font-bold text-slate-700">${escapeHtml(String(writtenText))}</div>

          </div>

          <div class="border-x border-slate-200">

            <div class="text-[11px] text-slate-500">สัมภาษณ์</div>

            <div class="text-sm font-bold text-navy-800">${escapeHtml(String(interviewText))}</div>

          </div>

          <div>

            <div class="text-[11px] text-slate-500">เส้นทาง</div>

            <div class="text-xs font-semibold text-slate-700 truncate px-1">${escapeHtml(item.route || '-')}</div>

          </div>

        </div>



        <button type="button" data-index="${idx}" class="btn-detail w-full py-2.5 rounded-xl bg-navy-800 hover:bg-navy-900 active:scale-[0.99] text-white text-xs font-bold transition flex items-center justify-center gap-1.5">

          <i data-lucide="file-text" class="w-3.5 h-3.5"></i>

          <span>ดูรายละเอียดคะแนนทั้งหมด</span>

        </button>

      </article>

    `;

  }).join('');



  els.mobileCards.querySelectorAll('.btn-detail').forEach((btn) => {

    btn.addEventListener('click', () => openModal(filteredData[Number(btn.dataset.index)]));

  });

}



function renderTable(items) {

  if (!items.length) {

    els.tableBody.innerHTML = `<tr><td colspan="8" class="px-4 py-10 text-center text-slate-400">ไม่พบข้อมูลตามตัวกรองของหลักสูตร ${escapeHtml(activeProgram)}</td></tr>`;

    return;

  }



  els.tableBody.innerHTML = items.map((item, idx) => {

    const writtenText = item.writtenScore !== null

      ? (item.writtenMax ? `${item.writtenScore}/${item.writtenMax}` : item.writtenScore)

      : '-';

    const interviewText = item.interviewTotal !== null ? item.interviewTotal : '-';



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

        <td class="px-4 py-3 whitespace-nowrap text-slate-600">${escapeHtml(item.category)}</td>

        <td class="px-4 py-3 whitespace-nowrap text-center font-medium text-slate-700">${escapeHtml(String(writtenText))}</td>

        <td class="px-4 py-3 whitespace-nowrap text-center font-bold text-navy-800">${escapeHtml(String(interviewText))}</td>

        <td class="px-4 py-3 whitespace-nowrap text-slate-700">${escapeHtml(item.route || '-')}</td>

        <td class="px-4 py-3 whitespace-nowrap text-center">

          <span class="inline-block text-xs font-semibold px-2.5 py-1 rounded-full ${getResultBadgeClass(item.result)}">${escapeHtml(item.result)}</span>

        </td>

        <td class="px-4 py-3 whitespace-nowrap text-center">

          <button type="button" data-index="${idx}" class="btn-detail inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-navy-800 hover:text-white text-navy-800 text-xs font-semibold transition">

            <i data-lucide="eye" class="w-3.5 h-3.5"></i>

            <span>ดูคะแนน</span>

          </button>

        </td>

      </tr>

    `;

  }).join('');



  els.tableBody.querySelectorAll('.btn-detail').forEach((btn) => {

    btn.addEventListener('click', () => openModal(filteredData[Number(btn.dataset.index)]));

  });

}



function openModal(item) {

  if (!item) return;



  els.modalBadge.textContent = `${item.program} · คิว ${item.queue}`;

  els.modalTitle.textContent = `${item.nameTh} (${item.id})`;

  els.modalSubtitle.textContent = `${item.nameEn || '-'} · เลขบัตร: ${item.maskedId} · โต๊ะ: ${item.table} · เวลา: ${item.time}`;



  const detailsHtml = item.details?.length

    ? `

      <div class="space-y-2">

        <div class="flex items-center gap-1.5 text-xs font-bold text-slate-500">

          <i data-lucide="list-checks" class="w-3.5 h-3.5"></i>

          <span>คะแนนย่อยตามเกณฑ์</span>

        </div>

        <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">

          ${item.details.map((d) => `

            <div class="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-slate-50 border border-slate-200/70">

              <span class="text-xs text-slate-600">${escapeHtml(d.label)}</span>

              <span class="text-sm font-bold text-navy-800">${escapeHtml(String(d.value))}</span>

            </div>`).join('')}

        </div>

      </div>`

    : '';



  const photosHtml = item.photos?.length

    ? `

      <div class="space-y-2">

        <div class="flex items-center gap-1.5 text-xs font-bold text-slate-500">

          <i data-lucide="image" class="w-3.5 h-3.5"></i>

          <span>รูปถ่ายหลักฐาน</span>

        </div>

        <div class="flex flex-wrap gap-2">

          ${item.photos.map((p) => `

            <a href="${escapeAttr(p.url)}" target="_blank" rel="noopener noreferrer" class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-aero-50 hover:bg-aero-500 hover:text-white text-aero-600 border border-aero-500/30 text-xs font-semibold transition">

              <i data-lucide="external-link" class="w-3.5 h-3.5"></i>

              <span>${escapeHtml(p.label)}</span>

            </a>`).join('')}

        </div>

      </div>`

    : '';



  els.modalBody.innerHTML = `

    <div class="grid grid-cols-2 sm:grid-cols-4 gap-3">

      <div class="p-3 rounded-xl bg-slate-50 border">

        <div class="flex items-center gap-1 text-xs text-slate-500"><i data-lucide="route" class="w-3 h-3"></i>เส้นทาง</div>

        <div class="font-bold text-navy-800 mt-0.5">${escapeHtml(item.route || '-')}</div>

      </div>

      <div class="p-3 rounded-xl bg-slate-50 border">

        <div class="flex items-center gap-1 text-xs text-slate-500"><i data-lucide="badge-check" class="w-3 h-3"></i>ผลสอบ</div>

        <div class="font-bold text-aero-600 mt-0.5">${escapeHtml(item.result)}</div>

      </div>

      <div class="p-3 rounded-xl bg-slate-50 border">

        <div class="flex items-center gap-1 text-xs text-slate-500"><i data-lucide="pen-line" class="w-3 h-3"></i>รวมข้อเขียน</div>

        <div class="font-bold text-navy-800 mt-0.5">${item.writtenScore ?? '-'}</div>

      </div>

      <div class="p-3 rounded-xl bg-slate-50 border">

        <div class="flex items-center gap-1 text-xs text-slate-500"><i data-lucide="mic" class="w-3 h-3"></i>รวมสัมภาษณ์</div>

        <div class="font-bold text-navy-800 mt-0.5">${item.interviewTotal ?? '-'}</div>

      </div>

    </div>

    ${detailsHtml}

    <div class="p-3 rounded-xl bg-slate-50 border">

      <div class="flex items-center gap-1.5 text-xs font-bold text-slate-500">

        <i data-lucide="users" class="w-3.5 h-3.5"></i>

        <span>กรรมการผู้ประเมิน</span>

      </div>

      <div class="mt-1 whitespace-pre-line">${escapeHtml(item.committee)}</div>

    </div>

    <div class="p-3 rounded-xl bg-amber-50/70 border border-amber-200">

      <div class="flex items-center gap-1.5 text-xs font-bold text-amber-800">

        <i data-lucide="message-square" class="w-3.5 h-3.5"></i>

        <span>ข้อเสนอแนะกรรมการ</span>

      </div>

      <div class="mt-1 whitespace-pre-line">${escapeHtml(item.comment)}</div>

    </div>

    ${photosHtml}

  `;



  els.detailModal.classList.remove('hidden');

  renderIcons();

}



function closeModal() {

  els.detailModal.classList.add('hidden');

}



function exportActiveProgramCsv() {

  if (!filteredData.length) {

    showAlert(`ไม่มีข้อมูลสำหรับ Export ในหลักสูตร ${activeProgram}`, 'warn');

    return;

  }



  const headers = ['หลักสูตร', 'รหัสผู้สมัคร', 'คิว', 'ชื่อ-สกุล', 'ประเภท', 'เส้นทาง', 'ผลสอบ', 'รวมข้อเขียน', 'รวมสัมภาษณ์', 'โต๊ะสัมภาษณ์'];

  const rows = filteredData.map((d) => [d.program, d.id, d.queue, d.nameTh, d.category, d.route, d.result, d.writtenScore ?? '', d.interviewTotal ?? '', d.table]);

  const csv = '\uFEFF' + [headers, ...rows].map((r) => r.map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`).join(',')).join('\n');



  const a = document.createElement('a');

  a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8;' }));

  a.download = `score-interview-${activeProgram}-${new Date().toISOString().slice(0, 10)}.csv`;

  a.click();

}



function getResultBadgeClass(result) {

  const val = String(result || '').trim();

  if (val === 'ผ่าน') return 'bg-emerald-100 text-emerald-800';

  if (val === 'ไม่ผ่าน') return 'bg-rose-100 text-rose-800';

  if (val === 'ขาดสอบ') return 'bg-amber-100 text-amber-800';

  if (val === 'ประเมินแล้ว') return 'bg-sky-100 text-sky-800';

  return 'bg-slate-100 text-slate-600';

}



function uniqueSorted(arr) {

  return [...new Set(arr)].sort((a, b) => a.localeCompare(b, 'th'));

}



function updateTimestamp(isoString, fromCache) {

  if (!isoString) return;

  const d = new Date(isoString);

  els.lastUpdated.textContent = `อัปเดตล่าสุด: ${Number.isNaN(d.getTime()) ? isoString : d.toLocaleString('th-TH', { dateStyle: 'short', timeStyle: 'short' })}${fromCache ? ' (แคช)' : ''}`;

}



function saveCache(payload) {

  try { localStorage.setItem(CACHE_KEY, JSON.stringify(payload)); } catch (_) {}

}



function readCache() {

  try { return JSON.parse(localStorage.getItem(CACHE_KEY) || 'null'); } catch (_) { return null; }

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

  return String(str ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');

}



function escapeAttr(str) {

  return escapeHtml(str);

}



init();
