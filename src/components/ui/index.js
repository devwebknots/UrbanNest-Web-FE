/**
 * src/components/ui/index.js
 * Barrel export for all shared UI components.
 * Import from here, never from individual files directly.
 *
 * Usage:
 *   import { Button, Input, CustomDropdown } from '../components/ui';
 */

export { default as Button }              from './Button';
export { default as Input }               from './Input';
export { default as Select }              from './Select';
export { default as Divider }             from './Divider';
export { default as TestimonialCarousel } from './TestimonialCarousel';
export { default as CustomDropdown }      from './CustomDropdown';

// ⏳ Pending:
// export { default as SvgIcon } from './SvgIcon';

// ═════════════════════════════════════════════════════════════════════════════
// VERSION 2 — Design System v2 components (all new / redesigned screens use these).
// Page frame pieces (PageShell, TopBar, Grid, PageFooter, Breadcrumb, PageWave) live in components/layout.
//   import { PageShell, Grid, PageFooter } from '../../components/layout';
//   import { HeroBanner, SectionCard, StatCard } from '../../components/ui';
// ═════════════════════════════════════════════════════════════════════════════
//
// Recipe for a new screen (no hand-written spacing, sizes or grid columns):
//
//   <PageShell activePage="leases" title="Leases" avatarText="NW">      ← sidebar + topbar + page padding + section gaps
//     <HeroBanner … />                                                   ← optional banner
//     <Grid layout="four"> <StatCard/> ×4 </Grid>                        ← KPI row
//     <Grid layout="wideLeft">                                           ← 2-column section (≈ 60 / 40)
//       <SectionCard icon="ti-…" title="…">…</SectionCard>
//       <SectionCard icon="ti-…" title="…">…</SectionCard>
//     </Grid>
//     <Grid layout="three"> …3 SectionCards… </Grid>
//     <SectionCard as="section" title="…">…</SectionCard>                ← full-width section
//     <PageFooter />
//   </PageShell>
//
// Grid layouts (GRID2 in constants/layout.js): two · three · four · wideLeft · split · wideRight · aside
//
// Inside cards:
//   ListRow     icon/avatar + title + meta + trailing action (divided or hover rows)
//   EmptyState  illustration + message for empty card bodies (UI2.empty / UI2.emptyInline for text only)
//   MessageItem message bubble for dark cards
//   MediaListItem photo tile + label/value rows (units, listings)
//   DataTable   header + rows table (ledgers, directories)
//   ActionTile  tinted 2×2 action tiles · MetricBar label/value + progress bar
//   BarChart · DonutChart · Sparkline · LineChart · Gauge   charts in v2 colours
//   PropertyCard  photo card for portfolio grids · SectionHeader  heading + filters above a card grid
//   PropertyRow wide property row (photo · name/status · ownership ring · stats · links) for the portfolio list
//   AssetRow    light property row (photo · tags · inline metrics · actions) for dashboards
//   ProgressRing · MiniBars  animated ring / small month bars · CountUp  animated number
//
// Dashboard pieces (Landlord dashboard is the reference):
//   ProfileHero light hero, photo feathered in on the right · KpiStrip  4 KPIs in ONE container
//   ListingsHero dashboard-hero styles + height, banner art as one background image (Listings)
//   OpenHero    open page hero (no box, bleeds to the edges) + full-width stats band — list pages (Portfolio)
//   PageWave    soft sky wash + rolling waves behind the top bar / header — <PageShell backdrop={<PageWave />}>
//   <PageShell animate> staggers the sections in on load
//   Detail pages: DetailHeader (title · pill · Edit · address + aside) · StatGroup (stats in one container)
//                 FactCard (caps label · icon · value · sub — 6 in <Grid layout="six">)
//                 PhotoBento (big photo + 2×2 tiles + Add) · un2-cols (divided columns in one panel)
//   TextLink    "View All →" text action with sliding arrow (never hand-build link buttons)
//   FilterMenu  filter icon in a card header → dropdown to pick one option (e.g. a property)
//   Card patterns in UI2: cardFill · capsLabel · labelRow · context · subhead · cardFoot · strong ·
//   delta() · amount() · legendRow/Key/Val · accentItem() · tintRow  (see constants/components.js)
//
// Page chrome:
//   Breadcrumb  trail above a detail hero · TabBar (pill = page sections, underline = in-card)
//   PropertyHero photo-slider banner for property / unit detail pages (pair with a StatTile snapshot card)
//   StatTile    icon + value + label tile (2×2 snapshot grids)
//   UI2 (constants/components.js) for text, pills, tags, buttons, icon boxes, tiles;
//   LAYOUT2.rowGap / inlineGap for spacing.
export { default as HeroBanner, HeroStat } from './HeroBanner';
export { default as PropertyHero } from './PropertyHero';
export { default as StatTile } from './StatTile';
export { default as SectionCard, CardHeader } from './SectionCard';
export { default as StatCard, Wave } from './StatCard';
export { default as PropertyListItem } from './PropertyListItem';
export { default as InsightCard } from './InsightCard';
export { default as CardWave } from './CardWave';
export { default as CornerArt } from './CornerArt';
export { default as CardPattern, patternFor, CARD_PATTERNS } from './CardPattern';
export { default as ListRow } from './ListRow';
export { default as EmptyState } from './EmptyState';
export { default as MessageItem } from './MessageItem';
export { default as TabBar } from './TabBar';
export { default as MetricBar } from './MetricBar';
export { default as ActionTile } from './ActionTile';
export { default as MediaListItem } from './MediaListItem';
export { default as MediaCard } from './MediaCard';
export { default as PhotoCard } from './PhotoCard';   // vertical photo card: inset photo + glass tags · title · text · hairline footer (PM Services, PM Subscription plans)   // horizontal page card: flush photo │ status · title · text · small actions (PM Services Included)
export { default as PropertyCard, OptionsMenu } from './PropertyCard';
export { default as PropertyRow } from './PropertyRow';
export { default as SectionHeader } from './SectionHeader';
export { default as DataTable } from './DataTable';
export { default as ProfileHero } from './ProfileHero';
export { default as WaveHero } from './WaveHero';
export { default as ListingsHero } from './ListingsHero';
export { default as HeroStats } from './HeroStats';   // Listings hero stats row (round icon · caps label · figure, hairline split) — reusable on its own
export { default as OpenHero } from './OpenHero';
export { default as KpiStrip } from './KpiStrip';
export { default as AssetRow } from './AssetRow';
export { default as CountUp } from './CountUp';
export { default as TextLink } from './TextLink';
export { default as CategoryTile } from './CategoryTile';   // photo-led portfolio category tile (PM All Properties)
export { default as TicketCard } from './TicketCard';   // already-paid / owned item: details │ tear line │ action
export { default as MediaViewer } from './MediaViewer';     // photo / video pop-up: only the media
export { default as Particles } from './Particles';   // falling leaves / rain over a photo (sign-in page)
export { default as ActionTray } from './ActionTray';
export { default as DetailHeader } from './DetailHeader';
export { default as StatGroup } from './StatGroup';
export { default as StatSpark } from './StatSpark';   // tiny month bars + % (StatGroup value)
export { default as FactCard } from './FactCard';
export { default as FilterMenu, filterTrigger, MENU_LIST } from './FilterMenu';
export { default as PhotoBento } from './PhotoBento';
export { BarChart, DonutChart, Sparkline, LineChart, Gauge, ProgressRing, MiniBars, MultiLineChart, SegmentDonut, rampColor, segmentMidpoints } from './Charts';

// Forms + wizards (Create Listing is the reference) — VERSION 2 FORM STANDARD documented at the top of FormField.jsx:
//   Stepper (numbered steps) · FormField + ReadField + FIELD2 (caps label · standard field boxes) ·
//   Switch · Checkbox · RadioPill · ChoiceTile (small choice tile) · ChoiceCard (★ THE standard BIG choice tile — every big selectable tile) · MapPreview (static map) · WizardFooter (sticky bar)
export { default as Stepper } from './Stepper';     // earlier horizontal bar — reference only, use StepBar
export { default as StepBar } from './StepBar';     // ★ horizontal progress bar of the v2 wizards (StepList look in a row)
export { default as StepList } from './StepList';   // VERTICAL step list beside a form (PM My Profile) — <Grid layout="steps">
export { default as BankArt } from './BankArt';     // bank empty-state illustration (blob · bank · "+" badge) — PM Bank Accounts
export { default as BankHeroArt } from './BankHeroArt';   // flat 2D bank building for a page header (PM Bank Accounts)
export { default as CardsArt } from './CardsArt';
export { default as StatsCard } from './StatsCard';   // page-header stats in one white card (icon · label · value · note) — taller version of StatsLine, no page uses it right now
export { default as StatsLine } from './StatsLine';   // slim one-line stats strip — PM Transactions · PM Services · PM Integrations
export { default as Carousel } from './Carousel';   // THE sideways card row with the standard round white arrows (UI2.carouselArrow)
export { default as NavyGlow } from './NavyGlow';
export { default as PaymentCard } from './PaymentCard';   // payment card visual (masked) — PM Subscription & Billing · Org onboarding Payment
export { default as LayersArt } from './LayersArt';   // glassy stack-of-layers mark for navy plan-card heads (PM Subscription)   // navy feature-card background (glow + wave band + sweep lines) — PM Subscription banner   // two tilted bank cards — "select an account" empty state (PM Bank Accounts)

export { default as FormField, ReadField, SelectField, IconField, FIELD2 } from './FormField';
export { default as ColorField } from './ColorField';   // colour picker: swatch + hex FIELD2.input (Website editor)
export { default as ExpandRow } from './ExpandRow';     // expandable list row: title · status · chevron / meta → opens its content (Website editor)
export { default as PasswordMeter } from './PasswordMeter';   // password strength under a password field (Sign Up, Verify Ownership)
export { default as OtpInput } from './OtpInput';             // 6-digit code boxes (Verify Ownership)
export { Switch, Checkbox, RadioPill, RadioMark, CheckMark, ChoiceTile, ChoiceCard } from './FormControls';
export { default as MapPreview } from './MapPreview';
export { default as WizardFooter } from './WizardFooter';
export { default as SuccessModal } from './SuccessModal';   // celebration pop-up for completed actions (banner · animated check · receipt ticket)
export { default as FormattedText } from './FormattedText';   // long plain backend text → headings · titled rows · paragraphs
export { default as PanelModal, PanelSection } from './PanelModal';   // ★ THE standard pop-up (navy brand panel │ white sheet) + its sections — every new pop-up (user 2026-12-01)
export { default as Modal, ModalSection } from './Modal';   // OLDER pop-up template — kept for existing pop-ups; new ones use PanelModal (icon · title · subtitle · scrolling body · footer) + titled form sections
