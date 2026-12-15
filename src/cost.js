export const currencies = ['EUR','USD','GBP','CHF','CAD','MAD','DZD','TND','XOF','XAF','AUD','JPY','CNY','INR','BRL','MXN','ZAR','AED','SAR'];
export function decimal(value, optional = false) {
  if (typeof value !== 'number' && typeof value !== 'string') return null;
  const text = String(value).trim();
  if (!text) return optional ? 0 : null;
  if (!/^\d+(?:[.,]\d+)?$/.test(text)) return null;
  const number = Number(text.replace(',', '.'));
  return Number.isFinite(number) && number >= 0 ? number : null;
}
export function calculateCost(route, settings) {
  if (!route || !Number.isFinite(route.km) || route.km <= 0 ||
      !Number.isFinite(route.seconds) || route.seconds < 0 ||
      !settings || !['fuel','electric'].includes(settings.energy) ||
      !currencies.includes(settings.currency) || typeof settings.returnTrip !== 'boolean') return null;
  const consumption = decimal(settings.consumption), price = decimal(settings.price);
  const tolls = decimal(settings.tolls, true), fees = decimal(settings.fees, true);
  if ([consumption, price, tolls, fees].includes(null)) return null;
  const multiplier = settings.returnTrip ? 2 : 1;
  const km = route.km * multiplier;
  const seconds = route.seconds * multiplier;
  const quantity = km / 100 * consumption;
  const energyCost = quantity * price;
  // Tolls and other fees are entered for the whole budget, including any return.
  const total = energyCost + tolls + fees;
  const perKm = total / km;
  if (![km,seconds,quantity,energyCost,total,perKm].every(Number.isFinite) || total > Number.MAX_SAFE_INTEGER) return null;
  return {km,seconds,quantity,energyCost,tolls,fees,total,perKm,multiplier};
}
export function recurringCostSettings(value) {
  if (!value || !['fuel','electric'].includes(value.energy) || !currencies.includes(value.currency) ||
      decimal(value.consumption) === null || decimal(value.price) === null) return null;
  return {energy:value.energy,currency:value.currency,consumption:String(value.consumption),price:String(value.price)};
}
