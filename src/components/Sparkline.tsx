import { Box, Stack, Typography } from '@mui/material';
import { Line, LineChart, ReferenceDot, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { formatCurrency, formatMonthLabel } from '../theme/format';
import { useTheme } from '@mui/material/styles';

interface SparklineProps {
  ano: number;
  /** Saldo de cada mês (índice 0 = Janeiro), só os meses com dados. */
  valores: { mes: number; saldo: number }[];
}

/** Sparkline do saldo mensal do ano (Resumo §5.1) — destaca o mês mais negativo. */
export function Sparkline({ ano, valores }: SparklineProps) {
  const theme = useTheme();

  if (valores.length === 0) return null;

  const dados = valores.map((v) => ({ mes: v.mes, saldo: v.saldo, label: formatMonthLabel(ano, v.mes) }));
  const pior = dados.reduce((min, atual) => (atual.saldo < min.saldo ? atual : min), dados[0]!);

  return (
    <Stack spacing={0.5}>
      <Box sx={{ width: '100%', height: 56 }}>
        <ResponsiveContainer>
          <LineChart data={dados} margin={{ top: 4, right: 4, left: 4, bottom: 4 }}>
            <XAxis dataKey="mes" hide />
            <YAxis hide domain={['auto', 'auto']} />
            <Tooltip
              formatter={(value: number) => formatCurrency(value)}
              labelFormatter={(_label, payload) => payload[0]?.payload.label ?? ''}
            />
            <Line
              type="monotone"
              dataKey="saldo"
              stroke={theme.palette.primary.main}
              strokeWidth={2}
              dot={false}
              isAnimationActive={false}
            />
            <ReferenceDot
              x={pior.mes}
              y={pior.saldo}
              r={4}
              fill={theme.palette.error.main}
              stroke="none"
              isFront
            />
          </LineChart>
        </ResponsiveContainer>
      </Box>
      <Typography variant="caption" color="text.secondary">
        Mês mais negativo: {pior.label} ({formatCurrency(pior.saldo)})
      </Typography>
    </Stack>
  );
}
