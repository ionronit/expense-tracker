"use strict";

const CATEGORIES = [
  { name: "Food", color: "#c9741a" },
  { name: "Transport", color: "#2f6fb0" },
  { name: "Housing", color: "#7b4f2c" },
  { name: "Bills", color: "#b0413e" },
  { name: "Health", color: "#23806a" },
  { name: "Shopping", color: "#b84a86" },
  { name: "Fun", color: "#a88a0d" },
  { name: "Other", color: "#5f6f75" },
];
// All have 2 decimals, so amounts display exactly as typed.
const CURRENCIES = ["USD", "EUR", "GBP", "PHP", "AUD", "CAD", "INR", "SGD"];
const EXPENSES_KEY = "expenseTracker.expenses";
const CURRENCY_KEY = "expenseTracker.currency";

const $ = (id) => document.getElementById(id);
const form = $("expense-form");
const fields = {
  amount: $("amount"),
  description: $("description"),
  category: $("category"),
  date: $("date"),
};

let expenses = loadExpenses();
let currency = loadCurrency();
let formatter = makeFormatter();
let editingId = null;
let statusTimer;

/* ---------- Storage ---------- */

function readStorage(key) {
  try { return localStorage.getItem(key); } catch { return null; }
}

function writeStorage(key, value) {
  try { localStorage.setItem(key, value); return true; } catch { return false; }
}

function isRealDate(text) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text);
  if (!match) return false;
  const [, y, m, d] = match.map(Number);
  const date = new Date(y, m - 1, d);
  return date.getFullYear() === y && date.getMonth() === m - 1 && date.getDate() === d;
}

function isValidExpense(e) {
  return e && typeof e.id === "string"
    && Number.isFinite(e.amount) && e.amount > 0
    && typeof e.description === "string" && e.description.length > 0
    && CATEGORIES.some((c) => c.name === e.category)
    && typeof e.date === "string" && isRealDate(e.date)
    && Number.isFinite(e.createdAt);
}

function loadExpenses() {
  try {
    const data = JSON.parse(readStorage(EXPENSES_KEY) || "[]");
    // Corrupted or hand-edited entries are dropped instead of breaking the page.
    return Array.isArray(data) ? data.filter(isValidExpense) : [];
  } catch {
    return [];
  }
}

function loadCurrency() {
  const saved = readStorage(CURRENCY_KEY);
  return CURRENCIES.includes(saved) ? saved : "USD";
}

function persist() {
  const expensesSaved = writeStorage(EXPENSES_KEY, JSON.stringify(expenses));
  const currencySaved = writeStorage(CURRENCY_KEY, currency);
  return expensesSaved && currencySaved;
}

/* ---------- Formatting and math ---------- */

function makeFormatter() {
  return new Intl.NumberFormat(undefined, { style: "currency", currency });
}

const toCents = (amount) => Math.round(amount * 100);
const money = (cents) => formatter.format(cents / 100);

function formatDate(text) {
  const [y, m, d] = text.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(undefined, {
    year: "numeric", month: "short", day: "numeric",
  });
}

function todayISO() {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function sortedExpenses() {
  // Newest date first; expenses added later win ties on the same date.
  return [...expenses].sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt);
}

function totalsByCategory() {
  const totals = new Map();
  for (const e of expenses) {
    totals.set(e.category, (totals.get(e.category) || 0) + toCents(e.amount));
  }
  return [...totals.entries()]
    .map(([name, cents]) => ({ name, cents, color: CATEGORIES.find((c) => c.name === name).color }))
    .sort((a, b) => b.cents - a.cents);
}

/* ---------- Small DOM helpers ---------- */

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function dot(color) {
  const node = el("span", "dot");
  node.style.setProperty("--c", color);
  return node;
}

function say(message, isError = false) {
  const status = $("status");
  status.textContent = message;
  status.classList.toggle("is-error", isError);
  status.classList.add("is-visible");
  clearTimeout(statusTimer);
  statusTimer = setTimeout(() => {
    status.classList.remove("is-visible");
    // Clear the text only after the fade-out, so screen readers hear the next message as new.
    statusTimer = setTimeout(() => { status.textContent = ""; }, 300);
  }, 6000);
}

/* ---------- Rendering ---------- */

function renderTotals() {
  const totalCents = expenses.reduce((sum, e) => sum + toCents(e.amount), 0);
  $("total").textContent = money(totalCents);
  $("total-count").textContent = expenses.length === 0
    ? "No expenses yet"
    : `${expenses.length} ${expenses.length === 1 ? "expense" : "expenses"}`;
  return totalCents;
}

function renderSummary(totalCents) {
  const rows = totalsByCategory();
  const bar = $("category-bar");
  const list = $("category-list");
  bar.replaceChildren();
  list.replaceChildren();
  $("summary-empty").hidden = rows.length > 0;
  bar.hidden = rows.length === 0;

  const spoken = [];
  for (const row of rows) {
    const percent = (row.cents / totalCents) * 100;
    spoken.push(`${row.name} ${Math.round(percent)}%`);

    const segment = el("span");
    segment.style.setProperty("--c", row.color);
    segment.style.width = `${percent}%`;
    bar.append(segment);

    const item = el("li", "category-row");
    const name = el("span", "category-name");
    name.append(dot(row.color), row.name);
    const amount = el("span", "category-amount", `${money(row.cents)} (${Math.round(percent)}%)`);
    const track = el("span", "category-track");
    const fill = el("span");
    fill.style.setProperty("--c", row.color);
    fill.style.width = `${percent}%`;
    track.append(fill);
    item.append(name, amount, track);
    list.append(item);
  }
  bar.setAttribute("aria-label", rows.length ? `Spending by category: ${spoken.join(", ")}` : "No spending yet");
}

function renderHistory() {
  const list = $("history-list");
  list.replaceChildren();
  $("history-empty").hidden = expenses.length > 0;

  for (const e of sortedExpenses()) {
    const item = el("li", "item");
    if (e.id === editingId) item.classList.add("is-editing");

    const main = el("div", "item-main");
    const meta = el("p", "item-meta");
    const chip = el("span", "chip");
    chip.append(dot(CATEGORIES.find((c) => c.name === e.category).color), e.category);
    const time = el("time", "", formatDate(e.date));
    time.dateTime = e.date;
    meta.append(chip, time);
    main.append(el("p", "item-desc", e.description), meta);

    const amount = el("p", "item-amount", money(toCents(e.amount)));

    const actions = el("div", "item-actions");
    const edit = el("button", "btn btn-quiet", "Edit");
    edit.type = "button";
    edit.append(el("span", "visually-hidden", ` ${e.description}`));
    edit.addEventListener("click", () => startEdit(e.id));
    const del = el("button", "btn btn-quiet is-danger", "Delete");
    del.type = "button";
    del.append(el("span", "visually-hidden", ` ${e.description}`));
    del.addEventListener("click", () => deleteExpense(e.id));
    actions.append(edit, del);

    item.append(main, amount, actions);
    list.append(item);
  }
}

function render() {
  $("amount-unit").textContent = `(${currency})`;
  renderSummary(renderTotals());
  renderHistory();
}

/* ---------- Form ---------- */

function validate(values) {
  const errors = {};
  const amount = Number(values.amount);
  if (!/^\d+(\.\d{1,2})?$/.test(values.amount) || amount < 0.01 || amount > 999999999.99) {
    errors.amount = "Enter an amount from 0.01 to 999,999,999.99, with up to 2 decimals.";
  }
  if (!values.description) errors.description = "Add a short description, like \"Lunch\".";
  if (!CATEGORIES.some((c) => c.name === values.category)) errors.category = "Choose a category.";
  if (!isRealDate(values.date)) errors.date = "Pick a valid date.";
  return errors;
}

function showErrors(errors) {
  for (const name of Object.keys(fields)) {
    const message = errors[name] || "";
    $(`${name}-error`).textContent = message;
    if (message) fields[name].setAttribute("aria-invalid", "true");
    else fields[name].removeAttribute("aria-invalid");
  }
}

function resetForm() {
  editingId = null;
  form.reset();
  fields.date.value = todayISO();
  showErrors({});
  $("form-heading").textContent = "Add expense";
  $("submit-btn").textContent = "Add expense";
  $("cancel-btn").hidden = true;
  $("form-panel").classList.remove("is-editing");
}

function startEdit(id) {
  const expense = expenses.find((e) => e.id === id);
  if (!expense) return;
  editingId = id;
  showErrors({});
  fields.amount.value = expense.amount.toFixed(2);
  fields.description.value = expense.description;
  fields.category.value = expense.category;
  fields.date.value = expense.date;
  $("form-heading").textContent = "Edit expense";
  $("submit-btn").textContent = "Save changes";
  $("cancel-btn").hidden = false;
  $("form-panel").classList.add("is-editing");
  renderHistory();
  fields.amount.focus();
  form.scrollIntoView({ block: "nearest" });
}

function deleteExpense(id) {
  const expense = expenses.find((e) => e.id === id);
  if (!expense) return;
  if (!confirm(`Delete "${expense.description}" (${money(toCents(expense.amount))})?`)) return;
  expenses = expenses.filter((e) => e.id !== id);
  if (editingId === id) resetForm();
  const saved = persist();
  render();
  $("history-heading").focus();
  say(saved ? "Expense deleted." : "Expense deleted, but this browser blocked storage, so the change won't survive a refresh.", !saved);
}

form.addEventListener("submit", (event) => {
  event.preventDefault();
  const values = {
    amount: fields.amount.value.trim(),
    description: fields.description.value.trim(),
    category: fields.category.value,
    date: fields.date.value,
  };
  const errors = validate(values);
  showErrors(errors);
  const firstInvalid = Object.keys(fields).find((name) => errors[name]);
  if (firstInvalid) {
    fields[firstInvalid].focus();
    return;
  }

  const amount = Number(values.amount);
  let message;
  if (editingId) {
    Object.assign(expenses.find((e) => e.id === editingId), {
      amount, description: values.description, category: values.category, date: values.date,
    });
    message = "Expense updated.";
  } else {
    expenses.push({
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      amount,
      description: values.description,
      category: values.category,
      date: values.date,
      createdAt: Date.now(),
    });
    message = "Expense added.";
  }

  const saved = persist();
  resetForm();
  render();
  fields.amount.focus();
  say(saved ? message : `${message} This browser blocked storage, so it won't survive a refresh.`, !saved);
});

$("cancel-btn").addEventListener("click", () => {
  resetForm();
  renderHistory();
  say("Edit cancelled.");
});

$("empty-add").addEventListener("click", () => fields.amount.focus());

$("currency").addEventListener("change", (event) => {
  currency = event.target.value;
  formatter = makeFormatter();
  const saved = persist();
  render();
  say(saved ? `Showing amounts in ${currency}. Amounts are not converted.` : `Showing amounts in ${currency}, but this browser blocked storage.`, !saved);
});

/* ---------- Start ---------- */

function fillSelect(select, options, placeholder) {
  if (placeholder) select.append(new Option(placeholder, ""));
  for (const value of options) select.append(new Option(value, value));
}

fillSelect($("currency"), CURRENCIES);
$("currency").value = currency;
fillSelect(fields.category, CATEGORIES.map((c) => c.name), "Choose a category");
resetForm();
render();
