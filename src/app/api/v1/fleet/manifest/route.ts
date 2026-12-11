import { NextResponse, type NextRequest } from 'next/server';
import { getSessionUser } from '@/lib/guard';
import { FleetManifestService } from '@/services/fleet-manifest-service';

export async function GET(req: NextRequest) {
  const user = await getSessionUser(req);
  const manifest = await FleetManifestService.getManifest(user);

  return NextResponse.json(
    { success: true, data: manifest },
    {
      headers: {
        'Cache-Control': 'private, max-age=10',
      },
    }
  );
}
