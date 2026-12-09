/* Cầu nối gửi thông báo mua hàng, đăng nhập và đơn hàng ship sang Web Chủ (d:\webchu) */
'use strict';

(function () {
  const CHANNEL_NAME = 'bim_sua_orders';
  const INCOMING_EVENT_KEY = 'bim_sua_incoming_event';

  function inferCategory(name) {
    const s = String(name || '').toLowerCase();
    if (s.includes('bỉm') || s.includes('tã')) return 'Bỉm';
    if (s.includes('sữa')) return 'Sữa';
    if (s.includes('giấy') || s.includes('khăn')) return 'Giấy & Khăn ướt';
    if (s.includes('combo')) return 'Combo';
    return 'Khác';
  }

  function formatOrderPayload(order, eventType = 'order') {
    const customer = order?.customer || {};
    const address = [customer.address, customer.ward, customer.province].filter(Boolean).join(', ');
    return {
      id: order?.id || ('ORD-' + Date.now()),
      orderId: order?.id || '',
      eventType,
      createdAt: order?.createdAt || new Date().toISOString(),
      customerName: customer.name || 'Khách đặt hàng',
      phone: customer.phone || '',
      email: customer.email || '',
      address: address || 'Chưa cung cấp địa chỉ',
      delivery: order?.delivery || 'standard',
      deliveryType: order?.delivery === 'express'
        ? 'Giao hàng ưu tiên (Ship nhanh)'
        : 'Giao hàng tiêu chuẩn (Ship)',
      isShippingOrder: true,
      payment: order?.payment || 'cod',
      total: Number(order?.total) || 0,
      note: order?.note || '',
      fulfilment: order?.fulfilment || 'new',
      courier: order?.courier || '',
      tracking: order?.tracking || '',
      items: Array.isArray(order?.items)
        ? order.items.map((item) => ({
            category: inferCategory(item.name),
            name: item.name,
            quantity: Number(item.qty ?? item.quantity ?? 1) || 1,
            unitPrice: Number(item.price ?? item.unitPrice ?? 0) || 0
          }))
        : []
    };
  }

  function dispatchToWebChu(eventType, payload) {
    const message = {
      type: 'WEBCHU_EVENT',
      eventType,
      payload: {
        ...payload,
        eventType,
        createdAt: payload?.createdAt || new Date().toISOString()
      }
    };

    try {
      if (typeof BroadcastChannel === 'function') {
        const channel = new BroadcastChannel(CHANNEL_NAME);
        channel.postMessage(message);
        channel.close();
      }
    } catch {
      // Ignore BroadcastChannel errors
    }

    try {
      localStorage.setItem(
        INCOMING_EVENT_KEY,
        JSON.stringify({ timestamp: Date.now(), ...message })
      );
    } catch {
      // Ignore storage errors
    }

    try {
      if (window.opener && !window.opener.closed) {
        window.opener.postMessage(message, '*');
      }
    } catch {
      // Ignore cross-origin postMessage restrictions
    }
  }

  window.webchuBridge = {
    notifyLogin(user, isRegister = false) {
      if (!user) return;
      const eventType = isRegister ? 'register' : 'login';
      dispatchToWebChu(eventType, {
        id: 'AUTH-' + Date.now() + '-' + Math.random().toString(36).slice(2, 7),
        customerName: user.name || 'Khách hàng',
        email: user.email || '',
        role: user.role || 'customer'
      });
    },
    notifyOrder(order) {
      if (!order) return;
      dispatchToWebChu('order', formatOrderPayload(order, 'order'));
    },
    notifyShippingUpdate(order) {
      if (!order) return;
      const eventType = order.fulfilment === 'shipped' ? 'shipping' : 'order_status';
      const payload = formatOrderPayload(order, eventType);
      payload.id = 'SHIP-' + order.id + '-v' + (order.version || Date.now());
      dispatchToWebChu(eventType, payload);
    }
  };
})();
