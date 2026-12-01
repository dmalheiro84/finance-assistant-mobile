import { createTheme, responsiveFontSizes, type ThemeOptions } from '@mui/material/styles';
import { ptPT } from '@mui/material/locale';
import { darkTokens, lightTokens, type DesignTokens } from './tokens';

// Tema MD3 construído a partir dos tokens de design da v2 (§6 da
// especificação). Mapeamento para a paleta MUI, para que os componentes
// existentes (KpiCard, gráficos) que já usam color="success.main" /
// "error.main" / "text.primary" continuem a funcionar sem alterações:
//   indigo → primary (ligações, imóveis)
//   teal   → success (abaixo do normal, positivo)
//   rust   → error   (acima do normal, negativo)
//   ink/ink2/ink3 → text.primary/secondary/disabled
//   rule   → divider
//   paper/surface → background.default/paper

function buildTheme(mode: 'light' | 'dark', tokens: DesignTokens) {
  const options: ThemeOptions = {
    palette: {
      mode,
      primary: { main: tokens.indigo },
      success: { main: tokens.teal, dark: tokens.tealDeep },
      error: { main: tokens.rust, dark: tokens.rustDeep },
      text: { primary: tokens.ink, secondary: tokens.ink2, disabled: tokens.ink3 },
      divider: tokens.rule,
      background: { default: tokens.paper, paper: tokens.surface },
    },
    typography: {
      fontFamily: ['"IBM Plex Sans"', '"Segoe UI"', 'system-ui', '-apple-system', 'sans-serif'].join(','),
    },
    shape: {
      borderRadius: 16,
    },
    components: {
      MuiCssBaseline: {
        styleOverrides: {
          // font-variant-numeric: tabular-nums em todos os números (§6) —
          // aplicado globalmente porque não há forma de "visar só os
          // números" em CSS; é inócuo em texto não numérico.
          body: {
            fontVariantNumeric: 'tabular-nums',
          },
        },
      },
    },
  };
  return responsiveFontSizes(createTheme(options, ptPT));
}

export const lightTheme = buildTheme('light', lightTokens);
export const darkTheme = buildTheme('dark', darkTokens);

/** Fonte monoespaçada exclusiva das células numéricas da Matriz (§6). */
export const MATRIX_FONT_FAMILY = '"IBM Plex Mono", "SFMono-Regular", Consolas, monospace';
