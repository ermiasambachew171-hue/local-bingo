# Design Analysis & OCR Notes (Ethio Bingo & Jo Bingo)

This document captures the visual, textual, and architectural breakdown of the Ethiopian online Bingo games (*Ethio Bingo* and *Jo Bingo*) derived from the screenshots and reference implementations.

---

## 1. Visual Theme & Color Palette

### Primary Color Scheme (Telegram Mini App Style)
- **Background Deep Navy**: `#0b1626` / `#0f1f38`
- **Surface / Card Blue**: `#13253d` (borders: `rgba(255,255,255,0.08)`)
- **Header & Navigation**: `#1a3454` with subtle gold branding
- **Gold Accent (Ethiopian National / Jackpot Accent)**: `#f5c542` / `#e2b02a`
- **Active Green (Join, Derash, Winning State)**: `#2fd07a`
- **Danger / Urgent (Live Timer, Rejections)**: `#ff4d4d`
- **Column Header Colors (US-75 Standard)**:
  - **B** (1–15): Electric Blue `#4aa3ff`
  - **I** (16–30): Coral Red `#ff6b6b`
  - **N** (31–45): Golden Yellow `#f5c542`
  - **G** (46–60): Emerald Green `#2fd07a`
  - **O** (61–75): Amethyst Purple `#b07cff`

---

## 2. Screen Architecture

### Screen 1: Stake Selection Lobby
- **Header**:
  - Hamburger menu (`☰`) on the left
  - Brand name: `ETHIO BINGO / ኢትዮ ቢንጎ`
  - Balance indicator: `ETB 1,000.00` pill
- **Title**: *"Please Choose Your Stake"*
- **Stake Table Grid**:
  - Headers: `Stake | Active | Possible Win | Join`
  - Rows:
    - `Bonus 10 birr` (Active countdown `0:23`, Potential win: `120 Birr`, `Join ›`)
    - `Bonus 20 birr`
    - `30 / 50 / 80 / 100 / 150 / 200 / 300 birr`
- **Footer**: Watermark `@ethioBingoGamesbot`

### Screen 2: Cartela (Card) Selector
- **Top Bar**:
  - Digital clock countdown: Green seven-segment style (`0:12` / `0:20`)
  - Stake per card pill: `10 Birr Per Card`
  - Action buttons: Random (`🔀`), Clear (`✕`)
- **Card Grid**:
  - 153 numbered selectable cartela buttons
  - Real-time selection: Grey (available), Navy Blue (selected), Red/Dark (taken by other players)
  - Limit: Up to 4 cartelas per round
- **Bottom Bar**:
  - `Play (X cartelas · Y birr)` CTA button

### Screen 3: Live Game Room
- **Stat Header Row (4-5 key metrics)**:
  - `Win / Derash`: Advertised pot or accumulated jackpot (`1232 ETB`)
  - `Stake`: Room stake level (`10 ETB` / `20 ETB`)
  - `Call`: Balls drawn counter (`9/75`)
  - `Player`: Real-time active player count (`24` / `77`)
  - `Auto`: Auto-daub toggle switch
- **Live Draw Banner**:
  - Rotating large current ball with column letter + number badge (`O73`, `G58`, etc.)
  - Last 5-6 recent calls tray
- **Dual Display Layout**:
  - **Left**: Master Board (75 numbers divided into B, I, N, G, O columns; called balls highlighted)
  - **Right**: Active player cartela(s) labeled `Card No. XX`:
    - 5x5 grid with colored B-I-N-G-O column tags
    - Centered `FREE` cell
    - Interactive click-to-daub + animated auto-daub pulse
    - Golden glow on completing patterns
- **Bottom Action Area**:
  - Huge energetic **BINGO!** button (glows when a valid pattern is reached)
  - Provably fair cryptographic seed verification snippet (`seed ...`)

---

## 3. Game Rules & Mechanics (US-75 Ball)

1. **Card Layout (Cartela)**:
   - Column B: 5 numbers between 1 and 15
   - Column I: 5 numbers between 16 and 30
   - Column N: 4 numbers between 31 and 45 + 1 FREE center cell
   - Column G: 5 numbers between 46 and 60
   - Column O: 5 numbers between 61 and 75
2. **Winning Patterns**:
   - **Single Line**: Any complete horizontal row, vertical column, or diagonal
   - **Four Corners**: Top-left, top-right, bottom-left, bottom-right cells
   - **Letter X**: Both intersecting diagonals
   - **Plus Sign**: Middle row + middle column
   - **Full House (Blackout)**: All 25 cells marked (triggers Derash jackpot)
3. **Pacing & Fairness**:
   - Standard round draws ~28 to 36 balls before someone claims a line
   - Calls are drawn at 2.5s intervals (configurable to 1.5s or 4s in settings)
   - SHA-256 verifiable round seed ensures fairness
