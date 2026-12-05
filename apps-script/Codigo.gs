/**
 * App IATF MVR — ponte entre o app (celular/computador) e esta planilha do Google.
 *
 * Como instalar (uma vez só):
 *  1. Nesta planilha: Extensões › Apps Script. Apague o que houver e cole este arquivo inteiro. Salve.
 *  2. Volte à planilha e recarregue a página. Vai aparecer o menu "App IATF".
 *  3. App IATF › Preparar planilha. Autorize quando o Google pedir. Anote a CHAVE que aparecer.
 *  4. No Apps Script: Implantar › Nova implantação › tipo "App da Web".
 *       Executar como: Eu   ·   Quem pode acessar: Qualquer pessoa
 *     Copie o URL do app da Web (termina em /exec).
 *  5. No app IATF, toque em ⚙ Planilha Google e cole o URL e a CHAVE.
 *
 * Para ATUALIZAR depois de colar uma versão nova deste arquivo: salve, e em Implantar › Gerenciar implantações
 * clique no lápis da implantação, escolha Versão: "Nova versão" e Implantar. O URL continua o mesmo.
 *
 * Os dados ficam nas abas Inseminacoes, Propriedades, Listas e Chips. Pode olhar, filtrar e copiar à vontade,
 * mas não renomeie as abas nem as colunas da linha 1, e não apague a coluna "id".
 * Para excluir uma vaca, exclua pelo app (assim os outros aparelhos ficam sabendo).
 */

const ABAS = {
  rec: { nome: 'Inseminacoes', cols: ['id', 'propriedade_id', 'propriedade', 'brinco', 'semen', 'partida', 'inseminador', 'potreiro', 'data_ia', 'observacao', 'dg', 'data_dg', 'sem_iatf', 'criado', 'atualizado', 'excluido', 'recebido', 'chip', 'obs_dg'] },
  prop: { nome: 'Propriedades', cols: ['id', 'nome', 'potreiros', 'atualizado', 'excluido', 'recebido'] },
  listas: { nome: 'Listas', cols: ['id', 'valores', 'atualizado', 'recebido'] },
  chip: { nome: 'Chips', cols: ['id', 'propriedade_id', 'propriedade', 'chip', 'brinco', 'atualizado', 'excluido', 'recebido'] },
};
const VERSAO_SCRIPT = 3; // 2 = tem chip (coluna em Inseminacoes e aba Chips) · 3 = tem observação do DG (coluna obs_dg)
// "atualizado" = quando a alteração foi feita no aparelho (decide quem vence).
// "recebido"   = quando a planilha recebeu (os aparelhos baixam só o que chegou depois da última sincronização,
//                assim um celular que ficou dias sem sinal não tem as alterações dele ignoradas pelos outros).

function onOpen() {
  SpreadsheetApp.getUi().createMenu('App IATF')
    .addItem('Preparar planilha', 'preparar')
    .addItem('Mostrar chave do app', 'mostrarChave')
    .addItem('Gerar chave nova', 'novaChave')
    .addToUi();
}

function preparar() {
  const ss = SpreadsheetApp.getActive();
  Object.keys(ABAS).forEach(function (k) { aba_(ss, k); });
  if (!chave_()) novaChave_();
  mostrarChave();
}

function mostrarChave() {
  SpreadsheetApp.getUi().alert('Chave do app IATF:\n\n' + (chave_() || '(nenhuma — use "Preparar planilha")') +
    '\n\nCole esta chave no app, em ⚙ Planilha Google, junto com o URL do app da Web.');
}

function novaChave() {
  const ui = SpreadsheetApp.getUi();
  if (ui.alert('Gerar uma chave nova? Os aparelhos com a chave antiga param de sincronizar até você colar a nova.', ui.ButtonSet.OK_CANCEL) !== ui.Button.OK) return;
  novaChave_(); mostrarChave();
}

function novaChave_() {
  PropertiesService.getScriptProperties().setProperty('CHAVE', Utilities.getUuid().replace(/-/g, '').slice(0, 20));
}
function chave_() { return PropertiesService.getScriptProperties().getProperty('CHAVE'); }

function aba_(ss, k) {
  const def = ABAS[k];
  let sh = ss.getSheetByName(def.nome);
  if (!sh) sh = ss.insertSheet(def.nome);
  const cab = sh.getRange(1, 1, 1, def.cols.length);
  if (cab.getValues()[0].join('|') !== def.cols.join('|')) {
    cab.setValues([def.cols]).setFontWeight('bold').setBackground('#e4efe5');
    sh.setFrozenRows(1);
  }
  sh.getRange(1, 1, sh.getMaxRows(), def.cols.length).setNumberFormat('@'); // tudo como texto: brinco e datas não mudam
  return sh;
}

function resposta_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function texto_(v) {
  if (v instanceof Date) return Utilities.formatDate(v, Session.getScriptTimeZone(), 'yyyy-MM-dd');
  return v === null || v === undefined ? '' : String(v);
}

/** Lê uma aba como lista de objetos {coluna: valor}. */
function ler_(sh, cols) {
  const n = sh.getLastRow() - 1;
  if (n < 1) return [];
  return sh.getRange(2, 1, n, cols.length).getValues()
    .filter(function (l) { return l[0] !== ''; })
    .map(function (l) { const o = {}; cols.forEach(function (c, i) { o[c] = texto_(l[i]); }); return o; });
}

/** App pede os dados: ?chave=...&desde=<milissegundos> (desde=0 traz tudo). */
function doGet(e) {
  const p = (e && e.parameter) || {};
  if (!chave_() || p.chave !== chave_()) return resposta_({ ok: false, erro: 'chave' });
  const desde = Number(p.desde || 0), ss = SpreadsheetApp.getActive(), out = { ok: true, agora: Date.now(), versao: VERSAO_SCRIPT };
  Object.keys(ABAS).forEach(function (k) {
    out[k] = ler_(aba_(ss, k), ABAS[k].cols).filter(function (o) { return Number(o.recebido || 0) > desde; });
  });
  return resposta_(out);
}

/** App envia alterações: {chave, ops:[{aba:'rec'|'prop'|'listas', linha:{...}}]}. Vence a alteração mais recente. */
function doPost(e) {
  let corpo;
  try { corpo = JSON.parse(e.postData.contents); } catch (err) { return resposta_({ ok: false, erro: 'json' }); }
  if (!chave_() || corpo.chave !== chave_()) return resposta_({ ok: false, erro: 'chave' });
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    const ss = SpreadsheetApp.getActive(), porAba = {}, agora = Date.now();
    (corpo.ops || []).forEach(function (op) { if (ABAS[op.aba] && op.linha && op.linha.id) (porAba[op.aba] = porAba[op.aba] || []).push(op.linha); });
    Object.keys(porAba).forEach(function (k) {
      const def = ABAS[k], sh = aba_(ss, k), n = Math.max(0, sh.getLastRow() - 1);
      const dados = n ? sh.getRange(2, 1, n, def.cols.length).getValues() : [];
      const idx = {}; dados.forEach(function (l, i) { if (l[0] !== '') idx[String(l[0])] = i; });
      const iAt = def.cols.indexOf('atualizado'), novas = [];
      porAba[k].forEach(function (o) {
        o.recebido = agora;
        const linha = def.cols.map(function (c) { return o[c] === undefined || o[c] === null ? '' : String(o[c]); });
        const i = idx[String(o.id)];
        if (i === undefined) { idx[String(o.id)] = dados.length + novas.length; novas.push(linha); }
        else if (i >= dados.length) { const j = i - dados.length; if (Number(o.atualizado || 0) >= Number(novas[j][iAt] || 0)) novas[j] = linha; }
        else if (Number(o.atualizado || 0) >= Number(dados[i][iAt] || 0)) dados[i] = linha;
      });
      if (n) sh.getRange(2, 1, n, def.cols.length).setValues(dados);
      if (novas.length) {
        const ini = n + 2;
        if (sh.getMaxRows() < ini + novas.length - 1) sh.insertRowsAfter(sh.getMaxRows(), ini + novas.length - 1 - sh.getMaxRows());
        sh.getRange(ini, 1, novas.length, def.cols.length).setNumberFormat('@').setValues(novas);
      }
    });
    return resposta_({ ok: true, agora: agora, versao: VERSAO_SCRIPT });
  } finally {
    lock.releaseLock();
  }
}
