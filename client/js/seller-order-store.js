// Fictional UI fixtures only. Order details are built from the shared mock orders list.
import { faculty } from "./seller-data.js";
import { BOOKS, findOrder } from "./seller-orders-data.js";

export const DEMO_TOKEN = "882104";
export const MAX_TOKEN_ATTEMPTS = 5;
const WALLET_ID = "FW-ENG-BRIGGS-02";

export function getOrder(id) {
  const order = findOrder(id);
  if (!order) return null;
  const book = BOOKS[order.book];
  return {
    id: order.id,
    session: "2024/2025 (Harmattan)",
    placed: `${order.dateLabel}, ${order.time} WAT`,
    settlementTarget: faculty.name,
    walletId: WALLET_ID,
    amount: order.amount,
    step: order.step,
    payment: order.payment,
    token: order.token,
    times: { ...order.times },
    buyer: {
      matric: order.buyer.matric,
      name: order.buyer.name,
      department: order.buyer.dept,
      level: `${order.buyer.level} Level`,
      channel: "Campus Internal Relay / SMS Alert",
    },
    book: {
      course: book.course,
      department: book.department,
      level: book.level,
      title: book.title,
      condition: book.condition,
      format: book.format,
      isbn: book.isbn,
      annotations: book.annotations,
      quantity: order.qty,
      price: book.price,
      cover: book.cover,
      badge: book.badge,
    },
    custody: {
      location: order.hub,
      locker: order.locker || "Unassigned locker",
      attendant: order.attendant || "Pending assignment",
      attendantRole: "Faculty Student Liaison",
      assigned: Boolean(order.locker),
    },
  };
}