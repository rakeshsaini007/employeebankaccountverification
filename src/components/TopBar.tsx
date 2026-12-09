import { useEffect, useRef, useState, type FormEvent } from 'react';
import { ExternalLink, Eye, EyeOff, Lock, X } from 'lucide-react';
import { isPlaceholderUrl } from '../config';

export type ActiveTab = 'verify' | 'rules' | 'setup';

interface TopBarProps {
  activeTab: ActiveTab;
  onSelectTab: (tab: ActiveTab) => void;
  sheetUrl: string;
}

const SHEET_ACCESS_PASSWORD = 'Admin@2027';

export function TopBar({ onSelectTab, sheetUrl }: TopBarProps) {
  const hasRealSheetUrl = !isPlaceholderUrl(sheetUrl);
  const [isPromptOpen, setIsPromptOpen] = useState(false);
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isVerified, setIsVerified] = useState(false);

  const passwordInputRef = useRef<HTMLInputElement>(null);
  const directLinkRef = useRef<HTMLAnchorElement>(null);

  useEffect(() => {
    if (isPromptOpen && !isVerified) {
      const timer = window.setTimeout(() => {
        passwordInputRef.current?.focus();
      }, 20);
      return () => window.clearTimeout(timer);
    }
  }, [isPromptOpen, isVerified]);

  const openPasswordPrompt = () => {
    setPassword('');
    setShowPassword(false);
    setErrorMsg(null);
    setIsVerified(false);
    setIsPromptOpen(true);
  };

  const closePasswordPrompt = () => {
    setIsPromptOpen(false);
    setPassword('');
    setShowPassword(false);
    setErrorMsg(null);
    setIsVerified(false);
  };

  const handlePasswordSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (password !== SHEET_ACCESS_PASSWORD) {
      setErrorMsg('Incorrect password. Please try again.');
      passwordInputRef.current?.focus();
      return;
    }

    setErrorMsg(null);
    if (!hasRealSheetUrl) {
      closePasswordPrompt();
      onSelectTab('setup');
      return;
    }

    setIsVerified(true);
    directLinkRef.current?.click();
  };

  return (
    <>
      <header className="bg-white border-b border-slate-200 sticky top-0 z-30">
        <div className="max-w-5xl mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <a
            href="#verify"
            onClick={(e) => {
              e.preventDefault();
              onSelectTab('verify');
            }}
            className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            Bank Account Update
          </a>

          <div className="flex items-center shrink-0">
            <a
              href={hasRealSheetUrl ? sheetUrl : '#setup'}
              onClick={(e) => {
                e.preventDefault();
                openPasswordPrompt();
              }}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-blue-800 rounded-lg hover:bg-blue-900 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 focus-visible:ring-offset-2"
            >
              <Lock className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Open Google Sheet</span>
              <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
            </a>
          </div>
        </div>
      </header>

      {/* Hidden anchor triggered immediately upon password verification */}
      {hasRealSheetUrl && (
        <a
          ref={directLinkRef}
          href={sheetUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="hidden"
          tabIndex={-1}
          aria-hidden="true"
        >
          Open Google Sheet
        </a>
      )}

      {isPromptOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 px-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="sheet-password-title"
        >
          <div className="w-full max-w-sm bg-white border border-slate-200 rounded-xl shadow-lg overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
              <div className="flex items-center gap-2">
                <Lock className="w-4 h-4 text-blue-800" aria-hidden="true" />
                <h2
                  id="sheet-password-title"
                  className="text-sm font-semibold text-slate-900"
                >
                  Protected Google Sheet Access
                </h2>
              </div>
              <button
                type="button"
                onClick={closePasswordPrompt}
                aria-label="Close password prompt"
                className="p-1 text-slate-400 hover:text-slate-700 rounded-md transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            {!isVerified ? (
              <form onSubmit={handlePasswordSubmit} className="p-5 space-y-4">
                <div>
                  <label
                    htmlFor="sheet-access-password"
                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    Enter Password to Open Google Sheet
                  </label>
                  <div className="relative">
                    <input
                      ref={passwordInputRef}
                      id="sheet-access-password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="off"
                      value={password}
                      onChange={(e) => {
                        setPassword(e.target.value);
                        if (errorMsg) setErrorMsg(null);
                      }}
                      placeholder="Enter password"
                      className={`w-full pl-3.5 pr-10 py-2.5 text-sm bg-white border rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 ${
                        errorMsg
                          ? 'border-red-400 focus:ring-red-600'
                          : 'border-slate-300 focus:ring-blue-700 focus:border-blue-700'
                      }`}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
                    >
                      {showPassword ? (
                        <EyeOff className="w-4 h-4" aria-hidden="true" />
                      ) : (
                        <Eye className="w-4 h-4" aria-hidden="true" />
                      )}
                    </button>
                  </div>
                  {errorMsg && (
                    <p role="alert" className="mt-1.5 text-xs font-medium text-red-700">
                      {errorMsg}
                    </p>
                  )}
                </div>

                <div className="flex items-center justify-end gap-2.5 pt-1">
                  <button
                    type="button"
                    onClick={closePasswordPrompt}
                    className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 text-xs font-semibold text-white bg-blue-800 rounded-lg hover:bg-blue-900 transition-colors cursor-pointer"
                  >
                    Unlock Sheet
                  </button>
                </div>
              </form>
            ) : (
              <div className="p-5 space-y-4">
                <p className="text-sm text-slate-700">
                  Password verified. Click below if the Google Sheet did not open automatically.
                </p>
                <div className="flex items-center justify-end gap-2.5">
                  <button
                    type="button"
                    onClick={closePasswordPrompt}
                    className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer"
                  >
                    Close
                  </button>
                  <a
                    href={sheetUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={closePasswordPrompt}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-blue-800 rounded-lg hover:bg-blue-900 transition-colors"
                  >
                    <span>Continue to Google Sheet</span>
                    <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                  </a>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}
