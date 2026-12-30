/**
 * StudioFlow UI & Logic Patches
 * 1) Hide "مين استلم من العميل؟" block
 * 2) WhatsApp shortcut message builder
 * 3) Exclude "transfer" (تحويل) from cash drawer / daily revenue total
 */

// 1) إخفاء بلوك "مين استلم من العميل؟"
function hideReceivedByBlock() {
  document.querySelectorAll('label, div, span, p, button').forEach((el) => {
    const txt = (el.textContent || '').trim();
    if (txt === 'مين استلم من العميل؟') {
      const container = el.closest('section, fieldset, .form-group, .field') || el.parentElement;
      if (container) container.style.display = 'none';
    }
  });
}

// 2) توليد رابط واتساب بالاختصار وبيانات الطلب
function buildWhatsAppUrl(phone, template, order) {
  let digits = String(phone || '').replace(/\D+/g, '');
  if (digits.startsWith('00')) digits = digits.slice(2);
  if (digits.startsWith('0')) digits = '20' + digits.slice(1);

  const total = Number(order.totalPrice || 0);
  const paid = Number(order.paidAmount || 0);
  const remaining = Math.max(0, total - paid);
  const readyText =
    order.status === 'ready' || order.status === 'delivered'
      ? 'جاهز للاستلام'
      : 'قيد التجهيز';

  const message = String(template || '')
    .replaceAll('{name}', order.clientName || '')
    .replaceAll('{phone}', phone || '')
    .replaceAll('{total}', String(total))
    .replaceAll('{paid}', String(paid))
    .replaceAll('{remaining}', String(remaining))
    .replaceAll('{ready}', readyText);

  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}

// 3) حساب إجمالي الخزينة / الدرج مع استبعاد التحويلات
function calcCashDrawerTotal(ordersOrPayments) {
  return (ordersOrPayments || []).reduce((sum, item) => {
    const method = item.paymentMethod || 'cash';
    if (method === 'transfer') return sum;
    return sum + Number(item.amount ?? item.paidAmount ?? 0);
  }, 0);
}

// تشغيل إخفاء الحقل تلقائياً عند تغيّر الـ DOM
if (typeof window !== 'undefined') {
  window.StudioFlowPatches = {
    hideReceivedByBlock,
    buildWhatsAppUrl,
    calcCashDrawerTotal,
  };
  document.addEventListener('DOMContentLoaded', hideReceivedByBlock);
}
