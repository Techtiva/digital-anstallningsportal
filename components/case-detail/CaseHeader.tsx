// components/case-detail/CaseHeader.tsx
'use client';

import React from 'react';
import {
  ArrowBack as ArrowBackIcon,
  Edit as EditIcon,
  Delete as DeleteIcon,
  Download as DownloadIcon,
  BookmarkAdd as SaveTemplateIcon,
} from '@mui/icons-material';
import {
  Box,
  Typography,
  Chip,
  IconButton,
  Tooltip,
  Button,
  CircularProgress,
} from '@mui/material';
import { formatDate } from '@/lib/format-date';

const statusConfig = {
  draft: { label: 'Pausat', color: 'default' as const },
  pending: { label: 'Pågående', color: 'warning' as const },
  approved: { label: 'Godkänd', color: 'success' as const },
  rejected: { label: 'Avbrutet', color: 'error' as const },
  completed: { label: 'Avslutat', color: 'success' as const },
};

interface CaseHeaderProps {
  caseId: string;
  status: 'draft' | 'pending' | 'approved' | 'rejected' | 'completed';
  createdAt: string;
  updatedAt: string;
  onBack: () => void;
  onEdit: () => void;
  onDelete: () => void;
  onDownload: () => void;
  downloading?: boolean;
  /** Visas bara för roller som får skapa ärenden */
  onSaveTemplate?: () => void;
}

export default function CaseHeader({
  caseId,
  status,
  createdAt,
  updatedAt,
  onBack,
  onEdit,
  onDelete,
  onDownload,
  downloading = false,
  onSaveTemplate,
}: CaseHeaderProps) {
  const statusLabel = statusConfig[status]?.label ?? status;
  const statusColor = statusConfig[status]?.color ?? 'default';
  // PDF-export finns bara för avslutade anställningar
  const canDownload = status === 'completed';
  let downloadTooltip = 'Ladda ner PDF';
  if (!canDownload) downloadTooltip = 'PDF kan laddas ner när anställningen är avslutad';
  else if (downloading) downloadTooltip = 'Skapar PDF...';

  return (
    <Box sx={{ mb: 4 }}>
      <Button startIcon={<ArrowBackIcon />} onClick={onBack} sx={{ mb: 2 }}>
        Tillbaka till Mina ärenden
      </Button>

      <Box
        sx={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'flex-start',
          flexWrap: 'wrap',
          gap: 2,
        }}
      >
        <Box>
          <Typography variant="h4" component="h1" sx={{ fontWeight: 600, mb: 1 }}>
            Anställningsärende #{caseId}
          </Typography>

          <Box sx={{ display: 'flex', gap: 2, alignItems: 'center', flexWrap: 'wrap' }}>
            <Chip label={statusLabel} color={statusColor} size="medium" />

            <Typography variant="body2" color="text.secondary">
              Skapad: {formatDate(createdAt)}
            </Typography>

            <Typography variant="body2" color="text.secondary">
              Uppdaterad: {formatDate(updatedAt)}
            </Typography>
          </Box>
        </Box>

        <Box sx={{ display: 'flex', gap: 1 }}>
          {onSaveTemplate && (
            <Tooltip title="Spara som mall">
              <IconButton onClick={onSaveTemplate} color="primary">
                <SaveTemplateIcon />
              </IconButton>
            </Tooltip>
          )}

          <Tooltip title={downloadTooltip}>
            {/* span så att tooltipen fungerar även när knappen är inaktiverad */}
            <span>
              <IconButton
                onClick={onDownload}
                color="primary"
                disabled={downloading || !canDownload}
              >
                {downloading ? <CircularProgress size={24} /> : <DownloadIcon />}
              </IconButton>
            </span>
          </Tooltip>

          <Tooltip title="Redigera">
            <IconButton onClick={onEdit} color="primary" disabled={status === 'completed'}>
              <EditIcon />
            </IconButton>
          </Tooltip>

          <Tooltip title="Ta bort">
            <IconButton onClick={onDelete} color="error">
              <DeleteIcon />
            </IconButton>
          </Tooltip>
        </Box>
      </Box>
    </Box>
  );
}
