import { after, NextRequest, NextResponse } from 'next/server';

import { addComment, getComments } from '../../../../../../../utils/db';
import { COMMENT_MAX_LENGTH, type TComment } from '../../../../../../../utils/feed';
import { sendCommunityEmail } from '../../../../community-email';
import { getPerson } from '../../../../feed/entries';
import { findParams, notFound, type TContext } from '../find-params';

export async function GET(request: NextRequest, { params }: TContext) {
  const { error, id, kind, publicId } = await findParams(request, params);
  if (error) return error;

  const comments = await getComments(id, kind, publicId);

  return NextResponse.json(
    comments.map(({ canDelete, createdAt, id, text, ...author }) => ({
      author: getPerson(author),
      canDelete,
      createdAt: createdAt.toISOString(),
      id,
      text,
    })) satisfies TComment[],
  );
}

export async function POST(request: NextRequest, { params }: TContext) {
  const { error, id, kind, publicId } = await findParams(request, params);
  if (error) return error;

  const body = (await request.json().catch(() => null)) as { text?: unknown } | null;
  const text = typeof body?.text === 'string' ? body.text.trim() : '';
  // PostgreSQL cannot store the null character
  if (!text || text.length > COMMENT_MAX_LENGTH || text.includes('\0'))
    return NextResponse.json({ detail: 'Invalid comment.' }, { status: 400 });

  const result = await addComment(id, kind, publicId, text);
  if (result === 'not_found') return notFound();
  if (result === 'limited')
    return NextResponse.json({ detail: 'Too many comments.' }, { status: 429 });

  const { emailedId } = result;
  if (emailedId)
    after(() =>
      sendCommunityEmail(
        request,
        emailedId,
        'commented',
        `/dashboard/community/${kind}/${publicId}`,
      ),
    );

  return new NextResponse(null, { status: 204 });
}
