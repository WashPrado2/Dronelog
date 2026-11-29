/**
 * Recebe os registros do app (lista de espera, NPS, uso, eventos e reportes de erro)
 * e grava cada tipo numa aba da planilha.
 *
 * Como usar:
 * 1. Crie uma planilha no Google Sheets.
 * 2. Menu Extensões → Apps Script. Apague o conteúdo e cole este arquivo.
 * 3. (Opcional) Em SEGREDO, coloque o mesmo texto de PLANILHA_SEGREDO configurado na Vercel.
 * 4. Implantar → Nova implantação → tipo "App da Web".
 *    Executar como: Eu. Quem pode acessar: Qualquer pessoa.
 * 5. Copie a URL do app da Web e coloque em PLANILHA_WEBHOOK_URL na Vercel.
 */
var SEGREDO = "";

function doPost(e) {
  var corpo = JSON.parse(e.postData.contents || "{}");
  if (SEGREDO && corpo.segredo !== SEGREDO) {
    return resposta({ ok: false, erro: "segredo" });
  }
  var tipo = String(corpo.tipo || "outros").replace(/[^a-z_]/g, "") || "outros";
  var dados = corpo.dados || {};
  var planilha = SpreadsheetApp.getActiveSpreadsheet();
  var aba = planilha.getSheetByName(tipo) || planilha.insertSheet(tipo);

  if (aba.getLastRow() === 0) aba.appendRow(["recebido_em"]);
  var cabecalho = aba.getRange(1, 1, 1, aba.getLastColumn()).getValues()[0];
  Object.keys(dados).forEach(function (campo) {
    if (cabecalho.indexOf(campo) === -1) {
      cabecalho.push(campo);
      aba.getRange(1, cabecalho.length).setValue(campo);
    }
  });
  var linha = cabecalho.map(function (campo) {
    if (campo === "recebido_em") return new Date(corpo.recebidoEm || Date.now());
    return dados[campo] !== undefined ? dados[campo] : "";
  });
  aba.appendRow(linha);
  return resposta({ ok: true });
}

function resposta(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
