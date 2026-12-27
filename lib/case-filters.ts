import type { EmploymentCase } from '@/types/cases';

export function filterCases(
  cases: EmploymentCase[],
  searchQuery: string,
  statusFilter: string[]
): EmploymentCase[] {
  let result = cases;

  if (searchQuery) {
    const query = searchQuery.toLowerCase();
    result = result.filter(
      (c) =>
        c.employeeName?.toLowerCase().includes(query) ||
        String(c.id).includes(searchQuery) ||
        c.personalNumber?.includes(searchQuery) ||
        c.jobTitle?.toLowerCase().includes(query)
    );
  }

  if (statusFilter.length > 0) {
    result = result.filter((c) => statusFilter.includes(c.status));
  }

  return result;
}

export function paginateCases<T>(
  items: T[],
  page: number,
  itemsPerPage: number
): { paginatedItems: T[]; totalPages: number } {
  const totalPages = Math.ceil(items.length / itemsPerPage);
  const paginatedItems = items.slice((page - 1) * itemsPerPage, page * itemsPerPage);
  return { paginatedItems, totalPages };
}
