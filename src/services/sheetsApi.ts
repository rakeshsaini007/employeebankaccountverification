import {
  getActiveAppsScriptUrl,
  isPlaceholderUrl,
} from '../config';
import { SAMPLE_SHEET_ROWS } from '../data/sampleRows';
import type {
  DetailStatus,
  EditableBankFields,
  EmployeeBankRecord,
  FetchEmployeeResponse,
  SheetInfoResponse,
  UpdateEmployeeResponse,
} from '../types';

// In-memory store for offline preview mode only when Apps Script URL is still a placeholder
const previewStore: EmployeeBankRecord[] = SAMPLE_SHEET_ROWS.map((row) => ({ ...row }));

export function isLiveAppsScriptConfigured(): boolean {
  return !isPlaceholderUrl(getActiveAppsScriptUrl());
}

export async function fetchSheetInfo(): Promise<SheetInfoResponse> {
  const gasUrl = getActiveAppsScriptUrl();
  if (isPlaceholderUrl(gasUrl)) {
    return {
      ok: true,
      sheetName: 'Bank Account Update',
      totalRows: previewStore.length,
    };
  }

  const url = `${gasUrl}${gasUrl.includes('?') ? '&' : '?'}action=getSheetInfo`;
  const response = await fetch(url, {
    method: 'GET',
    redirect: 'follow',
  });

  if (!response.ok) {
    throw new Error(`Apps Script returned HTTP ${response.status}`);
  }

  return (await response.json()) as SheetInfoResponse;
}

export async function fetchEmployeeByEhrms(
  ehrmsCode: string
): Promise<FetchEmployeeResponse> {
  const normalizedCode = ehrmsCode.trim().toUpperCase();
  const gasUrl = getActiveAppsScriptUrl();

  if (isPlaceholderUrl(gasUrl)) {
    const match = previewStore.find(
      (r) => r.ehrmsCode.trim().toUpperCase() === normalizedCode
    );
    if (!match) {
      return {
        ok: true,
        found: false,
        error: `No employee found with EHRMS Code ${normalizedCode} in preview sample rows.`,
      };
    }
    return {
      ok: true,
      found: true,
      record: { ...match },
    };
  }

  const separator = gasUrl.includes('?') ? '&' : '?';
  const url = `${gasUrl}${separator}action=getByEhrms&ehrms=${encodeURIComponent(
    normalizedCode
  )}`;

  const response = await fetch(url, {
    method: 'GET',
    redirect: 'follow',
  });

  if (!response.ok) {
    throw new Error(`Failed to fetch from Apps Script (HTTP ${response.status}).`);
  }

  return (await response.json()) as FetchEmployeeResponse;
}

export async function updateEmployeeBankDetails(payload: {
  ehrmsCode: string;
  detailStatus: DetailStatus;
  bankFields: EditableBankFields;
}): Promise<UpdateEmployeeResponse> {
  const normalizedCode = payload.ehrmsCode.trim().toUpperCase();
  const gasUrl = getActiveAppsScriptUrl();

  const body = {
    ehrmsCode: normalizedCode,
    detailStatus: payload.detailStatus,
    bankName: payload.bankFields.bankName.trim().toUpperCase(),
    branchName: payload.bankFields.branchName.trim().toUpperCase(),
    accountNumber: payload.bankFields.accountNumber.trim(),
    ifscCode: payload.bankFields.ifscCode.trim().toUpperCase(),
    passbookName: payload.bankFields.passbookName.trim().toUpperCase(),
  };

  if (isPlaceholderUrl(gasUrl)) {
    const idx = previewStore.findIndex(
      (r) => r.ehrmsCode.trim().toUpperCase() === normalizedCode
    );
    if (idx === -1) {
      return {
        ok: false,
        error: `Employee ${normalizedCode} not found in preview rows.`,
      };
    }

    const updated: EmployeeBankRecord = {
      ...previewStore[idx],
      detailStatus: payload.detailStatus,
      ...(payload.detailStatus === 'Incorrect'
        ? {
            bankName: body.bankName,
            branchName: body.branchName,
            accountNumber: body.accountNumber,
            ifscCode: body.ifscCode,
            passbookName: body.passbookName,
          }
        : {}),
    };

    previewStore[idx] = updated;

    return {
      ok: true,
      message:
        payload.detailStatus === 'Incorrect'
          ? 'Preview updated locally. Configure your Apps Script Deploy URL to save directly to Google Sheets.'
          : 'Preview marked as Correct locally. Configure your Apps Script Deploy URL to save directly to Google Sheets.',
      record: { ...updated },
    };
  }

  // Use text/plain to prevent browser CORS preflight (OPTIONS), which Google Apps Script does not support.
  const response = await fetch(gasUrl, {
    method: 'POST',
    redirect: 'follow',
    headers: {
      'Content-Type': 'text/plain;charset=utf-8',
    },
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    throw new Error(`Failed to update Google Sheet (HTTP ${response.status}).`);
  }

  return (await response.json()) as UpdateEmployeeResponse;
}
