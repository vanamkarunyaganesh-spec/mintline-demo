"use strict";
// Amounts are in paise. Account numbers always remain strings.
const Ledger = (() => {
  const limit = 99999999999999;
  function parse(value) {
    const s = String(value).trim();
    if (!/^\d{1,12}(\.\d{1,2})?$/.test(s)) throw Error("Enter a valid amount with up to two decimal places.");
    const [whole, fraction = ""] = s.split(".");
    const amount = Number(whole) * 100 + Number(fraction.padEnd(2, "0"));
    if (!amount) throw Error("Enter an amount greater than zero.");
    return amount;
  }
  function checkDate(value) {
    const parts = /^(\d\d)\/(\d\d)\/(\d{4})$/.exec(value);
    if (!parts) return false;
    const [,day,month,year] = parts.map(Number);
    const d = new Date(year, month - 1, day);
    return year >= 1900 && d <= new Date() && d.getFullYear() === year &&
      d.getMonth() === month - 1 && d.getDate() === day;
  }
  function digits(n) {
    const values = crypto.getRandomValues(new Uint32Array(n));
    return Array.from(values, x => String(x % 10)).join("");
  }
  async function verifier(number, pin) {
    const bytes = s => new TextEncoder().encode(s);
    const key = await crypto.subtle.importKey("raw", bytes(pin), "PBKDF2", false, ["deriveBits"]);
    const data = await crypto.subtle.deriveBits({
      name:"PBKDF2", salt:bytes("mintline/" + number), iterations:160000, hash:"SHA-256"
    }, key, 256);
    return Array.from(new Uint8Array(data), b => b.toString(16).padStart(2,"0")).join("");
  }
  function post(db, a, amount, time = Date.now()) {
    if (!Number.isSafeInteger(amount) || !amount) throw Error("Invalid amount.");
    if (a.balance + amount < 0) throw Error("Insufficient balance. Try a smaller amount.");
    if (a.balance + amount > limit) throw Error("This deposit exceeds the balance limit.");
    if (!a.entries.length && amount < 200000) throw Error("The minimum opening deposit is ₹2,000.");
    a.balance += amount;
    a.entries.unshift({id:db.next++, time, amount, balance:a.balance});
  }
  async function sample() {
    const number = "5200138042718492";
    const a = {name:"Aarav Sharma", number, type:"Savings", address:"12 Sample Lane, Hyderabad",
      phone:"0000000000", email:"aarav@example.com", dob:"14/06/2001", sample:true,
      hash:await verifier(number, "1234"), balance:0, entries:[]};
    const db = {next:104825601, accounts:[a]};
    const now = Date.now();
    [20000, 12000, -2500, 10000, -1750, 5000].forEach((n,i) =>
      post(db, a, n*100, now - [30,16,9,5,2,0][i]*86400000));
    return db;
  }
  return {parse, checkDate, digits, verifier, post, sample};
})();
if (typeof module !== "undefined") module.exports = Ledger;
