import { useMemo, useState } from 'react';
import { Alert, Box, Card, CardActionArea, Paper, Stack, ToggleButton, ToggleButtonGroup, Typography } from '@mui/material';
import { useNavigate } from 'react-router-dom';
import { Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { DetailHeader } from '../../components/DetailHeader';
import { KpiCard } from '../../components/KpiCard';
import { InvestmentByTypeChart } from '../../components/InvestmentByTypeChart';
import {
  getFluxosXirr,
  getInvestPortfolioHistory,
  getInvestSummaryByTipologia,
  getPortfolioTotalReal,
} from '../../data/queries/investimentos';
import { xirr } from '../../data/xirr';
import { formatCurrency, formatPercent } from '../../theme/format';

type Ordenacao = 'tir' | 'valor';

/**
 * Investimentos (v2 §5.9) — substitui o módulo Investimentos (v1, 4
 * tabs: Portfolio/Evolução/Por Produto/Transacções). Portfólio total =
 * getPortfolioTotalReal() sempre (soma dos últimos valores individuais
 * na data mais recente COM dados, nunca uma soma alternativa — ver
 * CLAUDE.md). TIR por XIRR é regra NOVA da v2 (ver src/data/xirr.ts),
 * sem equivalente no desktop.
 */
export function InvestimentosDetail() {
  const navigate = useNavigate();
  const [ordenacao, setOrdenacao] = useState<Ordenacao>('valor');

  const { dados, erro } = useMemo(() => {
    try {
      const portfolioReal = getPortfolioTotalReal();
      const resumo = getInvestSummaryByTipologia();
      const historico = getInvestPortfolioHistory();

      const nAtivos = resumo.filter((r) => r.status === 'Ativo').length;
      const nTerminados = resumo.filter((r) => r.status === 'Terminado').length;
      const totalInvestido = resumo.reduce((s, r) => s + r.totalInvestido, 0);
      const ganho = resumo.reduce((s, r) => s + r.plRealizado, 0);

      const anoAtual = portfolioReal.data ? new Date(portfolioReal.data).getFullYear() : new Date().getFullYear();
      const baseline = [...historico].filter((h) => h.ano < anoAtual).sort((a, b) => (a.data < b.data ? 1 : -1))[0] ?? null;
      const variacaoAno = baseline ? portfolioReal.total - baseline.portfolioTotal : null;
      const variacaoAnoPct = baseline && baseline.portfolioTotal > 0 ? (variacaoAno! / baseline.portfolioTotal) * 100 : null;

      // TIR da carteira: todos os fluxos de todos os produtos combinados
      // (mesma convenção da TIR por produto — ver getFluxosXirr), mais o
      // valor atual do portfólio como fluxo final único. Agregação ao
      // nível da carteira sobre a mesma metodologia, sem equivalente no
      // desktop (TIR é conceito novo da v2).
      const fluxosCarteira = resumo.flatMap((r) => getFluxosXirr(r.investimento, null, null));
      if (portfolioReal.total > 0 && portfolioReal.data) {
        fluxosCarteira.push({ data: portfolioReal.data, valor: portfolioReal.total });
      }
      const tirCarteira = xirr(fluxosCarteira);

      const fechoAnual = Array.from(
        historico.reduce((mapa, h) => {
          const atual = mapa.get(h.ano);
          if (!atual || h.data > atual.data) mapa.set(h.ano, h);
          return mapa;
        }, new Map<number, (typeof historico)[number]>()),
      )
        .map(([ano, h]) => ({ ano, valor: h.portfolioTotal }))
        .sort((a, b) => a.ano - b.ano)
        .slice(-5);

      const composicaoPorClasse = Object.entries(portfolioReal.porTipologia)
        .map(([tipologia, valor]) => ({ tipologia, valor }))
        .sort((a, b) => b.valor - a.valor);

      const produtosComTir = resumo.map((r) => ({
        ...r,
        tir: xirr(getFluxosXirr(r.investimento, r.valorAtual, r.dataValorAtual)),
      }));
      const produtosOrdenados = [...produtosComTir].sort((a, b) => {
        if (ordenacao === 'tir') {
          if (a.tir === null && b.tir === null) return 0;
          if (a.tir === null) return 1;
          if (b.tir === null) return -1;
          return b.tir - a.tir;
        }
        return (b.valorAtual ?? b.totalInvestido) - (a.valorAtual ?? a.totalInvestido);
      });

      return {
        dados: {
          portfolioReal,
          nAtivos,
          nTerminados,
          totalInvestido,
          ganho,
          variacaoAno,
          variacaoAnoPct,
          tirCarteira,
          historico,
          fechoAnual,
          composicaoPorClasse,
          produtosOrdenados,
        },
        erro: null as string | null,
      };
    } catch (err) {
      return { dados: null, erro: err instanceof Error ? err.message : 'Não foi possível calcular os investimentos.' };
    }
  }, [ordenacao]);

  return (
    <Box p={2} pb={4}>
      <DetailHeader titulo="Investimentos" voltarPara="/patrimonio" />

      {erro && <Alert severity="warning">{erro}</Alert>}

      {dados && (
        <>
          <Card variant="outlined" sx={{ p: 2, mb: 2 }}>
            <Typography variant="caption" color="text.secondary">
              Carteira total{dados.portfolioReal.data ? ` (${dados.portfolioReal.data})` : ''}
            </Typography>
            <Typography variant="h4" component="p" fontWeight={700} sx={{ fontVariantNumeric: 'tabular-nums' }}>
              {formatCurrency(dados.portfolioReal.total)}
            </Typography>
            {dados.variacaoAno !== null && (
              <Typography variant="body2" color={dados.variacaoAno >= 0 ? 'success.main' : 'error.main'}>
                {dados.variacaoAno >= 0 ? '+' : ''}
                {formatCurrency(dados.variacaoAno)} no ano
                {dados.variacaoAnoPct !== null && ` (${formatPercent(dados.variacaoAnoPct)})`}
              </Typography>
            )}
            <Typography variant="caption" color="text.secondary" display="block" mt={0.5}>
              Exclui sempre Disponibilidades DO.
            </Typography>
          </Card>

          <Stack direction="row" spacing={1.5} flexWrap="wrap" useFlexGap mb={3}>
            <KpiCard
              label="TIR anual da carteira"
              value={dados.tirCarteira !== null ? formatPercent(dados.tirCarteira * 100) : '—'}
              color={dados.tirCarteira !== null && dados.tirCarteira >= 0 ? 'success.main' : 'error.main'}
              tooltip="XIRR sobre todos os fluxos de todos os produtos combinados, mais o valor atual da carteira como fluxo final."
            />
            <KpiCard label="Investido" value={formatCurrency(dados.totalInvestido)} />
            <KpiCard
              label="Ganho"
              value={`${dados.ganho >= 0 ? '+' : ''}${formatCurrency(dados.ganho)}`}
              color={dados.ganho >= 0 ? 'success.main' : 'error.main'}
            />
          </Stack>

          {dados.historico.length > 0 && (
            <Box mb={3}>
              <Typography variant="h6" component="h3" gutterBottom>
                Evolução do portfólio
              </Typography>
              <Paper variant="outlined" sx={{ p: 2 }}>
                <Box sx={{ width: '100%', height: 220 }}>
                  <ResponsiveContainer>
                    <LineChart data={dados.historico} margin={{ top: 8, right: 16, left: 0, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="data" tick={{ fontSize: 10 }} />
                      <YAxis tickFormatter={(v: number) => formatCurrency(v)} width={90} />
                      <Tooltip formatter={(v: number) => formatCurrency(v)} />
                      <Line type="monotone" dataKey="portfolioTotal" stroke="#2F4A7A" strokeWidth={2} dot={false} />
                    </LineChart>
                  </ResponsiveContainer>
                </Box>
              </Paper>
            </Box>
          )}

          <Stack direction="row" spacing={2} mb={3}>
            <Paper variant="outlined" sx={{ p: 1.5, flex: 1, textAlign: 'center' }}>
              <Typography variant="h6" fontWeight={700} color="success.main">
                {dados.nAtivos}
              </Typography>
              <Typography variant="caption" color="text.secondary">
                Ativos
              </Typography>
            </Paper>
            <Paper variant="outlined" sx={{ p: 1.5, flex: 1, textAlign: 'center' }}>
              <Typography variant="h6" fontWeight={700} color="text.secondary">
                {dados.nTerminados}
              </Typography>
              <Typography variant="caption" color="text.secondary">
                Terminados
              </Typography>
            </Paper>
          </Stack>

          {dados.fechoAnual.length > 0 && (
            <Box mb={3}>
              <Typography variant="h6" component="h3" gutterBottom>
                Fecho de cada ano
              </Typography>
              <Typography variant="caption" color="text.secondary" display="block" mb={1}>
                Comparação histórica a partir do valor da carteira — não depende de fluxos.
              </Typography>
              <Box sx={{ width: '100%', height: 200 }}>
                <ResponsiveContainer>
                  <BarChart data={dados.fechoAnual} margin={{ top: 8, right: 16, left: 0, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="ano" />
                    <YAxis tickFormatter={(v: number) => formatCurrency(v)} width={90} />
                    <Tooltip formatter={(v: number) => formatCurrency(v)} />
                    <Bar dataKey="valor" fill="#0F6E6E" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </Box>
            </Box>
          )}

          {dados.composicaoPorClasse.length > 0 && (
            <Box mb={3}>
              <Typography variant="h6" component="h3" gutterBottom>
                Composição por classe
              </Typography>
              <InvestmentByTypeChart data={dados.composicaoPorClasse} />
            </Box>
          )}

          <Stack direction="row" justifyContent="space-between" alignItems="center" mb={1}>
            <Typography variant="h6" component="h3">
              Produtos
            </Typography>
            <ToggleButtonGroup size="small" exclusive value={ordenacao} onChange={(_, v: Ordenacao | null) => v && setOrdenacao(v)}>
              <ToggleButton value="valor">Valor</ToggleButton>
              <ToggleButton value="tir">TIR</ToggleButton>
            </ToggleButtonGroup>
          </Stack>
          <Stack spacing={1}>
            {dados.produtosOrdenados.map((p) => (
              <Card key={p.investimento} variant="outlined">
                <CardActionArea onClick={() => navigate(`/produto/${encodeURIComponent(p.investimento)}`)} sx={{ p: 1.5 }}>
                  <Stack direction="row" justifyContent="space-between" alignItems="flex-start">
                    <Box sx={{ minWidth: 0 }}>
                      <Typography variant="body2" fontWeight={600} noWrap>
                        {p.investimento}
                      </Typography>
                      <Typography variant="caption" color={p.status === 'Ativo' ? 'success.main' : 'text.secondary'}>
                        ● {p.status} {p.tipologia && `· ${p.tipologia}`}
                      </Typography>
                    </Box>
                    <Stack alignItems="flex-end">
                      <Typography variant="body2" fontWeight={700}>
                        {formatCurrency(p.valorAtual ?? p.totalInvestido)}
                      </Typography>
                      <Typography variant="caption" color={p.tir !== null && p.tir >= 0 ? 'success.main' : 'error.main'}>
                        TIR: {p.tir !== null ? formatPercent(p.tir * 100) : '—'}
                      </Typography>
                    </Stack>
                  </Stack>
                </CardActionArea>
              </Card>
            ))}
          </Stack>
        </>
      )}
    </Box>
  );
}
