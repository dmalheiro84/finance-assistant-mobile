// Formatação de valores no formato português: moeda em EUR (1 234,56 €)
// e datas DD/MM/AAAA — usado em toda a aplicação para nunca depender de
// formatações ad-hoc espalhadas pelos componentes.

const currencyFormatter = new Intl.NumberFormat('pt-PT', {
  style: 'currency',
  currency: 'EUR',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const numberFormatter = new Intl.NumberFormat('pt-PT', {
  minimumFractionDigits: 0,
  maximumFractionDigits: 1,
});

const percentFormatter = new Intl.NumberFormat('pt-PT', {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});

export function formatCurrency(value: number): string {
  return currencyFormatter.format(value);
}

export function formatNumber(value: number): string {
  return numberFormatter.format(value);
}

/** @param value já em percentagem (ex.: 24.3, não 0.243) */
export function formatPercent(value: number): string {
  return `${percentFormatter.format(value)}%`;
}

export function formatDate(date: Date): string {
  const dd = String(date.getDate()).padStart(2, '0');
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const yyyy = date.getFullYear();
  return `${dd}/${mm}/${yyyy}`;
}

export function formatDateTime(date: Date): string {
  const hh = String(date.getHours()).padStart(2, '0');
  const min = String(date.getMinutes()).padStart(2, '0');
  return `${formatDate(date)} ${hh}:${min}`;
}

export function formatMonthLabel(year: number, month: number): string {
  const meses = [
    'Jan',
    'Fev',
    'Mar',
    'Abr',
    'Mai',
    'Jun',
    'Jul',
    'Ago',
    'Set',
    'Out',
    'Nov',
    'Dez',
  ];
  return `${meses[month - 1]}/${String(year).slice(-2)}`;
}

const MESES_PT_COMPLETOS = [
  'Janeiro',
  'Fevereiro',
  'Março',
  'Abril',
  'Maio',
  'Junho',
  'Julho',
  'Agosto',
  'Setembro',
  'Outubro',
  'Novembro',
  'Dezembro',
];

/** Nome completo do mês (1-12), ex.: "Setembro". */
export function formatMonthName(month: number): string {
  return MESES_PT_COMPLETOS[month - 1] ?? '';
}

/** "Setembro de 2025". */
export function formatMonthYearFull(month: number, year: number): string {
  return `${formatMonthName(month)} de ${year}`;
}

/** Sinal explícito: "+12,3%" ou "-8,0%" (formatPercent não acrescenta "+"). */
export function formatSignedPercent(value: number): string {
  return `${value >= 0 ? '+' : ''}${formatPercent(value)}`;
}

/** Sinal explícito em euros: "+120,00 €" ou "-45,00 €". */
export function formatSignedCurrency(value: number): string {
  return `${value >= 0 ? '+' : ''}${formatCurrency(value)}`;
}
