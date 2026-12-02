export type Producer = {
  id: string;
  name: string;
  email: string;
  phone: string;
  password: string;
  role: "producer";
  status?: "pending" | "active" | "suspended";
  ownerName?: string;
  city?: string;
  country?: string;
  rccm?: string;
  identityFileName?: string;
  rccmFileName?: string;
  reviewNote?: string;
};

export type SuperAdmin = {
  id: string;
  name: string;
  email: string;
  phone: string;
  password: string;
  role: "superadmin";
};

export type PaymentProvider = {
  id: "orange" | "airtel" | "mpesa" | "card";
  name: string;
  enabled: boolean;
  publicKey: string;
  secretKey: string;
  webhookUrl: string;
  checkoutUrl?: string;
  currency?: "USD" | "CDF";
};

export type KinliveEvent = {
  id: string;
  title: string;
  place: string;
  date: string;
  time: string;
  price: string;
  category: string;
  image: string;
  producerId: string;
  status: "pending" | "published";
  description: string;
  liveStatus?: "offline" | "live" | "ended";
  eventDate?: string;
};

export type TicketSale = {
  id: string;
  code: string;
  eventId: string;
  eventTitle: string;
  ticketType: string;
  customerName: string;
  phone: string;
  email: string;
  amount: number;
  currency: "USD" | "CDF";
  paymentMethod: "Orange Money" | "Airtel Money" | "M-Pesa" | "Visa/Mastercard";
  status: "paid" | "pending" | "cancelled";
  createdAt: string;
  producerId: string;
  quantity?: number;
  quantityRemaining?: number;
};

export const eventSeed: KinliveEvent[] = [];

export function getProducerSession(): Producer | null {
  if (typeof window === "undefined") return null;
  const value = window.localStorage.getItem("kinlive_session");
  return value ? JSON.parse(value) : null;
}

export function getEvents(): KinliveEvent[] {
  if (typeof window === "undefined") return eventSeed;
  const value = window.localStorage.getItem("kinlive_events");
  return value ? JSON.parse(value) : eventSeed;
}

export function saveEvents(events: KinliveEvent[]) {
  window.localStorage.setItem("kinlive_events", JSON.stringify(events));
}

export function getProducers(): Producer[] {
  if (typeof window === "undefined") return [];
  const value = window.localStorage.getItem("kinlive_producers");
  return value ? JSON.parse(value) : [];
}

export function saveProducer(producer: Producer) {
  const producers = getProducers();
  producers.push(producer);
  window.localStorage.setItem("kinlive_producers", JSON.stringify(producers));
  window.localStorage.setItem("kinlive_session", JSON.stringify(producer));
}

export function getTicketSales(): TicketSale[] {
  if (typeof window === "undefined") return [];
  const value = window.localStorage.getItem("kinlive_ticket_sales");
  return value ? JSON.parse(value) : [];
}

export function saveTicketSales(sales: TicketSale[]) {
  window.localStorage.setItem("kinlive_ticket_sales", JSON.stringify(sales));
}

export function getCategories(): string[] {
  if (typeof window === "undefined") return ["Concert", "Festival", "Conférence", "Match", "Culte", "Comédie"];
  const value = window.localStorage.getItem("kinlive_categories");
  return value ? JSON.parse(value) : ["Concert", "Festival", "Conférence", "Match", "Culte", "Comédie"];
}

export function saveCategories(categories: string[]) {
  window.localStorage.setItem("kinlive_categories", JSON.stringify(categories));
}

export function updateProducerStatus(producerId: string, status: "pending" | "active" | "suspended", reviewNote = "") {
  const producers = getProducers().map((producer) => producer.id === producerId ? { ...producer, status, reviewNote } : producer);
  window.localStorage.setItem("kinlive_producers", JSON.stringify(producers));
}

export function deleteProducer(producerId: string) {
  window.localStorage.setItem("kinlive_producers", JSON.stringify(getProducers().filter((producer) => producer.id !== producerId)));
}

export function getPaymentProviders(): PaymentProvider[] {
  if (typeof window === "undefined") return [];
  const value = window.localStorage.getItem("kinlive_payment_providers");
  return value ? JSON.parse(value) : [];
}

export function savePaymentProviders(providers: PaymentProvider[]) {
  window.localStorage.setItem("kinlive_payment_providers", JSON.stringify(providers));
}
