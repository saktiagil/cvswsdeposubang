function doGet(e) {
  e = e || {};
  var params = e.parameter || {};
  // URL web app dipakai shell untuk menanam dashboard lama sebagai iframe
  // (meta apps-script-url). Saat berjalan lokal/terbatas bisa kosong.
  var appUrl = '';
  try { appUrl = ScriptApp.getService().getUrl() || ''; } catch (err) { appUrl = ''; }
  if (params.legacy === '1') {
    // Shell menanam dashboard lama via <iframe src="...?legacy=1&embed=1">.
    // Sandbox Apps Script membuang query string di URL iframe klien, jadi
    // mode embed harus disuntik server-side lewat variabel template.
    var legacy = HtmlService.createTemplateFromFile('Index');
    legacy.EMBED_CLASS = (params.embed === '1') ? ' cvsws-embed' : '';
    return legacy.evaluate()
      .setTitle('Dashboard Peternakan - Mobile')
      .addMetaTag('viewport', 'width=device-width, initial-scale=1.0, viewport-fit=cover');
  }
  if (params.shell === '1') {
    // Shell React hanya diaktifkan lewat ?shell=1: meng-embed dashboard lama
    // dalam iframe NESTED di dalam sandbox Apps Script terbukti DIBLOKIR
    // browser (iframe kosong -> "Dashboard tidak dapat dimuat"), sehingga
    // entry default tetap dashboard lama.
    var shell = HtmlService.createTemplateFromFile('DashboardReact');
    shell.APP_SCRIPT_URL = appUrl;
    return shell.evaluate()
      .setTitle('Dashboard Peternakan - CV.SWS')
      .addMetaTag('viewport', 'width=device-width, initial-scale=1, viewport-fit=cover');
  }
  var indexTemplate = HtmlService.createTemplateFromFile('Index');
  indexTemplate.EMBED_CLASS = ''; // scriptlet wajib ter-assign agar tidak melempar ReferenceError
  return indexTemplate.evaluate()
    .setTitle('Dashboard Peternakan - Mobile')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1.0, viewport-fit=cover');
}

function include(filename) {
  return HtmlService.createHtmlOutputFromFile(filename).getContent();
}

// Konfigurasi ID File Spreadsheet Resmi
var FILE_CONFIG = {
  'master': { id: '1MJ3qokwxwMtWAhS5GHGKSsB6XY2-H_CmqAmcLC47-48', sheetName: null },
  'penjualan': { id: '1jUiXTx5E42WBGCdJrzgX5SF_czZoFE6wIPsqO-AVeFc', sheetName: 'Data Penjualan' },
  'clr': { id: '1E7Em8eeS0N4CYzSHcbr0SFtMsuPBQtfMfp7-zRCpFkA', sheetName: 'CLR' }
};

function ensureSpreadsheetTabsHave10kRows() {
  var targetRows = 10000;
  var maxCellsPerSpreadsheet = 10000000;
  var spreadsheetIds = [];
  Object.keys(FILE_CONFIG).forEach(function(key) {
    var id = FILE_CONFIG[key].id;
    if (spreadsheetIds.indexOf(id) === -1) spreadsheetIds.push(id);
  });

  var workbooks = spreadsheetIds.map(function(id) {
    var spreadsheet = SpreadsheetApp.openById(id);
    var sheets = spreadsheet.getSheets();
    var projectedCellCount = sheets.reduce(function(total, sheet) {
      return total + Math.max(targetRows, sheet.getMaxRows()) * sheet.getMaxColumns();
    }, 0);
    if (projectedCellCount > maxCellsPerSpreadsheet) {
      throw new Error(
        'Perluasan dibatalkan agar batas 10 juta sel tidak terlampaui pada spreadsheet "' +
        spreadsheet.getName() + '". Perkiraan setelah perluasan: ' + projectedCellCount + ' sel.'
      );
    }
    return { spreadsheet: spreadsheet, sheets: sheets };
  });

  var report = [];
  workbooks.forEach(function(workbook) {
    workbook.sheets.forEach(function(sheet) {
      var previousRows = sheet.getMaxRows();
      var columns = sheet.getMaxColumns();
      if (previousRows < targetRows) sheet.insertRowsAfter(previousRows, targetRows - previousRows);
      report.push({
        spreadsheet: workbook.spreadsheet.getName(),
        sheet: sheet.getName(),
        columns: columns,
        previousRows: previousRows,
        currentRows: sheet.getMaxRows(),
        addedRows: Math.max(0, targetRows - previousRows)
      });
    });
  });

  Logger.log(JSON.stringify(report));
  return report;
}

function auditSpreadsheetTabs10k() {
  var targetRows = 10000;
  var chunkSize = 500;
  var spreadsheetIds = [];
  Object.keys(FILE_CONFIG).forEach(function(key) {
    var id = FILE_CONFIG[key].id;
    if (spreadsheetIds.indexOf(id) === -1) spreadsheetIds.push(id);
  });

  var report = [];
  spreadsheetIds.forEach(function(id) {
    var spreadsheet = SpreadsheetApp.openById(id);
    spreadsheet.getSheets().forEach(function(sheet) {
      var lastRow = sheet.getLastRow();
      var lastColumn = sheet.getLastColumn();
      var formulaCount = 0;
      var validationCount = 0;
      var formulaLastRowByColumn = {};
      var validationLastRowByColumn = {};

      for (var startRow = 1; startRow <= lastRow && lastColumn > 0; startRow += chunkSize) {
        var rowCount = Math.min(chunkSize, lastRow - startRow + 1);
        var range = sheet.getRange(startRow, 1, rowCount, lastColumn);
        var formulas = range.getFormulas();
        var validations = range.getDataValidations();
        for (var rowIndex = 0; rowIndex < rowCount; rowIndex++) {
          for (var columnIndex = 0; columnIndex < lastColumn; columnIndex++) {
            var columnName = String(columnIndex + 1);
            if (formulas[rowIndex][columnIndex]) {
              formulaCount++;
              formulaLastRowByColumn[columnName] = startRow + rowIndex;
            }
            if (validations[rowIndex][columnIndex]) {
              validationCount++;
              validationLastRowByColumn[columnName] = startRow + rowIndex;
            }
          }
        }
      }

      var bottomFormulas = [];
      var bottomValidations = [];
      var bottomFormats = [];
      if (lastColumn > 0) {
        var bottomRange = sheet.getRange(targetRows, 1, 1, lastColumn);
        var formulasAtBottom = bottomRange.getFormulas()[0];
        var validationsAtBottom = bottomRange.getDataValidations()[0];
        var formatsAtBottom = bottomRange.getNumberFormats()[0];
        formulasAtBottom.forEach(function(formula, index) {
          if (formula) bottomFormulas.push(index + 1);
        });
        validationsAtBottom.forEach(function(validation, index) {
          if (validation) bottomValidations.push(index + 1);
        });
        formatsAtBottom.forEach(function(format, index) {
          if (format && format !== 'General') bottomFormats.push(index + 1);
        });
      }

      report.push({
        spreadsheet: spreadsheet.getName(),
        sheet: sheet.getName(),
        rows: sheet.getMaxRows(),
        columns: sheet.getMaxColumns(),
        lastDataRow: lastRow,
        formulaCount: formulaCount,
        formulaLastRowByColumn: formulaLastRowByColumn,
        validationCount: validationCount,
        validationLastRowByColumn: validationLastRowByColumn,
        row10000FormulaColumns: bottomFormulas,
        row10000ValidationColumns: bottomValidations,
        row10000FormattedColumns: bottomFormats
      });
    });
  });

  Logger.log(JSON.stringify(report.map(function(entry) {
    var formulaRows = Object.keys(entry.formulaLastRowByColumn).map(Number);
    var validationRows = Object.keys(entry.validationLastRowByColumn).map(Number);
    return {
      spreadsheet: entry.spreadsheet,
      sheet: entry.sheet,
      rows: entry.rows,
      columns: entry.columns,
      lastDataRow: entry.lastDataRow,
      formulaCount: entry.formulaCount,
      lastFormulaRow: formulaRows.length ? Math.max.apply(null, formulaRows.map(function(column) {
        return entry.formulaLastRowByColumn[String(column)];
      })) : 0,
      validationCount: entry.validationCount,
      lastValidationRow: validationRows.length ? Math.max.apply(null, validationRows.map(function(column) {
        return entry.validationLastRowByColumn[String(column)];
      })) : 0,
      row10000FormulaColumns: entry.row10000FormulaColumns,
      row10000ValidationColumns: entry.row10000ValidationColumns,
      row10000FormattedColumnCount: entry.row10000FormattedColumns.length
    };
  })));
  return report;
}

function setupSuratJalanForm() {
  var spreadsheet = SpreadsheetApp.openById(FILE_CONFIG.penjualan.id);
  var sheet = spreadsheet.getSheetByName('Surat Jalan');
  if (!sheet) throw new Error('Sheet "Surat Jalan" tidak ditemukan.');

  var backupName = 'Surat Jalan Backup ' +
    Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyyMMdd');
  if (!spreadsheet.getSheetByName(backupName)) {
    sheet.copyTo(spreadsheet).setName(backupName);
  }

  var existingRange = sheet.getDataRange();
  existingRange.breakApart();
  existingRange.clear();
  sheet.clearConditionalFormatRules();
  sheet.setHiddenGridlines(true);
  sheet.setFrozenRows(9);
  sheet.setColumnWidths(1, 1, 140);
  sheet.setColumnWidths(2, 1, 170);
  sheet.setColumnWidths(3, 1, 90);
  sheet.setColumnWidths(4, 1, 140);
  sheet.setColumnWidths(5, 1, 250);
  sheet.setColumnWidth(6, 250);
  sheet.setRowHeight(1, 48);
  sheet.setRowHeight(2, 38);
  sheet.setRowHeights(3, 5, 27);
  sheet.setRowHeight(8, 12);
  sheet.setRowHeight(9, 30);

  setSuratJalanHeader_(sheet);
  sheet.getRange('A2:E2').merge()
    .setValue('SURAT JALAN')
    .setFontFamily('Arial')
    .setFontSize(15)
    .setFontWeight('bold')
    .setFontColor('#ffffff')
    .setBackground('#0f766e')
    .setHorizontalAlignment('center')
    .setVerticalAlignment('middle');

  sheet.getRange('A3').setValue('Nomor Surat Jalan');
  sheet.getRange('B3:C3').merge();
  sheet.getRange('B3').setFormula('="SJ-SB-"&TEXT($E$3;"yyyymmdd")&"-"&TEXT($E$4;"00")');
  sheet.getRange('D3').setValue('Tanggal');
  sheet.getRange('E3').setFormula('=TODAY()').setNumberFormat('dd mmmm yyyy');

  sheet.getRange('A4').setValue('Tujuan');
  sheet.getRange('B4:C4').merge();
  sheet.getRange('B4').setFormula(
    '=IFERROR(INDEX(\'Data Penjualan\'!$K$8:$K$10000;MATCH($B$3;\'Data Penjualan\'!$C$8:$C$10000;0));"")'
  );
  sheet.getRange('D4').setValue('Rit');
  sheet.getRange('E4').setValue(1).setDataValidation(
    SpreadsheetApp.newDataValidation().requireValueInList(['1', '2', '3', '4', '5'], true).setAllowInvalid(false).build()
  );

  sheet.getRange('A5').setValue('No. Plat Mobil');
  sheet.getRange('B5:C5').merge();
  sheet.getRange('D5').setValue('Jenis Mobil');
  sheet.getRange('A6').setValue('Nama Supir');
  sheet.getRange('B6:C6').merge();
  sheet.getRange('D6').setValue('Jumlah Ekor');
  sheet.getRange('E6').setFormula('=COUNTIF(\'Data Penjualan\'!$C$8:$C$10000;$B$3)');
  sheet.getRange('A7').setValue('Rata-rata Bobot');
  sheet.getRange('B7:C7').merge();
  sheet.getRange('B7').setFormula(
    '=IFERROR(AVERAGEIF(\'Data Penjualan\'!$C$8:$C$10000;$B$3;\'Data Penjualan\'!$J$8:$J$10000);"")'
  ).setNumberFormat('#,##0.0 "kg"');
  sheet.getRange('D7').setValue('Total Bobot');
  sheet.getRange('E7').setFormula(
    '=SUMIF(\'Data Penjualan\'!$C$8:$C$10000;$B$3;\'Data Penjualan\'!$J$8:$J$10000)'
  ).setNumberFormat('#,##0.0 "kg"');

  sheet.getRange('A3:E7')
    .setFontFamily('Arial')
    .setFontSize(10)
    .setVerticalAlignment('middle')
    .setBorder(true, true, true, true, true, true, '#cbd5e1', SpreadsheetApp.BorderStyle.SOLID);
  sheet.getRangeList(['A3', 'D3', 'A4', 'D4', 'A5', 'D5', 'A6', 'D6', 'A7', 'D7'])
    .setFontWeight('bold')
    .setFontColor('#334155')
    .setBackground('#f1f5f9');
  sheet.getRangeList(['B3', 'E3', 'B4', 'E4', 'B5', 'E5', 'B6', 'E6', 'B7', 'E7'])
    .setBackground('#ffffff');
  sheet.getRange('B5:C5').setBackground('#fefce8');
  sheet.getRange('E5').setBackground('#fefce8');
  sheet.getRange('B6:C6').setBackground('#fefce8');
  sheet.getRange('B3').setFontWeight('bold').setFontColor('#0f766e');
  sheet.getRange('E4').setHorizontalAlignment('center');
  sheet.getRange('E6').setHorizontalAlignment('center');

  setSuratJalanTableHeader_(sheet);
  ensureSalesCodeColumn_(spreadsheet.getSheetByName(FILE_CONFIG.penjualan.sheetName));
  setSuratJalanRowsFormula_(spreadsheet, sheet);
  SpreadsheetApp.flush();
  setSuratJalanRitValidation_(spreadsheet, sheet);
  formatSuratJalanOutput_(spreadsheet, sheet);
  var refreshTriggerExists = ScriptApp.getProjectTriggers().some(function(trigger) {
    return trigger.getHandlerFunction() === 'onEdit' &&
      trigger.getTriggerSourceId() === spreadsheet.getId();
  });
  if (!refreshTriggerExists) {
    ScriptApp.newTrigger('onEdit').forSpreadsheet(spreadsheet).onEdit().create();
  }
  return { spreadsheet: spreadsheet.getName(), sheet: sheet.getName(), backup: backupName };
}

function onEdit(e) {
  if (!e || !e.range) return;
  var sheet = e.range.getSheet();
  if (sheet.getName() !== 'Surat Jalan' ||
      ['E3', 'E4'].indexOf(e.range.getA1Notation()) === -1) return;
  setSuratJalanRitValidation_(sheet.getParent(), sheet);
  SpreadsheetApp.flush();
  formatSuratJalanOutput_(sheet.getParent(), sheet);
}

function setSuratJalanHeader_(sheet) {
  var address = 'Sarireja, Kec. Jalancagak, Kabupaten Subang, Jawa Barat 41281';
  var text = 'CV.SWS\n' + address;
  sheet.getRange('A1:E1').merge().setRichTextValue(
    SpreadsheetApp.newRichTextValue()
      .setText(text)
      .setTextStyle(0, 6, SpreadsheetApp.newTextStyle()
        .setFontFamily('Arial').setFontSize(18).setBold(true).setForegroundColor('#0f172a').build())
      .setTextStyle(7, text.length, SpreadsheetApp.newTextStyle()
        .setFontFamily('Arial').setFontSize(8).setForegroundColor('#475569').build())
      .build()
  ).setHorizontalAlignment('center').setVerticalAlignment('middle').setWrap(true);
}

function getSalesDeliveryColumns_(salesSheet) {
  var values = salesSheet.getDataRange().getDisplayValues();
  var headerIndex = detectHeaderIndex(values, 'penjualan');
  if (headerIndex < 0 || !values[headerIndex]) {
    throw new Error('Header Penjualan tidak ditemukan untuk membuat Surat Jalan.');
  }
  var headers = values[headerIndex].map(function(header) {
    return normalizeCell(header).toLowerCase();
  });
  var columns = {
    deliveryNote: headers.indexOf('nomer surat jalan'),
    rit: headers.indexOf('rit'),
    eartag: headers.indexOf('eartag'),
    sex: headers.indexOf('sex'),
    harvestWeight: headers.indexOf('bobot panen'),
    destination: headers.indexOf('tujuan'),
    code: headers.indexOf('kode'),
    notes: headers.indexOf('keterangan')
  };
  var requiredColumns = ['deliveryNote', 'rit', 'eartag', 'sex', 'harvestWeight', 'destination', 'code', 'notes'];
  if (requiredColumns.some(function(name) { return columns[name] < 0; })) {
    throw new Error('Kolom Surat Jalan, Rit, Eartag, Sex, Bobot Panen, Tujuan, Kode, atau Keterangan tidak ditemukan.');
  }
  return {
    headerIndex: headerIndex,
    columns: columns,
    headers: headers
  };
}

function columnToLetter_(column) {
  var result = '';
  while (column > 0) {
    var remainder = (column - 1) % 26;
    result = String.fromCharCode(65 + remainder) + result;
    column = Math.floor((column - 1) / 26);
  }
  return result;
}

function setSuratJalanTableHeader_(sheet) {
  sheet.getRange('A9:F9').setValues([['No', 'Eartag', 'Sex', 'Bobot (kg)', 'Kode', 'Keterangan']])
    .setFontFamily('Arial')
    .setFontSize(10)
    .setFontWeight('bold')
    .setFontColor('#ffffff')
    .setBackground('#334155')
    .setHorizontalAlignment('center')
    .setVerticalAlignment('middle')
    .setBorder(true, true, true, true, true, true, '#334155', SpreadsheetApp.BorderStyle.SOLID);
}

function normalizeDeliverySex_(value) {
  return normalizeCell(value).replace(/^FEEDER\s+/i, '').toUpperCase();
}

function setSuratJalanRowsFormula_(spreadsheet, formSheet) {
  var salesSheet = spreadsheet.getSheetByName(FILE_CONFIG.penjualan.sheetName);
  if (!salesSheet) throw new Error('Sheet "' + FILE_CONFIG.penjualan.sheetName + '" tidak ditemukan.');
  var salesInfo = getSalesDeliveryColumns_(salesSheet);
  var dataStartRow = salesInfo.headerIndex + 2;
  var lastColumn = Math.max(salesSheet.getLastColumn(), 17);
  var lastColumnLetter = columnToLetter_(lastColumn);
  var quoteSheet = "'" + salesSheet.getName().replace(/'/g, "''") + "'";
  var separator = spreadsheet.getSpreadsheetLocale().toLowerCase().indexOf('id') === 0 ? ';' : ',';
  var dataRange = quoteSheet + '!$B$' + dataStartRow + ':$' + lastColumnLetter + '$10000';
  var deliveryNoteRange = quoteSheet + '!$' + columnToLetter_(salesInfo.columns.deliveryNote + 1) +
    '$' + dataStartRow + ':$' + columnToLetter_(salesInfo.columns.deliveryNote + 1) + '$10000';
  var ritRange = quoteSheet + '!$' + columnToLetter_(salesInfo.columns.rit + 1) +
    '$' + dataStartRow + ':$' + columnToLetter_(salesInfo.columns.rit + 1) + '$10000';
  var filterExpression = 'FILTER(' + dataRange + separator + deliveryNoteRange + '=$B$3' +
    separator + ritRange + '=$E$4)';
  var relativeColumn = function(index) { return index; };
  var normalizedSex = 'ARRAYFORMULA(REGEXREPLACE(UPPER(CHOOSECOLS(data' + separator +
    relativeColumn(salesInfo.columns.sex) + '))' + separator + '"^FEEDER\\s+"' + separator + '"" ))';
  var dataRows = 'LET(data' + separator + filterExpression + separator +
    'HSTACK(SEQUENCE(ROWS(data))' + separator +
    'CHOOSECOLS(data' + separator + relativeColumn(salesInfo.columns.eartag) + ')' + separator +
    normalizedSex + separator +
    'CHOOSECOLS(data' + separator +
    relativeColumn(salesInfo.columns.harvestWeight) + separator +
    relativeColumn(salesInfo.columns.code) + separator +
    relativeColumn(salesInfo.columns.notes) + ')))';
  var blankRow = 'HSTACK(' + ['""', '""', '""', '""', '""', '""'].join(separator) + ')';
  var formula = '=IFERROR(VSTACK(' + dataRows + separator + blankRow + separator + blankRow +
    separator + 'HSTACK(""'+ separator + '"Pembuat Surat Jalan"' + separator + '""' + separator +
    '""' + separator + '"Supir"' + separator + '"Penerima")' +
    separator + blankRow +
    separator + 'HSTACK(""'+ separator + '"............................"' + separator + '""' + separator +
    '""' + separator + '"............................"' + separator + '"............................")' +
    separator + 'HSTACK(""'+ separator + '""' + separator + '""' + separator + '""' + separator +
    '""' + separator + '"Nama Supir"))' + separator + '""' + ')';
  formSheet.getRange('A10').setFormula(formula);
}

function getSalesDataStartRow_(salesSheet) {
  return getSalesDeliveryColumns_(salesSheet).headerIndex + 2;
}

function getSuratJalanAvailableRits_(salesSheet, dateStamp) {
  var lastRow = salesSheet.getLastRow();
  if (!dateStamp) return [];
  var dataStartRow = getSalesDataStartRow_(salesSheet);
  if (lastRow < dataStartRow) return [];
  var rows = salesSheet.getRange(dataStartRow, 3, lastRow - dataStartRow + 1, 2).getDisplayValues();
  var rits = {};
  rows.forEach(function(row) {
    var match = normalizeCell(row[0]).match(/^SJ-SB-(\d{8})-(\d{2})$/);
    var rit = Number(normalizeCell(row[1]));
    if (match && match[1] === dateStamp && Number(match[2]) === rit && rit >= 1 && rit <= 5) {
      rits[rit] = true;
    }
  });
  return Object.keys(rits).map(Number).sort(function(a, b) { return a - b; });
}

function setSuratJalanRitValidation_(spreadsheet, formSheet, requestedRit) {
  var salesSheet = spreadsheet.getSheetByName(FILE_CONFIG.penjualan.sheetName);
  if (!salesSheet) throw new Error('Sheet "' + FILE_CONFIG.penjualan.sheetName + '" tidak ditemukan.');
  var dateValue = formSheet.getRange('E3').getValue();
  var date = dateValue instanceof Date ? dateValue : new Date(dateValue);
  var dateStamp = isNaN(date.getTime())
    ? ''
    : Utilities.formatDate(date, Session.getScriptTimeZone(), 'yyyyMMdd');
  var rits = getSuratJalanAvailableRits_(salesSheet, dateStamp);
  var ritCell = formSheet.getRange('E4');
  if (!rits.length) {
    ritCell.clearDataValidations().clearContent();
    return [];
  }
  ritCell.setDataValidation(
    SpreadsheetApp.newDataValidation()
      .requireValueInList(rits.map(String), true)
      .setAllowInvalid(false)
      .build()
  );
  var selectedRit = requestedRit === undefined || requestedRit === null
    ? Number(ritCell.getValue())
    : Number(requestedRit);
  ritCell.setValue(rits.indexOf(selectedRit) >= 0 ? selectedRit : rits[0]);
  return rits;
}

function formatSuratJalanOutput_(spreadsheet, formSheet) {
  var deliveryNote = formSheet.getRange('B3').getDisplayValue();
  var salesSheet = spreadsheet.getSheetByName(FILE_CONFIG.penjualan.sheetName);
  if (!salesSheet || !deliveryNote) return;

  var lastRow = salesSheet.getLastRow();
  var dataStartRow = getSalesDataStartRow_(salesSheet);
  var matchingRows = lastRow < dataStartRow ? 0 : salesSheet
    .getRange(dataStartRow, 3, lastRow - dataStartRow + 1, 1).getDisplayValues()
    .filter(function(row) { return normalizeCell(row[0]) === deliveryNote; }).length;
  if (matchingRows > 0) {
    formSheet.getRange(10, 1, matchingRows, 6)
      .setBorder(true, true, true, true, true, true, '#cbd5e1', SpreadsheetApp.BorderStyle.SOLID);
    formSheet.getRange(10, 4, matchingRows, 1).setNumberFormat('#,##0.0');
    formSheet.getRange(10, 1, matchingRows, 1).setHorizontalAlignment('center');
    formSheet.setRowHeights(10, matchingRows, 24);
  }

  var signatureLabelRow = 12 + Math.max(1, matchingRows);
  formSheet.getRange(signatureLabelRow, 2, 1, 5)
    .setFontWeight('bold')
    .setHorizontalAlignment('center');
  formSheet.getRange(signatureLabelRow + 2, 2, 1, 5)
    .setHorizontalAlignment('center');
  formSheet.setRowHeight(signatureLabelRow, 24);
  formSheet.setRowHeight(signatureLabelRow + 1, 50);
  formSheet.setRowHeight(signatureLabelRow + 2, 24);
}

function updateSuratJalanFormSettings() {
  var spreadsheet = SpreadsheetApp.openById(FILE_CONFIG.penjualan.id);
  var sheet = spreadsheet.getSheetByName('Surat Jalan');
  if (!sheet) throw new Error('Sheet "Surat Jalan" tidak ditemukan.');
  var salesSheet = spreadsheet.getSheetByName(FILE_CONFIG.penjualan.sheetName);
  if (!salesSheet) throw new Error('Sheet "' + FILE_CONFIG.penjualan.sheetName + '" tidak ditemukan.');
  ensureSalesCodeColumn_(salesSheet);
  setSuratJalanHeader_(sheet);
  setSuratJalanTableHeader_(sheet);
  setSuratJalanRitValidation_(spreadsheet, sheet);
  setSuratJalanRowsFormula_(spreadsheet, sheet);
  SpreadsheetApp.flush();
  formatSuratJalanOutput_(spreadsheet, sheet);
  return { success: true, sheet: sheet.getName() };
}

function prepareSalesDeliveryNote(payload) {
  try {
    if (!payload || typeof payload !== 'object') {
      return { success: false, message: 'Data Surat Jalan tidak valid.' };
    }

    var harvestDateIso = normalizeCell(payload.harvestDate);
    var dateLabel = formatSalesDate(harvestDateIso, 'Tanggal panen');
    var dateMatch = harvestDateIso.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    var rit = normalizeCell(payload.rit);
    if (!/^[1-5]$/.test(rit)) {
      return { success: false, message: 'Pilih Rit 1 sampai Rit 5.' };
    }

    var drivers = {
      'Acep': 'D 8935 EH',
      'Misjo': 'D 8934 EV',
      'Rifki': 'D 8355 FT',
      'Aceng': 'D 8680 EN',
      'Hendi': 'D 8635 FS',
      'Kusnadi': 'D 8948 FP',
      'Pak Tata': 'Z 9706 MO'
    };
    var driver = normalizeCell(payload.driver);
    var plate = normalizeCell(payload.plate).toUpperCase();
    if (Object.prototype.hasOwnProperty.call(drivers, driver)) {
      if (drivers[driver] !== plate) {
        return { success: false, message: 'Nomor plat tidak sesuai dengan supir yang dipilih.' };
      }
    } else if (!driver || driver.length > 100 || /^[=+\-@]/.test(driver) ||
        /[\r\n\t]/.test(driver) || !/^[A-Z0-9][A-Z0-9 -]{0,19}$/.test(plate)) {
      return { success: false, message: 'Nama supir atau nomor plat custom tidak valid.' };
    }
    var vehicleType = normalizeCell(payload.vehicleType);
    if (['Colt Diesel', 'Fuso'].indexOf(vehicleType) === -1) {
      return { success: false, message: 'Pilih jenis mobil Colt Diesel atau Fuso.' };
    }

    var dateStamp = dateMatch[1] + dateMatch[2] + dateMatch[3];
    var deliveryNote = 'SJ-SB-' + dateStamp + '-' + ('0' + rit).slice(-2);
    // Tulis sheet Surat Jalan — lock agar dua permintaan rit berbeda tidak saling
    // menimpa konfigurasi form (rawan race saat dipicu dua klien bersamaan).
    var deliveryLock = LockService.getScriptLock();
    if (!deliveryLock.tryLock(10000)) {
      return { success: false, message: 'Sedang ada perubahan data lain. Coba kembali sebentar lagi.' };
    }
    var spreadsheet = SpreadsheetApp.openById(FILE_CONFIG.penjualan.id);
    var salesSheet = spreadsheet.getSheetByName(FILE_CONFIG.penjualan.sheetName);
    var formSheet = spreadsheet.getSheetByName('Surat Jalan');
    if (!salesSheet) throw new Error('Sheet "' + FILE_CONFIG.penjualan.sheetName + '" tidak ditemukan.');
    if (!formSheet) throw new Error('Sheet "Surat Jalan" tidak ditemukan.');
    ensureSalesCodeColumn_(salesSheet);
    var availableRits = getSuratJalanAvailableRits_(salesSheet, dateStamp);
    if (availableRits.indexOf(Number(rit)) === -1) {
      return {
        success: false,
        message: 'Rit ' + rit + ' tidak tersedia pada tanggal ' + dateLabel + '. Pilihan hanya menampilkan Rit yang memiliki data.'
      };
    }

    ensureSalesCodeColumn_(salesSheet);
    var salesInfo = getSalesDeliveryColumns_(salesSheet);
    var salesValues = salesSheet.getDataRange().getDisplayValues();
    if (salesInfo.headerIndex + 1 >= salesValues.length) {
      return { success: false, message: 'Belum ada data penjualan untuk tanggal dan Rit tersebut.' };
    }
    var matchingRows = [];
    var includeWeight = payload.visitorMode !== true;
    var totalWeight = 0;
    var weightCount = 0;
    for (var salesRowIndex = salesInfo.headerIndex + 1; salesRowIndex < salesValues.length; salesRowIndex++) {
      var salesRow = salesValues[salesRowIndex] || [];
      if (normalizeCell(salesRow[salesInfo.columns.deliveryNote]) !== deliveryNote ||
          normalizeCell(salesRow[salesInfo.columns.rit]) !== rit) continue;
      var eartag = normalizeCell(salesRow[salesInfo.columns.eartag]);
      if (!eartag) continue;
      var matchingRow = {
        eartag: eartag,
        sex: normalizeDeliverySex_(salesRow[salesInfo.columns.sex]),
        code: normalizeCell(salesRow[salesInfo.columns.code]),
        notes: normalizeCell(salesRow[salesInfo.columns.notes]),
        destination: normalizeCell(salesRow[salesInfo.columns.destination])
      };
      if (includeWeight) {
        var weightText = normalizeCell(salesRow[salesInfo.columns.harvestWeight]).replace(/[^\d,.-]/g, '');
        if (weightText.indexOf(',') >= 0 && weightText.indexOf('.') >= 0) {
          weightText = weightText.lastIndexOf(',') > weightText.lastIndexOf('.')
            ? weightText.replace(/\./g, '').replace(',', '.')
            : weightText.replace(/,/g, '');
        } else if (weightText.indexOf(',') >= 0) {
          weightText = weightText.replace(',', '.');
        }
        var weight = weightText ? Number(weightText) : NaN;
        if (isFinite(weight) && weight >= 0) {
          matchingRow.weight = weight;
          totalWeight += weight;
          weightCount++;
        } else {
          matchingRow.weight = '';
        }
      }
      matchingRows.push(matchingRow);
    }
    if (!matchingRows.length) {
      return {
        success: false,
        message: 'Tidak ada data penjualan untuk ' + deliveryNote + '. Periksa tanggal dan Rit yang dipilih.'
      };
    }

    var dateParts = dateMatch.slice(1).map(Number);
    var deliveryDate = new Date(dateParts[0], dateParts[1] - 1, dateParts[2]);
    setSuratJalanHeader_(formSheet);
    formSheet.getRange('E3')
      .setValue(deliveryDate)
      .setNumberFormat('dd mmmm yyyy');
    setSuratJalanRitValidation_(spreadsheet, formSheet, rit);
    formSheet.getRange('B5').setValue(plate);
    formSheet.getRange('E5').setValue(vehicleType);
    formSheet.getRange('B6').setValue(driver);
    setSuratJalanTableHeader_(formSheet);
    setSuratJalanRowsFormula_(spreadsheet, formSheet);
    SpreadsheetApp.flush();
    formatSuratJalanOutput_(spreadsheet, formSheet);

    var destination = matchingRows.map(function(row) { return row.destination; })
      .filter(function(value, index, values) { return value && values.indexOf(value) === index; })
      .join(', ');
    return {
      success: true,
      deliveryNote: deliveryNote,
      dateLabel: Utilities.formatDate(deliveryDate, Session.getScriptTimeZone(), 'dd MMMM yyyy'),
      rit: Number(rit),
      driver: driver,
      plate: plate,
      vehicleType: vehicleType,
      destination: destination,
      weightIncluded: includeWeight,
      rows: matchingRows,
      totalWeight: includeWeight ? totalWeight : '',
      averageWeight: includeWeight && weightCount ? totalWeight / weightCount : ''
    };
  } catch (error) {
    return { success: false, message: 'Gagal menyiapkan Surat Jalan: ' + error.message };
  } finally {
    if (deliveryLock && deliveryLock.hasLock()) deliveryLock.releaseLock();
  }
}

function normalizeCell(value) {
  if (value === null || value === undefined) return '';
  return String(value).trim();
}

function parseLocaleNumber_(value) {
  var text = normalizeCell(value).replace(/[^0-9,.-]/g, '');
  if (!text) return NaN;
  var hasComma = text.indexOf(',') >= 0;
  var hasDot = text.indexOf('.') >= 0;
  if (hasComma && hasDot) {
    if (text.lastIndexOf(',') > text.lastIndexOf('.')) {
      text = text.replace(/\./g, '').replace(',', '.');
    } else {
      text = text.replace(/,/g, '');
    }
  } else if (hasComma) {
    text = text.replace(/,/g, '.');
  }
  // '1.500' / '1,500' (tanpa desimal lain) = ribuan, bukan desimal.
  if (!text.includes(',') && /^\d{1,3}(\.\d{3})+$/.test(text)) {
    text = text.replace(/\./g, '');
  }
  return Number(text);
}

var SALES_ACTIVITY_SHEET_NAME_ = 'Log Aktivitas';
var SALES_ACTIVITY_HEADERS_ = [
  'Waktu',
  'Aktor',
  'Aksi',
  'Status',
  'No Penjualan',
  'Eartag',
  'Shipment',
  'PEN',
  'Tanggal Panen',
  'ID Peristiwa',
  'Detail JSON'
];

function getSalesActivityLogSheet_(spreadsheet) {
  var sheet = spreadsheet.getSheetByName(SALES_ACTIVITY_SHEET_NAME_);
  if (!sheet) sheet = spreadsheet.insertSheet(SALES_ACTIVITY_SHEET_NAME_);

  if (sheet.getLastRow() === 0) {
    sheet.getRange(1, 1, 1, SALES_ACTIVITY_HEADERS_.length).setValues([SALES_ACTIVITY_HEADERS_]);
    sheet.setFrozenRows(1);
  } else {
    var existingHeaders = sheet.getRange(1, 1, 1, SALES_ACTIVITY_HEADERS_.length).getDisplayValues()[0];
    for (var i = 0; i < SALES_ACTIVITY_HEADERS_.length; i++) {
      if (normalizeCell(existingHeaders[i]).toLowerCase() !== SALES_ACTIVITY_HEADERS_[i].toLowerCase()) {
        throw new Error('Struktur header sheet "' + SALES_ACTIVITY_SHEET_NAME_ + '" tidak sesuai.');
      }
    }
  }
  return sheet;
}

function encodeAuditValue_(value) {
  if (value instanceof Date && !isNaN(value.getTime())) {
    return { type: 'date', value: value.getTime() };
  }
  return { type: 'value', value: value };
}

function decodeAuditValue_(encoded) {
  if (!encoded || typeof encoded !== 'object' || !Object.prototype.hasOwnProperty.call(encoded, 'type')) {
    throw new Error('Snapshot data Master tidak valid.');
  }
  if (encoded.type === 'date') return new Date(Number(encoded.value));
  if (encoded.type !== 'value') throw new Error('Tipe snapshot data Master tidak dikenal.');
  return encoded.value;
}

function captureAuditCell_(range) {
  return {
    formula: range.getFormula(),
    value: encodeAuditValue_(range.getValue())
  };
}

function restoreAuditCell_(range, snapshot) {
  if (!snapshot || typeof snapshot !== 'object') throw new Error('Snapshot sel Master tidak tersedia.');
  if (snapshot.formula) range.setFormula(snapshot.formula);
  else range.setValue(decodeAuditValue_(snapshot.value));
}

function captureMasterSaleState_(sheet, rowNumber, statusColumn) {
  return {
    status: captureAuditCell_(sheet.getRange(rowNumber, statusColumn)),
    harvestDate: captureAuditCell_(sheet.getRange(rowNumber, 4)),
    harvestWeight: captureAuditCell_(sheet.getRange(rowNumber, 15)),
    adg: captureAuditCell_(sheet.getRange(rowNumber, 16))
  };
}

function getMasterSaleStateChanges_(before, after) {
  if (!before || !after) return [];
  return [
    { field: 'Status', before: decodeAuditValue_(before.status.value), after: after.status },
    { field: 'Tanggal Panen', before: decodeAuditValue_(before.harvestDate.value), after: after.harvestDate },
    { field: 'Bobot Panen', before: decodeAuditValue_(before.harvestWeight.value), after: after.harvestWeight },
    { field: 'ADG', before: decodeAuditValue_(before.adg.value), after: after.adg }
  ];
}

function restoreMasterSaleState_(sheet, rowNumber, statusColumn, snapshot) {
  if (!snapshot || !snapshot.status || !snapshot.harvestDate ||
      !snapshot.harvestWeight || !snapshot.adg) {
    throw new Error('Snapshot sebelum penjualan tidak lengkap; data Master tidak diubah.');
  }
  restoreAuditCell_(sheet.getRange(rowNumber, statusColumn), snapshot.status);
  restoreAuditCell_(sheet.getRange(rowNumber, 4), snapshot.harvestDate);
  restoreAuditCell_(sheet.getRange(rowNumber, 15), snapshot.harvestWeight);
  restoreAuditCell_(sheet.getRange(rowNumber, 16), snapshot.adg);
}

function captureAuditRow_(range) {
  return {
    formulas: range.getFormulas()[0],
    values: range.getValues()[0].map(encodeAuditValue_),
    numberFormats: range.getNumberFormats()[0]
  };
}

function restoreAuditRow_(sheet, rowNumber, snapshot) {
  if (!snapshot || !snapshot.values || !snapshot.formulas ||
      snapshot.values.length !== snapshot.formulas.length) {
    throw new Error('Snapshot baris Penjualan tidak lengkap.');
  }
  sheet.insertRowBefore(rowNumber);
  for (var i = 0; i < snapshot.values.length; i++) {
    var cell = sheet.getRange(rowNumber, i + 1);
    if (snapshot.formulas[i]) cell.setFormula(snapshot.formulas[i]);
    else cell.setValue(decodeAuditValue_(snapshot.values[i]));
  }
  if (snapshot.numberFormats && snapshot.numberFormats.length === snapshot.values.length) {
    sheet.getRange(rowNumber, 1, 1, snapshot.numberFormats.length)
      .setNumberFormats([snapshot.numberFormats]);
  }
}

function setSalesActivityStatus_(logSheet, rowNumber, status) {
  var statusColumn = SALES_ACTIVITY_HEADERS_.indexOf('Status') + 1;
  logSheet.getRange(rowNumber, statusColumn).setValue(status);
  SpreadsheetApp.flush();
}

function getSalesActivityActor_() {
  return Session.getActiveUser().getEmail() || 'Tidak tersedia';
}

function findActivityLogRowByEventId_(sheet, eventId) {
  var eventIdValue = normalizeCell(eventId);
  if (!sheet || !eventIdValue) return 0;
  var idColumn = SALES_ACTIVITY_HEADERS_.indexOf('ID Peristiwa') + 1;
  var results = sheet.createTextFinder(eventIdValue).matchEntireCell(true).findAll();
  for (var i = 0; i < results.length; i++) {
    if (results[i].getColumn() === idColumn) return results[i].getRow();
  }
  return 0;
}

function appendSalesActivityEntries_(spreadsheet, entries) {
  if (!entries || !entries.length) return null;
  var sheet = getSalesActivityLogSheet_(spreadsheet);
  var values = entries.map(function(entry) {
    return [
      entry.time || new Date(),
      entry.actor || getSalesActivityActor_(),
      entry.action,
      entry.status || 'BERHASIL',
      entry.recordNumber || '',
      entry.eartag || '',
      entry.shipment || '',
      entry.pen || '',
      entry.harvestDate || '',
      entry.eventId || Utilities.getUuid(),
      JSON.stringify(entry.details || {})
    ];
  });
  // appendRow atomik per baris: tanpa perhitungan lastRow yang rawan race
  // dengan trigger auditSpreadsheetEdit_ yang menulis log bersamaan.
  values.forEach(function(value) { sheet.appendRow(value); });
  if (values.length === 1) {
    return {
      sheet: sheet,
      rowNumber: findActivityLogRowByEventId_(sheet, values[0][SALES_ACTIVITY_HEADERS_.indexOf('ID Peristiwa')])
    };
  }
  return { sheet: sheet, rowNumber: 0 };
}

function appendSalesActivity_(spreadsheet, entry) {
  return appendSalesActivityEntries_(spreadsheet, [entry]);
}

function setupSpreadsheetEditAuditTriggers() {
  var targetIds = [FILE_CONFIG.master.id, FILE_CONFIG.penjualan.id];
  var triggers = ScriptApp.getProjectTriggers();
  var created = [];
  var existing = [];
  targetIds.forEach(function(spreadsheetId) {
    var alreadyInstalled = triggers.some(function(trigger) {
      return trigger.getHandlerFunction() === 'auditSpreadsheetEdit_' &&
        trigger.getTriggerSourceId() === spreadsheetId &&
        trigger.getEventType() === ScriptApp.EventType.ON_EDIT;
    });
    if (alreadyInstalled) {
      existing.push(spreadsheetId);
      return;
    }
    ScriptApp.newTrigger('auditSpreadsheetEdit_')
      .forSpreadsheet(spreadsheetId)
      .onEdit()
      .create();
    created.push(spreadsheetId);
  });
  return {
    success: true,
    created: created,
    existing: existing,
    message: created.length
      ? 'Pemicu audit edit berhasil dipasang pada ' + created.length + ' spreadsheet.'
      : 'Pemicu audit edit sudah terpasang pada semua spreadsheet.'
  };
}

function auditSpreadsheetEdit_(event) {
  if (!event || !event.source || !event.range) {
    throw new Error('Informasi peristiwa edit spreadsheet tidak lengkap.');
  }
  var spreadsheetId = event.source.getId();
  var tabKey = spreadsheetId === FILE_CONFIG.master.id
    ? 'master'
    : spreadsheetId === FILE_CONFIG.penjualan.id ? 'penjualan' : '';
  if (!tabKey) return;

  var range = event.range;
  var sheet = range.getSheet();
  var targetSheetName = tabKey === 'master'
    ? event.source.getSheets()[0].getName()
    : FILE_CONFIG.penjualan.sheetName;
  if (sheet.getName() !== targetSheetName) return;
  if (sheet.getName() === SALES_ACTIVITY_SHEET_NAME_ ||
      sheet.getName() === CLR_PEN_MOVEMENT_SHEET_NAME_) return;
  var lastRow = sheet.getLastRow();
  var lastColumn = sheet.getLastColumn();
  if (!lastRow || !lastColumn) return;

  var sampleRowCount = Math.min(lastRow, 40);
  var sample = sheet.getRange(1, 1, sampleRowCount, lastColumn).getDisplayValues();
  var headerIndex = detectHeaderIndex(sample, tabKey);
  if (headerIndex < 0 || !sample[headerIndex]) {
    throw new Error('Header untuk audit edit ' + tabKey + ' tidak ditemukan.');
  }
  var headers = sample[headerIndex].map(function(header) { return normalizeCell(header); });
  var headerKeys = headers.map(function(header) {
    return normalizeCell(header).toLowerCase();
  });
  var firstRow = Math.max(range.getRow(), headerIndex + 2);
  var lastEditedRow = Math.min(range.getLastRow(), lastRow);
  var firstColumn = range.getColumn();
  var lastEditedColumn = Math.min(range.getLastColumn(), headers.length);
  if (firstRow > lastEditedRow || firstColumn > lastEditedColumn) return;

  var rowCount = lastEditedRow - firstRow + 1;
  var columnCount = lastEditedColumn - firstColumn + 1;
  var editedValues = sheet.getRange(firstRow, firstColumn, rowCount, columnCount).getValues();
  var isSingleCellEdit = range.getNumRows() === 1 && range.getNumColumns() === 1;
  var timestamp = new Date();
  var eventEntries = [];
  for (var rowIndex = 0; rowIndex < rowCount; rowIndex++) {
    var changes = [];
    for (var columnIndex = 0; columnIndex < columnCount; columnIndex++) {
      var fieldIndex = firstColumn + columnIndex - 1;
      var field = headers[fieldIndex];
      if (!field) continue;
      changes.push({
        field: field,
        before: isSingleCellEdit
          ? (event.oldValue === undefined ? '' : event.oldValue)
          : 'Tidak tersedia untuk edit massal',
        after: editedValues[rowIndex][columnIndex]
      });
    }
    if (!changes.length) continue;

    var row = editedValues[rowIndex];
    var getRowValue = function(headerName) {
      var index = headerKeys.indexOf(headerName.toLowerCase());
      if (index < firstColumn - 1 || index > lastEditedColumn - 1) {
        return index >= 0 ? normalizeCell(sheet.getRange(firstRow + rowIndex, index + 1).getValue()) : '';
      }
      return normalizeCell(row[index - (firstColumn - 1)]);
    };
    var eartag = getRowValue('eartag') || getRowValue('eartag 2');
    eventEntries.push({
      time: timestamp,
      action: tabKey === 'master' ? 'DATA_MASTER_DIEDIT' : 'DATA_PENJUALAN_DIEDIT',
      recordNumber: getRowValue('no'),
      eartag: eartag,
      shipment: getRowValue('shipment'),
      pen: getRowValue('pen'),
      harvestDate: getRowValue('tanggal panen'),
      eventId: Utilities.getUuid(),
      details: {
        range: range.getA1Notation(),
        massEdit: !isSingleCellEdit,
        masterChanges: tabKey === 'master' ? changes : [],
        salesChanges: tabKey === 'penjualan' ? changes : []
      }
    });
  }
  appendSalesActivityEntries_(event.source, eventEntries);
}

function findActiveSalesCreation_(logSheet, identity) {
  var values = logSheet.getDataRange().getValues();
  var headers = (values[0] || []).map(function(value) { return normalizeCell(value).toLowerCase(); });
  var column = function(name) { return headers.indexOf(name.toLowerCase()); };
  var actionIndex = column('Aksi');
  var statusIndex = column('Status');
  var numberIndex = column('No Penjualan');
  var tagIndex = column('Eartag');
  var shipmentIndex = column('Shipment');
  var penIndex = column('PEN');
  var eventIdIndex = column('ID Peristiwa');
  var detailIndex = column('Detail JSON');
  var cancelledEventIds = Object.create(null);

  for (var i = 1; i < values.length; i++) {
    if (normalizeCell(values[i][actionIndex]) !== 'PENJUALAN_DIBATALKAN') continue;
    if (normalizeCell(values[i][statusIndex]).toUpperCase() !== 'BERHASIL') continue;
    try {
      var cancelDetails = JSON.parse(normalizeCell(values[i][detailIndex]) || '{}');
      if (cancelDetails.sourceEventId) cancelledEventIds[cancelDetails.sourceEventId] = true;
    } catch (error) {
      Logger.log('Log pembatalan korup dilewati pada baris ' + (i + 1) + ': ' + error.message);
    }
  }

  for (var rowIndex = values.length - 1; rowIndex >= 1; rowIndex--) {
    var row = values[rowIndex];
    if (normalizeCell(row[actionIndex]) !== 'PENJUALAN_DITAMBAHKAN' ||
        normalizeCell(row[statusIndex]).toUpperCase() !== 'BERHASIL') continue;
    var eventId = normalizeCell(row[eventIdIndex]);
    if (cancelledEventIds[eventId]) continue;
    if (normalizeCell(row[numberIndex]) !== identity.recordNumber ||
        normalizeEartagForMatch_(row[tagIndex]) !== normalizeEartagForMatch_(identity.eartag) ||
        normalizeCell(row[shipmentIndex]).toUpperCase() !== identity.shipment.toUpperCase() ||
        normalizeCell(row[penIndex]).toUpperCase() !== identity.pen.toUpperCase()) continue;
    try {
      var details = JSON.parse(normalizeCell(row[detailIndex]) || '{}');
      if (!details.sale || details.sale.deliveryNote !== identity.deliveryNote) continue;
      if (!details.masterSnapshot) return null;
      return {
        eventId: eventId,
        details: details,
        logSheet: logSheet,
        rowNumber: rowIndex + 1
      };
    } catch (error) {
      Logger.log('Snapshot penjualan korup dilewati pada Log Aktivitas baris ' + (rowIndex + 1) + ': ' + error.message);
      continue;
    }
  }
  return null;
}

function normalizeEartagForMatch_(value) {
  var eartag = normalizeCell(value).toUpperCase();
  return /^\d+$/.test(eartag) ? eartag.replace(/^0+(?=\d)/, '') : eartag;
}

function normalizeSheetValues(rawValues) {
  if (!rawValues || !rawValues.length) return [];

  var cleaned = [];
  var maxLength = 0;

  rawValues.forEach(function(row) {
    if (!row || !row.length) {
      return;
    }

    var normalizedRow = [];
    for (var i = 0; i < row.length; i++) {
      normalizedRow.push(normalizeCell(row[i]));
    }

    while (normalizedRow.length < maxLength) {
      normalizedRow.push('');
    }

    if (normalizedRow.some(function(cell) { return cell !== ''; })) {
      cleaned.push(normalizedRow);
      maxLength = Math.max(maxLength, normalizedRow.length);
    }
  });

  cleaned.forEach(function(row) {
    while (row.length < maxLength) {
      row.push('');
    }
  });

  return cleaned;
}

function detectHeaderIndex(values, tabKey) {
  var candidateGroups = [];

  if (tabKey === 'penjualan') {
    candidateGroups = [
      ['TANGGAL PANEN', 'EARTAG'],
      ['NO', 'TANGGAL PANEN', 'EARTAG'],
      ['SHIPMENT', 'EARTAG'],
      ['TANGGAL PANEN', 'TUJUAN']
    ];
  } else if (tabKey === 'clr') {
    candidateGroups = [
      ['SHIPMENT', 'EARTAG'],
      ['CLR', 'EARTAG'],
      ['SHIPMENT', 'KETERANGAN']
    ];
  } else {
    candidateGroups = [
      ['EARTAG', 'NOTEL'],
      ['EARTAG', 'PEN'],
      ['NOTEL', 'PEN']
    ];
  }

  for (var groupIndex = 0; groupIndex < candidateGroups.length; groupIndex++) {
    var keywords = candidateGroups[groupIndex];
    for (var i = 0; i < Math.min(values.length, 40); i++) {
      var rowStr = (values[i] || []).join(' ').toUpperCase();
      var allMatched = true;
      for (var keyIndex = 0; keyIndex < keywords.length; keyIndex++) {
        if (rowStr.indexOf(String(keywords[keyIndex]).toUpperCase()) === -1) {
          allMatched = false;
          break;
        }
      }
      if (allMatched) {
        return i;
      }
    }
  }

  if (tabKey === 'penjualan') {
    return 7;
  }
  if (tabKey === 'clr') {
    return 5;
  }
  return 0;
}

function getExecutiveDashboardConfig() {
  try {
    var ss = SpreadsheetApp.openById(FILE_CONFIG.master.id);
    var sheet = ss.getSheetByName('Konfigurasi Dashboard');
    if (!sheet || sheet.getLastRow() < 2) {
      return { success: true, monthlyTarget: 0, adgTarget: 0.8 };
    }
    var values = sheet.getDataRange().getDisplayValues();
    var config = { monthlyTarget: 0, adgTarget: 0.8 };
    for (var i = 0; i < values.length; i++) {
      var key = String(values[i][0] || '').trim().toLowerCase();
      var value = parseFloat(String(values[i][1] || '').replace(/[^0-9.-]/g, ''));
      if (key === 'target penjualan bulanan' || key === 'target_penjualan_bulanan') config.monthlyTarget = isFinite(value) ? value : 0;
      if (key === 'target adg' || key === 'target_adg') config.adgTarget = isFinite(value) ? value : 0.8;
    }
    return { success: true, monthlyTarget: config.monthlyTarget, adgTarget: config.adgTarget };
  } catch (error) {
    return { success: false, monthlyTarget: 0, adgTarget: 0.8, message: error.message };
  }
}

function getSheetData(tabKey, visitorMode) {
  try {
    var config = FILE_CONFIG[tabKey];
    if (!config) return { success: false, message: 'ID File tidak terdaftar!' };

    var ss = SpreadsheetApp.openById(config.id);
    if (!ss) return { success: false, message: 'Spreadsheet tidak ditemukan!' };

    var sheet;
    if (config.sheetName) {
      sheet = ss.getSheetByName(config.sheetName) || ss.getSheets()[0];
    } else {
      sheet = ss.getSheets()[0];
    }

    if (tabKey === 'penjualan') {
      ensureSalesCodeColumn_(sheet);
    }

    var values = normalizeSheetValues(sheet.getDataRange().getDisplayValues());
    if (!values || values.length === 0) {
      return { success: false, message: 'Sheet "' + sheet.getName() + '" kosong.' };
    }
    if (visitorMode === true && (tabKey === 'master' || tabKey === 'penjualan' || tabKey === 'clr')) {
      values = redactSensitiveSheetValues_(values, tabKey);
    }

    return {
      success: true,
      sheetUsed: sheet.getName(),
      data: values
    };
  } catch (error) {
    return { success: false, message: 'Error Backend: ' + error.toString() };
  }
}

function getShipmentStockReconciliation() {
  var lock = LockService.getScriptLock();
  var lockAcquired = false;
  try {
    lockAcquired = lock.tryLock(10000);
    if (!lockAcquired) throw new Error('Sedang ada perubahan data. Coba muat ulang sebentar lagi.');

    var config = FILE_CONFIG.master;
    var spreadsheet = SpreadsheetApp.openById(config.id);
    var masterSheet = config.sheetName
      ? spreadsheet.getSheetByName(config.sheetName)
      : spreadsheet.getSheets()[0];
    if (!masterSheet) throw new Error('Sheet Master Data tidak ditemukan.');

    var values = masterSheet.getDataRange().getDisplayValues();
    var headerIndex = detectHeaderIndex(values, 'master');
    if (headerIndex < 0 || !values[headerIndex]) throw new Error('Header Master Data tidak ditemukan.');
    var headers = values[headerIndex].map(function(header) {
      return normalizeCell(header).toLowerCase().replace(/[^a-z0-9]/g, '');
    });
    var shipmentIndex = headers.indexOf('shipment');
    var statusIndex = headers.indexOf('status');
    var tagIndexes = [headers.indexOf('eartag'), headers.indexOf('eartag2'), headers.indexOf('notel')]
      .filter(function(index) { return index >= 0; });
    if (shipmentIndex < 0 || statusIndex < 0 || !tagIndexes.length) {
      throw new Error('Kolom Shipment, Status, atau Eartag tidak ditemukan di Master Data.');
    }

    var currentByShipment = Object.create(null);
    for (var rowIndex = headerIndex + 1; rowIndex < values.length; rowIndex++) {
      var row = values[rowIndex] || [];
      var hasEartag = tagIndexes.some(function(index) { return normalizeCell(row[index]) !== ''; });
      var shipment = normalizeCell(row[shipmentIndex]);
      if (!hasEartag || !shipment) continue;
      var key = shipment.toLowerCase();
      if (!currentByShipment[key]) {
        currentByShipment[key] = {
          shipment: shipment,
          currentCount: 0,
          ready: 0,
          sold: 0,
          other: 0
        };
      }
      var current = currentByShipment[key];
      current.currentCount++;
      var status = normalizeCell(row[statusIndex]).toUpperCase();
      if (status === 'READY') current.ready++;
      else if (status === 'SOLD') current.sold++;
      else current.other++;
    }

    var snapshotName = 'Snapshot Stok Shipment';
    var snapshotSheet = spreadsheet.getSheetByName(snapshotName);
    if (!snapshotSheet) snapshotSheet = spreadsheet.insertSheet(snapshotName);
    var snapshotHeaders = ['Shipment', 'Snapshot Pada', 'Total Ternak', 'READY', 'SOLD', 'Status Lain'];
    if (!snapshotSheet.getLastRow()) {
      snapshotSheet.getRange(1, 1, 1, snapshotHeaders.length).setValues([snapshotHeaders]);
      snapshotSheet.setFrozenRows(1);
    }
    if (snapshotSheet.getMaxColumns() < snapshotHeaders.length) {
      snapshotSheet.insertColumnsAfter(snapshotSheet.getMaxColumns(), snapshotHeaders.length - snapshotSheet.getMaxColumns());
    }
    var savedHeaders = snapshotSheet.getRange(1, 1, 1, snapshotHeaders.length).getDisplayValues()[0]
      .map(function(header) { return normalizeCell(header); });
    if (snapshotHeaders.some(function(header, index) { return savedHeaders[index] !== header; })) {
      throw new Error('Struktur sheet "' + snapshotName + '" tidak sesuai. Periksa header sebelum melanjutkan.');
    }

    var savedValues = snapshotSheet.getLastRow() > 1
      ? snapshotSheet.getRange(2, 1, snapshotSheet.getLastRow() - 1, snapshotHeaders.length).getValues()
      : [];
    var snapshotsByShipment = Object.create(null);
    savedValues.forEach(function(savedRow, savedIndex) {
      var shipment = normalizeCell(savedRow[0]);
      if (!shipment) throw new Error('Nama Shipment kosong pada sheet snapshot baris ' + (savedIndex + 2) + '.');
      var key = shipment.toLowerCase();
      if (snapshotsByShipment[key]) throw new Error('Snapshot duplikat ditemukan untuk Shipment ' + shipment + '.');
      var totalCount = Number(savedRow[2]);
      if (!isFinite(totalCount) || totalCount < 0) {
        throw new Error('Jumlah snapshot tidak valid untuk Shipment ' + shipment + '.');
      }
      snapshotsByShipment[key] = {
        shipment: shipment,
        snapshotAt: savedRow[1],
        totalCount: totalCount
      };
    });

    var newSnapshotRows = [];
    var snapshotTime = new Date();
    Object.keys(currentByShipment).forEach(function(key) {
      if (snapshotsByShipment[key]) return;
      var current = currentByShipment[key];
      var snapshot = {
        shipment: current.shipment,
        snapshotAt: snapshotTime,
        totalCount: current.currentCount
      };
      snapshotsByShipment[key] = snapshot;
      newSnapshotRows.push([
        snapshot.shipment,
        snapshot.snapshotAt,
        current.currentCount,
        current.ready,
        current.sold,
        current.other
      ]);
    });
    if (newSnapshotRows.length) {
      snapshotSheet.getRange(snapshotSheet.getLastRow() + 1, 1, newSnapshotRows.length, snapshotHeaders.length)
        .setValues(newSnapshotRows);
      snapshotSheet.getRange(2, 2, snapshotSheet.getLastRow() - 1, 1).setNumberFormat('dd/MM/yyyy HH:mm:ss');
    }

    var shipmentKeys = Object.keys(snapshotsByShipment);
    shipmentKeys.sort(function(left, right) {
      return snapshotsByShipment[left].shipment.localeCompare(snapshotsByShipment[right].shipment, 'id', { numeric: true });
    });
    var shipments = shipmentKeys.map(function(key) {
      var snapshot = snapshotsByShipment[key];
      var current = currentByShipment[key] || {
        shipment: snapshot.shipment,
        currentCount: 0,
        ready: 0,
        sold: 0,
        other: 0
      };
      var snapshotAt = snapshot.snapshotAt instanceof Date && !isNaN(snapshot.snapshotAt.getTime())
        ? Utilities.formatDate(snapshot.snapshotAt, Session.getScriptTimeZone(), 'dd/MM/yyyy HH:mm')
        : normalizeCell(snapshot.snapshotAt);
      return {
        shipment: current.shipment || snapshot.shipment,
        snapshotAt: snapshotAt,
        snapshotCount: snapshot.totalCount,
        currentCount: current.currentCount,
        ready: current.ready,
        sold: current.sold,
        other: current.other,
        difference: current.currentCount - snapshot.totalCount
      };
    });
    return { success: true, shipments: shipments, snapshotSheet: snapshotName };
  } catch (error) {
    return { success: false, message: 'Gagal merekonsiliasi stok per Shipment: ' + error.message };
  } finally {
    if (lockAcquired) lock.releaseLock();
  }
}

function getClrFeedingOperationalReport(filters) {
  try {
    filters = filters && typeof filters === 'object' ? filters : {};
    var dateFrom = normalizeCell(filters.dateFrom);
    var dateTo = normalizeCell(filters.dateTo);
    var validDate = function(value) {
      if (!value) return true;
      var match = value.match(/^(\d{4})-(\d{2})-(\d{2})$/);
      if (!match) return false;
      var parsed = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
      return parsed.getFullYear() === Number(match[1]) &&
        parsed.getMonth() === Number(match[2]) - 1 &&
        parsed.getDate() === Number(match[3]);
    };
    if (!validDate(dateFrom) || !validDate(dateTo)) {
      return { success: false, message: 'Rentang tanggal laporan pakan tidak valid.' };
    }
    if (dateFrom && dateTo && dateFrom > dateTo) {
      return { success: false, message: 'Tanggal awal laporan pakan tidak boleh melewati tanggal akhir.' };
    }

    var spreadsheet = SpreadsheetApp.openById(FILE_CONFIG.clr.id);
    var sheet = spreadsheet.getSheetByName('Log Pemberian Karung');
    if (!sheet || sheet.getLastRow() < 2) {
      return { success: true, groups: [], totals: { sacks: 0, kg: 0, records: 0, days: 0 } };
    }
    var lastColumn = sheet.getLastColumn();
    var headers = sheet.getRange(1, 1, 1, lastColumn).getDisplayValues()[0]
      .map(function(header) { return normalizeCell(header).toLowerCase(); });
    var dateIndex = headers.indexOf('tanggal');
    var penIndex = headers.indexOf('pen');
    var sacksIndex = headers.indexOf('jumlah karung');
    var kgIndex = headers.indexOf('total pakan (kg)');
    var shipmentIndex = headers.indexOf('shipment');
    if (dateIndex < 0 || penIndex < 0 || sacksIndex < 0 || shipmentIndex < 0) {
      return { success: false, message: 'Kolom Tanggal, PEN, Jumlah Karung, atau Shipment tidak ditemukan di Log Pemberian Karung.' };
    }

    var values = sheet.getRange(2, 1, sheet.getLastRow() - 1, lastColumn).getValues();
    var groupsByKey = Object.create(null);
    var totals = { sacks: 0, kg: 0, records: 0, days: Object.create(null) };
    values.forEach(function(row) {
      var sourceDate = row[dateIndex];
      var dateKey = sourceDate instanceof Date && !isNaN(sourceDate.getTime())
        ? Utilities.formatDate(sourceDate, Session.getScriptTimeZone(), 'yyyy-MM-dd')
        : normalizeCell(sourceDate);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) return;
      if ((dateFrom && dateKey < dateFrom) || (dateTo && dateKey > dateTo)) return;

      var penMatch = normalizeCell(row[penIndex]).toUpperCase().match(/^([A-D])\s*([1-4])$/);
      var shipment = normalizeCell(row[shipmentIndex]);
      var sacks = parseLocaleNumber_(row[sacksIndex]);
      var kg = kgIndex >= 0 ? parseLocaleNumber_(row[kgIndex]) : NaN;
      if (!shipment || !penMatch || !isFinite(sacks) || sacks <= 0) return;
      if (!isFinite(kg) || kg <= 0) kg = sacks * 30;

      var pen = penMatch[1] + penMatch[2];
      var key = shipment.toLowerCase() + '|' + pen;
      if (!groupsByKey[key]) {
        groupsByKey[key] = {
          shipment: shipment,
          pen: pen,
          sacks: 0,
          kg: 0,
          records: 0,
          days: Object.create(null)
        };
      }
      var group = groupsByKey[key];
      group.sacks += sacks;
      group.kg += kg;
      group.records++;
      group.days[dateKey] = true;
      totals.sacks += sacks;
      totals.kg += kg;
      totals.records++;
      totals.days[dateKey] = true;
    });

    var groups = Object.keys(groupsByKey).map(function(key) {
      var group = groupsByKey[key];
      return {
        shipment: group.shipment,
        pen: group.pen,
        sacks: Math.round(group.sacks * 100) / 100,
        kg: Math.round(group.kg * 100) / 100,
        records: group.records,
        days: Object.keys(group.days).length
      };
    });
    groups.sort(function(left, right) {
      return left.shipment.localeCompare(right.shipment, 'id', { numeric: true }) ||
        left.pen.localeCompare(right.pen, 'id', { numeric: true });
    });
    return {
      success: true,
      groups: groups,
      totals: {
        sacks: Math.round(totals.sacks * 100) / 100,
        kg: Math.round(totals.kg * 100) / 100,
        records: totals.records,
        days: Object.keys(totals.days).length
      }
    };
  } catch (error) {
    return { success: false, message: 'Gagal memuat laporan operasional pakan: ' + error.message };
  }
}

function isSensitiveMetricHeader_(header) {
  var normalized = normalizeCell(header).toLowerCase().replace(/[^a-z0-9]/g, '');
  var aliases = [
    'bobotpanen', 'beratpanen', 'harvestweight',
    'bobotawal', 'beratawal', 'initialweight',
    'dof', 'daysonfeed', 'daysoffeed', 'daysfeed',
    'adg', 'avgdailygain', 'averagedailygain',
    'pertambahanbobot', 'weightgain', 'avgweight', 'averageweight', 'avgwg',
    'notel', 'notelepon', 'notelephone', 'telepon', 'telpon', 'phone',
    'phonenumber', 'nomortelepon', 'nomorhp', 'nohp', 'contact'
  ];
  return aliases.some(function(alias) {
    return normalized === alias || normalized.indexOf(alias) >= 0;
  });
}

function redactSensitiveSheetValues_(values, tabKey) {
  var headerIndex = detectHeaderIndex(values, tabKey);
  if (headerIndex < 0 || !values[headerIndex]) {
    throw new Error('Header sheet ' + tabKey + ' tidak ditemukan untuk penyaringan data sensitif.');
  }
  var sensitiveColumns = {};
  values[headerIndex].forEach(function(header, columnIndex) {
    if (isSensitiveMetricHeader_(header)) sensitiveColumns[columnIndex] = true;
  });
  return values.map(function(row) {
    return (row || []).map(function(value, columnIndex) {
      return sensitiveColumns[columnIndex] ? '' : value;
    });
  });
}

function ensureSalesCodeColumn_(sheet) {
  var values = sheet.getDataRange().getDisplayValues();
  var headerIndex = detectHeaderIndex(values, 'penjualan');
  if (headerIndex < 0 || !values[headerIndex]) {
    throw new Error('Header tabel Penjualan tidak ditemukan.');
  }
  var headers = values[headerIndex];
  var normalizedHeaders = headers.map(function(header) {
    return normalizeCell(header).toLowerCase();
  });
  if (normalizedHeaders.indexOf('kode') >= 0) return;

  var codeColumn = sheet.getLastColumn() + 1;
  if (codeColumn > sheet.getMaxColumns()) {
    sheet.insertColumnAfter(sheet.getMaxColumns());
  }
  var codeHeaderCell = sheet.getRange(headerIndex + 1, codeColumn);
  if (normalizeCell(codeHeaderCell.getValue()) && !headers[codeColumn - 1]) {
    throw new Error('Kolom berikutnya sudah berisi data; kolom "Kode" tidak ditambahkan untuk menghindari penimpaan data.');
  }
  codeHeaderCell.setValue('Kode');
}

function getClrFeedingHistory(pen, visitorMode) {
  try {
    var match = normalizeCell(pen).toUpperCase().match(/^([A-D])\s*([1-4])$/);
    if (!match) {
      return { success: false, message: 'PEN tidak valid untuk mengambil riwayat pakan.' };
    }

    var letter = match[1];
    var ss = SpreadsheetApp.openById(FILE_CONFIG.clr.id);
    var sheetNames = ['KDG ' + letter, 'KDG' + letter, 'Kandang ' + letter, 'Kandang' + letter];
    var sheet = null;
    for (var i = 0; i < sheetNames.length; i++) {
      sheet = ss.getSheetByName(sheetNames[i]);
      if (sheet) break;
    }
    if (!sheet) {
      return { success: false, message: 'Sheet riwayat pakan KDG ' + letter + ' tidak ditemukan.' };
    }

    var values = sheet.getDataRange().getDisplayValues();
    if (!values || !values.length) {
      return { success: false, message: 'Sheet ' + sheet.getName() + ' belum berisi riwayat pakan.' };
    }
    if (visitorMode === true) {
      var sensitiveColumns = Object.create(null);
      values.forEach(function(row) {
        (row || []).forEach(function(value, columnIndex) {
          if (isSensitiveMetricHeader_(value)) sensitiveColumns[columnIndex] = true;
        });
      });
      values = values.map(function(row) {
        return (row || []).map(function(value, columnIndex) {
          return sensitiveColumns[columnIndex] ? '' : value;
        });
      });
    }
    return { success: true, sheetUsed: sheet.getName(), data: values };
  } catch (error) {
    return { success: false, message: 'Gagal memuat riwayat pakan: ' + error.toString() };
  }
}

function getClrSackFeedingShipmentChartData() {
  try {
    var spreadsheet = SpreadsheetApp.openById(FILE_CONFIG.clr.id);
    var sheet = spreadsheet.getSheetByName('Log Pemberian Karung');
    if (!sheet || sheet.getLastRow() < 2) {
      return { success: true, shipments: [] };
    }

    var lastColumn = sheet.getLastColumn();
    var headers = sheet.getRange(1, 1, 1, lastColumn).getDisplayValues()[0]
      .map(function(header) { return normalizeCell(header).toLowerCase(); });
    var dateIndex = headers.indexOf('tanggal');
    var penIndex = headers.indexOf('pen');
    var sacksIndex = headers.indexOf('jumlah karung');
    var shipmentIndex = headers.indexOf('shipment');
    if (dateIndex < 0 || penIndex < 0 || sacksIndex < 0 || shipmentIndex < 0) {
      return { success: false, message: 'Kolom Tanggal, PEN, Jumlah Karung, atau Shipment tidak ditemukan di Log Pemberian Karung.' };
    }

    var values = sheet.getRange(2, 1, sheet.getLastRow() - 1, lastColumn).getValues();
    var shipmentsByName = Object.create(null);
    values.forEach(function(row) {
      var sourceDate = row[dateIndex];
      var dateKey = '';
      if (sourceDate instanceof Date && !isNaN(sourceDate.getTime())) {
        dateKey = Utilities.formatDate(sourceDate, Session.getScriptTimeZone(), 'yyyy-MM-dd');
      } else {
        var dateText = normalizeCell(sourceDate);
        if (/^\d{4}-\d{2}-\d{2}$/.test(dateText)) dateKey = dateText;
      }

      var shipment = normalizeCell(row[shipmentIndex]);
      var penMatch = normalizeCell(row[penIndex]).toUpperCase().match(/^([A-D])\s*([1-4])$/);
      var sacks = parseLocaleNumber_(row[sacksIndex]);
      if (!dateKey || !shipment || !penMatch || !isFinite(sacks) || sacks <= 0) return;

      var pen = penMatch[1] + penMatch[2];
      var shipmentKey = shipment.toLowerCase();
      if (!Object.prototype.hasOwnProperty.call(shipmentsByName, shipmentKey)) {
        shipmentsByName[shipmentKey] = {
          shipment: shipment,
          totals: Object.create(null),
          totalSacks: 0
        };
      }
      var shipmentData = shipmentsByName[shipmentKey];
      if (!Object.prototype.hasOwnProperty.call(shipmentData.totals, dateKey)) {
        shipmentData.totals[dateKey] = Object.create(null);
      }
      shipmentData.totals[dateKey][pen] = (shipmentData.totals[dateKey][pen] || 0) + sacks;
      shipmentData.totalSacks += sacks;
    });

    var masterConfig = FILE_CONFIG.master;
    var masterSpreadsheet = SpreadsheetApp.openById(masterConfig.id);
    var masterSheet = masterConfig.sheetName
      ? masterSpreadsheet.getSheetByName(masterConfig.sheetName)
      : masterSpreadsheet.getSheets()[0];
    if (!masterSheet) throw new Error('Sheet Master Data tidak ditemukan.');
    var masterRange = masterSheet.getDataRange();
    var masterDisplay = masterRange.getDisplayValues();
    var masterRaw = masterRange.getValues();
    var masterHeaderIndex = detectHeaderIndex(masterDisplay, 'master');
    if (masterHeaderIndex < 0 || !masterDisplay[masterHeaderIndex]) {
      throw new Error('Header Master Data tidak ditemukan untuk menghitung populasi historis.');
    }
    var masterHeaders = masterDisplay[masterHeaderIndex].map(function(header) {
      return normalizeCell(header).toLowerCase().replace(/[^a-z0-9]/g, '');
    });
    var masterTagIndex = masterHeaders.indexOf('eartag');
    var masterTag2Index = masterHeaders.indexOf('eartag2');
    var masterShipmentIndex = masterHeaders.indexOf('shipment');
    var masterStatusIndex = masterHeaders.indexOf('status');
    var masterArrivalIndex = -1;
    ['tanggaldatang', 'tgldatang', 'tanggalmasuk', 'tglmasuk', 'tanggalkedatangan',
      'tglkedatangan', 'tanggalterima', 'tglterima', 'tanggalpenerimaan',
      'tglpenerimaan', 'arrivaldate', 'datearrival', 'datein'].some(function(name) {
      masterArrivalIndex = masterHeaders.indexOf(name);
      return masterArrivalIndex >= 0;
    });
    if (masterArrivalIndex < 0) {
      masterArrivalIndex = masterHeaders.findIndex(function(header) {
        return /datang|masuk|tiba|kedatangan|terima|penerimaan|arrival|datein/.test(header);
      });
    }
    var masterHarvestIndex = masterHeaders.indexOf('tanggalpanen');
    if (masterShipmentIndex < 0 || masterStatusIndex < 0 ||
        (masterTagIndex < 0 && masterTag2Index < 0) ||
        masterArrivalIndex < 0 || masterHarvestIndex < 0) {
      throw new Error('Kolom Shipment, Status, Eartag, Tanggal Datang, atau Tanggal Panen tidak ditemukan di Master Data.');
    }

    var salesConfig = FILE_CONFIG.penjualan;
    var salesSpreadsheet = SpreadsheetApp.openById(salesConfig.id);
    var salesSheet = salesConfig.sheetName
      ? salesSpreadsheet.getSheetByName(salesConfig.sheetName)
      : salesSpreadsheet.getSheets()[0];
    if (!salesSheet) throw new Error('Sheet Data Penjualan tidak ditemukan untuk melengkapi tanggal panen.');
    var salesRange = salesSheet.getDataRange();
    var salesDisplay = salesRange.getDisplayValues();
    var salesRaw = salesRange.getValues();
    var salesHeaderIndex = detectHeaderIndex(salesDisplay, 'penjualan');
    if (salesHeaderIndex < 0 || !salesDisplay[salesHeaderIndex]) {
      throw new Error('Header Data Penjualan tidak ditemukan untuk melengkapi tanggal panen.');
    }
    var salesHeaders = salesDisplay[salesHeaderIndex].map(function(header) {
      return normalizeCell(header).toLowerCase().replace(/[^a-z0-9]/g, '');
    });
    var salesTagIndex = salesHeaders.indexOf('eartag');
    var salesShipmentIndex = salesHeaders.indexOf('shipment');
    var salesHarvestIndex = salesHeaders.indexOf('tanggalpanen');
    var salesDeliveryNoteIndex = salesHeaders.indexOf('nomersuratjalan');
    if (salesTagIndex < 0 || salesShipmentIndex < 0) {
      throw new Error('Kolom Eartag atau Shipment tidak ditemukan di Data Penjualan.');
    }
    if (salesHarvestIndex < 0 && salesDeliveryNoteIndex < 0) {
      throw new Error('Kolom Tanggal Panen dan Nomor Surat Jalan tidak ditemukan di Data Penjualan.');
    }

    var saleDatesByAnimal = Object.create(null);
    for (var salesRowIndex = salesHeaderIndex + 1; salesRowIndex < salesDisplay.length; salesRowIndex++) {
      var salesRow = salesDisplay[salesRowIndex] || [];
      var salesRawRow = salesRaw[salesRowIndex] || [];
      var salesTag = normalizeEartagForMatch_(salesRow[salesTagIndex]);
      var salesShipment = normalizeCell(salesRow[salesShipmentIndex]).toLowerCase();
      if (!salesTag || !salesShipment) continue;

      var saleDate = '';
      if (salesHarvestIndex >= 0) {
        saleDate = formatImportedArrivalDate_(salesRawRow[salesHarvestIndex]);
        if (!saleDate) saleDate = formatImportedArrivalDate_(salesRow[salesHarvestIndex]);
      }
      if (!saleDate && salesDeliveryNoteIndex >= 0) {
        var deliveryNoteMatch = normalizeCell(salesRow[salesDeliveryNoteIndex])
          .match(/^SJ-SB-(\d{4})(\d{2})(\d{2})-\d{2}$/i);
        if (deliveryNoteMatch) {
          saleDate = formatImportedArrivalDate_(
            deliveryNoteMatch[1] + '-' + deliveryNoteMatch[2] + '-' + deliveryNoteMatch[3]
          );
        }
      }
      if (!saleDate) continue;

      var saleKey = salesTag + '|' + salesShipment;
      if (!saleDatesByAnimal[saleKey]) saleDatesByAnimal[saleKey] = Object.create(null);
      saleDatesByAnimal[saleKey][saleDate] = true;
    }

    var animalsByShipment = Object.create(null);
    var shipmentKeys = Object.keys(shipmentsByName);
    var requestedShipments = Object.create(null);
    shipmentKeys.forEach(function(key) { requestedShipments[key] = true; });
    var missingArrivalByShipment = Object.create(null);
    var missingHarvestByShipment = Object.create(null);
    var ambiguousHarvestByShipment = Object.create(null);
    for (var masterRowIndex = masterHeaderIndex + 1; masterRowIndex < masterDisplay.length; masterRowIndex++) {
      var masterRow = masterDisplay[masterRowIndex] || [];
      var masterRawRow = masterRaw[masterRowIndex] || [];
      var tag = masterTagIndex >= 0 ? masterRow[masterTagIndex] : '';
      var secondaryTag = masterTag2Index >= 0 ? masterRow[masterTag2Index] : '';
      if (!normalizeEartagForMatch_(tag) && !normalizeEartagForMatch_(secondaryTag)) continue;
      var status = normalizeCell(masterRow[masterStatusIndex]).toUpperCase();
      if (status !== 'READY' && status !== 'SOLD') continue;
      var shipmentKey = normalizeCell(masterRow[masterShipmentIndex]).toLowerCase();
      if (!requestedShipments[shipmentKey]) continue;

      var arrivalDate = formatImportedArrivalDate_(masterRawRow[masterArrivalIndex]);
      if (!arrivalDate) arrivalDate = formatImportedArrivalDate_(masterRow[masterArrivalIndex]);
      var harvestDate = status === 'SOLD' ? formatImportedArrivalDate_(masterRawRow[masterHarvestIndex]) : '';
      var harvestDateAmbiguous = false;
      if (status === 'SOLD' && !harvestDate) {
        harvestDate = formatImportedArrivalDate_(masterRow[masterHarvestIndex]);
      }
      if (status === 'SOLD' && !harvestDate) {
        var matchedSaleDates = Object.create(null);
        [tag, secondaryTag].forEach(function(animalTag) {
          var normalizedTag = normalizeEartagForMatch_(animalTag);
          if (!normalizedTag) return;
          var datesForTag = saleDatesByAnimal[normalizedTag + '|' + shipmentKey] || {};
          Object.keys(datesForTag).forEach(function(date) { matchedSaleDates[date] = true; });
        });
        var matchedDates = Object.keys(matchedSaleDates);
        if (matchedDates.length === 1) {
          harvestDate = matchedDates[0];
        } else if (matchedDates.length > 1) {
          harvestDateAmbiguous = true;
          ambiguousHarvestByShipment[shipmentKey] = (ambiguousHarvestByShipment[shipmentKey] || 0) + 1;
        }
      }
      if (!arrivalDate) {
        missingArrivalByShipment[shipmentKey] = (missingArrivalByShipment[shipmentKey] || 0) + 1;
      }
      if (status === 'SOLD' && !harvestDate && !harvestDateAmbiguous) {
        missingHarvestByShipment[shipmentKey] = (missingHarvestByShipment[shipmentKey] || 0) + 1;
      }
      if (!animalsByShipment[shipmentKey]) animalsByShipment[shipmentKey] = [];
      animalsByShipment[shipmentKey].push({
        status: status,
        arrivalDate: arrivalDate,
        harvestDate: harvestDate
      });
    }

    var shipments = shipmentKeys.map(function(shipmentKey) {
      var shipmentData = shipmentsByName[shipmentKey];
      var dates = Object.keys(shipmentData.totals).sort();
      var penTotals = Object.create(null);
      dates.forEach(function(date) {
        Object.keys(shipmentData.totals[date]).forEach(function(pen) {
          penTotals[pen] = (penTotals[pen] || 0) + shipmentData.totals[date][pen];
        });
      });
      var missingArrivalCount = missingArrivalByShipment[shipmentKey] || 0;
      var missingHarvestCount = missingHarvestByShipment[shipmentKey] || 0;
      var ambiguousHarvestCount = ambiguousHarvestByShipment[shipmentKey] || 0;
      var populationAnimalCount = (animalsByShipment[shipmentKey] || []).length;
      var populationComplete = populationAnimalCount > 0 &&
        missingArrivalCount === 0 && missingHarvestCount === 0 && ambiguousHarvestCount === 0;
      var daily = dates.map(function(date) {
        var population = (animalsByShipment[shipmentKey] || []).filter(function(animal) {
          if (!animal.arrivalDate || animal.arrivalDate > date) return false;
          return animal.status === 'READY' || (animal.harvestDate && animal.harvestDate >= date);
        }).length;
        var totalSacks = Object.keys(shipmentData.totals[date]).reduce(function(total, pen) {
          return total + shipmentData.totals[date][pen];
        }, 0);
        totalSacks = Math.round(totalSacks * 100) / 100;
        var totalKg = Math.round(totalSacks * 30 * 100) / 100;
        return {
          date: date,
          population: population,
          totalSacks: totalSacks,
          totalKg: totalKg,
          kgPerHead: populationComplete && population > 0
            ? Math.round(totalKg / population * 100) / 100
            : null
        };
      });
      var pens = Object.keys(penTotals).sort().map(function(pen) {
        var totalSacks = Math.round(penTotals[pen] * 100) / 100;
        return {
          pen: pen,
          totalSacks: totalSacks,
          totalKg: Math.round(totalSacks * 30 * 100) / 100,
          daily: dates.map(function(date) {
            return Math.round((shipmentData.totals[date][pen] || 0) * 100) / 100;
          })
        };
      });
      var totalSacks = Math.round(shipmentData.totalSacks * 100) / 100;
      return {
        shipment: shipmentData.shipment,
        dates: dates,
        daily: daily,
        pens: pens,
        totalSacks: totalSacks,
        totalKg: Math.round(totalSacks * 30 * 100) / 100,
        populationComplete: populationComplete,
        populationAnimalCount: populationAnimalCount,
        missingArrivalCount: missingArrivalCount,
        missingHarvestCount: missingHarvestCount,
        ambiguousHarvestCount: ambiguousHarvestCount
      };
    });
    shipments.sort(function(a, b) {
      return a.shipment.localeCompare(b.shipment, 'id', { numeric: true });
    });

    return { success: true, shipments: shipments };
  } catch (error) {
    return { success: false, message: 'Gagal memuat grafik pakan per Shipment: ' + error.message };
  }
}

function getClrFeedingShipments_() {
  var config = FILE_CONFIG.master;
  var spreadsheet = SpreadsheetApp.openById(config.id);
  var sheet = config.sheetName
    ? spreadsheet.getSheetByName(config.sheetName)
    : spreadsheet.getSheets()[0];
  if (!sheet) throw new Error('Sheet Master Data tidak ditemukan.');

  var values = sheet.getDataRange().getDisplayValues();
  var headerIndex = detectHeaderIndex(values, 'master');
  if (headerIndex < 0 || !values[headerIndex]) throw new Error('Header Master Data tidak ditemukan.');
  var headers = values[headerIndex].map(function(value) { return normalizeCell(value).toLowerCase(); });
  var shipmentIndex = headers.indexOf('shipment');
  var penIndex = headers.indexOf('pen');
  var statusIndex = headers.indexOf('status');
  var tagIndex = headers.indexOf('eartag');
  var tag2Index = headers.indexOf('eartag 2');
  if (tag2Index < 0) {
    tag2Index = headers.findIndex(function(header) {
      return normalizeCell(header).toLowerCase().replace(/[^a-z0-9]/g, '') === 'eartag2';
    });
  }
  if (shipmentIndex < 0 || penIndex < 0 || statusIndex < 0 || (tagIndex < 0 && tag2Index < 0)) {
    throw new Error('Kolom Shipment, PEN, Status, atau Eartag tidak ditemukan di Master Data.');
  }

  var penShipments = {};
  var missingShipmentPens = {};
  for (var rowIndex = headerIndex + 1; rowIndex < values.length; rowIndex++) {
    var row = values[rowIndex] || [];
    if (normalizeCell(row[statusIndex]).toUpperCase() !== 'READY') continue;
    var hasTag = (tagIndex >= 0 && normalizeEartagForMatch_(row[tagIndex])) ||
      (tag2Index >= 0 && normalizeEartagForMatch_(row[tag2Index]));
    if (!hasTag) continue;
    var pen = normalizeCell(row[penIndex]).toUpperCase().replace(/\s+/g, '');
    if (!/^[A-D][1-4]$/.test(pen)) continue;
    var shipment = normalizeCell(row[shipmentIndex]);
    if (!shipment) {
      missingShipmentPens[pen] = true;
      continue;
    }
    if (!penShipments[pen]) penShipments[pen] = {};
    penShipments[pen][shipment] = true;
  }

  var result = {};
  'ABCD'.split('').forEach(function(letter) {
    for (var penNumber = 1; penNumber <= 4; penNumber++) {
      var pen = letter + penNumber;
      var shipmentNames = Object.keys(penShipments[pen] || {});
      if (missingShipmentPens[pen]) {
        result[pen] = { success: false, message: 'Ada ternak READY tanpa Shipment di PEN ' + pen + '. Lengkapi Shipment di Master.' };
      } else if (!shipmentNames.length) {
        result[pen] = { success: false, message: 'Tidak ditemukan Shipment untuk ternak READY di PEN ' + pen + '.' };
      } else if (shipmentNames.length > 1) {
        result[pen] = { success: false, message: 'PEN ' + pen + ' memiliki lebih dari satu Shipment READY.' };
      } else {
        result[pen] = { success: true, shipment: shipmentNames[0] };
      }
    }
  });
  return result;
}

function getClrShipmentForPen_(requestedPen) {
  var penMatch = normalizeCell(requestedPen).toUpperCase().match(/^([A-D])\s*([1-4])$/);
  if (!penMatch) throw new Error('PEN tidak valid untuk mengambil Shipment.');
  var pen = penMatch[1] + penMatch[2];
  var result = getClrFeedingShipments_()[pen];
  if (!result.success) throw new Error(result.message);
  return result.shipment;
}

function getClrFeedingShipments() {
  try {
    return { success: true, pens: getClrFeedingShipments_() };
  } catch (error) {
    return { success: false, message: error.message };
  }
}

function getClrShipmentForPen(pen) {
  try {
    return { success: true, pen: normalizeCell(pen).toUpperCase(), shipment: getClrShipmentForPen_(pen) };
  } catch (error) {
    return { success: false, message: error.message };
  }
}

var CLR_PEN_MOVEMENT_SHEET_NAME_ = 'Riwayat Mutasi PEN';
var CLR_PEN_MOVEMENT_HEADERS_ = [
  'Waktu Efektif',
  'PEN Asal',
  'PEN Tujuan',
  'Jumlah Baris Master',
  'Keterangan',
  'Dicatat Oleh',
  'Dicatat Pada',
  'Status'
];

function getClrPenMovementSheet_(spreadsheet, createIfMissing) {
  var sheet = spreadsheet.getSheetByName(CLR_PEN_MOVEMENT_SHEET_NAME_);
  if (!sheet && createIfMissing) sheet = spreadsheet.insertSheet(CLR_PEN_MOVEMENT_SHEET_NAME_);
  if (!sheet) return null;

  if (sheet.getLastRow() === 0) {
    sheet.getRange(1, 1, 1, CLR_PEN_MOVEMENT_HEADERS_.length).setValues([CLR_PEN_MOVEMENT_HEADERS_]);
    sheet.setFrozenRows(1);
  } else {
    var existingHeaders = sheet.getRange(1, 1, 1, CLR_PEN_MOVEMENT_HEADERS_.length).getDisplayValues()[0];
    for (var i = 0; i < CLR_PEN_MOVEMENT_HEADERS_.length; i++) {
      if (normalizeCell(existingHeaders[i]).toLowerCase() !== CLR_PEN_MOVEMENT_HEADERS_[i].toLowerCase()) {
        throw new Error('Struktur header sheet "' + CLR_PEN_MOVEMENT_SHEET_NAME_ + '" tidak sesuai.');
      }
    }
  }
  return sheet;
}

function getMasterPenMovementRows_(masterSheet, requestedPen) {
  var range = masterSheet.getDataRange();
  var values = range.getDisplayValues();
  var formulas = range.getFormulas();
  var rawValues = range.getValues();
  var headerIndex = detectHeaderIndex(values, 'master');
  if (headerIndex < 0 || !values[headerIndex]) throw new Error('Header Master Data tidak ditemukan.');
  var headers = values[headerIndex].map(function(value) { return normalizeCell(value).toLowerCase(); });
  var tagIndex = headers.indexOf('eartag');
  var tag2Index = headers.indexOf('eartag 2');
  if (tag2Index < 0) {
    tag2Index = headers.findIndex(function(header) {
      return normalizeCell(header).toLowerCase().replace(/[^a-z0-9]/g, '') === 'eartag2';
    });
  }
  var penIndex = headers.indexOf('pen');
  var statusIndex = headers.indexOf('status');
  if ((tagIndex < 0 && tag2Index < 0) || penIndex < 0 || statusIndex < 0) {
    throw new Error('Kolom Eartag, PEN, atau Status tidak ditemukan di Master.');
  }

  var sourcePen = normalizeCell(requestedPen).toUpperCase();
  var rows = [];
  for (var rowIndex = headerIndex + 1; rowIndex < values.length; rowIndex++) {
    var row = values[rowIndex] || [];
    var primary = tagIndex >= 0 ? row[tagIndex] : '';
    var secondary = tag2Index >= 0 ? row[tag2Index] : '';
    if (!normalizeEartagForMatch_(primary) && !normalizeEartagForMatch_(secondary)) continue;
    if (normalizeCell(row[penIndex]).toUpperCase() !== sourcePen) continue;
    if (normalizeCell(row[statusIndex]).toUpperCase() !== 'READY') continue;
    rows.push({
      rowNumber: range.getRow() + rowIndex,
      penColumn: range.getColumn() + penIndex,
      eartag: normalizeCell(primary) || normalizeCell(secondary),
      penFormula: (formulas[rowIndex] || [])[penIndex] || '',
      penValue: (rawValues[rowIndex] || [])[penIndex]
    });
  }
  return {
    rows: rows,
    penColumn: range.getColumn() + penIndex
  };
}

function parseLocalDateTime_(value) {
  var match = normalizeCell(value).match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/);
  if (!match) return null;
  var parts = match.slice(1).map(Number);
  var date = new Date(parts[0], parts[1] - 1, parts[2], parts[3], parts[4], 0, 0);
  if (date.getFullYear() !== parts[0] || date.getMonth() !== parts[1] - 1 ||
      date.getDate() !== parts[2] || date.getHours() !== parts[3] ||
      date.getMinutes() !== parts[4]) return null;
  return date;
}

function recordClrPenMovement(payload) {
  var lock = LockService.getScriptLock();
  var masterSheet = null;
  var masterSpreadsheet = null;
  var affectedRows = [];
  var movementSheet = null;
  var movementRowNumber = 0;
  var activityLogSheet = null;
  var activityLogRowNumber = 0;
  try {
    if (!payload || typeof payload !== 'object') {
      return { success: false, message: 'Data mutasi PEN tidak valid.' };
    }
    var fromPenMatch = normalizeCell(payload.fromPen).toUpperCase().match(/^([A-D])\s*([1-4])$/);
    var toPenMatch = normalizeCell(payload.toPen).toUpperCase().match(/^([A-D])\s*([1-4])$/);
    var effectiveAt = parseLocalDateTime_(payload.effectiveAt);
    var notes = normalizeCell(payload.notes);
    if (!fromPenMatch || !toPenMatch) {
      return { success: false, message: 'Pilih PEN asal dan PEN tujuan yang valid dari A1 sampai D4.' };
    }
    var fromPen = fromPenMatch[1] + fromPenMatch[2];
    var toPen = toPenMatch[1] + toPenMatch[2];
    if (fromPen === toPen) return { success: false, message: 'PEN tujuan harus berbeda dari PEN asal.' };
    if (!effectiveAt) return { success: false, message: 'Waktu efektif perpindahan tidak valid.' };
    if (effectiveAt.getTime() > Date.now() + 60000) {
      return { success: false, message: 'Waktu perpindahan tidak boleh berada di masa depan.' };
    }
    if (notes.length > 300) return { success: false, message: 'Keterangan maksimal 300 karakter.' };
    if (!lock.tryLock(10000)) {
      return { success: false, message: 'Sedang ada perubahan data lain. Coba kembali sebentar lagi.' };
    }

    var masterConfig = FILE_CONFIG.master;
    masterSpreadsheet = SpreadsheetApp.openById(masterConfig.id);
    masterSheet = masterConfig.sheetName
      ? masterSpreadsheet.getSheetByName(masterConfig.sheetName)
      : masterSpreadsheet.getSheets()[0];
    if (!masterSheet) throw new Error('Sheet Master Data tidak ditemukan.');
    var masterData = getMasterPenMovementRows_(masterSheet, fromPen);
    affectedRows = masterData.rows;
    if (!affectedRows.length) {
      return { success: false, message: 'Tidak ada ternak berstatus READY dengan Eartag di PEN ' + fromPen + ' pada Master. Tidak ada perubahan dilakukan.' };
    }
    var formulaRow = affectedRows.find(function(row) { return row.penFormula; });
    if (formulaRow) {
      return { success: false, message: 'PEN dikendalikan formula pada baris Master ' + formulaRow.rowNumber + '. Mutasi massal dihentikan agar tidak menimpa formula.' };
    }

    movementSheet = getClrPenMovementSheet_(masterSpreadsheet, true);
    var movementLastRow = movementSheet.getLastRow();
    var movementRows = movementLastRow > 1
      ? movementSheet.getRange(2, 1, movementLastRow - 1, CLR_PEN_MOVEMENT_HEADERS_.length).getValues()
      : [];
    var latestEffectiveTime = null;
    movementRows.forEach(function(row) {
      if (normalizeCell(row[1]).toUpperCase() !== fromPen &&
          normalizeCell(row[2]).toUpperCase() !== fromPen &&
          normalizeCell(row[1]).toUpperCase() !== toPen &&
          normalizeCell(row[2]).toUpperCase() !== toPen) return;
      if (normalizeCell(row[7]).toUpperCase() !== 'BERHASIL') return;
      var previousTime = row[0] instanceof Date ? row[0] : new Date(row[0]);
      if (!isNaN(previousTime.getTime()) &&
          (!latestEffectiveTime || previousTime.getTime() > latestEffectiveTime.getTime())) {
        latestEffectiveTime = previousTime;
      }
    });
    if (latestEffectiveTime && effectiveAt.getTime() <= latestEffectiveTime.getTime()) {
      return {
        success: false,
        message: 'Waktu mutasi harus setelah perpindahan terakhir (' +
          Utilities.formatDate(latestEffectiveTime, Session.getScriptTimeZone(), 'dd MMM yyyy HH:mm') +
          '). Periksa riwayat atau muat ulang data.'
      };
    }

    movementRowNumber = movementSheet.getLastRow() + 1;
    try {
      movementSheet.getRange(movementRowNumber, 1, 1, CLR_PEN_MOVEMENT_HEADERS_.length).setValues([[
        effectiveAt,
        fromPen,
        toPen,
        affectedRows.length,
        notes,
        getSalesActivityActor_(),
        new Date(),
        'DIPROSES'
      ]]);
      movementSheet.getRange(movementRowNumber, 1).setNumberFormat('dd mmm yyyy hh:mm');
      SpreadsheetApp.flush();
      masterSheet.getRangeList(affectedRows.map(function(row) {
        return columnToLetter_(row.penColumn) + row.rowNumber;
      }).join(', ')).setValue(toPen);
      SpreadsheetApp.flush();
      movementSheet.getRange(movementRowNumber, 8).setValue('BERHASIL');
      SpreadsheetApp.flush();
      var activityLog = appendSalesActivity_(masterSpreadsheet, {
        action: 'PEN_BERPINDAH',
        status: 'BERHASIL',
        eventId: Utilities.getUuid(),
        details: {
          effectiveAt: effectiveAt,
          fromPen: fromPen,
          toPen: toPen,
          movedCount: affectedRows.length,
          notes: notes,
          changes: affectedRows.map(function(row) {
            return { eartag: row.eartag, before: normalizeCell(row.penValue), after: toPen };
          })
        }
      });
      activityLogSheet = activityLog.sheet;
      activityLogRowNumber = activityLog.rowNumber;
      SpreadsheetApp.flush();
    } catch (writeError) {
      var rollbackErrors = [];
      affectedRows.forEach(function(row) {
        try {
          masterSheet.getRange(row.rowNumber, row.penColumn).setValue(row.penValue);
        } catch (rollbackError) {
          rollbackErrors.push('Baris Master ' + row.rowNumber + ' gagal dipulihkan: ' + rollbackError.message);
        }
      });
      if (affectedRows.length) SpreadsheetApp.flush();
      if (movementSheet.getLastRow() >= movementRowNumber) {
        try {
          movementSheet.getRange(movementRowNumber, 8).setValue('GAGAL: ' + writeError.message);
          SpreadsheetApp.flush();
        } catch (rollbackError) {
          rollbackErrors.push('Status log mutasi gagal diperbarui: ' + rollbackError.message);
        }
      }
      throw new Error(writeError.message +
        (rollbackErrors.length ? ' ' + rollbackErrors.join(' ') : ' Perubahan yang sempat ditulis sudah dipulihkan.'));
    }

    return {
      success: true,
      message: affectedRows.length + ' ternak READY dimutasi dari ' + fromPen + ' ke ' + toPen +
        '. Data berstatus selain READY tidak diubah; PEN di Master diperbarui.',
      fromPen: fromPen,
      toPen: toPen,
      movedCount: affectedRows.length
    };
  } catch (error) {
    if (activityLogSheet && activityLogRowNumber) {
      try {
        activityLogSheet.deleteRow(activityLogRowNumber);
        SpreadsheetApp.flush();
      } catch (auditRollbackError) {
        error.message += ' Log audit gagal dipulihkan: ' + auditRollbackError.message;
      }
    }
    return {
      success: false,
      message: 'Gagal mencatat mutasi PEN: ' + error.message
    };
  } finally {
    if (lock.hasLock()) lock.releaseLock();
  }
}

function getClrPenMovementHistory(requestedPen) {
  try {
    var penMatch = normalizeCell(requestedPen).toUpperCase().match(/^([A-D])\s*([1-4])$/);
    if (!penMatch) return { success: false, message: 'PEN tidak valid.' };
    var pen = penMatch[1] + penMatch[2];
    var masterConfig = FILE_CONFIG.master;
    var masterSpreadsheet = SpreadsheetApp.openById(masterConfig.id);
    var masterSheet = masterConfig.sheetName
      ? masterSpreadsheet.getSheetByName(masterConfig.sheetName)
      : masterSpreadsheet.getSheets()[0];
    if (!masterSheet) throw new Error('Sheet Master Data tidak ditemukan.');
    var masterData = getMasterPenMovementRows_(masterSheet, pen);
    var sheet = getClrPenMovementSheet_(masterSpreadsheet, false);
    if (!sheet || sheet.getLastRow() < 2) {
      return { success: true, currentCount: masterData.rows.length, entries: [] };
    }

    var values = sheet.getDataRange().getValues();
    var entries = [];
    for (var i = 1; i < values.length; i++) {
      var row = values[i] || [];
      if (normalizeCell(row[1]).toUpperCase() !== pen &&
          normalizeCell(row[2]).toUpperCase() !== pen) continue;
      if (normalizeCell(row[7]).toUpperCase() !== 'BERHASIL') continue;
      entries.push({
        timeMs: row[0] instanceof Date ? row[0].getTime() : new Date(row[0]).getTime(),
        effectiveAt: row[0] instanceof Date
          ? Utilities.formatDate(row[0], Session.getScriptTimeZone(), 'dd MMM yyyy HH:mm')
          : normalizeCell(row[0]),
        fromPen: normalizeCell(row[1]),
        toPen: normalizeCell(row[2]),
        movedCount: normalizeCell(row[3]),
        notes: normalizeCell(row[4])
      });
    }
    entries.sort(function(a, b) { return a.timeMs - b.timeMs; });
    return {
      success: true,
      currentCount: masterData.rows.length,
      entries: entries.slice(-10).reverse().map(function(entry) {
        return {
          effectiveAt: entry.effectiveAt,
          fromPen: entry.fromPen,
          toPen: entry.toPen,
          movedCount: entry.movedCount,
          notes: entry.notes
        };
      })
    };
  } catch (error) {
    return { success: false, message: 'Gagal memuat riwayat mutasi: ' + error.message };
  }
}

function recordClrSackFeeding(payload) {
  var response = recordClrSackFeedings({
    date: payload && payload.date,
    notes: payload && payload.notes,
    entries: payload ? [{ pen: payload.pen, sacks: payload.sacks }] : []
  });
  if (!response.success) return response;
  var entry = response.entries[0];
  return {
    success: true,
    message: 'Tercatat ' + entry.sacks + ' karung (' + entry.totalKg + ' kg) untuk PEN ' +
      entry.pen + ', Shipment ' + entry.shipment + '.',
    pen: entry.pen,
    shipment: entry.shipment,
    date: response.date,
    sacks: entry.sacks,
    totalKg: entry.totalKg
  };
}

function recordClrSackFeedings(payload) {
  var lock = LockService.getScriptLock();
  try {
    if (!payload || typeof payload !== 'object') {
      return { success: false, message: 'Data pemberian pakan tidak valid.' };
    }

    var historical = payload.historical === true;
    var dateText = normalizeCell(payload.date);
    if (!historical && !/^\d{4}-\d{2}-\d{2}$/.test(dateText)) {
      return { success: false, message: 'Tanggal pemberian wajib diisi dengan benar.' };
    }
    if (!Array.isArray(payload.entries) || !payload.entries.length ||
        payload.entries.length > (historical ? 100 : 16)) {
      return { success: false, message: historical
        ? 'Isi minimal satu baris histori (maksimal 100 baris sekali simpan).'
        : 'Isi jumlah karung untuk minimal satu PEN.' };
    }
    var entries = [];
    var seenEntries = {};
    for (var entryIndex = 0; entryIndex < payload.entries.length; entryIndex++) {
      var sourceEntry = payload.entries[entryIndex];
      var entryDateText = historical ? normalizeCell(sourceEntry && sourceEntry.date) : dateText;
      var dateMatch = entryDateText.match(/^(\d{4})-(\d{2})-(\d{2})$/);
      if (!dateMatch) {
        return { success: false, message: 'Tanggal pada baris ' + (entryIndex + 1) + ' harus berformat YYYY-MM-DD.' };
      }
      var year = Number(dateMatch[1]);
      var month = Number(dateMatch[2]);
      var day = Number(dateMatch[3]);
      var feedingDate = new Date(year, month - 1, day);
      if (feedingDate.getFullYear() !== year || feedingDate.getMonth() !== month - 1 ||
          feedingDate.getDate() !== day || feedingDate.getTime() > new Date().setHours(23, 59, 59, 999)) {
        return { success: false, message: 'Tanggal pada baris ' + (entryIndex + 1) + ' tidak valid atau berada di masa depan.' };
      }
      var penMatch = normalizeCell(sourceEntry && sourceEntry.pen).toUpperCase().match(/^([A-D])\s*([1-4])$/);
      if (!penMatch) return { success: false, message: 'PEN pada baris ' + (entryIndex + 1) + ' tidak valid.' };
      var pen = penMatch[1] + penMatch[2];
      var entryDateKey = Utilities.formatDate(feedingDate, Session.getScriptTimeZone(), 'yyyy-MM-dd');
      var duplicateKey = entryDateKey + '|' + pen;
      if (seenEntries[duplicateKey]) {
        return { success: false, message: 'PEN ' + pen + ' tercantum lebih dari sekali pada tanggal ' + entryDateKey + '.' };
      }
      seenEntries[duplicateKey] = true;
      var sacksText = normalizeCell(sourceEntry.sacks).replace(',', '.');
      var sacks = Number(sacksText);
      if (!/^\d+(?:\.\d{1,2})?$/.test(sacksText) || !isFinite(sacks) || sacks <= 0 || sacks > 10000) {
        return { success: false, message: 'Jumlah karung untuk PEN ' + pen + ' harus lebih dari 0 sampai 10.000 (maksimal 2 angka desimal).' };
      }
      var entry = { pen: pen, sacks: sacks, date: feedingDate, dateKey: entryDateKey };
      if (historical) {
        entry.shipment = normalizeCell(sourceEntry.shipment);
        if (!entry.shipment || entry.shipment.length > 60) {
          return { success: false, message: 'Shipment pada baris ' + (entryIndex + 1) + ' wajib diisi (maksimal 60 karakter).' };
        }
      }
      entries.push(entry);
    }

    var notes = normalizeCell(payload.notes);
    if (notes.length > 300) {
      return { success: false, message: 'Keterangan maksimal 300 karakter.' };
    }
    if (!lock.tryLock(10000)) {
      return { success: false, message: 'Sedang ada pencatatan lain. Coba kembali sebentar lagi.' };
    }

    if (!historical) {
      var shipmentsByPen = getClrFeedingShipments_();
      entries.forEach(function(entry) {
        var shipmentResult = shipmentsByPen[entry.pen];
        if (!shipmentResult || !shipmentResult.success) {
          throw new Error(shipmentResult ? shipmentResult.message : 'Shipment PEN ' + entry.pen + ' tidak dapat ditentukan.');
        }
        entry.shipment = shipmentResult.shipment;
      });
    }

    var spreadsheet = SpreadsheetApp.openById(FILE_CONFIG.clr.id);
    var sheetName = 'Log Pemberian Karung';
    var sheet = spreadsheet.getSheetByName(sheetName);
    if (!sheet) sheet = spreadsheet.insertSheet(sheetName);

    var headers = [
      'Tanggal',
      'PEN',
      'Jumlah Karung',
      'Berat per Karung (kg)',
      'Total Pakan (kg)',
      'Keterangan',
      'Dicatat Pada',
      'Shipment'
    ];
    var lastRow = sheet.getLastRow();
    if (sheet.getMaxColumns() < headers.length) {
      sheet.insertColumnsAfter(sheet.getMaxColumns(), headers.length - sheet.getMaxColumns());
    }
    if (lastRow === 0) {
      sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
      sheet.setFrozenRows(1);
      lastRow = 1;
    } else {
      var existingHeaders = sheet.getRange(1, 1, 1, headers.length - 1).getDisplayValues()[0];
      for (var headerIndex = 0; headerIndex < headers.length - 1; headerIndex++) {
        if (normalizeCell(existingHeaders[headerIndex]).toLowerCase() !== headers[headerIndex].toLowerCase()) {
          return { success: false, message: 'Struktur header sheet "' + sheetName + '" tidak sesuai.' };
        }
      }
      var shipmentHeader = normalizeCell(sheet.getRange(1, headers.length).getDisplayValues()[0][0]);
      if (!shipmentHeader) {
        sheet.getRange(1, headers.length).setValue(headers[headers.length - 1]);
      } else if (shipmentHeader.toLowerCase() !== headers[headers.length - 1].toLowerCase()) {
        return { success: false, message: 'Kolom setelah Dicatat Pada pada sheet "' + sheetName + '" sudah digunakan.' };
      }

      var existingEntries = lastRow > 1
        ? sheet.getRange(2, 1, lastRow - 1, 2).getValues()
        : [];
      var duplicates = entries.filter(function(entry) {
        return existingEntries.some(function(row) {
          var existingDateKey = row[0] instanceof Date && !isNaN(row[0].getTime())
            ? Utilities.formatDate(row[0], Session.getScriptTimeZone(), 'yyyy-MM-dd')
            : (formatImportedArrivalDate_(row[0]) || normalizeCell(row[0]));
          return existingDateKey === entry.dateKey && normalizeCell(row[1]).toUpperCase() === entry.pen;
        });
      });
      if (duplicates.length) {
        return {
          success: false,
          message: 'Sudah ada catatan untuk ' +
            duplicates.map(function(entry) { return entry.pen + ' tanggal ' + entry.dateKey; }).join(', ') +
            '. Tidak ada data baru yang disimpan.'
        };
      }
    }

    var recordedAt = new Date();
    var rows = entries.map(function(entry) {
      entry.totalKg = Math.round(entry.sacks * 30 * 100) / 100;
      return [entry.dateKey, entry.pen, entry.sacks, 30, entry.totalKg, notes, recordedAt, entry.shipment];
    });
    var firstRow = sheet.getLastRow() + 1;
    sheet.getRange(firstRow, 1, rows.length, headers.length).setValues(rows);
    sheet.getRange(firstRow, 1, rows.length, 1).setNumberFormat('@');
    SpreadsheetApp.flush();
    var totalKg = entries.reduce(function(total, entry) { return total + entry.totalKg; }, 0);
    var dates = entries.map(function(entry) { return entry.dateKey; }).filter(function(date, index, list) {
      return list.indexOf(date) === index;
    }).sort();
    return {
      success: true,
      message: 'Tercatat pakan untuk ' + entries.length + ' PEN: ' +
        entries.map(function(entry) { return entry.pen + ' (' + entry.sacks + ' karung, ' + entry.shipment + ')'; }).join(', ') +
        '. Total ' + totalKg + ' kg.',
      date: dates.length === 1 ? dates[0] : '',
      dates: dates,
      totalSacks: Math.round(entries.reduce(function(total, entry) { return total + entry.sacks; }, 0) * 100) / 100,
      totalKg: totalKg,
      entries: entries
    };
  } catch (error) {
    return { success: false, message: 'Gagal mencatat pemberian karung: ' + error.message };
  } finally {
    if (lock.hasLock()) lock.releaseLock();
  }
}

function formatSalesDate(value, fieldName) {
  var text = normalizeCell(value);
  if (!text) return '';

  var match = text.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) {
    throw new Error(fieldName + ' harus berupa tanggal yang valid.');
  }

  var year = Number(match[1]);
  var month = Number(match[2]);
  var day = Number(match[3]);
  var date = new Date(year, month - 1, day);
  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) {
    throw new Error(fieldName + ' tidak valid.');
  }

  if (fieldName === 'Tanggal datang') {
    return Utilities.formatDate(date, Session.getScriptTimeZone(), 'yyyy-MM-dd');
  }

  var months = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  return day + '-' + months[month - 1];
}

function parseIsoDate_(value) {
  var match = normalizeCell(value).match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return null;
  var year = Number(match[1]);
  var month = Number(match[2]);
  var day = Number(match[3]);
  var date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) {
    return null;
  }
  return date;
}

function calculateSalesMetrics_(harvestDate, arrivalDate, initialWeight, harvestWeight) {
  var arrival = parseIsoDate_(arrivalDate);
  var harvest = parseIsoDate_(harvestDate);
  if (!arrival || !harvest) return { dof: '', adg: '' };

  var dof = Math.round((harvest.getTime() - arrival.getTime()) / 86400000);
  if (dof < 0) throw new Error('Tanggal Datang tidak boleh setelah Tanggal Panen.');

  var startingWeight = parseLocaleNumber_(initialWeight);
  var endingWeight = parseLocaleNumber_(harvestWeight);
  var adg = dof > 0 && isFinite(startingWeight) && isFinite(endingWeight)
    ? (endingWeight - startingWeight) / dof
    : '';
  return { dof: dof, adg: adg };
}

function formatImportedArrivalDate_(value) {
  if (value instanceof Date && !isNaN(value.getTime())) {
    return Utilities.formatDate(value, Session.getScriptTimeZone(), 'yyyy-MM-dd');
  }

  var text = normalizeCell(value);
  var match = text.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (!match) match = text.match(/^(\d{1,2})[\/-](\d{1,2})[\/-](\d{4})$/);
  if (!match) match = text.match(/^(\d{1,2})[\s-]+([A-Za-z]+)[\s-]+(\d{2,4})$/);
  if (!match) match = text.match(/^(\d{1,2})[\s-]+([A-Za-z]+)$/);  // '5-Des' tanpa tahun -> asumsi tahun berjalan
  if (!match) return '';

  var year;
  var month;
  var day;
  if (match[2].length > 2) {
    var monthNames = {
      jan: 1, januari: 1, january: 1,
      feb: 2, februari: 2, february: 2,
      mar: 3, maret: 3, march: 3,
      apr: 4, april: 4,
      mei: 5, may: 5,
      jun: 6, juni: 6, june: 6,
      jul: 7, juli: 7, july: 7,
      agu: 8, ags: 8, agustus: 8, aug: 8, august: 8,
      sep: 9, september: 9,
      okt: 10, oktober: 10, oct: 10, october: 10,
      nov: 11, november: 11,
      des: 12, desember: 12, dec: 12, december: 12
    };
    day = Number(match[1]);
    month = monthNames[match[2].toLowerCase()];
    year = Number(match[3]);
    if (year < 100) year += year < 50 ? 2000 : 1900;
  } else if (match[1].length === 4) {
    year = Number(match[1]);
    month = Number(match[2]);
    day = Number(match[3]);
  } else {
    day = Number(match[1]);
    month = Number(match[2]);
    year = Number(match[3]);
  }
  if (year === undefined || !isFinite(year)) year = new Date().getFullYear();
  var date = new Date(year, month - 1, day);
  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) return '';
  return Utilities.formatDate(date, Session.getScriptTimeZone(), 'yyyy-MM-dd');
}

function getImportedArrivalDate_(spreadsheet, eartag, shipment) {
  var importSheet = spreadsheet.getSheetByName('data penjualan_import');
  if (!importSheet) throw new Error('Sheet "data penjualan_import" tidak ditemukan.');

  var values = importSheet.getDataRange().getValues();
  var headerIndex = -1;
  var headers = [];
  for (var rowIndex = 0; rowIndex < Math.min(values.length, 40); rowIndex++) {
    var candidate = (values[rowIndex] || []).map(function(value) {
      return normalizeCell(value).toLowerCase().replace(/[^a-z0-9]/g, '');
    });
    if (candidate.indexOf('shipment') >= 0 && candidate.indexOf('eartag') >= 0) {
      headerIndex = rowIndex;
      headers = candidate;
      break;
    }
  }
  if (headerIndex < 0) throw new Error('Header Shipment dan Eartag tidak ditemukan pada sheet data penjualan_import.');

  var shipmentIndex = headers.indexOf('shipment');
  var eartagIndex = headers.indexOf('eartag');
  var arrivalDateIndex = -1;
  ['tanggaldatang', 'tgldatang', 'tanggalmasuk', 'tglmasuk', 'tanggalkedatangan',
    'tglkedatangan', 'tanggalterima', 'tglterima', 'tanggalpenerimaan',
    'tglpenerimaan', 'arrivaldate', 'datearrival', 'datein'].some(function(name) {
    arrivalDateIndex = headers.indexOf(name);
    return arrivalDateIndex >= 0;
  });
  if (arrivalDateIndex < 0) {
    arrivalDateIndex = headers.findIndex(function(header) {
      return /datang|masuk|tiba|kedatangan|terima|penerimaan|arrival|datein/.test(header);
    });
  }
  if (arrivalDateIndex < 0) {
    arrivalDateIndex = headers.findIndex(function(header) {
      return /^(tgl|tanggal|date)$/.test(header);
    });
  }
  if (arrivalDateIndex < 0) return '';

  var normalizedTag = normalizeEartagForMatch_(eartag);
  var normalizedShipment = normalizeCell(shipment).toLowerCase();
  for (var dataIndex = headerIndex + 1; dataIndex < values.length; dataIndex++) {
    var row = values[dataIndex] || [];
    if (normalizeEartagForMatch_(row[eartagIndex]) !== normalizedTag) continue;
    if (normalizedShipment && normalizeCell(row[shipmentIndex]).toLowerCase() !== normalizedShipment) continue;
    var arrivalDate = formatImportedArrivalDate_(row[arrivalDateIndex]);
    if (arrivalDate) return arrivalDate;
  }
  return '';
}

function getMasterEartagMatches_(eartag) {
  var config = FILE_CONFIG.master;
  var spreadsheet = SpreadsheetApp.openById(config.id);
  var sheet = config.sheetName
    ? spreadsheet.getSheetByName(config.sheetName)
    : spreadsheet.getSheets()[0];
  if (!sheet) throw new Error('Sheet Master Data tidak ditemukan.');

  var values = sheet.getDataRange().getDisplayValues();
  var rawValues = sheet.getDataRange().getValues();
  var headerIndex = detectHeaderIndex(values, 'master');
  if (headerIndex < 0 || !values[headerIndex]) {
    throw new Error('Header Eartag pada Master Data tidak ditemukan.');
  }

  var headers = values[headerIndex].map(function(header) {
    return normalizeCell(header).toLowerCase();
  });
  var eartagIndex = headers.indexOf('eartag');
  var secondaryTagIndex = headers.indexOf('eartag 2');
  if (secondaryTagIndex < 0) {
    secondaryTagIndex = headers.findIndex(function(header) {
      return normalizeCell(header).toLowerCase().replace(/[^a-z0-9]/g, '') === 'eartag2';
    });
  }
  var shipmentIndex = headers.indexOf('shipment');
  var penIndex = headers.indexOf('pen');
  var statusIndex = headers.indexOf('status');
  var sexIndex = headers.indexOf('sex');
  var initialWeightIndex = headers.indexOf('bobot awal');
  var arrivalDateIndex = -1;
  ['tanggal datang', 'tgl datang', 'tanggal masuk', 'tgl masuk', 'tanggal kedatangan',
    'tgl kedatangan', 'arrival date', 'date in'].some(function(name) {
    arrivalDateIndex = headers.indexOf(name);
    return arrivalDateIndex >= 0;
  });
  if (arrivalDateIndex < 0) {
    arrivalDateIndex = headers.findIndex(function(header) {
      return /datang|masuk|kedatangan|arrival|datein/.test(header.replace(/[^a-z0-9]/g, ''));
    });
  }
  var searchTag = normalizeEartagForMatch_(eartag);
  var matches = [];

  for (var rowIndex = headerIndex + 1; rowIndex < values.length; rowIndex++) {
    var row = values[rowIndex] || [];
    var primaryTag = eartagIndex >= 0 ? normalizeCell(row[eartagIndex]) : '';
    var secondaryTag = secondaryTagIndex >= 0 ? normalizeCell(row[secondaryTagIndex]) : '';
    if (normalizeEartagForMatch_(primaryTag) !== searchTag &&
        normalizeEartagForMatch_(secondaryTag) !== searchTag) continue;

    var arrivalDate = arrivalDateIndex >= 0
      ? formatImportedArrivalDate_((rawValues[rowIndex] || [])[arrivalDateIndex] || row[arrivalDateIndex])
      : '';
    if (!arrivalDate) {
      arrivalDate = getImportedArrivalDate_(spreadsheet, primaryTag || secondaryTag, shipmentIndex >= 0 ? row[shipmentIndex] : '');
    }

    matches.push({
      rowNumber: rowIndex + 1,
      eartag: primaryTag || secondaryTag,
      matchedEartag: searchTag,
      shipment: shipmentIndex >= 0 ? normalizeCell(row[shipmentIndex]) : '',
      pen: penIndex >= 0 ? normalizeCell(row[penIndex]) : '',
      status: statusIndex >= 0 ? normalizeCell(row[statusIndex]) : '',
      sex: sexIndex >= 0 ? normalizeCell(row[sexIndex]) : '',
      initialWeight: initialWeightIndex >= 0 ? normalizeCell(row[initialWeightIndex]) : '',
      arrivalDate: arrivalDate
    });
  }

  return matches;
}

function redactMasterEartagMatches_(matches, visitorMode) {
  return matches.map(function(match) {
    var result = {
      rowNumber: match.rowNumber,
      eartag: match.eartag,
      matchedEartag: match.matchedEartag,
      shipment: match.shipment,
      pen: match.pen,
      status: match.status,
      sex: match.sex,
      arrivalDate: match.arrivalDate
    };
    if (visitorMode !== true) result.initialWeight = match.initialWeight;
    return result;
  });
}

function setupMasterHarvestWeightLookup() {
  var config = FILE_CONFIG.master;
  var spreadsheet = SpreadsheetApp.openById(config.id);
  var masterSheet = config.sheetName
    ? spreadsheet.getSheetByName(config.sheetName)
    : spreadsheet.getSheets()[0];
  if (!masterSheet) throw new Error('Sheet Master Data tidak ditemukan.');

  var importSheet = spreadsheet.getSheetByName('data penjualan_import');
  if (!importSheet) throw new Error('Sheet "data penjualan_import" tidak ditemukan.');

  var masterValues = masterSheet.getDataRange().getDisplayValues();
  var masterHeaderIndex = detectHeaderIndex(masterValues, 'master');
  if (masterHeaderIndex < 0 || !masterValues[masterHeaderIndex]) {
    throw new Error('Header Master Data tidak ditemukan.');
  }
  var masterHeaders = masterValues[masterHeaderIndex].map(function(header) {
    return normalizeCell(header).toLowerCase();
  });
  if (masterHeaders[5] !== 'shipment' ||
      masterHeaders[9] !== 'eartag' ||
      masterHeaders[10] !== 'eartag 2' ||
      masterHeaders[14] !== 'bobot panen') {
    throw new Error('Kolom Master Data harus berisi Shipment di F, Eartag di J, Eartag 2 di K, dan Bobot Panen di O.');
  }

  var importValues = importSheet.getDataRange().getDisplayValues();
  var importHeaderIndex = -1;
  for (var rowIndex = 0; rowIndex < Math.min(importValues.length, 40); rowIndex++) {
    var importRow = importValues[rowIndex] || [];
    if (normalizeCell(importRow[6]).toLowerCase() === 'shipment' &&
        normalizeCell(importRow[7]).toLowerCase() === 'eartag' &&
        normalizeCell(importRow[9]).toLowerCase() === 'bobot panen') {
      importHeaderIndex = rowIndex;
      break;
    }
  }
  if (importHeaderIndex < 0) {
    throw new Error('Header Shipment (G), Eartag (H), dan Bobot Panen (J) tidak ditemukan pada sheet data penjualan_import.');
  }

  var firstDataRow = masterHeaderIndex + 2;
  var lastDataRow = masterSheet.getLastRow();
  if (firstDataRow > lastDataRow) {
    throw new Error('Baris data Master Data tidak tersedia.');
  }

  var importFirstRow = importHeaderIndex + 2;
  var importLastRow = importSheet.getLastRow();
  var importSheetName = "'" + importSheet.getName().replace(/'/g, "''") + "'";
  var separator = spreadsheet.getSpreadsheetLocale().toLowerCase().indexOf('id') === 0 ? ';' : ',';
  var importEartags = importSheetName + '!$H$' + importFirstRow + ':$H$' + importLastRow;
  var importShipments = importSheetName + '!$G$' + importFirstRow + ':$G$' + importLastRow;
  var importWeights = importSheetName + '!$J$' + importFirstRow + ':$J$' + importLastRow;
  var formulas = [];

  for (var masterRow = firstDataRow; masterRow <= lastDataRow; masterRow++) {
    var primaryLookup = 'INDEX(FILTER(' + importWeights + separator + importEartags +
      '=$J' + masterRow + separator + importShipments + '=$F' + masterRow + ')' + separator + '1)';
    var secondaryLookup = 'INDEX(FILTER(' + importWeights + separator + importEartags +
      '=$K' + masterRow + separator + importShipments + '=$F' + masterRow + ')' + separator + '1)';
    formulas.push(['=IF(AND($J' + masterRow + '=""' + separator +
      '$K' + masterRow + '="")' + separator + '""' + separator + 'IFERROR(' +
      primaryLookup + separator + 'IFERROR(' + secondaryLookup + separator + '"" )))']);
  }

  masterSheet.getRange(firstDataRow, 15, formulas.length, 1).clearContent();
  masterSheet.getRange(firstDataRow, 15, formulas.length, 1).setFormulas(formulas);
  SpreadsheetApp.flush();
  return {
    success: true,
    message: 'Lookup Bobot Panen berhasil dipasang pada kolom O.',
    firstDataRow: firstDataRow,
    lastDataRow: lastDataRow
  };
}

function findMasterEartag(eartag, visitorMode) {
  try {
    var searchTag = normalizeCell(eartag);
    if (!searchTag || searchTag.length > 40) {
      return { success: false, message: 'Eartag tidak valid.' };
    }
    var matches = redactMasterEartagMatches_(getMasterEartagMatches_(searchTag), visitorMode);
    return { success: true, matches: matches };
  } catch (error) {
    return { success: false, message: 'Gagal memeriksa Master Data: ' + error.message };
  }
}

function appendSalesRow(payload) {
  var lock = LockService.getScriptLock();
  var salesSheet = null;
  var salesSpreadsheet = null;
  var newRowNumber = 0;
  var salesRowInserted = false;
  var activityLogSheet = null;
  var activityLogRowNumber = 0;
  var masterSheet = null;
  var masterRowNumber = 0;
  var masterSnapshot = null;
  var masterStatusRange = null;
  var masterHarvestDateRange = null;
  var masterMetricsRange = null;
  var previousMasterStatusFormula = '';
  var previousMasterStatusValue = '';
  var previousMasterHarvestDateFormula = '';
  var previousMasterHarvestDateValue = '';
  var previousMasterMetricsFormulas = null;
  var previousMasterMetricsValues = null;
  var masterDataChanged = false;
  try {
    if (!payload || typeof payload !== 'object') {
      return { success: false, message: 'Data penjualan tidak valid.' };
    }

    var harvestDateIso = normalizeCell(payload.harvestDate);
    var harvestDate = formatSalesDate(harvestDateIso, 'Tanggal panen');
    var harvestDateParts = harvestDateIso.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (!harvestDateParts) {
      return { success: false, message: 'Tanggal panen wajib diisi.' };
    }
    var harvestDateValue = new Date(
      Number(harvestDateParts[1]),
      Number(harvestDateParts[2]) - 1,
      Number(harvestDateParts[3])
    );
    var rit = normalizeCell(payload.rit);
    if (!/^[1-5]$/.test(rit)) {
      return { success: false, message: 'Pilih Rit 1 sampai Rit 5.' };
    }
    var deliveryNote = 'SJ-SB-' + normalizeCell(payload.harvestDate).replace(/-/g, '') + '-' + ('0' + rit).slice(-2);
    var eartag = normalizeCell(payload.eartag);
    var harvestWeight = normalizeCell(payload.harvestWeight);
    if (!eartag || eartag.length > 40) {
      return { success: false, message: 'Eartag wajib diisi (maksimal 40 karakter).' };
    }
    var isCustomEartag = payload.customEartag === true ||
      normalizeCell(payload.customEartag).toLowerCase() === 'true';
    if (!harvestWeight || !isFinite(Number(harvestWeight)) || Number(harvestWeight) < 0) {
      return { success: false, message: 'Bobot panen wajib berupa angka nol atau lebih.' };
    }
    var destination = normalizeCell(payload.destination);
    var salesCode = normalizeCell(payload.code);
    if (destination.length > 80 || salesCode.length > 40) {
      return { success: false, message: 'Tujuan maksimal 80 karakter dan Kode maksimal 40 karakter.' };
    }

    var optionalNumbers = ['initialWeight'];
    for (var i = 0; i < optionalNumbers.length; i++) {
      var value = normalizeCell(payload[optionalNumbers[i]]);
      if (value && (!isFinite(Number(value)) || Number(value) < 0)) {
        return { success: false, message: 'Bobot awal harus berupa angka nol atau lebih.' };
      }
    }

    if (!lock.tryLock(10000)) {
      return { success: false, message: 'Sedang ada transaksi lain. Coba simpan kembali sebentar lagi.' };
    }

    var masterMatches = getMasterEartagMatches_(eartag);
    var selectedMasterMatch = null;
    var requestedMasterRow = normalizeCell(payload.masterRowNumber);
    if (isCustomEartag && masterMatches.length) {
      return {
        success: false,
        message: 'Eartag ditemukan di Master. Matikan opsi Eartag custom dan pilih data Master agar status ternak diperbarui dengan benar.'
      };
    }
    if (masterMatches.length > 1 && !requestedMasterRow) {
      return {
        success: false,
        choiceRequired: true,
        message: 'Eartag ditemukan lebih dari sekali di Master. Pilih shipment/PEN yang sesuai.',
        matches: redactMasterEartagMatches_(masterMatches, payload.visitorMode)
      };
    }
    if (requestedMasterRow) {
      selectedMasterMatch = masterMatches.find(function(match) {
        return String(match.rowNumber) === requestedMasterRow;
      });
      if (!selectedMasterMatch) {
        return { success: false, message: 'Pilihan Eartag/Shipment tidak cocok dengan data Master terbaru. Periksa kembali Eartag.' };
      }
    } else if (masterMatches.length === 1) {
      selectedMasterMatch = masterMatches[0];
    }
    if (selectedMasterMatch) {
      payload.pen = selectedMasterMatch.pen || payload.pen;
      payload.shipment = selectedMasterMatch.shipment || payload.shipment;
      payload.sex = selectedMasterMatch.sex || payload.sex;
      payload.initialWeight = selectedMasterMatch.initialWeight || payload.initialWeight;
      payload.arrivalDate = selectedMasterMatch.arrivalDate || payload.arrivalDate;
    }
    var arrivalDate = normalizeCell(payload.arrivalDate);
    if (arrivalDate) {
      arrivalDate = formatSalesDate(arrivalDate, 'Tanggal datang');
    }
    var salesMetrics = calculateSalesMetrics_(
      harvestDateIso,
      arrivalDate,
      payload.initialWeight,
      harvestWeight
    );

    var config = FILE_CONFIG.penjualan;
    salesSpreadsheet = SpreadsheetApp.openById(config.id);
    salesSheet = salesSpreadsheet.getSheetByName(config.sheetName);
    if (!salesSheet) {
      return { success: false, message: 'Sheet "' + config.sheetName + '" tidak ditemukan.' };
    }

    ensureSalesCodeColumn_(salesSheet);
    var values = salesSheet.getDataRange().getDisplayValues();
    var headerIndex = detectHeaderIndex(values, 'penjualan');
    if (headerIndex < 0 || !values[headerIndex]) {
      return { success: false, message: 'Header tabel Penjualan tidak ditemukan.' };
    }

    var headers = values[headerIndex];
    var normalizedHeaders = headers.map(function(header) {
      return normalizeCell(header).toLowerCase();
    });
    var columnIndex = function(name) {
      return normalizedHeaders.indexOf(name.toLowerCase());
    };
    var requiredColumns = ['no', 'nomer surat jalan', 'rit', 'tanggal panen', 'eartag', 'bobot panen'];
    for (var column = 0; column < requiredColumns.length; column++) {
      if (columnIndex(requiredColumns[column]) < 0) {
        return { success: false, message: 'Kolom "' + requiredColumns[column] + '" tidak ditemukan di sheet Penjualan.' };
      }
    }

    var tagIndex = columnIndex('eartag');
    var salesDeliveryNoteCol = columnIndex('nomer surat jalan');
    for (var duplicateIndex = headerIndex + 1; duplicateIndex < values.length; duplicateIndex++) {
      var duplicateRow = values[duplicateIndex] || [];
      if (salesDeliveryNoteCol >= 0 &&
          normalizeCell(duplicateRow[salesDeliveryNoteCol]) === deliveryNote &&
          normalizeEartagForMatch_(duplicateRow[tagIndex]) === normalizeEartagForMatch_(eartag)) {
        return {
          success: false,
          message: 'Sudah ada baris Penjualan untuk Eartag ' + eartag + ' pada ' + deliveryNote +
            '. Periksa data sebelum menyimpan ulang.'
        };
      }
    }
    var numberIndex = columnIndex('no');
    var lastDataRow = headerIndex + 1;
    var maxRecordNumber = 0;
    for (var rowIndex = headerIndex + 1; rowIndex < values.length; rowIndex++) {
      var row = values[rowIndex] || [];
      if (normalizeCell(row[tagIndex])) {
        lastDataRow = rowIndex + 1;
        var recordNumber = Number(normalizeCell(row[numberIndex]));
        if (isFinite(recordNumber)) maxRecordNumber = Math.max(maxRecordNumber, recordNumber);
      }
    }

    var newRow = headers.map(function() { return ''; });
    var setValue = function(header, value) {
      var index = columnIndex(header);
      if (index >= 0) newRow[index] = value;
    };
    setValue('No', maxRecordNumber + 1);
    setValue('Nomer Surat Jalan', deliveryNote);
    setValue('Rit', Number(rit));
    setValue('Tanggal Panen', harvestDate);
    setValue('Pen', normalizeCell(payload.pen));
    setValue('Shipment', normalizeCell(payload.shipment));
    setValue('Eartag', eartag);
    setValue('Sex', normalizeCell(payload.sex));
    setValue('Bobot Panen', Number(harvestWeight));
    setValue('Tujuan', destination);
    setValue('Kode', salesCode);
    setValue('Keterangan', normalizeCell(payload.notes));
    if (normalizeCell(payload.initialWeight)) {
      setValue('Bobot Awal', Number(payload.initialWeight));
    }
    if (arrivalDate) {
      setValue('Tanggal Datang', arrivalDate);
    }
    setValue('DoF', salesMetrics.dof);
    setValue('ADG', salesMetrics.adg);

    if (selectedMasterMatch) {
      var masterConfig = FILE_CONFIG.master;
      var masterSpreadsheet = SpreadsheetApp.openById(masterConfig.id);
      masterSheet = masterConfig.sheetName
        ? masterSpreadsheet.getSheetByName(masterConfig.sheetName)
        : masterSpreadsheet.getSheets()[0];
      if (!masterSheet) throw new Error('Sheet Master Data tidak ditemukan.');

      var masterValues = masterSheet.getDataRange().getDisplayValues();
      var masterHeaderIndex = detectHeaderIndex(masterValues, 'master');
      if (masterHeaderIndex < 0 || !masterValues[masterHeaderIndex]) {
        throw new Error('Header Master Data tidak ditemukan.');
      }
      var masterHeaders = masterValues[masterHeaderIndex].map(function(header) {
        return normalizeCell(header).toLowerCase();
      });
      var masterStatusIndex = masterHeaders.indexOf('status');
      var masterTagIndex = masterHeaders.indexOf('eartag');
      var masterTag2Index = masterHeaders.indexOf('eartag 2');
      var masterShipmentIndex = masterHeaders.indexOf('shipment');
      if (masterStatusIndex < 0 || (masterTagIndex < 0 && masterTag2Index < 0) ||
          masterShipmentIndex < 0 || masterHeaders[3] !== 'tanggal panen' ||
          masterHeaders[14] !== 'bobot panen' || masterHeaders[15] !== 'adg') {
        throw new Error('Pastikan kolom Tanggal Panen di D, Status, Eartag, Shipment, Bobot Panen di O, dan ADG di P tersedia di Master.');
      }

      masterRowNumber = selectedMasterMatch.rowNumber;
      var currentMasterRow = masterValues[masterRowNumber - 1] || [];
      var currentPrimaryTag = masterTagIndex >= 0 ? currentMasterRow[masterTagIndex] : '';
      var currentSecondaryTag = masterTag2Index >= 0 ? currentMasterRow[masterTag2Index] : '';
      var normalizedSalesTag = normalizeEartagForMatch_(eartag);
      if (normalizeEartagForMatch_(currentPrimaryTag) !== normalizedSalesTag &&
          normalizeEartagForMatch_(currentSecondaryTag) !== normalizedSalesTag) {
        throw new Error('Baris Eartag di Master berubah. Muat ulang data, lalu coba simpan kembali.');
      }
      var currentMasterStatus = normalizeCell(currentMasterRow[masterStatusIndex]).toUpperCase();
      if (currentMasterStatus === 'SOLD') {
        throw new Error('Ternak dengan Eartag ' + eartag + ' sudah berstatus SOLD di Master (baris ' + masterRowNumber + '). Penjualan ganda ditolak.');
      }
      var currentShipment = normalizeCell(currentMasterRow[masterShipmentIndex]);
      var expectedShipment = normalizeCell(selectedMasterMatch.shipment || payload.shipment);
      if (!currentShipment || !expectedShipment || expectedShipment.toUpperCase() !== currentShipment.toUpperCase()) {
        throw new Error('Shipment pada baris Master berubah. Muat ulang data, lalu coba simpan kembali.');
      }

      masterStatusRange = masterSheet.getRange(masterRowNumber, masterStatusIndex + 1);
      masterHarvestDateRange = masterSheet.getRange(masterRowNumber, 4);
      masterMetricsRange = masterSheet.getRange(masterRowNumber, 15, 1, 2);
      previousMasterStatusFormula = masterStatusRange.getFormula();
      previousMasterStatusValue = masterStatusRange.getValue();
      previousMasterHarvestDateFormula = masterHarvestDateRange.getFormula();
      previousMasterHarvestDateValue = masterHarvestDateRange.getValue();
      previousMasterMetricsFormulas = masterMetricsRange.getFormulas()[0];
      previousMasterMetricsValues = masterMetricsRange.getValues()[0];
      masterSnapshot = captureMasterSaleState_(masterSheet, masterRowNumber, masterStatusIndex + 1);
    }

    salesSheet.insertRowAfter(lastDataRow);
    newRowNumber = lastDataRow + 1;
    salesRowInserted = true;
    salesSheet.getRange(newRowNumber, tagIndex + 1).setNumberFormat('@');
    salesSheet.getRange(newRowNumber, 1, 1, newRow.length).setValues([newRow]);

    if (masterStatusRange && masterMetricsRange) {
      masterDataChanged = true;
      masterStatusRange.setValue('SOLD');
      masterHarvestDateRange.setValue(harvestDateValue);
      masterMetricsRange.setValues([[Number(harvestWeight), salesMetrics.adg]]);
    }

    SpreadsheetApp.flush();
    var eventId = Utilities.getUuid();
    var activityLog = appendSalesActivity_(salesSpreadsheet, {
      action: 'PENJUALAN_DITAMBAHKAN',
      status: 'BERHASIL',
      recordNumber: maxRecordNumber + 1,
      eartag: eartag,
      shipment: normalizeCell(payload.shipment),
      pen: normalizeCell(payload.pen),
      harvestDate: harvestDate,
      eventId: eventId,
      details: {
        salesRow: newRowNumber,
        masterRow: masterRowNumber || null,
        masterSnapshot: masterSnapshot,
        masterChanges: getMasterSaleStateChanges_(masterSnapshot, {
          status: 'SOLD',
          harvestDate: harvestDateValue,
          harvestWeight: Number(harvestWeight),
          adg: salesMetrics.adg
        }),
        sale: {
          deliveryNote: deliveryNote,
          rit: Number(rit),
          harvestWeight: Number(harvestWeight),
          destination: destination,
          code: salesCode,
          adg: salesMetrics.adg
        },
        salesHeaders: headers,
        salesValues: newRow
      }
    });
    activityLogSheet = activityLog.sheet;
    activityLogRowNumber = activityLog.rowNumber;
    SpreadsheetApp.flush();
    var successMessage = 'Penjualan berhasil ditambahkan sebagai baris ' + (maxRecordNumber + 1) + '.';
    successMessage += selectedMasterMatch
      ? ' Tanggal Panen dicatat di D, status Master diubah menjadi SOLD, Bobot Panen dicatat di O, dan ADG di P sesuai Eartag/Shipment.'
      : isCustomEartag
        ? ' Eartag custom dicatat hanya di Penjualan; data Master tidak diubah.'
        : ' Eartag tidak ditemukan di Master; status Master tidak diubah.';
    return { success: true, message: successMessage, recordNumber: maxRecordNumber + 1 };
  } catch (error) {
    var rollbackErrors = [];
    if (activityLogSheet && activityLogRowNumber) {
      try {
        activityLogSheet.deleteRow(activityLogRowNumber);
        SpreadsheetApp.flush();
      } catch (rollbackError) {
        rollbackErrors.push('Log aktivitas gagal dipulihkan: ' + rollbackError.message);
      }
    }
    if (masterDataChanged && masterStatusRange && masterMetricsRange) {
      try {
        if (previousMasterStatusFormula) {
          masterStatusRange.setFormula(previousMasterStatusFormula);
        } else {
          masterStatusRange.setValue(previousMasterStatusValue);
        }
        if (previousMasterHarvestDateFormula) {
          masterHarvestDateRange.setFormula(previousMasterHarvestDateFormula);
        } else {
          masterHarvestDateRange.setValue(previousMasterHarvestDateValue);
        }
        for (var metricIndex = 0; metricIndex < previousMasterMetricsFormulas.length; metricIndex++) {
          var metricCell = masterSheet.getRange(masterRowNumber, 15 + metricIndex);
          if (previousMasterMetricsFormulas[metricIndex]) {
            metricCell.setFormula(previousMasterMetricsFormulas[metricIndex]);
          } else {
            metricCell.setValue(previousMasterMetricsValues[metricIndex]);
          }
        }
        SpreadsheetApp.flush();
      } catch (rollbackError) {
        rollbackErrors.push('Data Master gagal dipulihkan: ' + rollbackError.message);
      }
    }
    if (salesRowInserted && salesSheet) {
      try {
        salesSheet.deleteRow(newRowNumber);
        SpreadsheetApp.flush();
      } catch (rollbackError) {
        rollbackErrors.push('Baris penjualan gagal dibatalkan: ' + rollbackError.message);
      }
    }
    if (rollbackErrors.length) {
      return {
        success: false,
        message: 'Gagal menambahkan penjualan: ' + error.message + ' ' + rollbackErrors.join(' ')
      };
    }
    return { success: false, message: 'Gagal menambahkan penjualan: ' + error.message };
  } finally {
    if (lock.hasLock()) lock.releaseLock();
  }
}

function cancelSalesRow(payload) {
  if (payload && payload.visitorMode === true) {
    return { success: false, message: 'Pembatalan penjualan dinonaktifkan pada Mode Pengunjung.' };
  }

  var lock = LockService.getScriptLock();
  var masterSheet = null;
  var masterRowNumber = 0;
  var masterStatusColumn = 0;
  var previousMasterSnapshot = null;
  var masterDataRestored = false;
  var salesSheet = null;
  var salesRowNumber = 0;
  var salesRowSnapshot = null;
  var salesRowDeleted = false;
  var activityLogSheet = null;
  var cancellationLogRowNumber = 0;
  try {
    if (!payload || typeof payload !== 'object') {
      return { success: false, message: 'Data pembatalan tidak valid.' };
    }
    var recordNumber = normalizeCell(payload.recordNumber);
    var eartag = normalizeCell(payload.eartag);
    var harvestDate = normalizeCell(payload.harvestDate);
    var shipment = normalizeCell(payload.shipment);
    var pen = normalizeCell(payload.pen).toUpperCase();
    if (!eartag || eartag.length > 40 || (!recordNumber && !harvestDate)) {
      return { success: false, message: 'Identitas penjualan tidak lengkap. Muat ulang data, lalu coba kembali.' };
    }
    if (!lock.tryLock(10000)) {
      return { success: false, message: 'Sedang ada perubahan penjualan lain. Coba kembali sebentar lagi.' };
    }

    var salesConfig = FILE_CONFIG.penjualan;
    var salesSpreadsheet = SpreadsheetApp.openById(salesConfig.id);
    salesSheet = salesSpreadsheet.getSheetByName(salesConfig.sheetName);
    if (!salesSheet) {
      return { success: false, message: 'Sheet "' + salesConfig.sheetName + '" tidak ditemukan.' };
    }
    var salesValues = salesSheet.getDataRange().getDisplayValues();
    var salesHeaderIndex = detectHeaderIndex(salesValues, 'penjualan');
    if (salesHeaderIndex < 0 || !salesValues[salesHeaderIndex]) {
      return { success: false, message: 'Header tabel Penjualan tidak ditemukan.' };
    }
    var salesHeaders = salesValues[salesHeaderIndex].map(function(header) {
      return normalizeCell(header).toLowerCase();
    });
    var salesColumn = function(name) {
      return salesHeaders.indexOf(name.toLowerCase());
    };
    var salesNumberIndex = salesColumn('no');
    var salesTagIndex = salesColumn('eartag');
    var salesDateIndex = salesColumn('tanggal panen');
    var salesDeliveryNoteIndex = salesColumn('nomer surat jalan');
    var salesShipmentIndex = salesColumn('shipment');
    var salesPenIndex = salesColumn('pen');
    if (salesTagIndex < 0 || (recordNumber && salesNumberIndex < 0) || (harvestDate && salesDateIndex < 0)) {
      return { success: false, message: 'Kolom identitas di sheet Penjualan tidak ditemukan.' };
    }

    var salesMatches = [];
    for (var salesRowIndex = salesHeaderIndex + 1; salesRowIndex < salesValues.length; salesRowIndex++) {
      var salesRow = salesValues[salesRowIndex] || [];
      if (normalizeEartagForMatch_(salesRow[salesTagIndex]) !== normalizeEartagForMatch_(eartag)) continue;
      if (recordNumber && normalizeCell(salesRow[salesNumberIndex]) !== recordNumber) continue;
      if (harvestDate && salesDateIndex >= 0 &&
          normalizeCell(salesRow[salesDateIndex]).toUpperCase() !== harvestDate.toUpperCase()) continue;
      if (shipment && salesShipmentIndex >= 0 &&
          normalizeCell(salesRow[salesShipmentIndex]).toUpperCase() !== shipment.toUpperCase()) continue;
      if (pen && salesPenIndex >= 0 &&
          normalizeCell(salesRow[salesPenIndex]).toUpperCase() !== pen) continue;
      salesMatches.push({ rowNumber: salesRowIndex + 1, values: salesRow });
    }
    if (salesMatches.length !== 1) {
      return {
        success: false,
        message: salesMatches.length
          ? 'Identitas cocok dengan lebih dari satu baris Penjualan. Data tidak dihapus.'
          : 'Baris Penjualan sudah berubah atau tidak ditemukan. Muat ulang data sebelum membatalkan.'
      };
    }
    salesRowNumber = salesMatches[0].rowNumber;
    var matchedSalesRow = salesMatches[0].values;
    var salesLastColumn = salesSheet.getLastColumn();
    salesRowSnapshot = captureAuditRow_(salesSheet.getRange(salesRowNumber, 1, 1, salesLastColumn));

    var masterConfig = FILE_CONFIG.master;
    var masterSpreadsheet = SpreadsheetApp.openById(masterConfig.id);
    masterSheet = masterConfig.sheetName
      ? masterSpreadsheet.getSheetByName(masterConfig.sheetName)
      : masterSpreadsheet.getSheets()[0];
    if (!masterSheet) {
      return { success: false, message: 'Sheet Master Data tidak ditemukan; baris penjualan tidak dihapus.' };
    }
    var masterValues = masterSheet.getDataRange().getDisplayValues();
    var masterHeaderIndex = detectHeaderIndex(masterValues, 'master');
    if (masterHeaderIndex < 0 || !masterValues[masterHeaderIndex]) {
      return { success: false, message: 'Header Master Data tidak ditemukan; baris penjualan tidak dihapus.' };
    }

    var masterHeaders = masterValues[masterHeaderIndex].map(function(header) {
      return normalizeCell(header).toLowerCase();
    });
    var masterColumn = function(name) {
      return masterHeaders.indexOf(name.toLowerCase());
    };
    var masterTagIndex = masterColumn('eartag');
    var masterTag2Index = masterColumn('eartag 2');
    var masterShipmentIndex = masterColumn('shipment');
    var masterPenIndex = masterColumn('pen');
    var masterStatusIndex = masterColumn('status');
    if (masterStatusIndex < 0 || (masterTagIndex < 0 && masterTag2Index < 0)) {
      return { success: false, message: 'Kolom Eartag atau Status di Master tidak ditemukan; baris penjualan tidak dihapus.' };
    }
    if (masterHeaders[3] !== 'tanggal panen' || masterHeaders[14] !== 'bobot panen' ||
        masterHeaders[15] !== 'adg') {
      return { success: false, message: 'Kolom Tanggal Panen D, Bobot Panen O, atau ADG P tidak ditemukan; pembatalan dihentikan agar Master tidak berubah sebagian.' };
    }

    var masterMatches = [];
    for (var masterRowIndex = masterHeaderIndex + 1; masterRowIndex < masterValues.length; masterRowIndex++) {
      var masterRow = masterValues[masterRowIndex] || [];
      var primaryTag = masterTagIndex >= 0 ? normalizeCell(masterRow[masterTagIndex]) : '';
      var secondaryTag = masterTag2Index >= 0 ? normalizeCell(masterRow[masterTag2Index]) : '';
      if (normalizeEartagForMatch_(primaryTag) !== normalizeEartagForMatch_(eartag) &&
          normalizeEartagForMatch_(secondaryTag) !== normalizeEartagForMatch_(eartag)) continue;
      if (shipment && masterShipmentIndex >= 0 &&
          normalizeCell(masterRow[masterShipmentIndex]).toUpperCase() !== shipment.toUpperCase()) continue;
      if (pen && masterPenIndex >= 0 &&
          normalizeCell(masterRow[masterPenIndex]).toUpperCase() !== pen) continue;
      masterMatches.push({ rowNumber: masterRowIndex + 1 });
    }
    if (masterMatches.length !== 1) {
      return {
        success: false,
        message: masterMatches.length
          ? 'Eartag cocok dengan lebih dari satu baris Master; penjualan tidak dihapus. Periksa shipment dan PEN.'
          : 'Eartag tidak ditemukan pada Master; penjualan tidak dihapus.'
      };
    }

    var masterMatch = masterMatches[0];
    masterRowNumber = masterMatch.rowNumber;
    masterStatusColumn = masterStatusIndex + 1;
    activityLogSheet = salesSpreadsheet.getSheetByName(SALES_ACTIVITY_SHEET_NAME_);
    if (!activityLogSheet) {
      return {
        success: false,
        message: 'Pembatalan dihentikan: transaksi ini belum memiliki snapshot kondisi Master sebelum penjualan. Periksa dan koreksi data Master secara manual agar nilai lama tidak terhapus.'
      };
    }

    var recordNumberValue = salesNumberIndex >= 0
      ? normalizeCell(matchedSalesRow[salesNumberIndex])
      : recordNumber;
    var actualShipment = salesShipmentIndex >= 0 ? normalizeCell(matchedSalesRow[salesShipmentIndex]) : shipment;
    var actualPen = salesPenIndex >= 0 ? normalizeCell(matchedSalesRow[salesPenIndex]).toUpperCase() : pen;
    var actualHarvestDate = salesDateIndex >= 0 ? normalizeCell(matchedSalesRow[salesDateIndex]) : harvestDate;
    var actualDeliveryNote = salesDeliveryNoteIndex >= 0
      ? normalizeCell(matchedSalesRow[salesDeliveryNoteIndex])
      : '';
    var creation = findActiveSalesCreation_(activityLogSheet, {
      recordNumber: recordNumberValue,
      eartag: eartag,
      shipment: actualShipment,
      pen: actualPen,
      deliveryNote: actualDeliveryNote
    });
    if (!creation || !creation.details.masterSnapshot) {
      return {
        success: false,
        message: 'Pembatalan dihentikan: tidak ada snapshot Master yang valid untuk transaksi ini. Data penjualan tidak dihapus; koreksi Master lama secara manual setelah memeriksa nilai sebelumnya.'
      };
    }

    previousMasterSnapshot = captureMasterSaleState_(masterSheet, masterRowNumber, masterStatusColumn);
    var eventId = Utilities.getUuid();
    var cancellationLog = appendSalesActivity_(salesSpreadsheet, {
      action: 'PENJUALAN_DIBATALKAN',
      status: 'DIPROSES',
      recordNumber: recordNumberValue,
      eartag: eartag,
      shipment: actualShipment,
      pen: actualPen,
      harvestDate: actualHarvestDate,
      eventId: eventId,
      details: {
        sourceEventId: creation.eventId,
        masterRow: masterRowNumber,
        restoredMasterSnapshot: creation.details.masterSnapshot,
        previousMasterSnapshot: previousMasterSnapshot,
        masterChanges: getMasterSaleStateChanges_(previousMasterSnapshot, {
          status: decodeAuditValue_(creation.details.masterSnapshot.status.value),
          harvestDate: decodeAuditValue_(creation.details.masterSnapshot.harvestDate.value),
          harvestWeight: decodeAuditValue_(creation.details.masterSnapshot.harvestWeight.value),
          adg: decodeAuditValue_(creation.details.masterSnapshot.adg.value)
        }),
        salesRow: salesRowNumber,
        salesRecord: salesRowSnapshot
      }
    });
    cancellationLogRowNumber = cancellationLog.rowNumber;

    masterDataRestored = true;
    restoreMasterSaleState_(masterSheet, masterRowNumber, masterStatusColumn, creation.details.masterSnapshot);
    SpreadsheetApp.flush();
    salesSheet.deleteRow(salesRowNumber);
    salesRowDeleted = true;
    SpreadsheetApp.flush();
    setSalesActivityStatus_(activityLogSheet, cancellationLogRowNumber, 'BERHASIL');

    return {
      success: true,
      message: 'Penjualan Eartag ' + eartag + ' berhasil dibatalkan. Status, tanggal panen, bobot panen, dan ADG Master dipulihkan ke kondisi sebelum transaksi.'
    };
  } catch (error) {
    var rollbackErrors = [];
    if (salesRowDeleted && salesSheet && salesRowNumber && salesRowSnapshot) {
      try {
        restoreAuditRow_(salesSheet, salesRowNumber, salesRowSnapshot);
        SpreadsheetApp.flush();
      } catch (rollbackError) {
        rollbackErrors.push('Baris Penjualan gagal dipulihkan: ' + rollbackError.message);
      }
    }
    if (masterDataRestored && masterSheet && masterRowNumber && previousMasterSnapshot) {
      try {
        restoreMasterSaleState_(masterSheet, masterRowNumber, masterStatusColumn, previousMasterSnapshot);
        SpreadsheetApp.flush();
      } catch (rollbackError) {
        rollbackErrors.push('Data Master gagal dipulihkan: ' + rollbackError.message);
      }
    }
    if (activityLogSheet && cancellationLogRowNumber) {
      try {
        setSalesActivityStatus_(activityLogSheet, cancellationLogRowNumber, 'GAGAL: ' + error.message);
      } catch (rollbackError) {
        rollbackErrors.push('Status Log Aktivitas gagal diperbarui: ' + rollbackError.message);
      }
    }
    return {
      success: false,
      message: 'Gagal membatalkan penjualan: ' + error.message +
        (rollbackErrors.length ? ' ' + rollbackErrors.join(' ') : '')
    };
  } finally {
    if (lock.hasLock()) lock.releaseLock();
  }
}

function getTableSummary(tabKey, visitorMode) {
  var result = getSheetData(tabKey, visitorMode);
  if (!result || !result.success || !result.data) {
    return { success: false, message: result && result.message ? result.message : 'Data tidak tersedia.' };
  }

  var headers = result.data[0] || [];
  var rows = result.data.slice(1);
  var total = 0;
  var ready = 0;
  var categories = {};

  rows.forEach(function(row) {
    if (!row || !row.some(function(cell) { return normalizeCell(cell) !== ''; })) {
      return;
    }

    total++;

    var statusIdx = headers.findIndex(function(header) {
      return normalizeCell(header).toLowerCase() === 'status';
    });
    var statusValue = statusIdx !== -1 ? normalizeCell(row[statusIdx]) : '';
    if (statusValue.toLowerCase() === 'ready') {
      ready++;
    }

    var catIdx = headers.findIndex(function(header) {
      var normalized = normalizeCell(header).toLowerCase();
      return normalized === 'tujuan' || normalized === 'shipment';
    });
    var category = catIdx !== -1 ? normalizeCell(row[catIdx]) : '';
    if (category && category !== '-' && category !== '') {
      categories[category] = (categories[category] || 0) + 1;
    }
  });

  return {
    success: true,
    total: total,
    ready: ready,
    categoryCount: Object.keys(categories).length,
    categories: categories
  };
}

function formatAuditDisplayValue_(value) {
  if (value === null || value === undefined || value === '') return '(kosong)';
  if (value instanceof Date && !isNaN(value.getTime())) {
    return Utilities.formatDate(value, Session.getScriptTimeZone(), 'dd/MM/yyyy');
  }
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}T/.test(value)) {
    var date = new Date(value);
    if (!isNaN(date.getTime())) {
      return Utilities.formatDate(date, Session.getScriptTimeZone(), 'dd/MM/yyyy');
    }
  }
  return normalizeCell(value);
}

function formatAuditTimestamp_(value) {
  var timestamp = value instanceof Date ? value : new Date(value);
  return isNaN(timestamp.getTime())
    ? normalizeCell(value)
    : Utilities.formatDate(timestamp, Session.getScriptTimeZone(), 'dd/MM/yyyy HH:mm');
}

function getActivityDetail_(action, details, includeSensitive) {
  var parts = [];
  if (action === 'PENJUALAN_DITAMBAHKAN' && details.sale) {
    if (details.sale.destination) parts.push('Tujuan ' + normalizeCell(details.sale.destination));
    if (details.sale.code) parts.push('Kode ' + normalizeCell(details.sale.code));
    if (includeSensitive && details.sale.harvestWeight !== undefined) {
      parts.push('Bobot panen ' + normalizeCell(details.sale.harvestWeight) + ' kg');
    }
    if (includeSensitive && details.sale.adg !== undefined && details.sale.adg !== '') {
      parts.push('ADG ' + normalizeCell(details.sale.adg));
    }
  } else if (action === 'PENJUALAN_DIBATALKAN') {
    parts.push('Transaksi dibatalkan dan kondisi Master dipulihkan.');
  } else if (action === 'PEN_BERPINDAH') {
    parts.push('PEN ' + normalizeCell(details.fromPen) + ' → ' + normalizeCell(details.toPen));
    parts.push((Number(details.movedCount) || 0) + ' ternak dipindahkan');
    if (details.effectiveAt) parts.push('Efektif ' + formatAuditTimestamp_(details.effectiveAt));
    var tags = (details.changes || []).map(function(change) {
      return normalizeCell(change.eartag);
    }).filter(Boolean);
    if (tags.length) {
      parts.push('Eartag ' + tags.slice(0, 5).join(', ') +
        (tags.length > 5 ? ' +' + (tags.length - 5) + ' lainnya' : ''));
    }
    if (details.notes) parts.push('Catatan ' + normalizeCell(details.notes));
  }

  if (details.range) parts.push('Rentang ' + normalizeCell(details.range));
  if (details.massEdit) parts.push('Nilai sebelum tidak tersedia untuk edit massal');
  var salesChanges = details.salesChanges || [];
  var sourceLabel = salesChanges.length ? 'Penjualan' : 'Master';
  var changeList = salesChanges.length ? salesChanges : (details.masterChanges || []);
  var changes = changeList.filter(function(change) {
    return change && change.field && (includeSensitive || !isSensitiveMetricHeader_(change.field));
  }).map(function(change) {
    return normalizeCell(change.field) + ': ' +
      formatAuditDisplayValue_(change.before) + ' → ' +
      formatAuditDisplayValue_(change.after);
  });
  if (changes.length) parts.push('Perubahan ' + sourceLabel + ': ' + changes.join('; '));
  return parts.join(' · ');
}

function getSalesActivityLog(limit, visitorMode) {
  try {
    var requestedLimit = Number(limit);
    if (!isFinite(requestedLimit) || requestedLimit < 1) requestedLimit = 15;
    requestedLimit = Math.min(50, Math.floor(requestedLimit));
    var sources = [
      { id: FILE_CONFIG.penjualan.id, name: 'Log Aktivitas Penjualan' },
      { id: FILE_CONFIG.master.id, name: 'Log Aktivitas Master' }
    ];
    var entries = [];

    sources.forEach(function(source) {
      var spreadsheet = SpreadsheetApp.openById(source.id);
      var sheet = spreadsheet.getSheetByName(SALES_ACTIVITY_SHEET_NAME_);
      if (!sheet || sheet.getLastRow() < 2) return;

      var lastRow = sheet.getLastRow();
      var startRow = Math.max(2, lastRow - requestedLimit + 1);
      var rowCount = lastRow - startRow + 1;
      var headers = sheet.getRange(1, 1, 1, SALES_ACTIVITY_HEADERS_.length).getValues()[0]
        .map(function(value) { return normalizeCell(value).toLowerCase(); });
      var column = function(name) { return headers.indexOf(name.toLowerCase()); };
      var requiredColumns = ['waktu', 'aktor', 'aksi', 'status', 'no penjualan', 'eartag', 'shipment', 'pen', 'tanggal panen', 'detail json'];
      if (requiredColumns.some(function(name) { return column(name) < 0; })) {
        throw new Error('Struktur header ' + source.name + ' tidak sesuai.');
      }

      var values = sheet.getRange(startRow, 1, rowCount, SALES_ACTIVITY_HEADERS_.length).getValues();
      for (var rowIndex = 0; rowIndex < values.length; rowIndex++) {
        var row = values[rowIndex] || [];
        var action = normalizeCell(row[column('aksi')]);
        if (!action) continue;
        var rawDetails = normalizeCell(row[column('detail json')]);
        var parsedDetails = {};
        if (rawDetails) {
          try {
            parsedDetails = JSON.parse(rawDetails);
          } catch (parseError) {
            parsedDetails = { parseError: 'Detail JSON pada baris ini tidak dapat dibaca.' };
          }
        }
        var timeValue = row[column('waktu')];
        var timestamp = timeValue instanceof Date ? timeValue : new Date(timeValue);
        entries.push({
          _timestamp: isNaN(timestamp.getTime()) ? 0 : timestamp.getTime(),
          time: isNaN(timestamp.getTime())
            ? normalizeCell(timeValue)
            : Utilities.formatDate(timestamp, Session.getScriptTimeZone(), 'dd/MM/yyyy HH:mm'),
          actor: normalizeCell(row[column('aktor')]) || 'Tidak tersedia',
          action: action,
          status: normalizeCell(row[column('status')]),
          recordNumber: normalizeCell(row[column('no penjualan')]),
          eartag: normalizeCell(row[column('eartag')]),
          shipment: normalizeCell(row[column('shipment')]),
          pen: normalizeCell(row[column('pen')]),
          harvestDate: normalizeCell(row[column('tanggal panen')]),
          detail: getActivityDetail_(action, parsedDetails, visitorMode !== true)
        });
      }
    });

    entries.sort(function(a, b) { return b._timestamp - a._timestamp; });
    return {
      success: true,
      entries: entries.slice(0, requestedLimit).map(function(entry) {
        delete entry._timestamp;
        return entry;
      })
    };
  } catch (error) {
    return { success: false, message: 'Gagal memuat Log Aktivitas: ' + error.message };
  }
}
