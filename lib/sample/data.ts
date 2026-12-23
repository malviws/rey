import { memoryMap } from '../cache';
import { localDateKey } from '../dates';
import { hotLeads, repliesOwed } from './leadsHot';
import { coldLeads, newAndClosed, warmLeads } from './leadsQuiet';
import { calderPine, otherMeetings, quillstone } from './meetingsAhead';
import { bramblewood, closedDeals, juniperLane } from './meetingsPast';
import { otherActivity, overviewAnswers } from './overview';
import { World } from './world';

function build(now: Date): World {
  const w = new World(now);
  quillstone(w);
  calderPine(w);
  otherMeetings(w);
  bramblewood(w);
  juniperLane(w);
  repliesOwed(w);
  hotLeads(w);
  warmLeads(w);
  coldLeads(w);
  newAndClosed(w);
  closedDeals(w);
  otherActivity(w);
  w.finish();
  overviewAnswers(w);
  return w;
}

interface Entry {
  world: World;
  day: string;
  /** When the next meeting starts. After that, the demo has to move on. */
  until: number;
}

/**
 * The sample account. It lives in memory only and is built anew on the next day
 * or once its next meeting has started, so there is always one ahead. Record
 * IDs stay the same, and open pages keep working.
 */
export function sampleWorld(): World {
  const cache = memoryMap<Entry>('sample-world');
  const now = new Date();
  const day = localDateKey(now);
  const hit = cache.get('world');
  if (hit && hit.day === day && now.getTime() < hit.until) return hit.world;

  const world = build(now);
  cache.set('world', { world, day, until: Date.parse(world.clock.nextMeeting()) });
  return world;
}
