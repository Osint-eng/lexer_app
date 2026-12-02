export type SupportedLanguage = "python" | "c" | "cpp" | "java";

export type TokenCategory =
  | "keyword"
  | "identifier"
  | "literal"
  | "operator"
  | "delimiter"
  | "comment"
  | "preprocessor"
  | "error";

export interface Token {
  type: string;
  value: string;
  line: number;
  column: number;
  category: TokenCategory;
  message?: string;
}

const DELIMITER_TYPES = new Set([
  "LPAREN",
  "RPAREN",
  "LBRACE",
  "RBRACE",
  "LBRACKET",
  "RBRACKET",
  "COMMA",
  "SEMICOLON",
  "COLON",
  "DOT",
  "AT",
]);

const LITERAL_TYPES = new Set(["NUMBER", "STRING", "CHAR"]);

const PYTHON_KEYWORDS = new Set([
  "False",
  "None",
  "True",
  "and",
  "as",
  "assert",
  "async",
  "await",
  "break",
  "class",
  "continue",
  "def",
  "del",
  "elif",
  "else",
  "except",
  "finally",
  "for",
  "from",
  "global",
  "if",
  "import",
  "in",
  "is",
  "lambda",
  "nonlocal",
  "not",
  "or",
  "pass",
  "raise",
  "return",
  "try",
  "while",
  "with",
  "yield",
]);

const C_KEYWORDS = new Set([
  "auto",
  "break",
  "case",
  "char",
  "const",
  "continue",
  "default",
  "do",
  "double",
  "else",
  "enum",
  "extern",
  "float",
  "for",
  "goto",
  "if",
  "inline",
  "int",
  "long",
  "register",
  "restrict",
  "return",
  "short",
  "signed",
  "sizeof",
  "static",
  "struct",
  "switch",
  "typedef",
  "union",
  "unsigned",
  "void",
  "volatile",
  "while",
]);

const CPP_KEYWORDS = new Set([
  ...C_KEYWORDS,
  "alignas",
  "alignof",
  "asm",
  "bool",
  "catch",
  "class",
  "const_cast",
  "constexpr",
  "decltype",
  "delete",
  "dynamic_cast",
  "explicit",
  "export",
  "false",
  "friend",
  "mutable",
  "namespace",
  "new",
  "noexcept",
  "nullptr",
  "operator",
  "private",
  "protected",
  "public",
  "reinterpret_cast",
  "static_assert",
  "static_cast",
  "template",
  "this",
  "throw",
  "true",
  "try",
  "typeid",
  "typename",
  "using",
  "virtual",
  "wchar_t",
]);

const JAVA_KEYWORDS = new Set([
  "abstract",
  "assert",
  "boolean",
  "break",
  "byte",
  "case",
  "catch",
  "char",
  "class",
  "const",
  "continue",
  "default",
  "do",
  "double",
  "else",
  "enum",
  "extends",
  "false",
  "final",
  "finally",
  "float",
  "for",
  "goto",
  "if",
  "implements",
  "import",
  "instanceof",
  "int",
  "interface",
  "long",
  "native",
  "new",
  "null",
  "package",
  "private",
  "protected",
  "public",
  "return",
  "short",
  "static",
  "strictfp",
  "super",
  "switch",
  "synchronized",
  "this",
  "throw",
  "throws",
  "transient",
  "true",
  "try",
  "void",
  "volatile",
  "while",
]);

interface LanguageConfig {
  keywords: Set<string>;
  regex: RegExp;
}

function buildRegex(specs: ReadonlyArray<readonly [string, string]>): RegExp {
  return new RegExp(
    specs.map(([name, pattern]) => `(?<${name}>${pattern})`).join("|"),
    "gm",
  );
}

const COMMON_DELIMITERS: ReadonlyArray<readonly [string, string]> = [
  ["LPAREN", "\\("],
  ["RPAREN", "\\)"],
  ["LBRACE", "\\{"],
  ["RBRACE", "\\}"],
  ["LBRACKET", "\\["],
  ["RBRACKET", "\\]"],
  ["COMMA", ","],
  ["SEMICOLON", ";"],
  ["COLON", ":"],
  ["DOT", "\\."],
];

const PY_DEC = "[0-9]+(?:_[0-9]+)*";
const PY_HEX = "0[xX]_?[0-9a-fA-F]+(?:_[0-9a-fA-F]+)*";
const PY_OCT = "0[oO]_?[0-7]+(?:_[0-7]+)*";
const PY_BIN = "0[bB]_?[01]+(?:_[01]+)*";
const PY_NUMBER = [
  PY_HEX,
  PY_OCT,
  PY_BIN,
  `(?:${PY_DEC}(?:\\.${PY_DEC}|\\.(?!\\.))?|(?<!\\.)\\.${PY_DEC})(?:[eE][+-]?${PY_DEC})?[jJ]?`,
].join("|");

const C_INT_SFX = "(?:[uU](?:ll|LL|[lL])?|(?:ll|LL|[lL])[uU]?)";
const C_FLT_SFX = "[fFlL]";
const C_DEC = "[0-9]+";
const C_HEX = "[0-9a-fA-F]+";
const C_NUMBER = [
  `0[xX](?:${C_HEX}(?:\\.${C_HEX}|\\.(?!\\.))?|\\.${C_HEX})[pP][+-]?${C_DEC}${C_FLT_SFX}?`,
  `0[xX]${C_HEX}${C_INT_SFX}?`,
  `0[bB][01]+${C_INT_SFX}?`,
  `${C_DEC}(?:(?:\\.${C_DEC}|\\.(?!\\.))(?:[eE][+-]?${C_DEC})?${C_FLT_SFX}?|[eE][+-]?${C_DEC}${C_FLT_SFX}?|${C_INT_SFX}?)`,
  `(?<!\\.)\\.${C_DEC}(?:[eE][+-]?${C_DEC})?${C_FLT_SFX}?`,
].join("|");

const CPP_DEC = "[0-9]+(?:'[0-9]+)*";
const CPP_HEX = "[0-9a-fA-F]+(?:'[0-9a-fA-F]+)*";
const CPP_BIN = "[01]+(?:'[01]+)*";
const CPP_NUMBER = [
  `0[xX](?:${CPP_HEX}(?:\\.${CPP_HEX}|\\.(?!\\.))?|\\.${CPP_HEX})[pP][+-]?${CPP_DEC}${C_FLT_SFX}?`,
  `0[xX]${CPP_HEX}${C_INT_SFX}?`,
  `0[bB]${CPP_BIN}${C_INT_SFX}?`,
  `${CPP_DEC}(?:(?:\\.${CPP_DEC}|\\.(?!\\.))(?:[eE][+-]?${CPP_DEC})?${C_FLT_SFX}?|[eE][+-]?${CPP_DEC}${C_FLT_SFX}?|${C_INT_SFX}?)`,
  `(?<!\\.)\\.${CPP_DEC}(?:[eE][+-]?${CPP_DEC})?${C_FLT_SFX}?`,
].join("|");

const JAVA_DEC = "[0-9]+(?:_+[0-9]+)*";
const JAVA_HEX = "[0-9a-fA-F]+(?:_+[0-9a-fA-F]+)*";
const JAVA_BIN = "[01]+(?:_+[01]+)*";
const JAVA_FLT_SFX = "[fFdD]";
const JAVA_NUMBER = [
  `0[xX](?:${JAVA_HEX}(?:\\.${JAVA_HEX}|\\.(?!\\.))?|\\.${JAVA_HEX})[pP][+-]?${JAVA_DEC}${JAVA_FLT_SFX}?`,
  `0[xX]${JAVA_HEX}[lL]?`,
  `0[bB]${JAVA_BIN}[lL]?`,
  `${JAVA_DEC}(?:(?:\\.${JAVA_DEC}|\\.(?!\\.))(?:[eE][+-]?${JAVA_DEC})?${JAVA_FLT_SFX}?|[eE][+-]?${JAVA_DEC}${JAVA_FLT_SFX}?|[fFdDlL]?)`,
  `(?<!\\.)\\.${JAVA_DEC}(?:[eE][+-]?${JAVA_DEC})?${JAVA_FLT_SFX}?`,
].join("|");

const LANGUAGE_CONFIGS: Record<SupportedLanguage, LanguageConfig> = {
  python: {
    keywords: PYTHON_KEYWORDS,
    regex: buildRegex([
      ["NEWLINE", "\\n"],
      ["SKIP", "[ \\t\\r]+"],
      ["COMMENT", "#.*"],
      [
        "STRING",
        '(?:[fFrRbBuU]{1,2})?(?:"""[\\s\\S]*?"""|\'\'\'[\\s\\S]*?\'\'\'|(?!""")"(?:[^"\\\\\\r\\n]|\\\\.)*"|(?!\'\'\')\'(?:[^\'\\\\\\r\\n]|\\\\.)*\')',
      ],
      [
        "UNTERM_TRIPLE_STRING",
        '(?:[fFrRbBuU]{1,2})?(?:"""[\\s\\S]*|\'\'\'[\\s\\S]*)',
      ],
      [
        "UNTERM_STRING",
        '(?:[fFrRbBuU]{1,2})?(?:"(?:[^"\\\\\\r\\n]|\\\\[^\\r\\n])*\\\\?|\'(?:[^\'\\\\\\r\\n]|\\\\[^\\r\\n])*\\\\?)',
      ],
      ["NUMBER", PY_NUMBER],
      ["IDENT", "[A-Za-z_][A-Za-z0-9_]*"],
      [
        "OP",
        "//=|\\*\\*=|:=|==|!=|<=|>=|<<=|>>=|\\+=|-=|\\*=|/=|%=|&=|\\|=|\\^=|//|\\*\\*|<<|>>|->|[+\\-*/%=<>!&|^~]",
      ],
      ["AT", "@"],
      ...COMMON_DELIMITERS,
      ["MISMATCH", "."],
    ]),
  },
  c: {
    keywords: C_KEYWORDS,
    regex: buildRegex([
      ["NEWLINE", "\\n"],
      ["PREPROC", "^[ \\t]*#[^\\n]*"],
      ["SKIP", "[ \\t\\r]+"],
      ["COMMENT", "//.*|/\\*[\\s\\S]*?\\*/"],
      ["UNTERM_COMMENT", "/\\*[\\s\\S]*"],
      ["STRING", '"(?:[^"\\\\\\r\\n]|\\\\.)*"'],
      ["UNTERM_STRING", '"(?:[^"\\\\\\r\\n]|\\\\[^\\r\\n])*\\\\?'],
      ["CHAR", "'(?:[^'\\\\]|\\\\.)*'"],
      ["NUMBER", C_NUMBER],
      ["IDENT", "[A-Za-z_][A-Za-z0-9_]*"],
      [
        "OP",
        "\\+\\+|--|->|==|!=|<=|>=|&&|\\|\\||<<=|>>=|<<|>>|\\+=|-=|\\*=|/=|%=|&=|\\|=|\\^=|[+\\-*/%=<>!&|^~?]",
      ],
      ...COMMON_DELIMITERS,
      ["MISMATCH", "."],
    ]),
  },
  cpp: {
    keywords: CPP_KEYWORDS,
    regex: buildRegex([
      ["NEWLINE", "\\n"],
      ["PREPROC", "^[ \\t]*#[^\\n]*"],
      ["SKIP", "[ \\t\\r]+"],
      ["COMMENT", "//.*|/\\*[\\s\\S]*?\\*/"],
      ["UNTERM_COMMENT", "/\\*[\\s\\S]*"],
      ["STRING", '"(?:[^"\\\\\\r\\n]|\\\\.)*"'],
      ["UNTERM_STRING", '"(?:[^"\\\\\\r\\n]|\\\\[^\\r\\n])*\\\\?'],
      ["CHAR", "'(?:[^'\\\\]|\\\\.)*'"],
      ["NUMBER", CPP_NUMBER],
      ["IDENT", "[A-Za-z_][A-Za-z0-9_]*"],
      [
        "OP",
        "::|\\+\\+|--|->|==|!=|<=|>=|&&|\\|\\||<<=|>>=|<<|>>|\\+=|-=|\\*=|/=|%=|&=|\\|=|\\^=|[+\\-*/%=<>!&|^~?]",
      ],
      ...COMMON_DELIMITERS,
      ["MISMATCH", "."],
    ]),
  },
  java: {
    keywords: JAVA_KEYWORDS,
    regex: buildRegex([
      ["NEWLINE", "\\n"],
      ["SKIP", "[ \\t\\r]+"],
      ["COMMENT", "//.*|/\\*[\\s\\S]*?\\*/"],
      ["UNTERM_COMMENT", "/\\*[\\s\\S]*"],
      ["ANNOTATION", "@[A-Za-z_][A-Za-z0-9_]*"],
      ["STRING", '"(?:[^"\\\\\\r\\n]|\\\\.)*"'],
      ["UNTERM_STRING", '"(?:[^"\\\\\\r\\n]|\\\\[^\\r\\n])*\\\\?'],
      ["CHAR", "'(?:[^'\\\\]|\\\\.)*'"],
      ["NUMBER", JAVA_NUMBER],
      ["IDENT", "[A-Za-z_$][A-Za-z0-9_$]*"],
      [
        "OP",
        ">>>=|>>>|::|\\+\\+|--|->|==|!=|<=|>=|&&|\\|\\||<<=|>>=|<<|>>|\\+=|-=|\\*=|/=|%=|&=|\\|=|\\^=|[+\\-*/%=<>!&|^~?]",
      ],
      ...COMMON_DELIMITERS,
      ["MISMATCH", "."],
    ]),
  },
};

export function isSupportedLanguage(value: unknown): value is SupportedLanguage {
  return value === "python" || value === "c" || value === "cpp" || value === "java";
}

const ERROR_MESSAGES: Readonly<Record<string, string>> = {
  UNTERM_COMMENT: "Unterminated block comment",
  UNTERM_TRIPLE_STRING: "Unterminated triple-quoted string literal",
  UNTERM_STRING: "Unterminated string literal",
};

function classifyCategory(kind: string, isKeyword: boolean): TokenCategory {
  if (isKeyword) return "keyword";
  if (kind === "IDENT") return "identifier";
  if (LITERAL_TYPES.has(kind)) return "literal";
  if (kind === "OP") return "operator";
  if (kind === "COMMENT") return "comment";
  if (kind === "PREPROC" || kind === "ANNOTATION") return "preprocessor";
  if (DELIMITER_TYPES.has(kind)) return "delimiter";
  if (kind === "MISMATCH" || kind in ERROR_MESSAGES) return "error";
  return "identifier";
}

export function* lex(
  text: string,
  language: SupportedLanguage = "python",
): Generator<Token> {
  const config = LANGUAGE_CONFIGS[language];
  let line = 1;
  let lineStart = 0;

  for (const match of text.matchAll(config.regex)) {
    const groups = match.groups;
    if (!groups) continue;

    let kind: string | undefined;
    let value: string | undefined;
    for (const [name, matchedValue] of Object.entries(groups)) {
      if (matchedValue !== undefined) {
        kind = name;
        value = matchedValue;
        break;
      }
    }

    if (kind === undefined || value === undefined) continue;

    const start = match.index ?? 0;
    let column = start - lineStart + 1;

    if (kind === "NEWLINE") {
      line += 1;
      lineStart = start + match[0].length;
      continue;
    }

    if (kind === "SKIP") {
      continue;
    }

    if (kind === "PREPROC") {
      const trimmed = value.replace(/^[ \t]+/, "");
      column += value.length - trimmed.length;
      value = trimmed;
    }

    const errorMessage =
      kind === "MISMATCH"
        ? `Unexpected character ${JSON.stringify(value)} at line ${line}, column ${column}`
        : ERROR_MESSAGES[kind];

    if (errorMessage !== undefined) {
      yield {
        type: "ERROR",
        value,
        line,
        column,
        category: classifyCategory(kind, false),
        message: errorMessage,
      };
    } else {
      const isKeyword = kind === "IDENT" && config.keywords.has(value);
      const tokenType = isKeyword ? value.toUpperCase() : kind;
      const category = classifyCategory(kind, isKeyword);

      yield {
        type: tokenType,
        value,
        line,
        column,
        category,
      };
    }

    // Advance line tracking if a multi-line token (block comment / triple-quoted string) contained newlines
    if (value.includes("\n")) {
      let idx = -1;
      let lastNewlineOffset = -1;
      while ((idx = value.indexOf("\n", idx + 1)) !== -1) {
        line += 1;
        lastNewlineOffset = idx;
      }
      if (lastNewlineOffset !== -1) {
        lineStart = start + lastNewlineOffset + 1;
      }
    }
  }
}
