'use client';

import {
  Visibility as VisibilityIcon,
  Edit as EditIcon,
  MoreVert as MoreVertIcon,
} from '@mui/icons-material';
import {
  TableContainer,
  Table,
  TableHead,
  TableRow,
  TableCell,
  TableBody,
  Typography,
  Chip,
  IconButton,
  Tooltip,
} from '@mui/material';
import { statusConfigMap } from '@/lib/case-helpers';
import { formatDate } from '@/lib/format-date';
import type { EmploymentCase } from '@/types/cases';

// Re-export for backward compatibility
export type { EmploymentCase };

interface CasesTableProps {
  cases: EmploymentCase[];
  onView: (caseId: string) => void;
  onEdit: (caseId: string) => void;
  onMenuOpen: (event: React.MouseEvent<HTMLElement>, caseId: string) => void;
}

export default function CasesTable({ cases, onView, onEdit, onMenuOpen }: CasesTableProps) {
  return (
    <TableContainer>
      <Table>
        <TableHead>
          <TableRow>
            <TableCell>
              <strong>Ärendenummer</strong>
            </TableCell>
            <TableCell>
              <strong>Arbetstagare</strong>
            </TableCell>
            <TableCell>
              <strong>Personnummer</strong>
            </TableCell>
            <TableCell>
              <strong>Titel</strong>
            </TableCell>
            <TableCell>
              <strong>Avdelning</strong>
            </TableCell>
            <TableCell>
              <strong>Status</strong>
            </TableCell>
            <TableCell>
              <strong>Skapad</strong>
            </TableCell>
            <TableCell>
              <strong>Uppdaterad</strong>
            </TableCell>
            <TableCell align="right">
              <strong>Åtgärder</strong>
            </TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {cases.map((employmentCase) => (
            <TableRow
              key={employmentCase.id}
              hover
              sx={{ cursor: 'pointer' }}
              onClick={() => onView(employmentCase.id)}
            >
              <TableCell>
                <Typography variant="body2" sx={{ fontWeight: 600, color: 'primary.main' }}>
                  {employmentCase.id}
                </Typography>
              </TableCell>
              <TableCell>{employmentCase.employeeName}</TableCell>
              <TableCell>{employmentCase.personalNumber}</TableCell>
              <TableCell>{employmentCase.jobTitle}</TableCell>
              <TableCell>{employmentCase.department}</TableCell>
              <TableCell>
                <Chip
                  label={statusConfigMap[employmentCase.status].label}
                  color={statusConfigMap[employmentCase.status].color}
                  size="small"
                />
              </TableCell>
              <TableCell>{formatDate(employmentCase.createdAt)}</TableCell>
              <TableCell>{formatDate(employmentCase.updatedAt)}</TableCell>
              <TableCell align="right" onClick={(e) => e.stopPropagation()}>
                <Tooltip title="Visa">
                  <IconButton
                    size="small"
                    onClick={(e) => {
                      e.stopPropagation();
                      onView(employmentCase.id);
                    }}
                  >
                    <VisibilityIcon fontSize="small" />
                  </IconButton>
                </Tooltip>
                <Tooltip title="Redigera">
                  <IconButton
                    size="small"
                    onClick={(e) => {
                      e.stopPropagation();
                      onEdit(employmentCase.id);
                    }}
                    disabled={employmentCase.status === 'completed'}
                  >
                    <EditIcon fontSize="small" />
                  </IconButton>
                </Tooltip>
                <Tooltip title="Mer">
                  <IconButton
                    size="small"
                    onClick={(e) => {
                      e.stopPropagation();
                      onMenuOpen(e, employmentCase.id);
                    }}
                  >
                    <MoreVertIcon fontSize="small" />
                  </IconButton>
                </Tooltip>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </TableContainer>
  );
}
