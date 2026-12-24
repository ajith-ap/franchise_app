// 1234567.5 -> ₹ 12,34,567.50 (paise only when there are any)
export const formatMoney = (value?: number | null) => {
  const paise = Math.round((value ?? 0) * 100);
  const sign = paise < 0 ? '-' : '';
  const rupees = String(Math.floor(Math.abs(paise) / 100));
  const rest = Math.abs(paise) % 100;

  const last3 = rupees.slice(-3);
  const others = rupees.slice(0, -3).replace(/\B(?=(\d{2})+$)/g, ',');
  const whole = others ? `${others},${last3}` : last3;

  return `${sign}₹ ${whole}${rest ? `.${String(rest).padStart(2, '0')}` : ''}`;
};
