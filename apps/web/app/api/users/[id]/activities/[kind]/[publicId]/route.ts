import { NextRequest, NextResponse } from 'next/server';

import { getActivity } from '../../../../../../utils/db';
import { getFeedEntries } from '../../../feed/entries';

import { findParams, notFound, type TContext } from './find-params';

// A single entry of the feed
export async function GET(request: NextRequest, { params }: TContext) {
  const { error, id, kind, publicId } = await findParams(request, params);
  if (error) return error;

  const activity = await getActivity(id, kind, publicId);
  const entry = activity && getFeedEntries([activity])[0];

  return entry ? NextResponse.json(entry) : notFound();
}
