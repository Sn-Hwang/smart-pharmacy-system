export { currentOrders, createOrder, confirmOrder, watchOrders } from './care-client.js';

export function invoiceData(order) {
  const pharmacy = order.pharmacy || { name: 'Nhà thuốc', address: '' };
  const fulfillment = order.fulfillment === 'delivery' ? 'delivery' : 'pickup';
  const items = Array.isArray(order.items) ? order.items : [order];
  return {
    ...order, pharmacy, customer: order.customer || 'Khách lẻ', fulfillment,
    address: fulfillment === 'delivery' ? order.address : pharmacy.address,
    status: 'Đã xác nhận', paymentStatus: 'Chưa thanh toán', paymentInstruction: '',
    items: items.map(item => ({
      name: item.product, quantity: item.quantity, price: item.unitPrice,
      total: item.quantity * item.unitPrice + (item.vat || 0), vatRate: item.vatRate, vat: item.vat,
    })),
    subtotal: order.subtotal ?? order.total, vat: order.vat, shipping: 0,
  };
}
