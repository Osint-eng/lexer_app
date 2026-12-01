# Mini Compiler Lexer

An interactive lexical analysis playground built with TypeScript, Express, and a dark-themed single-page workspace. Inspect how source code is read character-by-character into an input buffer, tokenized into categorized lexical units, filtered, searched, and exported.

## Supported Languages

| Language | Sample & Lexical Coverage |
| --- | --- |
| **Python** | `#` line comments, single/double/triple-quoted strings (with `f`/`r`/`b`/`u` prefixes), hex/octal/binary/float numbers, `//` and `**` operators, `@` decorators, and Python 3 keywords |
| **C** | `#` preprocessor directives, `//` and `/* ... */` comments, string/char literals, pointer (`->`) and bitwise/compound operators, and C keywords |
| **C++** | C features plus `::` scope resolution, digit separators (`'`), and C++ OOP/type/cast keywords |
| **Java** | `@Annotations`, `//` and `/* ... */` comments, `>>>` / `>>>=` unsigned shift operators, `$` in identifiers, and Java modifiers/keywords |

## Features

- **Synchronized Code Editor**
  - Line-number gutter with active cursor line, current search-match line, and lexical error line indicators
  - Real-time syntax highlighting overlay mapped to lexer token categories (preserving valid prefix/suffix highlights while editing)
  - Smooth, GPU-composited scroll synchronization across the gutter, highlight layer, and textarea (including wheel scrolling over line numbers)
  - Keyboard shortcuts: `Ctrl+Enter` / `Cmd+Enter` to run the lexer from anywhere, `Ctrl+F` / `Cmd+F` to find, `Tab` for 4-space indentation, and `Esc` to clear active selections or search
- **Search / Find Bar**
  - Case-insensitive search by default with an `Aa` case-sensitive toggle
  - Live match counter (`current / total`) and `Enter` / `Shift+Enter` or Previous/Next navigation
  - High-contrast current match highlighting and auto-scrolling inside the editor
- **02. Input Buffer Inspector**
  - Character-by-character grid (`0`-indexed) with visible markers for whitespace (`·` space, `→` tab, `↵` newline)
  - Bidirectional selection: click any token character in the buffer to jump to and highlight the corresponding token in both the editor and token table
- **03. Token Stream & Statistics**
  - Filterable token table (`#`, `Type`, `Category`, `Value`, `Line`, `Col`)
  - Category filter pills plus a **Categories** visibility drawer to temporarily hide/show individual categories (`Keywords`, `Identifiers`, `Literals`, `Operators`, `Delimiters`, `Comments`, `Preprocessor`)
  - **Token Statistics** breakdown showing total token count, per-category counts, percentages, and proportional bars
  - Export tools: **Copy JSON**, **Copy Table** (`Type | Value | Line | Column`), **Download `.json`**, and **Download `.csv`**

## How to Run

### Prerequisites

- Node.js 20+ (tested on Node.js 22) and `npm`

### Development

```bash
npm install
npm run dev
```

Open `http://localhost:3000` in your browser.

### Production Build

```bash
npm run build
npm start
```

### Type Checking

```bash
npm run lint
```

## Project Structure

- `server.ts` — Express server serving `public/index.html` on port `3000` and exposing `POST /run`
- `lexer.ts` — Regex-driven multi-language tokenizer yielding typed and categorized `Token` objects with 1-based line and column positions
- `buffer.ts` — `InputBuffer` utility for sequential character streaming
- `public/index.html` — Self-contained dark-mode frontend playground
