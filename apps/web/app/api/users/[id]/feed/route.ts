import { NextRequest, NextResponse } from 'next/server';

import { getFeed } from '../../../../utils/db';
import type { TFeedPage } from '../../../../utils/feed';
import { unauthorized } from '../../../utils';

import { getFeedEntries } from './entries';

const PAGE_SIZE = 20;

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const error = await unauthorized(request, id);
  if (error) return error;

  const page = request.nextUrl.searchParams.get('page') ?? '1';
  if (!/^[1-9]\d{0,5}$/.test(page))
    return NextResponse.json({ detail: 'Invalid parameters.' }, { status: 400 });

  // One more tells whether there is a next page
  const rows = await getFeed(id, PAGE_SIZE + 1, (Number(page) - 1) * PAGE_SIZE);

  const entries = getFeedEntries(rows.slice(0, PAGE_SIZE));

  return NextResponse.json({ entries, hasMore: rows.length > PAGE_SIZE } satisfies TFeedPage);
}
