import { Paper, BottomNavigation, BottomNavigationAction } from '@mui/material';
import SummarizeIcon from '@mui/icons-material/Summarize';
import GridViewIcon from '@mui/icons-material/GridView';
import ReceiptLongIcon from '@mui/icons-material/ReceiptLong';
import AccountBalanceIcon from '@mui/icons-material/AccountBalance';
import LocalFireDepartmentIcon from '@mui/icons-material/LocalFireDepartment';
import { useLocation, useNavigate } from 'react-router-dom';

// v2 — cinco separadores de topo (especificação v2 §4). Os seis ecrãs de
// detalhe (KPIs, Alertas, Detalhe da célula, Imóvel, Investimentos,
// Produto) não aparecem aqui: chega-se a partir do ecrã de topo
// correspondente, nunca por este nav — zero separadores aninhados.
const SEPARADORES = [
  { path: '/', label: 'Resumo', icon: <SummarizeIcon /> },
  { path: '/matriz', label: 'Matriz', icon: <GridViewIcon /> },
  { path: '/transacoes', label: 'Transacções', icon: <ReceiptLongIcon /> },
  { path: '/patrimonio', label: 'Património', icon: <AccountBalanceIcon /> },
  { path: '/fire', label: 'FIRE', icon: <LocalFireDepartmentIcon /> },
] as const;

/** Mapa de cada ecrã de detalhe para o separador de topo a que pertence (para realçar o separador certo). */
const DETALHE_PARA_SEPARADOR: Record<string, string> = {
  '/kpis': '/',
  '/alertas': '/',
  '/detalhe': '/matriz',
  '/imovel': '/patrimonio',
  '/investimentos': '/patrimonio',
  '/produto': '/patrimonio',
};

export function BottomNav() {
  const location = useLocation();
  const navigate = useNavigate();

  const primeiroSegmento = `/${location.pathname.split('/')[1] ?? ''}`;
  const pathEfetivo = DETALHE_PARA_SEPARADOR[primeiroSegmento] ?? location.pathname;
  const currentIndex = SEPARADORES.findIndex((separador) => separador.path === pathEfetivo);

  return (
    <Paper elevation={3} sx={{ position: 'sticky', bottom: 0, left: 0, right: 0 }}>
      <BottomNavigation
        showLabels
        value={currentIndex === -1 ? 0 : currentIndex}
        onChange={(_event, newIndex: number) => {
          const separador = SEPARADORES[newIndex];
          if (separador) navigate(separador.path);
        }}
      >
        {SEPARADORES.map((separador) => (
          <BottomNavigationAction key={separador.path} label={separador.label} icon={separador.icon} />
        ))}
      </BottomNavigation>
    </Paper>
  );
}
