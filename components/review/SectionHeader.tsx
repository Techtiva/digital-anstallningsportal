'use client';

import { useRouter } from 'next/navigation';
import { Edit as EditIcon } from '@mui/icons-material';
import { Box, Button, Typography } from '@mui/material';

interface SectionHeaderProps {
  icon: React.ReactNode;
  title: string;
  step: number;
  color: string;
  editPath?: string | null;
  showEditButton?: boolean;
}

export function SectionHeader({
  icon,
  title,
  step,
  color,
  editPath,
  showEditButton = true,
}: SectionHeaderProps) {
  const router = useRouter();
  const path = editPath ?? `/employment/new/step${step}`;
  const shouldShowEdit = showEditButton && editPath !== null;

  return (
    <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
        <Box sx={{ color }}>{icon}</Box>
        <Typography variant="h6" sx={{ fontWeight: 600 }}>
          {title}
        </Typography>
      </Box>
      {shouldShowEdit && (
        <Button
          size="small"
          startIcon={<EditIcon />}
          onClick={() => router.push(path)}
          sx={{ textTransform: 'none' }}
        >
          Redigera
        </Button>
      )}
    </Box>
  );
}
