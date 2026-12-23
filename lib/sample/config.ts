import type { AppConfig } from '../config';

/**
 * The seller behind the sample data. Nina Calloway, Tamberwick and every company
 * and person she deals with are made up.
 */
export const SAMPLE_CONFIG: AppConfig = {
  mode: 'sample',
  hubspot: {
    token: '',
    ownerId: 7001,
    account: { portalId: '', uiDomain: '', name: 'Tamberwick', timeZone: null, currency: 'GBP' },
    owner: { id: '7001', email: 'nina.calloway@tamberwick.example', firstName: 'Nina', lastName: 'Calloway' },
  },
  claude: { apiKey: '', model: 'claude-opus-5-6' },
  profile: {
    name: 'Nina Calloway',
    role: 'Account Executive',
    company: 'Tamberwick',
    sells:
      'Tamberwick is shift-planning software for companies with hourly staff on several sites. Managers build next week\'s rota in minutes, staff swap shifts and report sick in an app, and head office sees cover, overtime and labour cost per site on one screen. It replaces spreadsheets, paper rotas and messaging groups.',
    idealCustomer:
      'Companies with 150 to 3,000 hourly staff on five or more sites: hotels, care homes, retail, restaurants, food production, logistics. Buyers are heads of operations and HR directors, and site managers use it every day. Not a fit: single-site businesses and office teams with fixed hours.',
    proofPoints:
      'Cobbler & Rye (24 cafes, may be named) cut unplanned overtime by 18% in its first six months.\nPlanners save 6 hours a week on average (survey of 140 customers).\nMost groups with up to 20 sites are live in four weeks.',
    competitors: 'Dutyloop, Rosterlane, spreadsheets',
    tone: 'Direct, friendly and plain. Short sentences.',
    language: 'English',
  },
  fireflies: { apiKey: '' },
  slack: { webhookUrl: '' },
  goals: { calls: 12, emails: 8, meetings: 2 },
};
