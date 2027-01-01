# Ethio Bingo (ኢትዮ ቢንጎ) / Jo Bingo Web Demo

A faithful, modern, responsive web recreation of the popular Ethiopian Telegram Mini App bingo games (**Ethio Bingo** / **Jo Bingo**).

---

## Features

- **Accurate Visual Design**:
  - Deep steel navy & charcoal color scheme matching the screenshots.
  - Distinctive Ethiopian national gold accents (`#f5c542`) and active green buttons.
  - Vibrant B-I-N-G-O column branding (`B` Blue, `I` Red, `N` Yellow, `G` Green, `O` Purple).
  - Responsive layout for mobile phones, tablets, and desktops.

- **3 Complete Screen Flows**:
  1. **Lobby (`Please Choose Your Stake`)**:
     - Room stakes: 10, 20, 30, 50, 80, 100, 150, 200, 300 ETB.
     - Live active countdowns (`0:23`), player counts, and potential win amounts.
  2. **Cartela Picker (Card Selector)**:
     - 153-cell grid of unique card numbers.
     - Select up to 4 cartelas simultaneously.
     - Live countdown before the round locks in.
     - Quick Random selection (`🔀`) and Clear buttons.
  3. **Live US-75 Ball Game Room**:
     - Header stats: **Derash / Win**, **Stake**, **Call Count (X/75)**, **Player Count**, and **Auto Toggle**.
     - Prominent large ball display + recent call tray.
     - 75-number Master Board with row/column highlight.
     - Full 5×5 interactive cartela with `FREE` center.
     - Glowing **BINGO!** button when any valid pattern is completed.
     - Provably fair cryptographic seed hash.

- **US-75 Rules & Patterns**:
  - **Single Line**: Any row, column, or diagonal.
  - **Four Corners**: All 4 outer corners.
  - **Letter X**: Both diagonals.
  - **Plus Sign**: Middle cross.
  - **Full House (Blackout)**: Claims the round pot **plus** the accumulated **Derash** jackpot.

- **Audio & Accessibility**:
  - WebAudio sound effects (ball calls, dabs, clicks, wins, errors).
  - Dual language caller voice support via browser speech synthesis (Amharic `አማ` and English `EN`).
  - Auto-daub and manual daub modes.
  - Configurable caller speed (1.5s, 2.5s, 4.0s).

- **In-Memory & Local Storage Demo Wallet**:
  - ETB balance tracking with top-up feature.
  - Transaction history for entry fees, wins, refunds, and jackpot payouts.

---

## How to Run

1. Start the server:
   ```bash
   node server.js
   ```
2. Open your browser at `http://localhost:3000`.

Zero external dependencies required at runtime.
