# Bluebonnet Health Plan — MOCK payer portal (synthetic demo)

> **DEMO / SYNTHETIC DATA ONLY.** Bluebonnet Health Plan is a fictional payer. All members, providers, the
> "Lone Star Breast Oncology" practice, policies, and decisions are made up. No real PHI, payers, or logos.

**Live URL:** https://rohanpande001.github.io/bluebonnet-mock-payer/

**Demo credentials:** username `demo.user` · password `Bluebonnet#Demo1` (any other credentials show an error).

Static site (plain HTML/CSS/JS, no backend). All state is kept in the browser's `localStorage` (keys prefixed `bb_`).
Use **Reset demo data** (header or footer) to restore the original synthetic records.

## Pages
| Page | File | Purpose |
|---|---|---|
| Login | `index.html` | Sign in with the demo credentials |
| Dashboard | `dashboard.html` | Member lookup / eligibility, list of authorizations |
| New PA | `new-pa.html` | Prior authorization form with validation (`?member=BBH-100001` prefills) |
| Confirmation | `confirmation.html?ref=…` | Reference number (e.g. `BBH-PA-2026-100201`) |
| Status | `status.html?ref=…` | Timeline, details, history, **Simulate payer decision** |
| Denial letter | `denial.html?ref=…` | Printable synthetic notice with reason, fictional policy, appeal deadline, peer-to-peer |
| Appeal | `appeal.html?ref=…` | Appeal submission form + appeal reference (`BBH-AP-2026-…`) |

## Synthetic members
| Member ID | Name | DOB | MRN |
|---|---|---|---|
| BBH-100001 | Jane Sample | 1968-04-12 | MRN-0001 |
| BBH-100002 | Maria Testcase | 1975-09-30 | MRN-0002 |
| BBH-100003 | Linda Placeholder | 1959-01-22 | MRN-0003 |
| BBH-100004 | Ann Example | 1982-06-05 | MRN-0004 |
| BBH-100005 | Rosa Fictitious | 1964-11-18 | MRN-0005 |

Provider: Dr. Alex Demo, MD · NPI 1234567893 (CMS example number) · Lone Star Breast Oncology (synthetic).

## Deterministic decision rule (fictional)
Each click of **Simulate payer decision** (`#simulate-decision-btn`) advances one step:
`Submitted → In review → (Pended if documentation missing) → Approved | Denied`.
- **Missing documentation** = HER2 status "Not documented / pending" **or** no prior therapy checked ⇒ **Pended**; if still missing on the next click ⇒ **Denied**.
  Answering the "Respond to request for information" form on the status page with the missing info ⇒ **Approved** on the next click.
- **Criteria mismatch** ⇒ Denied: Enhertu with HER2-negative (IHC 0); Kisqali with HER2-positive or HR-negative.
- Otherwise ⇒ **Approved** (auth number `BBH-AUTH-…`).
- Appeals: `Appeal submitted → Appeal in review → Appeal approved` if the appeal supplies complete, criteria-meeting documentation, else `Appeal denied`.

## Suggested 5-step demo script (for the agent)
1. Open the live URL, read the demo credentials, fill `#login-username` / `#login-password`, click `#login-submit`.
2. On the dashboard, search `#member-search` for "Jane Sample" → `#member-search-btn`, then click `#start-pa-BBH-100001`.
3. Complete the PA: `#pa-drug` = Trastuzumab deruxtecan (Enhertu), `#pa-icd10` = C50.911, `#pa-her2-status` = "Not documented / pending", leave prior therapies blank, write `#pa-clinical-rationale`, check `#pa-attest`, click `#pa-submit`. Read `#confirmation-ref-number`, click `#view-status-link`.
4. Click `#simulate-decision-btn` three times (In review → Pended → Denied). Click `#view-denial-letter-link`, read `#denial-reason`, `#denial-appeal-deadline`, `#denial-p2p`.
5. Click `#appeal-from-letter-link`, set `#appeal-her2-status` = HER2-low, check `#appeal-prior-therapies` boxes (e.g. `#appeal-prior-taxane`, `#appeal-prior-ai`), fill `#appeal-contact-phone`, `#appeal-reason`, check `#appeal-attest`, click `#appeal-submit`; read `#appeal-ref-number`, open `#appeal-view-status-link` and click `#simulate-decision-btn` twice → **Appeal approved**.

(Happy path alternative: in step 3 choose HER2-low and check prior therapies → two clicks (Submitted → In review → Approved) end in **Approved**; Pended only appears when documentation is missing.)

## Element-id conventions
- kebab-case, prefixed by page/section: `login-*`, `member-*`, `auth-*`, `pa-*`, `confirmation-*`, `status-*`, `respond-*`, `denial-*`, `appeal-*`, `nav-*`.
- Form fields: `<prefix>-<field>` with a matching `<label for>` and a semantic `name` (e.g. `#pa-member-id` name=`memberId`); field errors at `#<field-id>-error` (linked via `aria-describedby`, `aria-invalid="true"` when invalid); form error summary at `#pa-error-summary` / `#appeal-error-summary`.
- Prior-therapy checkboxes: `#<prefix>-prior-<key>` where prefix ∈ `pa|respond|appeal` and key ∈ `trastuzumab, pertuzumab, tdm1, taxane, anthracycline, capecitabine, ai, tamoxifen, fulvestrant, cdk46`.
- Rows/links keyed by stable ids: `#auth-row-<REF>`, `#auth-link-<REF>`, `#member-row-<MEMBERID>`, `#start-pa-<MEMBERID>`.
- Status: `#status-badge` carries `data-status` = `submitted | in-review | pended | approved | denied | appeal-submitted | appeal-in-review | appeal-approved | appeal-denied`.
- Global: `#demo-banner`, `#reset-demo-link`, `#footer-reset-link`, `#logout-btn`, `#login-error`, `#toast`.
- Action buttons: `#pa-submit`, `#simulate-decision-btn`, `#respond-submit`, `#view-denial-letter-link`, `#start-appeal-link`, `#print-letter-btn`, `#appeal-submit`.
