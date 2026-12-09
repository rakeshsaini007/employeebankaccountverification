import { useEffect, useRef, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  Lock,
  PencilLine,
  Search,
} from 'lucide-react';
import {
  fetchEmployeeByEhrms,
  isLiveAppsScriptConfigured,
  updateEmployeeBankDetails,
} from '../services/sheetsApi';
import type {
  BankValidationErrors,
  DetailStatus,
  EditableBankFields,
  EmployeeBankRecord,
} from '../types';
import {
  ACCOUNT_NUMBER_REGEX,
  IFSC_REGEX,
  sanitizeAccountNumberInput,
  sanitizeEhrmsInput,
  sanitizeEnglishAlphabetField,
  sanitizeIfscInput,
  sanitizePassbookNameInput,
  validateBankVerificationForm,
} from '../utils/validation';

interface VerificationWorkspaceProps {
  sheetUrl: string;
  onSheetUrlDiscovered: (url: string) => void;
  onOpenSetup: () => void;
}

const SAMPLE_EHRMS_CODES = ['2155802', '462176', '1005894', '996636'];

export function VerificationWorkspace({
  sheetUrl,
  onSheetUrlDiscovered,
  onOpenSetup,
}: VerificationWorkspaceProps) {
  const [ehrmsQuery, setEhrmsQuery] = useState('');
  const [ehrmsHint, setEhrmsHint] = useState<string | null>(null);

  const [isFetching, setIsFetching] = useState(false);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [record, setRecord] = useState<EmployeeBankRecord | null>(null);
  const [rowIndex, setRowIndex] = useState<number | null>(null);

  const [detailStatus, setDetailStatus] = useState<DetailStatus>('');
  const [bankFields, setBankFields] = useState<EditableBankFields>({
    bankName: '',
    branchName: '',
    accountNumber: '',
    ifscCode: '',
    passbookName: '',
  });
  const [fieldWarnings, setFieldWarnings] = useState<
    Partial<Record<keyof EditableBankFields, string>>
  >({});
  const [validationErrors, setValidationErrors] =
    useState<BankValidationErrors>({});

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitFeedback, setSubmitFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const requestSeqRef = useRef(0);
  const lastFetchedCodeRef = useRef('');
  const isLiveMode = isLiveAppsScriptConfigured();

  const applyFetchedRecord = (
    fetched: EmployeeBankRecord,
    fetchedRowIndex?: number
  ) => {
    setRecord(fetched);
    setRowIndex(fetchedRowIndex ?? null);
    setDetailStatus(fetched.detailStatus || '');
    setBankFields({
      bankName: fetched.bankName.toUpperCase(),
      branchName: fetched.branchName.toUpperCase(),
      accountNumber: fetched.accountNumber,
      ifscCode: fetched.ifscCode.toUpperCase(),
      passbookName: fetched.passbookName.toUpperCase(),
    });
    setFieldWarnings({});
    setValidationErrors({});
    setSubmitFeedback(null);
  };

  const runLookup = async (rawCode: string) => {
    const code = rawCode.trim().toUpperCase();
    if (!code) {
      setFetchError('Enter कर्मचारी का EHRMS कोड to fetch employee details.');
      return;
    }

    const seq = ++requestSeqRef.current;
    lastFetchedCodeRef.current = code;
    setIsFetching(true);
    setFetchError(null);
    setSubmitFeedback(null);

    try {
      const result = await fetchEmployeeByEhrms(code);
      if (seq !== requestSeqRef.current) return;

      if (result.sheetUrl) {
        onSheetUrlDiscovered(result.sheetUrl);
      }

      if (!result.ok) {
        setRecord(null);
        setFetchError(result.error || 'Unable to read from Google Sheet.');
        return;
      }

      if (!result.found || !result.record) {
        setRecord(null);
        setFetchError(
          result.error || `No employee record found for EHRMS Code ${code}.`
        );
        return;
      }

      applyFetchedRecord(result.record, result.rowIndex);
    } catch (err) {
      if (seq !== requestSeqRef.current) return;
      setRecord(null);
      setFetchError(
        err instanceof Error
          ? err.message
          : 'Network error while connecting to Google Apps Script.'
      );
    } finally {
      if (seq === requestSeqRef.current) {
        setIsFetching(false);
      }
    }
  };

  // Auto-fetch when user types a 5+ character EHRMS code
  useEffect(() => {
    const trimmed = ehrmsQuery.trim().toUpperCase();
    if (trimmed.length < 5 || trimmed === lastFetchedCodeRef.current) {
      return;
    }

    const timer = window.setTimeout(() => {
      void runLookup(trimmed);
    }, 550);

    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ehrmsQuery]);

  const handleEhrmsChange = (raw: string) => {
    const { value, strippedNonEnglish } = sanitizeEhrmsInput(raw);
    setEhrmsQuery(value);
    setEhrmsHint(
      strippedNonEnglish
        ? 'Only uppercase English letters and digits (A-Z, 0-9) are allowed.'
        : null
    );
    if (!value) {
      lastFetchedCodeRef.current = '';
      setFetchError(null);
    }
  };

  const handleLookupSubmit = (e: FormEvent) => {
    e.preventDefault();
    void runLookup(ehrmsQuery);
  };

  const handleQuickSample = (code: string) => {
    setEhrmsQuery(code);
    setEhrmsHint(null);
    void runLookup(code);
  };

  const handleStatusSelect = (nextStatus: DetailStatus) => {
    setDetailStatus(nextStatus);
    setSubmitFeedback(null);
    setValidationErrors((prev) => ({ ...prev, detailStatus: undefined }));

    // If switching to "Correct", lock fields and restore fetched values
    if (nextStatus === 'Correct' && record) {
      setBankFields({
        bankName: record.bankName.toUpperCase(),
        branchName: record.branchName.toUpperCase(),
        accountNumber: record.accountNumber,
        ifscCode: record.ifscCode.toUpperCase(),
        passbookName: record.passbookName.toUpperCase(),
      });
      setFieldWarnings({});
      setValidationErrors({});
    }
  };

  const handleBankFieldChange = (
    field: keyof EditableBankFields,
    raw: string
  ) => {
    if (detailStatus !== 'Incorrect') return;

    let sanitizedValue = raw;
    let warning: string | undefined;

    if (field === 'bankName') {
      const res = sanitizeEnglishAlphabetField(raw, false);
      sanitizedValue = res.value;
      if (res.strippedNonEnglish) {
        warning = 'Uppercase English alphabets only.';
      }
    } else if (field === 'branchName') {
      const res = sanitizeEnglishAlphabetField(raw, true);
      sanitizedValue = res.value;
      if (res.strippedNonEnglish) {
        warning = 'Uppercase English characters only.';
      }
    } else if (field === 'accountNumber') {
      const res = sanitizeAccountNumberInput(raw);
      sanitizedValue = res.value;
      if (res.strippedNonEnglish) {
        warning = 'Digits (0-9) only.';
      }
    } else if (field === 'ifscCode') {
      const res = sanitizeIfscInput(raw);
      sanitizedValue = res.value;
      if (res.strippedNonEnglish) {
        warning = 'Uppercase alphanumeric (A-Z, 0-9) only.';
      }
    } else if (field === 'passbookName') {
      const res = sanitizePassbookNameInput(raw);
      sanitizedValue = res.value;
      if (res.strippedNonEnglish) {
        warning = 'Uppercase English alphabets (A-Z) and spaces only.';
      }
    }

    const updatedFields = { ...bankFields, [field]: sanitizedValue };
    setBankFields(updatedFields);
    setFieldWarnings((prev) => ({ ...prev, [field]: warning }));
    setSubmitFeedback(null);

    const nextErrors = validateBankVerificationForm(detailStatus, updatedFields);
    setValidationErrors((prev) => ({
      ...prev,
      [field]: nextErrors[field],
    }));
  };

  const handleResetEdits = () => {
    if (!record) return;
    setBankFields({
      bankName: record.bankName.toUpperCase(),
      branchName: record.branchName.toUpperCase(),
      accountNumber: record.accountNumber,
      ifscCode: record.ifscCode.toUpperCase(),
      passbookName: record.passbookName.toUpperCase(),
    });
    setFieldWarnings({});
    setValidationErrors({});
    setSubmitFeedback(null);
  };

  const handleSaveSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!record) return;

    if (detailStatus === 'Incorrect' && !hasBankFieldChanges) {
      setSubmitFeedback({
        type: 'error',
        text: 'Update at least one field in Bank Passbook & Account Information before saving.',
      });
      return;
    }

    const errors = validateBankVerificationForm(detailStatus, bankFields);
    setValidationErrors(errors);

    if (Object.keys(errors).length > 0) {
      setSubmitFeedback({
        type: 'error',
        text: 'Resolve the highlighted validation errors before saving.',
      });
      return;
    }

    setIsSubmitting(true);
    setSubmitFeedback(null);

    try {
      const response = await updateEmployeeBankDetails({
        ehrmsCode: record.ehrmsCode,
        detailStatus,
        bankFields,
      });

      if (response.sheetUrl) {
        onSheetUrlDiscovered(response.sheetUrl);
      }

      if (!response.ok || !response.record) {
        setSubmitFeedback({
          type: 'error',
          text: response.error || 'Failed to update the Google Sheet.',
        });
        return;
      }

      applyFetchedRecord(response.record, response.rowIndex ?? rowIndex ?? undefined);
      setSubmitFeedback({
        type: 'success',
        text:
          response.message ||
          'Employee bank verification status updated successfully.',
      });
    } catch (err) {
      setSubmitFeedback({
        type: 'error',
        text:
          err instanceof Error
            ? err.message
            : 'Network error while saving to Google Apps Script.',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const isBankEditable = detailStatus === 'Incorrect';
  const hasBankFieldChanges = Boolean(
    record &&
      (bankFields.bankName.trim().toUpperCase() !==
        record.bankName.trim().toUpperCase() ||
        bankFields.branchName.trim().toUpperCase() !==
          record.branchName.trim().toUpperCase() ||
        bankFields.accountNumber.trim() !== record.accountNumber.trim() ||
        bankFields.ifscCode.trim().toUpperCase() !==
          record.ifscCode.trim().toUpperCase() ||
        bankFields.passbookName.trim().toUpperCase() !==
          record.passbookName.trim().toUpperCase())
  );
  const isSaveDisabled =
    isSubmitting || !detailStatus || (isBankEditable && !hasBankFieldChanges);
  const accountDigitsCount = bankFields.accountNumber.trim().length;
  const isAccountValid = ACCOUNT_NUMBER_REGEX.test(bankFields.accountNumber.trim());
  const isIfscValid = IFSC_REGEX.test(bankFields.ifscCode.trim());

  return (
    <div className="space-y-8">
      {/* Page Title & Mode Notice */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 text-balance">
            Employee Bank Account Verification
          </h1>
        </div>

        {!isLiveMode && (
          <div className="flex items-center gap-3 text-xs text-slate-600 shrink-0">
            <button
              type="button"
              onClick={onOpenSetup}
              className="font-semibold text-blue-800 hover:underline cursor-pointer"
            >
              Connect Apps Script URL
            </button>
          </div>
        )}
      </div>

      {/* EHRMS Lookup Bar */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <form
          onSubmit={handleLookupSubmit}
          className="flex flex-col sm:flex-row sm:items-end gap-3"
        >
          <div className="flex-1">
            <label
              htmlFor="ehrms-lookup-input"
              className="block text-sm font-semibold text-slate-900 mb-1.5"
            >
              कर्मचारी का EHRMS कोड (EHRMS Code)
            </label>
            <div className="relative">
              <Search
                className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                id="ehrms-lookup-input"
                type="text"
                inputMode="text"
                autoComplete="off"
                value={ehrmsQuery}
                onChange={(e) => handleEhrmsChange(e.target.value)}
                placeholder="Enter EHRMS Code (e.g. 2155802)"
                className="w-full pl-10 pr-4 py-2.5 text-sm font-mono tabular-nums uppercase bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-700 focus:border-blue-700"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={isFetching}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-blue-800 rounded-lg hover:bg-blue-900 disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap shrink-0 min-h-[42px]"
          >
            {isFetching ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                <span>Fetching...</span>
              </>
            ) : (
              <span>Fetch Details</span>
            )}
          </button>
        </form>

        {ehrmsHint && (
          <p className="text-xs text-amber-700 font-medium">{ehrmsHint}</p>
        )}

        {!isLiveMode && (
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600 pt-1">
            <span>Sample EHRMS codes from sheet:</span>
            {SAMPLE_EHRMS_CODES.map((code, index) => (
              <span key={code} className="inline-flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => handleQuickSample(code)}
                  className="font-mono tabular-nums font-semibold text-blue-800 hover:underline cursor-pointer"
                >
                  {code}
                </button>
                {index < SAMPLE_EHRMS_CODES.length - 1 && (
                  <span className="text-slate-300" aria-hidden="true">
                    /
                  </span>
                )}
              </span>
            ))}
          </div>
        )}

        {fetchError && (
          <div
            role="alert"
            className="flex items-start gap-2.5 p-3.5 rounded-lg bg-red-50 border border-red-200 text-sm text-red-800"
          >
            <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
            <span>{fetchError}</span>
          </div>
        )}
      </div>

      {/* Empty State before an employee is loaded */}
      {!record && !isFetching && (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-2">
          <h2 className="text-base font-semibold text-slate-900">
            No Employee Record Loaded
          </h2>
          <p className="text-sm text-slate-600 max-w-md mx-auto">
            Type an employee&rsquo;s EHRMS Code above to automatically load their service and bank passbook details from the sheet.
          </p>
        </div>
      )}

      {/* Skeleton loading state */}
      {isFetching && !record && (
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4 animate-pulse">
          <div className="h-5 w-48 bg-slate-200 rounded" />
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="h-14 bg-slate-100 rounded-lg" />
            <div className="h-14 bg-slate-100 rounded-lg" />
            <div className="h-14 bg-slate-100 rounded-lg" />
            <div className="h-14 bg-slate-100 rounded-lg" />
            <div className="h-14 bg-slate-100 rounded-lg" />
            <div className="h-14 bg-slate-100 rounded-lg" />
          </div>
        </div>
      )}

      {/* Loaded Employee Form */}
      {record && (
        <form
          onSubmit={handleSaveSubmit}
          noValidate
          className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-200"
        >
          {/* Record Header Summary */}
          <div className="p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="text-lg font-bold text-slate-900">
                {record.employeeNameHi}
              </h2>
              <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-600">
                <span className="font-mono tabular-nums font-medium text-slate-800">
                  EHRMS {record.ehrmsCode}
                </span>
                <span aria-hidden="true">·</span>
                <span>{record.designation}</span>
              </div>
            </div>
          </div>

          {/* Section 1: Non-Editable Employee Details */}
          <div className="p-6 space-y-4">
            <div className="flex items-center justify-between gap-4">
              <h3 className="text-sm font-semibold text-slate-900">
                Employee &amp; Posting Details
              </h3>
              <span className="inline-flex items-center gap-1.5 text-xs text-slate-500">
                <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Read-only</span>
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  कर्मचारी का EHRMS कोड
                </label>
                <input
                  type="text"
                  readOnly
                  value={record.ehrmsCode}
                  className="w-full px-3.5 py-2 text-sm font-mono tabular-nums bg-slate-50 border border-slate-200 rounded-lg text-slate-700 cursor-not-allowed focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  कर्मचारी का नाम (हिन्दी में)
                </label>
                <input
                  type="text"
                  readOnly
                  value={record.employeeNameHi}
                  className="w-full px-3.5 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-700 cursor-not-allowed focus:outline-none"
                />
              </div>

              <div className="md:col-span-2">
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  कार्यरत स्थल का नाम
                </label>
                <input
                  type="text"
                  readOnly
                  value={record.workPlace}
                  className="w-full px-3.5 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-700 cursor-not-allowed focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  मोबाईल नं०
                </label>
                <input
                  type="text"
                  readOnly
                  value={record.mobileNo}
                  className="w-full px-3.5 py-2 text-sm font-mono tabular-nums bg-slate-50 border border-slate-200 rounded-lg text-slate-700 cursor-not-allowed focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  पदनाम
                </label>
                <input
                  type="text"
                  readOnly
                  value={record.designation}
                  className="w-full px-3.5 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-700 cursor-not-allowed focus:outline-none"
                />
              </div>
            </div>
          </div>

          {/* Section 2: Bank Account Detail(Correct/Incorrect) & Bank Fields */}
          <div className="p-6 space-y-6">
            {/* Last Column Selector (Always Editable) */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-5 border-b border-slate-200">
              <div>
                <span className="block text-sm font-semibold text-slate-900">
                  Bank Account Detail(Correct/Incorrect)
                </span>
                <p className="mt-1 text-xs text-slate-600">
                  {detailStatus === 'Incorrect'
                    ? 'Incorrect selected — the 5 bank account fields below are unlocked for correction in uppercase English.'
                    : detailStatus === 'Correct'
                    ? 'Correct selected — the 5 bank account fields remain locked.'
                    : 'Choose Correct to confirm, or Incorrect to unlock and update the 5 bank account fields.'}
                </p>
                {validationErrors.detailStatus && (
                  <p className="mt-1.5 text-xs font-medium text-red-700">
                    {validationErrors.detailStatus}
                  </p>
                )}
              </div>

              <div className="flex items-center gap-3 shrink-0">
                <div
                  role="group"
                  aria-label="Bank Account Detail(Correct/Incorrect)"
                  className="inline-flex items-center p-1 bg-slate-100 rounded-lg border border-slate-200"
                >
                  <button
                    type="button"
                    onClick={() => handleStatusSelect('Correct')}
                    className={`px-4 py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                      detailStatus === 'Correct'
                        ? 'bg-emerald-700 text-white shadow-xs'
                        : 'text-slate-700 hover:text-slate-900'
                    }`}
                  >
                    Correct
                  </button>
                  <button
                    type="button"
                    onClick={() => handleStatusSelect('Incorrect')}
                    className={`px-4 py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                      detailStatus === 'Incorrect'
                        ? 'bg-amber-600 text-white shadow-xs'
                        : 'text-slate-700 hover:text-slate-900'
                    }`}
                  >
                    Incorrect
                  </button>
                </div>
              </div>
            </div>

            {/* 5 Conditionally Editable Bank Fields */}
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-4">
                <h3 className="text-sm font-semibold text-slate-900">
                  Bank Passbook &amp; Account Information
                </h3>
                <span
                  className={`inline-flex items-center gap-1.5 text-xs font-medium ${
                    isBankEditable ? 'text-amber-700' : 'text-slate-500'
                  }`}
                >
                  {isBankEditable ? (
                    <>
                      <PencilLine className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Editable (Uppercase English)</span>
                    </>
                  ) : (
                    <>
                      <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Locked (Select Incorrect to edit)</span>
                    </>
                  )}
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                {/* 1. बैंक का नाम */}
                <div>
                  <label
                    htmlFor="field-bank-name"
                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    बैंक का नाम (Bank Name)
                  </label>
                  <input
                    id="field-bank-name"
                    type="text"
                    readOnly={!isBankEditable}
                    value={bankFields.bankName}
                    onChange={(e) =>
                      handleBankFieldChange('bankName', e.target.value)
                    }
                    placeholder="E.G. STATE BANK OF INDIA"
                    className={`w-full px-3.5 py-2.5 text-sm uppercase rounded-lg border transition-colors focus:outline-none ${
                      isBankEditable
                        ? validationErrors.bankName
                          ? 'bg-white border-red-400 text-slate-900 focus:ring-2 focus:ring-red-600'
                          : 'bg-white border-slate-300 text-slate-900 focus:ring-2 focus:ring-blue-700 focus:border-blue-700'
                        : 'bg-slate-50 border-slate-200 text-slate-700 cursor-not-allowed'
                    }`}
                  />
                  {validationErrors.bankName ? (
                    <p className="mt-1 text-xs font-medium text-red-700">
                      {validationErrors.bankName}
                    </p>
                  ) : fieldWarnings.bankName ? (
                    <p className="mt-1 text-xs text-amber-700">
                      {fieldWarnings.bankName}
                    </p>
                  ) : null}
                </div>

                {/* 2. शाखा का नाम */}
                <div>
                  <label
                    htmlFor="field-branch-name"
                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    शाखा का नाम (Branch Name)
                  </label>
                  <input
                    id="field-branch-name"
                    type="text"
                    readOnly={!isBankEditable}
                    value={bankFields.branchName}
                    onChange={(e) =>
                      handleBankFieldChange('branchName', e.target.value)
                    }
                    placeholder="E.G. SWAR"
                    className={`w-full px-3.5 py-2.5 text-sm uppercase rounded-lg border transition-colors focus:outline-none ${
                      isBankEditable
                        ? validationErrors.branchName
                          ? 'bg-white border-red-400 text-slate-900 focus:ring-2 focus:ring-red-600'
                          : 'bg-white border-slate-300 text-slate-900 focus:ring-2 focus:ring-blue-700 focus:border-blue-700'
                        : 'bg-slate-50 border-slate-200 text-slate-700 cursor-not-allowed'
                    }`}
                  />
                  {validationErrors.branchName ? (
                    <p className="mt-1 text-xs font-medium text-red-700">
                      {validationErrors.branchName}
                    </p>
                  ) : fieldWarnings.branchName ? (
                    <p className="mt-1 text-xs text-amber-700">
                      {fieldWarnings.branchName}
                    </p>
                  ) : null}
                </div>

                {/* 3. खाता संख्या */}
                <div>
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <label
                      htmlFor="field-account-number"
                      className="block text-xs font-semibold text-slate-700"
                    >
                      खाता संख्या (Account Number)
                    </label>
                    {isBankEditable && (
                      <span
                        className={`text-xs font-mono tabular-nums ${
                          isAccountValid ? 'text-emerald-700' : 'text-slate-500'
                        }`}
                      >
                        {accountDigitsCount} digits{' '}
                        {isAccountValid ? '· Valid (>10)' : '· Need >10 digits'}
                      </span>
                    )}
                  </div>
                  <input
                    id="field-account-number"
                    type="text"
                    inputMode="numeric"
                    readOnly={!isBankEditable}
                    value={bankFields.accountNumber}
                    onChange={(e) =>
                      handleBankFieldChange('accountNumber', e.target.value)
                    }
                    placeholder="Numeric, more than 10 digits"
                    className={`w-full px-3.5 py-2.5 text-sm font-mono tabular-nums rounded-lg border transition-colors focus:outline-none ${
                      isBankEditable
                        ? validationErrors.accountNumber
                          ? 'bg-white border-red-400 text-slate-900 focus:ring-2 focus:ring-red-600'
                          : 'bg-white border-slate-300 text-slate-900 focus:ring-2 focus:ring-blue-700 focus:border-blue-700'
                        : 'bg-slate-50 border-slate-200 text-slate-700 cursor-not-allowed'
                    }`}
                  />
                  {validationErrors.accountNumber ? (
                    <p className="mt-1 text-xs font-medium text-red-700">
                      {validationErrors.accountNumber}
                    </p>
                  ) : fieldWarnings.accountNumber ? (
                    <p className="mt-1 text-xs text-amber-700">
                      {fieldWarnings.accountNumber}
                    </p>
                  ) : null}
                </div>

                {/* 4. IFSC CODE */}
                <div>
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <label
                      htmlFor="field-ifsc-code"
                      className="block text-xs font-semibold text-slate-700"
                    >
                      IFSC CODE
                    </label>
                    {isBankEditable && (
                      <span
                        className={`text-xs font-mono tabular-nums ${
                          isIfscValid ? 'text-emerald-700' : 'text-slate-500'
                        }`}
                      >
                        {bankFields.ifscCode.length}/11{' '}
                        {isIfscValid ? '· Valid IFSC' : '· AAAA0XXXXXX'}
                      </span>
                    )}
                  </div>
                  <input
                    id="field-ifsc-code"
                    type="text"
                    maxLength={11}
                    readOnly={!isBankEditable}
                    value={bankFields.ifscCode}
                    onChange={(e) =>
                      handleBankFieldChange('ifscCode', e.target.value)
                    }
                    placeholder="E.G. SBIN0000643"
                    className={`w-full px-3.5 py-2.5 text-sm font-mono tabular-nums uppercase rounded-lg border transition-colors focus:outline-none ${
                      isBankEditable
                        ? validationErrors.ifscCode
                          ? 'bg-white border-red-400 text-slate-900 focus:ring-2 focus:ring-red-600'
                          : 'bg-white border-slate-300 text-slate-900 focus:ring-2 focus:ring-blue-700 focus:border-blue-700'
                        : 'bg-slate-50 border-slate-200 text-slate-700 cursor-not-allowed'
                    }`}
                  />
                  {validationErrors.ifscCode ? (
                    <p className="mt-1 text-xs font-medium text-red-700">
                      {validationErrors.ifscCode}
                    </p>
                  ) : fieldWarnings.ifscCode ? (
                    <p className="mt-1 text-xs text-amber-700">
                      {fieldWarnings.ifscCode}
                    </p>
                  ) : null}
                </div>

                {/* 5. Name (As per Bank Passbook in English) */}
                <div className="md:col-span-2">
                  <label
                    htmlFor="field-passbook-name"
                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    Name (As per Bank Passbook in English)
                  </label>
                  <input
                    id="field-passbook-name"
                    type="text"
                    readOnly={!isBankEditable}
                    value={bankFields.passbookName}
                    onChange={(e) =>
                      handleBankFieldChange('passbookName', e.target.value)
                    }
                    placeholder="E.G. CHANDRA SHEKHAR"
                    className={`w-full px-3.5 py-2.5 text-sm uppercase rounded-lg border transition-colors focus:outline-none ${
                      isBankEditable
                        ? validationErrors.passbookName
                          ? 'bg-white border-red-400 text-slate-900 focus:ring-2 focus:ring-red-600'
                          : 'bg-white border-slate-300 text-slate-900 focus:ring-2 focus:ring-blue-700 focus:border-blue-700'
                        : 'bg-slate-50 border-slate-200 text-slate-700 cursor-not-allowed'
                    }`}
                  />
                  {validationErrors.passbookName ? (
                    <p className="mt-1 text-xs font-medium text-red-700">
                      {validationErrors.passbookName}
                    </p>
                  ) : fieldWarnings.passbookName ? (
                    <p className="mt-1 text-xs text-amber-700">
                      {fieldWarnings.passbookName}
                    </p>
                  ) : null}
                </div>
              </div>
            </div>
          </div>

          {/* Form Submission & Feedback Footer */}
          <div className="p-6 bg-slate-50/70 rounded-b-xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex-1">
              {submitFeedback ? (
                <div
                  role={submitFeedback.type === 'error' ? 'alert' : 'status'}
                  className={`inline-flex items-start gap-2 text-sm font-medium ${
                    submitFeedback.type === 'success'
                      ? 'text-emerald-700'
                      : 'text-red-700'
                  }`}
                >
                  {submitFeedback.type === 'success' ? (
                    <CheckCircle2
                      className="w-4 h-4 mt-0.5 shrink-0"
                      aria-hidden="true"
                    />
                  ) : (
                    <AlertCircle
                      className="w-4 h-4 mt-0.5 shrink-0"
                      aria-hidden="true"
                    />
                  )}
                  <span>{submitFeedback.text}</span>
                </div>
              ) : isBankEditable && !hasBankFieldChanges ? (
                <p className="text-xs font-medium text-amber-700">
                  Update at least one field in Bank Passbook &amp; Account Information to enable saving.
                </p>
              ) : null}
            </div>

            <div className="flex items-center gap-3 shrink-0">
              {isBankEditable && (
                <button
                  type="button"
                  onClick={handleResetEdits}
                  disabled={isSubmitting || !hasBankFieldChanges}
                  className="px-4 py-2.5 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors cursor-pointer whitespace-nowrap"
                >
                  Reset Changes
                </button>
              )}

              <button
                type="submit"
                disabled={isSaveDisabled}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-blue-800 rounded-lg hover:bg-blue-900 disabled:opacity-50 disabled:cursor-not-allowed transition-colors cursor-pointer whitespace-nowrap"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                    <span>Saving...</span>
                  </>
                ) : (
                  <span>
                    {isLiveMode ? 'Save to Google Sheet' : 'Save Verification'}
                  </span>
                )}
              </button>
            </div>
          </div>
        </form>
      )}
    </div>
  );
}
