// Escala de cor divergente das células da Matriz (especificação v2
// §6/§7.2) — cinco patamares pelo desvio percentual (face à mediana da
// linha, à variação mensal, ou ao homólogo, segundo o modo activo).
// Não é a magnitude do valor: um desvio nulo (linha estável, ou
// mediana/divisor zero) fica sempre neutro — comportamento desejado.

export type IndiceEscala = 0 | 1 | 2 | 3 | 4;

/** Índice na escala (0 = muito abaixo … 4 = muito acima) para um desvio percentual. null ⇒ neutro (índice 2). */
export function indiceEscala(desvioPct: number | null): IndiceEscala {
  if (desvioPct === null) return 2;
  if (desvioPct >= 60) return 4;
  if (desvioPct >= 20) return 3;
  if (desvioPct > -20) return 2;
  if (desvioPct > -40) return 1;
  return 0;
}

export function corPorDesvio(desvioPct: number | null, escala: readonly [string, string, string, string, string]): string {
  return escala[indiceEscala(desvioPct)];
}

export const ROTULOS_PATAMARES = ['Muito abaixo', 'Abaixo', 'Normal', 'Acima', 'Muito acima'] as const;

export type ModoMatriz = 'valores' | 'variacao' | 'homologo';

export function textoLegenda(modo: ModoMatriz): string {
  switch (modo) {
    case 'valores':
      return 'Cor = desvio face à mediana da própria linha (não a magnitude do valor).';
    case 'variacao':
      return 'Cor = variação percentual face ao mês anterior.';
    case 'homologo':
      return 'Cor = variação percentual face ao mesmo mês do ano anterior.';
  }
}
