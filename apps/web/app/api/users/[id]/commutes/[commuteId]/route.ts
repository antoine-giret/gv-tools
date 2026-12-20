import { NextRequest, NextResponse } from 'next/server';

import { isDay, isId, parseCommute } from '../../../../../utils/commutes';
import { deleteCommute, setCommuteEndDate, updateCommute } from '../../../../../utils/db';
import { unauthorized } from '../../../../utils';

type TParams = { params: Promise<{ id: string; commuteId: string }> };

const invalid = () => NextResponse.json({ detail: 'Invalid commute.' }, { status: 400 });

function toResponse(result: 'updated' | 'not_found' | 'invalid_date') {
  if (result === 'invalid_date') return invalid();
  if (result === 'not_found') return NextResponse.json({ detail: 'Not found.' }, { status: 404 });

  return new NextResponse(null, { status: 204 });
}

export async function PUT(request: NextRequest, { params }: TParams) {
  const { id, commuteId } = await params;
  const error = await unauthorized(request, id);
  if (error) return error;

  const commute = parseCommute(await request.json().catch(() => null));
  if (!commute || !isId(Number(commuteId))) return invalid();

  return toResponse(await updateCommute(id, Number(commuteId), commute));
}

// Archives ({ endDate: 'YYYY-MM-DD' }) or takes up again ({ endDate: null }) a commute
export async function PATCH(request: NextRequest, { params }: TParams) {
  const { id, commuteId } = await params;
  const error = await unauthorized(request, id);
  if (error) return error;

  const body = (await request.json().catch(() => null)) as { endDate?: unknown } | null;
  const endDate = body?.endDate;
  if ((endDate !== null && !isDay(endDate)) || !isId(Number(commuteId))) return invalid();

  return toResponse(await setCommuteEndDate(id, Number(commuteId), endDate));
}

export async function DELETE(request: NextRequest, { params }: TParams) {
  const { id, commuteId } = await params;
  const error = await unauthorized(request, id);
  if (error) return error;
  if (!isId(Number(commuteId))) return invalid();

  await deleteCommute(id, Number(commuteId));

  return new NextResponse(null, { status: 204 });
}
