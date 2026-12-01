import { useMemo } from 'react';
import { Alert, Box, Button, Paper, Stack, Typography } from '@mui/material';
import { useNavigate, useParams } from 'react-router-dom';
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { DetailHeader } from '../../components/DetailHeader';
import {
  getFluxosXirr,
  getInvestProductsHistory,
  getInvestSummaryByTipologia,
  getInvestTransacoes,
} from '../../data/queries/investimentos';
import { xirr } from '../../data/xirr';
import { formatCurrency, formatDate, formatPercent } from '../../theme/format';

/**
 * Produto (v2 §5.10) — chega-se a partir de Investimentos (toque num
 * produto). Consolida a antiga tab "Por Produto" (v1) por produto
 * individual. TIR por XIRR é regra NOVA da v2 (ver src/data/xirr.ts) —
 * não convergindo, mostra travessão em vez de um número aproximado.
 */
export function Produto() {
  const navigate = useNavigate();
  const params = useParams<{ nome: string }>();
  const nome = decodeURIComponent(params.nome ?? '');

  const { dados, erro } = useMemo(() => {
    try {
      const resumo = getInvestSummaryByTipologia().find((r) => r.investimento === nome) ?? null;
      if (!resumo) return { dados: null, erro: `Sem dados para "${nome}".` };

      const transacoes = getInvestTransacoes({ investimento: nome }); // ordenadas DESC por data
      const transacoesCronologicas = [...transacoes].reverse();
      const historicoValor = getInvestProductsHistory([nome]);

      const tir = xirr(getFluxosXirr(nome, resumo.valorAtual, resumo.dataValorAtual));

      // Capital investido líquido acumulado à data de cada ponto do
      // histórico de valor — segunda série do gráfico (tracejada),
      // cálculo em memória sobre as movimentações já carregadas, não SQL.
      const graficoValorVsInvestido = historicoValor.map((h) => {
        let investidoLiquido = 0;
        for (const t of transacoesCronologicas) {
          if (t.data > h.data) break;
          if (t.tipo === 'Aquisição inicial' || t.tipo === 'Reforço') investidoLiquido += t.valor;
          else if (t.tipo === 'Amortização/venda') investidoLiquido -= t.valor;
        }
        return { data: h.data, valor: h.valor, investido: investidoLiquido };
      });

      const nReforcos = transacoes.filter((t) => t.tipo === 'Reforço').length;
      const ganhoAcumulado = resumo.plRealizado;
      const retornoSimplesPct = resumo.rentabilidadePct;

      return {
        dados: { resumo, tir, graficoValorVsInvestido, nReforcos, ganhoAcumulado, retornoSimplesPct, recentes: transacoes.slice(0, 5) },
        erro: null as string | null,
      };
    } catch (err) {
      return { dados: null, erro: err instanceof Error ? err.message : 'Não foi possível calcular o produto.' };
    }
  }, [nome]);

  return (
    <Box p={2} pb={4}>
      <DetailHeader titulo={nome || 'Produto'} voltarPara="/investimentos" />

      {erro && <Alert severity="warning">{erro}</Alert>}

      {dados && (
        <>
          <Stack direction="row" spacing={3} mb={3}>
            <Box>
              <Typography variant="caption" color="text.secondary">
                Valor atual
              </Typography>
              <Typography variant="h5" fontWeight={700} sx={{ fontVariantNumeric: 'tabular-nums' }}>
                {dados.resumo.valorAtual !== null ? formatCurrency(dados.resumo.valorAtual) : '—'}
              </Typography>
            </Box>
            <Box>
              <Typography variant="caption" color="text.secondary">
                TIR anualizada
              </Typography>
              <Typography
                variant="h5"
                fontWeight={700}
                color={dados.tir !== null ? (dados.tir >= 0 ? 'success.main' : 'error.main') : 'text.disabled'}
              >
                {dados.tir !== null ? formatPercent(dados.tir * 100) : '—'}
              </Typography>
            </Box>
          </Stack>

          {dados.graficoValorVsInvestido.length > 0 && (
            <Box mb={3}>
              <Typography variant="h6" component="h3" gutterBottom>
                Valor vs. capital investido
              </Typography>
              <Paper variant="outlined" sx={{ p: 2 }}>
                <Box sx={{ width: '100%', height: 240 }}>
                  <ResponsiveContainer>
                    <LineChart data={dados.graficoValorVsInvestido} margin={{ top: 8, right: 16, left: 0, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="data" tick={{ fontSize: 10 }} />
                      <YAxis tickFormatter={(v: number) => formatCurrency(v)} width={90} />
                      <Tooltip formatter={(v: number) => formatCurrency(v)} />
                      <Line type="monotone" dataKey="valor" name="Valor" stroke="#2F4A7A" strokeWidth={2} dot={false} />
                      <Line
                        type="monotone"
                        dataKey="investido"
                        name="Capital investido"
                        stroke="#B4531A"
                        strokeWidth={2}
                        strokeDasharray="4 3"
                        dot={false}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </Box>
              </Paper>
            </Box>
          )}

          <Typography variant="h6" component="h3" gutterBottom>
            Fluxos agregados
          </Typography>
          <Paper variant="outlined" sx={{ p: 1.5, mb: 3 }}>
            <Stack spacing={0.75}>
              <Stack direction="row" justifyContent="space-between">
                <Typography variant="body2">Investimento inicial</Typography>
                <Typography variant="body2" fontWeight={600}>
                  {formatCurrency(dados.resumo.capitalInicial)}
                </Typography>
              </Stack>
              <Stack direction="row" justifyContent="space-between">
                <Typography variant="body2">Reforços ({dados.nReforcos})</Typography>
                <Typography variant="body2" fontWeight={600}>
                  {formatCurrency(dados.resumo.reforcos)}
                </Typography>
              </Stack>
              <Stack direction="row" justifyContent="space-between">
                <Typography variant="body2">Amortizações</Typography>
                <Typography variant="body2" fontWeight={600}>
                  {formatCurrency(dados.resumo.amortizado)}
                </Typography>
              </Stack>
              <Stack direction="row" justifyContent="space-between">
                <Typography variant="body2">Dividendos / juros</Typography>
                <Typography variant="body2" fontWeight={600}>
                  {formatCurrency(dados.resumo.juros)}
                </Typography>
              </Stack>
              <Stack direction="row" justifyContent="space-between" sx={{ borderTop: '1px solid', borderColor: 'divider', pt: 0.75 }}>
                <Typography variant="body2">Capital investido líquido</Typography>
                <Typography variant="body2" fontWeight={600}>
                  {formatCurrency(dados.resumo.totalInvestido - dados.resumo.amortizado)}
                </Typography>
              </Stack>
              <Stack direction="row" justifyContent="space-between">
                <Typography variant="body2" fontWeight={700}>
                  Ganho acumulado
                </Typography>
                <Stack alignItems="flex-end">
                  <Typography variant="body2" fontWeight={700} color={dados.ganhoAcumulado >= 0 ? 'success.main' : 'error.main'}>
                    {dados.ganhoAcumulado >= 0 ? '+' : ''}
                    {formatCurrency(dados.ganhoAcumulado)}
                  </Typography>
                  {dados.retornoSimplesPct !== null && (
                    <Typography variant="caption" color="text.secondary">
                      Retorno simples: {formatPercent(dados.retornoSimplesPct)}
                    </Typography>
                  )}
                </Stack>
              </Stack>
            </Stack>
          </Paper>

          <Typography variant="h6" component="h3" gutterBottom>
            Movimentações
          </Typography>
          <Stack spacing={1} mb={1}>
            {dados.recentes.map((t, i) => (
              <Paper key={`${t.data}-${i}`} variant="outlined" sx={{ p: 1.5 }}>
                <Stack direction="row" justifyContent="space-between">
                  <Box>
                    <Typography variant="body2" fontWeight={600}>
                      {t.tipo}
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                      {formatDate(new Date(t.data))}
                      {t.observacoes && ` · ${t.observacoes}`}
                    </Typography>
                  </Box>
                  <Typography variant="body2" fontWeight={700}>
                    {formatCurrency(t.valor)}
                  </Typography>
                </Stack>
              </Paper>
            ))}
          </Stack>
          <Box textAlign="center" mb={3}>
            <Button size="small" onClick={() => navigate('/transacoes', { state: { pesquisa: nome } })}>
              Ver todas as movimentações
            </Button>
          </Box>

          <Alert severity="info">
            <Typography variant="body2">
              A TIR (XIRR) pesa quando cada euro entrou e saiu, não só quanto — por isso difere do retorno simples
              acima, que ignora o tempo. Compras e reforços contam como fluxos negativos, resgates e dividendos como
              positivos, e o valor atual entra como último fluxo na data de avaliação.
            </Typography>
          </Alert>
        </>
      )}
    </Box>
  );
}
