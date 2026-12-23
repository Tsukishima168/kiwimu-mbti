import { Analytics } from "@vercel/analytics/react";
import { publicPage } from "./utils/publicPage";
import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import { readSupabaseLoginStatus } from './components/KiwimuUniverseRail';
import LocalizedUniverseRail from './components/LocalizedUniverseRail';
import { trackEvent } from './utils/crossSiteTracking';
import { getAuthSupabaseClient } from './utils/supabaseAuthBridge';
import './styles/tailwind.css';
import './styles/kiwimu-universe.css';
import './styles/kiwimu-site.css';
import PwaUpdateNotice from './components/PwaUpdateNotice';
import { startPwaUpdateMonitor } from './utils/pwaUpdates';

const rootElement = document.getElementById('root');
if (!rootElement) {
  throw new Error("Could not find root element to mount to");
}

const isOgRenderRoute = window.location.pathname.includes('/og-render');
if (!isOgRenderRoute) startPwaUpdateMonitor();

// Read-only login lookup for the rail's `login_status` field (no side effects).
const getRailLoginStatus = () => readSupabaseLoginStatus(getAuthSupabaseClient());

const root = ReactDOM.createRoot(rootElement);
root.render(
  <React.StrictMode>
    {!isOgRenderRoute && (
      <LocalizedUniverseRail
        currentSite="kiwimu"
        fromParam="mbti_universe_nav"
        tagCurrentSite
        onTrack={trackEvent}
        getLoginStatus={getRailLoginStatus}
      />
    )}
    <App />
    {publicPage(window.location.href, document.cookie) && <Analytics beforeSend={event => {
      const url = publicPage(event.url, document.cookie);
      return url ? { ...event, url } : null;
    }} />}
    {!isOgRenderRoute && <PwaUpdateNotice />}
  </React.StrictMode>
);
