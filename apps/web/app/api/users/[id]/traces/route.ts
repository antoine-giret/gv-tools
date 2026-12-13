import { NextRequest, NextResponse } from 'next/server';

import { getTracesPage, type TTraceType } from '../../../../utils/db';
import { TRACE_TYPES } from '../../../../utils/traces-sync';
import { parseBounds, unauthorized } from '../../../utils';

const PAGE_SIZE = 12;
const traceTypes: string[] = Object.values(TRACE_TYPES);

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const error = await unauthorized(request, id);
  if (error) return error;

  const { searchParams } = request.nextUrl;
  const bounds = parseBounds(searchParams);
  const page = Number(searchParams.get('page') ?? '1');
  const type = searchParams.get('type');
  if (
    !bounds ||
    !Number.isInteger(page) ||
    page < 1 ||
    (type !== null && !traceTypes.includes(type))
  )
    return NextResponse.json({ detail: 'Invalid parameters.' }, { status: 400 });

  const { count, traces } = await getTracesPage(id, bounds.startDate, bounds.endDate, {
    title: searchParams.get('title')?.trim() ?? '',
    type: type as TTraceType | null,
    limit: PAGE_SIZE,
    offset: (page - 1) * PAGE_SIZE,
  });

  return NextResponse.json({ count, pages: Math.ceil(count / PAGE_SIZE), results: traces });
}
