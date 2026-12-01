import { Box, Chip, Paper, Stack, Typography } from '@mui/material';
import { formatCurrency, formatDate } from '../theme/format';
import type { Transacao } from '../data/queries/transacoes';

interface TransactionCardProps {
  transacao: Transacao;
}

/**
 * Cartão compacto de uma transação — usado em vez de linhas de tabela
 * densa (má leitura em ecrã estreito). Transparência de flags (v2 §5.6,
 * requisito, não detalhe): is_poupanca/is_controlo nunca desaparecem —
 * aparecem a tracejado, texto esbatido, com o motivo escrito da
 * exclusão; is_imobiliario mostra "fora dos KPIs pessoais"; acertos
 * mostram "abate à despesa, não conta como receita".
 */
export function TransactionCard({ transacao }: TransactionCardProps) {
  const isReceita = transacao.tipo === 'Receita';
  const neutro = transacao.isPoupanca || transacao.isControlo;
  const isAcerto = (transacao.categoria ?? '').toLowerCase().includes('acertos');

  return (
    <Paper
      variant="outlined"
      sx={{
        p: 1.5,
        ...(neutro && {
          borderStyle: 'dashed',
          opacity: 0.72,
        }),
      }}
    >
      <Stack direction="row" justifyContent="space-between" alignItems="flex-start" spacing={1}>
        <Box sx={{ minWidth: 0, flex: 1 }}>
          <Typography variant="body2" fontWeight={600} noWrap>
            {transacao.categoria ?? '—'}
          </Typography>
          <Typography variant="caption" color="text.secondary">
            {transacao.data ? formatDate(new Date(transacao.data)) : '—'}
            {transacao.grupo ? ` · ${transacao.grupo}` : ''}
            {transacao.isFixa !== null ? ` · ${transacao.isFixa ? 'fixa' : 'variável'}` : ''}
          </Typography>
          {transacao.comentario && (
            <Typography variant="caption" color="text.secondary" display="block" noWrap>
              {transacao.comentario}
            </Typography>
          )}
        </Box>
        <Typography
          variant="body2"
          fontWeight={700}
          color={isReceita ? 'success.main' : 'error.main'}
          whiteSpace="nowrap"
        >
          {isReceita ? '+' : '-'}
          {formatCurrency(Math.abs(transacao.montante))}
        </Typography>
      </Stack>
      {(transacao.isPoupanca || transacao.isControlo || transacao.isImobiliario || isAcerto) && (
        <Stack direction="row" spacing={0.5} mt={1} flexWrap="wrap" useFlexGap>
          {transacao.isPoupanca && (
            <Chip
              label="Poupança — neutro em todos os totais"
              size="small"
              color="info"
              variant="outlined"
              sx={{ height: 20 }}
            />
          )}
          {transacao.isControlo && (
            <Chip
              label="Controlo — excluído de todas as análises"
              size="small"
              color="warning"
              variant="outlined"
              sx={{ height: 20 }}
            />
          )}
          {transacao.isImobiliario && (
            <Chip label="Imobiliário — fora dos KPIs pessoais" size="small" color="secondary" variant="outlined" sx={{ height: 20 }} />
          )}
          {isAcerto && (
            <Chip
              label="Acerto — abate à despesa, não conta como receita"
              size="small"
              variant="outlined"
              sx={{ height: 20 }}
            />
          )}
        </Stack>
      )}
    </Paper>
  );
}
