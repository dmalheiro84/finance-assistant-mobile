import { useMemo, useState } from 'react';
import { Alert, Box, MenuItem, Stack, TextField, ToggleButton, ToggleButtonGroup, Typography } from '@mui/material';
import { useNavigate } from 'react-router-dom';
import { useFinanceData } from '../../data/DataContext';
import { getAvailableYears } from '../../data/queries/analise';
import { getMatrizAno } from '../../data/queries/matriz';
import { MatrizGrid } from '../../components/MatrizGrid';
import { ROTULOS_PATAMARES, textoLegenda, type ModoMatriz } from '../../theme/matrizEscala';
import { useTheme } from '@mui/material/styles';
import { darkTokens, lightTokens } from '../../theme/tokens';

/**
 * Matriz (`Matriz`) — ecrã central da v2 (§5.4). Substitui Análise ›
 * Por Grupo + Por Categoria + Comparação de Anos. Âmbito: despesa
 * pessoal, sem imobiliário (Philosophy B) — indicado no cabeçalho.
 */
export function Matriz() {
  const { schema } = useFinanceData();
  const navigate = useNavigate();
  const theme = useTheme();
  const escala = (theme.palette.mode === 'dark' ? darkTokens : lightTokens).matrizEscala;
  const anoSistema = new Date().getFullYear();
  const [modo, setModo] = useState<ModoMatriz>('valores');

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

  const { atual, anterior, erro } = useMemo(() => {
    try {
      return {
        atual: getMatrizAno(anoEfetivo),
        anterior: anosDisponiveis.includes(anoEfetivo - 1) ? getMatrizAno(anoEfetivo - 1) : null,
        erro: null as string | null,
      };
    } catch (err) {
      return { atual: null, anterior: null, erro: err instanceof Error ? err.message : 'Não foi possível calcular a matriz.' };
    }
  }, [anoEfetivo, anosDisponiveis]);

  return (
    <Box p={2} pb={4}>
      <Stack direction="row" justifyContent="space-between" alignItems="center" mb={0.5}>
        <Typography variant="h5" component="h2" fontWeight={700}>
          Matriz
        </Typography>
        <TextField select size="small" value={anoEfetivo} onChange={(e) => setAno(Number(e.target.value))}>
          {anosDisponiveis.map((a) => (
            <MenuItem key={a} value={a}>
              {a}
            </MenuItem>
          ))}
        </TextField>
      </Stack>
      <Typography variant="caption" color="text.secondary" display="block" mb={1.5}>
        Despesa pessoal — exclui imobiliário.
      </Typography>

      <ToggleButtonGroup
        size="small"
        exclusive
        value={modo}
        onChange={(_, v: ModoMatriz | null) => v && setModo(v)}
        sx={{ mb: 1.5 }}
      >
        <ToggleButton value="valores">Valores</ToggleButton>
        <ToggleButton value="variacao">Variação</ToggleButton>
        <ToggleButton value="homologo">vs {anoEfetivo - 1}</ToggleButton>
      </ToggleButtonGroup>

      {erro && <Alert severity="warning">{erro}</Alert>}

      {atual && (
        <>
          {atual.rubricas.length === 0 ? (
            <Alert severity="info">Sem despesas pessoais registadas em {anoEfetivo}.</Alert>
          ) : (
            <MatrizGrid
              ano={anoEfetivo}
              atual={atual}
              anterior={anterior}
              modo={modo}
              onCelulaClick={(grupo, mes) => navigate(`/detalhe/${encodeURIComponent(grupo)}/${anoEfetivo}/${mes}`)}
            />
          )}

          <Stack direction="row" spacing={1.5} alignItems="center" flexWrap="wrap" useFlexGap mt={1.5}>
            {ROTULOS_PATAMARES.map((rotulo, i) => (
              <Stack key={rotulo} direction="row" spacing={0.5} alignItems="center">
                <Box sx={{ width: 14, height: 14, bgcolor: escala[i], border: 1, borderColor: 'divider', borderRadius: 0.5 }} />
                <Typography variant="caption" color="text.secondary">
                  {rotulo}
                </Typography>
              </Stack>
            ))}
          </Stack>
          <Typography variant="caption" color="text.secondary" display="block" mt={0.5}>
            {textoLegenda(modo)}
          </Typography>
        </>
      )}
    </Box>
  );
}
