import { useMemo, useState } from 'react';
import { Box, IconButton, Typography } from '@mui/material';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import ChevronRightIcon from '@mui/icons-material/ChevronRight';
import { useTheme } from '@mui/material/styles';
import {
  agruparPorGrupo,
  desvioMediana,
  mediana,
  variacaoPct,
  type MatrizAno,
  type MatrizRubrica,
} from '../data/queries/matriz';
import { corPorDesvio, type ModoMatriz } from '../theme/matrizEscala';
import { darkTokens, lightTokens } from '../theme/tokens';
import { formatCurrency, formatMonthLabel } from '../theme/format';
import { MATRIX_FONT_FAMILY } from '../theme/theme';

const LARGURA_ROTULO = 150;
const LARGURA_MES = 60;
const LARGURA_TOTAL = 84;
const ALTURA_LINHA = 44; // alvo de toque ≥ 44px (§6)

interface MatrizGridProps {
  ano: number;
  atual: MatrizAno;
  anterior: MatrizAno | null;
  modo: ModoMatriz;
  onCelulaClick: (grupo: string, mes: number) => void;
}

interface LinhaCalculada {
  id: string;
  label: string;
  nivel: 0 | 1;
  grupo: string;
  valores: number[];
  mediana: number;
  valoresAnterior: number[] | null;
}

function linhaDoRubrica(r: MatrizRubrica, anteriorPorChave: Map<string, MatrizRubrica>, mesesComDados: number): LinhaCalculada {
  return {
    id: `${r.grupo}::${r.rubrica}`,
    label: r.rubrica,
    nivel: 1,
    grupo: r.grupo,
    valores: r.valores,
    mediana: mediana(r.valores.slice(0, mesesComDados)),
    valoresAnterior: anteriorPorChave.get(`${r.grupo}||${r.rubrica}`)?.valores ?? null,
  };
}

/**
 * Grelha da Matriz (§5.4) — rótulos sticky à esquerda, Total sticky à
 * direita, meses em scroll horizontal entre os dois, linha de Total
 * sticky no fundo. Expansão de grupo em rubricas dentro da própria
 * grelha (sem navegação). Fonte monoespaçada (IBM Plex Mono) só nas
 * células numéricas (§6).
 */
export function MatrizGrid({ ano, atual, anterior, modo, onCelulaClick }: MatrizGridProps) {
  const theme = useTheme();
  const escala = (theme.palette.mode === 'dark' ? darkTokens : lightTokens).matrizEscala;
  const [gruposAbertos, setGruposAbertos] = useState<Set<string>>(new Set());

  const grupos = useMemo(() => agruparPorGrupo(atual), [atual]);
  const gruposAnterior = useMemo(() => (anterior ? agruparPorGrupo(anterior) : []), [anterior]);
  const anteriorPorRubrica = useMemo(
    () => new Map((anterior?.rubricas ?? []).map((r) => [`${r.grupo}||${r.rubrica}`, r])),
    [anterior],
  );
  const anteriorGrupoPorNome = useMemo(() => new Map(gruposAnterior.map((g) => [g.grupo, g])), [gruposAnterior]);

  const linhas: LinhaCalculada[] = useMemo(() => {
    const out: LinhaCalculada[] = [];
    for (const g of grupos) {
      out.push({
        id: g.grupo,
        label: g.grupo,
        nivel: 0,
        grupo: g.grupo,
        valores: g.valores,
        mediana: mediana(g.valores.slice(0, atual.mesesComDados)),
        valoresAnterior: anteriorGrupoPorNome.get(g.grupo)?.valores ?? null,
      });
      if (gruposAbertos.has(g.grupo)) {
        for (const r of g.rubricas) {
          out.push(linhaDoRubrica(r, anteriorPorRubrica, atual.mesesComDados));
        }
      }
    }
    return out;
  }, [grupos, gruposAbertos, anteriorGrupoPorNome, anteriorPorRubrica, atual.mesesComDados]);

  const totalPorMes = useMemo(() => {
    const totais = new Array(12).fill(0);
    for (const g of grupos) {
      for (let i = 0; i < 12; i++) totais[i] += g.valores[i];
    }
    return totais;
  }, [grupos]);
  const totalAnoAtual = totalPorMes.reduce((s, v) => s + v, 0);

  function desvioDaLinha(linha: LinhaCalculada, mes: number): number | null {
    const valor = linha.valores[mes - 1] ?? 0;
    if (modo === 'valores') return desvioMediana(valor, linha.mediana);
    if (modo === 'variacao') {
      if (mes === 1) return null; // primeiro mês do ano ⇒ travessão (§7.2)
      return variacaoPct(valor, linha.valores[mes - 2] ?? null);
    }
    // homólogo
    const valorAnterior = linha.valoresAnterior ? linha.valoresAnterior[mes - 1] ?? null : null;
    return variacaoPct(valor, valorAnterior);
  }

  function textoCelula(linha: LinhaCalculada, mes: number): string {
    const valor = linha.valores[mes - 1] ?? 0;
    if (modo === 'valores') return formatCurrency(valor);
    const d = desvioDaLinha(linha, mes);
    return d === null ? '—' : `${d >= 0 ? '+' : ''}${d.toFixed(0)}%`;
  }

  const estiloCelulaBase = {
    minWidth: LARGURA_MES,
    width: LARGURA_MES,
    height: ALTURA_LINHA,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontFamily: MATRIX_FONT_FAMILY,
    fontSize: 11,
    fontVariantNumeric: 'tabular-nums' as const,
    borderBottom: `1px solid ${theme.palette.divider}`,
    cursor: 'pointer',
    flexShrink: 0,
  };

  return (
    <Box sx={{ border: 1, borderColor: 'divider', borderRadius: 2, overflow: 'hidden' }}>
      <Box sx={{ display: 'flex', overflowX: 'auto' }}>
        {/* Coluna de rótulos — sticky à esquerda */}
        <Box sx={{ position: 'sticky', left: 0, zIndex: 3, bgcolor: 'background.paper', flexShrink: 0 }}>
          <Box
            sx={{
              width: LARGURA_ROTULO,
              height: ALTURA_LINHA,
              display: 'flex',
              alignItems: 'center',
              px: 1,
              fontWeight: 700,
              fontSize: 12,
              borderBottom: `1px solid ${theme.palette.divider}`,
              borderRight: `1px solid ${theme.palette.divider}`,
            }}
          >
            Rubrica
          </Box>
          {linhas.map((linha) => (
            <Box
              key={linha.id}
              sx={{
                width: LARGURA_ROTULO,
                height: ALTURA_LINHA,
                display: 'flex',
                alignItems: 'center',
                pl: linha.nivel === 1 ? 3 : 1,
                pr: 0.5,
                gap: 0.25,
                borderBottom: `1px solid ${theme.palette.divider}`,
                borderRight: `1px solid ${theme.palette.divider}`,
                cursor: linha.nivel === 0 ? 'pointer' : 'default',
              }}
              onClick={
                linha.nivel === 0
                  ? () =>
                      setGruposAbertos((prev) => {
                        const next = new Set(prev);
                        if (next.has(linha.grupo)) next.delete(linha.grupo);
                        else next.add(linha.grupo);
                        return next;
                      })
                  : undefined
              }
            >
              {linha.nivel === 0 && (
                <IconButton size="small" sx={{ p: 0 }} aria-label="Expandir/colapsar">
                  {gruposAbertos.has(linha.grupo) ? <ExpandMoreIcon fontSize="small" /> : <ChevronRightIcon fontSize="small" />}
                </IconButton>
              )}
              <Typography
                variant="caption"
                fontWeight={linha.nivel === 0 ? 700 : 400}
                noWrap
                sx={{ fontSize: linha.nivel === 0 ? 12 : 11 }}
              >
                {linha.label}
              </Typography>
            </Box>
          ))}
          <Box
            sx={{
              position: 'sticky',
              bottom: 0,
              width: LARGURA_ROTULO,
              height: ALTURA_LINHA,
              display: 'flex',
              alignItems: 'center',
              px: 1,
              fontWeight: 700,
              fontSize: 12,
              bgcolor: 'background.paper',
              borderRight: `1px solid ${theme.palette.divider}`,
              borderTop: `2px solid ${theme.palette.divider}`,
            }}
          >
            Total
          </Box>
        </Box>

        {/* Meses — scroll horizontal */}
        <Box sx={{ flexShrink: 0 }}>
          <Box sx={{ display: 'flex' }}>
            {Array.from({ length: 12 }, (_, i) => i + 1).map((mes) => (
              <Box
                key={mes}
                sx={{
                  ...estiloCelulaBase,
                  cursor: 'default',
                  fontWeight: 700,
                  fontFamily: theme.typography.fontFamily,
                }}
              >
                {formatMonthLabel(ano, mes).split('/')[0]}
              </Box>
            ))}
          </Box>
          {linhas.map((linha) => (
            <Box key={linha.id} sx={{ display: 'flex' }}>
              {Array.from({ length: 12 }, (_, i) => i + 1).map((mes) => {
                const desvio = desvioDaLinha(linha, mes);
                const cor = corPorDesvio(desvio, escala);
                return (
                  <Box
                    key={mes}
                    sx={{ ...estiloCelulaBase, bgcolor: cor, color: theme.palette.getContrastText(theme.palette.background.paper) }}
                    onClick={() => onCelulaClick(linha.grupo, mes)}
                    title={`${linha.label} · ${formatMonthLabel(ano, mes)}`}
                  >
                    {textoCelula(linha, mes)}
                  </Box>
                );
              })}
            </Box>
          ))}
          <Box
            sx={{
              display: 'flex',
              position: 'sticky',
              bottom: 0,
              bgcolor: 'background.paper',
            }}
          >
            {Array.from({ length: 12 }, (_, i) => i + 1).map((mes) => (
              <Box
                key={mes}
                sx={{
                  ...estiloCelulaBase,
                  cursor: 'default',
                  fontWeight: 700,
                  borderTop: `2px solid ${theme.palette.divider}`,
                }}
              >
                {formatCurrency(totalPorMes[mes - 1] ?? 0)}
              </Box>
            ))}
          </Box>
        </Box>

        {/* Coluna de Total — sticky à direita */}
        <Box sx={{ position: 'sticky', right: 0, zIndex: 3, bgcolor: 'background.paper', flexShrink: 0 }}>
          <Box
            sx={{
              width: LARGURA_TOTAL,
              height: ALTURA_LINHA,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontWeight: 700,
              fontSize: 12,
              borderBottom: `1px solid ${theme.palette.divider}`,
              borderLeft: `1px solid ${theme.palette.divider}`,
            }}
          >
            Total
          </Box>
          {linhas.map((linha) => {
            const totalLinha = linha.valores.reduce((s, v) => s + v, 0);
            return (
              <Box
                key={linha.id}
                sx={{
                  width: LARGURA_TOTAL,
                  height: ALTURA_LINHA,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontFamily: MATRIX_FONT_FAMILY,
                  fontSize: 11,
                  fontVariantNumeric: 'tabular-nums',
                  borderBottom: `1px solid ${theme.palette.divider}`,
                  borderLeft: `1px solid ${theme.palette.divider}`,
                }}
              >
                {formatCurrency(totalLinha)}
              </Box>
            );
          })}
          <Box
            sx={{
              position: 'sticky',
              bottom: 0,
              width: LARGURA_TOTAL,
              height: ALTURA_LINHA,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontWeight: 700,
              fontSize: 12,
              bgcolor: 'background.paper',
              borderLeft: `1px solid ${theme.palette.divider}`,
              borderTop: `2px solid ${theme.palette.divider}`,
            }}
          >
            {formatCurrency(totalAnoAtual)}
          </Box>
        </Box>
      </Box>
    </Box>
  );
}
