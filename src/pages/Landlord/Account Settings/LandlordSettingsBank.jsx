// LandlordSettingsBank.jsx — Landlord Settings → Bank Accounts body (Design System v2)
// Same layout + content as the v1 tab: left = Your Bank Accounts (rows · "Link another institution") or the empty state;
// right = Account Details (card visual · detail rows) above the sample Payout Telemetry card. Only the look is v2, taken
// from the PM Bank Accounts page (/pm-portal/account/bank-accounts, PMBankAccountsTab.jsx): white cards in a ≈ 62 / 38
// wideLeft grid, section title + subtitle + brand Add button, ListRow account rows (bank logo · Default pill · edit /
// remove row icons, selected = tint), Account Details tinted band + kv rows, BankArt empty state. Data + every API call
// stay in LandlordSettingsPage (props only).

import React, { useState } from 'react';
import { Grid } from '../../../components/layout';
import {
  ListRow, EmptyState, BankArt, PaymentCard, PanelModal, FormField, ReadField, SelectField, IconField, FIELD2, Checkbox,
} from '../../../components/ui';
import { C2, TONES2, SH2, FS2, R2, SP2, SZ2, LAYOUT2, T2, UI2, pad } from '../../../constants';
import telemetryPhoto from '../../../assets/brand/panel-building-day.jpg';   // bundled photo (was a hotlinked stock image)
import headerArt from '../../../assets/pm/bank-accounts-art.png';      // same header picture as PM Bank Accounts

// ── Page-specific layout only — copied from PMBankAccountsTab's S (every look comes from v2 tokens) ──
const S = {
  cards:     { gap: SP2.lg, alignItems: 'start', '--un2-col-wide': '1.65fr' },   // ≈ 62 / 38, same as PM Bank Accounts
  side:      { ...UI2.stack(SP2.lg), minWidth: 0 },
  card:      { ...UI2.card, ...UI2.stack(LAYOUT2.cardY), minWidth: 0 },          // standard card padding
  colTop:    { ...UI2.rowBetween(SP2.huge), rowGap: SP2.md, alignItems: 'flex-start', flexWrap: 'wrap' },
  headText:  { ...UI2.stack(SP2.xs), flex: '1 1 0', minWidth: SZ2.thumbFeature.w },
  secTitle:  { ...T2.sectionTitle, fontSize: FS2.xl, margin: 0 },
  colTitle:  { ...UI2.cardTitle, margin: 0 },
  colSub:    { ...UI2.cardSubtitle, margin: 0 },
  btnIcon:   UI2.btnIcon,
  // account rows
  accounts:  UI2.stack(0),   // rows touch — ListRow draws the hairline between them
  acctRow:   (on) => ({ padding: pad(SP2.md, SP2.lg), borderRadius: R2.lg, gap: SP2.lg, ...(on ? { background: C2.primaryTint } : {}) }),
  titleRow:  { ...UI2.row(SP2.sm), minWidth: 0 },
  defPill:   UI2.pill(TONES2.success),
  rowActs:   UI2.row(SP2.sm),
  act:       (tone) => ({ ...UI2.btn.rowIcon(tone), width: SZ2.icon.sm, height: SZ2.icon.sm, fontSize: FS2.md }),
  logoBox:   { ...UI2.iconBox(SZ2.icon.lg, { soft: C2.white, fg: C2.primary }), padding: SP2.xs, boxShadow: SH2.control, overflow: 'hidden' },
  logoImg:   { width: '100%', height: '100%', objectFit: 'contain' },
  bankIconLg:UI2.iconBox(SZ2.icon.lg, TONES2.primary),
  // "Link another institution" — PM's dashed add row
  addRow:    { ...UI2.addTile(), ...UI2.row(SP2.lg), flexDirection: 'row', justifyContent: 'flex-start', height: 'auto', padding: pad(SP2.md, SP2.lg), borderRadius: R2.lg, textAlign: 'left' },
  addText:   { ...UI2.stack(SP2.xxs), minWidth: 0 },
  emptyBox:  { paddingTop: SP2.xxl, paddingBottom: SP2.xxl },
  // Account Details — tinted icon band + kv rows (PM)
  detCard:   { ...UI2.card, padding: 0, overflow: 'hidden', minWidth: 0 },
  detBand:   { ...UI2.row(SP2.md), padding: pad(LAYOUT2.cardY, LAYOUT2.cardX), background: C2.primaryTint },
  detIcon:   UI2.iconBox(SZ2.icon.lg, TONES2.primary),
  detBody:   { padding: pad(LAYOUT2.cardY, LAYOUT2.cardX) },
  detRows:   { paddingTop: SP2.sm },
  kv:        UI2.kvRow,
  kvVal:     UI2.kvVal,
  status:    { ...UI2.statusPill(TONES2.success), fontSize: 'inherit' },
  setDef:    UI2.btn.link,
  // Payout Telemetry — photo band with the shaded caption, then kv rows
  telCard:   { ...UI2.card, padding: 0, overflow: 'hidden', minWidth: 0 },
  telPhoto:  { position: 'relative', height: SZ2.thumbXl.h, overflow: 'hidden' },
  telImg:    { width: '100%', height: '100%', objectFit: 'cover', display: 'block' },
  telCap:    { ...UI2.photoShade.copy, ...UI2.row(SP2.xs), ...T2.eyebrow, color: C2.white },
  telBody:   { padding: pad(SP2.sm, LAYOUT2.cardX, LAYOUT2.cardY) },
  telNote:   { ...UI2.text.meta, marginTop: SP2.sm },
  amount:    UI2.signColor(true),
  defaultBox:{ ...UI2.tintRow, background: C2.primarySoft },   // Add / Edit pop-up: default-account checkbox panel (PM)
};

// ─── Add / Edit bank account — PanelModal 'glass' (= PM Bank Accounts pop-up; landlord text + same fields / save) ───
export function BankAccountModal({ account, hasOtherAccounts, holderName, saving, error, onClose, onSave }) {
  const isEdit = !!account;
  const [form, setForm] = useState({
    bank_name: account?.bank_name || '',
    account_number: '',
    routing_number: '',
    account_type: account?.account_type || 'checking',
    currency: account?.currency || 'USD',
    country: account?.country || 'United States',
    is_default: account ? account.is_default : !hasOtherAccounts,
  });
  const set = (k, v) => setForm(p => ({ ...p, [k]: v }));
  const off = saving || !form.bank_name || (!isEdit && !form.account_number);

  return (
    <PanelModal
      layout="glass"
      title={isEdit ? 'Edit Bank Account' : 'Add Bank Account'}
      subtitle="This is where rent and service payouts will be sent."
      onClose={() => !saving && onClose()}
      note={error}
      footer={<>
        <button type="button" className="un2-btn" style={UI2.btn.soft} onClick={onClose} disabled={saving}>Cancel</button>
        <button type="button" className="un2-btn" style={{ ...UI2.btn.brand, ...(off ? { cursor: 'not-allowed' } : {}) }} onClick={() => onSave(form)} disabled={off}>
          {saving ? 'Saving…' : <><i className={`ti ${isEdit ? 'ti-check' : 'ti-plus'}`} style={S.btnIcon} aria-hidden="true" /> Save Bank Account</>}
        </button>
      </>}
    >
      <div style={FIELD2.grid}>
        {/* the holder is always the landlord's own profile name (OwnerBankAccount has no per-account holder) */}
        <FormField label="Account Holder Name">
          <div title="The account holder is always your own UrbanNest profile name"><ReadField value={holderName} icon="ti-lock" /></div>
        </FormField>
        <FormField label="Bank Name">
          <IconField icon="ti-building-bank" placeholder="e.g. Chase Bank" value={form.bank_name} onChange={e => set('bank_name', e.target.value)} />
        </FormField>
        <FormField label="Account Number" full>
          <IconField icon="ti-credit-card" value={form.account_number} onChange={e => set('account_number', e.target.value)}
            placeholder={isEdit ? (account?.account_last4 ? `Current: •••• ${account.account_last4} — leave blank to keep` : 'Leave blank to keep the current number') : '•••• •••• •••• ••••'} />
        </FormField>
        <FormField label="Routing Number">
          <IconField icon="ti-hash" value={form.routing_number} onChange={e => set('routing_number', e.target.value)}
            placeholder={isEdit && account?.routing_masked ? `Current: ${account.routing_masked} — leave blank to keep` : 'e.g. 021000021'} />
        </FormField>
        <FormField label="Account Type">
          <SelectField label="Account type" value={form.account_type} onChange={v => set('account_type', v)} placeholder="Select account type…"
            options={[{ value: 'checking', label: 'Checking' }, { value: 'savings', label: 'Savings' }]} />
        </FormField>
        <FormField label="Currency">
          <SelectField label="Currency" value={form.currency} onChange={v => set('currency', v)} placeholder="Select currency…" options={[{ value: 'USD', label: 'USD' }]} />
        </FormField>
        <FormField label="Country">
          <SelectField label="Country" value={form.country} onChange={v => set('country', v)} placeholder="Select country…" options={[{ value: 'United States', label: 'United States' }]} />
        </FormField>
        <FormField full>
          <div style={S.defaultBox}>
            <Checkbox strong checked={form.is_default} disabled={!hasOtherAccounts} onChange={() => set('is_default', !form.is_default)}
              label="Set as default bank account" hint={hasOtherAccounts ? 'Use this account as your default for payouts.' : 'Only account — always default.'} />
          </div>
        </FormField>
      </div>
    </PanelModal>
  );
}

// ─── Remove confirm — PanelModal 'light' with the bank illustration (standard pop-up; red main action) ───
export function RemoveBankModal({ account, removing, onClose, onConfirm }) {
  return (
    <PanelModal
      layout="light" art={<BankArt plus={false} />}
      title="Remove this bank account?"
      subtitle={`${account.bank_name} •••• ${account.account_last4 || '····'}`}
      onClose={() => !removing && onClose()}
      footer={<>
        <button type="button" className="un2-btn" style={UI2.btn.soft} onClick={onClose} disabled={removing}>Cancel</button>
        <button type="button" className="un2-btn" style={{ ...UI2.btn.danger, ...(removing ? { cursor: 'not-allowed' } : {}) }} onClick={onConfirm} disabled={removing}>
          <i className={`ti ${removing ? 'ti-loader-2 un2-spin' : 'ti-trash'}`} style={S.btnIcon} aria-hidden="true" />
          {removing ? 'Removing…' : 'Yes, remove'}
        </button>
      </>}
    >
      <p style={UI2.popup.text}>
        {account.bank_name} •••• {account.account_last4 || '····'} will be removed. This can't be undone.
      </p>
    </PanelModal>
  );
}

// ─── Header action: the PM Bank Accounts header picture (bank cards, top-right) + the Cart button ───
// Same art, height and hide rule as PM (un2-hide-md; not shown with the empty state, which has its own BankArt). Out of the
// flow — anchored to the header's bottom, beside the Cart button — so the header keeps its height.
const HA = {
  wrap: { position: 'relative', alignSelf: 'stretch', display: 'flex', alignItems: 'flex-start' },
  art:  { position: 'absolute', right: `calc(100% + ${SP2.lg}px)`, bottom: 0, height: SZ2.thumbXl.h, width: 'auto', pointerEvents: 'none' },
};
export function BankHeaderAction({ showArt, children }) {
  return (
    <div style={HA.wrap}>
      {showArt && <img className="un2-hide-md" src={headerArt} alt="" style={HA.art} aria-hidden="true" />}
      {children}
    </div>
  );
}

// Bank mark — the bank's real favicon when known, else the tinted bank icon box (= PM BankMark)
function BankMark({ name, logoUrl }) {
  const [failed, setFailed] = useState(false);
  if (!logoUrl || failed) return <span style={S.bankIconLg} aria-hidden="true"><i className="ti ti-building-bank" /></span>;
  return <span style={S.logoBox}><img src={logoUrl} alt={`${name} logo`} style={S.logoImg} onError={() => setFailed(true)} /></span>;
}

export default function LandlordSettingsBank({
  accounts, selectedAccount, defaultAcct, cardDetails, getLogoUrl,
  onSelect, onAdd, onEdit, onDelete, onSetDefault,
}) {
  const addBtn = (
    <button type="button" className="un2-btn" style={UI2.btn.brand} onClick={onAdd}>
      <i className="ti ti-plus" style={S.btnIcon} aria-hidden="true" /> Add Bank Account
    </button>
  );

  return (
    <Grid layout="wideLeft" as="div" style={S.cards}>
      {/* ── Your Bank Accounts ── */}
      <section style={S.card}>
        <div style={S.colTop}>
          <div style={S.headText}>
            <h2 style={S.secTitle}>Your Bank Accounts</h2>
            <p style={S.colSub}>Connected institutional accounts for automatic tenant rent payouts, security escrow, and disbursements.</p>
          </div>
          {accounts.length > 0 && addBtn}
        </div>

        {accounts.length === 0 ? (
          <div style={S.emptyBox}>
            <EmptyState illustration={<BankArt />} title="No bank accounts added yet"
              text="Some services collect rent or deposits on your behalf and need a bank account to remit to. Add one now, or you'll be prompted the first time you add a service that needs it.">
              {addBtn}
            </EmptyState>
          </div>
        ) : (
          <>
            <div style={S.accounts}>
              {accounts.map(a => (
                <ListRow
                  key={a.id}
                  variant="hover"
                  onClick={() => onSelect(a.id)}
                  style={S.acctRow(a.id === selectedAccount?.id)}
                  leading={<BankMark name={a.bank_name} logoUrl={getLogoUrl(a.bank_name)} />}
                  title={<span style={S.titleRow}><span style={UI2.truncate}>{a.bank_name}</span>{a.is_default && <span style={S.defPill}>Default</span>}</span>}
                  meta={`•••• ${a.account_last4 || '····'} · ${a.account_type_display || '—'} · ${a.is_verified ? 'Verified' : 'Pending verification'}`}
                  trailing={(
                    <span style={S.rowActs}>
                      <button type="button" style={S.act(TONES2.primary)} title="Edit" aria-label={`Edit ${a.bank_name}`}
                        onClick={e => { e.stopPropagation(); onEdit(a); }}><i className="ti ti-pencil" aria-hidden="true" /></button>
                      <button type="button" style={S.act(TONES2.error)} title="Remove this bank account" aria-label={`Remove ${a.bank_name}`}
                        onClick={e => { e.stopPropagation(); onDelete(a); }}><i className="ti ti-trash" aria-hidden="true" /></button>
                    </span>
                  )}
                />
              ))}
            </div>

            {/* "Link another institution" row commented out (user 2026-12-02, same as PM Bank Accounts) — the Add Bank Account
                button above already does this; uncomment to restore
            <button type="button" className="un2-raise" style={S.addRow} onClick={onAdd}>
              <span style={S.bankIconLg} aria-hidden="true"><i className="ti ti-plus" /></span>
              <span style={S.addText}>
                <span style={UI2.text.rowTitle}>Link another institution</span>
                <span style={UI2.text.meta}>Connect via Plaid or manual micro-deposits in 1-2 business days.</span>
              </span>
            </button> */}
          </>
        )}
      </section>

      {/* ── Right: Account Details · Payout Telemetry ── */}
      <div style={S.side}>
        {selectedAccount && (
          <section style={S.detCard}>
            <div style={S.detBand}>
              <span style={S.detIcon} aria-hidden="true"><i className="ti ti-building-bank" /></span>
              <h2 style={S.colTitle}>Account Details</h2>
            </div>
            <div style={S.detBody}>
              {/* card visual — Card Type / Network / Expires are illustrative only (getFakeCardDetails in the page) */}
              <PaymentCard brand={cardDetails.network} last4={selectedAccount.account_last4 || '····'}
                holder={(selectedAccount.holder_name || '—').toUpperCase()} expiry={cardDetails.expiry} />
              <div style={S.detRows}>
                {[
                  ['Bank Name', selectedAccount.bank_name],
                  ['Account Type', selectedAccount.account_type_display || '—'],
                  ['Card Type', `${cardDetails.type} · ${cardDetails.network}`],
                  ['Account #', `•••• ${selectedAccount.account_last4 || '····'}`],
                  ['Routing #', selectedAccount.routing_masked || '—'],
                ].map(([k, v], i) => (
                  <div key={k} style={S.kv(i === 0)}><span>{k}</span><span style={S.kvVal}>{v}</span></div>
                ))}
                <div style={S.kv(false)}>
                  <span>Status</span>
                  <span style={S.kvVal}>
                    {selectedAccount.is_default
                      ? <span style={S.status}><span style={UI2.statusDot(TONES2.success)} />Payout Active</span>
                      : <button type="button" style={S.setDef} onClick={() => onSetDefault(selectedAccount.id)}><i className="ti ti-check" aria-hidden="true" /> Set as default</button>}
                  </span>
                </div>
              </div>
            </div>
          </section>
        )}

        {/* Payout Telemetry — sample preview, nothing live */}
        <section style={S.telCard} title="Illustrative preview — live payout telemetry isn't wired up yet">
          <div style={S.telPhoto}>
            <img src={telemetryPhoto} alt="" style={S.telImg} />
            <span style={UI2.photoShade.layer} />
            <span style={S.telCap}><i className="ti ti-clock-hour-4" aria-hidden="true" /> Payout Telemetry</span>
          </div>
          <div style={S.telBody}>
            <div style={S.kv(true)}><span>Next Scheduled Payout</span><span style={S.kvVal}>Tomorrow, 9:00 AM</span></div>
            <div style={S.kv(false)}><span>Pending Volume</span><span style={{ ...S.kvVal, ...S.amount }}>$12,450.00 USD</span></div>
            <div style={S.kv(false)}>
              <span>Target Destination</span>
              <span style={S.kvVal}>{defaultAcct ? `${defaultAcct.bank_name} (••${defaultAcct.account_last4})` : '—'}</span>
            </div>
            <div style={S.kv(false)}>
              <span>ACH Guard Status</span>
              <span style={S.kvVal}><span style={S.status}><span style={UI2.statusDot(TONES2.success)} />Verified</span></span>
            </div>
            <div style={S.telNote}>Sample preview — live telemetry isn't wired up yet.</div>
          </div>
        </section>
      </div>
    </Grid>
  );
}
