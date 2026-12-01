import { useMemo } from 'react';
import { Alert, Box, Card, CardActionArea, Stack, Typography } from '@mui/material';
import { useNavigate } from 'react-router-dom';
import { useConfig } from '../../data/ConfigContext';
import {
  getDisponibilidadesPatrimonio,
  getInvestimentosPorTipologia,
  getPropertyPnl,
  summarizeRealEstateAndVehicles,
} from '../../data/queries/patrimonio';
import { getAvailableYears } from '../../data/queries/analise';
import { getInvestSummaryByTipologia } from '../../data/queries/investimentos';
import { formatCurrency, formatPercent } from '../../theme/format';

const CLASSES_CORES: Record<string, string> = {
  Imóveis: '#2F4A7A',
  Investimentos: '#0F6E6E',
  Veículos: '#B4531A',
  Disponibilidades: '#8b5cf6',
};

/**
 * Património (v2 §5.7) — substitui o módulo Património (v1, 4 tabs:
 * Visão Global/Imóveis/Veículos/Configuração — Configuração é só
 * escrita, fora do âmbito read-only). Total = sempre ativos BRUTOS:
 * nenhuma fonte de dados regista passivos (crédito habitação,
 * financiamento de veículos) — ver CLAUDE.md.
 */
export function PatrimonioTop() {
  const navigate = useNavigate();
  const { config } = useConfig();

  const { dados, erro } = useMemo(() => {
    try {
      const patrimonioFisico = summarizeRealEstateAndVehicles(config);
      const investimentosPorTipologia = getInvestimentosPorTipologia();
      const totalInvestimentos = investimentosPorTipologia.reduce((s, r) => s + r.valor, 0);
      const disponibilidades = getDisponibilidadesPatrimonio();
      const totalImoveis = patrimonioFisico?.totalImoveis ?? 0;
      const totalVeiculos = patrimonioFisico?.totalVeiculos ?? 0;
      const total = totalImoveis + totalInvestimentos + totalVeiculos + disponibilidades;

      const anoMaisRecente = getAvailableYears()[0] ?? null;
      const pnlArrendamento = config
        ? getPropertyPnl(config.imoveis, anoMaisRecente ? [anoMaisRecente] : undefined).filter(
            (p) => p.tipo !== 'Habitação Própria',
          )
        : [];

      const resumoInvest = getInvestSummaryByTipologia();
      const nAtivos = resumoInvest.filter((r) => r.status === 'Ativo').length;
      const nTerminados = resumoInvest.filter((r) => r.status === 'Terminado').length;

      return {
        dados: {
          patrimonioFisico,
          totalImoveis,
          totalInvestimentos,
          totalVeiculos,
          disponibilidades,
          total,
          pnlArrendamento,
          anoMaisRecente,
          nAtivos,
          nTerminados,
        },
        erro: null as string | null,
      };
    } catch (err) {
      return { dados: null, erro: err instanceof Error ? err.message : 'Não foi possível calcular o património.' };
    }
  }, [config]);

  return (
    <Box p={2} pb={4}>
      <Typography variant="h5" component="h2" fontWeight={700} mb={2}>
        Património
      </Typography>

      {erro && <Alert severity="warning">{erro}</Alert>}

      {dados && (
        <>
          <Card variant="outlined" sx={{ p: 2, mb: 2 }}>
            <Typography variant="caption" color="text.secondary">
              Total de ativos brutos
            </Typography>
            <Typography variant="h4" component="p" fontWeight={700} sx={{ fontVariantNumeric: 'tabular-nums' }} mb={1}>
              {formatCurrency(dados.total)}
            </Typography>
            <Box sx={{ display: 'flex', height: 10, borderRadius: 1, overflow: 'hidden', mb: 1 }}>
              {(
                [
                  ['Imóveis', dados.totalImoveis],
                  ['Investimentos', dados.totalInvestimentos],
                  ['Veículos', dados.totalVeiculos],
                  ['Disponibilidades', dados.disponibilidades],
                ] as const
              ).map(([nome, valor]) => (
                <Box
                  key={nome}
                  sx={{
                    width: dados.total > 0 ? `${(valor / dados.total) * 100}%` : 0,
                    bgcolor: CLASSES_CORES[nome],
                  }}
                />
              ))}
            </Box>
            <Stack direction="row" spacing={2} flexWrap="wrap" useFlexGap>
              {(
                [
                  ['Imóveis', dados.totalImoveis],
                  ['Investimentos', dados.totalInvestimentos],
                  ['Veículos', dados.totalVeiculos],
                  ['Disponibilidades', dados.disponibilidades],
                ] as const
              ).map(([nome, valor]) => (
                <Stack key={nome} direction="row" spacing={0.5} alignItems="center">
                  <Box sx={{ width: 10, height: 10, borderRadius: '50%', bgcolor: CLASSES_CORES[nome] }} />
                  <Typography variant="caption">
                    {nome}: {formatCurrency(valor)}
                    {dados.total > 0 && ` (${formatPercent((valor / dados.total) * 100)})`}
                  </Typography>
                </Stack>
              ))}
            </Stack>
          </Card>

          <Alert severity="info" sx={{ mb: 3 }}>
            Nem o finance.db nem o finance_config.json têm crédito habitação, financiamento de veículos ou qualquer
            outro passivo — por isso este é sempre o valor bruto dos ativos, nunca o património líquido real.
          </Alert>

          <Typography variant="h6" component="h3" gutterBottom>
            Imóveis
          </Typography>
          {!dados.patrimonioFisico ? (
            <Alert severity="info" sx={{ mb: 3 }}>
              Sem dados de origem — importa o finance_config.json para veres imóveis aqui.
            </Alert>
          ) : (
            <>
              {dados.patrimonioFisico.habitacaoPropria.length > 0 && (
                <Box mb={1.5}>
                  <Typography variant="caption" color="text.secondary" display="block" mb={0.5}>
                    Habitação própria
                  </Typography>
                  <Stack spacing={1}>
                    {dados.patrimonioFisico.habitacaoPropria.map((im) => (
                      <Card key={im.chave} variant="outlined" sx={{ p: 1.5 }}>
                        <Stack direction="row" justifyContent="space-between">
                          <Typography variant="body2" fontWeight={600}>
                            {im.nome}
                          </Typography>
                          <Typography variant="body2" fontWeight={700}>
                            {formatCurrency(im.valorMercado)}
                          </Typography>
                        </Stack>
                      </Card>
                    ))}
                  </Stack>
                </Box>
              )}

              {dados.patrimonioFisico.imoveisArrendamento.length > 0 && (
                <Box mb={3}>
                  <Typography variant="caption" color="text.secondary" display="block" mb={0.5}>
                    Arrendados
                  </Typography>
                  <Stack spacing={1}>
                    {dados.patrimonioFisico.imoveisArrendamento.map((im) => {
                      const pnl = dados.pnlArrendamento.find((p) => p.imovel === im.chave);
                      const yieldLiquida = pnl && im.valorMercado > 0 ? (pnl.saldo / im.valorMercado) * 100 : null;
                      return (
                        <Card key={im.chave} variant="outlined">
                          <CardActionArea onClick={() => navigate(`/imovel/${encodeURIComponent(im.chave)}`)} sx={{ p: 1.5 }}>
                            <Stack direction="row" justifyContent="space-between">
                              <Typography variant="body2" fontWeight={600}>
                                {im.nome}
                              </Typography>
                              <Typography variant="body2" fontWeight={700}>
                                {formatCurrency(im.valorMercado)}
                              </Typography>
                            </Stack>
                            {pnl && (
                              <Typography variant="caption" color="text.secondary" display="block" mt={0.5}>
                                Renda anual {dados.anoMaisRecente}: {formatCurrency(pnl.rendas)}
                                {yieldLiquida !== null && ` · Yield líquida: ${formatPercent(yieldLiquida)}`}
                              </Typography>
                            )}
                          </CardActionArea>
                        </Card>
                      );
                    })}
                  </Stack>
                </Box>
              )}
            </>
          )}

          <Typography variant="h6" component="h3" gutterBottom>
            Investimentos
          </Typography>
          <Card variant="outlined" sx={{ mb: 3 }}>
            <CardActionArea onClick={() => navigate('/investimentos')} sx={{ p: 2 }}>
              <Stack direction="row" justifyContent="space-between" alignItems="center">
                <Box>
                  <Typography fontWeight={600}>Carteira de investimento</Typography>
                  <Typography variant="body2" color="text.secondary">
                    {dados.nAtivos} {dados.nAtivos === 1 ? 'ativo' : 'ativos'} · {dados.nTerminados}{' '}
                    {dados.nTerminados === 1 ? 'terminado' : 'terminados'}
                  </Typography>
                </Box>
                <Typography variant="h6" fontWeight={700} sx={{ fontVariantNumeric: 'tabular-nums' }}>
                  {formatCurrency(dados.totalInvestimentos)}
                </Typography>
              </Stack>
            </CardActionArea>
          </Card>

          <Typography variant="h6" component="h3" gutterBottom>
            Veículos e contas
          </Typography>
          <Stack spacing={1}>
            {dados.patrimonioFisico?.veiculos.map((v) => (
              <Card key={v.nome} variant="outlined" sx={{ p: 1.5 }}>
                <Stack direction="row" justifyContent="space-between">
                  <Typography variant="body2">{v.nome}</Typography>
                  <Typography variant="body2" fontWeight={600}>
                    {formatCurrency(v.valor)}
                  </Typography>
                </Stack>
              </Card>
            ))}
            <Card variant="outlined" sx={{ p: 1.5 }}>
              <Stack direction="row" justifyContent="space-between">
                <Typography variant="body2">Contas à ordem (disponibilidades)</Typography>
                <Typography variant="body2" fontWeight={600}>
                  {formatCurrency(dados.disponibilidades)}
                </Typography>
              </Stack>
            </Card>
          </Stack>
        </>
      )}
    </Box>
  );
}
