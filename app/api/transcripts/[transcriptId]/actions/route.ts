import { NextResponse } from 'next/server';
import { apiRoute } from '@/lib/api';
import { extractActionItems } from '@/lib/fireflies';

export const dynamic = 'force-dynamic';
export const maxDuration = 120;

export const POST = apiRoute<{ transcriptId: string }>('call actions', async (_req, { params }) =>
  NextResponse.json({ actions: await extractActionItems(params.transcriptId) })
);
