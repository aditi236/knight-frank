export type Currency = 'USD' | 'EUR' | 'GBP' | 'AED';

export interface Property {
  id: string;
  name: string;
  city: string;
  country: string;
  region: string;
  assetClass: string;
  propertyType: string;
  currency: string;
  askingPrice: number;
  previousPrice?: number;
  netIncome: number;
  netYieldPct: number;
  sizeSqm: number | null;
  tenure: string;
  summary: string;
  highlight: string;
  watchPoint: string;
  extra: { occupancyPct: number | null; averageLeaseYears: number | null; largestTenantPct: number | null };
  confidential: boolean;
  status: string; // live | draft | archived
  lat: number;
  lng: number;
  images: string[]; // Unsplash photo ids, or data: URLs for photos uploaded in the admin view
  actingFor: string;
  figuresFrom: string;
  figuresDate: string;
  addedOn: string;
  imFile?: string;
}

export interface Criteria {
  regions: string[];
  countries?: Record<string, string[]>; // preferred countries inside a region; none means any
  assetClasses: string[];
  minPriceUsd: number;
  maxPriceUsd: number;
  minYieldPct: number;
  freeholdOnly: boolean;
  strategy: string;
}

export interface Holding {
  name: string;
  city: string;
  region: string;
  assetClass: string;
  paidUsd: number;
  valueUsd: number;
  incomeUsd: number;
  leaseExpiry: string;
  /** Illustrative photo. */
  image: string;
}

export interface Client {
  id: string;
  contact: string;
  email: string;
  organisation: string;
  type: string;
  colour: string;
  initials: string;
  team: { name: string; role: string }[];
  adviser: string;
  caresAbout: string[];
  criteria: Criteria;
  portfolio: Holding[];
}

export type Section = 'recommended' | 'criteria' | 'portfolio' | 'documents' | 'activity';

export interface Update {
  id: string;
  clientId: string;
  label: string;
  title: string;
  body: string;
  button: string;
  href: string;
  section: Section;
  at: string;
  propertyId?: string;
  read?: boolean;
}

export interface Doc { id: string; clientId: string; name: string; kind: string; status: string; at: string; propertyId?: string }
export interface Pick { clientId: string; propertyId: string; note: string; at: string }
export interface Enquiry { id: string; clientId: string; propertyId?: string; topic: string; message: string; at: string; reply?: string; repliedAt?: string }
export interface Access { id: string; clientId: string; propertyId: string; at: string; status: 'requested' | 'approved' }
/** query holds the filters in page-address form */
export interface Search { text: string; query: string; at: string }
/** What an agent actually did. Entries are only added by the action itself. */
export interface LogEntry { id: string; at: string; agent: string; text: string }
/** One detail the WhatsApp agent picked out. `words` is the exact part of the message it came from. */
export interface WaDetail { id: string; kind: 'Criteria' | 'Budget' | 'Timing' | 'Decision' | 'Preference' | 'Documents' | 'Contact'; text: string; words: string; patch?: Partial<Criteria>; decided?: 'used' | 'note'; removed?: boolean }
/** An adviser's message to the WhatsApp agent. Staff only: clients never see it. */
export interface WaMessage { id: string; clientId?: string; text: string; details: WaDetail[]; at: string; added: boolean }
