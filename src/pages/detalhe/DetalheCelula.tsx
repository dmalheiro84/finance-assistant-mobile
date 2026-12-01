import { useMemo, useState } from 'react';
import { Alert, Box, Paper, Stack, TextField, Typography } from '@mui/material';
import { useParams } from 'react-router-dom';
import { Bar, BarChart, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useTheme } from '@mui/material/styles';
import { useFinanceData } from '../../data/DataContext';
import { useConfig } from '../../data/ConfigContext';
import { agruparPorGrupo, desvioMediana, fraseConciliacao, getMatrizAno, mediana, variacaoPct } from '../../data/queries/matriz';
import { getTransacoes } from '../../data/queries/transacoes';
import { DetailHeader } from '../../components/DetailHeader';
import { TransactionCard } from '../../components/TransactionCard';
import { formatCurrency, formatMonthLabel, formatMonthYearFull } from '../../theme/format';

/**
 * Detalhe da célula (`Detalhe`) — especificação v2 §5.5. Chega-se a
 * partir da Matriz (toque numa célula), dos Alertas ou do Resumo.
 * Ecrã novo, sem equivalente na v1. Âmbito do grupo = o mesmo da
 * Matriz (despesa pessoal, sem imobiliário).
 */
export function DetalheCelula() {
  const { schema } = useFinanceData();
  const { config } = useConfig();
  const theme = useTheme();
  const params = useParams<{ grupo: string; ano: string; mes: string }>();
  const grupo = decodeURIComponent(params.grupo ?? '');
  const ano = Number(params.ano);
  const mes = Number(params.mes);
  const [pesquisa, setPesquisa] = useState('');

  const thresholdPct = config?.anomalyThresholdPct ?? 25;

  const { dados, erro } = useMemo(() => {
    try {
      const atual = getMatrizAno(ano);
      const anoMenos1 = getMatrizAno(ano - 1);
      const anoMenos2 = getMatrizAno(ano - 2);

      const linhaAtual = agruparPorGrupo(atual).find((g) => g.grupo === grupo);
      if (!linhaAtual) {
        return { dados: null, erro: `Sem dados para "${grupo}" em ${ano}.` };
      }
      const linhaAnterior1 = agruparPorGrupo(anoMenos1).find((g) => g.grupo === grupo) ?? null;
      const linhaAnterior2 = agruparPorGrupo(anoMenos2).find((g) => g.grupo === grupo) ?? null;

      const med = mediana(linhaAtual.valores.slice(0, atual.mesesComDados));
      const valor = linhaAtual.valores[mes - 1] ?? 0;
      const desvioPct = desvioMediana(valor, med);
      const valorHomologo = linhaAnterior1 ? linhaAnterior1.valores[mes - 1] ?? null : null;
      const homologoPct = variacaoPct(valor, valorHomologo);

      const composicao = linhaAtual.rubricas
        .map((r) => ({ rubrica: r.rubrica, valor: r.valores[mes - 1] ?? 0 }))
        .filter((r) => r.valor !== 0)
        .sort((a, b) => b.valor - a.valor);

      const transacoes = getTransacoes({ ano, mes, grupo, tipo: 'Despesas', limite: 500 });

      return {
        dados: {
          valor,
          mediana: med,
          desvioPct,
          homologoPct,
          valorHomologo,
          valoresAno: linhaAtual.valores,
          valorAnoMenos1: linhaAnterior1 ? linhaAnterior1.valores[mes - 1] ?? 0 : null,
          valorAnoMenos2: linhaAnterior2 ? linhaAnterior2.valores[mes - 1] ?? 0 : null,
          composicao,
          transacoes,
        },
        erro: null as string | null,
      };
    } catch (err) {
      return { dados: null, erro: err instanceof Error ? err.message : 'Não foi possível calcular o detalhe.' };
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [schema, grupo, ano, mes]);

  const transacoesFiltradas = useMemo(() => {
    if (!dados) return [];
    if (!pesquisa) return dados.transacoes;
    const termo = pesquisa.toLowerCase();
    return dados.transacoes.filter(
      (t) => t.categoria?.toLowerCase().includes(termo) || t.comentario?.toLowerCase().includes(termo),
    );
  }, [dados, pesquisa]);

  const barrasAno = useMemo(
    () =>
      dados?.valoresAno.map((v, i) => ({ mes: i + 1, valor: v, label: formatMonthLabel(ano, i + 1).split('/')[0] })) ?? [],
    [dados, ano],
  );

  const barrasHomologo = useMemo(() => {
    if (!dados) return [];
    return [
      { label: String(ano - 2), valor: dados.valorAnoMenos2 },
      { label: String(ano - 1), valor: dados.valorAnoMenos1 },
      { label: String(ano), valor: dados.valor },
    ].filter((b) => b.valor !== null) as { label: string; valor: number }[];
  }, [dados, ano]);

  return (
    <Box p={2} pb={4}>
      <DetailHeader titulo={grupo || 'Detalhe'} voltarPara="/matriz" />

      {erro && <Alert severity="warning">{erro}</Alert>}

      {dados && (
        <>
          <Typography variant="caption" color="text.secondary" display="block">
            {formatMonthYearFull(mes, ano)}
          </Typography>
          <Typography variant="h4" component="p" fontWeight={700} sx={{ fontVariantNumeric: 'tabular-nums' }} mb={0.5}>
            {formatCurrency(dados.valor)}
          </Typography>
          <Typography variant="body2" color="text.secondary" mb={2}>
            Mediana da linha: {formatCurrency(dados.mediana)}
          </Typography>

          <Paper variant="outlined" sx={{ p: 1.5, mb: 2, bgcolor: 'action.hover' }}>
            <Typography variant="body2" fontWeight={600}>
              {fraseConciliacao(dados.desvioPct, dados.homologoPct, formatMonthYearFull(mes, ano - 1), thresholdPct)}
            </Typography>
          </Paper>

          <Typography variant="h6" component="h3" gutterBottom>
            {grupo} em {ano}
          </Typography>
          <Box sx={{ width: '100%', height: 180, mb: 2 }}>
            <ResponsiveContainer>
              <BarChart data={barrasAno} margin={{ top: 4, right: 4, left: 4, bottom: 0 }}>
                <XAxis dataKey="label" tick={{ fontSize: 10 }} />
                <YAxis hide />
                <Tooltip formatter={(v: number) => formatCurrency(v)} />
                <Bar dataKey="valor">
                  {barrasAno.map((b) => (
                    <Cell key={b.mes} fill={b.mes === mes ? theme.palette.primary.main : theme.palette.action.selected} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </Box>

          {barrasHomologo.length > 1 && (
            <>
              <Typography variant="h6" component="h3" gutterBottom>
                Comparação homóloga — {formatMonthLabel(ano, mes).split('/')[0]}
              </Typography>
              <Box sx={{ width: '100%', height: 160, mb: 2 }}>
                <ResponsiveContainer>
                  <BarChart data={barrasHomologo} margin={{ top: 4, right: 4, left: 4, bottom: 0 }}>
                    <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                    <YAxis hide />
                    <Tooltip formatter={(v: number) => formatCurrency(v)} />
                    <Bar dataKey="valor">
                      {barrasHomologo.map((b) => (
                        <Cell key={b.label} fill={b.label === String(ano) ? theme.palette.primary.main : theme.palette.action.selected} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </Box>
            </>
          )}

          {dados.composicao.length > 0 && (
            <Box mb={2}>
              <Typography variant="h6" component="h3" gutterBottom>
                Composição por rubrica
              </Typography>
              <Stack spacing={0.75}>
                {dados.composicao.map((c) => {
                  const pct = dados.valor !== 0 ? (c.valor / dados.valor) * 100 : 0;
                  return (
                    <Box key={c.rubrica}>
                      <Stack direction="row" justifyContent="space-between">
                        <Typography variant="body2">{c.rubrica}</Typography>
                        <Typography variant="body2" fontWeight={600} sx={{ fontVariantNumeric: 'tabular-nums' }}>
                          {formatCurrency(c.valor)}
                        </Typography>
                      </Stack>
                      <Box sx={{ height: 4, borderRadius: 1, bgcolor: 'action.hover', overflow: 'hidden' }}>
                        <Box sx={{ height: '100%', width: `${Math.min(Math.abs(pct), 100)}%`, bgcolor: 'primary.main' }} />
                      </Box>
                    </Box>
                  );
                })}
              </Stack>
            </Box>
          )}

          <Typography variant="h6" component="h3" gutterBottom>
            Transações
          </Typography>
          <TextField
            size="small"
            fullWidth
            placeholder="Pesquisar nesta célula…"
            value={pesquisa}
            onChange={(e) => setPesquisa(e.target.value)}
            sx={{ mb: 1.5 }}
          />
          {transacoesFiltradas.length === 0 ? (
            <Alert severity="info">Sem transações para mostrar.</Alert>
          ) : (
            <Stack spacing={1}>
              {transacoesFiltradas.map((t) => (
                <TransactionCard key={t.id} transacao={t} />
              ))}
            </Stack>
          )}
        </>
      )}
    </Box>
  );
}
