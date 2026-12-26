import { NextRequest, NextResponse } from 'next/server';

import { isId } from '../../../../../../../utils/commutes';
import { deleteMaintenance, saveMaintenance } from '../../../../../../../utils/db';
import { parseMaintenance } from '../../../../../../../utils/maintenances';
import { unauthorized } from '../../../../../../utils';

type TParams = { params: Promise<{ id: string; bikeId: string; maintenanceId: string }> };

export async function PUT(request: NextRequest, { params }: TParams) {
  const { id, ...rest } = await params;
  const error = await unauthorized(request, id);
  if (error) return error;

  const maintenance = parseMaintenance(await request.json().catch(() => null));
  if (!maintenance) return NextResponse.json({ detail: 'Invalid maintenance.' }, { status: 400 });

  const bikeId = Number(rest.bikeId);
  const maintenanceId = Number(rest.maintenanceId);
  if (
    !isId(bikeId) ||
    !isId(maintenanceId) ||
    !(await saveMaintenance(id, bikeId, maintenanceId, maintenance))
  )
    return NextResponse.json({ detail: 'Not found.' }, { status: 404 });

  return new NextResponse(null, { status: 204 });
}

export async function DELETE(request: NextRequest, { params }: TParams) {
  const { id, ...rest } = await params;
  const error = await unauthorized(request, id);
  if (error) return error;

  const bikeId = Number(rest.bikeId);
  const maintenanceId = Number(rest.maintenanceId);
  if (isId(bikeId) && isId(maintenanceId)) await deleteMaintenance(id, bikeId, maintenanceId);

  return new NextResponse(null, { status: 204 });
}
