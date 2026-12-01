import { Alert, Box, IconButton, Stack, Typography } from '@mui/material';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import { useNavigate } from 'react-router-dom';

interface PlaceholderScreenProps {
  titulo: string;
  fase: string;
  /** Só para ecrãs de detalhe (mostra botão de voltar); ecrãs de topo omitem. */
  voltarPara?: string;
}

/** Placeholder de um ecrã ainda não implementado (rota criada na Fase A, conteúdo vem na fase indicada). */
export function PlaceholderScreen({ titulo, fase, voltarPara }: PlaceholderScreenProps) {
  const navigate = useNavigate();
  return (
    <Box p={2} pb={4}>
      <Stack direction="row" alignItems="center" spacing={1} mb={2}>
        {voltarPara && (
          <IconButton onClick={() => navigate(voltarPara)} aria-label="Voltar" edge="start">
            <ArrowBackIcon />
          </IconButton>
        )}
        <Typography variant="h5" component="h2" fontWeight={700}>
          {titulo}
        </Typography>
      </Stack>
      <Alert severity="info">Este ecrã fica completo na {fase}.</Alert>
    </Box>
  );
}
