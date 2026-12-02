/**
 * MEAN MASTERY — Google Apps Script Web App
 * Automatically stores student quiz results in Google Sheets (exportable as Excel .xlsx).
 *
 * Setup:
 * 1. Open Google Sheets (https://sheets.new) -> Extensions -> Apps Script.
 * 2. Paste this entire code and click Save.
 * 3. Click Deploy -> New deployment -> Type: Web app.
 *    - Execute as: Me
 *    - Who has access: Anyone
 * 4. Copy the Web App URL (https://script.google.com/macros/s/.../exec)
 *    and paste it into Teacher Dashboard -> Quiz Settings -> Google Apps Script Web App URL
 *    (or set GOOGLE_APPS_SCRIPT_URL in Vercel Environment Variables).
 */

function doGet() {
  return ContentService
    .createTextOutput(JSON.stringify({ ok: true, service: 'mean-mastery-apps-script' }))
    .setMimeType(ContentService.MimeType.JSON);
}

function doPost(e) {
  try {
    var raw = e && e.postData && e.postData.contents ? e.postData.contents : '{}';
    var payload = JSON.parse(raw);

    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheetName = payload.sheet_name || 'Attempts';
    var sheet = ss.getSheetByName(sheetName);
    if (!sheet) {
      sheet = ss.insertSheet(sheetName);
    }

    var headers = payload.headers || [
      'Result ID',
      'Student Name',
      'Roll Number',
      'Class',
      'Attempt ID',
      'Attempt Date',
      'Start Time',
      'Submission Time',
      'Level 1 Marks',
      'Level 2 Marks',
      'Level 3 Marks',
      'Total Score',
      'Percentage',
      'Grade',
      'Correct Answers',
      'Incorrect Answers',
      'Unanswered Questions',
      'Time Taken',
      'Suspicious Activity Count',
      'Result Status',
      'Sync Status'
    ];

    if (sheet.getLastRow() === 0) {
      sheet.appendRow(headers);
      sheet.getRange(1, 1, 1, headers.length).setFontWeight('bold');
      sheet.setFrozenRows(1);
    }

    var row = payload.row;
    if (!row || !row.length) {
      return ContentService
        .createTextOutput(JSON.stringify({ ok: false, error: 'Missing row payload' }))
        .setMimeType(ContentService.MimeType.JSON);
    }

    // Prevent duplicate entries for the same Result ID (column A)
    var resultId = String(row[0] || '');
    var lastRow = sheet.getLastRow();
    if (resultId && lastRow > 1) {
      var existingIds = sheet.getRange(2, 1, lastRow - 1, 1).getValues();
      for (var i = 0; i < existingIds.length; i++) {
        if (String(existingIds[i][0]) === resultId) {
          return ContentService
            .createTextOutput(JSON.stringify({ ok: true, duplicate: true, rowNumber: i + 2 }))
            .setMimeType(ContentService.MimeType.JSON);
        }
      }
    }

    sheet.appendRow(row);
    var newRowNumber = sheet.getLastRow();

    return ContentService
      .createTextOutput(JSON.stringify({ ok: true, rowNumber: newRowNumber }))
      .setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService
      .createTextOutput(JSON.stringify({ ok: false, error: String(err) }))
      .setMimeType(ContentService.MimeType.JSON);
  }
}
