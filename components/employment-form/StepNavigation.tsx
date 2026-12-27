'use client';

import {
  NavigateNext,
  NavigateBefore,
  Save as SaveIcon,
  ArrowBack,
} from '@mui/icons-material';
import { Paper, Box, Button } from '@mui/material';

interface StepNavigationProps {
  onBack?: () => void;
  onSave: () => void;
  onNext: () => void;
  isSaving?: boolean;
  backLabel?: string;
  saveLabel?: string;
  nextLabel?: string;
  showBackToCase?: boolean;
  isFirstStep?: boolean;
}

export function StepNavigation({
  onBack,
  onSave,
  onNext,
  isSaving = false,
  backLabel = 'Föregående',
  saveLabel = 'Spara utkast',
  nextLabel = 'Nästa',
  showBackToCase = false,
  isFirstStep = false,
}: StepNavigationProps) {
  return (
    <Paper elevation={3} sx={{ p: 3, mt: 4 }}>
      <Box
        sx={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: 2,
        }}
      >
        {isFirstStep && !showBackToCase ? (
          <Button onClick={onBack} size="large">
            Avbryt
          </Button>
        ) : (
          <Button
            onClick={onBack}
            startIcon={showBackToCase ? <ArrowBack /> : <NavigateBefore />}
            size="large"
          >
            {showBackToCase ? 'Tillbaka till ärendet' : backLabel}
          </Button>
        )}

        <Button
          variant="outlined"
          startIcon={<SaveIcon />}
          onClick={onSave}
          disabled={isSaving}
          size="large"
        >
          {isSaving ? 'Sparar...' : saveLabel}
        </Button>

        <Button
          onClick={onNext}
          variant="contained"
          endIcon={<NavigateNext />}
          size="large"
        >
          {nextLabel}
        </Button>
      </Box>
    </Paper>
  );
}
