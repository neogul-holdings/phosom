'use client';

import { useInfiniteQuery } from '@tanstack/react-query';
import type { QueryKey } from '@tanstack/react-query';
import type { Page } from '@/lib/api/types';

export type PagedQueryFn<T> = (params: {
  page: number;
  size: number;
}) => Promise<Page<T>>;

export type UsePagedInfiniteQueryOptions<T> = {
  queryKey: QueryKey;
  queryFn: PagedQueryFn<T>;
  size: number;
  enabled?: boolean;
};

export function usePagedInfiniteQuery<T>({
  queryKey,
  queryFn,
  size,
  enabled,
}: UsePagedInfiniteQueryOptions<T>) {
  const query = useInfiniteQuery({
    queryKey,
    queryFn: ({ pageParam }) => queryFn({ page: pageParam, size }),
    initialPageParam: 0,
    getNextPageParam: (lastPage) =>
      lastPage.last ? undefined : lastPage.number + 1,
    enabled,
  });

  const items: T[] = (query.data?.pages ?? []).flatMap((p) => p.content);

  return {
    items,
    totalElements: query.data?.pages[0]?.totalElements,
    isLoading: query.isLoading,
    isError: query.isError,
    fetchNextPage: query.fetchNextPage,
    hasNextPage: query.hasNextPage,
    isFetchingNextPage: query.isFetchingNextPage,
  };
}