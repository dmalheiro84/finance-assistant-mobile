import { useMemo } from 'react';
import { Alert, Box, Paper, Stack, Typography } from '@mui/material';
import { useNavigate, useParams } from 'react-router-dom';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { DetailHeader } from '../../components/DetailHeader';
import { useConfig } from '../../data/ConfigContext';
import { getAvailableYears } from '../../data/queries/analise';
import { getPropertyCosts, getPropertyPnl, getRendaMensalImovel } from '../../data/queries/patrimonio';
import { formatCurrency, formatMonthLabel, formatPercent } from '../../theme/format';

/**
 * Imóvel (v2 §5.8) — chega-se a partir do Património (toque num imóvel
 * arrendado). Ecrã novo (consolidação da antiga tab "Imóveis → Análise
 * P&L" por unidade), sem equivalente 1:1 na v1. Acertos são sempre
 * linha de abatimento com sinal negativo sobre a despesa, nunca somados
 * às rendas (Philosophy B) — ver getPropertyPnl.
 */
export function Imovel() {
  const navigate = useNavigate();
  const { config } = useConfig();
  const params = useParams<{ chave: string }>();
  const chave = decodeURIComponent(params.chave ?? '');

  const { dados, erro } = useMemo(() => {
    try {
      const imovelConfig = config?.imoveis.find((im) => im.chave === chave) ?? null;
      const anoMaisRecente = getAvailableYears()[0] ?? null;
      const anos = anoMaisRecente ? [anoMaisRecente] : undefined;
      const pnl = getPropertyPnl(config?.imoveis ?? [], anos).find((p) => p.imovel === chave) ?? null;
      const custos = getPropertyCosts(anos).filter((c) => c.imovel === chave);
      const rendaMensal = anoMaisRecente ? getRendaMensalImovel(chave, anoMaisRecente) : [];

      if (!pnl) {
        return { dados: null, erro: `Sem movimentos para "${chave}".` };
      }

      const yieldLiquida = imovelConfig && imovelConfig.valorMercado > 0 ? (pnl.saldo / imovelConfig.valorMercado) * 100 : null;

      return {
        dados: { imovelConfig, anoMaisRecente, pnl, custos, rendaMensal, yieldLiquida },
        erro: null as string | null,
      };
    } catch (err) {
      return { dados: null, erro: err instanceof Error ? err.message : 'Não foi possível calcular o imóvel.' };
    }
  }, [config, chave]);

  const nomeTitulo = dados?.imovelConfig?.nome ?? chave;

  return (
    <Box p={2} pb={4}>
      <DetailHeader titulo={nomeTitulo || 'Imóvel'} voltarPara="/patrimonio" />

      {erro && <Alert severity="warning">{erro}</Alert>}

      {dados && (
        <>
          <Stack direction="row" spacing={3} mb={2}>
            <Box>
              <Typography variant="caption" color="text.secondary">
                Valor de mercado
              </Typography>
              <Typography variant="h6" fontWeight={700} sx={{ fontVariantNumeric: 'tabular-nums' }}>
                {dados.imovelConfig ? formatCurrency(dados.imovelConfig.valorMercado) : 'Sem dados de origem'}
              </Typography>
            </Box>
            <Box>
              <Typography variant="caption" color="text.secondary">
                Ano de aquisição
              </Typography>
              <Typography variant="h6" fontWeight={700}>
                {dados.imovelConfig?.anoAquisicao ?? '—'}
              </Typography>
            </Box>
          </Stack>

          <Stack direction="row" spacing={2} mb={3}>
            <Paper variant="outlined" sx={{ p: 1.5, flex: 1 }}>
              <Typography variant="caption" color="text.secondary">
                Yield bruta
              </Typography>
              <Typography variant="h6" fontWeight={700}>
                {dados.pnl.yieldBruta !== null ? formatPercent(dados.pnl.yieldBruta) : '—'}
              </Typography>
              <Typography variant="caption" color="text.secondary">
                Renda anual: {formatCurrency(dados.pnl.rendas)}
              </Typography>
            </Paper>
            <Paper variant="outlined" sx={{ p: 1.5, flex: 1 }}>
              <Typography variant="caption" color="text.secondary">
                Yield líquida
              </Typography>
              <Typography variant="h6" fontWeight={700}>
                {dados.yieldLiquida !== null ? formatPercent(dados.yieldLiquida) : '—'}
              </Typography>
              <Typography variant="caption" color="text.secondary">
                Resultado líquido anual: {formatCurrency(dados.pnl.saldo)}
              </Typography>
            </Paper>
          </Stack>

          {dados.rendaMensal.length > 0 && (
            <Box mb={3}>
              <Typography variant="h6" component="h3" gutterBottom>
                Renda mensal recebida {dados.anoMaisRecente}
              </Typography>
              <Box sx={{ width: '100%', height: 200 }}>
                <ResponsiveContainer>
                  <BarChart data={dados.rendaMensal} margin={{ top: 8, right: 16, left: 0, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="mes" tickFormatter={(m: number) => formatMonthLabel(2000, m).split('/')[0]!} />
                    <YAxis tickFormatter={(v: number) => formatCurrency(v)} width={80} />
                    <Tooltip
                      formatter={(v: number) => formatCurrency(v)}
                      labelFormatter={(m: number) => formatMonthLabel(2000, m).split('/')[0]!}
                    />
                    <Bar dataKey="total" fill="#2F4A7A" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </Box>
              {dados.rendaMensal.some((m) => m.total === 0) && (
                <Typography variant="caption" color="text.secondary" display="block" mt={0.5}>
                  Meses a zero significam mês vago (sem renda recebida), não falta de dados.
                </Typography>
              )}
            </Box>
          )}

          <Typography variant="h6" component="h3" gutterBottom>
            P&amp;L da unidade ({dados.anoMaisRecente})
          </Typography>
          <Paper variant="outlined" sx={{ p: 1.5, mb: 1 }}>
            <Stack direction="row" justifyContent="space-between" py={0.5}>
              <Typography variant="body2">Rendas recebidas</Typography>
              <Typography variant="body2" fontWeight={600} color="success.main">
                {formatCurrency(dados.pnl.rendas)}
              </Typography>
            </Stack>
            <Typography variant="caption" color="text.secondary" display="block" mb={0.5}>
              Despesas:
            </Typography>
            {dados.custos.map((c) => (
              <Stack key={c.categoria} direction="row" justifyContent="space-between" pl={1.5} py={0.25}>
                <Typography variant="caption">{c.categoria}</Typography>
                <Typography variant="caption">{formatCurrency(c.total)}</Typography>
              </Stack>
            ))}
            <Stack direction="row" justifyContent="space-between" py={0.5} sx={{ borderTop: '1px dashed', borderColor: 'divider' }}>
              <Typography variant="body2">Despesas brutas</Typography>
              <Typography variant="body2" fontWeight={600} color="error.main">
                {formatCurrency(dados.pnl.custosBrutos)}
              </Typography>
            </Stack>
            {dados.pnl.acertos > 0 && (
              <Stack direction="row" justifyContent="space-between" py={0.5}>
                <Typography variant="body2">− Acertos de inquilinos (abatimento à despesa)</Typography>
                <Typography variant="body2" fontWeight={600} color="success.main">
                  −{formatCurrency(dados.pnl.acertos)}
                </Typography>
              </Stack>
            )}
            <Stack direction="row" justifyContent="space-between" py={0.5}>
              <Typography variant="body2">Despesa líquida</Typography>
              <Typography variant="body2" fontWeight={600}>
                {formatCurrency(dados.pnl.custos)}
              </Typography>
            </Stack>
            <Stack
              direction="row"
              justifyContent="space-between"
              py={0.5}
              sx={{ borderTop: '1px solid', borderColor: 'divider' }}
            >
              <Typography variant="body2" fontWeight={700}>
                Resultado líquido
              </Typography>
              <Typography variant="body2" fontWeight={700} color={dados.pnl.saldo >= 0 ? 'success.main' : 'error.main'}>
                {formatCurrency(dados.pnl.saldo)}
              </Typography>
            </Stack>
          </Paper>
          <Typography variant="caption" color="text.secondary" display="block" mb={2}>
            Os acertos de inquilinos nunca são receita, mesmo vindo marcados "Receita" na base de dados — são sempre um
            abatimento à despesa da unidade.
          </Typography>

          <Box textAlign="center">
            <Typography
              variant="body2"
              color="primary.main"
              sx={{ cursor: 'pointer', fontWeight: 600 }}
              onClick={() => navigate('/transacoes', { state: { pesquisa: chave } })}
            >
              Ver movimentações desta unidade →
            </Typography>
          </Box>
        </>
      )}
    </Box>
  );
}
