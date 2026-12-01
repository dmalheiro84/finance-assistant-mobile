import { IconButton, Stack, Typography } from '@mui/material';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import { useNavigate } from 'react-router-dom';

interface DetailHeaderProps {
  titulo: string;
  /** Rota para onde voltar; por omissão usa o histórico do browser. */
  voltarPara?: string;
}

/**
 * Cabeçalho dos 6 ecrãs de detalhe da v2 — botão de voltar + título,
 * nunca um separador. "Zero separadores aninhados" (especificação v2
 * §4): onde a v1 tinha um separador dentro de um módulo, a v2 tem um
 * ecrã com o seu próprio endereço e este cabeçalho.
 */
export function DetailHeader({ titulo, voltarPara }: DetailHeaderProps) {
  const navigate = useNavigate();

  return (
    <Stack direction="row" alignItems="center" spacing={1} mb={2}>
      <IconButton
        onClick={() => (voltarPara ? navigate(voltarPara) : navigate(-1))}
        aria-label="Voltar"
        edge="start"
      >
        <ArrowBackIcon />
      </IconButton>
      <Typography variant="h5" component="h2" fontWeight={700}>
        {titulo}
      </Typography>
    </Stack>
  );
}
