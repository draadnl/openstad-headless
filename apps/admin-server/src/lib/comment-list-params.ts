export type CommentListParamsOptions = {
  sort?: string;
  searchField?: string;
  searchTerm?: string;
  sentiment?: string;
};

export type CommentListParamsInput = {
  page?: number;
  pageSize?: number;
  options?: CommentListParamsOptions;
  noPagination?: boolean;
};

export function buildCommentListParams({
  page,
  pageSize,
  options,
  noPagination = false,
}: CommentListParamsInput): URLSearchParams {
  const params = new URLSearchParams();
  if (noPagination) {
    params.set('noPagination', 'true');
  } else if (page !== undefined && pageSize !== undefined) {
    params.set('page', page.toString());
    params.set('pageSize', pageSize.toString());
  }
  if (options?.sort?.trim()) {
    params.set('sort', options.sort.trim());
  }
  if (options?.searchTerm?.trim()) {
    const searchField =
      options.searchField && options.searchField !== ''
        ? options.searchField
        : 'text';
    params.set(`search[${searchField}]`, options.searchTerm.trim());
  }
  if (options?.sentiment?.trim()) {
    params.set('sentiment', options.sentiment.trim());
  }
  return params;
}

export function getAllCommentIds(comments: any[]): number[] {
  let ids: number[] = [];
  comments.forEach((comment: any) => {
    ids.push(comment.id);
    if (comment.replies && comment.replies.length > 0) {
      ids = ids.concat(getAllCommentIds(comment.replies));
    }
  });
  return ids;
}

export function collectParentMap(
  comments: any[],
  map: Map<number, number | null>
): Map<number, number | null> {
  comments.forEach((comment: any) => {
    map.set(comment.id, comment.parentId ?? null);
    if (comment.replies && comment.replies.length > 0) {
      collectParentMap(comment.replies, map);
    }
  });
  return map;
}

export function excludeRepliesOfSelectedParents(
  ids: number[],
  parentById: Map<number, number | null>
): number[] {
  const selected = new Set(ids);
  return ids.filter((id) => {
    const parentId = parentById.get(id);
    return !(parentId != null && selected.has(parentId));
  });
}
