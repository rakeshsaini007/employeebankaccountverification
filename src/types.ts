export type DetailStatus = '' | 'Correct' | 'Incorrect';

export interface EmployeeBankRecord {
  serialNo: string; // कार्मिक क्रम संख्या
  ehrmsCode: string; // कर्मचारी का EHRMS कोड
  employeeNameHi: string; // कर्मचारी का नाम (हिन्दी में)
  workPlace: string; // कार्यरत स्थल का नाम
  mobileNo: string; // मोबाईल नं०
  designation: string; // पदनाम
  bankName: string; // बैंक का नाम
  branchName: string; // शाखा का नाम
  accountNumber: string; // खाता संख्या
  ifscCode: string; // IFSC CODE
  passbookName: string; // Name (As per Bank Passbook in English)
  detailStatus: DetailStatus; // Bank Account Detail(Correct/Incorrect)
}

export interface EditableBankFields {
  bankName: string;
  branchName: string;
  accountNumber: string;
  ifscCode: string;
  passbookName: string;
}

export interface BankValidationErrors {
  detailStatus?: string;
  bankName?: string;
  branchName?: string;
  accountNumber?: string;
  ifscCode?: string;
  passbookName?: string;
}

export interface FetchEmployeeResponse {
  ok: boolean;
  found?: boolean;
  rowIndex?: number;
  sheetUrl?: string;
  record?: EmployeeBankRecord;
  error?: string;
}

export interface UpdateEmployeeResponse {
  ok: boolean;
  message?: string;
  rowIndex?: number;
  sheetUrl?: string;
  record?: EmployeeBankRecord;
  error?: string;
}

export interface SheetInfoResponse {
  ok: boolean;
  sheetName?: string;
  sheetUrl?: string;
  totalRows?: number;
  error?: string;
}
