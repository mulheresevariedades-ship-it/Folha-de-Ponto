# Instruções para configurar e validar na VM Windows 10

Este guia prepara a demonstração acadêmica do **Ponto Digital (Folha de Ponto)** em uma máquina virtual Windows 10 x64.

## 1) Requisitos da VM

- **Hypervisor:** VirtualBox 7+ ou VMware Workstation/Player (qualquer um que suporte Windows 10 x64).
- **Sistema convidado:** Windows 10 64 bits (Home/Pro/Education). Recomenda-se build atualizada com patches de segurança.
- **CPU:** 2 vCPUs (4 recomendado).
- **RAM:** 4 GB mínimo; 8 GB recomendado.
- **Disco:** 40 GB mínimo (dinâmico). Reservar ~2 GB livres para app + dados.
- **Rede:** NAT ou Host-only é suficiente. Internet **não é necessária** após copiar o instalador; pode ser útil apenas para ativação do Windows/atualizações.
- **Recursos do guest:** Guest Additions (VirtualBox) ou VMware Tools para clipboard/pasta compartilhada/resolução.

## 2) Preparar a VM

1. Crie a VM com Windows 10 x64.
2. Instale o Windows 10 e conclua a configuração inicial.
3. Instale **Guest Additions/VM Tools** e reinicie.
4. (Opcional) Crie um ponto de restauração/snapshot chamado `limpo-pos-instalacao`.
5. Configure uma pasta compartilhada ou arraste o instalador para a VM:
   - Arquivo: `Ponto-Digital-Setup-1.0.2.exe`
   - (Opcional) arquivo `.sha256` correspondente.

## 3) Instalar o Ponto Digital

1. Copie `Ponto-Digital-Setup-1.0.2.exe` para a VM (ex.: `C:\Users\<aluno>\Desktop`).
2. (Opcional) Verifique o hash:
   ```powershell
   Get-FileHash .\Ponto-Digital-Setup-1.0.2.exe -Algorithm SHA256
   ```
3. Execute o instalador.
4. Se o SmartScreen aparecer: **Mais informações** → **Executar assim mesmo**.
5. Mantenha a instalação padrão (por usuário, sem admin).
6. Ao final, abra pelo atalho **Ponto Digital**.

## 4) Checklist de validação na VM

Marque cada item durante o teste. Não marque como aprovado sem executar.

| # | Teste | Esperado | OK/Falha | Observação |
|---|---|---|---:|---|
| 1 | Instalação | Instalador conclui sem erro; atalho criado |  |  |
| 2 | Primeira abertura | Splash aparece e app carrega em janela local |  |  |
| 3 | Dashboard | Tela inicial carrega sem erros de console visíveis |  |  |
| 4 | Cadastro de servidor | Criar servidor fictício e listar |  |  |
| 5 | Upload de PDF | Analisar lote PDF e arquivar |  |  |
| 6 | Revisão/conferência | Abrir folha, revisar/confirmar |  |  |
| 7 | Folhas faltantes | Competência mostra faltantes corretamente |  |  |
| 8 | Geração de PDF | Gerar folha em PDF, visualizar e baixar |  |  |
| 9 | Despachos | Listar/atualizar despacho conforme UI |  |  |
| 10 | Auditoria | Eventos aparecem após operações |  |  |
| 11 | Fechar/reabrir | App abre novamente; dados permanecem |  |  |
| 12 | Reiniciar Windows | Após reboot, dados permanecem |  |  |
| 13 | Offline | Com rede desativada, app funciona localmente |  |  |
| 14 | Encerramento | Fechar janela encerra backend sem erro aparente |  |  |

## 5) Dados fictícios para demonstração

Use apenas dados fictícios. Sugestão:

- Servidor: `Ana Carolina Souza` — Matrícula `000123` — CPF fictício `000.000.001-91` — Cargo `Analista Administrativo`
- Servidor: `Bruno Henrique Lima` — Matrícula `000124` — CPF fictício `000.000.002-72`
- Competência: mês atual ou `2026-04`
- PDFs: usar PDFs de teste/sintéticos; não usar folhas reais de servidores.

## 6) Evidências para o relatório

Capture prints ou gravação curta:

- VM com Windows 10 visível (Configurações > Sistema > Sobre ou `winver`).
- Instalador concluído / atalho.
- App aberto na tela inicial.
- Cadastro de servidor.
- Upload/prévia/arquivamento de PDF.
- Revisão de folha.
- Geração de PDF.
- Auditoria/despachos.
- Reabertura após fechar e após reboot.

## 7) Problemas comuns na VM

- **SmartScreen/WDAC:** executar mesmo assim somente se origem confiável; para política corporativa, usar VM pessoal/lab.
- **App lento na primeira abertura:** normal no primeiro boot (migrations/PGlite/OCR). Aguardar.
- **Tela branca/erro de conexão:** verificar `launcher.log` em `%LOCALAPPDATA%\PontoDigital\logs\launcher.log`.
- **Porta ocupada:** launcher tenta 8080–8084 e depois porta livre; conferir log.
- **Sem aceleração gráfica na VM:** Electron pode ficar mais lento; aumentar RAM/vídeo da VM.
- **Dados não persistem:** confirmar que não está usando pasta temporária; verificar `PONTO_DATA_DIR`/`config.json`.
- **PDF digitalizado não reconhecido:** conferir OCR no diagnóstico; revisar manualmente.

## 8) Comandos úteis (dentro da VM)

```powershell
# Versão do Windows
winver

# Log do launcher
Get-Content "$env:LOCALAPPDATA\PontoDigital\logs\launcher.log" -Tail 80

# Dados locais
Get-ChildItem "$env:LOCALAPPDATA\PontoDigital\data"

# Hash do instalador
Get-FileHash .\Ponto-Digital-Setup-1.0.2.exe -Algorithm SHA256
```
