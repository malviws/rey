import { prepRoute } from '@/lib/prepRoute';
import { generateSimilarPastMeetings } from '@/lib/prep';

export const dynamic = 'force-dynamic';
export const maxDuration = 300;

export const POST = prepRoute('prep similar', generateSimilarPastMeetings);
