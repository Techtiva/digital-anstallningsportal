'use client';

import { useEffect, useState } from 'react';
import { useFormContext } from 'react-hook-form';
import { Business } from '@mui/icons-material';
import { Box, Typography, Paper, Skeleton } from '@mui/material';

export default function SelectedUnitDisplay() {
  const { watch } = useFormContext();
  const responsibilityCode = watch('recruiter.responsibilityCode');
  const [unitData, setUnitData] = useState<{ label: string; known: boolean } | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (responsibilityCode) {
      setLoading(true);
      fetch(`/api/reference/units/${responsibilityCode}`)
        .then((res) => res.json())
        .then((data) => {
          setUnitData(data.label ? { label: data.label as string, known: Boolean(data.known) } : null);
        })
        .catch(() => {
          setUnitData(null);
        })
        .finally(() => setLoading(false));
    } else {
      setUnitData(null);
    }
  }, [responsibilityCode]);

  if (!responsibilityCode) return null;

  return (
    <Paper
      elevation={1}
      sx={{
        p: 2,
        mb: 3,
        bgcolor: 'primary.50',
        border: '1px solid',
        borderColor: 'primary.200',
      }}
    >
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
        <Business color="primary" sx={{ fontSize: 32 }} />
        <Box sx={{ flex: 1 }}>
          <Typography variant="caption" color="text.secondary" display="block">
            Vald enhet
          </Typography>
          {loading ? (
            <Skeleton width={200} height={28} />
          ) : (
            <>
              {/* Samma text som sparas på ärendet som dess enhet, t.ex. "1000 - Kommunledning" */}
              <Typography variant="h6" fontWeight={600} sx={{ mb: 0.5 }}>
                {unitData?.label ?? responsibilityCode}
              </Typography>
              <Typography variant="caption" color="text.secondary">
                {unitData?.known === false
                  ? 'Ansvarskoden finns inte bland ansvarskoderna'
                  : 'Från ansvarskoden; sparas på ärendet som enhet'}
              </Typography>
            </>
          )}
        </Box>
      </Box>
    </Paper>
  );
}
