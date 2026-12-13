// Spending categories offered as quick picks when logging purchases and creating
// budgets. Budgets only track spending whose category matches (case-insensitive),
// so both screens share this single list; users can always type their own.
export const DEFAULT_CATEGORIES = [
  "Food",
  "Education",
  "Transport",
  "Shopping",
  "Entertainment",
  "Subscriptions",
];

// Every category the statement importer can assign, plus a catch-all, so a wrong
// guess can always be corrected from the Transactions screen.
export const ALL_CATEGORIES = [
  ...DEFAULT_CATEGORIES,
  "Bills & Utilities",
  "Health",
  "Rent",
  "Other",
];
