import { NextRequest, NextResponse } from 'next/server';

import { addReaction, deleteReaction, getReactions } from '../../../../../../../utils/db';
import type { TPerson } from '../../../../../../../utils/feed';
import { getPerson } from '../../../../feed/entries';
import { findParams, type TContext } from '../find-params';

// Those who reacted
export async function GET(request: NextRequest, { params }: TContext) {
  const { error, id, kind, publicId } = await findParams(request, params);
  if (error) return error;

  const people = await getReactions(id, kind, publicId);

  return NextResponse.json(people.map(getPerson) satisfies TPerson[]);
}

export async function PUT(request: NextRequest, { params }: TContext) {
  const { error, id, kind, publicId } = await findParams(request, params);
  if (error) return error;

  await addReaction(id, kind, publicId);

  return new NextResponse(null, { status: 204 });
}

export async function DELETE(request: NextRequest, { params }: TContext) {
  const { error, id, kind, publicId } = await findParams(request, params);
  if (error) return error;

  await deleteReaction(id, kind, publicId);

  return new NextResponse(null, { status: 204 });
}
