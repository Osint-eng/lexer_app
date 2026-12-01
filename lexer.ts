export type SupportedLanguage = "python" | "c" | "cpp" | "java";

export type TokenCategory =
  | "keyword"
  | "identifier"
  | "literal"
  | "operator"
  | "delimiter"
  | "comment"
  | "preprocessor";

export interface Token {
  type: string;
  value: string;
  line: number;
  column: number;
  category: TokenCategory;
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

const LANGUAGE_CONFIGS: Record<SupportedLanguage, LanguageConfig> = {
  python: {
    keywords: PYTHON_KEYWORDS,
    regex: buildRegex([
      ["NEWLINE", "\\n"],
      ["SKIP", "[ \\t\\r]+"],
      ["COMMENT", "#.*"],
      [
        "STRING",
        '(?:[fFrRbBuU]{1,2})?(?:"""[\\s\\S]*?"""|\'\'\'[\\s\\S]*?\'\'\'|"(?:[^"\\\\]|\\\\.)*"|\'(?:[^\'\\\\]|\\\\.)*\')',
      ],
      ["NUMBER", "0[xXoObB][0-9a-fA-F_]+|\\d+(?:\\.\\d+)?"],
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
      ["STRING", '"(?:[^"\\\\]|\\\\.)*"'],
      ["CHAR", "'(?:[^'\\\\]|\\\\.)*'"],
      ["NUMBER", "0[xX][0-9a-fA-F]+|\\d+(?:\\.\\d+)?[fFlLuU]*"],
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
      ["STRING", '"(?:[^"\\\\]|\\\\.)*"'],
      ["CHAR", "'(?:[^'\\\\]|\\\\.)*'"],
      ["NUMBER", "0[xXbB][0-9a-fA-F']+|[0-9]+(?:\\.[0-9]+)?[fFlLuU]*"],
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
      ["ANNOTATION", "@[A-Za-z_][A-Za-z0-9_]*"],
      ["STRING", '"(?:[^"\\\\]|\\\\.)*"'],
      ["CHAR", "'(?:[^'\\\\]|\\\\.)*'"],
      ["NUMBER", "0[xXbB][0-9a-fA-F_]+|\\d+(?:\\.\\d+)?[fFdDlL]?"],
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

function classifyCategory(kind: string, isKeyword: boolean): TokenCategory {
  if (isKeyword) return "keyword";
  if (kind === "IDENT") return "identifier";
  if (LITERAL_TYPES.has(kind)) return "literal";
  if (kind === "OP") return "operator";
  if (kind === "COMMENT") return "comment";
  if (kind === "PREPROC" || kind === "ANNOTATION") return "preprocessor";
  if (DELIMITER_TYPES.has(kind)) return "delimiter";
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

    if (kind === "MISMATCH") {
      throw new SyntaxError(
        `Unexpected character ${JSON.stringify(value)} at line ${line}, column ${column}`,
      );
    }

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
