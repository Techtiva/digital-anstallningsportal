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

interface RegisterExtractType {
  id: number;
  code: string;
  name: string;
  description: string;
}

interface RegisterExtract {
  extractTypeCode: string;
  issuedDate: string;
  validUntil?: string;
  notes?: string;
}

export default function RegisterExtractsSection() {
  const { watch, setValue } = useFormContext();
  const [extractTypes, setExtractTypes] = useState<RegisterExtractType[]>([]);
  const [extracts, setExtracts] = useState<RegisterExtract[]>(
    watch('employee.registerExtracts') ?? []
  );

  const [newExtract, setNewExtract] = useState<RegisterExtract>({
    extractTypeCode: '',
    issuedDate: '',
    validUntil: '',
    notes: '',
  });

  useEffect(() => {
    fetch('/api/reference/register-extract-types')
      .then((res) => res.json())
      .then((data) => {
        setExtractTypes(data.registerExtractTypes ?? []);
      })
      .catch((error) => {
        console.error('Error fetching register extract types:', error);
      });
  }, []);

  useEffect(() => {
    setValue('employee.registerExtracts', extracts);
  }, [extracts, setValue]);

  const handleAddExtract = () => {
    if (newExtract.extractTypeCode && newExtract.issuedDate) {
      setExtracts([...extracts, { ...newExtract }]);
      setNewExtract({
        extractTypeCode: '',
        issuedDate: '',
        validUntil: '',
        notes: '',
      });
    }
  };

  const handleRemoveExtract = (index: number) => {
    setExtracts(extracts.filter((_, i) => i !== index));
  };

  const getExtractTypeName = (code: string) => {
    const type = extractTypes.find((t) => t.code === code);
    return type?.name ?? code;
  };

  return (
    <Box sx={{ mt: 3 }}>
      <Typography variant="h6" gutterBottom>
        Registerutdrag
      </Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
        Registrera eventuella registerutdrag för medarbetaren
      </Typography>

      {extracts.length > 0 && (
        <Paper variant="outlined" sx={{ mb: 2, overflow: 'hidden' }}>
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Typ</TableCell>
                <TableCell>Utfärdandedatum</TableCell>
                <TableCell>Giltigt t.o.m.</TableCell>
                <TableCell>Anteckningar</TableCell>
                <TableCell width={50} />
              </TableRow>
            </TableHead>
            <TableBody>
              {extracts.map((extract, index) => (
                <TableRow key={index}>
                  <TableCell>{getExtractTypeName(extract.extractTypeCode)}</TableCell>
                  <TableCell>{extract.issuedDate}</TableCell>
                  <TableCell>{extract.validUntil ?? '-'}</TableCell>
                  <TableCell>{extract.notes ?? '-'}</TableCell>
                  <TableCell>
                    <IconButton
                      size="small"
                      color="error"
                      onClick={() => handleRemoveExtract(index)}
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
          Lägg till nytt registerutdrag
        </Typography>
        <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 2, mb: 2 }}>
          <TextField
            select
            label="Typ av utdrag"
            value={newExtract.extractTypeCode}
            onChange={(e) => setNewExtract({ ...newExtract, extractTypeCode: e.target.value })}
            size="small"
            fullWidth
          >
            {extractTypes.map((type) => (
              <MenuItem key={type.code} value={type.code}>
                {type.name}
              </MenuItem>
            ))}
          </TextField>

          <TextField
            type="date"
            label="Utfärdandedatum"
            value={newExtract.issuedDate}
            onChange={(e) => setNewExtract({ ...newExtract, issuedDate: e.target.value })}
            InputLabelProps={{ shrink: true }}
            size="small"
            fullWidth
          />

          <TextField
            type="date"
            label="Giltigt t.o.m. (valfritt)"
            value={newExtract.validUntil}
            onChange={(e) => setNewExtract({ ...newExtract, validUntil: e.target.value })}
            InputLabelProps={{ shrink: true }}
            size="small"
            fullWidth
          />

          <TextField
            label="Anteckningar (valfritt)"
            value={newExtract.notes}
            onChange={(e) => setNewExtract({ ...newExtract, notes: e.target.value })}
            size="small"
            fullWidth
          />
        </Box>

        <Button
          variant="outlined"
          startIcon={<Add />}
          onClick={handleAddExtract}
          disabled={!newExtract.extractTypeCode || !newExtract.issuedDate}
        >
          Lägg till utdrag
        </Button>
      </Paper>
    </Box>
  );
}
