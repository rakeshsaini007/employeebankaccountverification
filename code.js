/**
 * Google Apps Script Backend for "Bank Account Update"
 * ------------------------------------------------------------------
 * Instructions:
 * 1. Open your Google Sheet named "Bank Account Update".
 * 2. Go to Extensions -> Apps Script.
 * 3. Delete any existing code in Code.gs and paste this entire file.
 * 4. Click Deploy -> New deployment -> Select type: Web app.
 * 5. Set "Execute as": Me, and "Who has access": Anyone.
 * 6. Click Deploy, authorize permissions, and copy the Web App URL.
 * 7. Paste that Web App URL into src/config.ts (APPS_SCRIPT_DEPLOY_URL).
 */

var SHEET_NAME = "Bank Account Update";

// Exact column headers in the Google Sheet (Columns A to L)
var COLUMNS = {
  SERIAL_NO: "कार्मिक क्रम संख्या",
  EHRMS_CODE: "कर्मचारी का EHRMS कोड",
  EMP_NAME_HI: "कर्मचारी का नाम (हिन्दी में)",
  WORK_PLACE: "कार्यरत स्थल का नाम",
  MOBILE: "मोबाईल नं०",
  DESIGNATION: "पदनाम",
  BANK_NAME: "बैंक का नाम",
  BRANCH_NAME: "शाखा का नाम",
  ACCOUNT_NO: "खाता संख्या",
  IFSC_CODE: "IFSC CODE",
  PASSBOOK_NAME: "Name (As per Bank Passbook in English)",
  DETAIL_STATUS: "Bank Account Detail(Correct/Incorrect)"
};

/**
 * Helper to create JSON responses.
 */
function jsonResponse(payload) {
  return ContentService
    .createTextOutput(JSON.stringify(payload))
    .setMimeType(ContentService.MimeType.JSON);
}

/**
 * Normalizes a header cell string for reliable matching.
 */
function normalizeHeader(value) {
  return String(value || "").replace(/\s+/g, " ").trim();
}

/**
 * Builds a map of header name -> 0-based column index from row 1.
 */
function getHeaderIndexMap(sheet) {
  var lastCol = sheet.getLastColumn();
  if (lastCol === 0) return {};
  var headers = sheet.getRange(1, 1, 1, lastCol).getValues()[0];
  var map = {};
  for (var i = 0; i < headers.length; i++) {
    var key = normalizeHeader(headers[i]);
    if (key) {
      map[key] = i;
    }
  }
  return map;
}

/**
 * Safely reads a cell by header name or fallback 0-based column index.
 */
function getCellValue(row, headerMap, headerName, fallbackIndex) {
  var idx = headerMap.hasOwnProperty(headerName) ? headerMap[headerName] : fallbackIndex;
  if (idx === undefined || idx < 0 || idx >= row.length) return "";
  var val = row[idx];
  return val === null || val === undefined ? "" : String(val).trim();
}

/**
 * GET endpoint:
 * - ?action=getByEhrms&ehrms=2155802  -> fetches employee row by EHRMS Code
 * - ?action=getSheetInfo             -> returns sheet URL and row count
 */
function doGet(e) {
  try {
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheet = ss.getSheetByName(SHEET_NAME);
    if (!sheet) {
      return jsonResponse({
        ok: false,
        error: 'Sheet "' + SHEET_NAME + '" not found in this spreadsheet.'
      });
    }

    var params = (e && e.parameter) ? e.parameter : {};
    var action = params.action || "getByEhrms";

    if (action === "getSheetInfo") {
      return jsonResponse({
        ok: true,
        sheetName: SHEET_NAME,
        sheetUrl: ss.getUrl(),
        totalRows: Math.max(0, sheet.getLastRow() - 1)
      });
    }

    if (action === "getByEhrms") {
      var ehrmsQuery = String(params.ehrms || "").trim().toUpperCase();
      if (!ehrmsQuery) {
        return jsonResponse({
          ok: false,
          error: "EHRMS code is required."
        });
      }

      var data = sheet.getDataRange().getDisplayValues();
      if (data.length <= 1) {
        return jsonResponse({
          ok: false,
          found: false,
          sheetUrl: ss.getUrl(),
          error: "No employee records found in the sheet."
        });
      }

      var headerMap = getHeaderIndexMap(sheet);
      var ehrmsColIdx = headerMap.hasOwnProperty(COLUMNS.EHRMS_CODE) ? headerMap[COLUMNS.EHRMS_CODE] : 1;

      for (var r = 1; r < data.length; r++) {
        var row = data[r];
        var cellEhrms = String(row[ehrmsColIdx] || "").trim().toUpperCase();
        if (cellEhrms === ehrmsQuery) {
          return jsonResponse({
            ok: true,
            found: true,
            rowIndex: r + 1,
            sheetUrl: ss.getUrl(),
            record: {
              serialNo: getCellValue(row, headerMap, COLUMNS.SERIAL_NO, 0),
              ehrmsCode: getCellValue(row, headerMap, COLUMNS.EHRMS_CODE, 1),
              employeeNameHi: getCellValue(row, headerMap, COLUMNS.EMP_NAME_HI, 2),
              workPlace: getCellValue(row, headerMap, COLUMNS.WORK_PLACE, 3),
              mobileNo: getCellValue(row, headerMap, COLUMNS.MOBILE, 4),
              designation: getCellValue(row, headerMap, COLUMNS.DESIGNATION, 5),
              bankName: getCellValue(row, headerMap, COLUMNS.BANK_NAME, 6).toUpperCase(),
              branchName: getCellValue(row, headerMap, COLUMNS.BRANCH_NAME, 7).toUpperCase(),
              accountNumber: getCellValue(row, headerMap, COLUMNS.ACCOUNT_NO, 8),
              ifscCode: getCellValue(row, headerMap, COLUMNS.IFSC_CODE, 9).toUpperCase(),
              passbookName: getCellValue(row, headerMap, COLUMNS.PASSBOOK_NAME, 10).toUpperCase(),
              detailStatus: getCellValue(row, headerMap, COLUMNS.DETAIL_STATUS, 11)
            }
          });
        }
      }

      return jsonResponse({
        ok: true,
        found: false,
        sheetUrl: ss.getUrl(),
        error: "No employee found with EHRMS Code: " + ehrmsQuery
      });
    }

    return jsonResponse({ ok: false, error: "Unsupported action: " + action });
  } catch (err) {
    return jsonResponse({ ok: false, error: err.message || String(err) });
  }
}

/**
 * Validates uppercase English text, numeric account number (>10 digits),
 * and standard IFSC format (4 letters + '0' + 6 alphanumeric).
 */
function validateIncorrectPayload(payload) {
  var bankName = String(payload.bankName || "").trim().toUpperCase();
  var branchName = String(payload.branchName || "").trim().toUpperCase();
  var accountNumber = String(payload.accountNumber || "").trim();
  var ifscCode = String(payload.ifscCode || "").trim().toUpperCase();
  var passbookName = String(payload.passbookName || "").trim().toUpperCase();

  if (!bankName || !/^[A-Z .,&-]+$/.test(bankName)) {
    return "Bank Name must be in uppercase English letters.";
  }
  if (!branchName || !/^[A-Z0-9 .,&/-]+$/.test(branchName)) {
    return "Branch Name must be in uppercase English characters.";
  }
  if (!/^\d{11,24}$/.test(accountNumber)) {
    return "Account Number must be numeric and greater than 10 digits.";
  }
  if (!/^[A-Z]{4}0[A-Z0-9]{6}$/.test(ifscCode)) {
    return "IFSC Code must be 11 characters: 4 letters, 5th digit 0, and 6 alphanumeric characters.";
  }
  if (!passbookName || !/^[A-Z ]+$/.test(passbookName)) {
    return "Name (As per Bank Passbook in English) must contain uppercase English alphabets only.";
  }
  return null;
}

/**
 * POST endpoint:
 * Expects JSON body (sent with Content-Type: text/plain to avoid CORS preflight):
 * {
 *   "ehrmsCode": "2155802",
 *   "detailStatus": "Correct" | "Incorrect",
 *   "bankName": "...",
 *   "branchName": "...",
 *   "accountNumber": "...",
 *   "ifscCode": "...",
 *   "passbookName": "..."
 * }
 */
function doPost(e) {
  var lock = LockService.getScriptLock();
  lock.waitLock(15000);

  try {
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheet = ss.getSheetByName(SHEET_NAME);
    if (!sheet) {
      return jsonResponse({
        ok: false,
        error: 'Sheet "' + SHEET_NAME + '" not found.'
      });
    }

    var rawBody = (e && e.postData && e.postData.contents) ? e.postData.contents : "{}";
    var payload = JSON.parse(rawBody);

    var ehrmsQuery = String(payload.ehrmsCode || "").trim().toUpperCase();
    var detailStatus = String(payload.detailStatus || "").trim();

    if (!ehrmsQuery) {
      return jsonResponse({ ok: false, error: "EHRMS Code is required." });
    }
    if (detailStatus !== "Correct" && detailStatus !== "Incorrect") {
      return jsonResponse({
        ok: false,
        error: 'Bank Account Detail(Correct/Incorrect) must be "Correct" or "Incorrect".'
      });
    }

    if (detailStatus === "Incorrect") {
      var validationError = validateIncorrectPayload(payload);
      if (validationError) {
        return jsonResponse({ ok: false, error: validationError });
      }
    }

    var data = sheet.getDataRange().getDisplayValues();
    var headerMap = getHeaderIndexMap(sheet);
    var ehrmsColIdx = headerMap.hasOwnProperty(COLUMNS.EHRMS_CODE) ? headerMap[COLUMNS.EHRMS_CODE] : 1;

    var targetRowNumber = -1;
    for (var r = 1; r < data.length; r++) {
      var cellEhrms = String(data[r][ehrmsColIdx] || "").trim().toUpperCase();
      if (cellEhrms === ehrmsQuery) {
        targetRowNumber = r + 1;
        break;
      }
    }

    if (targetRowNumber === -1) {
      return jsonResponse({
        ok: false,
        error: "Employee with EHRMS Code " + ehrmsQuery + " was not found."
      });
    }

    var colBank = (headerMap.hasOwnProperty(COLUMNS.BANK_NAME) ? headerMap[COLUMNS.BANK_NAME] : 6) + 1;
    var colBranch = (headerMap.hasOwnProperty(COLUMNS.BRANCH_NAME) ? headerMap[COLUMNS.BRANCH_NAME] : 7) + 1;
    var colAccount = (headerMap.hasOwnProperty(COLUMNS.ACCOUNT_NO) ? headerMap[COLUMNS.ACCOUNT_NO] : 8) + 1;
    var colIfsc = (headerMap.hasOwnProperty(COLUMNS.IFSC_CODE) ? headerMap[COLUMNS.IFSC_CODE] : 9) + 1;
    var colPassbook = (headerMap.hasOwnProperty(COLUMNS.PASSBOOK_NAME) ? headerMap[COLUMNS.PASSBOOK_NAME] : 10) + 1;
    var colStatus = (headerMap.hasOwnProperty(COLUMNS.DETAIL_STATUS) ? headerMap[COLUMNS.DETAIL_STATUS] : 11) + 1;

    // Always update the last column: Bank Account Detail(Correct/Incorrect)
    sheet.getRange(targetRowNumber, colStatus).setValue(detailStatus);

    // Only update the 5 bank fields when status is "Incorrect"
    if (detailStatus === "Incorrect") {
      sheet.getRange(targetRowNumber, colBank).setValue(String(payload.bankName).trim().toUpperCase());
      sheet.getRange(targetRowNumber, colBranch).setValue(String(payload.branchName).trim().toUpperCase());

      // Format Account Number cell as plain text so leading zeros and long digits are preserved
      var accountRange = sheet.getRange(targetRowNumber, colAccount);
      accountRange.setNumberFormat("@");
      accountRange.setValue(String(payload.accountNumber).trim());

      sheet.getRange(targetRowNumber, colIfsc).setValue(String(payload.ifscCode).trim().toUpperCase());
      sheet.getRange(targetRowNumber, colPassbook).setValue(String(payload.passbookName).trim().toUpperCase());
    }

    SpreadsheetApp.flush();

    var updatedRow = sheet.getRange(targetRowNumber, 1, 1, sheet.getLastColumn()).getDisplayValues()[0];

    return jsonResponse({
      ok: true,
      message: detailStatus === "Incorrect"
        ? "Bank account corrections saved to Google Sheet."
        : "Bank account marked as Correct in Google Sheet.",
      rowIndex: targetRowNumber,
      sheetUrl: ss.getUrl(),
      record: {
        serialNo: getCellValue(updatedRow, headerMap, COLUMNS.SERIAL_NO, 0),
        ehrmsCode: getCellValue(updatedRow, headerMap, COLUMNS.EHRMS_CODE, 1),
        employeeNameHi: getCellValue(updatedRow, headerMap, COLUMNS.EMP_NAME_HI, 2),
        workPlace: getCellValue(updatedRow, headerMap, COLUMNS.WORK_PLACE, 3),
        mobileNo: getCellValue(updatedRow, headerMap, COLUMNS.MOBILE, 4),
        designation: getCellValue(updatedRow, headerMap, COLUMNS.DESIGNATION, 5),
        bankName: getCellValue(updatedRow, headerMap, COLUMNS.BANK_NAME, 6).toUpperCase(),
        branchName: getCellValue(updatedRow, headerMap, COLUMNS.BRANCH_NAME, 7).toUpperCase(),
        accountNumber: getCellValue(updatedRow, headerMap, COLUMNS.ACCOUNT_NO, 8),
        ifscCode: getCellValue(updatedRow, headerMap, COLUMNS.IFSC_CODE, 9).toUpperCase(),
        passbookName: getCellValue(updatedRow, headerMap, COLUMNS.PASSBOOK_NAME, 10).toUpperCase(),
        detailStatus: getCellValue(updatedRow, headerMap, COLUMNS.DETAIL_STATUS, 11)
      }
    });
  } catch (err) {
    return jsonResponse({ ok: false, error: err.message || String(err) });
  } finally {
    lock.releaseLock();
  }
}
