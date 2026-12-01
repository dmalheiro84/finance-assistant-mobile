import { useMemo, useState } from 'react';
import { Alert, Box, Card, CardActionArea, Chip, MenuItem, Stack, TextField, Typography } from '@mui/material';
import { useNavigate } from 'react-router-dom';
import { DetailHeader } from '../../components/DetailHeader';
import { KpiCard } from '../../components/KpiCard';
import { getAvailableYears } from '../../data/queries/analise';
import { getAdvancedKpis, getFixedVsVariableKpi } from '../../data/queries/dashboard';
import { getMatrizAno } from '../../data/queries/matriz';
import { formatCurrency, formatPercent } from '../../theme/format';

/**
 * KPIs avançados (v2 §5.2) — substitui a tab "KPIs Avançados" do
 * Dashboard (v1). Âmbito Philosophy B: apenas pessoal, sem imobiliário
 * (mesmo filtro de get_advanced_kpis/get_fixed_vs_variable — ver
 * dashboard.ts). O selo de âmbito vai no cabeçalho, não em rodapé — é a
 * primeira coisa que se lê.
 */
export function Kpis() {
  const navigate = useNavigate();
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

  const { dados, erro } = useMemo(() => {
    try {
      const atual = getAdvancedKpis(anoEfetivo);
      const anoAnteriorDisponivel = anosDisponiveis.includes(anoEfetivo - 1);
      const anterior = anoAnteriorDisponivel ? getAdvancedKpis(anoEfetivo - 1) : null;

      const fixoVariavel = getFixedVsVariableKpi(anoEfetivo);
      const fixoVariavelAnterior = anoAnteriorDisponivel ? getFixedVsVariableKpi(anoEfetivo - 1) : null;

      const racioDespesaReceita = atual.receitasOp > 0 ? (atual.despesasCorrentes / atual.receitasOp) * 100 : 0;
      const racioDespesaReceitaAnt =
        anterior && anterior.receitasOp > 0 ? (anterior.despesasCorrentes / anterior.receitasOp) * 100 : null;
      const receitaMediaMensal = atual.mesesComDados > 0 ? atual.receitasOp / atual.mesesComDados : 0;
      const receitaMediaMensalAnt =
        anterior && anterior.mesesComDados > 0 ? anterior.receitasOp / anterior.mesesComDados : null;

      const matrizAno = getMatrizAno(anoEfetivo);
      const maiores = [...matrizAno.rubricas]
        .map((r) => ({ grupo: r.grupo, rubrica: r.rubrica, total: r.valores.reduce((s, v) => s + v, 0) }))
        .sort((a, b) => b.total - a.total)
        .slice(0, 5);
      const maiorTotal = maiores[0]?.total ?? 0;

      return {
        dados: {
          atual,
          anterior,
          fixoVariavel,
          fixoVariavelAnterior,
          racioDespesaReceita,
          racioDespesaReceitaAnt,
          receitaMediaMensal,
          receitaMediaMensalAnt,
          maiores,
          maiorTotal,
          mesesComDados: matrizAno.mesesComDados,
        },
        erro: null as string | null,
      };
    } catch (err) {
      return { dados: null, erro: err instanceof Error ? err.message : 'Não foi possível calcular os KPIs.' };
    }
  }, [anoEfetivo, anosDisponiveis]);

  return (
    <Box p={2} pb={4}>
      <DetailHeader titulo="KPIs avançados" voltarPara="/" />
      <>
        <Stack direction="row" justifyContent="space-between" alignItems="center" mb={1.5}>
          <Chip label="Apenas pessoal · sem imobiliário" color="primary" variant="outlined" />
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
            <Stack direction="row" spacing={1.5} flexWrap="wrap" useFlexGap mb={3}>
              <KpiCard
                label="Taxa de poupança"
                value={formatPercent(dados.atual.taxaPoupancaReal)}
                color={dados.atual.taxaPoupancaReal >= 0 ? 'success.main' : 'error.main'}
                delta={
                  dados.anterior
                    ? {
                        label: `Ano anterior: ${formatPercent(dados.anterior.taxaPoupancaReal)}`,
                        positive: dados.atual.taxaPoupancaReal >= dados.anterior.taxaPoupancaReal,
                      }
                    : undefined
                }
              />
              <KpiCard
                label="Rácio despesa/receita"
                value={formatPercent(dados.racioDespesaReceita)}
                color={dados.racioDespesaReceita <= 100 ? 'success.main' : 'error.main'}
                delta={
                  dados.racioDespesaReceitaAnt !== null
                    ? {
                        label: `Ano anterior: ${formatPercent(dados.racioDespesaReceitaAnt)}`,
                        positive: dados.racioDespesaReceita <= dados.racioDespesaReceitaAnt,
                      }
                    : undefined
                }
              />
              <KpiCard
                label="Despesa média mensal"
                value={formatCurrency(dados.atual.custoMensal)}
                delta={
                  dados.anterior
                    ? {
                        label: `Ano anterior: ${formatCurrency(
                          dados.anterior.mesesComDados > 0 ? dados.anterior.despesasCorrentes / dados.anterior.mesesComDados : 0,
                        )}`,
                        positive:
                          dados.atual.custoMensal <=
                          (dados.anterior.mesesComDados > 0 ? dados.anterior.despesasCorrentes / dados.anterior.mesesComDados : 0),
                      }
                    : undefined
                }
              />
              <KpiCard
                label="Receita média mensal"
                value={formatCurrency(dados.receitaMediaMensal)}
                delta={
                  dados.receitaMediaMensalAnt !== null
                    ? {
                        label: `Ano anterior: ${formatCurrency(dados.receitaMediaMensalAnt)}`,
                        positive: dados.receitaMediaMensal >= dados.receitaMediaMensalAnt,
                      }
                    : undefined
                }
              />
            </Stack>

            <Stack direction="row" spacing={1.5} flexWrap="wrap" useFlexGap mb={3}>
              <KpiCard
                label="Rácio habitação"
                value={formatPercent(dados.atual.racioHabitacao)}
                color={dados.atual.racioHabitacao > 30 ? 'error.main' : 'success.main'}
                tooltip="Custos de habitação própria ÷ Receitas operacionais × 100. Referência saudável: < 30%."
              />
              <KpiCard
                label="Inflação pessoal"
                value={dados.atual.inflacaoPessoal !== null ? formatPercent(dados.atual.inflacaoPessoal) : '—'}
                color={
                  dados.atual.inflacaoPessoal === null
                    ? 'text.disabled'
                    : dados.atual.inflacaoPessoal > 0
                      ? 'error.main'
                      : 'success.main'
                }
                tooltip={
                  dados.atual.inflacaoPessoal === null
                    ? 'Sem ano anterior para comparar.'
                    : `Variação das despesas correntes vs ano anterior (${dados.atual.inflacaoModo === 'ytd' ? 'comparação homóloga' : 'ano completo'}).`
                }
              />
            </Stack>

            <Typography variant="h6" component="h3" gutterBottom>
              Fixo vs. variável
            </Typography>
            <Card variant="outlined" sx={{ p: 2, mb: 3 }}>
              {!dados.fixoVariavel.anoClassificado ? (
                <Alert severity="info">
                  Sem classificação fiável de fixo/variável para {anoEfetivo} — só disponível a partir de 2018.
                </Alert>
              ) : (
                <>
                  <Box
                    sx={{
                      display: 'flex',
                      height: 24,
                      borderRadius: 1,
                      overflow: 'hidden',
                      mb: 1,
                    }}
                  >
                    <Box
                      sx={{
                        width: `${dados.fixoVariavel.pctFixas}%`,
                        bgcolor: 'primary.main',
                        minWidth: dados.fixoVariavel.pctFixas > 0 ? 4 : 0,
                      }}
                    />
                    <Box sx={{ flex: 1, bgcolor: 'divider' }} />
                  </Box>
                  <Stack direction="row" justifyContent="space-between">
                    <Typography variant="body2">
                      Fixas: <strong>{formatCurrency(dados.fixoVariavel.fixas)}</strong> ({formatPercent(dados.fixoVariavel.pctFixas)})
                    </Typography>
                    <Typography variant="body2">
                      Variáveis: <strong>{formatCurrency(dados.fixoVariavel.variaveis)}</strong> (
                      {formatPercent(100 - dados.fixoVariavel.pctFixas)})
                    </Typography>
                  </Stack>
                  {dados.fixoVariavelAnterior?.anoClassificado && (
                    <Typography variant="caption" color="text.secondary" display="block" mt={1}>
                      Ano anterior: {formatPercent(dados.fixoVariavelAnterior.pctFixas)} fixas
                    </Typography>
                  )}
                </>
              )}
            </Card>

            <Typography variant="h6" component="h3" gutterBottom>
              Maiores rubricas do ano
            </Typography>
            <Stack spacing={1}>
              {dados.maiores.map((r) => (
                <Card key={`${r.grupo}-${r.rubrica}`} variant="outlined">
                  <CardActionArea
                    onClick={() => navigate(`/detalhe/${encodeURIComponent(r.grupo)}/${anoEfetivo}/${dados.mesesComDados}`)}
                    sx={{ p: 1.5 }}
                  >
                    <Stack direction="row" justifyContent="space-between" alignItems="center" mb={0.5}>
                      <Typography variant="body2" fontWeight={600} noWrap>
                        {r.rubrica}
                      </Typography>
                      <Typography variant="body2" fontWeight={700} whiteSpace="nowrap">
                        {formatCurrency(r.total)}
                      </Typography>
                    </Stack>
                    <Box sx={{ height: 6, borderRadius: 1, bgcolor: 'divider', overflow: 'hidden' }}>
                      <Box
                        sx={{
                          height: '100%',
                          width: `${dados.maiorTotal > 0 ? (r.total / dados.maiorTotal) * 100 : 0}%`,
                          bgcolor: 'primary.main',
                        }}
                      />
                    </Box>
                  </CardActionArea>
                </Card>
              ))}
            </Stack>
          </>
        )}
      </>
    </Box>
  );
}
