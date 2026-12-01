import { useEffect, useMemo, useState } from 'react';
import { Alert, Box, Button, Chip, Menu, MenuItem, Stack, TextField, Typography } from '@mui/material';
import { useLocation } from 'react-router-dom';
import {
  getGruposTransacoes,
  getTransacoes,
  type TipoTransacoes,
  type Transacao,
} from '../../data/queries/transacoes';
import { getAvailableYears } from '../../data/queries/analise';
import { TransactionCard } from '../../components/TransactionCard';
import { formatCurrency, formatMonthLabel } from '../../theme/format';

const TIPOS: TipoTransacoes[] = ['Todos', 'Despesas', 'Receitas', 'Controlo'];
const PAGINA = 30;
const LIMITE_TOTAL = 500;
type Ordenacao = 'data' | 'valor';

interface ChipMenuOption {
  value: string;
  label: string;
}

/** Chip que abre um menu de escolha — bloco de filtro da barra horizontal (§5.6). */
function ChipMenu({
  label,
  valueLabel,
  active,
  options,
  onSelect,
}: {
  label: string;
  valueLabel: string;
  active: boolean;
  options: ChipMenuOption[];
  onSelect: (value: string) => void;
}) {
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  return (
    <>
      <Chip
        label={`${label}: ${valueLabel}`}
        color={active ? 'primary' : 'default'}
        variant={active ? 'filled' : 'outlined'}
        onClick={(e) => setAnchor(e.currentTarget)}
        sx={{ flexShrink: 0 }}
      />
      <Menu anchorEl={anchor} open={Boolean(anchor)} onClose={() => setAnchor(null)}>
        {options.map((o) => (
          <MenuItem
            key={o.value}
            selected={o.label === valueLabel}
            onClick={() => {
              onSelect(o.value);
              setAnchor(null);
            }}
          >
            {o.label}
          </MenuItem>
        ))}
      </Menu>
    </>
  );
}

/**
 * Transacções (v2 §5.6) — substitui a tab "Transacções" da Análise (v1),
 * agora ecrã de topo com filtros em chips de scroll horizontal. "Incluir
 * neutros" (ligado por omissão) mostra is_poupanca/is_controlo — nunca
 * ficam escondidos sem se saber porquê, por isso o cartão (ver
 * TransactionCard) explica sempre o motivo mesmo quando incluídos.
 * Pesquisa cobre descrição, rubrica e valor (pesquisaValor=true,
 * extensão v2 sobre a réplica exacta de get_transactions()).
 */
export function Transacoes() {
  // Chega-se aqui a partir do Imóvel ou do Produto com uma pesquisa
  // pré-preenchida ("Ligação para as movimentações da unidade/produto",
  // §5.8/§5.10) — nunca um filtro silencioso, só preenche a pesquisa.
  const location = useLocation();
  const pesquisaInicial = (location.state as { pesquisa?: string } | null)?.pesquisa ?? '';

  const anosDisponiveis = useMemo(() => {
    try {
      return getAvailableYears();
    } catch {
      return [] as number[];
    }
  }, []);

  const [ano, setAno] = useState<number | ''>('');
  const [mes, setMes] = useState<number | ''>('');
  const [tipo, setTipo] = useState<TipoTransacoes>('Todos');
  const [grupo, setGrupo] = useState('Todos');
  const [incluirNeutros, setIncluirNeutros] = useState(true);
  const [pesquisaInput, setPesquisaInput] = useState(pesquisaInicial);
  const [pesquisa, setPesquisa] = useState(pesquisaInicial);
  const [ordenacao, setOrdenacao] = useState<Ordenacao>('data');
  const [visiveis, setVisiveis] = useState(PAGINA);

  useEffect(() => {
    const timer = setTimeout(() => setPesquisa(pesquisaInput), 300);
    return () => clearTimeout(timer);
  }, [pesquisaInput]);

  const grupos = useMemo(() => {
    if (!ano) return [];
    try {
      return getGruposTransacoes(ano, tipo);
    } catch {
      return [];
    }
  }, [ano, tipo]);

  useEffect(() => {
    if (grupo !== 'Todos' && !grupos.includes(grupo)) setGrupo('Todos');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [grupos]);

  const { transacoes, erro } = useMemo(() => {
    try {
      const resultado = getTransacoes({
        ano: ano || undefined,
        mes: mes || undefined,
        grupo: grupo !== 'Todos' ? grupo : undefined,
        tipo,
        pesquisa: pesquisa || undefined,
        pesquisaValor: true,
        limite: LIMITE_TOTAL,
      });
      const filtradas = incluirNeutros ? resultado : resultado.filter((t) => !t.isPoupanca && !t.isControlo);
      const ordenadas =
        ordenacao === 'valor'
          ? [...filtradas].sort((a, b) => Math.abs(b.montante) - Math.abs(a.montante))
          : filtradas;
      return { transacoes: ordenadas, erro: null as string | null };
    } catch (err) {
      return {
        transacoes: [] as Transacao[],
        erro: err instanceof Error ? err.message : 'Não foi possível pesquisar transações.',
      };
    }
  }, [ano, mes, grupo, tipo, pesquisa, incluirNeutros, ordenacao]);

  useEffect(() => setVisiveis(PAGINA), [ano, mes, grupo, tipo, pesquisa, incluirNeutros, ordenacao]);

  const total = transacoes.reduce((soma, t) => soma + t.montante, 0);

  return (
    <Box p={2} pb={4}>
      <Typography variant="h5" component="h2" fontWeight={700} mb={2}>
        Transacções
      </Typography>

      <Stack spacing={1.5} mb={2}>
        <TextField
          size="small"
          label="Pesquisar"
          placeholder="descrição, rubrica ou valor"
          value={pesquisaInput}
          onChange={(e) => setPesquisaInput(e.target.value)}
          fullWidth
        />
        <Box sx={{ display: 'flex', gap: 1, overflowX: 'auto', pb: 0.5 }}>
          <ChipMenu
            label="Ano"
            valueLabel={ano ? String(ano) : 'Todos'}
            active={!!ano}
            options={[{ value: '', label: 'Todos' }, ...anosDisponiveis.map((a) => ({ value: String(a), label: String(a) }))]}
            onSelect={(v) => setAno(v === '' ? '' : Number(v))}
          />
          <ChipMenu
            label="Mês"
            valueLabel={mes ? formatMonthLabel(2000, mes).split('/')[0]! : 'Todos'}
            active={!!mes}
            options={[
              { value: '', label: 'Todos' },
              ...Array.from({ length: 12 }, (_, i) => i + 1).map((m) => ({
                value: String(m),
                label: formatMonthLabel(2000, m).split('/')[0]!,
              })),
            ]}
            onSelect={(v) => setMes(v === '' ? '' : Number(v))}
          />
          <ChipMenu
            label="Tipo"
            valueLabel={tipo}
            active={tipo !== 'Todos'}
            options={TIPOS.map((t) => ({ value: t, label: t }))}
            onSelect={(v) => setTipo(v as TipoTransacoes)}
          />
          <ChipMenu
            label="Grupo"
            valueLabel={grupo}
            active={grupo !== 'Todos'}
            options={[{ value: 'Todos', label: 'Todos' }, ...grupos.map((g) => ({ value: g, label: g }))]}
            onSelect={setGrupo}
          />
          <Chip
            label={incluirNeutros ? '✓ Incluir neutros' : 'Incluir neutros'}
            color={incluirNeutros ? 'primary' : 'default'}
            variant={incluirNeutros ? 'filled' : 'outlined'}
            onClick={() => setIncluirNeutros((v) => !v)}
            sx={{ flexShrink: 0 }}
          />
          <ChipMenu
            label="Ordenar"
            valueLabel={ordenacao === 'data' ? 'Mais recentes' : 'Maior valor'}
            active={ordenacao === 'valor'}
            options={[
              { value: 'data', label: 'Mais recentes' },
              { value: 'valor', label: 'Maior valor' },
            ]}
            onSelect={(v) => setOrdenacao(v as Ordenacao)}
          />
        </Box>
      </Stack>

      {erro && (
        <Alert severity="warning" sx={{ mb: 2 }}>
          {erro}
        </Alert>
      )}

      {!erro && (
        <>
          <Typography variant="caption" color="text.secondary" display="block" mb={1.5}>
            <strong>{transacoes.length}</strong> transações
            {transacoes.length === LIMITE_TOTAL && ` (primeiras ${LIMITE_TOTAL} — refina os filtros para ver mais)`}
            {' · Total: '}
            <strong>{formatCurrency(total)}</strong>
          </Typography>

          {transacoes.length === 0 ? (
            <Alert severity="info">Sem transações para os filtros selecionados.</Alert>
          ) : (
            <Stack spacing={1}>
              {transacoes.slice(0, visiveis).map((t) => (
                <TransactionCard key={t.id} transacao={t} />
              ))}
            </Stack>
          )}

          {visiveis < transacoes.length && (
            <Box textAlign="center" mt={2}>
              <Button onClick={() => setVisiveis((v) => v + PAGINA)}>
                Carregar mais ({transacoes.length - visiveis} restantes)
              </Button>
            </Box>
          )}
        </>
      )}
    </Box>
  );
}
