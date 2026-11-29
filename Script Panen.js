function pencarianEartagF1() {
  var sheet = SpreadsheetApp.getActiveSpreadsheet().getActiveSheet();
  
  // 1. Ambil input nomor eartag dari Cell F1
  var inputVal = sheet.getRange("F1").getValue().toString().trim();
  
  if (!inputVal) {
    SpreadsheetApp.getUi().alert("PERINGATAN: Cell F1 masih kosong. Silakan ketik nomor Eartag terlebih dahulu.");
    return;
  }
  
  var lastRow = sheet.getLastRow();
  if (lastRow < 5) {
    SpreadsheetApp.getUi().alert("Data tidak ditemukan.");
    return;
  }
  
  // 2. Ambil data Eartag (Kolom J) dan Eartag 2 (Kolom K) dari baris 5 ke bawah
  var range = sheet.getRange(5, 10, lastRow - 4, 2); 
  var values = range.getValues();
  
  var matches = []; // Menampung baris-baris yang cocok
  
  for (var i = 0; i < values.length; i++) {
    var eartag1 = values[i][0] ? values[i][0].toString().trim() : "";
    var eartag2 = values[i][1] ? values[i][1].toString().trim() : "";
    var currentRow = i + 5;
    
    if (eartag1 === inputVal || eartag2 === inputVal) {
      matches.push(currentRow);
    }
  }
  
  var ui = SpreadsheetApp.getUi();
  
  // 3. Logika Penanganan Hasil Pencarian
  if (matches.length === 0) {
    ui.alert("INFORMASI", "Nomor Eartag '" + inputVal + "' tidak ditemukan dalam Master Data.", ui.ButtonSet.OK);
    
  } else if (matches.length === 1) {
    // Tidak ada duplikat -> Langsung pilih Cell Bobot Panen (Kolom O)
    var targetCell = sheet.getRange(matches[0], 15);
    sheet.setActiveRange(targetCell);
    ui.alert("INFO SAPI DITEMUKAN", "Data ditemukan di Baris " + matches[0] + ".\nCursor langsung menuju Cell Bobot Panen.", ui.ButtonSet.OK);
    
  } else {
    // Ditemukan Duplikat (Lebih dari 1) -> Tampilkan opsi pilihan
    var pesan = "PERINGATAN DUPLIKAT!\n\nNomor Eartag '" + inputVal + "' ditemukan pada " + matches.length + " baris berikut:\n";
    for (var j = 0; j < matches.length; j++) {
      pesan += (j + 1) + ". Baris " + matches[j] + "\n";
    }
    pesan += "\nPilih opsi Anda:\n[YES] = Buka baris pertama (Baris " + matches[0] + ")\n[NO] = Buka baris kedua (Baris " + matches[1] + ")\n[CANCEL] = Batal";
    
    var response = ui.alert("Terdapat Duplikat Eartag", pesan, ui.ButtonSet.YES_NO_CANCEL);
    
    if (response === ui.Button.YES) {
      sheet.setActiveRange(sheet.getRange(matches[0], 15));
    } else if (response === ui.Button.NO) {
      sheet.setActiveRange(sheet.getRange(matches[1], 15));
    }
  }
}
function onEdit(e) {
  var range = e.range;
  if (range.getA1Notation() === "F1") {
    pencarianEartagF1();
  }
}