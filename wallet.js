export const DENOMINATIONS = [100, 50, 20, 5, 1];
export const TWENTIES = [20, 20, 20, 20, 20];
export const total = bills => bills.reduce((sum, value) => sum + value, 0);
const descending = (a, b) => b - a;

function makeBills(amount) {
  const bills = [];
  for (const value of DENOMINATIONS) {
    // Use twenties for $60 and $80, including Pink's four-note paycheck.
    if (value === 50 && amount >= 60 && amount % 20 < 10) continue;
    const count = Math.floor(amount / value);
    bills.push(...Array(count).fill(value));
    amount %= value;
  }
  return bills;
}

// Saves from before the wallet update contain only a balance.
export function walletFor({ bills, balance }) {
  if (Array.isArray(bills) && bills.every(n => DENOMINATIONS.includes(n)) && total(bills) === balance) {
    return [...bills].sort(descending);
  }
  return makeBills(balance);
}

// First minimize change, then the number of notes handed over. Each note
// can be used once, and a minimal payment never exceeds the price by $100.
function tender(bills, price) {
  const choices = Array(price + 100);
  choices[0] = [];
  for (const note of bills) {
    for (let sum = choices.length - 1; sum >= note; sum--) {
      const prior = choices[sum - note];
      if (prior && (!choices[sum] || prior.length + 1 < choices[sum].length)) {
        choices[sum] = [...prior, note];
      }
    }
  }
  return choices.slice(price).find(Boolean);
}

export function transact(player, amount) {
  const bills = walletFor(player);
  const price = Math.min(player.balance, Math.max(0, -amount));
  let paid = price ? tender(bills, price) : [];
  const excess = total(paid) - price;
  // Break a hundred when that saves at least one twenty in change.
  // Returning a single fifty is simpler than exchanging it first.
  const split = paid.includes(100) && excess >= 20 && excess !== 50;
  if (split) {
    bills.splice(bills.indexOf(100), 1, ...TWENTIES);
    bills.sort(descending);
    paid = tender(bills, price);
  }
  for (const note of paid) bills.splice(bills.indexOf(note), 1);
  const received = makeBills(amount > 0 ? amount : total(paid) - price);
  return { bills: [...bills, ...received].sort(descending), cash: { split, paid, received } };
}
