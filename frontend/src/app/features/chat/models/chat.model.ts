export interface ChatUser {
  id: string;
  username: string;
  avatarUrl: string | null;
}

export interface ChatProductSummary {
  id: string;
  title: string;
  slug: string;
  status: string;
  brand: string;
  price: number;
  variantId: string | null;
  stock: number;
  image: string | null;
}

export interface ChatMessage {
  id: string;
  conversationId: string;
  senderId: string;
  type: 'TEXT' | 'OFFER' | 'SYSTEM' | string;
  content: string | null;
  offerAmount: number | null;
  offerStatus: 'PENDING' | 'ACCEPTED' | 'REJECTED' | 'COUNTERED' | null;
  isRead: boolean;
  createdAt: string;
  sender: ChatUser | null;
}

export interface ConversationSummary {
  id: string;
  productId: string;
  buyerId: string;
  sellerId: string;
  role: 'BUYER' | 'SELLER';
  agreedPrice: number | null;
  lastMessageAt: string;
  createdAt: string;
  unreadCount: number;
  otherUser: ChatUser | null;
  buyer: ChatUser | null;
  seller: ChatUser | null;
  product: ChatProductSummary | null;
  lastMessage: ChatMessage | null;
}

export interface OfferUpdatedEvent {
  conversationId: string;
  message: ChatMessage;
  agreedPrice: number | null;
  counterMessage?: ChatMessage;
}
