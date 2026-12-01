// XIRR (TIR) sobre fluxos de caixa datados — especificação v2 §5.10
// ("Como é calculada a TIR"). Semântica NOVA da v2, sem equivalente no
// desktop (que só mostra retorno simples) — Newton-Raphson com
// bisseção de recurso, exatamente como pedido pela especificação.
//
// Convenção de sinais: compras/reforços negativos, resgates/dividendos
// positivos, valor atual como fluxo final positivo na data de
// avaliação; produtos terminados usam a data do último resgate como
// fluxo final (já é a última movimentação, sem fluxo extra). Não
// convergindo, devolve null — a UI mostra travessão em vez de um
// número aproximado: nunca fabricar precisão que não existe.

export interface FluxoDatado {
  /** AAAA-MM-DD */
  data: string;
  valor: number;
}

function anosEntre(dataBase: string, data: string): number {
  return (new Date(data).getTime() - new Date(dataBase).getTime()) / (365 * 86400000);
}

function npv(taxa: number, fluxos: FluxoDatado[], dataBase: string): number {
  return fluxos.reduce((soma, f) => soma + f.valor / Math.pow(1 + taxa, anosEntre(dataBase, f.data)), 0);
}

function dnpv(taxa: number, fluxos: FluxoDatado[], dataBase: string): number {
  return fluxos.reduce((soma, f) => {
    const t = anosEntre(dataBase, f.data);
    if (t === 0) return soma;
    return soma - (t * f.valor) / Math.pow(1 + taxa, t + 1);
  }, 0);
}

/**
 * XIRR por Newton-Raphson, com bisseção de recurso quando não converge
 * (derivada perto de zero, oscilação). `fluxos` precisa de pelo menos
 * um valor negativo e um positivo — sem isso não há taxa que resolva.
 * Devolve null quando não converge em nenhum dos dois métodos.
 */
export function xirr(fluxos: FluxoDatado[]): number | null {
  const comValor = fluxos.filter((f) => f.valor !== 0);
  if (comValor.length < 2) return null;
  if (!comValor.some((f) => f.valor < 0) || !comValor.some((f) => f.valor > 0)) return null;

  const ordenados = [...comValor].sort((a, b) => (a.data < b.data ? -1 : a.data > b.data ? 1 : 0));
  const dataBase = ordenados[0]!.data;

  let taxa = 0.1;
  for (let i = 0; i < 100; i++) {
    const valor = npv(taxa, ordenados, dataBase);
    const derivada = dnpv(taxa, ordenados, dataBase);
    if (derivada === 0 || !Number.isFinite(derivada)) break;
    const proxima = taxa - valor / derivada;
    if (!Number.isFinite(proxima) || proxima <= -1) break;
    if (Math.abs(proxima - taxa) < 1e-7) return proxima;
    taxa = proxima;
  }

  let baixo = -0.99;
  let alto = 10;
  let npvBaixo = npv(baixo, ordenados, dataBase);
  const npvAlto = npv(alto, ordenados, dataBase);
  if (!Number.isFinite(npvBaixo) || !Number.isFinite(npvAlto) || npvBaixo * npvAlto > 0) return null;

  for (let i = 0; i < 200; i++) {
    const meio = (baixo + alto) / 2;
    const npvMeio = npv(meio, ordenados, dataBase);
    if (Math.abs(npvMeio) < 1e-6 || alto - baixo < 1e-9) return meio;
    if (npvBaixo * npvMeio < 0) {
      alto = meio;
    } else {
      baixo = meio;
      npvBaixo = npvMeio;
    }
  }
  return null;
}
