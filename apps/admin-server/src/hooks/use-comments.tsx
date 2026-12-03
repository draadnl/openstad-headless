import {
  buildCommentListParams,
  collectParentMap,
  getAllCommentIds,
} from '@/lib/comment-list-params';
import { validateProjectNumber } from '@/lib/validateProjectNumber';
import { useMemo, useRef } from 'react';
import useSWR from 'swr';

export type CommentListOptions = {
  sort?: string;
  searchField?: string;
  searchTerm?: string;
  sentiment?: string;
  resourceId?: string;
};

export default function useComments(
  projectId?: string,
  includes?: string,
  getFromComments?: boolean,
  page?: number,
  pageSize?: number,
  options?: CommentListOptions
) {
  const projectNumber: number | undefined = validateProjectNumber(projectId);

  const includeString = includes
    ? includes
    : '?includeComments=1&includeRepliesOnComments=1';
  getFromComments = getFromComments ? getFromComments : false;

  const resourcePath =
    getFromComments && options?.resourceId && options.resourceId !== '0'
      ? `/resource/${options.resourceId}`
      : '';
  const baseUrl = getFromComments
    ? `/api/openstad/api/project/${projectNumber}${resourcePath}/comment${includeString}`
    : `/api/openstad/api/project/${projectNumber}/resource${includeString}`;

  const params = buildCommentListParams({ page, pageSize, options });
  const url = `${baseUrl}${params.toString() ? `&${params.toString()}` : ''}`;

  const commentListSwr = useSWR(projectNumber ? url : null);

  const records = useMemo(
    () => commentListSwr.data?.records || commentListSwr.data || [],
    [commentListSwr.data]
  );
  const pagination = commentListSwr.data?.metadata || null;

  const parentMapRef = useRef<Map<number, number | null>>(new Map());
  useMemo(() => {
    if (Array.isArray(records)) collectParentMap(records, parentMapRef.current);
  }, [records]);
  const getParentMap = () => parentMapRef.current;

  async function removeComment(id: number, multiple?: boolean, ids?: number[]) {
    const deleteUrl = multiple
      ? `/api/openstad/api/project/${projectNumber}/comment/delete`
      : `/api/openstad/api/project/${projectNumber}/comment/${id}`;

    const res = await fetch(deleteUrl, {
      method: 'DELETE',
      headers: {
        'Content-Type': 'application/json',
      },
      body: multiple ? JSON.stringify({ ids }) : undefined,
    });

    if (res.ok) {
      await commentListSwr.mutate();
      if (multiple) {
        const json = await res.json().catch(() => ({}));
        return {
          deleted:
            typeof json?.deleted === 'number'
              ? json.deleted
              : (ids?.length ?? 0),
          deletedReplies:
            typeof json?.deletedReplies === 'number' ? json.deletedReplies : 0,
        };
      }
      return true;
    } else {
      throw new Error('Could not remove this comment');
    }
  }

  type createComment = {
    projectId: string;
    resourceId: number;
    description: string;
    sentiment: 'for' | 'against' | 'no sentiment';
    parentId?: string;
    confirmation?: boolean;
    confirmationReplies?: boolean;
  };

  async function createComment({
    projectId,
    resourceId,
    description,
    sentiment,
    parentId = undefined,
    confirmation = false,
    confirmationReplies = false,
  }: createComment) {
    let url = `/api/openstad/api/project/${projectId}/resource/${resourceId}/comment`;

    const body: {
      description: string;
      sentiment: 'for' | 'against' | 'no sentiment';
      parentId?: string;
      confirmation?: boolean;
      confirmationReplies?: boolean;
    } = {
      description,
      sentiment,
      confirmation,
      confirmationReplies,
    };

    if (parentId) {
      body.parentId = parentId;
    }

    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
    });

    if (res.ok) {
      const newComment = await res.json();
      const existingData = commentListSwr.data || [];
      const updatedList = [newComment, ...existingData];
      commentListSwr.mutate(updatedList);
      return newComment;
    } else {
      return await res.json();
    }
  }

  async function fetchAll() {
    const fetchAllParams = new URLSearchParams({
      noPagination: 'true',
    });
    const response = await fetch(`${baseUrl}&${fetchAllParams.toString()}`);
    const results = await response.json();
    return results?.records || [];
  }

  async function fetchAllIds(): Promise<number[]> {
    const allParams = buildCommentListParams({ options, noPagination: true });
    const response = await fetch(`${baseUrl}&${allParams.toString()}`);
    if (!response.ok) {
      throw new Error('Could not fetch the comment ids');
    }
    const results = await response.json();
    const records: any[] = results?.records || [];
    collectParentMap(records, parentMapRef.current);
    return Array.from(new Set(getAllCommentIds(records)));
  }

  return {
    ...commentListSwr,
    data: records,
    pagination,
    removeComment,
    createComment,
    fetchAll,
    fetchAllIds,
    getParentMap,
  };
}
