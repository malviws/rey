import { NextResponse } from 'next/server';
import { apiRoute } from '@/lib/api';
import { generateTakeawayEmail } from '@/lib/takeaway';

export const dynamic = 'force-dynamic';
export const maxDuration = 180;

export const POST = apiRoute<{ transcriptId: string }>('meeting-takeaway', async (req, { params }) => {
  const refresh = req.nextUrl.searchParams.get('refresh') === '1';
  const { takeaway, cached, usage } = await generateTakeawayEmail(params.transcriptId, { refresh });
  return NextResponse.json({ takeaway, meta: { cached, usage } });
});
