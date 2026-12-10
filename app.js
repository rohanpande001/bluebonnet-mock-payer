/* Bluebonnet Health Plan — MOCK payer portal (synthetic demo data only).
   No backend. All state lives in localStorage under keys prefixed "bb_". */
(function () {
  'use strict';

  // ---------- Constants (all fictional) ----------
  var DEMO_USER = 'demo.user';
  var DEMO_PASS = 'Bluebonnet#Demo1';
  var K = { session: 'bb_session', requests: 'bb_requests', counter: 'bb_counter', seeded: 'bb_seeded_v1' };

  var PRACTICE = {
    name: 'Lone Star Breast Oncology',
    address: '100 Example Blvd, Suite 200, Austin, TX 00000 (fictional)',
    phone: '(555) 010-0199',
    provider: 'Dr. Alex Demo, MD',
    npi: '1234567893'
  };

  var MEMBERS = [
    { id: 'BBH-100001', name: 'Jane Sample', dob: '1968-04-12', mrn: 'M100001', plan: 'Bluebonnet Gold PPO (fictional)' },
    { id: 'BBH-100002', name: 'Maria Testcase', dob: '1975-09-30', mrn: 'M100002', plan: 'Bluebonnet Silver HMO (fictional)' },
    { id: 'BBH-100003', name: 'Linda Placeholder', dob: '1959-01-22', mrn: 'M100003', plan: 'Bluebonnet Medicare Advantage (fictional)' },
    { id: 'BBH-100004', name: 'Ann Example', dob: '1982-06-05', mrn: 'M100004', plan: 'Bluebonnet Gold PPO (fictional)' },
    { id: 'BBH-100005', name: 'Rosa Fictitious', dob: '1964-11-18', mrn: 'M100005', plan: 'Bluebonnet Bronze EPO (fictional)' }
  ];

  var DRUGS = {
    enhertu: { label: 'Trastuzumab deruxtecan (Enhertu)', code: 'J9358', policy: 'BB-ONC-0420', policyTitle: 'Antibody–Drug Conjugates in Breast Cancer', okHer2: ['positive', 'low', 'ultralow'] },
    kisqali: { label: 'Ribociclib (Kisqali)', code: 'NDC (oral)', policy: 'BB-ONC-0377', policyTitle: 'CDK4/6 Inhibitors in HR+ Breast Cancer', okHer2: ['negative', 'low', 'ultralow'] }
  };

  var ICD10 = {
    'C50.911': 'Malignant neoplasm of unspecified site of right female breast',
    'C50.912': 'Malignant neoplasm of unspecified site of left female breast',
    'C50.919': 'Malignant neoplasm of unspecified site of unspecified female breast',
    'C50.411': 'Malignant neoplasm of upper-outer quadrant of right female breast',
    'C50.412': 'Malignant neoplasm of upper-outer quadrant of left female breast',
    'C50.211': 'Malignant neoplasm of upper-inner quadrant of right female breast'
  };

  var HER2 = {
    positive: 'HER2-positive (IHC 3+ or ISH amplified)',
    low: 'HER2-low (IHC 1+ or IHC 2+/ISH-negative)',
    ultralow: 'HER2-ultralow (IHC 0 with membrane staining)',
    negative: 'HER2-negative (IHC 0)',
    not_documented: 'Not documented / pending'
  };

  var HR = { positive: 'HR-positive (ER+ and/or PR+)', negative: 'HR-negative (ER-/PR-)', unknown: 'Unknown' };

  var THERAPIES = {
    trastuzumab: 'Trastuzumab', pertuzumab: 'Pertuzumab', tdm1: 'Ado-trastuzumab emtansine (T-DM1)',
    taxane: 'Taxane chemotherapy', anthracycline: 'Anthracycline chemotherapy', capecitabine: 'Capecitabine',
    ai: 'Aromatase inhibitor', tamoxifen: 'Tamoxifen', fulvestrant: 'Fulvestrant', cdk46: 'CDK4/6 inhibitor'
  };

  var LINES = { adjuvant: 'Adjuvant / early-stage', first: 'First-line metastatic', second: 'Second-line metastatic or later' };

  var STATUS = {
    'Submitted': 'submitted', 'In review': 'in-review', 'Pended': 'pended', 'Approved': 'approved', 'Denied': 'denied',
    'Appeal submitted': 'appeal-submitted', 'Appeal in review': 'appeal-in-review', 'Appeal approved': 'appeal-approved', 'Appeal denied': 'appeal-denied'
  };

  // ---------- Utilities ----------
  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function load(k, d) { try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } }
  function save(k, v) { localStorage.setItem(k, JSON.stringify(v)); }
  function nowIso() { return new Date().toISOString(); }
  function addDays(iso, n) { var d = new Date(iso); d.setDate(d.getDate() + n); return d.toISOString(); }
  function fmtDate(iso) { if (!iso) return '—'; var d = new Date(iso.length === 10 ? iso + 'T12:00:00' : iso); return d.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' }); }
  function fmtDateTime(iso) { return new Date(iso).toLocaleString('en-US', { year: 'numeric', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }); }
  function qp(name) { return new URLSearchParams(location.search).get(name); }
  function member(id) { id = (id || '').trim().toUpperCase(); for (var i = 0; i < MEMBERS.length; i++) if (MEMBERS[i].id === id) return MEMBERS[i]; return null; }
  function statusSlug(s) { return STATUS[s] || 'submitted'; }
  function badge(s, id) { return '<span class="badge"' + (id ? ' id="' + id + '"' : '') + ' data-status="' + statusSlug(s) + '">' + esc(s) + '</span>'; }
  function toast(msg) { var t = document.createElement('div'); t.className = 'toast'; t.id = 'toast'; t.setAttribute('role', 'status'); t.textContent = msg; document.body.appendChild(t); setTimeout(function () { t.remove(); }, 3500); }

  // ---------- Data ----------
  function seed() {
    var base = '2026-12-01T15:00:00.000Z';
    var reqs = [
      mk('BBH-PA-2026-100101', 'BBH-100002', 'kisqali', 'C50.912', 'negative', 'positive', ['ai'], 'first',
        'Postmenopausal patient with HR+/HER2-negative metastatic breast cancer; ribociclib plus aromatase inhibitor requested as first-line therapy. Synthetic case.',
        [['Submitted', base], ['In review', addDays(base, 1)], ['Approved', addDays(base, 2)]]),
      mk('BBH-PA-2026-100102', 'BBH-100003', 'enhertu', 'C50.411', 'low', 'positive', ['taxane', 'ai', 'cdk46'], 'second',
        'HER2-low metastatic disease progressing after endocrine therapy plus CDK4/6 inhibitor and one line of chemotherapy. Synthetic case.',
        [['Submitted', addDays(base, 5)], ['In review', addDays(base, 6)]]),
      mk('BBH-PA-2026-100103', 'BBH-100005', 'enhertu', 'C50.919', 'not_documented', 'unknown', [], 'second',
        'Requesting trastuzumab deruxtecan for metastatic breast cancer. Pathology pending. Synthetic case.',
        [['Submitted', addDays(base, 3)], ['In review', addDays(base, 3)], ['Pended', addDays(base, 4)], ['Denied', addDays(base, 7)]])
    ];
    reqs[0].authNumber = 'BBH-AUTH-77001';
    var ev = evaluate(reqs[2]); reqs[2].requestedInfo = ev.missing; reqs[2].denialReasons = ev.reasons.concat(['Requested additional information was not received by the due date.']);
    save(K.requests, reqs);
    save(K.counter, 100200);
    localStorage.setItem(K.seeded, '1');
  }
  function mk(ref, mid, drug, icd, her2, hr, prior, line, rationale, hist) {
    var m = member(mid);
    return {
      ref: ref, memberId: mid, memberName: m.name, dob: m.dob, mrn: m.mrn, plan: m.plan,
      providerName: PRACTICE.provider, npi: PRACTICE.npi, practice: PRACTICE.name,
      drug: drug, icd10: icd, her2: her2, hr: hr, priorTherapies: prior, priorDetails: '', line: line,
      dose: '', startDate: '', urgency: 'standard', rationale: rationale, attachments: [],
      createdAt: hist[0][1], status: hist[hist.length - 1][0],
      history: hist.map(function (h) { return { status: h[0], at: h[1], note: defaultNote(h[0]) }; }),
      requestedInfo: [], denialReasons: [], appeal: null
    };
  }
  function defaultNote(s) {
    return { 'Submitted': 'Request received via provider portal.', 'In review': 'Clinical review started by utilization management (simulated).',
      'Pended': 'Additional information requested from provider.', 'Approved': 'Request approved per medical policy criteria.',
      'Denied': 'Request denied. Denial letter issued.' }[s] || '';
  }
  function ensureSeed() {
    if (!localStorage.getItem(K.seeded)) { seed(); return; }
    // One-time fix for browsers seeded before MRNs moved from MRN-000N to M10000N: refresh each stored request's MRN from its member.
    var r = load(K.requests, []), changed = false;
    r.forEach(function (q) { var m = member(q.memberId); if (m && q.mrn !== m.mrn) { q.mrn = m.mrn; changed = true; } });
    if (changed) save(K.requests, r);
  }
  function allReqs() { ensureSeed(); return load(K.requests, []); }
  function getReq(ref) { var r = allReqs(); for (var i = 0; i < r.length; i++) if (r[i].ref === ref) return r[i]; return null; }
  function putReq(req) { var r = allReqs(), found = false; for (var i = 0; i < r.length; i++) if (r[i].ref === req.ref) { r[i] = req; found = true; } if (!found) r.unshift(req); save(K.requests, r); }
  function nextRef(prefix) { var c = load(K.counter, 100200) + 1; save(K.counter, c); return prefix + '-2026-' + c; }
  function resetDemo() { Object.keys(localStorage).forEach(function (k) { if (k.indexOf('bb_') === 0 && k !== K.session) localStorage.removeItem(k); }); seed(); }

  // ---------- Deterministic decision rules (fictional) ----------
  // Missing documentation: HER2 "not documented" or no prior therapy listed.
  // Clinical mismatch: Enhertu requires HER2-positive/low/ultralow; Kisqali requires HER2-negative/low/ultralow and HR-positive.
  function evaluate(src) {
    var missing = [], reasons = [], d = DRUGS[src.drug];
    if (!src.her2 || src.her2 === 'not_documented') missing.push('HER2 status documentation (IHC/ISH pathology report)');
    if (!src.priorTherapies || src.priorTherapies.length === 0) missing.push('Prior therapy documentation (agents, dates, and response)');
    missing.forEach(function (m) { reasons.push('Required documentation not provided: ' + m + '.'); });
    if (d && src.her2 && src.her2 !== 'not_documented' && d.okHer2.indexOf(src.her2) === -1)
      reasons.push('Documented HER2 status (' + HER2[src.her2] + ') does not meet coverage criteria for ' + d.label + ' under fictional policy ' + d.policy + '.');
    if (src.drug === 'kisqali' && src.hr === 'negative')
      reasons.push('Hormone-receptor-negative disease does not meet coverage criteria for ' + d.label + ' under fictional policy ' + d.policy + '.');
    return { missing: missing, reasons: reasons, ok: reasons.length === 0 };
  }

  function addHistory(req, status, note) { req.status = status; req.history.push({ status: status, at: nowIso(), note: note || defaultNote(status) }); }

  function simulate(req) {
    var ev;
    switch (req.status) {
      case 'Submitted': addHistory(req, 'In review'); break;
      case 'In review':
        ev = evaluate(req);
        if (ev.missing.length) { req.requestedInfo = ev.missing; req.pendDue = addDays(nowIso(), 3); addHistory(req, 'Pended', 'More information requested: ' + ev.missing.join('; ') + '.'); }
        else if (!ev.ok) { req.denialReasons = ev.reasons; req.decisionAt = nowIso(); addHistory(req, 'Denied'); }
        else { approve(req); }
        break;
      case 'Pended':
        ev = evaluate(req);
        if (!ev.ok) {
          req.denialReasons = ev.reasons.concat(ev.missing.length ? ['Requested additional information was not received by the due date.'] : []);
          req.decisionAt = nowIso(); addHistory(req, 'Denied');
        } else approve(req);
        break;
      case 'Appeal submitted': addHistory(req, 'Appeal in review', 'Appeal assigned to an independent (simulated) physician reviewer.'); break;
      case 'Appeal in review':
        ev = evaluate(Object.assign({}, req, req.appeal.updated));
        req.appeal.decisionAt = nowIso();
        if (ev.ok) { req.authNumber = req.authNumber || ('BBH-AUTH-' + req.ref.slice(-6)); addHistory(req, 'Appeal approved', 'Appeal approved — original denial overturned. Authorization ' + req.authNumber + ' issued.'); }
        else { req.appeal.upheldReasons = ev.reasons; addHistory(req, 'Appeal denied', 'Appeal denied — original decision upheld.'); }
        break;
      default: return false;
    }
    putReq(req); return true;
  }
  function approve(req) { req.authNumber = 'BBH-AUTH-' + req.ref.slice(-6); req.decisionAt = nowIso(); req.validThrough = addDays(nowIso(), 180); addHistory(req, 'Approved', 'Approved per fictional medical policy ' + DRUGS[req.drug].policy + '. Authorization ' + req.authNumber + '.'); }

  // ---------- Session / chrome ----------
  function loggedIn() { return !!load(K.session, null); }
  function requireAuth() { if (!loggedIn()) { location.replace('index.html?next=' + encodeURIComponent(location.pathname.split('/').pop() + location.search)); return false; } return true; }

  function renderHeader(active) {
    var h = $('site-header'); if (!h) return;
    var s = load(K.session, null);
    var nav = s ? (
      '<nav class="main-nav" aria-label="Main">' +
      '<a id="nav-dashboard" href="dashboard.html"' + (active === 'dashboard' ? ' aria-current="page"' : '') + '>Dashboard</a>' +
      '<a id="nav-new-pa" href="new-pa.html"' + (active === 'new-pa' ? ' aria-current="page"' : '') + '>New prior authorization</a>' +
      '<a id="reset-demo-link" href="#reset" data-action="reset">Reset demo data</a>' +
      '<span class="user-chip" id="current-user">Signed in: ' + esc(s.user) + '</span>' +
      '<button type="button" id="logout-btn">Sign out</button></nav>'
    ) : '<nav class="main-nav" aria-label="Main"><a id="reset-demo-link" href="#reset" data-action="reset">Reset demo data</a></nav>';
    h.innerHTML = '<div class="header-inner"><a class="brand" id="brand-home" href="' + (s ? 'dashboard.html' : 'index.html') + '">' + logo() +
      '<span>Bluebonnet Health Plan<small>Provider Portal · MOCK / fictional payer</small></span></a>' + nav + '</div>';
    var lo = $('logout-btn'); if (lo) lo.addEventListener('click', function () { localStorage.removeItem(K.session); location.href = 'index.html'; });
    document.querySelectorAll('[data-action="reset"]').forEach(function (a) {
      a.addEventListener('click', function (e) { e.preventDefault(); resetDemo(); sessionStorage.setItem('bb_toast', 'Demo data reset to the original synthetic records.'); location.href = loggedIn() ? 'dashboard.html' : 'index.html'; });
    });
  }
  function logo() {
    return '<svg width="34" height="34" viewBox="0 0 34 34" aria-hidden="true" focusable="false"><circle cx="17" cy="17" r="16" fill="#fff"/>' +
      '<path d="M17 6c3 4 3 7 0 10-3-3-3-6 0-10z" fill="#6a55c9"/><path d="M8 13c4 0 7 2 9 5-4 1-7 0-9-5z" fill="#2a3f8f"/>' +
      '<path d="M26 13c-4 0-7 2-9 5 4 1 7 0 9-5z" fill="#2a3f8f"/><rect x="16" y="18" width="2" height="10" fill="#1e7a46"/></svg>';
  }

  function options(map, selected, placeholder) {
    var out = placeholder ? '<option value="">' + esc(placeholder) + '</option>' : '';
    Object.keys(map).forEach(function (k) { var lbl = typeof map[k] === 'string' ? map[k] : map[k].label; out += '<option value="' + k + '"' + (k === selected ? ' selected' : '') + '>' + esc(k.indexOf('C50') === 0 ? k + ' — ' + lbl : lbl) + '</option>'; });
    return out;
  }
  function therapyChecks(container, prefix, selected) {
    selected = selected || [];
    container.innerHTML = Object.keys(THERAPIES).map(function (k) {
      var id = prefix + '-prior-' + k;
      return '<label class="check" for="' + id + '"><input type="checkbox" id="' + id + '" name="priorTherapies" value="' + k + '"' + (selected.indexOf(k) > -1 ? ' checked' : '') + '> ' + esc(THERAPIES[k]) + '</label>';
    }).join('');
  }
  function checkedValues(container) { return Array.prototype.map.call(container.querySelectorAll('input[type=checkbox]:checked'), function (c) { return c.value; }); }
  function fileNames(input) { return input && input.files ? Array.prototype.map.call(input.files, function (f) { return f.name; }) : []; }

  function setErr(fieldId, msg) {
    var f = $(fieldId), e = $(fieldId + '-error');
    if (f) { if (msg) f.setAttribute('aria-invalid', 'true'); else f.removeAttribute('aria-invalid'); }
    if (e) e.textContent = msg || '';
  }
  function showSummary(boxId, errs) {
    var box = $(boxId);
    if (!errs.length) { box.hidden = true; box.innerHTML = ''; return; }
    box.hidden = false;
    box.innerHTML = '<strong>Please fix ' + errs.length + ' problem' + (errs.length > 1 ? 's' : '') + ':</strong><ul>' +
      errs.map(function (e) { return '<li><a href="#' + e[0] + '">' + esc(e[1]) + '</a></li>'; }).join('') + '</ul>';
    box.focus();
  }

  // ---------- Pages ----------
  var pages = {};

  pages.login = function () {
    renderHeader('login');
    if (loggedIn()) { location.replace('dashboard.html'); return; }
    $('login-form').addEventListener('submit', function (e) {
      e.preventDefault();
      var u = $('login-username').value.trim(), p = $('login-password').value, err = $('login-error');
      if (u === DEMO_USER && p === DEMO_PASS) {
        save(K.session, { user: u, at: nowIso() }); ensureSeed();
        var next = qp('next'); location.href = next && /^[a-z-]+\.html/.test(next) ? next : 'dashboard.html';
      } else {
        err.hidden = false;
        err.textContent = (!u || !p) ? 'Enter both a username and a password.' : 'Invalid username or password. Use the demo credentials shown above.';
        $('login-password').setAttribute('aria-invalid', 'true'); $('login-password').value = ''; $('login-password').focus();
      }
    });
  };

  pages.dashboard = function () {
    if (!requireAuth()) return; renderHeader('dashboard');
    var reqs = allReqs();
    function count(fn) { return reqs.filter(fn).length; }
    $('stat-total').textContent = reqs.length;
    $('stat-open').textContent = count(function (r) { return ['Submitted', 'In review', 'Pended', 'Appeal submitted', 'Appeal in review'].indexOf(r.status) > -1; });
    $('stat-approved').textContent = count(function (r) { return r.status === 'Approved' || r.status === 'Appeal approved'; });
    $('stat-denied').textContent = count(function (r) { return r.status === 'Denied' || r.status === 'Appeal denied'; });
    $('auth-table-body').innerHTML = reqs.length ? reqs.map(function (r) {
      return '<tr id="auth-row-' + r.ref + '" data-ref="' + r.ref + '" data-status="' + statusSlug(r.status) + '">' +
        '<td><a class="ref" id="auth-link-' + r.ref + '" href="status.html?ref=' + r.ref + '">' + r.ref + '</a></td>' +
        '<td>' + esc(r.memberName) + '<br><span class="hint">' + esc(r.memberId) + '</span></td>' +
        '<td>' + esc(DRUGS[r.drug].label) + '</td><td>' + fmtDate(r.createdAt) + '</td><td>' + badge(r.status) + '</td></tr>';
    }).join('') : '<tr><td colspan="5">No authorizations yet.</td></tr>';

    function renderMembers(list) {
      $('member-results').hidden = false;
      $('member-results-count').textContent = list.length + ' member' + (list.length === 1 ? '' : 's') + ' found';
      $('member-results-body').innerHTML = list.length ? list.map(function (m) {
        return '<tr id="member-row-' + m.id + '"><td class="ref">' + m.id + '</td><td>' + esc(m.name) + '</td><td>' + fmtDate(m.dob) + '</td><td>' + m.mrn + '</td><td>' + esc(m.plan) + '<br><span class="hint">Eligibility: Active (simulated)</span></td>' +
          '<td><a class="btn btn-secondary" id="start-pa-' + m.id + '" href="new-pa.html?member=' + m.id + '">Start PA</a></td></tr>';
      }).join('') : '<tr><td colspan="6">No matching synthetic member. Try “Jane”, “M100001”, or “BBH-100001”.</td></tr>';
    }
    $('member-lookup-form').addEventListener('submit', function (e) {
      e.preventDefault();
      var q = $('member-search').value.trim().toLowerCase();
      renderMembers(MEMBERS.filter(function (m) { return !q || m.id.toLowerCase().indexOf(q) > -1 || m.name.toLowerCase().indexOf(q) > -1 || m.mrn.toLowerCase().indexOf(q) > -1; }));
    });
  };

  pages.newpa = function () {
    if (!requireAuth()) return; renderHeader('new-pa');
    $('pa-drug').innerHTML = options(DRUGS, qp('drug') || '', 'Select a drug…');
    $('pa-icd10').innerHTML = options(ICD10, '', 'Select a diagnosis code…');
    $('pa-her2-status').innerHTML = options(HER2, '', 'Select HER2 status…');
    $('pa-hr-status').innerHTML = options(HR, '', 'Select HR status…');
    $('pa-line-of-therapy').innerHTML = options(LINES, '', 'Select line of therapy…');
    therapyChecks($('pa-prior-therapies'), 'pa', []);
    $('pa-provider-name').value = PRACTICE.provider; $('pa-npi').value = PRACTICE.npi; $('pa-practice').value = PRACTICE.name;
    var pre = member(qp('member'));
    if (pre) { $('pa-member-id').value = pre.id; $('pa-dob').value = pre.dob; }
    function verify() {
      var m = member($('pa-member-id').value), out = $('pa-member-verified');
      if (m && $('pa-dob').value === m.dob) { out.className = 'alert alert-ok'; out.textContent = 'Member verified: ' + m.name + ' (' + m.mrn + ') — ' + m.plan + '. Eligibility active (simulated).'; out.hidden = false; }
      else { out.hidden = true; }
    }
    $('pa-member-id').addEventListener('input', verify); $('pa-dob').addEventListener('change', verify); $('pa-dob').addEventListener('input', verify); verify();
    $('pa-attachments').addEventListener('change', function () { var n = fileNames(this); $('pa-attachments-list').textContent = n.length ? 'Selected (not uploaded — demo placeholder): ' + n.join(', ') : ''; });

    $('pa-form').addEventListener('submit', function (e) {
      e.preventDefault();
      var errs = [];
      function chk(id, cond, msg) { if (!cond) { errs.push([id, msg]); setErr(id, msg); } else setErr(id, ''); }
      var mid = $('pa-member-id').value.trim().toUpperCase(), m = member(mid), dob = $('pa-dob').value;
      chk('pa-member-id', /^BBH-\d{6}$/.test(mid) && !!m, !mid ? 'Enter the member ID.' : (!/^BBH-\d{6}$/.test(mid) ? 'Member ID must look like BBH-100001.' : 'Member ID not found in Bluebonnet (synthetic) eligibility.'));
      chk('pa-dob', !!dob && (!m || m.dob === dob), !dob ? 'Enter the member date of birth.' : 'Date of birth does not match the member record.');
      chk('pa-provider-name', $('pa-provider-name').value.trim().length > 1, 'Enter the requesting provider name.');
      chk('pa-npi', /^\d{10}$/.test($('pa-npi').value.trim()), 'NPI must be exactly 10 digits.');
      chk('pa-drug', !!$('pa-drug').value, 'Select the requested drug.');
      chk('pa-icd10', !!$('pa-icd10').value, 'Select a primary ICD-10 diagnosis code.');
      chk('pa-her2-status', !!$('pa-her2-status').value, 'Select HER2 status (choose “Not documented / pending” if unavailable).');
      chk('pa-clinical-rationale', $('pa-clinical-rationale').value.trim().length >= 20, 'Clinical rationale must be at least 20 characters.');
      chk('pa-attest', $('pa-attest').checked, 'Confirm the attestation to submit.');
      showSummary('pa-error-summary', errs);
      if (errs.length) return;
      var req = {
        ref: nextRef('BBH-PA'), memberId: m.id, memberName: m.name, dob: m.dob, mrn: m.mrn, plan: m.plan,
        providerName: $('pa-provider-name').value.trim(), npi: $('pa-npi').value.trim(), practice: $('pa-practice').value.trim(),
        drug: $('pa-drug').value, icd10: $('pa-icd10').value, her2: $('pa-her2-status').value, hr: $('pa-hr-status').value || 'unknown',
        priorTherapies: checkedValues($('pa-prior-therapies')), priorDetails: $('pa-prior-therapy-details').value.trim(),
        line: $('pa-line-of-therapy').value, dose: $('pa-dose').value.trim(), startDate: $('pa-start-date').value,
        urgency: (document.querySelector('input[name=urgency]:checked') || {}).value || 'standard',
        rationale: $('pa-clinical-rationale').value.trim(), attachments: fileNames($('pa-attachments')),
        createdAt: nowIso(), status: 'Submitted', history: [], requestedInfo: [], denialReasons: [], appeal: null
      };
      req.history.push({ status: 'Submitted', at: req.createdAt, note: defaultNote('Submitted') });
      putReq(req);
      location.href = 'confirmation.html?ref=' + encodeURIComponent(req.ref);
    });
  };

  pages.confirmation = function () {
    if (!requireAuth()) return; renderHeader('');
    var r = getReq(qp('ref'));
    if (!r) { $('confirmation-body').innerHTML = '<div class="alert alert-error" role="alert">Request not found.</div>'; return; }
    $('confirmation-ref-number').textContent = r.ref;
    $('confirmation-summary').innerHTML = '<dt>Member</dt><dd>' + esc(r.memberName) + ' (' + r.memberId + ')</dd><dt>Drug</dt><dd>' + esc(DRUGS[r.drug].label) +
      '</dd><dt>Diagnosis</dt><dd>' + r.icd10 + ' — ' + esc(ICD10[r.icd10]) + '</dd><dt>Submitted</dt><dd>' + fmtDateTime(r.createdAt) + '</dd><dt>Status</dt><dd>' + badge(r.status) + '</dd>';
    $('view-status-link').href = 'status.html?ref=' + encodeURIComponent(r.ref);
  };

  pages.status = function () {
    if (!requireAuth()) return; renderHeader('');
    var r = getReq(qp('ref'));
    if (!r) { $('status-body').innerHTML = '<div class="alert alert-error" role="alert">Request not found. <a href="dashboard.html">Back to dashboard</a></div>'; return; }
    render();
    function render() {
      r = getReq(r.ref);
      var d = DRUGS[r.drug];
      $('status-ref').textContent = r.ref;
      $('status-badge-wrap').innerHTML = badge(r.status, 'status-badge');
      $('status-current-text').textContent = r.status;
      // Timeline
      var steps = ['Submitted', 'In review', 'Pended', 'Decision'];
      if (r.appeal) steps = steps.concat(['Appeal submitted', 'Appeal in review', 'Appeal decision']);
      var reached = r.history.map(function (h) { return h.status; });
      var cur = r.status;
      $('status-timeline').innerHTML = steps.map(function (s, i) {
        var label = s, cls = '';
        if (s === 'Decision') { var dec = reached.indexOf('Approved') > -1 ? 'Approved' : (reached.indexOf('Denied') > -1 ? 'Denied' : null); if (dec) { label = dec; cls = (cur === dec ? 'current ' : 'done ') + (dec === 'Approved' ? 'good' : 'bad'); } else label = 'Approved / Denied'; }
        else if (s === 'Appeal decision') { var ad = reached.indexOf('Appeal approved') > -1 ? 'Appeal approved' : (reached.indexOf('Appeal denied') > -1 ? 'Appeal denied' : null); if (ad) { label = ad; cls = 'current ' + (ad === 'Appeal approved' ? 'good' : 'bad'); } }
        else if (s === cur) cls = 'current';
        else if (reached.indexOf(s) > -1) cls = 'done';
        else if (s === 'Pended') label = 'Pended (if info needed)';
        return '<li id="timeline-step-' + (i + 1) + '" class="' + cls + '"' + (cls.indexOf('current') > -1 ? ' aria-current="step"' : '') + '>' + esc(label) + '</li>';
      }).join('');
      // Details
      $('status-details').innerHTML =
        '<dt>Member</dt><dd id="detail-member">' + esc(r.memberName) + ' · ' + r.memberId + ' · DOB ' + fmtDate(r.dob) + ' · ' + r.mrn + '</dd>' +
        '<dt>Plan</dt><dd>' + esc(r.plan) + '</dd>' +
        '<dt>Requesting provider</dt><dd>' + esc(r.providerName) + ' (NPI ' + esc(r.npi) + ') · ' + esc(r.practice) + '</dd>' +
        '<dt>Drug</dt><dd id="detail-drug">' + esc(d.label) + ' · ' + d.code + (r.dose ? ' · ' + esc(r.dose) : '') + '</dd>' +
        '<dt>Diagnosis</dt><dd>' + r.icd10 + ' — ' + esc(ICD10[r.icd10]) + '</dd>' +
        '<dt>HER2 status</dt><dd id="detail-her2">' + esc(HER2[r.her2] || '—') + '</dd>' +
        '<dt>HR status</dt><dd>' + esc(HR[r.hr] || '—') + '</dd>' +
        '<dt>Line of therapy</dt><dd>' + esc(LINES[r.line] || '—') + '</dd>' +
        '<dt>Prior therapies</dt><dd id="detail-prior">' + (r.priorTherapies.length ? r.priorTherapies.map(function (k) { return esc(THERAPIES[k]); }).join(', ') : '<em>None documented</em>') + (r.priorDetails ? '<br><span class="hint">' + esc(r.priorDetails) + '</span>' : '') + '</dd>' +
        '<dt>Urgency</dt><dd>' + (r.urgency === 'urgent' ? 'Urgent (72h)' : 'Standard') + '</dd>' +
        '<dt>Attachments</dt><dd>' + (r.attachments.length ? esc(r.attachments.join(', ')) + ' <span class="hint">(placeholder — not uploaded)</span>' : '<em>None</em>') + '</dd>' +
        '<dt>Clinical rationale</dt><dd>' + esc(r.rationale) + '</dd>';
      $('status-history').innerHTML = r.history.slice().reverse().map(function (h) { return '<li><time datetime="' + h.at + '">' + fmtDateTime(h.at) + '</time>' + badge(h.status) + ' ' + esc(h.note) + '</li>'; }).join('');
      // Decision panel
      var p = $('decision-panel'), html = '';
      if (r.status === 'Pended') {
        html = '<div class="alert alert-warn" id="pended-notice" role="status"><strong>More information requested.</strong> Respond by ' + fmtDate(r.pendDue) + ' (simulated):<ul>' +
          r.requestedInfo.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul></div>';
      } else if (r.status === 'Approved' || r.status === 'Appeal approved') {
        html = '<div class="alert alert-ok" id="approval-notice" role="status"><strong>' + esc(r.status) + '.</strong> Authorization number <span class="ref" id="approval-auth-number">' + esc(r.authNumber) + '</span>' +
          (r.validThrough ? ', valid through ' + fmtDate(r.validThrough) : '') + '. (Synthetic — not a real authorization.)</div>';
      } else if (r.status === 'Denied') {
        html = '<div class="alert alert-error" id="denial-notice" role="status"><strong>Denied.</strong><ul>' + r.denialReasons.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul></div>' +
          '<div class="btn-row"><a class="btn btn-danger" id="view-denial-letter-link" href="denial.html?ref=' + r.ref + '">View denial letter</a>' +
          '<a class="btn btn-accent" id="start-appeal-link" href="appeal.html?ref=' + r.ref + '">Submit an appeal</a></div>';
      } else if (r.status === 'Appeal denied') {
        html = '<div class="alert alert-error" id="appeal-denied-notice" role="status"><strong>Appeal denied — original decision upheld.</strong><ul>' + (r.appeal.upheldReasons || []).map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul></div>' +
          '<div class="btn-row"><a class="btn btn-secondary" id="view-denial-letter-link" href="denial.html?ref=' + r.ref + '">View original denial letter</a></div>';
      } else if (r.status.indexOf('Appeal') === 0) {
        html = '<div class="alert alert-info" id="appeal-notice" role="status">Appeal <span class="ref" id="status-appeal-ref">' + esc(r.appeal.ref) + '</span> received ' + fmtDate(r.appeal.submittedAt) + '. ' + esc(r.appeal.type === 'expedited' ? 'Expedited review (72h).' : 'Standard review (30 days).') + '</div>' +
          '<div class="btn-row"><a class="btn btn-secondary" id="view-denial-letter-link" href="denial.html?ref=' + r.ref + '">View original denial letter</a></div>';
      } else {
        html = '<p class="hint" id="decision-pending-text">No decision yet. Use “Simulate payer decision” to advance this request.</p>';
      }
      p.innerHTML = html;
      $('pend-response').hidden = r.status !== 'Pended';
      if (r.status === 'Pended') {
        $('respond-her2-status').innerHTML = options(HER2, r.her2, 'Select HER2 status…');
        therapyChecks($('respond-prior-therapies'), 'respond', r.priorTherapies);
      }
      var final = ['Approved', 'Denied', 'Appeal approved', 'Appeal denied'].indexOf(r.status) > -1;
      var btn = $('simulate-decision-btn');
      btn.disabled = final;
      btn.setAttribute('aria-disabled', final ? 'true' : 'false');
      btn.textContent = final ? 'Decision issued' : 'Simulate payer decision';
      $('simulate-next-hint').textContent = final ? (r.status === 'Denied' ? 'Final decision. You can submit an appeal.' : 'Final decision.') : 'Next step: ' + nextStepText(r);
    }
    function nextStepText(r) {
      var ev = evaluate(r.status.indexOf('Appeal') === 0 ? Object.assign({}, r, r.appeal.updated) : r);
      switch (r.status) {
        case 'Submitted': return 'move to In review.';
        case 'In review': return ev.missing.length ? 'Pended (documentation missing).' : (ev.ok ? 'Approved.' : 'Denied (criteria not met).');
        case 'Pended': return ev.ok ? 'Approved (information now complete).' : 'Denied (information still missing or criteria not met).';
        case 'Appeal submitted': return 'move to Appeal in review.';
        case 'Appeal in review': return ev.ok ? 'Appeal approved (overturn).' : 'Appeal denied (upheld).';
      }
      return '';
    }
    $('simulate-decision-btn').addEventListener('click', function () {
      var rr = getReq(r.ref);
      if (simulate(rr)) { render(); $('status-live').textContent = 'Status updated to ' + getReq(r.ref).status + '.'; }
    });
    $('pend-response-form').addEventListener('submit', function (e) {
      e.preventDefault();
      var rr = getReq(r.ref);
      var h = $('respond-her2-status').value; if (h) rr.her2 = h;
      var pt = checkedValues($('respond-prior-therapies')); if (pt.length) rr.priorTherapies = pt;
      var note = $('respond-note').value.trim(); if (note) rr.priorDetails = (rr.priorDetails ? rr.priorDetails + ' ' : '') + note;
      rr.history.push({ status: 'Pended', at: nowIso(), note: 'Additional information received from provider.' + (note ? ' Note: ' + note : '') });
      putReq(rr); render(); $('status-live').textContent = 'Additional information submitted.'; toast('Additional information submitted. Use “Simulate payer decision” to get the decision.');
    });
  };

  pages.denial = function () {
    if (!requireAuth()) return; renderHeader('');
    var r = getReq(qp('ref'));
    if (!r || !r.denialReasons || !r.denialReasons.length) { $('denial-letter').innerHTML = '<div class="alert alert-info" role="alert">No denial letter exists for this request' + (r ? ' (current status: ' + esc(r.status) + ')' : '') + '. <a href="dashboard.html">Back to dashboard</a></div>'; $('print-letter-btn').hidden = true; return; }
    var d = DRUGS[r.drug], decided = r.decisionAt || r.history[r.history.length - 1].at, deadline = addDays(decided, 60), p2p = addDays(decided, 14);
    $('appeal-from-letter-link').href = 'appeal.html?ref=' + r.ref; $('back-to-status-link').href = 'status.html?ref=' + r.ref;
    if (r.appeal) $('appeal-from-letter-link').hidden = true;
    $('denial-letter').innerHTML =
      '<div class="letter-head"><div><strong style="font-size:1.15rem">Bluebonnet Health Plan</strong><br>Utilization Management Department<br>PO Box 0000, Austin, TX 00000 (fictional)<br>Phone (555) 010-0100</div>' +
      '<div style="text-align:right"><span class="watermark">SYNTHETIC DEMO — NOT A REAL NOTICE</span><br><br>Date: <span id="denial-date">' + fmtDate(decided) + '</span><br>Reference: <span class="ref" id="denial-ref">' + r.ref + '</span></div></div>' +
      '<p>To: ' + esc(r.providerName) + ' (NPI ' + esc(r.npi) + ')<br>' + esc(r.practice) + '<br>' + esc(PRACTICE.address) + '</p>' +
      '<p>Re: Member <strong id="denial-member">' + esc(r.memberName) + '</strong> · Member ID ' + r.memberId + ' · DOB ' + fmtDate(r.dob) + '</p>' +
      '<h1 id="denial-title">Notice of Adverse Benefit Determination — Prior Authorization Denied</h1>' +
      '<table><tbody><tr><th scope="row">Service requested</th><td id="denial-drug">' + esc(d.label) + ' (' + d.code + ')</td></tr>' +
      '<tr><th scope="row">Diagnosis</th><td>' + r.icd10 + ' — ' + esc(ICD10[r.icd10]) + '</td></tr>' +
      '<tr><th scope="row">Decision</th><td><strong>DENIED</strong></td></tr></tbody></table>' +
      '<h2>Reason for denial</h2><ul id="denial-reason">' + r.denialReasons.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>' +
      '<h2>Policy citation (fictional)</h2><p id="denial-policy">Bluebonnet Health Plan Medical Policy <strong>' + d.policy + '</strong>, “' + esc(d.policyTitle) + ',” Section 3.2 (Documentation Requirements) and Section 4.1 (Coverage Criteria). ' +
      '<em>This policy is entirely fictional and was written for demonstration purposes only; it does not reflect any real payer policy or clinical guideline.</em></p>' +
      '<h2>Your appeal rights</h2><p id="denial-appeal-deadline">You may request an appeal of this decision. Appeals must be received by <strong>' + fmtDate(deadline) + '</strong> (60 days from the date of this notice). ' +
      'Submit an appeal through the Bluebonnet provider portal (“Submit an appeal”) and include any documentation listed above. Expedited (72-hour) appeals are available when a standard timeframe could seriously jeopardize the member’s health.</p>' +
      '<h2>Peer-to-peer review</h2><p id="denial-p2p">The requesting physician may request a peer-to-peer discussion with a Bluebonnet medical director by <strong>' + fmtDate(p2p) + '</strong>. ' +
      'Call the fictional Peer-to-Peer Line at <strong>(555) 010-0142</strong>, Monday–Friday 8 am–5 pm CT, and reference <span class="ref">' + r.ref + '</span>. Have the pathology report (HER2 IHC/ISH) and prior-treatment history available.</p>' +
      '<p>Sincerely,<br>Dr. Pat Reviewer, MD (fictional)<br>Medical Director, Bluebonnet Health Plan (fictional)</p>' +
      '<p class="hint" style="border-top:1px solid #ccc;padding-top:8px">This document was generated by a mock payer portal using synthetic data for a product demonstration. It is not a real coverage determination and contains no real patient information.</p>';
    $('print-letter-btn').addEventListener('click', function () { window.print(); });
  };

  pages.appeal = function () {
    if (!requireAuth()) return; renderHeader('');
    var r = getReq(qp('ref'));
    if (!r || ['Denied'].indexOf(r.status) === -1) {
      $('appeal-body').innerHTML = '<div class="alert alert-info" role="alert">' + (r ? (r.appeal ? 'An appeal (' + esc(r.appeal.ref) + ') has already been submitted for this request. ' : 'Only denied requests can be appealed (current status: ' + esc(r.status) + '). ') + '<a id="appeal-status-link" href="status.html?ref=' + r.ref + '">View status</a>' : 'Request not found. <a href="dashboard.html">Back to dashboard</a>') + '</div>';
      return;
    }
    $('appeal-ref').value = r.ref;
    $('appeal-original-summary').innerHTML = '<strong>' + esc(r.memberName) + '</strong> (' + r.memberId + ') · ' + esc(DRUGS[r.drug].label) + ' · Denied ' + fmtDate(r.decisionAt || r.history[r.history.length - 1].at) +
      '<ul>' + r.denialReasons.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>';
    $('appeal-contact-name').value = r.providerName;
    $('appeal-her2-status').innerHTML = options(HER2, r.her2, 'Select HER2 status…');
    therapyChecks($('appeal-prior-therapies'), 'appeal', r.priorTherapies);
    $('appeal-attachments').addEventListener('change', function () { var n = fileNames(this); $('appeal-attachments-list').textContent = n.length ? 'Selected (not uploaded — demo placeholder): ' + n.join(', ') : ''; });
    $('appeal-form').addEventListener('submit', function (e) {
      e.preventDefault();
      var errs = [];
      function chk(id, cond, msg) { if (!cond) { errs.push([id, msg]); setErr(id, msg); } else setErr(id, ''); }
      chk('appeal-contact-name', $('appeal-contact-name').value.trim().length > 1, 'Enter the contact name.');
      chk('appeal-contact-phone', /^[\d\s()+.-]{7,}$/.test($('appeal-contact-phone').value.trim()), 'Enter a callback phone number (e.g. 555-010-0199).');
      chk('appeal-reason', $('appeal-reason').value.trim().length >= 20, 'Explain the basis for the appeal (at least 20 characters).');
      chk('appeal-attest', $('appeal-attest').checked, 'Confirm the attestation to submit.');
      showSummary('appeal-error-summary', errs);
      if (errs.length) return;
      var rr = getReq(r.ref);
      rr.appeal = {
        ref: nextRef('BBH-AP'), submittedAt: nowIso(),
        type: (document.querySelector('input[name=appealType]:checked') || {}).value || 'standard',
        contactName: $('appeal-contact-name').value.trim(), contactPhone: $('appeal-contact-phone').value.trim(),
        reason: $('appeal-reason').value.trim(), p2p: $('appeal-p2p-request').checked, attachments: fileNames($('appeal-attachments')),
        updated: { her2: $('appeal-her2-status').value || rr.her2, priorTherapies: checkedValues($('appeal-prior-therapies')) }
      };
      addHistory(rr, 'Appeal submitted', 'Appeal ' + rr.appeal.ref + ' received (' + rr.appeal.type + ').' + (rr.appeal.p2p ? ' Peer-to-peer requested.' : ''));
      putReq(rr);
      $('appeal-form').hidden = true; $('appeal-original').hidden = true;
      $('appeal-confirmation').hidden = false;
      $('appeal-ref-number').textContent = rr.appeal.ref;
      $('appeal-view-status-link').href = 'status.html?ref=' + rr.ref;
      $('appeal-confirmation').focus();
    });
  };

  // ---------- Boot ----------
  document.addEventListener('DOMContentLoaded', function () {
    ensureSeed();
    var page = document.body.getAttribute('data-page');
    if (pages[page]) pages[page]();
    var t = sessionStorage.getItem('bb_toast'); if (t) { sessionStorage.removeItem('bb_toast'); toast(t); }
  });

  window.BluebonnetDemo = { reset: resetDemo, evaluate: evaluate, members: MEMBERS };
})();
