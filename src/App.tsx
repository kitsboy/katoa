import { Suspense, lazy, useEffect } from 'react';
import { AuthProvider } from './contexts/AuthContext';
import { LanguageProvider, useLanguage } from './contexts/LanguageContext';
import { CurrencyProvider } from './contexts/CurrencyContext';
import { ToastProvider } from './components/Toast';
import { ErrorBoundary } from './components/ErrorBoundary';
import { DemoBanner } from './components/DemoBanner';
import { BrowserRouter, Routes, Route, Navigate, useLocation, useParams } from 'react-router-dom';
import { Navbar } from './components/Navbar';
import { Footer } from './components/Footer';
import { MobileNav } from './components/MobileNav';
import { PwaInstallPrompt } from './components/PwaInstallPrompt';
import { PwaCreatorPrompt } from './components/PwaCreatorPrompt';
import { ChangelogModal } from './components/ChangelogModal';
import { RouteTransition } from './components/RouteTransition';
import { ProtectedRoute } from './components/ProtectedRoute';
import { SupabaseStatusBanner } from './components/SupabaseStatusBanner';
import { useAuth } from './contexts/AuthContext';

import { HomePage } from './pages/HomePage';
const ExplorePage = lazy(() => import('./pages/ExplorePage').then((m) => ({ default: m.ExplorePage })));
const WishlistRoutePage = lazy(() => import('./pages/WishlistRoutePage').then((m) => ({ default: m.WishlistRoutePage })));
const DashboardPage = lazy(() => import('./pages/DashboardPage').then((m) => ({ default: m.DashboardPage })));
const ProjectPage = lazy(() => import('./pages/ProjectPage').then((m) => ({ default: m.ProjectPage })));
const SettingsPage = lazy(() => import('./pages/SettingsPage').then((m) => ({ default: m.SettingsPage })));
const AboutPage = lazy(() => import('./pages/AboutPage').then((m) => ({ default: m.AboutPage })));
const ContactPage = lazy(() => import('./pages/ContactPage').then((m) => ({ default: m.ContactPage })));
const PricingPage = lazy(() => import('./pages/PricingPage').then((m) => ({ default: m.PricingPage })));
const ComparisonPage = lazy(() => import('./pages/ComparisonPage').then((m) => ({ default: m.ComparisonPage })));
const TermsPage = lazy(() => import('./pages/TermsPage').then((m) => ({ default: m.TermsPage })));
const PrivacyPage = lazy(() => import('./pages/PrivacyPage').then((m) => ({ default: m.PrivacyPage })));
const AuthPage = lazy(() => import('./pages/AuthPage').then((m) => ({ default: m.AuthPage })));
const FAQPage = lazy(() => import('./pages/FAQPage').then((m) => ({ default: m.FAQPage })));
const NotFoundPage = lazy(() => import('./pages/NotFoundPage').then((m) => ({ default: m.NotFoundPage })));
const PitchPage = lazy(() => import('./pages/PitchPage').then((m) => ({ default: m.PitchPage })));
const SecurityPage = lazy(() => import('./pages/SecurityPage').then((m) => ({ default: m.SecurityPage })));
const RoadmapPage = lazy(() => import('./pages/RoadmapPage').then((m) => ({ default: m.RoadmapPage })));
const TemplatesPage = lazy(() => import('./pages/TemplatesPage').then((m) => ({ default: m.TemplatesPage })));
const PressKitPage = lazy(() => import('./pages/PressKitPage').then((m) => ({ default: m.PressKitPage })));
const MeetupKitPage = lazy(() => import('./pages/MeetupKitPage').then((m) => ({ default: m.MeetupKitPage })));
const CaseStudiesPage = lazy(() => import('./pages/CaseStudiesPage').then((m) => ({ default: m.CaseStudiesPage })));
const DemoPage = lazy(() => import('./pages/DemoPage').then((m) => ({ default: m.DemoPage })));
const BugBountyPage = lazy(() => import('./pages/BugBountyPage').then((m) => ({ default: m.BugBountyPage })));
const ThankYouPage = lazy(() => import('./pages/ThankYouPage').then((m) => ({ default: m.ThankYouPage })));
const CreatorsPage = lazy(() => import('./pages/CreatorsPage').then((m) => ({ default: m.CreatorsPage })));
const MessagesPage = lazy(() => import('./pages/MessagesPage').then((m) => ({ default: m.MessagesPage })));
const Nip05ClaimPage = lazy(() => import('./pages/Nip05ClaimPage').then((m) => ({ default: m.Nip05ClaimPage })));
const CreatorGuidelinesPage = lazy(() =>
  import('./pages/CreatorGuidelinesPage').then((m) => ({ default: m.CreatorGuidelinesPage }))
);
const VerifyReleasePage = lazy(() =>
  import('./pages/VerifyReleasePage').then((m) => ({ default: m.VerifyReleasePage }))
);
const CreatorProfilePage = lazy(() =>
  import('./pages/CreatorProfilePage').then((m) => ({ default: m.CreatorProfilePage }))
);

function ProfileUsernameRedirect() {
  const { username } = useParams();
  return <Navigate to={username ? `/u/${encodeURIComponent(username)}` : '/explore'} replace />;
}

function PageLoader() {
  const { t } = useLanguage();
  return (
    <div className="min-h-[40vh] px-4 py-16" role="status" aria-busy="true" aria-label={t('common.loading')}>
      <div className="max-w-3xl mx-auto space-y-3">
        <div className="h-8 w-2/5 rounded-lg bg-white/10" />
        <div className="h-4 w-full rounded-lg bg-white/[0.06]" />
        <div className="h-4 w-4/5 rounded-lg bg-white/[0.06]" />
        <div className="h-40 w-full rounded-2xl bg-white/[0.05] mt-6" />
      </div>
    </div>
  );
}

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [pathname]);
  return null;
}

function RouteAnnouncer() {
  const { pathname } = useLocation();
  const { t } = useLanguage();

  const pageName = (() => {
    const segment = pathname.split('/').filter(Boolean)[0] ?? 'home';
    const labels: Record<string, string> = {
      '': t('nav.route.home'),
      home: t('nav.route.home'),
      explore: t('nav.route.explore'),
      wishlist: t('nav.route.wishlist'),
      u: t('creator.profile'),
      profile: t('creator.profile'),
      dashboard: t('dashboard.title'),
      settings: t('nav.route.settings'),
      auth: t('common.signIn'),
      about: t('nav.route.about'),
      contact: t('nav.route.contact'),
      faq: t('nav.route.faq'),
      pricing: t('nav.route.pricing'),
      comparison: t('nav.route.comparison'),
      pitch: t('nav.route.pitch'),
      terms: t('nav.route.terms'),
      privacy: t('nav.route.privacy'),
      project: t('nav.route.project'),
      security: t('security.title'),
      roadmap: t('roadmap.inApp.title'),
      templates: t('nav.templates'),
      press: t('footer.press'),
      meetup: t('footer.meetup'),
      'case-studies': t('footer.caseStudies'),
      creators: t('footer.creators'),
      messages: t('nav.messages'),
      nip05: t('footer.nip05'),
    };
    return labels[segment] ?? segment;
  })();

  return (
    <p className="sr-only" aria-live="polite" aria-atomic="true">
      {t('a11y.navigatedTo')} {pageName}
    </p>
  );
}

function ExplorePreload() {
  useEffect(() => {
    const id = window.setTimeout(() => {
      void import('./pages/ExplorePage');
      void import('./pages/ComparisonPage');
      void import('./pages/FAQPage');
      void import('./pages/DashboardPage');
    }, 400);
    return () => window.clearTimeout(id);
  }, []);
  return null;
}

const FanHome = lazy(() => import('./pages/FanHome'));

function AppShell() {
  const { isDemoUser, user, loading } = useAuth();
  const { t } = useLanguage();
  return (
    <>
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-[300] focus:px-4 focus:py-2 focus:bg-neon-cyan-500 focus:text-charcoal-950 focus:rounded-lg">
        {t('a11y.skipToContent')}
      </a>
      <Navbar />
      <div className="app-below-nav">
      {isDemoUser ? <DemoBanner /> : <SupabaseStatusBanner />}
      <ExplorePreload />
      <RouteAnnouncer />
      <main id="main" tabIndex={-1} className="outline-none">
        <ErrorBoundary>
          <Suspense fallback={<PageLoader />}>
            <Routes>
              <Route path="/" element={<RouteTransition>{loading ? <PageLoader /> : user && !isDemoUser ? <FanHome /> : <HomePage />}</RouteTransition>} />
              <Route path="/explore" element={<RouteTransition><ExplorePage /></RouteTransition>} />
              <Route path="/wishlist/:slug" element={<RouteTransition><WishlistRoutePage /></RouteTransition>} />
              <Route path="/wishlist" element={<Navigate to="/explore" replace />} />
              <Route path="/u/:username" element={<RouteTransition><CreatorProfilePage /></RouteTransition>} />
              <Route path="/profile/:username" element={<ProfileUsernameRedirect />} />
              <Route path="/auth" element={<RouteTransition><AuthPage /></RouteTransition>} />
              <Route path="/about" element={<RouteTransition><AboutPage /></RouteTransition>} />
              <Route path="/contact" element={<RouteTransition><ContactPage /></RouteTransition>} />
              <Route path="/faq" element={<RouteTransition><FAQPage /></RouteTransition>} />
              <Route path="/pricing" element={<RouteTransition><PricingPage /></RouteTransition>} />
              <Route path="/comparison" element={<RouteTransition><ComparisonPage /></RouteTransition>} />
              <Route path="/compare" element={<Navigate to="/comparison" replace />} />
              <Route path="/pitch" element={<RouteTransition><PitchPage /></RouteTransition>} />
              <Route path="/security" element={<RouteTransition><SecurityPage /></RouteTransition>} />
              <Route path="/verify" element={<RouteTransition><VerifyReleasePage /></RouteTransition>} />
              <Route path="/verify/:hash" element={<RouteTransition><VerifyReleasePage /></RouteTransition>} />
              <Route path="/roadmap" element={<RouteTransition><RoadmapPage /></RouteTransition>} />
              <Route path="/templates" element={<RouteTransition><TemplatesPage /></RouteTransition>} />
              <Route path="/press" element={<RouteTransition><PressKitPage /></RouteTransition>} />
              <Route path="/meetup" element={<RouteTransition><MeetupKitPage /></RouteTransition>} />
              <Route path="/case-studies" element={<RouteTransition><CaseStudiesPage /></RouteTransition>} />
              <Route path="/demo" element={<RouteTransition><DemoPage /></RouteTransition>} />
              <Route path="/security/bounty" element={<RouteTransition><BugBountyPage /></RouteTransition>} />
              <Route path="/demo/test" element={<RouteTransition><DemoPage /></RouteTransition>} />
              <Route path="/thank-you" element={<RouteTransition><ThankYouPage /></RouteTransition>} />
              <Route path="/creators" element={<RouteTransition><CreatorsPage /></RouteTransition>} />
              <Route path="/messages" element={<RouteTransition><MessagesPage /></RouteTransition>} />
              <Route path="/nip05" element={<RouteTransition><Nip05ClaimPage /></RouteTransition>} />
              <Route path="/creators/guidelines" element={<RouteTransition><CreatorGuidelinesPage /></RouteTransition>} />
              <Route path="/terms" element={<RouteTransition><TermsPage /></RouteTransition>} />
              <Route path="/privacy" element={<RouteTransition><PrivacyPage /></RouteTransition>} />
              <Route path="/dashboard" element={<RouteTransition><ProtectedRoute><DashboardPage /></ProtectedRoute></RouteTransition>} />
              <Route path="/project/:slug" element={<RouteTransition><ProtectedRoute><ProjectPage /></ProtectedRoute></RouteTransition>} />
              <Route path="/project" element={<RouteTransition><ProtectedRoute><ProjectPage /></ProtectedRoute></RouteTransition>} />
              <Route path="/settings" element={<RouteTransition><ProtectedRoute><SettingsPage /></ProtectedRoute></RouteTransition>} />
              <Route path="/404" element={<RouteTransition><NotFoundPage /></RouteTransition>} />
              <Route path="*" element={<RouteTransition><NotFoundPage /></RouteTransition>} />
            </Routes>
          </Suspense>
        </ErrorBoundary>
      </main>
      </div>
      <Footer />
      <MobileNav />
      <PwaInstallPrompt />
      <PwaCreatorPrompt />
      <ChangelogModal />
    </>
  );
}

function App() {
  return (
    <AuthProvider>
      <LanguageProvider>
        <CurrencyProvider>
          <ToastProvider>
            <BrowserRouter>
              <ScrollToTop />
              <AppShell />
            </BrowserRouter>
          </ToastProvider>
        </CurrencyProvider>
      </LanguageProvider>
    </AuthProvider>
  );
}

export default App;