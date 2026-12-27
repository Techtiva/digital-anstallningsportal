'use client';

import { Search as SearchIcon, FilterList as FilterListIcon } from '@mui/icons-material';
import { Box, TextField, InputAdornment, ToggleButtonGroup, ToggleButton } from '@mui/material';

interface CasesFilterProps {
  searchQuery: string;
  statusFilter: string[];
  onSearchChange: (value: string) => void;
  onStatusFilterChange: (event: React.MouseEvent<HTMLElement>, newFilters: string[]) => void;
}

export default function CasesFilter({
  searchQuery,
  statusFilter,
  onSearchChange,
  onStatusFilterChange,
}: CasesFilterProps) {
  return (
    <Box sx={{ display: 'flex', flexDirection: { xs: 'column', md: 'row' }, gap: 2, mb: 3 }}>
      <TextField
        fullWidth
        placeholder="Sök efter namn, personnummer, ärendenummer eller titel..."
        value={searchQuery}
        onChange={(e) => onSearchChange(e.target.value)}
        InputProps={{
          startAdornment: (
            <InputAdornment position="start">
              <SearchIcon />
            </InputAdornment>
          ),
        }}
        sx={{ flex: 1 }}
      />

      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
        <FilterListIcon sx={{ color: 'text.secondary' }} />
        <ToggleButtonGroup
          value={statusFilter}
          onChange={onStatusFilterChange}
          aria-label="status filter"
          size="small"
        >
          <ToggleButton value="draft" aria-label="utkast">
            Utkast
          </ToggleButton>
          <ToggleButton value="pending" aria-label="väntar">
            Väntar
          </ToggleButton>
          <ToggleButton value="approved" aria-label="godkänd">
            Godkänd
          </ToggleButton>
          <ToggleButton value="completed" aria-label="slutförd">
            Slutförd
          </ToggleButton>
        </ToggleButtonGroup>
      </Box>
    </Box>
  );
}
