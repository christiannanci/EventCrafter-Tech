import './App.css'
import { Suspense, useEffect } from 'react'
import { Toaster } from "@/components/ui/toaster"
import { QueryClientProvider } from '@tanstack/react-query'
import { queryClientInstance } from '@/lib/query-client'
import VisualEditAgent from '@/lib/VisualEditAgent'
import NavigationTracker from '@/lib/NavigationTracker'
import { pagesConfig } from './pages.config'
import { BrowserRouter as Router, Route, Routes } from 'react-router-dom';
import PageNotFound from './lib/PageNotFound';
import { AuthProvider, useAuth } from '@/lib/AuthContext';
import UserNotRegisteredError from '@/components/UserNotRegisteredError';
import AIAssistant from './pages/AIAssistant';
import ResetPassword from './pages/ResetPassword';
import ForgotPassword from './pages/ForgotPassword';
import PaymentReturn from './pages/PaymentReturn';
import ArticlePage from './pages/ArticlePage';
import Waitlist from './pages/Waitlist';
import Install from './pages/Install';
import BecomeProvider from './pages/BecomeProvider';
import ProviderGuide from './pages/ProviderGuide';
import DashboardRedirect from '@/lib/DashboardRedirect';

const { Pages, Layout, mainPage } = pagesConfig;
const mainPageKey = mainPage ?? Object.keys(Pages)[0];
const MainPage = mainPageKey ? Pages[mainPageKey] : <></>;

const LayoutWrapper = ({ children, currentPageName }) => Layout ?
  <Layout currentPageName={currentPageName}>{children}</Layout>
  : <>{children}</>;

// Pages reservees aux membres inscrits : un visiteur non connecte est renvoye vers la page de connexion/inscription.
// Pour ouvrir de nouveau une page au public, retirez simplement son nom de cette liste.
const MEMBERS_ONLY_PAGES = ['About', 'LegalNotice', 'TermsOfService', 'PrivacyPolicy', 'SEOCameroun'];

const MembersOnly = ({ children }) => {
  const { isAuthenticated, isLoadingAuth, navigateToLogin } = useAuth();
  useEffect(() => {
    if (!isLoadingAuth && !isAuthenticated) navigateToLogin();
  }, [isLoadingAuth, isAuthenticated]);
  if (isLoadingAuth || !isAuthenticated) return <PageFallback />;
  return children;
};

const PageFallback = () => (
  <div className="fixed inset-0 flex items-center justify-center">
    <div className="w-8 h-8 border-4 border-stone-200 border-t-[#FF6B35] rounded-full animate-spin"></div>
  </div>
);

const AuthenticatedApp = () => {
  const { isLoadingAuth, isLoadingPublicSettings, authError, navigateToLogin } = useAuth();

  if (isLoadingPublicSettings || isLoadingAuth) {
    return (
      <div className="fixed inset-0 flex items-center justify-center">
        <div className="w-8 h-8 border-4 border-slate-200 border-t-slate-800 rounded-full animate-spin"></div>
      </div>
    );
  }

  if (authError) {
    if (authError.type === 'user_not_registered') {
      return <UserNotRegisteredError />;
    } else if (authError.type === 'auth_required') {
      navigateToLogin();
      return null;
    }
  }

  return (
    <Suspense fallback={<PageFallback />}>
      <Routes>
        <Route path="/" element={
          <LayoutWrapper currentPageName={mainPageKey}>
            <MainPage />
          </LayoutWrapper>
        } />
        {Object.entries(Pages).map(([path, Page]) => (
          <Route
            key={path}
            path={`/${path}`}
            element={
              <LayoutWrapper currentPageName={path}>
                {MEMBERS_ONLY_PAGES.includes(path) ? <MembersOnly><Page /></MembersOnly> : <Page />}
              </LayoutWrapper>
            }
          />
        ))}
        <Route
          path="/AIAssistant"
          element={
            <LayoutWrapper currentPageName="AIAssistant">
              <AIAssistant />
            </LayoutWrapper>
          }
        />
        <Route
          path="/ResetPassword"
          element={
            <LayoutWrapper currentPageName="ResetPassword">
              <ResetPassword />
            </LayoutWrapper>
          }
        />
        <Route
          path="/ForgotPassword"
          element={
            <LayoutWrapper currentPageName="ForgotPassword">
              <ForgotPassword />
            </LayoutWrapper>
          }
        />
        <Route
          path="/PaymentReturn"
          element={
            <LayoutWrapper currentPageName="PaymentReturn">
              <PaymentReturn />
            </LayoutWrapper>
          }
        />
        <Route
          path="/articles/:slug"
          element={
            <LayoutWrapper currentPageName="Inspiration">
              <ArticlePage />
            </LayoutWrapper>
          }
        />
        <Route
          path="/liste-attente"
          element={
            <LayoutWrapper currentPageName="Waitlist">
              <Waitlist />
            </LayoutWrapper>
          }
        />
        <Route
          path="/install"
          element={
            <LayoutWrapper currentPageName="Install">
              <Install />
            </LayoutWrapper>
          }
        />
        <Route
          path="/devenir-prestataire"
          element={
            <LayoutWrapper currentPageName="BecomeProvider">
              <BecomeProvider />
            </LayoutWrapper>
          }
        />
        <Route
          path="/guide-prestataire"
          element={
            <LayoutWrapper currentPageName="ProviderGuide">
              <ProviderGuide />
            </LayoutWrapper>
          }
        />
        <Route path="/Dashboard" element={<DashboardRedirect />} />
        <Route path="*" element={<PageNotFound />} />
      </Routes>
    </Suspense>
  );
};

function App() {
  return (
    <AuthProvider>
      <QueryClientProvider client={queryClientInstance}>
        <Router>
          <NavigationTracker />
          <AuthenticatedApp />
        </Router>
        <Toaster />
        <VisualEditAgent />
      </QueryClientProvider>
    </AuthProvider>
  )
}

export default App
