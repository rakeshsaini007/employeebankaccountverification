import { useState, type FormEvent } from 'react';
import { Check, Copy, ExternalLink, RotateCcw } from 'lucide-react';
import {
  APPS_SCRIPT_DEPLOY_URL,
  GOOGLE_SHEET_URL,
  clearRuntimeUrlOverrides,
  getActiveAppsScriptUrl,
  getActiveGoogleSheetUrl,
  isPlaceholderUrl,
  setRuntimeUrlOverrides,
} from '../config';

interface SetupGuideViewProps {
  onConfigUpdated: () => void;
}

const APPS_SCRIPT_SNIPPET = `// Paste the full code from /code.js in your project root into:
// Google Sheet ("Bank Account Update") -> Extensions -> Apps Script -> Code.gs
// Then click: Deploy -> New deployment -> Web app
//   Execute as: Me
//   Who has access: Anyone
// Copy the generated Web App URL (https://script.google.com/macros/s/.../exec)
// and paste it into src/config.ts -> APPS_SCRIPT_DEPLOY_URL.`;

export function SetupGuideView({ onConfigUpdated }: SetupGuideViewProps) {
  const [gasUrlInput, setGasUrlInput] = useState(
    isPlaceholderUrl(getActiveAppsScriptUrl()) ? '' : getActiveAppsScriptUrl()
  );
  const [sheetUrlInput, setSheetUrlInput] = useState(
    isPlaceholderUrl(getActiveGoogleSheetUrl()) ? '' : getActiveGoogleSheetUrl()
  );
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [copiedSnippet, setCopiedSnippet] = useState(false);

  const handleSaveOverrides = (e: FormEvent) => {
    e.preventDefault();
    setRuntimeUrlOverrides(gasUrlInput, sheetUrlInput);
    setSavedNotice(
      'Connection URLs saved in your browser for testing. Remember to paste them into src/config.ts before deploying to Vercel.'
    );
    onConfigUpdated();
  };

  const handleResetOverrides = () => {
    clearRuntimeUrlOverrides();
    setGasUrlInput(
      isPlaceholderUrl(APPS_SCRIPT_DEPLOY_URL) ? '' : APPS_SCRIPT_DEPLOY_URL
    );
    setSheetUrlInput(
      isPlaceholderUrl(GOOGLE_SHEET_URL) ? '' : GOOGLE_SHEET_URL
    );
    setSavedNotice('Browser overrides cleared. Using values from src/config.ts.');
    onConfigUpdated();
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(APPS_SCRIPT_SNIPPET);
      setCopiedSnippet(true);
      setTimeout(() => setCopiedSnippet(false), 1800);
    } catch {
      // Clipboard API unavailable
    }
  };

  return (
    <section className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Google Apps Script &amp; Vercel Deployment
        </h1>
        <p className="mt-1.5 text-sm text-slate-600 max-w-2xl">
          Connect your &ldquo;Bank Account Update&rdquo; Google Sheet using the backend in <span className="font-mono text-slate-800">code.js</span>, paste the deploy URL manually into <span className="font-mono text-slate-800">src/config.ts</span>, and host the React frontend on Vercel.
        </p>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-200">
        <div className="p-6 space-y-5">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Test Connection in Browser (Optional)
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              For permanent production builds on Vercel, paste your URLs directly inside{' '}
              <span className="font-mono text-slate-800">src/config.ts</span>. You can also test your Apps Script Web App URL here right away.
            </p>
          </div>

          <form onSubmit={handleSaveOverrides} className="space-y-4">
            <div className="grid grid-cols-1 gap-4">
              <div>
                <label
                  htmlFor="gas-url-input"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  Google Apps Script Deploy URL
                </label>
                <input
                  id="gas-url-input"
                  type="url"
                  value={gasUrlInput}
                  onChange={(e) => setGasUrlInput(e.target.value)}
                  placeholder="https://script.google.com/macros/s/AKfycb.../exec"
                  className="w-full px-3.5 py-2.5 text-sm font-mono bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-700 focus:border-blue-700"
                />
              </div>

              <div>
                <label
                  htmlFor="sheet-url-input"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  Google Sheet URL (for Open Google Sheet button)
                </label>
                <input
                  id="sheet-url-input"
                  type="url"
                  value={sheetUrlInput}
                  onChange={(e) => setSheetUrlInput(e.target.value)}
                  placeholder="https://docs.google.com/spreadsheets/d/YOUR_SHEET_ID/edit"
                  className="w-full px-3.5 py-2.5 text-sm font-mono bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-700 focus:border-blue-700"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="submit"
                className="px-4 py-2 text-xs font-semibold text-white bg-blue-800 rounded-lg hover:bg-blue-900 transition-colors cursor-pointer"
              >
                Apply Test URLs
              </button>
              <button
                type="button"
                onClick={handleResetOverrides}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Use src/config.ts Defaults</span>
              </button>
            </div>

            {savedNotice && (
              <p className="text-xs font-medium text-emerald-700">{savedNotice}</p>
            )}
          </form>
        </div>

        <div className="p-6 space-y-4">
          <div className="flex items-center justify-between gap-4">
            <h2 className="text-base font-semibold text-slate-900">
              01. Deploy code.js in Google Apps Script
            </h2>
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 rounded-md hover:bg-slate-200 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              {copiedSnippet ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
                  <span>Copied</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Copy Note</span>
                </>
              )}
            </button>
          </div>

          <ol className="list-decimal list-inside space-y-2 text-sm text-slate-700 leading-relaxed">
            <li>
              Open your Google Sheet named{' '}
              <span className="font-semibold text-slate-900">Bank Account Update</span>.
            </li>
            <li>
              Click <span className="font-medium text-slate-900">Extensions &rarr; Apps Script</span>.
            </li>
            <li>
              Copy the entire contents of <span className="font-mono text-slate-900">code.js</span> from the project root and paste it into{' '}
              <span className="font-mono text-slate-900">Code.gs</span>.
            </li>
            <li>
              Click <span className="font-medium text-slate-900">Deploy &rarr; New deployment</span>, select{' '}
              <span className="font-medium text-slate-900">Web app</span>, set{' '}
              <em>Execute as: Me</em> and <em>Who has access: Anyone</em>.
            </li>
            <li>
              Authorize access and copy the generated <span className="font-mono text-slate-900">/exec</span> URL.
            </li>
          </ol>

          <pre className="p-4 rounded-lg bg-slate-900 text-slate-100 text-xs font-mono overflow-x-auto leading-relaxed">
            {APPS_SCRIPT_SNIPPET}
          </pre>
        </div>

        <div className="p-6 space-y-3">
          <h2 className="text-base font-semibold text-slate-900">
            02. Configure src/config.ts &amp; Deploy to Vercel
          </h2>
          <ol className="list-decimal list-inside space-y-2 text-sm text-slate-700 leading-relaxed">
            <li>
              Open <span className="font-mono text-slate-900">src/config.ts</span> and replace{' '}
              <span className="font-mono text-slate-900">APPS_SCRIPT_DEPLOY_URL</span> with your Web App URL and{' '}
              <span className="font-mono text-slate-900">GOOGLE_SHEET_URL</span> with your spreadsheet URL.
            </li>
            <li>
              Push this repository to GitHub, GitLab, or Bitbucket, and import it into Vercel (Framework Preset: <span className="font-medium text-slate-900">Vite</span>, Build Command: <span className="font-mono text-slate-900">npm run build</span>, Output Directory: <span className="font-mono text-slate-900">dist</span>).
            </li>
          </ol>
          <div className="pt-2">
            <a
              href="https://vercel.com/new"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-800 hover:text-blue-900 hover:underline"
            >
              <span>Open Vercel New Project</span>
              <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}
