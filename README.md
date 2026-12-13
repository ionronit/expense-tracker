[README.md](https://github.com/user-attachments/files/36284416/README.md)
# Expense Tracker

A responsive expense tracker built with HTML, CSS, and vanilla JavaScript. Log what you spend, see your total, and check which categories take the most money. Everything is saved in your browser, so your data is still there after a refresh.

**Live demo:** https://ionronit.github.io/expense-tracker/

<!-- Add a screenshot: save it as screenshot.png in this folder, then delete this line and the closing arrow, and the image below will show.
![Expense tracker screenshot](screenshot.png)
-->

## Features

- Add, edit, and delete expenses (amount, description, category, date)
- Transaction history sorted with the newest expenses first
- Total spending, plus a category breakdown with a color bar and percentages
- Choose the display currency: USD, EUR, GBP, PHP, AUD, CAD, INR, or SGD
- Expenses and your chosen currency are saved in `localStorage`
- Form validation with clear error messages, empty states, and a status message after each action
- Works on desktop and mobile, with keyboard support and visible focus states

> The currency setting only changes how amounts are displayed. It does not convert between currencies.

## Tech

- HTML5
- CSS3 (grid, flexbox, custom properties)
- JavaScript (ES6+), with no frameworks or libraries

## Run it locally

1. Clone the repository:
   ```bash
   git clone https://github.com/ionronit/expense-tracker.git
   ```
2. Open the folder and double-click `index.html`, or open it in your browser.

There is nothing to install or build.

## Project structure

```
expense-tracker/
├── index.html   # page structure
├── styles.css   # layout, colors, responsive styles
└── script.js    # app logic, validation, localStorage
```

## How it works

- Expenses are stored as a list in `localStorage` and loaded when the page opens. Entries that are corrupted or invalid are ignored instead of breaking the app.
- Totals are added up in whole cents, which avoids rounding errors like `0.1 + 0.2`.
- Text is added to the page as plain text, so descriptions can't inject HTML.

## Ideas for later

- Filter or search the transaction history
- Monthly view
- Export to CSV
- Dark theme

## Author

Built by [@ionronit](https://github.com/ionronit).
