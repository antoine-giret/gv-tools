import { NextRequest, NextResponse } from 'next/server';

import type { TActivityKind } from '../../../../../../utils/feed';
import { isPublicId } from '../../../../../../utils/public-profile';
import { unauthorized } from '../../../../../utils';

export type TContext = { params: Promise<{ id: string; kind: string; publicId: string }> };

const isKind = (kind: string): kind is TActivityKind => kind === 'trace' || kind === 'trip';

export const notFound = () => NextResponse.json({ detail: 'Not found.' }, { status: 404 });

export async function findParams(request: NextRequest, params: TContext['params']) {
  const { id, kind, publicId } = await params;
  const error = await unauthorized(request, id);
  if (error) return { error };
  if (!isKind(kind) || !isPublicId(publicId)) return { error: notFound() };

  return { id, kind, publicId };
}
