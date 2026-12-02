# Cola da apresentação — 02/12/2026 (15 minutos de preparo)

> Leia isto antes de abrir o projetor. É curto de propósito.

## 1. Frase de abertura (diga exatamente isto)

> “Este é o **Ponto Digital v1.0.3**, publicado como **pré-release**. Ele
> **recebe, confere, arquiva e despacha folhas de ponto em PDF** — não é
> relógio de ponto, não tem login e não calcula horas. A validação funcional
> completa foi feita em **Windows 11 Pro**: **22/22** verificações do app
> instalado, **97/97** testes de API, **20/20** de desktop e **3/3** de smoke.
> A instalação em **VM Windows 10** está documentada como **não concluída**:
> a VM chegou a aplicar a imagem do Windows, mas travou no primeiro reboot por
> um defeito do acelerador WHPX e caiu na recuperação do Windows. **Não vou
> afirmar que validei em Windows 10** — o roteiro e o script para essa VM estão
> no repositório.”

Isso resolve a pergunta mais perigosa da banca sem perder credibilidade.

## 2. O que está provado (Windows 11 Pro, build 26300)

| # | Item dos 12 | Resultado real | Onde está a evidência |
| --- | --- | --- | --- |
| 1 | Abrir o aplicativo | APROVADO | `dist-installer/smoke-logs/launcher-run-*.log` |
| 2 | Instalação pelo `.exe` | APROVADO (`exit 0`) | relatório, seção 4 |
| 3 | Atalho na área de trabalho | APROVADO (NSIS, por usuário) | relatório, seção 4 |
| 4 | Backend sobe sozinho | APROVADO (porta 8080) | log `Backend pronto na porta` |
| 5 | Interface Electron montada | APROVADO (`aplicação montada: 1`) | log do launcher |
| 6 | Login / autenticação | **NÃO APLICÁVEL** (não existe por requisito) | `APRESENTACAO_WINDOWS10_VM.md` |
| 7 | Criar e consultar registros | APROVADO (HTTP 201 / 200) | relatório, seção 4 |
| 8 | Registrar entrada/saída | **NÃO APLICÁVEL** (não é relógio de ponto) | idem |
| 9 | Calcular horas | **NÃO APLICÁVEL** (a folha chega pronta em PDF) | idem |
| 10 | Gerar/exportar folha em PDF | APROVADO (6.207 bytes, `%PDF-` válido) | relatório, seção 4 |
| 11 | Operação offline | **PARCIAL**: backend, banco e OCR são 100% locais; o teste formal com a rede desligada na VM Win10 **não foi executado** | relatório |
| 12 | Reiniciar e manter os dados (PGlite) | **PARCIAL**: fechar/reabrir mantém os dados (APROVADO); reboot da máquina **não foi executado** | relatório, seção 4 |

**Resumo para falar:** “Dos 12 itens, **8 são aplicáveis** ao escopo real;
**7 foram aprovados** e **1 é parcial** (offline formal). Os outros **3 não se aplicam**
porque o sistema não tem login, não registra ponto e não calcula horas.”

> Ajuste os números se preferir: o importante é **não dizer “12/12”**.

## 3. Demonstração de 3 minutos (só o que funciona)

1. Abra o Ponto Digital pelo **atalho** (não pelo terminal).
2. Mostre o **dashboard** e a lista de competências.
3. Importe **um PDF** de `demo/folhas-pdf/` (texto) e **um digitalizado**
   (para mostrar o OCR).
4. Abra a folha conferida e mostre o **PDF oficial gerado**
   (`Nome_do_servidor-AAAA-MM.pdf`).
5. Feche o app, **reabra**, e mostre que o registro continua lá (persistência).
6. Se perguntarem de internet: “roda local; não depende de nuvem”.

## 4. Perguntas prováveis e respostas curtas

- **“Funciona no Windows 10?”**
  “O código e o instalador são os mesmos; a validação formal em Win10 está
  pendente. A VM chegou a aplicar a imagem, mas o WHPX travou no reboot e ela
  entrou em recuperação. Preferi **não maquiar** o resultado.”
- **“Por que pré-release?”**
  “Exatamente por causa dessa pendência de Win10. Quando a VM fechar os 12
  itens, promo vo a estável.”
- **“Tem login?”** “Não, por requisito: acesso livre na rede interna.”
- **“Calcula horas?”** “Não; a folha é preenchida pelo servidor e chega em PDF.”
- **“SmartScreen?”** “O `.exe` não é assinado (`NotSigned`); aparece o aviso
  padrão. Na apresentação, clique em *Mais informações → Executar assim mesmo*.”
- **“Onde baixo?”**
  `github.com/mulheresevariedades-ship-it/Folha-de-Ponto/releases/tag/v1.0.3`
  (pré-release). SHA-256 do `.exe`: `7662a94b00097748b4b67984f3eaa44ccc0423c3f59a524ffa78fb4f44b56154`.

## 5. O que NÃO dizer

- ❌ “Validado em Windows 10.” → ✅ “Validado em Windows 11; Win10 pendente.”
- ❌ “12 de 12 testes.” → ✅ “8 aplicáveis, 7 aprovados e 1 parcial.”
- ❌ “É um relógio de ponto.” → ✅ “É um conferenciador de folhas em PDF.”
- ❌ “Já está estável.” → ✅ “Está como pré-release candidata.”

## 6. Se a banca pedir a VM ao vivo

Não tente nesta apresentação: a VM está em recuperação e o host é um notebook
que suspende sozinho. Diga que o procedimento automatizado está em
`docs/VM-WINDOWS10.md` e que a execução fica registrada como **NÃO EXECUTADA**
no relatório — sem inventar aprovação.
