// PMCartModal.jsx — PM Portal cart pop-up (Services · Subscription & Billing), on the standard PanelModal (layout 'house', design image 203).
//
// Same flow, texts and rules as the shared Payment/PaymentCartModal (still used by Landlord settings, unchanged): it only renders
// whatever is in the shared PaymentCart, `onConfirm(checkedItems)` applies the purchase BEFORE the items leave the cart, and a
// rejected onConfirm is shown here with the items kept for a retry. No real payment gateway exists yet (mock purchase).
// Props: onClose · onConfirm(checkedItems)

import React, { useState } from 'react';
import { PanelModal, PanelSection, EmptyState, CheckMark } from '../../../components/ui';
import { C2, TONES2, FS2, OP2, SP2, SZ2, T2, UI2, pad } from '../../../constants';
import { usePaymentCart } from '../../Payment/PaymentCartContext';

const PLAN_MODULE = 'landlord-plan-subscription';
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

const S = {
  // one item: tick · icon │ name ……… price / description ……… Remove (both lines use the full width); hairline between items
  // roomier than a text row (user 2026-12-01): 16 around the hairlines · 40 icon · 16 beside it · 8 name → description · 20 to the note
  items:   { paddingTop: SP2.xs },
  row:     (on, first) => ({ ...UI2.popup.row, gap: SP2.lg, ...(on ? {} : { opacity: OP2.soft }), ...(first ? {} : { paddingTop: SP2.lg, marginTop: SP2.lg, borderTop: `${SZ2.hairline}px solid ${C2.divider}` }) }),
  check:   { ...UI2.center, height: SZ2.icon.lg, padding: 0, border: 'none', background: 'none', cursor: 'pointer', flexShrink: 0 },   // same height as the icon → centred on it
  icon:    UI2.iconBox(SZ2.icon.lg, TONES2.primary),
  body:    { ...UI2.popup.rowBody, gap: SP2.sm },
  line:    { ...UI2.rowBetween(SP2.huge), alignItems: 'baseline' },
  name:    { ...UI2.popup.rowTitle, minWidth: 0 },
  text:    { ...UI2.popup.rowText, minWidth: 0 },
  price:   { ...UI2.text.rowTitleLg, color: C2.navyDeep, whiteSpace: 'nowrap' },
  remove:  { ...UI2.btn.link, color: C2.errorDark, fontSize: FS2.sm, flexShrink: 0 },
  note:    { ...UI2.stepForm.note(TONES2.primary), alignItems: 'flex-start', padding: pad(SP2.lg) },
  cartNote:{ marginTop: SP2.xs },
  due:     { ...UI2.rowBetween(SP2.md) },
  dueSub:  { ...T2.label, marginTop: SP2.xs },
  pay:     { ...UI2.row(SP2.sm), ...T2.label, alignItems: 'flex-start' },   // payment note — plain line, so only ONE tinted box
  payIcon: { fontSize: FS2.lg, color: C2.primary, flexShrink: 0, marginTop: SP2.xxs / 2 },
  total:   T2.kpiValue,   // the standard 20 · 400 figure
  btnIcon: UI2.btnIcon,
};

const NoteRow = ({ icon, children }) => (
  <div style={S.note}>
    <i className={`ti ${icon}`} style={UI2.stepForm.noteIcon} aria-hidden="true" />
    <span style={UI2.minWidth0}>{children}</span>
  </div>
);

export default function PMCartModal({ onClose, onConfirm }) {
  const { items, removeItem, toggleItem, removeItems } = usePaymentCart();
  const [done, setDone] = useState(null);   // null | { purchased, retained }
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState(null);

  const checked = items.filter(i => i.checked);
  const dueToday = checked.reduce((sum, i) => sum + (i.amountDueToday || 0), 0);
  const off = checked.length === 0 || confirming;

  const confirm = async () => {
    if (off) return;
    setConfirming(true);
    setError(null);
    try {
      await onConfirm(checked);
    } catch (err) {
      setConfirming(false);
      setError((err && err.message) || 'Something went wrong completing this purchase. Please try again.');
      return;
    }
    removeItems(checked.map(i => i.id));
    setDone({ purchased: checked, retained: items.filter(i => !i.checked) });
    setConfirming(false);
  };

  // ── Purchased ──
  if (done) {
    const plans = done.purchased.filter(p => p.moduleKey === PLAN_MODULE);
    const others = done.purchased.filter(p => p.moduleKey !== PLAN_MODULE);
    const heading = plans.length && !others.length ? `${plans[0].name} plan is now active`
      : others.length && !plans.length ? `${plural(others.length, 'service')} added to your account`
      : `${plural(done.purchased.length, 'item')} added to your account`;
    return (
      <PanelModal layout="house" title="Your Cart" subtitle="Your purchase is complete." label={heading} onClose={onClose}
        footer={<button type="button" className="un2-btn" style={UI2.btn.brand} onClick={onClose}>Done</button>}>
        <PanelSection>
          {plans.length > 0 && <p style={UI2.popup.text}>{plans.map(p => p.name).join(', ')} {plans.length === 1 ? 'is' : 'are'} now active on your account.</p>}
          {others.length > 0 && (
            <p style={UI2.popup.text}>{others.map(p => p.name).join(', ')} {others.length === 1 ? 'is' : 'are'} now on your account. Assign {others.length === 1 ? 'it' : 'them'} to individual units from each unit's page.</p>
          )}
          {done.retained.length > 0 && (
            <NoteRow icon="ti-shopping-cart">{done.retained.map(r => r.name).join(', ')} still in your cart, unpurchased — open the cart any time to buy or remove.</NoteRow>
          )}
        </PanelSection>
      </PanelModal>
    );
  }

  // ── Cart ──
  return (
    <PanelModal layout="house" title="Your Cart" subtitle="Review selected services and confirm your plan."
      label="Selected items" badge={<span style={UI2.pill(TONES2.primary)}>{plural(items.length, 'item')}</span>} note={error} centerBody={items.length === 0} onClose={onClose}
      footer={<>
        <button type="button" className="un2-btn" style={UI2.btn.soft} onClick={onClose}>Close</button>
        <button type="button" className="un2-btn" style={{ ...UI2.btn.brand, ...(off ? { cursor: 'not-allowed' } : {}) }} disabled={off} onClick={confirm}>
          {confirming ? 'Confirming…' : <>Confirm &amp; Pay{checked.length > 0 ? ` (${checked.length})` : ''} <i className="ti ti-arrow-right" style={S.btnIcon} aria-hidden="true" /></>}
        </button>
      </>}>
      {items.length === 0 ? <EmptyState icon="ti-shopping-cart" text="Your cart is empty." /> : (
        <>
          <PanelSection>
            <div style={S.items}>
              {items.map((item, i) => (
                <div key={item.id} style={S.row(item.checked, i === 0)}>
                  <button type="button" role="checkbox" aria-checked={!!item.checked} aria-label={`Include ${item.name}`} style={S.check} onClick={() => toggleItem(item.id)}>
                    <CheckMark on={item.checked} />
                  </button>
                  <span style={S.icon} aria-hidden="true"><i className={`ti ${item.icon || 'ti-stack-2'}`} /></span>
                  <div style={S.body}>
                    <div style={S.line}>
                      <h4 style={S.name}>{item.name}</h4>
                      <span style={S.price}>{item.priceLabel}</span>
                    </div>
                    <div style={S.line}>
                      <p style={S.text}>{item.checked ? item.subtitle : 'Saved for later — not included in this purchase'}</p>
                      <button type="button" style={S.remove} onClick={() => removeItem(item.id)}><i className="ti ti-trash" aria-hidden="true" /> Remove</button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
            <div style={S.cartNote}><NoteRow icon="ti-info-circle">
              <span style={UI2.strong}>How this is billed:</span> per-unit or per-property services charge nothing today — only once you assign them to a unit. Flat-fee services are charged in full now. Unchecking an item keeps it in your cart without buying it now.
            </NoteRow></div>
          </PanelSection>
          <PanelSection>
            <div style={S.due}>
              <div>
                <h4 style={UI2.popup.sectionTitle}>Due today</h4>
                <div style={S.dueSub}>{checked.length} of {plural(items.length, 'item')} selected</div>
              </div>
              <span style={S.total}>${dueToday.toFixed(2)}</span>
            </div>
            <div style={S.pay}><i className="ti ti-credit-card" style={S.payIcon} aria-hidden="true" /><span style={UI2.minWidth0}>Payment method — not connected yet. Confirming below skips the gateway and completes as a mock purchase.</span></div>
          </PanelSection>
        </>
      )}
    </PanelModal>
  );
}
