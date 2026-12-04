# Roteiro de apresentação acadêmica — Ponto Digital

Duração alvo: **5 a 10 minutos**.  
Público: professor/avaliadores.  
Ambiente: **VM Windows 10 x64** com o Ponto Digital instalado localmente.

## Preparação antes de apresentar (fora do tempo)

- VM ligada, snapshot "demo" restaurado.
- App **Ponto Digital** instalado.
- Dados fictícios prontos (servidores e 1–2 PDFs de teste).
- Rede da VM pode ser desligada para provar funcionamento offline (opcional, se já validado).
- Fechar apps desnecessários para evitar lentidão.

## Roteiro minuto a minuto

| Tempo | O que mostrar | O que falar | Evidência |
|---:|---|---|---|
| 0:00–0:45 | VM Windows 10 | "Estamos em uma máquina virtual com Windows 10 x64, conforme exigido. O sistema será executado localmente, sem depender de navegador externo hospedado." | `winver` ou Configurações > Sobre |
| 0:45–1:30 | App instalado e abrindo | "O Ponto Digital foi instalado por instalador Windows. Ao abrir, o Electron inicia o backend local e o banco embutido (PGlite), sem necessidade de PostgreSQL instalado." | Atalho, splash, tela inicial |
| 1:30–2:30 | Dashboard e arquitetura rápida | "O dashboard mostra a competência, folhas recebidas, reconhecidas, em conferência e despachos. A arquitetura é Electron + API Express local + frontend React + banco PGlite local; OCR/PDF rodam localmente." | Dashboard com competência selecionada |
| 2:30–4:00 | Servidores e upload de folhas | "Cadastramos servidores fictícios. Em Folhas de ponto, enviamos PDFs; o sistema faz prévia, extrai dados por texto/OCR e permite arquivar com conferência." | Tela Servidores + Analisar lote + prévia |
| 4:00–5:30 | Revisão e consulta | "Quando há baixa confiança ou dado faltante, a folha vai para revisão manual. Também consultamos folhas faltantes por competência e a trilha de auditoria." | Revisar folha, Faltantes, Auditoria |
| 5:30–7:00 | Geração de PDF/relatório | "O sistema gera a folha em PDF pela competência, aplicando calendário. O PDF pode ser visualizado e baixado." | Botão Gerar PDF, modal/visualização |
| 7:00–8:30 | Persistência local e offline | "Os dados ficam em `%LOCALAPPDATA%\PontoDigital\data`. Vou fechar e reabrir o app para mostrar persistência. Após instalação, funciona offline." | Fechar/reabrir; opcionalmente rede desligada |
| 8:30–10:00 | Encerramento e limitações | "O projeto entrega arquivo/conferência/despacho de folhas com execução local em Windows 10. Não é batida de ponto em tempo real nem possui login multiusuário no runtime atual; o foco foi estabilidade e demonstração local." | Resumo final |

## Falas-chave (resumo)

- **Local e offline:** "Após instalado, roda localmente na VM, sem PostgreSQL externo."
- **Dados:** "Usamos apenas dados fictícios; arquivos e banco ficam na pasta local do usuário."
- **Rastreabilidade:** "Toda operação relevante gera auditoria; duplicidades preservam versão `_OLD_`."
- **Honestidade técnica:** "O sistema é de gestão/arquivo de folhas de ponto, não de relógio de ponto online."

## Plano B (se algo falhar ao vivo)

| Falha | Ação imediata |
|---|---|
| App demora abrir | Aguardar 30–60s; mostrar `launcher.log` se necessário |
| PDF não é lido | Usar PDF de teste já validado; mostrar revisão manual |
| SmartScreen bloqueou antes | Mostrar que instalador já está instalado; usar atalho |
| Erro inesperado | Reabrir app; restaurar snapshot "demo" |
| VM lenta | Fechar programas, reduzir resolução, aumentar RAM se possível antes da banca |

## Checklist final antes da banca

- [ ] VM em Windows 10 x64.
- [ ] Ponto Digital abre.
- [ ] Dados fictícios carregados.
- [ ] Pelo menos 1 PDF de teste pronto.
- [ ] Snapshot de backup criado.
- [ ] Relatório de testes e README acessíveis.
