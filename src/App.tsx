import { useMemo } from 'react';
import { CssBaseline, ThemeProvider, useMediaQuery } from '@mui/material';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { FinanceDataProvider } from './data/DataContext';
import { ImportFileProvider } from './data/ImportFileContext';
import { ConfigProvider } from './data/ConfigContext';
import { ConfigFileProvider } from './data/ConfigFileContext';
import { AuthGate } from './auth/AuthGate';
import { Header } from './components/Header';
import { BottomNav } from './components/BottomNav';
import { Resumo } from './pages/resumo/Resumo';
import { Matriz } from './pages/matriz/Matriz';
import { Transacoes } from './pages/transacoes/Transacoes';
import { PatrimonioTop } from './pages/patrimonio-v2/PatrimonioTop';
import { Fire } from './pages/Fire';
import { Kpis } from './pages/kpis/Kpis';
import { Alertas } from './pages/alertas/Alertas';
import { DetalheCelula } from './pages/detalhe/DetalheCelula';
import { Imovel } from './pages/imovel/Imovel';
import { InvestimentosDetail } from './pages/investimentos-v2/InvestimentosDetail';
import { Produto } from './pages/produto/Produto';
import { darkTheme, lightTheme } from './theme/theme';

// v2 — cinco separadores de topo + seis ecrãs de detalhe (especificação
// v2 §4). Zero separadores aninhados: cada ecrã de detalhe tem o seu
// próprio endereço e botão de voltar (ver DetailHeader/PlaceholderScreen),
// nunca um <Tabs> dentro de outro ecrã.
function AppShell() {
  return (
    <AuthGate>
      <Header />
      <Routes>
        <Route path="/" element={<Resumo />} />
        <Route path="/matriz" element={<Matriz />} />
        <Route path="/transacoes" element={<Transacoes />} />
        <Route path="/patrimonio" element={<PatrimonioTop />} />
        <Route path="/fire" element={<Fire />} />

        <Route path="/kpis" element={<Kpis />} />
        <Route path="/alertas" element={<Alertas />} />
        <Route path="/detalhe/:rubrica/:ano/:mes" element={<DetalheCelula />} />
        <Route path="/imovel/:chave" element={<Imovel />} />
        <Route path="/investimentos" element={<InvestimentosDetail />} />
        <Route path="/produto/:nome" element={<Produto />} />
      </Routes>
      <BottomNav />
    </AuthGate>
  );
}

export default function App() {
  const prefersDark = useMediaQuery('(prefers-color-scheme: dark)');
  const theme = useMemo(() => (prefersDark ? darkTheme : lightTheme), [prefersDark]);

  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <BrowserRouter basename={import.meta.env.BASE_URL}>
        <FinanceDataProvider>
          <ImportFileProvider>
            <ConfigProvider>
              <ConfigFileProvider>
                <AppShell />
              </ConfigFileProvider>
            </ConfigProvider>
          </ImportFileProvider>
        </FinanceDataProvider>
      </BrowserRouter>
    </ThemeProvider>
  );
}
