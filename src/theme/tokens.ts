// Tokens de design da v2 (docs/especificacao-v2.md §6). Não reinterpretar
// os valores de modo claro — estão na especificação. O modo escuro não
// tem valores especificados; foram derivados mantendo a mesma lógica de
// uso (teal = abaixo do normal/positivo, rust = acima do normal/
// negativo, indigo = ligações/imóveis) com luminosidade invertida, para
// que a escala divergente continue distinguível por luminosidade além
// do tom, como pedido em §6.

export interface DesignTokens {
  paper: string;
  surface: string;
  ink: string;
  ink2: string;
  ink3: string;
  rule: string;
  ruleSoft: string;
  teal: string;
  tealDeep: string;
  rust: string;
  rustDeep: string;
  indigo: string;
  /** Escala divergente das células da Matriz: [muito abaixo, abaixo, normal, acima, muito acima]. */
  matrizEscala: [string, string, string, string, string];
}

export const lightTokens: DesignTokens = {
  paper: '#FAFAF9',
  surface: '#FFFFFF',
  ink: '#14171A',
  ink2: '#3C424A',
  ink3: '#5A6169',
  rule: '#E4E5E1',
  ruleSoft: '#EFF0EC',
  teal: '#0F6E6E',
  tealDeep: '#0A5151',
  rust: '#B4531A',
  rustDeep: '#7A3509',
  indigo: '#2F4A7A',
  matrizEscala: ['#CFE4E0', '#E6F0EE', '#FFFFFF', '#FBECE2', '#F6D9C4'],
};

export const darkTokens: DesignTokens = {
  paper: '#14171A',
  surface: '#1C2024',
  ink: '#F2F3F1',
  ink2: '#C6CAD0',
  ink3: '#9199A1',
  rule: '#333A41',
  ruleSoft: '#262B30',
  teal: '#5FC9C2',
  tealDeep: '#9FE0DA',
  rust: '#E08A52',
  rustDeep: '#F3B98D',
  indigo: '#90AEEA',
  matrizEscala: ['#13433F', '#1C3A38', '#1C2024', '#3D2E1E', '#4F3016'],
};
