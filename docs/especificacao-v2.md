# Finance Assistant Mobile — Especificação da v2

**Versão:** 2.0 · Dezembro 2026
**Substitui:** `docs/especificacao.md` (v1)
**Estado:** aprovado para desenvolvimento
**Mockups:** canvas de design "Finance Assistant Mobile — Redesign" (11 artboards, 390×844)

---

## 1. Porquê uma v2

A v1 atingiu paridade funcional com o desktop, mas herdou a sua navegação: quatro módulos, cada um com três ou quatro separadores internos — catorze ecrãs em separadores aninhados num ecrã de seis polegadas. O resultado é uma app onde a informação existe mas não se lê: cada número aparece isolado, sem resposta à pergunta "comparado com quê?".

A v2 **não remove nada**. Reorganiza, e acrescenta as três coisas que faltavam: a matriz categorias × meses, a comparação homóloga, e a rentabilidade real por produto.

## 2. Objetivos

1. Substituir catorze ecrãs em separadores aninhados por cinco separadores de topo e seis ecrãs de detalhe, sem perder nenhuma capacidade da v1.
2. Dar à Análise a vista que o Excel dava e a app não dá: grupos e rubricas à esquerda, meses em cima, desvios visíveis de relance.
3. Permitir comparação com anos anteriores onde faz sentido — matriz, detalhe de célula, KPIs, investimentos.
4. Mostrar a rentabilidade (TIR) por produto de investimento a partir das movimentações datadas.
5. Tornar visíveis as regras invisíveis: Philosophy B, flags de poupança e controlo, acertos como abatimento.

## 3. Não-objetivos

- **Escrita de dados.** A app continua estritamente read-only; o ETL permanece no desktop.
- **AI Insights, Upload & ETL, Configurações.** Fora do âmbito, como na v1.
- **Autenticação OneDrive.** A estrutura MSAL fica atrás de `VITE_AUTH_ENABLED=false`; importação manual continua a ser o fluxo.
- **Reinterpretação de lógica.** Toda a regra existente replica `app/core/db.py` do desktop (ver §7).

## 4. Arquitetura de informação

### Separadores de topo (5)

| Separador | Responde a | Absorve da v1 |
|---|---|---|
| **Resumo** | Como fechou o ano? O que fugiu ao normal? | Dashboard › Visão Geral |
| **Matriz** | Onde foi parar o dinheiro, mês a mês? | Análise › Por Grupo + Por Categoria + Comparação de Anos |
| **Transacções** | Onde está este movimento específico? | Análise › Transacções |
| **Património** | O que é que eu tenho? | Património + Investimentos (módulos inteiros) |
| **FIRE** | Quanto do meu custo de vida já está coberto? | FIRE |

### Ecrãs de detalhe (6)

| Ecrã | Chega-se a partir de | Absorve da v1 |
|---|---|---|
| **KPIs avançados** | Resumo | Dashboard › KPIs Avançados |
| **Alertas** | Resumo | Dashboard › Alertas & Orçamento |
| **Detalhe de célula** | Matriz (toque numa célula), Alertas, Resumo | — (novo) |
| **Imóvel** | Património › Imóveis | Património › P&L por unidade |
| **Investimentos** | Património › Investimentos | Investimentos (Portfolio, Evolução) |
| **Produto** | Investimentos › Produtos | Investimentos › Por Produto + Transacções |

**Regra firme: zero separadores aninhados.** Onde a v1 usava um separador dentro de um módulo, a v2 usa um ecrã com o seu próprio endereço e botão de voltar.

## 5. Ecrãs — requisitos

### 5.1 Resumo (`Main`)

- Cabeçalho: título, seletor de ano, indicador "Dados de DD/MM/AAAA · N movimentos".
- **Saldo do ano** (Visão Geral, `include_imob = true`): valor grande, receitas e despesas por baixo.
- **Sparkline** do saldo mensal; mês mais negativo destacado.
- **Cartão de alertas**: contagem de anomalias por rever + estado dos orçamentos → abre Alertas. Só aparece se houver algo a dizer.
- **"Onde o ano fugiu ao normal"**: os três maiores desvios face à mediana, cada um com o valor, a percentagem e — quando aplicável — a nota de que o homólogo o explica. Cada linha abre o Detalhe da célula.
- **Dois mosaicos**: Taxa de poupança → KPIs avançados; Património → Património.

### 5.2 KPIs avançados (`KPIs`)

- Selo visível **"Apenas pessoal · sem imobiliário"** no cabeçalho. Não é uma nota de rodapé: é a primeira coisa que se lê.
- Quatro indicadores, cada um com o valor homólogo por baixo: taxa de poupança, rácio despesa/receita, despesa média mensal, receita média mensal.
- **Fixo vs. variável**: barra proporcional, valores absolutos, homólogo, e o aviso de fiabilidade 2018+. Para anos de 2015–2017 a secção mostra indisponibilidade em vez de valores.
- **Maiores rubricas do ano**: cinco, com barra proporcional, cada uma abre o Detalhe.

### 5.3 Alertas (`Alertas`)

Três secções, por esta ordem:

1. **Por rever** — anomalias cujo desvio face à mediana excede `anomaly_threshold_pct` **e** que o homólogo não explica. Cada cartão diz o valor, a mediana, a rubrica responsável pelo grosso do desvio, e o valor homólogo.
2. **Explicadas pela sazonalidade** — desvio acima do limiar mas com homólogo dentro dele. Visualmente distintas (teal, não laranja).
3. **Orçamento** — previsto vs. real por grupo. Como os sete orçamentos estão a zero em `finance_config.json`, o estado inicial é um vazio honesto que explica onde os definir, e oferece a mediana de cada grupo como referência entretanto.

### 5.4 Matriz (`Matriz`)

O ecrã central da v2.

- Grelha com **rótulos fixos à esquerda** (coluna sticky) e **meses em scroll horizontal**, mais coluna de Total fixa à direita e linha de Total no fundo.
- **Expansão por grupo**: tocar num grupo mostra as suas rubricas indentadas, sem sair da grelha. Botão "Abrir/Fechar rubricas" para todos.
- **Três modos de leitura** (controlo segmentado):
  - **Valores** — montante, cor pelo desvio face à **mediana da própria linha**.
  - **Variação** — Δ% face ao mês anterior.
  - **vs 2025** — Δ% face ao mesmo mês do ano anterior.
- **Escala de cor divergente** em cinco patamares (ver §7.2). Linhas estáveis ficam brancas — é o comportamento desejado, não uma falha.
- Legenda sempre visível, com texto que muda conforme o modo.
- Tocar numa célula abre o Detalhe dessa célula.

Âmbito: despesa **pessoal**, sem imobiliário (Philosophy B). Indicado no cabeçalho.

### 5.5 Detalhe da célula (`Detalhe`)

- Cabeçalho: grupo · mês, com voltar para a Matriz.
- Valor da célula, desvio face à mediana, e o ano inteiro do grupo em barras com o mês selecionado destacado.
- **Comparação homóloga**: três barras (ano atual, −1, −2) com valores.
- **Leitura escrita**: uma frase que concilia os dois desvios ("+71 % face à mediana, mas só +9 % face a Setembro de 2025"). É o output analítico do ecrã, não decoração.
- **Composição** por rubrica, com barras proporcionais.
- **Transacções** que compõem a célula, com campo de pesquisa.

### 5.6 Transacções (`Transacoes`)

- Pesquisa por descrição, rubrica e valor.
- Filtros em chips com scroll horizontal: período, tipo, grupo, e um chip **"Incluir neutros"** ligado por omissão.
- Contagem de resultados e total, com ordenação.
- Cartões compactos (não linhas de tabela): descrição, valor, data · grupo › rubrica · fixa/variável.
- **Transparência das flags** — requisito, não detalhe:
  - `is_poupanca` e `is_controlo`: cartão a tracejado, texto esbatido, etiqueta a dizer porque não conta.
  - `is_imobiliario`: etiqueta "fora dos KPIs pessoais".
  - Acertos: etiqueta "abate à despesa, não conta como receita".
- Listagem virtualizada ou paginada — são ~14 400 linhas.

### 5.7 Património (`Patrimonio`)

- Total de **ativos brutos** com barra de composição e legenda em quatro classes.
- Aviso explícito de que crédito habitação e financiamento do Volvo não estão deduzidos, e porquê (não existem na base).
- **Imóveis**: habitação própria separada visualmente dos arrendados; cada arrendado mostra renda anual e yield líquida e abre o ecrã Imóvel.
- **Investimentos**: cartão com contagem ativos/terminados → abre Investimentos.
- **Veículos e contas**: lista simples a partir de `finance_config.json` + contas líquidas.

### 5.8 Imóvel (`Imovel`)

- Valor de mercado e ano de aquisição.
- **Yield bruta e líquida** lado a lado, com o valor anual de cada.
- Renda mensal recebida em barras, com meses vagos visíveis quando existirem.
- **P&L da unidade**: rendas recebidas, despesas discriminadas, **acertos como linha de abatimento** (sinal negativo sobre a despesa), despesa líquida, resultado líquido.
- Nota a explicar porque os acertos não são receita.
- Ligação para as movimentações da unidade.

### 5.9 Investimentos (`Investimentos`)

- Carteira total à data de avaliação, variação no ano, e três números: **TIR anual**, investido, ganho.
- Gráfico de evolução.
- Ativos / terminados.
- **Fecho de cada ano** (últimos 5) em barras — comparação histórica que não depende de fluxos.
- Composição por classe.
- **Produtos** com TIR por linha, ordenáveis por TIR ou valor, incluindo terminados; cada um abre o ecrã Produto.
- Nota: Disponibilidades DO excluídas, conforme regra do desktop.

### 5.10 Produto (`Produto`)

- Valor atual e **TIR anualizada**.
- Gráfico de **valor vs. capital investido** (duas séries, a segunda tracejada).
- **Fluxos agregados**: investimento inicial, reforços (com contagem), amortizações, dividendos, capital investido líquido, ganho acumulado com retorno simples.
- **Movimentações** datadas, as cinco mais recentes, com ligação para todas.
- **Como é calculada a TIR** — explicação em duas frases, incluindo porque diverge do retorno simples.

### 5.11 FIRE (`Fire`)

- **Cobertura atual** em percentagem, barra de progresso, rendimento passivo vs. despesa anual.
- Tradução do que falta: valor anual em falta e capital equivalente a 4 % de taxa de levantamento.
- **De onde vem**: arrendamento líquido (com as três unidades discriminadas, abre Imóvel) e juros/dividendos (abre Investimentos).
- Nota a explicar que entram rendas **líquidas**, não brutas, e que os acertos já estão refletidos.
- **Trajetória** da cobertura nos últimos cinco anos.

## 6. Design

### Tokens

| Token | Valor | Uso |
|---|---|---|
| `--paper` | `#FAFAF9` | fundo da app |
| `--surface` | `#FFFFFF` | cartões, cabeçalho, células |
| `--ink` | `#14171A` | texto principal |
| `--ink-2` | `#3C424A` | texto secundário |
| `--ink-3` | `#5A6169` | legendas |
| `--rule` | `#E4E5E1` | separadores |
| `--rule-soft` | `#EFF0EC` | linhas internas de tabela |
| `--teal` | `#0F6E6E` | abaixo do normal, positivo |
| `--teal-deep` | `#0A5151` | texto sobre fundo teal |
| `--rust` | `#B4531A` | acima do normal, negativo |
| `--rust-deep` | `#7A3509` | texto sobre fundo rust |
| `--indigo` | `#2F4A7A` | ligações, imóveis |

Escala divergente das células: `#CFE4E0` · `#E6F0EE` · `#FFFFFF` · `#FBECE2` · `#F6D9C4`.

### Tipografia

- **IBM Plex Sans** (400/500/600) para interface.
- **IBM Plex Mono** (400/500/600) exclusivamente para células numéricas da matriz.
- `font-variant-numeric: tabular-nums` em **todos** os números. Sem isto as colunas não alinham e a matriz perde o propósito.

### Regras de ecrã

- Alvos de toque ≥ 44 px, incluindo linhas de tabela expansíveis.
- Números em formato pt-PT: `1 234,56 €`, separador de milhares com espaço fino.
- Datas `DD/MM/AAAA`.
- Modo escuro: tokens redefinidos, mantendo a escala divergente distinguível por luminosidade além do tom.
- A cor nunca é o único canal: todo o estado codificado por cor tem também texto ou posição.

## 7. Regras de cálculo

### 7.1 Herdadas — não reinterpretar

Replicar `app/core/db.py` do repo desktop exatamente, conforme `CLAUDE.md`:

- `is_poupanca = 1` e `is_controlo = 1` sobrepõem-se a `tipo` e saem de todos os cálculos.
- Philosophy B: Visão Geral inclui imobiliário; análise fina exclui `is_imobiliario = 1`.
- Acertos de inquilino abatem à despesa, nunca somam à receita.
- Fixo/variável fiável apenas de 2018 em diante.
- Portfólio: soma dos valores mais recentes por produto **na data global mais recente**, excluindo Disponibilidades DO e a linha-resumo "Portfolio".
- Estado ativo/terminado pelo último valor do produto.

### 7.2 Novas

**Desvio face à mediana (modo Valores).** Para cada linha, `mediana` dos meses com dados. `desvio = (valor − mediana) / mediana × 100`. Patamares: `≥ +60 %` muito acima · `+20 a +60 %` acima · `−20 a +20 %` normal · `−20 a −40 %` abaixo · `≤ −40 %` muito abaixo. Mediana zero ⇒ célula neutra.

**Variação mensal.** `(valor − mês anterior) / mês anterior × 100`. Primeiro mês e divisor zero ⇒ travessão.

**Homólogo.** `(valor − mesmo mês do ano anterior) / esse valor × 100`. Sem ano anterior ⇒ travessão.

**Anomalia.** `|desvio face à mediana| > anomaly_threshold_pct` (25, lido de `finance_config.json`). Classificada como **explicada pela sazonalidade** quando `|homólogo| ≤ anomaly_threshold_pct`; caso contrário, **por rever**.

**TIR por produto.** XIRR sobre os fluxos datados: compras e reforços negativos, resgates e dividendos positivos, valor atual como fluxo final na data de avaliação. Newton-Raphson com bisseção de recurso; não convergindo, mostrar travessão e não um número errado. Produtos terminados usam a data do último resgate como fluxo final.

**TIR da carteira.** O mesmo cálculo sobre os fluxos agregados de todos os produtos.

**Yield.** Bruta = renda anual ÷ `valor_mercado`. Líquida = resultado líquido anual ÷ `valor_mercado`, sendo o resultado líquido = rendas − (despesas da unidade − acertos). Em ano incompleto, anualizar e dizê-lo.

**FIRE.** Rendimento passivo = soma dos resultados líquidos das unidades arrendadas + juros e dividendos recebidos. Despesa a cobrir = despesa pessoal anualizada. Capital em falta = (despesa − passivo) ÷ 0,04.

## 8. Faseamento

| Fase | Entrega | Validação |
|---|---|---|
| **A** | Tokens, tipografia, navegação de 5 separadores, Resumo | Resumo bate certo com a v1 |
| **B** | Matriz (3 modos, expansão) e Detalhe da célula | Totais da matriz = despesa pessoal; homólogo confere com 2025 |
| **C** | Transacções, KPIs avançados, Alertas | Flags visíveis e corretas; KPIs batem com a v1 |
| **D** | Património, Imóvel, Investimentos, Produto | P&L por unidade e TIR conferidos à mão num produto |
| **E** | FIRE, modo escuro, offline, polimento | App completa validada lado a lado com o desktop |

Cada fase é um PR próprio, validado antes da seguinte. A v1 permanece em `main` até a Fase E passar.

## 9. Questões em aberto

- **Bloqueante — receitas pessoais.** Os mockups assumem que as rendas estão fora das receitas pessoais, deixando ~71 500 € de receita pessoal contra 73 233 € totais. Se na v1 as rendas entram nas receitas da Visão Geral, a taxa de poupança pessoal dos KPIs muda. Confirmar em `db.py` antes da Fase C.
- **Bloqueante — movimentações de investimento.** Confirmar nomes de tabela e colunas (data, tipo de movimento, montante, produto) e que os tipos distinguem compra, reforço, resgate e dividendo. Sem essa distinção a TIR calcula-se na mesma, mas os fluxos agregados do ecrã Produto não.
- Não bloqueante — valor de fecho anual da carteira: confirmar se se obtém da data mais próxima de 31/12 de cada ano.
- Não bloqueante — meses vagos no arrendamento: confirmar se são distinguíveis de meses sem registo.

## 10. Critérios de aceitação

- [ ] Nenhuma capacidade da v1 inacessível na v2 (percorrer a tabela do §4 ecrã a ecrã).
- [ ] Zero separadores aninhados.
- [ ] Todos os totais batem certo com a app desktop para o mesmo `finance.db`.
- [ ] Philosophy B verificável na interface: Resumo com imobiliário, KPIs com selo "apenas pessoal".
- [ ] Linhas de poupança e controlo visíveis nas Transacções, com motivo escrito.
- [ ] Matriz utilizável com uma mão: rótulos fixos, meses em scroll, células com alvo ≥ 44 px.
- [ ] TIR de um produto conferida à mão contra `XIRR` no Excel.
- [ ] Interface integral em PT-PT.
- [ ] `npm run build` e `lint` sem erros; nenhum dado real no repositório.

## Apêndice — adições ao `CLAUDE.md`

Acrescentar à secção de regras de dados:

```
## Semântica da matriz (v2)
- A cor das células mede desvio face à MEDIANA DA LINHA, nunca a magnitude do valor
- Três modos: Valores, Variação (mês anterior), Homólogo (mesmo mês do ano anterior)
- Anomalia = |desvio vs mediana| > anomaly_threshold_pct E |homólogo| > anomaly_threshold_pct
  Se o homólogo está dentro do limiar, é sazonalidade e vai para "Explicadas"

## TIR (v2)
- XIRR sobre fluxos datados; entradas negativas, saídas e dividendos positivos,
  valor atual como fluxo final
- Não convergindo, mostrar travessão — nunca um número aproximado sem o dizer
- A TIR difere do retorno simples por design: pesa quando cada euro entrou

## Transparência de flags (v2)
- Linhas is_poupanca / is_controlo NUNCA são escondidas da lista de transacções
- São mostradas a tracejado com o motivo escrito da exclusão
- Esconder sem explicar é o que torna os totais difíceis de confiar
```
