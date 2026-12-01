import { useMemo, useState } from 'react';
import { Alert, Box, Card, CardActionArea, MenuItem, Stack, TextField, Typography } from '@mui/material';
import { useNavigate } from 'react-router-dom';
import { DetailHeader } from '../../components/DetailHeader';
import { useConfig } from '../../data/ConfigContext';
import { getAvailableYears } from '../../data/queries/analise';
import { getBudgetsVsActual, getDespesasMensalPorGrupo } from '../../data/queries/dashboard';
import { getAnomaliasAno, mediana, type Anomalia } from '../../data/queries/matriz';
import { formatCurrency, formatMonthYearFull, formatPercent, formatSignedPercent } from '../../theme/format';

/**
 * Alertas (v2 §5.3) — substitui a tab "Alertas & Orçamento" do Dashboard
 * (v1). Três secções fixas: Por rever, Explicadas pela sazonalidade,
 * Orçamento. Anomalias vêm da mediana por linha da Matriz (regra NOVA
 * da v2, sem equivalente no desktop — ver matriz.ts); o orçamento usa a
 * mesma base de get_budgets_vs_actual (inclui imobiliário, tal como o
 * resto da Visão Geral).
 */
export function Alertas() {
  const navigate = useNavigate();
  const { config } = useConfig();
  const anoSistema = new Date().getFullYear();
  const anosDisponiveis = useMemo(() => {
    try {
      return getAvailableYears();
    } catch {
      return [anoSistema];
    }
  }, [anoSistema]);
  const [ano, setAno] = useState(() => (anosDisponiveis.includes(anoSistema) ? anoSistema : (anosDisponiveis[0] ?? anoSistema)));
  const anoEfetivo = anosDisponiveis.includes(ano) ? ano : (anosDisponiveis[0] ?? anoSistema);
  const thresholdPct = config?.anomalyThresholdPct ?? 25;

  const { dados, erro } = useMemo(() => {
    try {
      const anomalias = getAnomaliasAno(anoEfetivo, thresholdPct);
      const porRever = anomalias.filter((a) => a.classificacao === 'por_rever');
      const sazonalidade = anomalias.filter((a) => a.classificacao === 'sazonalidade');

      const budgets = config?.budgets ?? {};
      const orcamentosDefinidos = Object.values(budgets).some((v) => v > 0);
      const orcamento = getBudgetsVsActual(anoEfetivo, budgets);

      const referencia = getDespesasMensalPorGrupo(anoEfetivo);
      const medianaPorGrupo = new Map(
        referencia.grupos.map((g) => [g.grupo, mediana(g.valores.slice(0, referencia.mesesComDados))]),
      );

      return {
        dados: { porRever, sazonalidade, orcamentosDefinidos, orcamento, medianaPorGrupo },
        erro: null as string | null,
      };
    } catch (err) {
      return { dados: null, erro: err instanceof Error ? err.message : 'Não foi possível calcular os Alertas.' };
    }
  }, [anoEfetivo, thresholdPct, config]);

  const irParaDetalhe = (a: Anomalia) => navigate(`/detalhe/${encodeURIComponent(a.grupo)}/${anoEfetivo}/${a.mes}`);

  return (
    <Box p={2} pb={4}>
      <DetailHeader titulo="Alertas" voltarPara="/" />

      <Stack direction="row" justifyContent="flex-end" mb={2}>
        <TextField select size="small" value={anoEfetivo} onChange={(e) => setAno(Number(e.target.value))}>
          {anosDisponiveis.map((a) => (
            <MenuItem key={a} value={a}>
              {a}
            </MenuItem>
          ))}
        </TextField>
      </Stack>

      {erro && <Alert severity="warning">{erro}</Alert>}

      {dados && (
        <>
          <Typography variant="h6" component="h3" gutterBottom>
            Por rever
          </Typography>
          {dados.porRever.length === 0 ? (
            <Alert severity="success" sx={{ mb: 3 }}>
              Sem anomalias por rever em {anoEfetivo}.
            </Alert>
          ) : (
            <Stack spacing={1} mb={3}>
              {dados.porRever.map((a) => (
                <Card key={`${a.grupo}-${a.rubrica}-${a.mes}`} variant="outlined">
                  <CardActionArea onClick={() => irParaDetalhe(a)} sx={{ p: 1.5 }}>
                    <Stack direction="row" justifyContent="space-between" alignItems="flex-start">
                      <Box sx={{ minWidth: 0 }}>
                        <Typography variant="body2" fontWeight={600} noWrap>
                          {a.rubrica}
                        </Typography>
                        <Typography variant="caption" color="text.secondary" display="block">
                          {formatMonthYearFull(a.mes, anoEfetivo)} · {formatCurrency(a.valor)} (mediana {formatCurrency(a.mediana)})
                        </Typography>
                        {a.valorHomologo !== null && (
                          <Typography variant="caption" color="text.secondary" display="block">
                            Homólogo: {formatCurrency(a.valorHomologo)}
                            {a.homologoPct !== null && ` (${formatSignedPercent(a.homologoPct)})`}
                          </Typography>
                        )}
                      </Box>
                      <Typography variant="body2" fontWeight={700} color="error.main" whiteSpace="nowrap">
                        {formatSignedPercent(a.desvioPct!)}
                      </Typography>
                    </Stack>
                  </CardActionArea>
                </Card>
              ))}
            </Stack>
          )}

          <Typography variant="h6" component="h3" gutterBottom>
            Explicadas pela sazonalidade
          </Typography>
          {dados.sazonalidade.length === 0 ? (
            <Typography variant="body2" color="text.secondary" mb={3}>
              Nenhuma anomalia classificada como sazonal em {anoEfetivo}.
            </Typography>
          ) : (
            <Stack spacing={1} mb={3}>
              {dados.sazonalidade.map((a) => (
                <Card key={`${a.grupo}-${a.rubrica}-${a.mes}`} variant="outlined" sx={{ borderColor: 'success.main' }}>
                  <CardActionArea onClick={() => irParaDetalhe(a)} sx={{ p: 1.5 }}>
                    <Stack direction="row" justifyContent="space-between" alignItems="flex-start">
                      <Box sx={{ minWidth: 0 }}>
                        <Typography variant="body2" fontWeight={600} noWrap>
                          {a.rubrica}
                        </Typography>
                        <Typography variant="caption" color="text.secondary" display="block">
                          {formatMonthYearFull(a.mes, anoEfetivo)} · {formatCurrency(a.valor)} (mediana {formatCurrency(a.mediana)})
                        </Typography>
                        <Typography variant="caption" color="success.main" display="block">
                          Sazonal — {formatSignedPercent(a.homologoPct!)} vs ano anterior
                        </Typography>
                      </Box>
                      <Typography variant="body2" fontWeight={700} color="success.main" whiteSpace="nowrap">
                        {formatSignedPercent(a.desvioPct!)}
                      </Typography>
                    </Stack>
                  </CardActionArea>
                </Card>
              ))}
            </Stack>
          )}

          <Typography variant="h6" component="h3" gutterBottom>
            Orçamento
          </Typography>
          {!dados.orcamentosDefinidos ? (
            <Alert severity="info" sx={{ mb: 2 }}>
              Ainda não há orçamentos definidos — estão todos a 0 € no ficheiro finance_config.json ("budgets"). Define um
              valor mensal por grupo nesse ficheiro para passares a ver previsto vs. real aqui. Entretanto, a mediana
              mensal de cada grupo serve de referência.
            </Alert>
          ) : null}
          <Stack spacing={1}>
            {dados.orcamento.map((o) => {
              const ref = dados.medianaPorGrupo.get(o.grupo) ?? null;
              return (
                <Card key={o.grupo} variant="outlined" sx={{ p: 1.5 }}>
                  <Stack direction="row" justifyContent="space-between" alignItems="flex-start">
                    <Typography variant="body2" fontWeight={600}>
                      {o.grupo}
                    </Typography>
                    <Typography variant="body2" fontWeight={700}>
                      {formatCurrency(o.realizado)}
                    </Typography>
                  </Stack>
                  {o.orcamento > 0 ? (
                    <>
                      <Box sx={{ height: 6, borderRadius: 1, bgcolor: 'divider', overflow: 'hidden', mt: 0.5 }}>
                        <Box
                          sx={{
                            height: '100%',
                            width: `${Math.min(100, o.pctExecucao ?? 0)}%`,
                            bgcolor: (o.pctExecucao ?? 0) > 100 ? 'error.main' : 'success.main',
                          }}
                        />
                      </Box>
                      <Typography variant="caption" color="text.secondary" display="block" mt={0.5}>
                        Orçamento: {formatCurrency(o.orcamento)} · {formatPercent(o.pctExecucao ?? 0)} executado
                      </Typography>
                    </>
                  ) : (
                    <Typography variant="caption" color="text.secondary" display="block" mt={0.5}>
                      Sem orçamento definido{ref !== null && ` · mediana mensal: ${formatCurrency(ref)}`}
                    </Typography>
                  )}
                </Card>
              );
            })}
          </Stack>
        </>
      )}
    </Box>
  );
}
