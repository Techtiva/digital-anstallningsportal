'use client';

import { useEffect, useState } from 'react';
import { useFormContext } from 'react-hook-form';
import { Add, Delete } from '@mui/icons-material';
import {
  Box,
  Typography,
  Button,
  TextField,
  MenuItem,
  IconButton,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  Paper,
} from '@mui/material';

interface SalarySupplementNote {
  id: number;
  code: string;
  name: string;
  description: string;
}

interface SalarySupplement {
  supplementNoteCode: string;
  amount: string;
  validFrom: string;
  validUntil?: string;
  notes?: string;
}

export default function SalarySupplementsSection() {
  const { watch, setValue } = useFormContext();
  const [supplementNotes, setSupplementNotes] = useState<SalarySupplementNote[]>([]);
  const [supplements, setSupplements] = useState<SalarySupplement[]>(
    watch('employmentDetails.salarySupplements') ?? []
  );

  const [newSupplement, setNewSupplement] = useState<SalarySupplement>({
    supplementNoteCode: '',
    amount: '',
    validFrom: '',
    validUntil: '',
    notes: '',
  });

  useEffect(() => {
    fetch('/api/reference/salary-supplement-notes')
      .then((res) => res.json())
      .then((data) => {
        setSupplementNotes(data.salarySupplementNotes ?? []);
      })
      .catch((error) => {
        console.error('Error fetching salary supplement notes:', error);
      });
  }, []);

  useEffect(() => {
    setValue('employmentDetails.salarySupplements', supplements);
  }, [supplements, setValue]);

  const handleAddSupplement = () => {
    if (newSupplement.supplementNoteCode && newSupplement.amount && newSupplement.validFrom) {
      setSupplements([...supplements, { ...newSupplement }]);
      setNewSupplement({
        supplementNoteCode: '',
        amount: '',
        validFrom: '',
        validUntil: '',
        notes: '',
      });
    }
  };

  const handleRemoveSupplement = (index: number) => {
    setSupplements(supplements.filter((_, i) => i !== index));
  };

  const getSupplementNoteName = (code: string) => {
    const note = supplementNotes.find((n) => n.code === code);
    return note?.name ?? code;
  };

  return (
    <Box sx={{ mt: 3 }}>
      <Typography variant="h6" gutterBottom>
        Lönetillägg
      </Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
        Lägg till eventuella lönetillägg för anställningen
      </Typography>

      {supplements.length > 0 && (
        <Paper variant="outlined" sx={{ mb: 2, overflow: 'hidden' }}>
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Typ</TableCell>
                <TableCell>Belopp</TableCell>
                <TableCell>Giltigt från</TableCell>
                <TableCell>Giltigt t.o.m.</TableCell>
                <TableCell>Anteckningar</TableCell>
                <TableCell width={50} />
              </TableRow>
            </TableHead>
            <TableBody>
              {supplements.map((supplement, index) => (
                <TableRow key={index}>
                  <TableCell>{getSupplementNoteName(supplement.supplementNoteCode)}</TableCell>
                  <TableCell>{supplement.amount} kr</TableCell>
                  <TableCell>{supplement.validFrom}</TableCell>
                  <TableCell>{supplement.validUntil ?? '-'}</TableCell>
                  <TableCell>{supplement.notes ?? '-'}</TableCell>
                  <TableCell>
                    <IconButton
                      size="small"
                      color="error"
                      onClick={() => handleRemoveSupplement(index)}
                    >
                      <Delete fontSize="small" />
                    </IconButton>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Paper>
      )}

      <Paper variant="outlined" sx={{ p: 2 }}>
        <Typography variant="subtitle2" gutterBottom>
          Lägg till nytt lönetillägg
        </Typography>
        <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 2, mb: 2 }}>
          <TextField
            select
            label="Typ av tillägg"
            value={newSupplement.supplementNoteCode}
            onChange={(e) =>
              setNewSupplement({ ...newSupplement, supplementNoteCode: e.target.value })
            }
            size="small"
            fullWidth
          >
            {supplementNotes.map((note) => (
              <MenuItem key={note.code} value={note.code}>
                {note.name}
              </MenuItem>
            ))}
          </TextField>

          <TextField
            type="number"
            label="Belopp (kr)"
            value={newSupplement.amount}
            onChange={(e) => setNewSupplement({ ...newSupplement, amount: e.target.value })}
            inputProps={{ step: '0.01', min: '0' }}
            size="small"
            fullWidth
          />

          <TextField
            type="date"
            label="Giltigt från"
            value={newSupplement.validFrom}
            onChange={(e) => setNewSupplement({ ...newSupplement, validFrom: e.target.value })}
            InputLabelProps={{ shrink: true }}
            size="small"
            fullWidth
          />

          <TextField
            type="date"
            label="Giltigt t.o.m. (valfritt)"
            value={newSupplement.validUntil}
            onChange={(e) => setNewSupplement({ ...newSupplement, validUntil: e.target.value })}
            InputLabelProps={{ shrink: true }}
            size="small"
            fullWidth
          />

          <TextField
            label="Anteckningar (valfritt)"
            value={newSupplement.notes}
            onChange={(e) => setNewSupplement({ ...newSupplement, notes: e.target.value })}
            size="small"
            fullWidth
            sx={{ gridColumn: '1 / -1' }}
          />
        </Box>

        <Button
          variant="outlined"
          startIcon={<Add />}
          onClick={handleAddSupplement}
          disabled={
            !newSupplement.supplementNoteCode || !newSupplement.amount || !newSupplement.validFrom
          }
        >
          Lägg till tillägg
        </Button>
      </Paper>
    </Box>
  );
}
