import { IOrder } from '../models/Order';

export const formatWhatsAppPhone = (phone: string): string => {
  const digits = phone.replace(/\D/g, '');
  if (digits.startsWith('91') && digits.length === 12) return digits;
  if (digits.length === 10) return `91${digits}`;
  return digits;
};

export const buildOrderWhatsAppMessage = (order: IOrder): string => {
  const fullAddress = [
    order.customer.addressLine,
    order.customer.villageOrCity,
    order.customer.district,
    order.customer.state,
    `PIN: ${order.customer.pinCode}`,
  ]
    .filter(Boolean)
    .join(', ');

  const itemLines = order.items
    .map((item, idx) => {
      const customText =
        item.selectedCustomizations && item.selectedCustomizations.length > 0
          ? item.selectedCustomizations
              .map((c) => `${c.label}: ${c.selectedValues.join(', ')}`)
              .join(' | ')
          : item.isCustomRequest && item.customRequestDetails
          ? `Custom Recipe (${item.customRequestDetails.foodType}, Spice: ${item.customRequestDetails.spiceLevel}, Ingredients: ${item.customRequestDetails.preferredIngredients})`
          : 'Standard';

      const priceLabel = item.priceRequiresConfirmation
        ? 'Requires confirmation'
        : `₹${item.lineTotal}`;

      return `${idx + 1}. ${item.productName}${item.isCustomRequest ? ' (Custom Request)' : ''}
   Pack Size: ${item.packSizeLabel}
   Quantity: ${item.quantity}
   Customizations: ${customText}
   Item Total: ${priceLabel}`;
    })
    .join('\n\n');

  const notes = order.customer.deliveryInstructions?.trim() || 'None';
  const unconfirmedNote = order.hasUnconfirmedItems
    ? '\nNote: Custom pickle request items require price confirmation.'
    : '';

  return `NEW ORDER - SRI ARSHITH ANDHRA PICKLES

Order Number: ${order.orderNumber}

Customer Name: ${order.customer.fullName}
Mobile: ${order.customer.mobile}
Delivery Address: ${fullAddress}

ORDER ITEMS:
${itemLines}

Subtotal: ₹${order.subtotal}
Delivery: ₹${order.deliveryCharge}
Grand Total: ₹${order.grandTotal}${unconfirmedNote}

Customer Instructions: ${notes}

Please confirm this order.`;
};

export const buildOrderWhatsAppUrl = (storeWhatsapp: string, order: IOrder): string => {
  const target = formatWhatsAppPhone(storeWhatsapp || '8884479045');
  const message = buildOrderWhatsAppMessage(order);
  return `https://wa.me/${target}?text=${encodeURIComponent(message)}`;
};

export const buildAdminCustomerWhatsAppUrl = (
  customerMobile: string,
  order?: IOrder,
  includeStatusUpdate = false
): string => {
  const target = formatWhatsAppPhone(customerMobile);
  if (!order) {
    return `https://wa.me/${target}`;
  }
  const msg = includeStatusUpdate
    ? `Hello ${order.customer.fullName}, this is an update from Sri Arshith Andhra Pickles regarding your order ${order.orderNumber}.\n\nCurrent Status: ${order.status}\nGrand Total: ₹${order.grandTotal}\n\nThank you for ordering with us!`
    : `Hello ${order.customer.fullName}, reaching out from Sri Arshith Andhra Pickles regarding your order ${order.orderNumber}.`;
  return `https://wa.me/${target}?text=${encodeURIComponent(msg)}`;
};
