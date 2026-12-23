import { NextResponse } from 'next/server';
import { apiRoute } from '@/lib/api';
import { generateDealReview } from '@/lib/dealReview';

export const dynamic = 'force-dynamic';
export const maxDuration = 300;

/** `?peek=1` only returns a review that has already been written. */
export const POST = apiRoute<{ dealId: string }>('deal-review', async (req, { params }) => {
  const query = req.nextUrl.searchParams;
  const result = await generateDealReview(params.dealId, {
    refresh: query.get('refresh') === '1',
    peekOnly: query.get('peek') === '1',
  });
  return NextResponse.json(result);
});
