// LandlordSettingsTransactions.jsx — Landlord Portal: Settings → Transactions (Design System v2)
// Exact twin of PM Portal → Account Settings → Transactions (PMTransactionsTab.jsx). Keep the two in step.
// No payment-ledger endpoint exists yet, so every row is SAMPLE content; search, filters, selection and CSV export are wired.

import React, { useState } from 'react';
import { Grid } from '../../../components/layout';
import { StatsLine, DataTable, EmptyState, FilterMenu, filterTrigger, ActionTray, TextLink } from '../../../components/ui';
import { TONES2, ACCENT2, accentTone, FS2, SP2, SZ2, T2, UI2, pad } from '../../../constants';
import LandlordSettingsFrame from './LandlordSettingsFrame';

const SERVICE_OPTIONS = [
  { value: 'PMS', label: 'PMS', icon: 'ti-stack-2' },
  { value: 'Screening', label: 'Screening', icon: 'ti-user-search' },
  { value: 'Marketplace', label: 'Marketplace', icon: 'ti-building-store' },
];
const RANGE_OPTIONS = [
  { value: '7', label: 'Last 7 Days' },
  { value: '30', label: 'Last 30 Days' },
  { value: '90', label: 'Last 90 Days' },
  { value: 'all', label: 'All Time' },
];
const RANGE_DAYS = { '7': 7, '30': 30, '90': 90, all: Infinity };
const SCOPE_OPTIONS = [{ value: 'platform', label: 'UrbanNest Platform Billing Only', icon: 'ti-file-text' }];

// Sample billing ledger — Landlord charges (subscription, screening, marketplace / promotion)
const TRANSACTIONS = [
  { id: 'INV-1024', date: '2026-10-04', dateLabel: 'Oct 04', label: 'Subscription Payment', title: 'Monthly Subscription', desc: 'Monthly Subscription - Professional Tier', service: 'PMS', amount: 49.00, status: 'Paid',
    paymentMethod: 'Mastercard ending 4242', timestamp: 'Oct 04, 2026, 09:05 AM EST', billingType: 'Direct UrbanNest Debit',
    lineItems: [{ label: 'Base Monthly PMS Tier', value: 49.00 }, { label: 'Tax', value: 0 }], total: 49.00 },
  { id: 'TXN-8821', date: '2026-10-02', dateLabel: 'Oct 02', label: 'Featured Listing', title: 'Featured Listing', desc: 'Featured Listing - Sunrise Apts Unit 302', service: 'Marketplace', amount: 15.00, status: 'Paid',
    paymentMethod: 'Mastercard ending 4242', timestamp: 'Oct 02, 2026, 11:20 AM EST', billingType: 'Card Charge — One-Time',
    lineItems: [{ label: '7-Day Featured Placement', value: 15.00 }, { label: 'Tax', value: 0 }], total: 15.00 },
  { id: 'TXN-8810', date: '2026-09-28', dateLabel: 'Sep 28', label: 'Tenant Screening', title: 'Tenant Screening', desc: 'Tenant Screening - Applicant #7921 (John Doe)', service: 'Screening', amount: 35.00, status: 'Paid',
    paymentMethod: 'Mastercard ending 4242', timestamp: 'Sep 28, 2026, 02:45 PM EST', billingType: 'Card Charge — One-Time',
    lineItems: [{ label: 'Background & Credit Check', value: 35.00 }, { label: 'Tax', value: 0 }], total: 35.00 },
  { id: 'RF-102', date: '2026-09-25', dateLabel: 'Sep 25', label: 'Refund', title: 'Refund', desc: 'Refund - Promotion Cancellation (Maple Court Unit 118)', service: 'Marketplace', amount: -15.00, status: 'Refunded',
    paymentMethod: 'Mastercard ending 4242', timestamp: 'Sep 25, 2026, 04:10 PM EST', billingType: 'Refund to Original Payment Method',
    lineItems: [{ label: '7-Day Featured Placement (Refunded)', value: -15.00 }, { label: 'Tax', value: 0 }], total: -15.00 },
];
const ANCHOR_DATE = new Date(TRANSACTIONS[0].date);

// status → tone (table status = dot + coloured word; detail eyebrow uses the same tone)
const STATUS_TONE = { Paid: TONES2.success, Refunded: accentTone(ACCENT2.violet) };
const money = v => `${v < 0 ? '-' : ''}$${Math.abs(v).toFixed(2)}`;

// ── Page-specific layout only (every look comes from v2 tokens / components) ──
const S = {
  stats:     UI2.pageHead.stats,   // stats row, SP2.xxl under the row above (= Approvals)
  // table section — heading │ toolbar, then the panels (= Approvals "All Pending Approvals")
  // first section under the header stats = PM Services "Included with Your Plan" (S.overview): header block 8 + shell gap 16 = 24 · heading → content 20 (user 2026-11-30)
  section:   { ...UI2.pageSection, paddingTop: 0, gap: SP2.xl },
  secTitle:  { ...T2.sectionTitle, fontSize: FS2.xl, margin: 0 },
  secSub:    { ...T2.label, margin: `${SP2.xs}px 0 0` },
  tools:     { ...UI2.toolbar.tools, marginLeft: 0, justifyContent: 'flex-start' },   // own row under the heading, left-aligned (design)
  search:    UI2.toolbar.search,
  searchIcon:UI2.toolbar.searchIcon,
  input:     UI2.searchInput,
  menuWrap:  UI2.toolbar.menuWrap,
  toolBtn:   UI2.toolbar.button,
  scopeBtn:  UI2.btn.light,   // Scope sits on the blue header wave → white button (white only on coloured / photo backgrounds; = PM Listings header)
  softBtn:   UI2.btn.soft,
  btnIcon:   UI2.btnIcon,
  // table panel
  panel:     { ...UI2.card, ...UI2.stack(SP2.lg), alignSelf: 'start', minWidth: 0,   /* ends at its content (no stretch to the detail card's height) */ paddingLeft: SP2.sm, paddingRight: SP2.sm },   // this page only: slimmer sides so the 7-column table fits without sideways scroll
  // selected charge card
  detail:    { ...UI2.card, ...UI2.stack(SP2.xl), alignSelf: 'start', minWidth: 0 },   // a little more air between the card's blocks (narrow column)
  detTop:    { ...UI2.rowBetween(SP2.md), alignItems: 'flex-start' },
  detHead:   { ...UI2.stack(SP2.xs), minWidth: 0 },
  detEyebrow:(tone) => ({ ...T2.eyebrow, ...UI2.row(SP2.xs), color: tone.fg }),
  detEyeIcon:{ fontSize: FS2.md },
  detTitle:  { ...UI2.cardTitle, margin: 0 },
  detRef:    T2.label,
  divider:   UI2.divider,
  detIcon:   UI2.iconBox(SZ2.icon.md, TONES2.neutral),
  // detail rows — label ABOVE value (= PM Integrations details / Subscription "Commercial Entity Info"):
  // round icon box · caps label · value, so nothing squeezes in the narrow side column
  infoBox:   { ...UI2.inset, padding: pad(SP2.xs, SP2.md) },   // recessed details box (v1); rows carry their own rowY padding
  infoKey:   { ...UI2.row(SP2.xs), flexShrink: 0 },
  lineHead:  { ...UI2.subhead, margin: 0 },
  lines:     UI2.stack(SP2.md),
  totalRow:  { ...UI2.cardFoot, marginTop: 0 },
  totalLbl:  UI2.text.titleLg,
  total:     (neg) => ({ ...T2.kpiValue, ...(neg ? UI2.signColor(false) : {}) }),
  acts:      { ...UI2.row(SP2.sm), flexWrap: 'wrap' },   // receipt actions side by side (small buttons — user 2026-11-27)
  fullBtn:   (kind) => ({ ...(kind === 'brand' ? UI2.btn.brand : UI2.btn.soft), ...UI2.btnXs, cursor: 'not-allowed' }),   // standard extra-small button (UI2.btnXs) · not wired: full look + tooltip
  note:      { ...UI2.row(SP2.sm), alignItems: 'flex-start', ...T2.caption },
  noteIcon:  { fontSize: FS2.md, flexShrink: 0 },
};

export default function LandlordSettingsTransactions({ frame, onManage }) {
  const [query, setQuery] = useState('');
  const [service, setService] = useState(null);       // null = all services
  const [range, setRange] = useState('30');
  const [selectedId, setSelectedId] = useState(TRANSACTIONS[0].id);

  const rows = TRANSACTIONS.filter(t => {
    const q = query.trim().toLowerCase();
    if (q && !(t.desc.toLowerCase().includes(q) || t.id.toLowerCase().includes(q))) return false;
    if (service && t.service !== service) return false;
    return (ANCHOR_DATE - new Date(t.date)) / 86400000 <= RANGE_DAYS[range];
  });
  const detail = TRANSACTIONS.find(t => t.id === selectedId) || null;
  const detailTone = detail ? STATUS_TONE[detail.status] || TONES2.primary : TONES2.primary;
  const refunded = detail?.status === 'Refunded';

  const exportCsv = () => {
    const header = ['Date', 'Transaction', 'Service', 'Reference', 'Amount', 'Status'];
    const body = rows.map(t => [t.dateLabel, t.label, t.service, t.id, t.amount.toFixed(2), t.status]);
    const csv = [header, ...body].map(r => r.map(v => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8;' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `urbannest-transactions-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const columns = [
    { key: 'date',   label: 'Date', type: 'secondary', fit: true, render: t => t.dateLabel },
    { key: 'label',  label: 'Transaction', type: 'primary', width: 1.4, render: t => t.label },
    { key: 'svc',    label: 'Service', render: t => t.service },
    { key: 'ref',    label: 'Reference', type: 'secondary', fit: true, render: t => t.id },
    { key: 'amt',    label: 'Amount', type: 'amount', align: 'left', fit: true, render: t => <span style={t.amount < 0 ? UI2.signColor(false) : undefined}>{money(t.amount)}</span> },
    { key: 'status', label: 'Status', type: 'status', fit: true, render: t => {
      const tone = STATUS_TONE[t.status] || TONES2.neutral;
      return <span style={{ ...UI2.statusPill(tone), fontSize: 'inherit' }}><span style={UI2.statusDot(tone)} />{t.status}</span>;
    } },
    { key: 'act',    label: 'Action', fit: true, render: t => {   // every column left-aligned (= Billing History)
      const on = t.id === selectedId;
      return (
        <button type="button" style={UI2.btn.rowIcon(on ? TONES2.primary : TONES2.neutral)} onClick={() => setSelectedId(t.id)}
          aria-pressed={on} title="View details" aria-label={`View details for ${t.id}`}>
          <i className="ti ti-eye" aria-hidden="true" />
        </button>
      );
    } },
  ];

  return (
    <LandlordSettingsFrame
      {...frame}
      title="Transactions"
      subtitle="A combined ledger of subscription charges, screening charges, and marketplace/promotion charges."
      action={(
        <div style={S.menuWrap}>
          <FilterMenu
            title="Scope" ariaLabel="Transaction scope" showAll={false} options={SCOPE_OPTIONS} value="platform" onChange={() => {}}
            matchWidth   /* menu as wide as the Scope button → full option label, edges aligned (no "Billing …" cut-off) */
            triggerStyle={S.scopeBtn}
            trigger={filterTrigger('ti-file-text', <>Scope: <span style={UI2.strong}>{SCOPE_OPTIONS[0].label}</span></>)}
          />
        </div>
      )}
      stats={(
        <div style={S.stats}>
          <StatsLine ariaLabel="Billing summary"
            action={<TextLink onClick={onManage}>Manage</TextLink>}
            stats={[
              { icon: 'ti-coins',                  label: 'Total Paid This Month',     value: '$248.00' },
              { icon: 'ti-rosette-discount-check', label: 'Last Payment',              value: '$49.00' },
              { icon: 'ti-credit-card',            label: 'Active Auto-Debit Account', value: 'Mastercard •••• 4242' },
            ]} />
        </div>
      )}
    >
      {/* ── Billing Activity: heading → toolbar (left) → table panel │ selected charge ── */}
      <section className="un2-cq" style={S.section}>
        <div style={UI2.minWidth0}>
          <h2 style={S.secTitle}>Billing Activity</h2>
          <p style={S.secSub}>All billing events across subscriptions, marketplace promotions, and screening fees.</p>
        </div>
        {/* search, then the "Options" toggle — Service / Date range / Export CSV slide out from it (same ActionTray
            setup as Approvals / Listings). On this page the search stays visible while the tray is open (no un2-tray-search). */}
        <div className="un2-tray-tools un2-tray-expand-right" style={S.tools}>
          <label className="un2-focus-ring" style={S.search}>
            <i className="ti ti-search" style={S.searchIcon} aria-hidden="true" />
            <input style={S.input} type="search" placeholder="Search description or reference ID…"
              value={query} onChange={e => setQuery(e.target.value)} aria-label="Search transactions" />
          </label>
          {/* this page only: dark gradient Options toggle (user 2026-11-27) */}
          <ActionTray compact label="Options" toggleStyle={UI2.btn.brand}>
            <div style={S.menuWrap}>
              <FilterMenu
                title="Service" allLabel="All Services" ariaLabel="Filter by service" itemIcon="ti-apps" allIcon="ti-list"
                options={SERVICE_OPTIONS} value={service} onChange={setService}
                triggerStyle={S.toolBtn} trigger={filterTrigger('ti-apps', service || 'All Services', !!service)}
              />
            </div>
            <div style={S.menuWrap}>
              <FilterMenu
                title="Date range" ariaLabel="Filter by date range" itemIcon="ti-calendar" showAll={false}
                options={RANGE_OPTIONS} value={range} onChange={v => setRange(v || '30')}
                triggerStyle={S.toolBtn} trigger={filterTrigger('ti-calendar', RANGE_OPTIONS.find(o => o.value === range).label)}
              />
            </div>
            <button type="button" className="un2-btn" style={S.softBtn} onClick={exportCsv}>
              <i className="ti ti-download" style={S.btnIcon} aria-hidden="true" /> Export CSV
            </button>
          </ActionTray>
        </div>

        {/* ≈ 60 / 40 (wideLeft): the mini table fits in 60%, so the selected-charge card gets real room (user 2026-11-27) */}
        <Grid layout="wideLeft" as="div">
          {/* table panel */}
          <div style={S.panel}>
            <DataTable size="sm" columns={columns} rows={rows} rowKey={t => t.id}   /* MINI table (UI2.tableSm) — frees room beside the detail card */
              empty={<EmptyState icon="ti-receipt-off" text="No transactions match these filters." />} />
            <div style={UI2.pager.foot}>
              <span>Showing {rows.length} of {TRANSACTIONS.length} billing entries for current billing cycle</span>
              <div style={UI2.pager.row}>
                <button type="button" style={UI2.pager.btn} disabled aria-label="Previous page"><i className="ti ti-chevron-left" aria-hidden="true" /></button>
                <span style={UI2.pager.current} aria-current="page">1</span>
                <button type="button" style={UI2.pager.btn} disabled aria-label="Next page"><i className="ti ti-chevron-right" aria-hidden="true" /></button>
              </div>
            </div>
          </div>

          {/* selected charge */}
          <aside style={S.detail}>
            {!detail ? (
              <EmptyState icon="ti-file-invoice" text="Select a transaction to view its details." />
            ) : (
              <>
                <div style={S.detTop}>
                  <div style={S.detHead}>
                    <div style={S.detEyebrow(detailTone)}>
                      <i className={`ti ${refunded ? 'ti-receipt-refund' : 'ti-circle-check-filled'}`} style={S.detEyeIcon} aria-hidden="true" />
                      {refunded ? 'Refund Issued' : 'Settled Charge'}
                    </div>
                    <h2 style={S.detTitle}>{detail.title}</h2>
                    <div style={S.detRef}>{detail.id}</div>
                  </div>
                  <span style={S.detIcon} aria-hidden="true"><i className={`ti ${refunded ? 'ti-receipt-refund' : 'ti-file-invoice'}`} /></span>
                </div>

                {/* v1 layout (user 2026-11-27): ONE compact details box — label left │ value right — in a recessed inner
                    panel (UI2.inset, tint only) with the standard details rows (UI2.kvRow / UI2.kvVal) */}
                <div style={S.infoBox}>
                  {[
                    ['ti-credit-card', 'Payment Method', detail.paymentMethod],
                    [null, 'Timestamp', detail.timestamp],
                    [null, 'Billing Type', detail.billingType],
                  ].map(([icon, k, v], i) => (
                    <div key={k} style={UI2.kvRow(i === 0)}>
                      <span style={S.infoKey}>{icon && <i className={`ti ${icon}`} aria-hidden="true" />}{k}</span>
                      <span style={UI2.kvVal}>{v}</span>
                    </div>
                  ))}
                </div>

                <div style={S.lines}>
                  <div style={S.lineHead}>Line Item Breakdown</div>
                  {detail.lineItems.map(li => (
                    <div key={li.label} style={UI2.legendRow}><span>{li.label}</span><span>{money(li.value)}</span></div>
                  ))}
                </div>

                <div style={S.totalRow}>
                  <span style={S.totalLbl}>{detail.total < 0 ? 'Total Refunded' : 'Total Charged'}</span>
                  <span style={S.total(detail.total < 0)}>{money(detail.total)}</span>
                </div>

                <div style={S.acts}>
                  <button type="button" className="un2-btn" style={S.fullBtn('brand')} disabled title="PDF receipt generation isn't wired up yet">
                    <i className="ti ti-download" style={UI2.btnXsIcon} aria-hidden="true" /> Download Receipt (PDF)
                  </button>
                  <button type="button" className="un2-btn" style={S.fullBtn('soft')} disabled title="Invoice printing isn't wired up yet">
                    <i className="ti ti-printer" style={UI2.btnXsIcon} aria-hidden="true" /> Print Invoice
                  </button>
                </div>

                <div style={S.note}>
                  <i className="ti ti-info-circle" style={S.noteIcon} aria-hidden="true" />
                  <span>Billing data shown is sample content — no live payment gateway is connected in this environment yet.</span>
                </div>
              </>
            )}
          </aside>
        </Grid>
      </section>
    </LandlordSettingsFrame>
  );
}
