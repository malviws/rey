import { NextResponse } from 'next/server';
import { apiRoute } from '@/lib/api';
import { getTemplates } from '@/lib/templates';

export const dynamic = 'force-dynamic';

export const GET = apiRoute('templates', () =>
  NextResponse.json({ templates: getTemplates().map(({ id, name }) => ({ id, name })) })
);
