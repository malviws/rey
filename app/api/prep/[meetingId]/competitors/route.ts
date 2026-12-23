import { prepRoute } from '@/lib/prepRoute';
import { generateCompetitorIntel } from '@/lib/prep';

export const dynamic = 'force-dynamic';
export const maxDuration = 300;

export const POST = prepRoute('prep competitors', generateCompetitorIntel);
