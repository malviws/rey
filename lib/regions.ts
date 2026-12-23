/**
 * Region and time zone of a contact, for the call list by time zone.
 *
 * Two signals, in priority order:
 *   1. The country code of the phone number (+91, +55, ...), the most reliable
 *      sign of what time it is where they are.
 *   2. The country field of the contact, when the number has no international
 *      code.
 *
 * Only Asia-Pacific and the Americas matter here. Everything else is OTHER and
 * left out of the list.
 */

export type Region = 'APAC' | 'AMERICAS' | 'OTHER';

export interface RegionInfo {
  region: Region;
  /** IANA timezone for computing the contact's current local time. */
  tz: string;
  /** Human label, e.g. "India", "Brazil". */
  country: string;
}

interface CodeEntry {
  code: string; // calling code WITHOUT the leading '+'
  region: Region;
  tz: string;
  country: string;
}

/**
 * Calling codes for Asia-Pacific and Latin America. +7 is left out on purpose,
 * because Russia and Kazakhstan share it; Kazakhstan is found through the
 * country name instead.
 */
const CODE_TABLE: CodeEntry[] = [
  // --- Asia-Pacific ---
  { code: '91', region: 'APAC', tz: 'Asia/Kolkata', country: 'India' },
  { code: '61', region: 'APAC', tz: 'Australia/Sydney', country: 'Australia' },
  { code: '64', region: 'APAC', tz: 'Pacific/Auckland', country: 'New Zealand' },
  { code: '81', region: 'APAC', tz: 'Asia/Tokyo', country: 'Japan' },
  { code: '82', region: 'APAC', tz: 'Asia/Seoul', country: 'South Korea' },
  { code: '86', region: 'APAC', tz: 'Asia/Shanghai', country: 'China' },
  { code: '852', region: 'APAC', tz: 'Asia/Hong_Kong', country: 'Hong Kong' },
  { code: '886', region: 'APAC', tz: 'Asia/Taipei', country: 'Taiwan' },
  { code: '65', region: 'APAC', tz: 'Asia/Singapore', country: 'Singapore' },
  { code: '60', region: 'APAC', tz: 'Asia/Kuala_Lumpur', country: 'Malaysia' },
  { code: '62', region: 'APAC', tz: 'Asia/Jakarta', country: 'Indonesia' },
  { code: '63', region: 'APAC', tz: 'Asia/Manila', country: 'Philippines' },
  { code: '66', region: 'APAC', tz: 'Asia/Bangkok', country: 'Thailand' },
  { code: '84', region: 'APAC', tz: 'Asia/Ho_Chi_Minh', country: 'Vietnam' },
  { code: '92', region: 'APAC', tz: 'Asia/Karachi', country: 'Pakistan' },
  { code: '880', region: 'APAC', tz: 'Asia/Dhaka', country: 'Bangladesh' },
  { code: '94', region: 'APAC', tz: 'Asia/Colombo', country: 'Sri Lanka' },
  { code: '998', region: 'APAC', tz: 'Asia/Tashkent', country: 'Uzbekistan' },

  // --- Latin America ---
  { code: '55', region: 'AMERICAS', tz: 'America/Sao_Paulo', country: 'Brazil' },
  { code: '52', region: 'AMERICAS', tz: 'America/Mexico_City', country: 'Mexico' },
  { code: '54', region: 'AMERICAS', tz: 'America/Argentina/Buenos_Aires', country: 'Argentina' },
  { code: '56', region: 'AMERICAS', tz: 'America/Santiago', country: 'Chile' },
  { code: '57', region: 'AMERICAS', tz: 'America/Bogota', country: 'Colombia' },
  { code: '51', region: 'AMERICAS', tz: 'America/Lima', country: 'Peru' },
  { code: '58', region: 'AMERICAS', tz: 'America/Caracas', country: 'Venezuela' },
  { code: '593', region: 'AMERICAS', tz: 'America/Guayaquil', country: 'Ecuador' },
  { code: '591', region: 'AMERICAS', tz: 'America/La_Paz', country: 'Bolivia' },
  { code: '595', region: 'AMERICAS', tz: 'America/Asuncion', country: 'Paraguay' },
  { code: '598', region: 'AMERICAS', tz: 'America/Montevideo', country: 'Uruguay' },
  { code: '507', region: 'AMERICAS', tz: 'America/Panama', country: 'Panama' },
  { code: '506', region: 'AMERICAS', tz: 'America/Costa_Rica', country: 'Costa Rica' },
  { code: '502', region: 'AMERICAS', tz: 'America/Guatemala', country: 'Guatemala' },
];

// Longest code first so "+852" beats "+85"/"+8" style ambiguity.
const CODE_BY_LENGTH = [...CODE_TABLE].sort((a, b) => b.code.length - a.code.length);

/**
 * North America (+1) spans six+ timezones, so a single zone would be wrong.
 * The area code (the three digits after +1) decides. Listed as time zone and its
 * area codes, turned into a lookup when the module loads. Unknown codes count
 * as Eastern time.
 */
const NANP_ZONES: Record<string, string> = {
  // United States
  'America/New_York': // Eastern
    '207 603 802 413 339 351 508 617 774 781 978 401 203 475 860 959 ' +
    '212 315 332 347 363 516 518 585 607 631 646 680 716 718 838 845 914 917 929 934 ' +
    '201 551 609 640 732 848 856 862 908 973 215 223 267 272 412 445 484 570 610 717 724 814 878 ' +
    '302 227 240 301 410 443 667 202 771 276 434 540 571 703 757 804 304 681 ' +
    '216 220 234 283 326 330 380 419 440 513 567 614 740 937 231 248 269 313 517 586 679 734 810 947 989 ' +
    '317 463 765 859 252 336 472 704 743 828 910 919 980 984 803 839 843 854 864 ' +
    '229 404 470 478 678 706 762 770 912 943 239 305 321 352 386 407 561 689 727 754 772 786 813 850 863 904 941 954',
  'America/Chicago': // Central
    '205 251 256 334 938 327 479 501 870 217 224 309 312 331 447 464 618 630 708 730 773 779 815 847 872 ' +
    '319 515 563 641 712 316 620 785 913 225 318 337 504 985 218 320 507 612 651 763 952 228 601 662 769 ' +
    '314 417 557 573 636 660 816 308 402 531 701 405 539 580 918 605 615 629 731 901 931 ' +
    '214 254 281 325 346 361 409 430 432 469 512 682 713 726 737 806 817 830 832 903 936 940 956 972 979 ' +
    '262 274 414 534 608 715 920 219 574',
  'America/Denver': // Mountain
    '303 719 720 970 983 406 505 575 385 435 801 307 208 986 915',
  'America/Phoenix': '480 520 602 623 928', // Arizona, no DST
  'America/Los_Angeles': // Pacific
    '209 213 279 310 323 341 408 415 424 442 510 530 559 562 619 626 628 650 657 661 669 707 714 747 760 805 818 820 831 840 858 909 916 925 949 951 ' +
    '702 725 775 458 503 541 971 206 253 360 425 509 564',
  'America/Anchorage': '907',
  'Pacific/Honolulu': '808',
  // Canada
  'America/Toronto': // ON + QC (Eastern)
    '226 249 289 343 365 382 416 437 519 548 613 647 705 742 807 905 367 418 438 450 514 579 581 819 873',
  'America/Halifax': '506 782 902', // Atlantic (NB, NS, PEI)
  'America/St_Johns': '709', // Newfoundland
  'America/Winnipeg': '204 431', // Manitoba (Central)
  'America/Regina': '306 639', // Saskatchewan (no DST)
  'America/Edmonton': '368 403 587 780 825', // Alberta (Mountain)
  'America/Vancouver': '236 250 257 604 672 778', // BC (Pacific)
};

const AREA_CODE_TZ = new Map<string, string>();
const CANADIAN_TZ = new Set([
  'America/Toronto',
  'America/Halifax',
  'America/St_Johns',
  'America/Winnipeg',
  'America/Regina',
  'America/Edmonton',
  'America/Vancouver',
]);
for (const [tz, codes] of Object.entries(NANP_ZONES)) {
  for (const code of codes.split(/\s+/).filter(Boolean)) AREA_CODE_TZ.set(code, tz);
}

/** Resolve a +1 number to a region/timezone via its area code. */
function regionFromNanp(digits: string): RegionInfo | null {
  // digits begins with '1'; area code is the next three.
  if (digits.length < 4) return { region: 'AMERICAS', tz: 'America/New_York', country: 'United States' };
  const area = digits.slice(1, 4);
  const tz = AREA_CODE_TZ.get(area) ?? 'America/New_York';
  return { region: 'AMERICAS', tz, country: CANADIAN_TZ.has(tz) ? 'Canada' : 'United States' };
}

/** Country name to region, for numbers without an international code. */
const COUNTRY_TABLE: Array<{ match: RegExp; info: RegionInfo }> = [
  // Asia-Pacific
  { match: /\bindia\b/i, info: { region: 'APAC', tz: 'Asia/Kolkata', country: 'India' } },
  { match: /australia/i, info: { region: 'APAC', tz: 'Australia/Sydney', country: 'Australia' } },
  { match: /new zealand/i, info: { region: 'APAC', tz: 'Pacific/Auckland', country: 'New Zealand' } },
  { match: /japan/i, info: { region: 'APAC', tz: 'Asia/Tokyo', country: 'Japan' } },
  { match: /korea/i, info: { region: 'APAC', tz: 'Asia/Seoul', country: 'South Korea' } },
  { match: /china/i, info: { region: 'APAC', tz: 'Asia/Shanghai', country: 'China' } },
  { match: /hong kong/i, info: { region: 'APAC', tz: 'Asia/Hong_Kong', country: 'Hong Kong' } },
  { match: /taiwan/i, info: { region: 'APAC', tz: 'Asia/Taipei', country: 'Taiwan' } },
  { match: /singapore/i, info: { region: 'APAC', tz: 'Asia/Singapore', country: 'Singapore' } },
  { match: /malaysia/i, info: { region: 'APAC', tz: 'Asia/Kuala_Lumpur', country: 'Malaysia' } },
  { match: /indonesia/i, info: { region: 'APAC', tz: 'Asia/Jakarta', country: 'Indonesia' } },
  { match: /philippines/i, info: { region: 'APAC', tz: 'Asia/Manila', country: 'Philippines' } },
  { match: /thailand/i, info: { region: 'APAC', tz: 'Asia/Bangkok', country: 'Thailand' } },
  { match: /vietnam/i, info: { region: 'APAC', tz: 'Asia/Ho_Chi_Minh', country: 'Vietnam' } },
  { match: /pakistan/i, info: { region: 'APAC', tz: 'Asia/Karachi', country: 'Pakistan' } },
  { match: /bangladesh/i, info: { region: 'APAC', tz: 'Asia/Dhaka', country: 'Bangladesh' } },
  { match: /sri lanka/i, info: { region: 'APAC', tz: 'Asia/Colombo', country: 'Sri Lanka' } },
  { match: /uzbekistan/i, info: { region: 'APAC', tz: 'Asia/Tashkent', country: 'Uzbekistan' } },
  { match: /kazakhstan/i, info: { region: 'APAC', tz: 'Asia/Almaty', country: 'Kazakhstan' } },
  // Latin America
  { match: /brazil|brasil/i, info: { region: 'AMERICAS', tz: 'America/Sao_Paulo', country: 'Brazil' } },
  { match: /mexico|méxico/i, info: { region: 'AMERICAS', tz: 'America/Mexico_City', country: 'Mexico' } },
  { match: /argentina/i, info: { region: 'AMERICAS', tz: 'America/Argentina/Buenos_Aires', country: 'Argentina' } },
  { match: /chile/i, info: { region: 'AMERICAS', tz: 'America/Santiago', country: 'Chile' } },
  { match: /colombia/i, info: { region: 'AMERICAS', tz: 'America/Bogota', country: 'Colombia' } },
  { match: /peru|perú/i, info: { region: 'AMERICAS', tz: 'America/Lima', country: 'Peru' } },
  { match: /venezuela/i, info: { region: 'AMERICAS', tz: 'America/Caracas', country: 'Venezuela' } },
  { match: /ecuador/i, info: { region: 'AMERICAS', tz: 'America/Guayaquil', country: 'Ecuador' } },
  { match: /bolivia/i, info: { region: 'AMERICAS', tz: 'America/La_Paz', country: 'Bolivia' } },
  { match: /paraguay/i, info: { region: 'AMERICAS', tz: 'America/Asuncion', country: 'Paraguay' } },
  { match: /uruguay/i, info: { region: 'AMERICAS', tz: 'America/Montevideo', country: 'Uruguay' } },
  // North America: Eastern time stands in when only the country is known. With
  // a +1 number, the area code gives the exact zone.
  { match: /\bcanada\b/i, info: { region: 'AMERICAS', tz: 'America/Toronto', country: 'Canada' } },
  {
    match: /\bunited states\b|\bu\.?s\.?a\.?\b|\bunited states of america\b/i,
    info: { region: 'AMERICAS', tz: 'America/New_York', country: 'United States' },
  },
];

/**
 * Normalize a raw phone string to digits with a leading '+' where possible.
 * "00xx..." becomes "+xx..."; spaces, dashes and brackets are dropped.
 */
function normalizePhone(raw: string): string {
  let s = raw.trim().replace(/[\s\-().]/g, '');
  if (s.startsWith('00')) s = '+' + s.slice(2);
  return s;
}

/** Classify by phone country code. Null if it isn't in the table. */
export function regionFromPhone(rawPhone: string | null | undefined): RegionInfo | null {
  if (!rawPhone) return null;
  const s = normalizePhone(rawPhone);
  if (!s.startsWith('+')) return null; // without a country code it could be anywhere
  const digits = s.slice(1);
  // +1 (North America) resolves by area code, not the flat table.
  if (digits.startsWith('1')) return regionFromNanp(digits);
  for (const e of CODE_BY_LENGTH) {
    if (digits.startsWith(e.code)) {
      return { region: e.region, tz: e.tz, country: e.country };
    }
  }
  return null;
}

/** Classify by country name. Null if it isn't in the table. */
export function regionFromCountry(country: string | null | undefined): RegionInfo | null {
  if (!country) return null;
  for (const { match, info } of COUNTRY_TABLE) {
    if (match.test(country)) return info;
  }
  return null;
}

/**
 * Phone code first, then country name. OTHER when neither is in the tables.
 */
export function classifyRegion(
  phone: string | null | undefined,
  country: string | null | undefined
): RegionInfo & { source: 'phone' | 'country' | 'none' } {
  const byPhone = regionFromPhone(phone);
  if (byPhone) return { ...byPhone, source: 'phone' };
  const byCountry = regionFromCountry(country);
  if (byCountry) return { ...byCountry, source: 'country' };
  return { region: 'OTHER', tz: 'UTC', country: country || '', source: 'none' };
}
