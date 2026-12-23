import { prepRoute } from '@/lib/prepRoute';
import { generateOpenQuestions } from '@/lib/prep';

export const dynamic = 'force-dynamic';
export const maxDuration = 300;

export const POST = prepRoute('prep questions', generateOpenQuestions);
