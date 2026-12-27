'use client';

import { useState } from 'react';
import {
  Box,
  Checkbox,
  TextField,
  Typography,
  InputAdornment,
} from '@mui/material';
import { Search as SearchIcon } from '@mui/icons-material';

export interface CheckboxListItem {
  id: number;
  name?: string;
  displayName?: string;
  [key: string]: unknown;
}

interface CheckboxListProps {
  items: CheckboxListItem[];
  selected: number[];
  onChange: (ids: number[]) => void;
  labelKey?: 'name' | 'displayName';
  searchPlaceholder?: string;
}

export default function CheckboxList({
  items,
  selected,
  onChange,
  labelKey = 'name',
  searchPlaceholder = 'Sök...',
}: CheckboxListProps) {
  const [search, setSearch] = useState('');

  const filtered = items.filter((item) => {
    const label = String(item[labelKey] ?? item.name ?? item.displayName ?? '');
    return label.toLowerCase().includes(search.toLowerCase());
  });

  const toggle = (id: number) => {
    onChange(selected.includes(id) ? selected.filter((x) => x !== id) : [...selected, id]);
  };

  return (
    <Box>
      <TextField
        size="small"
        fullWidth
        placeholder={searchPlaceholder}
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        sx={{ mb: 1 }}
        InputProps={{
          startAdornment: (
            <InputAdornment position="start">
              <SearchIcon fontSize="small" />
            </InputAdornment>
          ),
        }}
      />
      <Box
        sx={{
          maxHeight: 300,
          overflowY: 'auto',
          border: '1px solid',
          borderColor: 'divider',
          borderRadius: 1,
        }}
      >
        {filtered.length === 0 ? (
          <Box sx={{ p: 2 }}>
            <Typography variant="body2" color="text.secondary">Inga träffar</Typography>
          </Box>
        ) : (
          filtered.map((item) => {
            const label = String(item[labelKey] ?? item.name ?? item.displayName ?? item.id);
            return (
              <Box
                key={item.id}
                sx={{
                  display: 'flex',
                  alignItems: 'center',
                  px: 1,
                  '&:hover': { bgcolor: 'action.hover' },
                }}
              >
                <Checkbox
                  size="small"
                  checked={selected.includes(item.id)}
                  onChange={() => toggle(item.id)}
                />
                <Typography variant="body2">{label}</Typography>
              </Box>
            );
          })
        )}
      </Box>
      <Typography variant="caption" color="text.secondary" sx={{ mt: 0.5, display: 'block' }}>
        {selected.length} valda av {items.length}
      </Typography>
    </Box>
  );
}
