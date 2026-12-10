// English UI switch. Off in production until every screen is translated and checked (BOOKLY_EN_READY=1 turns it on).
// While off, the English option in settings stays locked and everyone gets the Arabic bundle.
export const EN_READY = process.env.BOOKLY_EN_READY === '1';
