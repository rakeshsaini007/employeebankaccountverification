import type {
  BankValidationErrors,
  DetailStatus,
  EditableBankFields,
} from '../types';

export interface SanitizedResult {
  value: string;
  strippedNonEnglish: boolean;
}

/**
 * Normalizes EHRMS code to uppercase English alphanumeric characters.
 */
export function sanitizeEhrmsInput(raw: string): SanitizedResult {
  const upper = raw.toUpperCase();
  const cleaned = upper.replace(/[^A-Z0-9]/g, '');
  return {
    value: cleaned,
    strippedNonEnglish: cleaned !== upper,
  };
}

/**
 * Enforces uppercase English alphabets (plus spaces and standard punctuation `, . - &` for branch/bank names).
 */
export function sanitizeEnglishAlphabetField(
  raw: string,
  allowBranchPunctuation = false
): SanitizedResult {
  const upper = raw.toUpperCase();
  const pattern = allowBranchPunctuation ? /[^A-Z .,/-]/g : /[^A-Z .&-]/g;
  const cleaned = upper.replace(pattern, '');
  return {
    value: cleaned,
    strippedNonEnglish: cleaned !== upper,
  };
}

/**
 * Strictly enforces uppercase English alphabets and spaces only (for Passbook Name).
 */
export function sanitizePassbookNameInput(raw: string): SanitizedResult {
  const upper = raw.toUpperCase();
  const cleaned = upper.replace(/[^A-Z ]/g, '');
  return {
    value: cleaned,
    strippedNonEnglish: cleaned !== upper,
  };
}

/**
 * Numeric only (0-9) for Account Number.
 */
export function sanitizeAccountNumberInput(raw: string): SanitizedResult {
  const cleaned = raw.replace(/\D/g, '').slice(0, 24);
  return {
    value: cleaned,
    strippedNonEnglish: cleaned !== raw,
  };
}

/**
 * Uppercase alphanumeric up to 11 characters for IFSC Code.
 */
export function sanitizeIfscInput(raw: string): SanitizedResult {
  const upper = raw.toUpperCase();
  const cleaned = upper.replace(/[^A-Z0-9]/g, '').slice(0, 11);
  return {
    value: cleaned,
    strippedNonEnglish: cleaned !== upper,
  };
}

export const IFSC_REGEX = /^[A-Z]{4}0[A-Z0-9]{6}$/;
export const ACCOUNT_NUMBER_REGEX = /^\d{11,24}$/;
export const PASSBOOK_NAME_REGEX = /^[A-Z ]+$/;
export const BANK_NAME_REGEX = /^[A-Z .&-]+$/;
export const BRANCH_NAME_REGEX = /^[A-Z .,/-]+$/;

export function validateBankVerificationForm(
  detailStatus: DetailStatus,
  fields: EditableBankFields
): BankValidationErrors {
  const errors: BankValidationErrors = {};

  if (detailStatus !== 'Correct' && detailStatus !== 'Incorrect') {
    errors.detailStatus = 'Select either Correct or Incorrect.';
    return errors;
  }

  if (detailStatus === 'Correct') {
    return errors;
  }

  const bankName = fields.bankName.trim();
  const branchName = fields.branchName.trim();
  const accountNumber = fields.accountNumber.trim();
  const ifscCode = fields.ifscCode.trim();
  const passbookName = fields.passbookName.trim();

  if (!bankName) {
    errors.bankName = 'Bank Name is required in uppercase English.';
  } else if (!BANK_NAME_REGEX.test(bankName) || !/[A-Z]{2,}/.test(bankName)) {
    errors.bankName = 'Use uppercase English alphabets only (e.g., STATE BANK OF INDIA).';
  }

  if (!branchName) {
    errors.branchName = 'Branch Name is required in uppercase English.';
  } else if (!BRANCH_NAME_REGEX.test(branchName) || !/[A-Z]{2,}/.test(branchName)) {
    errors.branchName = 'Use uppercase English alphabets only (e.g., SWAR or RAHMAT GANJ, UP).';
  }

  if (!accountNumber) {
    errors.accountNumber = 'Account Number is required.';
  } else if (!/^\d+$/.test(accountNumber)) {
    errors.accountNumber = 'Account Number must contain digits (0-9) only.';
  } else if (accountNumber.length <= 10) {
    errors.accountNumber = `Account Number must be greater than 10 digits (currently ${accountNumber.length}).`;
  } else if (!ACCOUNT_NUMBER_REGEX.test(accountNumber)) {
    errors.accountNumber = 'Account Number must be between 11 and 24 digits.';
  }

  if (!ifscCode) {
    errors.ifscCode = 'IFSC Code is required.';
  } else if (ifscCode.length !== 11) {
    errors.ifscCode = `IFSC Code must be 11 characters (currently ${ifscCode.length}).`;
  } else if (!/^[A-Z]{4}/.test(ifscCode)) {
    errors.ifscCode = 'First 4 characters of IFSC must be uppercase English letters.';
  } else if (ifscCode[4] !== '0') {
    errors.ifscCode = 'The 5th character of IFSC Code must be 0 (zero).';
  } else if (!IFSC_REGEX.test(ifscCode)) {
    errors.ifscCode = 'Last 6 characters of IFSC must be uppercase alphanumeric.';
  }

  if (!passbookName) {
    errors.passbookName = 'Name (As per Bank Passbook in English) is required.';
  } else if (!PASSBOOK_NAME_REGEX.test(passbookName) || !/[A-Z]{2,}/.test(passbookName)) {
    errors.passbookName = 'Use uppercase English alphabets and spaces only (A-Z).';
  }

  return errors;
}
