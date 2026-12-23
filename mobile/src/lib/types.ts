// Shapes returned by the website's /api/mobile endpoints (src/lib/mobile-api.ts there).

export type Me = {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  mode: "tourist" | "vendor";
  nextStep: "email" | "kyc" | null;
  vendor: { displayName: string; approved: boolean; status: string; providerType: string | null } | null;
  websiteUrl: string;
};

export type RequestState = "OPEN" | "EXPIRED" | "BOOKED" | "CLOSED";

export type RequestSummary = {
  id: string;
  kind: "SERVICE" | "TOUR";
  title: string;
  category: string;
  place: string;
  places: string[];
  services: string[];
  stayLevel: string | null;
  startDate: string;
  endDate: string;
  people: number;
  budget: number | null;
  budgetLabel: string | null;
  note: string;
  state: RequestState;
  stateLabel: string;
  expiresAt: string;
  createdAt: string;
};

export type OfferStatus = "ACTIVE" | "ACCEPTED" | "DECLINED" | "WITHDRAWN";

export type TouristList = { mode: "tourist"; requests: (RequestSummary & { offerCount: number })[] };
export type VendorList = {
  mode: "vendor";
  canSeeRequests: boolean;
  approved: boolean;
  open: RequestSummary[];
  offered: (RequestSummary & { myOffer: { price: number; priceLabel: string; status: OfferStatus; statusLabel: string } })[];
};

export type Question = { id: string; question: string; answer: string | null; canAnswer?: boolean; mine?: boolean };

export type TouristOffer = {
  id: string;
  vendorId: string;
  canMessage: boolean;
  vendorName: string;
  level: string;
  rating: number | null;
  reviewCount: number;
  respondsIn: string | null;
  listingTitle: string | null;
  price: number;
  priceLabel: string;
  note: string;
  itinerary: string | null;
  itineraryPdf: ItineraryPdf | null;
  status: OfferStatus;
  statusLabel: string;
  canAccept: boolean;
};

// The booking made from the chosen offer, and what each side can do to finish the trip.
export type TripBooking = {
  id: string;
  status: "REQUESTED" | "CONFIRMED" | "COMPLETED" | "CANCELLED" | "DISPUTED";
  statusLabel: string;
  doneByVendor: boolean;
  autoCompleteOn: string | null;
  canConfirm: boolean;
  canMarkDone: boolean;
  reviewed: boolean;
  // Reporting a problem after the vendor marked the trip done.
  canReport: boolean;
  inDispute: boolean;
  resolutionNote: string | null;
};

export type TouristView = {
  as: "tourist";
  request: RequestSummary;
  contactPhone: string;
  typical: string | null;
  booking: TripBooking | null;
  canClose: boolean;
  offers: TouristOffer[];
  questions: Question[];
};

export type VendorView = {
  as: "vendor";
  request: RequestSummary;
  typical: string | null;
  booking: TripBooking | null;
  approved: boolean;
  listings: { id: string; title: string }[];
  canOffer: boolean;
  canAsk: boolean;
  canMessage: boolean;
  questionsLeft: number;
  offersLeftToday: number | null;
  dailyOfferLimit: number | null;
  offerBlocked: string | null;
  needsItinerary: boolean;
  myOffer: {
    id: string;
    price: number;
    priceLabel: string;
    note: string;
    itinerary: string | null;
    itineraryPdf: ItineraryPdf | null;
    listingId: string | null;
    status: OfferStatus;
    statusLabel: string;
    canWithdraw: boolean;
  } | null;
  questions: Question[];
};

export type Options = {
  categories: { id: string; key: string; name: string }[];
  cities: { id: string; name: string; region: string | null }[];
  tourServices: { key: string; name: string }[];
  stayLevels: { key: string; name: string }[];
  limits: {
    maxOpen: number;
    maxPerDay: number;
    maxPeople: number;
    maxPlaces: number;
    maxTourDays: number;
    noteMin: number;
    noteMax: number;
  };
  openRequests: number;
  // Why the tourist cannot post right now, or null.
  blocked: string | null;
  today: string;
  phone: string;
};

export type ChatListItem = {
  id: string;
  title: string;
  subtitle: string;
  other: string;
  preview: string;
  lastMessageAt: string;
  unread: number;
};

export type ChatList = { unread: number; chats: ChatListItem[] };

export type ChatMessage = {
  id: string;
  mine: boolean;
  body: string;
  attachments: { name: string; type: string }[];
  createdAt: string;
};

export type ChatAbout = {
  requestId: string;
  title: string;
  dates: string;
  people: number;
  budget: string | null;
  offer: { price: string; status: string; code: OfferStatus } | null;
};

export type ChatView = {
  chat: {
    id: string;
    other: string;
    title: string;
    subtitle: string;
    open: boolean;
    contactAllowed: boolean;
    maxLength: number;
    about: ChatAbout | null;
  };
  messages: ChatMessage[];
};

// A vendor's PDF day-by-day plan. The url is a signed path on the website, valid for an hour.
export type ItineraryPdf = { name: string; url: string };
