const TAX_RATE = 0.05;

export function calculateCoursePricing(coursePrice) {
  const price = Number(coursePrice) || 0;
  const tax = Math.round(price * TAX_RATE * 100) / 100;
  const total = Math.round((price + price * TAX_RATE) * 100) / 100;
  const firstPayment = Math.round((total / 2) * 100) / 100;
  const secondPayment = Math.round((total - firstPayment) * 100) / 100;

  return { price, tax, total, firstPayment, secondPayment };
}
