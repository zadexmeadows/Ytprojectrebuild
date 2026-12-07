export function toSkipTake(page: number, pageSize: number) {
  return {
    skip: (page - 1) * pageSize,
    take: pageSize
  };
}

export function toOffsetPage<T>(
  items: T[],
  total: number,
  page: number,
  pageSize: number
) {
  return {
    items,
    page,
    pageSize,
    total,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
    hasMore: page * pageSize < total
  };
}
