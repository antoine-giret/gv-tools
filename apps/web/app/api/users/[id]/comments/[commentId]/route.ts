import { NextRequest, NextResponse } from 'next/server';

import { deleteComment } from '../../../../../utils/db';
import { isPublicId } from '../../../../../utils/public-profile';
import { unauthorized } from '../../../../utils';

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ commentId: string; id: string }> },
) {
  const { commentId, id } = await params;
  const error = await unauthorized(request, id);
  if (error) return error;

  if (isPublicId(commentId)) await deleteComment(id, commentId);

  return new NextResponse(null, { status: 204 });
}
