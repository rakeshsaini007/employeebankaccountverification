/**
 * Manual Google Apps Script & Google Sheet Configuration
 * ---------------------------------------------------------------------------
 * 1. Deploy code.js as a Web App in your "Bank Account Update" Google Sheet.
 * 2. Paste your deployed Web App URL below in APPS_SCRIPT_DEPLOY_URL.
 * 3. Paste your Google Sheet URL below in GOOGLE_SHEET_URL for direct navigation.
 */
export const APPS_SCRIPT_DEPLOY_URL =
  "https://script.google.com/macros/s/AKfycbxuiMGbCPBhiUR8VjWUL7iaxSvijXxWOMPIluS_PLOniKHx-alT7V9MFTH0NtwP0UGv/exec";

export const GOOGLE_SHEET_URL =
  "https://docs.google.com/spreadsheets/d/1H7gb_wDN9sFVDAjsvnbYbozbyAu4SoLifD0mXWE7rpY/edit?gid=986062856#gid=986062856";

const STORAGE_GAS_URL_KEY = "bank_update_gas_url_override";
const STORAGE_SHEET_URL_KEY = "bank_update_sheet_url_override";

export function isPlaceholderUrl(url: string): boolean {
  const trimmed = (url || "").trim();
  return (
    !trimmed ||
    trimmed.includes("YOUR_DEPLOYMENT_ID") ||
    trimmed.includes("YOUR_SHEET_ID")
  );
}

export function getActiveAppsScriptUrl(): string {
  if (typeof window !== "undefined") {
    const override = window.localStorage.getItem(STORAGE_GAS_URL_KEY)?.trim();
    if (override && !isPlaceholderUrl(override)) {
      return override;
    }
  }
  return APPS_SCRIPT_DEPLOY_URL.trim();
}

export function getActiveGoogleSheetUrl(): string {
  if (typeof window !== "undefined") {
    const override = window.localStorage.getItem(STORAGE_SHEET_URL_KEY)?.trim();
    if (override && !isPlaceholderUrl(override)) {
      return override;
    }
  }
  return GOOGLE_SHEET_URL.trim();
}

export function setRuntimeUrlOverrides(gasUrl: string, sheetUrl: string): void {
  if (typeof window === "undefined") return;
  if (gasUrl.trim()) {
    window.localStorage.setItem(STORAGE_GAS_URL_KEY, gasUrl.trim());
  } else {
    window.localStorage.removeItem(STORAGE_GAS_URL_KEY);
  }
  if (sheetUrl.trim()) {
    window.localStorage.setItem(STORAGE_SHEET_URL_KEY, sheetUrl.trim());
  } else {
    window.localStorage.removeItem(STORAGE_SHEET_URL_KEY);
  }
}

export function clearRuntimeUrlOverrides(): void {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(STORAGE_GAS_URL_KEY);
  window.localStorage.removeItem(STORAGE_SHEET_URL_KEY);
}
