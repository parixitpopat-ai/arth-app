// A bill's name shortened for a crowded list: "July Building Electricity Bill" becomes "Building Electricity".
// Display only; the stored name is never changed. A name that would be left empty is kept whole.
const MONTHS = "January|February|March|April|May|June|July|August|September|October|November|December|Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec";
const MONTH_YEAR = new RegExp(`\\b(${MONTHS})\\b\\.?(\\s+\\d{4})?`, "gi");
const TRAILING = /\s+(bills?|statements?)\s*$/i;
const EDGE_JOINERS = /^[\s\-–—·|,:]+|[\s\-–—·|,:]+$/g;

export function shortBillName(name) {
  const full = String(name == null ? "" : name).trim();
  if (!full) return "";
  const short = full.replace(MONTH_YEAR, " ").replace(/\s+/g, " ").replace(EDGE_JOINERS, "").replace(TRAILING, "").replace(EDGE_JOINERS, "").trim();
  return short || full;
}
