# Dados fictícios para demonstração

Tudo nesta pasta é **inventado** — nenhum dado real de servidor ou estudante.

| Arquivo | Conteúdo | Usar em |
| --- | --- | --- |
| `servidores-ficticios.xlsx` | 6 servidores (`DEMO0001`–`DEMO0006`), e-mails `servidorN@example.org` (domínio reservado que nunca entrega), CPFs gerados só para passar na validação. Bruno (`DEMO0002`) e Eduarda (`DEMO0005`) acumulam cargo | Servidores → importação |
| `calendario-ficticio-2027.xlsx` | Feriados, Carnaval e recesso de 2027 (`Data` \| `Especificação`) | Calendário acadêmico → importação |
| `folhas-pdf/*.pdf` | Folhas de 02/2027 de Ana, Bruno e Carla, geradas pelo próprio sistema (PDF com texto) | Folhas → Entrada de lote |
| `folha-digitalizada-DEMO0004-2027-02.pdf` | Folha de 02/2027 do Daniel como **imagem** (simula um scanner), sem texto: só é lida por OCR | Folhas → Entrada de lote |

Para gerar as planilhas de novo:

```bash
node scripts/demo/gerar-dados-demo.mjs
```

Os PDFs foram gerados pela tela *Gerar folha em PDF* (servidores importados da
planilha acima, na ordem), e a versão digitalizada é a folha do Daniel
rasterizada em tons de cinza com leve rotação e desfoque.
