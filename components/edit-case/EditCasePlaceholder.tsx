'use client';

import { Edit as EditIcon } from '@mui/icons-material';
import { Box, Paper, Typography, Alert, Button } from '@mui/material';

interface EditCasePlaceholderProps {
  caseId: string;
  onBackToView: () => void;
  onBackToList: () => void;
}

export default function EditCasePlaceholder({
  caseId,
  onBackToView,
  onBackToList,
}: EditCasePlaceholderProps) {
  return (
    <Paper elevation={2} sx={{ p: 4, textAlign: 'center' }}>
      <EditIcon sx={{ fontSize: 80, color: 'primary.main', mb: 3 }} />
      <Typography variant="h4" component="h1" gutterBottom sx={{ fontWeight: 600 }}>
        Redigera anställningsärende
      </Typography>
      <Typography variant="h6" color="text.secondary" gutterBottom>
        Ärende: {caseId}
      </Typography>

      <Alert severity="info" sx={{ mt: 4, mb: 3, textAlign: 'left' }}>
        Denna funktion är under utveckling. I framtiden kommer du att kunna redigera befintliga
        anställningsärenden direkt i systemet med samma flerstegformulär som när du skapar nya
        ärenden.
      </Alert>

      <Box sx={{ display: 'flex', gap: 2, justifyContent: 'center', flexWrap: 'wrap' }}>
        <Button variant="outlined" size="large" onClick={onBackToView}>
          Tillbaka till visning
        </Button>
        <Button variant="contained" size="large" onClick={onBackToList}>
          Tillbaka till Mina ärenden
        </Button>
      </Box>

      <Paper variant="outlined" sx={{ p: 3, mt: 4, bgcolor: 'action.hover', textAlign: 'left' }}>
        <Typography variant="h6" gutterBottom>
          Planerad funktionalitet:
        </Typography>
        <ul>
          <li>Ladda befintlig data från ärendet</li>
          <li>Redigera alla fält i samma stegformulär som när du skapar nya ärenden</li>
          <li>Validering av ändringar</li>
          <li>Spara ändringar med versionshantering</li>
          <li>Logg över ändringshistorik</li>
          <li>Godkännandeprocess för större ändringar</li>
        </ul>
      </Paper>
    </Paper>
  );
}
