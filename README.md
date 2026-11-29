# Manejo IATF e DG — MVR Assessoria Veterinária

App para registrar inseminações (IATF) e diagnósticos de gestação (DG) por propriedade,
com resumos por touro, potreiro (lote) e inseminador e exportação para Excel.

- **Abre sem sinal:** depois da primeira visita com internet, o app fica guardado no celular
  (dá para instalar na tela inicial pelo menu do navegador › "Adicionar à tela inicial" / "Instalar app").
- **Salva no aparelho** na hora e **sincroniza com uma planilha do Google** quando há sinal.
- Os dados das vacas **não ficam neste repositório**: ficam no aparelho e na planilha Google de quem usa.

## Arquivos

| Arquivo | O que é |
|---|---|
| `index.html` | O app |
| `sw.js` | Guarda o app no aparelho para abrir sem sinal (aumente `VERSAO` ao publicar mudança) |
| `manifest.webmanifest`, `icone-*.png` | Instalação na tela inicial |
| `logo_mvr.png` | Logo da MVR |
| `apps-script/Codigo.gs` | Script que liga a planilha Google ao app (instruções no topo do arquivo) |

## Ligar uma planilha Google

1. Crie uma planilha no Google Drive.
2. Extensões › Apps Script: cole `apps-script/Codigo.gs` e salve.
3. Recarregue a planilha: menu **App IATF › Preparar planilha** (autorize e anote a chave).
4. Apps Script: **Implantar › Nova implantação › App da Web** — Executar como: Eu; Acesso: Qualquer pessoa. Copie o URL `/exec`.
5. No app: **⚙ Planilha Google** › cole URL e chave › **Salvar e sincronizar**.
