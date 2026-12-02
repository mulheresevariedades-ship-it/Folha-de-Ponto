# Ponto Digital numa VM Windows 10 (VirtualBox ou VMware)

Guia para preparar a máquina virtual da apresentação, instalar o sistema e
validar que tudo funciona **antes** do dia. Cada item do checklist tem uma
coluna *Resultado* para você preencher **depois de executar** — não marque
nada como aprovado sem ter feito o teste na VM.

## 1. O que você precisa

- VirtualBox 7 ou VMware Workstation Player 17 no seu computador.
- Uma imagem (ISO) do Windows 10 x64. A Microsoft disponibiliza a ISO na página
  oficial de download do Windows 10 (ferramenta de criação de mídia). Sem
  ativação, o Windows funciona normalmente para a demonstração (só mostra a
  marca d'água "Ativar o Windows").
- O instalador `Ponto-Digital-Setup-<versão>.exe` da página de releases.
- A pasta [`demo/`](../demo/) deste repositório (dados fictícios).

## 2. Criar a VM

| Configuração | Valor recomendado |
| --- | --- |
| Sistema | Windows 10 (64-bit) |
| Processadores | 2 vCPUs |
| Memória | 4096 MB |
| Disco | 50 GB, dinâmico |
| Vídeo | 128 MB; resolução 1366×768 ou maior (fica bom no projetor) |
| Rede | NAT (para baixar o instalador); depois será desligada no teste offline |

**VirtualBox:** *Nova* → nome `Win10-PontoDigital`, ISO do Windows 10, tipo
*Microsoft Windows*, versão *Windows 10 (64-bit)* → memória e CPUs acima →
disco de 50 GB → *Finalizar*. Instale o Windows normalmente (crie uma conta
local, ex.: `apresentacao`). Depois, *Dispositivos → Inserir imagem de CD dos
Adicionais para Convidado* e instale os Guest Additions (melhora o vídeo e
libera a pasta compartilhada).

**VMware Player:** *Create a New Virtual Machine* → ISO do Windows 10 →
*Windows 10 x64* → 50 GB → *Customize Hardware*: 4 GB e 2 processadores →
instale o Windows → *Player → Manage → Install VMware Tools*.

> **Dica:** ao terminar a instalação do Windows, tire um **snapshot**
> ("Windows limpo"). Se algo der errado, volte a ele e repita a instalação do
> Ponto Digital em minutos.

## 3. Levar os arquivos para a VM

Escolha um jeito:

- **Download direto na VM:** abra o navegador da VM em
  `https://github.com/mulheresevariedades-ship-it/Folha-de-Ponto/releases/tag/v1.0.3`
  (release candidata/pré-release) e baixe o `.exe`. Baixe também o repositório
  em *Code → Download ZIP* para ter a pasta `demo/`.
- **Pasta compartilhada:** VirtualBox → *Configurações → Pastas Compartilhadas*;
  VMware → *Settings → Options → Shared Folders*. Copie os arquivos para
  `C:\Users\<usuário>\Downloads` dentro da VM.

Deixe a pasta `demo` em `C:\Users\<usuário>\Documents\demo` (fica fácil achar
na hora de escolher os arquivos).

## 4. Instalar

1. Dê duplo clique em `Ponto-Digital-Setup-<versão>.exe`.
2. Se aparecer "O Windows protegeu o computador": **Mais informações →
   Executar assim mesmo**.
3. Avance com as opções padrão e clique em **Instalar** → **Concluir**. O app
   abre sozinho.

## 5. Checklist de validação

Execute na ordem. Anote data, versão do instalador e o build do Windows
(`winver`).

| # | Verificação | Como testar | Esperado | Resultado |
| --- | --- | --- | --- | --- |
| 1 | Instalação | Rodar o `.exe` como acima | Instala sem pedir senha de administrador; cria o atalho **Ponto Digital** na Área de Trabalho e no Menu Iniciar | |
| 2 | Inicialização | Duplo clique no atalho | Tela de abertura e, em poucos segundos, a janela do sistema com "Visão geral" | |
| 3 | Frontend ↔ backend | No topo, à direita | "Edição disponível nesta sessão" (o backend respondeu e a trava foi obtida) | |
| 4 | Banco de dados | Servidores → importar `demo\servidores-ficticios.xlsx` → Validar → Confirmar | Resumo "6 Novos" e depois "6 registro(s)" na lista | |
| 5 | Cadastro e consulta | *Novo cadastro* com CPF `123` → Salvar; depois sem CPF e matrícula `DEMO0007` → Salvar; buscar `DEMO0003` | CPF inválido recusado com mensagem; cadastro válido salvo; a busca mostra só "Carla Dias Fictícia" | |
| 6 | Geração de folha/relatório | Calendário → importar `demo\calendario-ficticio-2027.xlsx`; Folhas → Gerar PDF para um servidor em 02/2027 → *Baixar PDF* | A folha aparece com Carnaval em 08–10/02 e fins de semana marcados; o PDF é salvo em Downloads | |
| 7 | Leitura de PDF | Entrada de lote → os 3 PDFs de `demo\folhas-pdf` + `demo\folha-digitalizada-DEMO0004-2027-02.pdf` → Analisar lote → Confirmar | 3 lidas por "Texto do PDF" (~98%) e 1 por OCR (vai para revisão); competência 02/2027 mostra as folhas | |
| 8 | Sem internet | Desligue a rede da VM (VirtualBox: *Dispositivos → Rede → desmarcar Conectar cabo*; VMware: desmarcar *Connected*). Feche e abra o app. Repita os itens 6 e 7 com outro servidor | Tudo funciona igual, inclusive o OCR | |
| 9 | Fechar e reabrir | Feche a janela (X). Abra o *Gerenciador de Tarefas*: não deve sobrar `node.exe` do Ponto Digital. Abra o app de novo | Os dados continuam lá e a edição fica disponível em poucos segundos | |
| 10 | Reiniciar o Windows | *Iniciar → Reiniciar*. Abra o app | Servidores, calendário e folhas continuam cadastrados | |
| 11 | Mensagem de erro | Abra o app duas vezes seguidas (duplo clique no atalho com ele aberto) | Não abre um segundo sistema: a janela existente vem para a frente | |
| 12 | Despacho sem SMTP | Folhas 02/2027 → *Revisar* "Bruno Carvalho Exemplo" → *Confirmar documento*; Despachos → *Enviar pendentes* → OK | Status *Erro* com "SMTP não configurado"; nenhum e-mail sai | |

Se algum item falhar, anote a mensagem exibida e copie o arquivo
`%LOCALAPPDATA%\PontoDigital\logs\launcher.log`.

## 6. Preparar para o dia da apresentação

1. Faça a validação completa acima pelo menos **um dia antes**.
2. Para a demonstração começar com o banco vazio: feche o app e apague
   `%LOCALAPPDATA%\PontoDigital\data` (isso apaga **todos** os dados da VM).
   Ou deixe os dados carregados se preferir mostrar o sistema já em uso.
3. Tire um snapshot "Pronto para apresentar".
4. Deixe abertos: o Explorador de Arquivos em `Documents\demo` e outro em
   `%LOCALAPPDATA%\PontoDigital\data` (para mostrar o armazenamento local).
5. Desligue a rede da VM antes de começar, para mostrar que funciona offline.
6. Siga o [roteiro de apresentação](ROTEIRO-APRESENTACAO.md).
