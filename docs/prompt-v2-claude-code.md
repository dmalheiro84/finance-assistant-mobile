# Prompts para o Claude Code — Finance Assistant Mobile v2

Cinco prompts, um por fase. **Dá um de cada vez** e valida antes de passar ao seguinte. Anexa `especificacao_v2.md` no primeiro.

---

## Antes de começar — duas confirmações

Estas duas respostas mudam código. Vale a pena tirá-las a limpo logo na Fase A, com o Claude Code a ler o repo desktop:

1. No `app/core/db.py`, as rendas das unidades arrendadas entram nas receitas da Visão Geral? E nas receitas usadas para a taxa de poupança dos KPIs Avançados?
2. Que tabela e colunas guardam as movimentações de investimento, e os tipos de movimento distinguem compra, reforço, resgate e dividendo?

---

## Fase A — fundação e Resumo

Anexei `especificacao_v2.md`. Copia-o para `docs/especificacao-v2.md` no repo, lê-o por inteiro, e lê também o `CLAUDE.md` da raiz. A v2 substitui a v1 e **não pode perder nenhuma capacidade existente** — a tabela do §4 mapeia cada ecrã da v1 para o seu destino na v2.

Cria o branch `v2` a partir de `main`. A v1 fica em `main` até a Fase E passar.

Implementa a Fase A:

1. **Tokens de design** num ficheiro de tema: as cores do §6, IBM Plex Sans e IBM Plex Mono, modo claro e escuro. `font-variant-numeric: tabular-nums` em todos os números — sem isto a matriz da Fase B não funciona.
2. **Navegação de 5 separadores** (Resumo, Matriz, Transacções, Património, FIRE) e as rotas dos 6 ecrãs de detalhe, com placeholders. Zero separadores aninhados em qualquer ponto.
3. **Resumo** completo conforme §5.1, incluindo o cartão de alertas (que pode ligar a um placeholder nesta fase) e os três maiores desvios face à mediana.

Antes de escreveres as queries, confirma no repo desktop as duas questões acima e diz-me as respostas. Não assumas.

No fim: `npm run build` e `lint` limpos, e os números do Resumo comparados com a v1 para o mesmo `finance.db`.

---

## Fase B — Matriz e Detalhe da célula

Implementa a Matriz (§5.4) e o Detalhe da célula (§5.5), com as regras de cálculo do §7.2.

Pontos onde é fácil errar:

- A cor mede **desvio face à mediana da linha**, não a magnitude do valor. Uma linha estável fica toda branca — é o comportamento certo.
- A mediana é calculada por linha, e cada rubrica tem a sua própria mediana, não herda a do grupo.
- A coluna de rótulos é sticky à esquerda e a de Total sticky à direita; os meses fazem scroll entre elas.
- A expansão de grupo em rubricas acontece dentro da grelha, sem navegação.
- No modo homólogo, uma rubrica sem equivalente no ano anterior mostra travessão, não zero.

O Detalhe da célula tem de produzir a frase que concilia os dois desvios — é o output analítico do ecrã. A lógica: desvio alto face à mediana mas homólogo dentro do limiar significa sazonalidade, e o texto deve dizê-lo.

Valida: o total da matriz tem de ser a despesa pessoal do ano (sem imobiliário), e as colunas mensais têm de somar esse total.

---

## Fase C — Transacções, KPIs avançados, Alertas

Implementa os três ecrãs (§5.6, §5.2, §5.3).

Nas **Transacções**, a transparência das flags é requisito, não detalhe de UI: as linhas `is_poupanca` e `is_controlo` aparecem a tracejado com o motivo escrito da exclusão, nunca escondidas. Listagem virtualizada — são ~14 400 linhas.

Nos **KPIs**, o selo "Apenas pessoal · sem imobiliário" vai no cabeçalho, não numa nota de rodapé. Para anos de 2015–2017, a secção fixo/variável mostra indisponibilidade em vez de valores.

Nos **Alertas**, a classificação é a parte com valor: uma anomalia cujo homólogo está dentro do limiar é sazonalidade e vai para a secção "Explicadas", visualmente distinta. Os orçamentos estão todos a zero em `finance_config.json`, por isso o estado inicial é um vazio que explica isso e oferece a mediana de cada grupo como referência.

---

## Fase D — Património, Imóvel, Investimentos, Produto

Implementa os quatro ecrãs (§5.7 a §5.10).

No **Imóvel**, o P&L mostra os acertos como linha de abatimento com sinal negativo sobre a despesa — nunca somados às rendas. Yield bruta e líquida lado a lado; em ano incompleto, anualiza e di-lo.

No **Produto**, a TIR é XIRR sobre os fluxos datados (§7.2). Implementa Newton-Raphson com bisseção de recurso e, se não convergir, mostra travessão — nunca um número aproximado sem o assinalar. Os produtos terminados usam a data do último resgate como fluxo final.

Validação obrigatória desta fase: escolhe um produto, exporta os seus fluxos, calcula `XIRR` no Excel e compara com o que a app mostra. Diz-me os dois valores.

---

## Fase E — FIRE e polimento

Implementa o FIRE (§5.11) e fecha a v2.

O rendimento passivo soma os resultados **líquidos** das unidades arrendadas (não as rendas brutas) com juros e dividendos. Os acertos já estão refletidos nos resultados líquidos.

Polimento: modo escuro com a escala divergente ainda distinguível por luminosidade, offline, manifest e ícones da PWA.

Antes de propores o merge para `main`, percorre a tabela do §4 ecrã a ecrã e confirma-me que nenhuma capacidade da v1 ficou inacessível. Depois a checklist do §10.
