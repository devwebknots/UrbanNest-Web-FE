import { AuthProvider, useAuth } from './context/AuthContext';
import { BrowserRouter, Routes, Route, Navigate, useNavigate, useLocation } from 'react-router-dom';
import PermissionGuard from './components/common/PermissionGuard';

// Auth
import LoginModal           from './pages/Login/LoginModal';
import LoginPage, { safeRedirect } from './pages/Login/LoginPage';
import SignUpPage           from './pages/SignUp/SignUpPage';
import OTPVerificationPage  from './pages/OTP/OTPVerificationPage';
import PersonaSelectPage    from './pages/PersonaSelect/PersonaSelectPage';
import ComingSoonPage       from './pages/ComingSoon/ComingSoonPage';

// Independent PM registration wizard
import IndependentPM_Step1  from './pages/IndependentPM/IndependentPM_Step1';
import IndependentPM_Step2  from './pages/IndependentPM/IndependentPM_Step2';
import IndependentPM_Step3  from './pages/IndependentPM/IndependentPM_Step3';

// Landlord registration wizard
import LandlordOnboarding_Step1 from './pages/Landlord/Onboarding/LandlordOnboarding_Step1';
import LandlordOnboarding_Step2 from './pages/Landlord/Onboarding/LandlordOnboarding_Step2';
import LandlordOnboarding_Step3 from './pages/Landlord/Onboarding/LandlordOnboarding_Step3';

// PM Portal
import PMDashboard          from './pages/PMPortal/Dashboard/PMDashboard';
import PMWelcomePage        from './pages/PMPortal/Dashboard/PMWelcomePage';
// Session 49 nav consolidation, folder cleanup — these 6 files used to live
// under pages/PMPortal/Profile/ (a holdover from before Account Settings
// existed as its own concept). Moved to their own pages/PMPortal/
// AccountSettings/ folder so the directory structure matches what they
// actually are. PM Portal's old "Account Settings" nav item used to be a
// separate, entirely dead-link nav section (Profile & Billing / Modules &
// Features / Integrations, none of them routed anywhere). Folded together
// with the old "My Profile" section into one real Account Settings entry
// with 6 tabs — see NavB.jsx and claude/UrbanNest_ActiveBacklog.md.
import PMProfileView        from './pages/PMPortal/AccountSettings/PMProfileView';
import PMSubscriptionPage   from './pages/PMPortal/AccountSettings/PMSubscriptionPage';
import PMBankAccountsTab    from './pages/PMPortal/AccountSettings/PMBankAccountsTab';
import PMTransactionsTab    from './pages/PMPortal/AccountSettings/PMTransactionsTab';
import PMIntegrationsTab    from './pages/PMPortal/AccountSettings/PMIntegrationsTab';
import PMVerificationSettings from './pages/PMPortal/Config/PMVerificationSettings';
import PMListingReadiness from './pages/PMPortal/Config/PMListingReadiness';
// Session 68 — fills the previously-reserved, unbuilt `screening-rules` nav
// slot (NavB.jsx) at /pm-portal/config/screening. See
// screening-configuration/UrbanNest_ScreeningConfiguration_Figma_Review.md
// (Claude Project), Section 18.
import PMScreeningConfiguration from './pages/PMPortal/Config/PMScreeningConfiguration';

// UN Admin Portal
import UNAdminShell          from './pages/UNAdminPortal/UNAdminShell';
import UNAdminDashboard      from './pages/UNAdminPortal/Dashboard/UNAdminDashboard';
import UNAdminServiceCatalog from './pages/UNAdminPortal/Services/Catalog/UNAdminServiceCatalog';
import UNAdminPlanCatalog    from './pages/UNAdminPortal/Plans/UNAdminPlanCatalog';
import UNAdminOnboardDocs    from './pages/UNAdminPortal/OnboardDocs/UNAdminOnboardDocs';
import UNAdminApplicationReview from './pages/UNAdminPortal/Applications/UNAdminApplicationReview';
import UNAdminReferenceData from './pages/UNAdminPortal/Configurations/References/UNAdminReferenceData';
import UNAdminMiscConfig from './pages/UNAdminPortal/Configurations/Miscellaneous/UNAdminMiscConfig';
// Session 50 — UNAdminListingReadiness now renders inside UNAdminRuleEngine's
// "Listings" tab (unchanged, just relocated) rather than being routed here
// directly; see UNAdminRuleEngine.jsx.
import UNAdminRuleEngine from './pages/UNAdminPortal/Configurations/RuleEngine/UNAdminRuleEngine';
// Session 60 — Screening Configuration. Fills NavE.jsx's existing, previously
// unbuilt `config-screening` nav slot (/admin-portal/config/screening) — see
// screening-configuration/UrbanNest_ScreeningConfiguration_Figma_Review.md
// (Claude Project) for the Figma review this implements. No nav change was
// needed: this id/route were already reserved, just had no page behind them.
import UNAdminScreeningConfiguration from './pages/UNAdminPortal/Configurations/Screening/UNAdminScreeningConfiguration';

// Session 70 — Partner Management. Fills NavE.jsx's new top-level
// "Partners" section (single child: Tenant Screening). No backend model
// exists yet for Partner/Provider — runs entirely against Sample Data
// until the real screening-partner backend is built. See
// UNAdminPartnerManagement.jsx's own header for the approved wireframe.
import UNAdminPartnerManagement from './pages/UNAdminPortal/Partners/TenantScreening/UNAdminPartnerManagement';

// UN Admin Portal — Advertise & Monetise — Promotion Engine (Session 48).
// FE-first build, sample-data driven (Product Catalog → Campaigns →
// Analytics & Audit → Overview), per Listings_Overview_Design_Review.md's
// precedent of shipping the UI ahead of any backend model. Shell tab
// switcher wraps all four sub-screens — see PromotionEngine.jsx header.
import PromotionEngine from './pages/UNAdminPortal/Advertise/PromotionEngine/PromotionEngine';
// Session 60 — Website Builder, Phase 1: UN Admin Website Template Management.
import UNAdminWebsiteTemplates from './pages/UNAdminPortal/Configurations/WebsiteTemplates/UNAdminWebsiteTemplates';
// Session 60 — Website Builder, Phase 2: visual website preview (shared WebsiteRenderer).
import WebsiteTemplateVisualPreview from './pages/UNAdminPortal/Configurations/WebsiteTemplates/WebsiteTemplateVisualPreview';

// PMS Onboarding (existing — pending refactor)
import PMSOnboardingStep1   from './PMS_Onboarding_Step1';

// Org PMS Onboarding
import OrgPMS_Step1_CompanyPortfolio   from './pages/OrgPMSOnboarding/OrgPMS_Step1_CompanyPortfolio';
import OrgPMS_Step2_DocumentUpload     from './pages/OrgPMSOnboarding/OrgPMS_Step2_DocumentUpload';
import OrgPMS_Step3_IntegrationMethod  from './pages/OrgPMSOnboarding/OrgPMS_Step3_IntegrationMethod';
import OrgPMS_Step4_PlanSelection      from './pages/OrgPMSOnboarding/OrgPMS_Step4_PlanSelection';
import OrgPMS_Step5_AdditionalServices from './pages/OrgPMSOnboarding/OrgPMS_Step5_AdditionalServices';
import OrgPMS_Step6_Payment            from './pages/OrgPMSOnboarding/OrgPMS_Step6_Payment';
import OrgPMS_Step7_ReviewSubmit       from './pages/OrgPMSOnboarding/OrgPMS_Step7_ReviewSubmit';
import OrgPMS_PendingStatus            from './pages/OrgPMSOnboarding/OrgPMS_PendingStatus';

// Properties
import AddNewProperty from "./pages/Properties/AddProperty/AddNewProperty";
import PMPropertiesPage from './pages/Properties/PMPropertiesPage';
import PMPortfolioPage from './pages/Properties/PMPortfolioPage';
import PMPropertyDetailPage from './pages/Properties/PMPropertyDetailPage';
import PMUnitDetailPage from './pages/Properties/PMUnitDetailPage';
import EditPropertyPage from './pages/Properties/EditProperty/EditPropertyPage';
import EditUnitPage     from './pages/Properties/EditProperty/EditUnitPage';
import { useParams } from 'react-router-dom';

// PM-Portal/Approvals
import PMApprovalsOverview  from './pages/PMPortal/Approvals/PMApprovalsOverview';
import PMApprovalsOwnership from './pages/PMPortal/Approvals/PMApprovalsOwnership';
// Leasing → Applications (moved from Approvals → Overview → Rental Applications)
import LeasingApplicationsPage from './pages/PMPortal/Leasing/Applications/LeasingApplicationsPage';
import LeaseGenerationPage from './pages/PMPortal/Leasing/Applications/LeaseGenerationPage';

// PM-Portal/RBAC
import PMRolesPage    from './pages/PMPortal/RBAC/PMRolesPage';
import PMAssignPage   from './pages/PMPortal/RBAC/PMAssignPage';
import PMMembersPage  from './pages/PMPortal/RBAC/PMMembersPage';
import PMOrgPage      from './pages/PMPortal/RBAC/PMOrgPage';
import PMStaffSignupPage from './pages/PMPortal/RBAC/PMStaffSignupPage';

// PM Portal — Create Listing wizard (Session 47 — Independent PM / Org PM
// Listing capability. A deliberate duplicate of the Landlord wizard's
// shell/tokens, not a persona-prop extension — see
// pmListingWizardShared.jsx's header comment. Org PM live-testing was a
// follow-up slice, done Session 47.
import PMListingStep1_Property from './pages/PMPortal/Listing/PMListingStep1_Property';
import PMListingStep2_Unit from './pages/PMPortal/Listing/PMListingStep2_Unit';
import PMListingStep3_Promote from './pages/PMPortal/Listing/PMListingStep3_Promote';
import PMListingStep4_Publish from './pages/PMPortal/Listing/PMListingStep4_Publish';

// PM Portal — Multi-Unit Listing wizard (LST-12 — PM Portal entry point into
// the Multi-Unit flow). A deliberate duplicate of the Landlord Multi-Unit
// wizard's 4 step files, same reasoning as the Individual wizard above —
// see PMListMultiStep1_Property.jsx's own header note. Entry point is
// PMPropertyDetailPage.jsx's "List Multi Units" button →
// PMUnitSelection.jsx (the real LST-8 readiness gate).
import PMListMultiStep1_Property from './pages/PMPortal/Listing/PMListMultiStep1_Property';
import PMListMultiStep2_Unit from './pages/PMPortal/Listing/PMListMultiStep2_Unit';
import PMListMultiStep3_Promote from './pages/PMPortal/Listing/PMListMultiStep3_Promote';
import PMListMultiStep4_Publish from './pages/PMPortal/Listing/PMListMultiStep4_Publish';

// PM Portal — Marketing → Listings dashboard (Session 47 follow-up).
// NavB.jsx's 'listings' nav item already pointed at
// '/pm-portal/marketing/listings' with no route behind it — this is that
// route. FE-first build per Listings_Overview_Design_Review.md §7: every
// section renders off in-memory mock data for now (no backend wiring yet),
// with "sample" sections carrying a permanent Sample Data watermark.
import PMListingsOverview from './pages/PMPortal/Listing/PMListingsOverview';

// Landlord Portals
import LandlordDashboard from './pages/Landlord/LandlordDashboard';
// Phase 5 (Neyora) Step 3 — real Calendar screen, mounts Neyora's own widget.
import LandlordCalendarPage from './pages/Landlord/LandlordCalendarPage';
import LandlordPortfolioPage from './pages/Landlord/LandlordPortfolioPage';
import LandlordPropertyDetailPage from './pages/Landlord/LandlordPropertyDetailPage';
import LandlordUnitDetailPage from './pages/Landlord/LandlordUnitDetailPage';
import LandlordSettingsPage from './pages/Landlord/Account Settings/LandlordSettingsPage';

// Landlord — Create Listing wizard (Session 41 FE build; wired to the real
// `listings` backend Session 43 — see listingApi.js). Step 4 was built
// Session 41 but never actually imported/routed here until now.
import ListingStep1_Property from './pages/Landlord/Listing/ListingStep1_Property';
import ListingStep2_Unit from './pages/Landlord/Listing/ListingStep2_Unit';
import ListingStep3_Promote from './pages/Landlord/Listing/ListingStep3_Promote';
import ListingStep4_Publish from './pages/Landlord/Listing/ListingStep4_Publish';
import ListMultiStep1_Property from './pages/Landlord/Listing/ListMultiStep1_Property';
import ListMultiUnits from './pages/Landlord/Listing/ListMultiUnits';
import ListMultiStep3_Promote from './pages/Landlord/Listing/ListMultiStep3_Promote';
import ListMultiStep4_Publish from './pages/Landlord/Listing/ListMultiStep4_Publish';

// Landlord — Listings Overview dashboard. Lean counterpart to the PM
// Portal's own PMListingsOverview above — same backend endpoint (pm-
// overview is portal-agnostic despite the name — see that file's own
// header comment), deliberately without the donut/opportunities/bulk-
// select machinery a PM-scale dashboard needs.
import LandlordListingsOverview from './pages/Landlord/Listing/LandlordListingsOverview';

// Invite for all email/phone verifications
import VerifyOwnershipPage from './pages/Invite/VerifyOwnershipPage';

// Marketplace (public, consumer-facing) — Session 50. FE-first homepage
// build against mock data; no public marketplace backend exists yet. Same
// "public page" pattern as VerifyOwnershipPage below — no nav shell, no
// PermissionGuard.
import MarketplaceHomePage from './pages/Marketplace/Home/MarketplaceHomePage';
// Session 51 correction — Favorites no longer has its own route. It opens
// as an in-page modal from inside MarketplaceHomePage itself
// (FavoritesModal, see that file) instead of navigating to a separate
// screen — the user's own ask: a popup to close, not a page to navigate
// back from. Saved Search likewise has no screen — it's an invisible,
// internal-only capture (see MarketplaceHomePage.jsx /
// marketplace_account/models.py), never something a Renter opens.
//
// Session 51, Phase 7 — the two detail pages (Individual Unit / Multi-Unit)
// that MarketplaceHomePage.jsx's own handleCardClick already anticipated
// (see that file's pre-existing comment at the old stub). See
// listings/Marketplace_Listing_Design_Review.md §7 for the evaluation and
// build decisions this implements.
import ListingDetailPage from './pages/Marketplace/Detail/ListingDetailPage';
import PropertyListingDetailPage from './pages/Marketplace/Detail/PropertyListingDetailPage';

// Application Intake — Session 55, Phase 1. Real household/co-applicant
// rental application flow (PE-4 intake slice), wired to the Marketplace
// "Apply Now" CTAs (closing part of MK-7's ComingSoonButton stub — see
// marketplaceDetailShared.jsx's ListingContactCard). Kept as its own
// top-level pages/ApplicationIntake/ module rather than nested under
// pages/Marketplace/, per the user's own call — see that folder's own
// files for the Figma-vs-approach-doc evaluation and sample-content
// decisions this implements.
import ApplicationIntakePage from './pages/ApplicationIntake/ApplicationIntakePage';
import ApplicationSubmittedPage from './pages/ApplicationIntake/ApplicationSubmittedPage';
import CoApplicantInvitePage from './pages/ApplicationIntake/CoApplicantInvitePage';
// PM Direct Application Link — recipient landing + resume by application id.
import PMInvitePage, { ApplicationContinuePage } from './pages/ApplicationIntake/PMInvitePage';
// Session 59 — Renter-facing "Applications" list (follow application
// status). Reached from a new "Applications" item in MarketplaceHomePage's
// account-menu dropdown, right after Favorites. See that file's import
// comment for why this routes to a real page rather than opening as a
// modal like Favorites/Alerts & Communications, and
// ApplicationsListPage.jsx's own header for the local-draft data source
// and the real backend gap it's standing in for.
import ApplicationsListPage from './pages/ApplicationIntake/ApplicationsListPage';

// Payment- Cart/Payment Gateway
import { PaymentCartProvider } from './pages/Payment/PaymentCartContext';

// Phase 3 Stage 3.5 — customer billing, the Website service, the public PM
// Website and UN Admin payment review.
import AccountBillingPage from './pages/AccountBilling/AccountBillingPage';
import WebsitesPage from './pages/Websites/WebsitesPage';
import WebsiteEditorPage from './pages/Websites/WebsiteEditorPage';
import PublicSitePage from './pages/PublicSite/PublicSitePage';
import UNAdminBillingReview from './pages/UNAdminPortal/Billing/UNAdminBillingReview';

// Session 40 — L-4 fix: AddUnitWrapper previously took no props and always
// hardcoded persona="INDEPENDENT_PM" when calling AddNewProperty. The
// Landlord standalone "+ Add Unit" route (added S39) already passed
// persona="LANDLORD" into <AddUnitWrapper persona="LANDLORD" />, but since
// this component never declared a `persona` param, that prop was silently
// dropped — AddNewProperty always fell back to its own default
// (persona = 'INDEPENDENT_PM'), rendering the PM-styled shell for landlords.
// Fix: accept `persona` with the same default as before, so the existing
// PM route (/pm-portal/properties/:id/add-unit, which renders
// <AddUnitWrapper /> with no persona prop) is completely unaffected, while
// the Landlord route's persona="LANDLORD" now actually reaches
// AddNewProperty.
//
// NOTE (still open, not fixed here): the architecture doc also flags that
// the property fetch inside AddNewProperty (GET /api/properties/:id/,
// used to pre-load property name/owners when initialPropertyId is set)
// 404s for self-managed landlord properties (managed_by IS NULL). That's a
// backend-side scoping issue in the properties app view, not something
// fixable from this file — needs properties/views.py to confirm.
function AddUnitWrapper({ persona = 'INDEPENDENT_PM' }) {
  const { id } = useParams();
  return (
    <AddNewProperty
      persona={persona}
      initialPropertyId={id}
    />
  );
}

function AppRoutes() {
  const navigate = useNavigate();
  const location = useLocation();
  const { refreshAuth } = useAuth();

  return (
    <Routes>

      {/* ── Auth ──────────────────────────────────────────────────────────── */}
      <Route path="/"           element={<LoginModal />} />
      <Route path="/login"      element={<LoginPage />} />
      {/* Session 55 — sign-up → verification carries the caller's
          postLoginRedirect (e.g. a co-applicant invitation) and an optional
          pre-filled, locked email. After verification the session is
          refreshed (same as LoginPage does) and the user returns there;
          without a redirect the flow is unchanged (/persona-select). */}
      <Route path="/signup"     element={
        <SignUpPage
          initialEmail={location.state?.prefillEmail}
          lockEmail={!!location.state?.lockEmail}
          onNavigateToLogin={() => navigate('/login', { state: location.state })}
          onNavigateToOTP={(data) => navigate('/verify-otp', { state: { ...data, postLoginRedirect: location.state?.postLoginRedirect } })}
        />
      } />
      <Route path="/verify-otp" element={
        <OTPVerificationPage
          email={location.state?.email}
          phone={location.state?.phone}
          onVerified={async () => {
            await refreshAuth();
            navigate(safeRedirect(location.state?.postLoginRedirect) || '/persona-select');
          }}
          onBack={() => navigate('/signup', { state: location.state })}
        />
      } />
      <Route path="/persona-select" element={<PersonaSelectPage />} />
      <Route path="/pm-staff-signup" element={<PMStaffSignupPage />} />


      {/* ── Independent PM registration wizard ────────────────────────────── */}
      <Route path="/pm-registration"        element={<IndependentPM_Step1 />} />
      <Route path="/pm-registration/step-2" element={<IndependentPM_Step2 />} />
      <Route path="/pm-registration/step-3" element={<IndependentPM_Step3 />} />

      {/* ── Landlord registration wizard ────────────────────────────── */}
      <Route path="/landlord-registration/step-1" element={<LandlordOnboarding_Step1 />} />
      <Route path="/landlord-registration/step-2" element={<LandlordOnboarding_Step2 />} />
      <Route path="/landlord-registration/step-3" element={<LandlordOnboarding_Step3 />} />

      {/* ── PM Portal ─────────────────────────────────────────────────────── */}
      <Route path="/pm-portal/dashboard/welcome"      element={<PMWelcomePage persona="INDEPENDENT_PM" />} />
      <Route path="/pm-portal/dashboard/my-dashboard" element={<PMDashboard   persona="INDEPENDENT_PM" />} />
      {/* Session 49 nav consolidation — old "My Profile" routes kept as
          redirects to the new Account Settings tabs, in case anything else
          still links to them. */}
      <Route path="/pm-portal/profile/persona"        element={<Navigate to="/pm-portal/account/profile" replace />} />
      <Route path="/pm-portal/profile/subscription"   element={<Navigate to="/pm-portal/account/subscription" replace />} />

      {/* ── PM Portal / Account Settings (Session 49 nav consolidation) ───
          One real section, 6 tabs — replaces the old "My Profile" nav item
          (Persona, Subscription & Trial) and the old "Account Settings" nav
          item (Profile & Billing / Modules & Features / Integrations), none
          of which had routes behind them. See NavB.jsx. */}
      <Route path="/pm-portal/account/profile"         element={<PMProfileView />} />
      <Route path="/pm-portal/account/bank-accounts"   element={<PMBankAccountsTab />} />
      <Route path="/pm-portal/account/subscription"    element={<PMSubscriptionPage />} />
      <Route path="/pm-portal/account/services"        element={<PMSubscriptionPage />} />
      <Route path="/pm-portal/account/transactions"    element={<PMTransactionsTab />} />
      <Route path="/pm-portal/account/integrations"    element={<PMIntegrationsTab />} />
      {/* Phase 3 Stage 3.5 — billing & payments (account owners) and the Website service */}
      <Route path="/pm-portal/account/billing"         element={<AccountBillingPage portal="pm" />} />
      <Route path="/pm-portal/marketing/websites" element={<PermissionGuard module="MARKETING_WEBSITE"><WebsitesPage portal="pm" /></PermissionGuard>} />
      <Route path="/pm-portal/marketing/websites/:siteId/edit" element={<PermissionGuard module="MARKETING_WEBSITE"><WebsiteEditorPage portal="pm" /></PermissionGuard>} />
      <Route path="/pm-portal/config/verification-settings" element={<PMVerificationSettings />} />
      <Route path="/pm-portal/config/listing-readiness"     element={<PMListingReadiness />} />
      <Route path="/pm-portal/config/screening"              element={<PMScreeningConfiguration />} />

      {/* ── PM Portal/ Approvals ─────────────────────────────────────────────────────── */}
      <Route path="/pm-portal/approvals"           element={<PermissionGuard module="APPROVALS"><PMApprovalsOverview /></PermissionGuard>} />
      <Route path="/pm-portal/approvals/ownership" element={<PermissionGuard module="APPROVALS"><PMApprovalsOwnership /></PermissionGuard>} />

      {/* ── PM Portal/ Leasing → Applications ───────────────────────────────────────── */}
      <Route path="/pm-portal/leasing/applications"               element={<PermissionGuard module="LEASING"><LeasingApplicationsPage /></PermissionGuard>} />
      <Route path="/pm-portal/leasing/applications/units/:unitId" element={<PermissionGuard module="LEASING"><LeasingApplicationsPage /></PermissionGuard>} />
      {/* Application lifecycle: Lease Generation handoff placeholder (accepted approval offers). */}
      <Route path="/pm-portal/leasing/generate"                   element={<PermissionGuard module="LEASING"><LeaseGenerationPage /></PermissionGuard>} />

      {/* ── PM Portal/ Marketing ─────────────────────────────────────────────────────── */}
      <Route path="/pm-portal/marketing/listings" element={<PermissionGuard module="MARKETING"><PMListingsOverview /></PermissionGuard>} />

      {/* ── PM Portal/ RBAC ─────────────────────────────────────────────────────── */}
      <Route path="/pm-portal/rbac/roles"   element={<PermissionGuard module="ROLES_ACCESS"><PMRolesPage /></PermissionGuard>} />
      <Route path="/pm-portal/rbac/assign"  element={<PermissionGuard module="ROLES_ACCESS"><PMAssignPage /></PermissionGuard>} />
      <Route path="/pm-portal/rbac/members" element={<PermissionGuard module="ROLES_ACCESS"><PMMembersPage /></PermissionGuard>} />
      <Route path="/pm-portal/rbac/org"     element={<PermissionGuard module="ROLES_ACCESS"><PMOrgPage /></PermissionGuard>} />


      {/* ── Org PMS Portal — reuses PM dashboard (NavD when Org-specific nav needed) ── */}
      <Route path="/org-portal/dashboard/welcome"      element={<PMWelcomePage persona="ORGANIZATIONAL_PM" />} />
      <Route path="/org-portal/dashboard/my-dashboard" element={<PMDashboard persona="ORGANIZATIONAL_PM" />} />

      {/* ── Landlord Portals ── */}
      <Route path="/landlord-portal/dashboard" element={<LandlordDashboard />} />
      <Route path="/landlord-portal/portfolio" element={<LandlordPortfolioPage />} />
      <Route path="/landlord-portal/property/:id" element={<LandlordPropertyDetailPage />} />
      <Route path="/landlord-portal/property/:id/unit/:uid" element={<LandlordUnitDetailPage />} />
      <Route path="/landlord-portal/add-property" element={<AddNewProperty persona="LANDLORD" />} />
      <Route path="/landlord-portal/property/:id/add-unit" element={<AddUnitWrapper persona="LANDLORD" />} />
      <Route path="/landlord-portal/settings" element={<LandlordSettingsPage />} />
      {/* Phase 5 (Neyora) Step 3 — real Calendar widget, not a mock. */}
      <Route path="/landlord-portal/calendar" element={<LandlordCalendarPage />} />
      <Route path="/landlord-portal/listings" element={<LandlordListingsOverview />} />
      {/* Phase 3 Stage 3.5 — billing & payments and the Website service */}
      <Route path="/landlord-portal/billing" element={<AccountBillingPage portal="landlord" />} />
      <Route path="/landlord-portal/website" element={<WebsitesPage portal="landlord" />} />
      <Route path="/landlord-portal/website/:siteId/edit" element={<WebsiteEditorPage portal="landlord" />} />

      {/* ── Landlord — Create Listing wizard (Session 41) ── */}
      <Route path="/landlord-portal/property/:id/unit/:uid/list/step-1" element={<ListingStep1_Property />} />
      <Route path="/landlord-portal/property/:id/unit/:uid/list/step-2" element={<ListingStep2_Unit />} />
      <Route path="/landlord-portal/property/:id/unit/:uid/list/step-3" element={<ListingStep3_Promote />} />
      <Route path="/landlord-portal/property/:id/unit/:uid/list/step-4" element={<ListingStep4_Publish />} />

      {/* ── Landlord — Multi-Unit Listing (Session 44 — wired to /api/property-listings/, see propertyListingApi.js) ── */}
      <Route path="/landlord-portal/property/:id/list-multi/step-1" element={<ListMultiStep1_Property />} />
      <Route path="/landlord-portal/property/:id/list-multi/step-2" element={<ListMultiUnits />} />
      <Route path="/landlord-portal/property/:id/list-multi/step-3" element={<ListMultiStep3_Promote />} />
      <Route path="/landlord-portal/property/:id/list-multi/step-4" element={<ListMultiStep4_Publish />} />

      {/* ── UN Admin Portal ───────────────────────────────────────────────── */}
      <Route path="/admin-portal/dashboard" element={
        <UNAdminShell activeId="dashboard" title="Dashboard">
          <UNAdminDashboard />
        </UNAdminShell>
      } />
      <Route path="/admin-portal/services/catalog" element={
        <UNAdminShell activeId="services-catalog" title="Service Catalog">
          <UNAdminServiceCatalog />
        </UNAdminShell>
      } />
      <Route path="/admin-portal/config/plans" element={
        <UNAdminShell activeId="config-plans" title="Plan Catalog">
          <UNAdminPlanCatalog />
        </UNAdminShell>
      } />
      <Route path="/admin-portal/config/onboard-docs" element={
        <UNAdminShell activeId="config-onboard-docs" title="Onboarding Documents">
          <UNAdminOnboardDocs />
        </UNAdminShell>
      } />
      <Route path="/admin-portal/operations/applications" element={
        <UNAdminShell activeId="operations-applications" title="Application Review">
          <UNAdminApplicationReview />
        </UNAdminShell>
      } />
      <Route path="/admin-portal/operations/payment-review" element={
        <UNAdminShell activeId="operations-payment-review" title="Payment Review">
          <UNAdminBillingReview />
        </UNAdminShell>
      } />
      <Route path="/admin-portal/config/reference" element={
        <UNAdminShell activeId="reference-data" title="Reference Data">
          <UNAdminReferenceData />
        </UNAdminShell>
      } />
      {/* Session 50 — "Listing Readiness Rules" became the "Listings" tab of
          the new Rule Engine screen (same content, unchanged); the old URL
          below redirects so any existing bookmark still works. */}
      <Route path="/admin-portal/config/rule-engine" element={
        <UNAdminShell activeId="config-rule-engine" title="Rule Engine">
          <UNAdminRuleEngine />
        </UNAdminShell>
      } />
      <Route path="/admin-portal/config/listing-readiness" element={<Navigate to="/admin-portal/config/rule-engine" replace />} />
      {/* Session 70 — Partner Management. New top-level "Partners" nav
          section (NavE.jsx), single route hosting a 2-tab shell (Partners
          list + Capability Matrix). No backend model exists yet — see
          UNAdminPartnerManagement.jsx's own header. */}
      <Route path="/admin-portal/partners/tenant-screening" element={
        <UNAdminShell activeId="partners-tenant-screening" title="Tenant Screening Partners">
          <UNAdminPartnerManagement />
        </UNAdminShell>
      } />
      {/* Session 60 — Screening Configuration. Real, editable policy values
          (ratios, credit bands, lookback years, mandatory/locked toggles),
          saved to this browser's own localStorage — no backend exists yet.
          Named vendors/engines (Socure, Persona, Plaid, Argyle, TransUnion,
          LexisNexis) and compliance/version claims are Sample-tagged. See
          UNAdminScreeningConfiguration.jsx's own header. */}
      <Route path="/admin-portal/config/screening" element={
        <UNAdminShell activeId="config-screening" title="Screening Configuration">
          <UNAdminScreeningConfiguration />
        </UNAdminShell>
      } />
      {/* Session 60 — Website Builder, Phase 1: Website Template library
          (create / edit / structural preview / publish / unpublish). Backend:
          /api/admin/website-templates/ (websites app), UN_ADMIN only. */}
      <Route path="/admin-portal/config/website-templates" element={
        <UNAdminShell activeId="config-website-templates" title="Website Templates">
          <UNAdminWebsiteTemplates />
        </UNAdminShell>
      } />
      <Route path="/admin-portal/config/website-templates/:id/preview" element={
        <UNAdminShell activeId="config-website-templates" title="Website Preview">
          <WebsiteTemplateVisualPreview />
        </UNAdminShell>
      } />
      <Route path="/admin-portal/config/miscellaneous" element={
        <UNAdminShell activeId="misc-config" title="Miscellaneous Configurations">
          <UNAdminMiscConfig />
        </UNAdminShell>
      } />
      {/* Session 48 — Advertise & Monetise — Promotion Engine. Single tabbed
          page (Overview / Product Catalog / Campaigns / Analytics & Audit)
          per the user's confirmed nav-wiring decision — one new NavE child,
          the 3 existing advertise-* placeholders are left untouched. */}
      <Route path="/admin-portal/advertise/promotion-engine" element={
        <UNAdminShell activeId="advertise-promotion-engine" title="Promotion Engine">
          <PromotionEngine />
        </UNAdminShell>
      } />

      {/* ── PMS Onboarding (existing — pending refactor) ──────────────────── */}
      <Route path="/onboarding" element={<PMSOnboardingStep1 />} />

      {/* ── Placeholders ──────────────────────────────────────────────────── */}
      <Route path="/coming-soon" element={<ComingSoonPage />} />

      {/* ── Organizational PMS onboarding wizard ──────────────────────────── */}
      <Route path="/org-onboarding/step-1"   element={<OrgPMS_Step1_CompanyPortfolio />} />
      <Route path="/org-onboarding/step-2"   element={<OrgPMS_Step2_DocumentUpload />} />
      <Route path="/org-onboarding/step-3"   element={<OrgPMS_Step3_IntegrationMethod />} />
      <Route path="/org-onboarding/step-4"   element={<OrgPMS_Step4_PlanSelection />} />
      <Route path="/org-onboarding/step-5"   element={<OrgPMS_Step5_AdditionalServices />} />
      <Route path="/org-onboarding/step-6"   element={<OrgPMS_Step6_Payment />} />
      <Route path="/org-onboarding/step-7"   element={<OrgPMS_Step7_ReviewSubmit />} />
      {/* Standalone pending/waiting screen — shown when user clicks PENDING persona card */}
      <Route path="/org-onboarding/pending"  element={<OrgPMS_PendingStatus />} />

      {/* ── Properties  ──────────────────────────── */}
      <Route path="/pm-portal/properties"     element={<PermissionGuard module="PROPERTIES"><PMPropertiesPage /></PermissionGuard>} />
      <Route path="/pm-portal/properties/add" element={<PermissionGuard module="PROPERTIES"><AddNewProperty persona="INDEPENDENT_PM" /></PermissionGuard>} />
      <Route path="/org-portal/properties/add"  element={<AddNewProperty persona="ORGANIZATIONAL_PM" />} />
      <Route path="/pm-portal/properties/portfolio/:propertyType" element={<PMPortfolioPage />} />
      <Route path="/pm-portal/properties/:id" element={<PMPropertyDetailPage />} />
      <Route path="/pm-portal/properties/:id/units/:unitId" element={<PMUnitDetailPage />} />
      <Route path="/pm-portal/properties/:id/edit"                    element={<EditPropertyPage />} />
      <Route path="/pm-portal/properties/:id/units/:unitId/edit"      element={<EditUnitPage />} />
      <Route path="/pm-portal/properties/:id/add-unit" element={<AddUnitWrapper />} />

      {/* ── PM Portal — Create Listing wizard (Session 47) ────────────────── */}
      <Route path="/pm-portal/properties/:id/units/:unitId/list/step-1" element={<PermissionGuard module="MARKETING"><PMListingStep1_Property /></PermissionGuard>} />
      <Route path="/pm-portal/properties/:id/units/:unitId/list/step-2" element={<PermissionGuard module="MARKETING"><PMListingStep2_Unit /></PermissionGuard>} />
      <Route path="/pm-portal/properties/:id/units/:unitId/list/step-3" element={<PermissionGuard module="MARKETING"><PMListingStep3_Promote /></PermissionGuard>} />
      <Route path="/pm-portal/properties/:id/units/:unitId/list/step-4" element={<PermissionGuard module="MARKETING"><PMListingStep4_Publish /></PermissionGuard>} />

      {/* ── PM Portal — Multi-Unit Listing wizard (LST-12) ─────────────────── */}
      <Route path="/pm-portal/properties/:id/list-multi/step-1" element={<PermissionGuard module="MARKETING"><PMListMultiStep1_Property /></PermissionGuard>} />
      <Route path="/pm-portal/properties/:id/list-multi/step-2" element={<PermissionGuard module="MARKETING"><PMListMultiStep2_Unit /></PermissionGuard>} />
      <Route path="/pm-portal/properties/:id/list-multi/step-3" element={<PermissionGuard module="MARKETING"><PMListMultiStep3_Promote /></PermissionGuard>} />
      <Route path="/pm-portal/properties/:id/list-multi/step-4" element={<PermissionGuard module="MARKETING"><PMListMultiStep4_Publish /></PermissionGuard>} />

      // Temporary placeholder — replace with PMPropertyDetailPage when built
      {/* NOTE (found, not fixed, this session — see LST-18 in the backlog):
          this route is dead code. The real PMPropertyDetailPage route,
          registered earlier under "── Properties ──"
          (/pm-portal/properties/:id), already matches this exact path and
          wins (React Router v6 takes the first match), so this placeholder
          can never render. Left as-is per this session's own discipline —
          out-of-scope cleanup gets flagged, not folded into the LST-12
          routing change above. */}
      <Route path="/pm-portal/properties/:id" element={
        <div style={{ padding: 40, fontFamily: 'Nunito Sans, sans-serif', color: '#0F172A' }}>
          Property Detail page — coming soon
        </div>
      } />

      {/* ── Invites ──────────────────────────────────────────────────── */}
      <Route path="/verify-ownership" element={<VerifyOwnershipPage />} />

      {/* ── Public PM / Landlord website (Phase 3 Stage 3.5) — no login ── */}
      <Route path="/site/:slug" element={<PublicSitePage />} />

      {/* ── Marketplace (public) ─────────────────────────────────────── */}
      <Route path="/marketplace" element={<MarketplaceHomePage />} />
      {/* Session 51 correction — Favorites and Saved Search both have no
          route of their own now. Favorites opens as an in-page modal from
          MarketplaceHomePage itself (see App.js's import comment above);
          Saved Search is an invisible, internal-only capture with no
          screen at all. */}
      {/* Session 51, Phase 7 — Individual Unit Listing / Multi-Unit
          (PropertyListing) public detail pages. See listings/
          Marketplace_Listing_Design_Review.md §7. */}
      <Route path="/marketplace/listing/:id" element={<ListingDetailPage />} />
      <Route path="/marketplace/property-listing/:id" element={<PropertyListingDetailPage />} />

      {/* ── Application Intake (Session 55, Phase 1) ──────────────────
          Real "Apply Now" entry point, replacing MK-7's ComingSoonButton
          stub for Apply (Book Tour / Contact were already real). See
          pages/ApplicationIntake/ for the full build and its Claude
          Project review doc. */}
      <Route path="/marketplace/listing/:id/apply/*" element={<ApplicationIntakePage kind="listing" />} />
      <Route path="/marketplace/property-listing/:id/apply/*" element={<ApplicationIntakePage kind="property-listing" />} />
      <Route path="/marketplace/application/invite/:token/*" element={<CoApplicantInvitePage />} />
      <Route path="/marketplace/application/pm-invite/:token/*" element={<PMInvitePage />} />
      <Route path="/marketplace/application/:applicationId/continue/*" element={<ApplicationContinuePage />} />
      <Route path="/marketplace/application/:applicationId/status" element={<ApplicationSubmittedPage />} />

      {/* Session 59 — Renter "Applications" list (see ApplicationsListPage.jsx
          and MarketplaceHomePage's account-menu "Applications" entry,
          added right after Favorites). Unlike Favorites/Alerts &
          Communications, this has a real route — see that file's own
          comment for why. */}
      <Route path="/marketplace/account/applications" element={<ApplicationsListPage />} />

    </Routes>
  );
}

function App() {
  return (
    <AuthProvider>
      <PaymentCartProvider>
        <BrowserRouter>
          <AppRoutes />
        </BrowserRouter>
      </PaymentCartProvider>
    </AuthProvider>
  );
}


export default App;
