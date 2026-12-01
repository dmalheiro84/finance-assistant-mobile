import { useMemo } from 'react';
import { Alert, Box, Card, CardActionArea, Paper, Stack, Typography } from '@mui/material';
import { useNavigate } from 'react-router-dom';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useFinanceData } from '../data/DataContext';
import { useConfig } from '../data/ConfigContext';
import { getFireTrajectory } from '../data/queries/fire';
import { getAvailableYears } from '../data/queries/analise';
import { getPropertyPnl } from '../data/queries/patrimonio';
import { FireTrajectoryChart } from '../components/FireTrajectoryChart';
import { formatCurrency, formatPercent } from '../theme/format';

const TAXA_LEVANTAMENTO = 0.04;

/**
 * FIRE (v2 §5.11) — trajetória e taxa de cobertura de despesas pessoais
 * por rendimento passivo (Barista FIRE). Inclui o rendimento líquido do
 * imobiliário de arrendamento (Philosophy B: rendas líquidas, já com os
 * acertos refletidos — nunca brutas) — ver src/data/queries/fire.ts.
 * "De onde vem" discrimina as três unidades arrendadas (getPropertyPnl,
 * mesma base do Imóvel) e os juros/dividendos de R.Investimentos.
 */
export function Fire() {
  const navigate = useNavigate();
  const { schema } = useFinanceData();
  const { config } = useConfig();
  const anoCorrente = new Date().getFullYear();

  const { dados, erro } = useMemo(() => {
    try {
      const trajetoria = getFireTrajectory();
      const anoAtual = trajetoria.find((linha) => linha.ano === anoCorrente) ?? trajetoria.at(-1) ?? null;
      if (!anoAtual) return { dados: null, erro: null as string | null };

      const anoMaisRecente = getAvailableYears()[0] ?? anoAtual.ano;
      const unidadesArrendadas = (config ? getPropertyPnl(config.imoveis, [anoMaisRecente]) : []).filter(
        (p) => p.tipo !== 'Habitação Própria',
      );

      const emFalta = Math.max(0, anoAtual.despesasPessoais - anoAtual.rendimentoPassivo);
      const capitalEquivalente = emFalta / TAXA_LEVANTAMENTO;

      const ultimos5 = trajetoria.slice(-5);

      return {
        dados: { trajetoria, anoAtual, unidadesArrendadas, anoMaisRecente, emFalta, capitalEquivalente, ultimos5 },
        erro: null as string | null,
      };
    } catch (err) {
      return {
        dados: null,
        erro: err instanceof Error ? err.message : 'Não foi possível calcular o FIRE.',
      };
    }
    // `schema` não é lido diretamente, mas recalcula quando uma base
    // diferente é importada (as queries leem do motor sql.js global).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [schema, config, anoCorrente]);

  return (
    <Box p={2} pb={4}>
      <Typography variant="h5" component="h2" fontWeight={700} gutterBottom>
        FIRE
      </Typography>

      {erro && (
        <Alert severity="warning" sx={{ mb: 3 }}>
          Não foi possível calcular o FIRE desta base de dados: {erro}
        </Alert>
      )}

      {!dados && !erro && <Alert severity="info">Sem dados para calcular o FIRE.</Alert>}

      {dados && (
        <>
          <Card variant="outlined" sx={{ p: 2, mb: 2 }}>
            <Typography variant="caption" color="text.secondary">
              Cobertura atual ({dados.anoAtual.ano})
            </Typography>
            <Typography
              variant="h4"
              component="p"
              fontWeight={700}
              color={dados.anoAtual.taxaCobertura >= 100 ? 'success.main' : 'text.primary'}
              sx={{ fontVariantNumeric: 'tabular-nums' }}
            >
              {formatPercent(dados.anoAtual.taxaCobertura)}
            </Typography>
            <Box sx={{ height: 10, borderRadius: 1, bgcolor: 'divider', overflow: 'hidden', my: 1 }}>
              <Box
                sx={{
                  height: '100%',
                  width: `${Math.min(100, dados.anoAtual.taxaCobertura)}%`,
                  bgcolor: dados.anoAtual.taxaCobertura >= 100 ? 'success.main' : 'primary.main',
                }}
              />
            </Box>
            <Stack direction="row" justifyContent="space-between">
              <Typography variant="body2" color="text.secondary">
                Rendimento passivo: <strong>{formatCurrency(dados.anoAtual.rendimentoPassivo)}</strong>
              </Typography>
              <Typography variant="body2" color="text.secondary">
                Despesa anual: <strong>{formatCurrency(dados.anoAtual.despesasPessoais)}</strong>
              </Typography>
            </Stack>
          </Card>

          {dados.emFalta > 0 ? (
            <Card variant="outlined" sx={{ p: 2, mb: 3 }}>
              <Typography variant="body2" color="text.secondary" gutterBottom>
                O que falta
              </Typography>
              <Typography variant="h6" fontWeight={700} color="error.main">
                {formatCurrency(dados.emFalta)} /ano
              </Typography>
              <Typography variant="caption" color="text.secondary">
                A uma taxa de levantamento de 4%, equivale a {formatCurrency(dados.capitalEquivalente)} de capital
                adicional para cobrir esta diferença.
              </Typography>
            </Card>
          ) : (
            <Alert severity="success" sx={{ mb: 3 }}>
              Cobertura atingida — o rendimento passivo cobre as despesas pessoais de {dados.anoAtual.ano}.
            </Alert>
          )}

          <Typography variant="h6" component="h3" gutterBottom>
            De onde vem
          </Typography>
          <Stack spacing={1} mb={1}>
            {dados.unidadesArrendadas.map((u) => (
              <Card key={u.imovel} variant="outlined">
                <CardActionArea onClick={() => navigate(`/imovel/${encodeURIComponent(u.imovel)}`)} sx={{ p: 1.5 }}>
                  <Stack direction="row" justifyContent="space-between">
                    <Typography variant="body2" fontWeight={600}>
                      {u.nome} (arrendamento líquido)
                    </Typography>
                    <Typography variant="body2" fontWeight={700} color={u.saldo >= 0 ? 'success.main' : 'error.main'}>
                      {formatCurrency(u.saldo)}
                    </Typography>
                  </Stack>
                </CardActionArea>
              </Card>
            ))}
            <Card variant="outlined">
              <CardActionArea onClick={() => navigate('/investimentos')} sx={{ p: 1.5 }}>
                <Stack direction="row" justifyContent="space-between">
                  <Typography variant="body2" fontWeight={600}>
                    Juros &amp; dividendos (R.Investimentos)
                  </Typography>
                  <Typography variant="body2" fontWeight={700} color="success.main">
                    {formatCurrency(dados.anoAtual.rendimentoInvestimentos)}
                  </Typography>
                </Stack>
              </CardActionArea>
            </Card>
          </Stack>
          <Typography variant="caption" color="text.secondary" display="block" mb={3}>
            O arrendamento entra sempre líquido (rendas menos despesas das unidades), nunca bruto — os acertos de
            inquilinos já estão refletidos como abatimento à despesa, nunca somados à receita.
          </Typography>

          <Typography variant="h6" component="h3" gutterBottom>
            Trajetória da cobertura (últimos 5 anos)
          </Typography>
          <Paper variant="outlined" sx={{ p: 2, mb: 1 }}>
            <Box sx={{ width: '100%', height: 200 }}>
              <ResponsiveContainer>
                <BarChart data={dados.ultimos5} margin={{ top: 8, right: 16, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="ano" />
                  <YAxis tickFormatter={(v: number) => `${v}%`} width={50} />
                  <Tooltip formatter={(v: number) => formatPercent(v)} />
                  <Bar dataKey="taxaCobertura" fill="#0F6E6E" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </Box>
          </Paper>

          <Typography variant="subtitle2" color="text.secondary" gutterBottom mt={2}>
            Rendimento passivo vs. despesas pessoais, histórico completo
          </Typography>
          <Box mb={1}>
            <FireTrajectoryChart data={dados.trajetoria} />
          </Box>
          <Typography variant="caption" color="text.secondary">
            {anoCorrente} é um ano parcial (dados até à última importação) — a taxa de cobertura tende a subir até ao
            fecho do ano.
          </Typography>
        </>
      )}
    </Box>
  );
}
