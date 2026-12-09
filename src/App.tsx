import { useEffect, useState } from 'react';
import { SetupGuideView } from './components/SetupGuideView';
import { TopBar, type ActiveTab } from './components/TopBar';
import { ValidationRulesView } from './components/ValidationRulesView';
import { VerificationWorkspace } from './components/VerificationWorkspace';
import { getActiveGoogleSheetUrl, isPlaceholderUrl } from './config';
import { fetchSheetInfo, isLiveAppsScriptConfigured } from './services/sheetsApi';

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('verify');
  const [sheetUrl, setSheetUrl] = useState<string>(() => getActiveGoogleSheetUrl());
  const [configVersion, setConfigVersion] = useState(0);

  useEffect(() => {
    const configuredSheetUrl = getActiveGoogleSheetUrl();
    setSheetUrl(configuredSheetUrl);

    if (isLiveAppsScriptConfigured()) {
      fetchSheetInfo()
        .then((info) => {
          if (info.ok && info.sheetUrl && isPlaceholderUrl(configuredSheetUrl)) {
            setSheetUrl(info.sheetUrl);
          }
        })
        .catch(() => {
          // Non-blocking: user may still fetch records or check setup tab
        });
    }
  }, [configVersion]);

  const handleSheetUrlDiscovered = (discoveredUrl: string) => {
    if (discoveredUrl && isPlaceholderUrl(getActiveGoogleSheetUrl())) {
      setSheetUrl(discoveredUrl);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      <TopBar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        sheetUrl={sheetUrl}
      />

      <main className="flex-1 w-full max-w-5xl mx-auto px-6 py-8">
        {activeTab === 'verify' && (
          <VerificationWorkspace
            key={configVersion}
            sheetUrl={sheetUrl}
            onSheetUrlDiscovered={handleSheetUrlDiscovered}
            onOpenSetup={() => setActiveTab('setup')}
          />
        )}

        {activeTab === 'rules' && <ValidationRulesView />}

        {activeTab === 'setup' && (
          <SetupGuideView
            onConfigUpdated={() => setConfigVersion((v) => v + 1)}
          />
        )}
      </main>
    </div>
  );
}
