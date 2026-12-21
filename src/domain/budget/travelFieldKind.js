// Which dates the expense form asks for, from the category and sub-category names the person picked (by name, so it works with their own category list).
//   "stay"   hotel, resort, homestay...  → check-in and check-out
//   "travel" flight, train, bus, work travel; or the Travel category with no sub-category yet → travel dates
//   null     anything else (local transport, activities, shopping...)
const STAY = /\b(hotels?|resorts?|stays?|homestays?|lodging|hostels?|airbnb|guest\s?house)\b/i;
const TRAVEL = /\b(flights?|airlines?|trains?|rail|buses|bus|ferry|cruise|work travel)\b/i;
export function travelFieldKind({ catNames = [], subNames = [] } = {}) {
  const subs = subNames.filter(Boolean);
  if (subs.some(n => STAY.test(n))) return "stay";
  if (subs.some(n => TRAVEL.test(n))) return "travel";
  if (subs.length === 0 && catNames.some(n => /^travel$/i.test(String(n).trim()))) return "travel";
  return null;
}
