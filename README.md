# Mini Compiler Lexer

An interactive lexical analysis and AST playground built with TypeScript, Express, and a dark-themed single-page workspace. Inspect how source code is read into an input buffer with UTF-16 offsets, tokenized into categorized lexical units with error recovery, and parsed into an interactive syntax tree.

## Supported Languages

| Language | Sample & Lexical Coverage |
| --- | --- |
| **Python** | `#` line comments, single/double/triple-quoted strings (with `f`/`r`/`b`/`u` prefixes), underscores in numbers (`1_000`), complex (`1j`/`1J`), hex/octal (`0o17`)/binary (`0b101`), exponents (`1e5`, `1.5e-3`), leading/trailing dot floats (`.5`, `1.`), ellipsis (`...`), `@=` and `@` decorators, `NEWLINE`/`INDENT`/`DEDENT` indentation tracking, `\` line continuations, and Python 3 keywords |
| **C** | `#` preprocessor directives (including `\` multiline continuations), `//` and `/* ... */` comments, prefixed strings/chars (`L`, `u`, `U`, `u8`), hex/binary/hex-float/exponent numbers with suffixes (`u`, `L`, `UL`, `f`), ellipsis (`...`), pointer (`->`) and bitwise/compound operators, and C keywords |
| **C++** | C features plus `::` scope resolution, `<=>` spaceship, `->*` / `.*` pointer-to-member operators, digit separators (`1'000'000`), raw string literals (`R"delim(...)delim"`), and C++ OOP/type/cast keywords |
| **Java** | `@Annotations` (`annotation` category), `//` and `/* ... */` comments, text blocks (`""" ... """`), underscores in numbers (`1_000_000`), `f`/`d`/`L` numeric suffixes and hex floats, `...` varargs, `>>>` / `>>>=` unsigned shift operators, `$` in identifiers, and Java modifiers/keywords |

## Error Handling & Recovery

Instead of halting on the first invalid character or unterminated literal, the lexer performs inline error recovery:

- Emits tokens with `type: "ERROR"`, `category: "error"`, source positions (`line`, `column`, `startIndex`, `endIndex`), and a descriptive `message` for:
  - Unterminated block comments (`/* ...`)
  - Unterminated single-line strings, Python triple-quoted strings, C++ raw strings, and Java text blocks
  - Inconsistent Python indentation (`DEDENT` mismatch)
  - Unexpected characters (`MISMATCH`)
- Continues lexing the rest of the input so valid surrounding tokens remain inspectable.
- Both `POST /run` and `POST /parse` return HTTP `200` with `tokens`, `errors`, `errorCount`, `firstError`, `error`, and a fault-tolerant `ast` (skipping `ERROR` tokens during parsing).

## API Endpoints

- `POST /run` — Accepts `{ code: string, language?: "python" | "c" | "cpp" | "java" }`. Returns `{ language, buffer, tokens, errors, errorCount, firstError, error, ast, parserSupported, parseError }`, where `buffer` contains `{ char, index }` UTF-16 entries.
- `POST /parse` — Accepts `{ code: string, language?: "python" | "c" | "cpp" | "java" }`. Returns `{ language, tokens, errors, errorCount, firstError, error, ast, parserSupported, parseError }` without the character buffer array.

## Features

- **Synchronized Code Editor & Source Trace**
  - Line-number gutter with active cursor line, current search-match line, and lexical error line indicators
  - Real-time syntax highlighting overlay mapped to lexer token categories
  - Bidirectional Source Trace between AST nodes, the token stream, the input buffer, and the code editor
  - Keyboard shortcuts: `Ctrl+Enter` / `Cmd+Enter` to run, `Ctrl+F` / `Cmd+F` to find, `Tab` for 4-space indentation, and `Esc` to clear selections
- **Search / Find Bar**
  - Case-insensitive search by default with an `Aa` case-sensitive toggle, live match counter, and Previous/Next navigation
- **02. Input Buffer Inspector**
  - Character-by-character grid (`0`-indexed by UTF-16 offset) with visible whitespace markers (`·` space, `→` tab, `↵` newline)
- **03. Token Stream & Statistics**
  - Filterable token table (`#`, `Type`, `Category`, `Value`, `Line`, `Col`), category visibility drawer, statistics breakdown, and `.json`/`.csv` exports
- **04. AST Explorer**
  - Interactive tree/diagram view for Python, C, C++, and Java with node search by type or content

## How to Run

### Prerequisites

- Node.js 20+ (tested on Node.js 22) and `npm`

### Development

```bash
npm install
npm run dev
```

Open `http://localhost:3000` (or set `PORT`) in your browser.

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

- `server.ts` — Express server serving `public/index.html` on `process.env.PORT ?? 3000` and exposing `POST /run` and `POST /parse`
- `lexer.ts` — Multi-language tokenizer yielding categorized `Token` objects (`keyword`, `identifier`, `literal`, `operator`, `delimiter`, `comment`, `preprocessor`, `annotation`, `error`) with UTF-16 indices and Python indentation tracking
- `parser.ts` — Fault-tolerant AST parser for Python, C, C++, and Java
- `buffer.ts` — Single-source-of-truth `InputBuffer` exposing UTF-16 `{ char, index }` entries
- `public/index.html` — Self-contained dark-mode frontend playground
