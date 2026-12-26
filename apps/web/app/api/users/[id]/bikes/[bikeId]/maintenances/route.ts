import { NextRequest, NextResponse } from 'next/server';

import { isId } from '../../../../../../utils/commutes';
import { getMaintenances, saveMaintenance } from '../../../../../../utils/db';
import { parseMaintenance } from '../../../../../../utils/maintenances';
import { unauthorized } from '../../../../../utils';

type TParams = { params: Promise<{ id: string; bikeId: string }> };

export async function GET(request: NextRequest, { params }: TParams) {
  const { id, bikeId } = await params;
  const error = await unauthorized(request, id);
  if (error) return error;

  return NextResponse.json(isId(Number(bikeId)) ? await getMaintenances(id, Number(bikeId)) : []);
}

export async function POST(request: NextRequest, { params }: TParams) {
  const { id, bikeId } = await params;
  const error = await unauthorized(request, id);
  if (error) return error;

  const maintenance = parseMaintenance(await request.json().catch(() => null));
  if (!maintenance) return NextResponse.json({ detail: 'Invalid maintenance.' }, { status: 400 });

  if (!isId(Number(bikeId)) || !(await saveMaintenance(id, Number(bikeId), null, maintenance)))
    return NextResponse.json({ detail: 'Not found.' }, { status: 404 });

  return new NextResponse(null, { status: 201 });
}
