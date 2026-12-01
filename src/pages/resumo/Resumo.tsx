import { useMemo, useState } from 'react';
import { Alert, Box, Card, CardActionArea, MenuItem, Stack, TextField, Typography } from '@mui/material';
import { useNavigate } from 'react-router-dom';
import { useFinanceData } from '../../data/DataContext';
import { useConfig } from '../../data/ConfigContext';
import { getAvailableYears } from '../../data/queries/analise';
import {
  getAdvancedKpis,
  getBudgetsVsActual,
  getMonthlyEvolution,
  getYearSummary,
} from '../../data/queries/dashboard';
import { getDesviosMes, classificarAnomalias } from '../../data/queries/matriz';
import {
  getDisponibilidadesPatrimonio,
  getInvestimentosPorTipologia,
  summarizeRealEstateAndVehicles,
} from '../../data/queries/patrimonio';
import { Sparkline } from '../../components/Sparkline';
import {
  formatCurrency,
  formatDate,
  formatMonthYearFull,
  formatPercent,
  formatSignedPercent,
} from '../../theme/format';

/**
 * Resumo (`Main`) — especificação v2 §5.1. Substitui Dashboard › Visão
 * Geral da v1. Saldo do ano usa Visão Geral (include_imob=true,
 * src/data/queries/dashboard.ts); "três maiores desvios" e o cartão de
 * alertas usam a mediana por linha da Matriz (src/data/queries/
 * matriz.ts — regra NOVA da v2, sem equivalente no desktop).
 */
export function Resumo() {
  const { schema, syncedAt } = useFinanceData();
  const { config } = useConfig();
  const navigate = useNavigate();
  const anoSistema = new Date().getFullYear();

  const anosDisponiveis = useMemo(() => {
    try {
      return getAvailableYears();
    } catch {
      return [anoSistema];
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [schema]);

  const [ano, setAno] = useState(() => (anosDisponiveis.includes(anoSistema) ? anoSistema : (anosDisponiveis[0] ?? anoSistema)));
  const anoEfetivo = anosDisponiveis.includes(ano) ? ano : (anosDisponiveis[0] ?? anoSistema);

  const nMovimentos = schema?.find((t) => t.name === 'transactions')?.rowCount ?? null;

  const { dados, erro } = useMemo(() => {
    try {
      const resumoAno = getYearSummary(anoEfetivo);
      const evolucaoMensal = getMonthlyEvolution(anoEfetivo);
      const avancados = getAdvancedKpis(anoEfetivo);

      const ultimoMes = evolucaoMensal.reduce((max, linha) => Math.max(max, linha.mes), 0);
      const desvios =
        ultimoMes > 0
          ? getDesviosMes(anoEfetivo, ultimoMes)
              .filter((d) => d.desvioPct !== null)
              .sort((a, b) => Math.abs(b.desvioPct!) - Math.abs(a.desvioPct!))
              .slice(0, 3)
          : [];
      const anomalias = ultimoMes > 0 ? classificarAnomalias(getDesviosMes(anoEfetivo, ultimoMes), config?.anomalyThresholdPct ?? 25) : [];
      const porRever = anomalias.filter((a) => a.classificacao === 'por_rever').length;

      const budgets = config?.budgets ?? {};
      const orcamentosDefinidos = Object.values(budgets).some((v) => v > 0);
      const orcamentosExcedidos = orcamentosDefinidos
        ? getBudgetsVsActual(anoEfetivo, budgets).filter((o) => o.orcamento > 0 && o.realizado > o.orcamento).length
        : 0;

      const patrimonioFisico = summarizeRealEstateAndVehicles(config);
      const investimentos = getInvestimentosPorTipologia().reduce((s, r) => s + r.valor, 0);
      const disponibilidades = getDisponibilidadesPatrimonio();
      const patrimonioTotal =
        (patrimonioFisico?.totalImoveis ?? 0) + (patrimonioFisico?.totalVeiculos ?? 0) + investimentos + disponibilidades;

      return {
        dados: {
          resumoAno,
          evolucaoMensal,
          avancados,
          ultimoMes,
          desvios,
          porRever,
          orcamentosDefinidos,
          orcamentosExcedidos,
          patrimonioTotal,
        },
        erro: null as string | null,
      };
    } catch (err) {
      return { dados: null, erro: err instanceof Error ? err.message : 'Não foi possível calcular o Resumo.' };
    }
  }, [anoEfetivo, config]);

  return (
    <Box p={2} pb={4}>
      <Stack direction="row" justifyContent="space-between" alignItems="center" mb={0.5}>
        <Typography variant="h5" component="h2" fontWeight={700}>
          Resumo
        </Typography>
        <TextField select size="small" value={anoEfetivo} onChange={(e) => setAno(Number(e.target.value))}>
          {anosDisponiveis.map((a) => (
            <MenuItem key={a} value={a}>
              {a}
            </MenuItem>
          ))}
        </TextField>
      </Stack>
      <Typography variant="caption" color="text.secondary" display="block" mb={2}>
        {syncedAt ? `Dados de ${formatDate(syncedAt)}` : 'Sem dados carregados'}
        {nMovimentos !== null && ` · ${nMovimentos.toLocaleString('pt-PT')} movimentos`}
      </Typography>

      {erro && <Alert severity="warning">{erro}</Alert>}

      {dados && (
        <>
          <Card variant="outlined" sx={{ p: 2, mb: 2 }}>
            <Typography variant="caption" color="text.secondary">
              Saldo {anoEfetivo}
            </Typography>
            <Typography
              variant="h4"
              component="p"
              fontWeight={700}
              color={dados.resumoAno.saldo >= 0 ? 'success.main' : 'error.main'}
              sx={{ fontVariantNumeric: 'tabular-nums' }}
            >
              {formatCurrency(dados.resumoAno.saldo)}
            </Typography>
            <Stack direction="row" spacing={3} mt={1}>
              <Box>
                <Typography variant="caption" color="text.secondary">
                  Receitas
                </Typography>
                <Typography variant="body1" fontWeight={600} sx={{ fontVariantNumeric: 'tabular-nums' }}>
                  {formatCurrency(dados.resumoAno.receitas)}
                </Typography>
              </Box>
              <Box>
                <Typography variant="caption" color="text.secondary">
                  Despesas
                </Typography>
                <Typography variant="body1" fontWeight={600} sx={{ fontVariantNumeric: 'tabular-nums' }}>
                  {formatCurrency(dados.resumoAno.despesas)}
                </Typography>
              </Box>
            </Stack>
            <Typography variant="caption" color="text.secondary" display="block" mt={0.5}>
              Visão Geral — inclui imobiliário.
            </Typography>
          </Card>

          {dados.evolucaoMensal.length > 0 && (
            <Box mb={2}>
              <Sparkline
                ano={anoEfetivo}
                valores={dados.evolucaoMensal.map((m) => ({ mes: m.mes, saldo: m.receitas - m.despesas }))}
              />
            </Box>
          )}

          {(dados.porRever > 0 || dados.orcamentosDefinidos) && (
            <Card variant="outlined" sx={{ mb: 2 }}>
              <CardActionArea onClick={() => navigate('/alertas')} sx={{ p: 2 }}>
                <Stack direction="row" justifyContent="space-between" alignItems="center">
                  <Box>
                    <Typography fontWeight={600}>Alertas</Typography>
                    <Typography variant="body2" color="text.secondary">
                      {dados.porRever > 0
                        ? `${dados.porRever} ${dados.porRever === 1 ? 'anomalia' : 'anomalias'} por rever`
                        : 'Sem anomalias por rever'}
                      {dados.orcamentosDefinidos &&
                        ` · ${dados.orcamentosExcedidos} ${dados.orcamentosExcedidos === 1 ? 'orçamento excedido' : 'orçamentos excedidos'}`}
                    </Typography>
                  </Box>
                </Stack>
              </CardActionArea>
            </Card>
          )}

          {dados.desvios.length > 0 && (
            <Box mb={2}>
              <Typography variant="h6" component="h3" gutterBottom>
                Onde o ano fugiu ao normal
              </Typography>
              <Stack spacing={1}>
                {dados.desvios.map((d) => {
                  const explicadoPorHomologo = d.homologoPct !== null && Math.abs(d.homologoPct) <= (config?.anomalyThresholdPct ?? 25);
                  return (
                    <Card key={`${d.grupo}-${d.rubrica}`} variant="outlined">
                      <CardActionArea
                        onClick={() => navigate(`/detalhe/${encodeURIComponent(d.rubrica)}/${anoEfetivo}/${d.mes}`)}
                        sx={{ p: 1.5 }}
                      >
                        <Stack direction="row" justifyContent="space-between" alignItems="flex-start">
                          <Box sx={{ minWidth: 0 }}>
                            <Typography variant="body2" fontWeight={600} noWrap>
                              {d.rubrica}
                            </Typography>
                            <Typography variant="caption" color="text.secondary">
                              {formatMonthYearFull(d.mes, anoEfetivo)} · {formatCurrency(d.valor)}
                            </Typography>
                            {explicadoPorHomologo && (
                              <Typography variant="caption" color="success.main" display="block">
                                Sazonal — {formatSignedPercent(d.homologoPct!)} vs ano anterior
                              </Typography>
                            )}
                          </Box>
                          <Typography
                            variant="body2"
                            fontWeight={700}
                            color={d.desvioPct! >= 0 ? 'error.main' : 'success.main'}
                            whiteSpace="nowrap"
                          >
                            {formatSignedPercent(d.desvioPct!)}
                          </Typography>
                        </Stack>
                      </CardActionArea>
                    </Card>
                  );
                })}
              </Stack>
            </Box>
          )}

          <Stack direction="row" spacing={2} flexWrap="wrap" useFlexGap>
            <Card variant="outlined" sx={{ flex: '1 1 160px' }}>
              <CardActionArea onClick={() => navigate('/kpis')} sx={{ p: 2 }}>
                <Typography variant="caption" color="text.secondary">
                  Taxa de poupança
                </Typography>
                <Typography variant="h5" fontWeight={700} sx={{ fontVariantNumeric: 'tabular-nums' }}>
                  {formatPercent(dados.avancados.taxaPoupancaReal)}
                </Typography>
              </CardActionArea>
            </Card>
            <Card variant="outlined" sx={{ flex: '1 1 160px' }}>
              <CardActionArea onClick={() => navigate('/patrimonio')} sx={{ p: 2 }}>
                <Typography variant="caption" color="text.secondary">
                  Património
                </Typography>
                <Typography variant="h5" fontWeight={700} sx={{ fontVariantNumeric: 'tabular-nums' }}>
                  {formatCurrency(dados.patrimonioTotal)}
                </Typography>
              </CardActionArea>
            </Card>
          </Stack>
        </>
      )}
    </Box>
  );
}
