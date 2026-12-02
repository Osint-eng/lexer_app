import { describe, expect, it } from "vitest";
import { lex, type SupportedLanguage, type Token } from "./lexer.js";

type ExpectedTokenPair = readonly [type: string, value: string];

interface LexTableCase {
  name: string;
  input: string;
  expected: ExpectedTokenPair[];
}

function pairs(input: string, language: SupportedLanguage): ExpectedTokenPair[] {
  return Array.from(lex(input, language), (tok) => [tok.type, tok.value] as const);
}

function tokens(input: string, language: SupportedLanguage): Token[] {
  return Array.from(lex(input, language));
}

describe("lexer.ts", () => {
  describe("empty and whitespace-only inputs", () => {
    it.each<{ language: SupportedLanguage; input: string }>([
      { language: "python", input: "" },
      { language: "python", input: "   \t\r\n   \n" },
      { language: "c", input: "" },
      { language: "c", input: "  \n\t\r\n" },
      { language: "cpp", input: "" },
      { language: "cpp", input: "  \n\t\n" },
      { language: "java", input: "" },
      { language: "java", input: "   \r\n\t " },
    ])("produces zero tokens for $language empty/whitespace input", ({ language, input }) => {
      expect(pairs(input, language)).toEqual([]);
    });
  });

  describe("Python", () => {
    const cases: LexTableCase[] = [
      {
        name: "keywords and identifiers",
        input: "def greet_user(name_1):\n    if name_1 is not None:\n        return True",
        expected: [
          ["DEF", "def"],
          ["IDENT", "greet_user"],
          ["LPAREN", "("],
          ["IDENT", "name_1"],
          ["RPAREN", ")"],
          ["COLON", ":"],
          ["NEWLINE", "\n"],
          ["INDENT", "    "],
          ["IF", "if"],
          ["IDENT", "name_1"],
          ["IS", "is"],
          ["NOT", "not"],
          ["NONE", "None"],
          ["COLON", ":"],
          ["NEWLINE", "\n"],
          ["INDENT", "        "],
          ["RETURN", "return"],
          ["TRUE", "True"],
          ["NEWLINE", ""],
          ["DEDENT", ""],
          ["DEDENT", ""],
        ],
      },
      {
        name: "all number forms (int, underscores, hex/oct/bin, floats, exponents, complex)",
        input: "0 42 1_000 0xFF_00 0o17_0 0b101_0 3.14 .5 1. 1e5 1.5e-3 2E+10 1j 2.5J 1..2 a.b 1...",
        expected: [
          ["NUMBER", "0"],
          ["NUMBER", "42"],
          ["NUMBER", "1_000"],
          ["NUMBER", "0xFF_00"],
          ["NUMBER", "0o17_0"],
          ["NUMBER", "0b101_0"],
          ["NUMBER", "3.14"],
          ["NUMBER", ".5"],
          ["NUMBER", "1."],
          ["NUMBER", "1e5"],
          ["NUMBER", "1.5e-3"],
          ["NUMBER", "2E+10"],
          ["NUMBER", "1j"],
          ["NUMBER", "2.5J"],
          ["NUMBER", "1"],
          ["DOT", "."],
          ["DOT", "."],
          ["NUMBER", "2"],
          ["IDENT", "a"],
          ["DOT", "."],
          ["IDENT", "b"],
          ["NUMBER", "1"],
          ["ELLIPSIS", "..."],
          ["NEWLINE", ""],
        ],
      },
      {
        name: "string literals with escapes, prefixes, and triple quotes",
        input: 'a = "hi\\n\\"there\\"" + \'x\\\'y\' + r"raw\\path" + f"""multi\nline"""',
        expected: [
          ["IDENT", "a"],
          ["OP", "="],
          ["STRING", '"hi\\n\\"there\\""'],
          ["OP", "+"],
          ["STRING", "'x\\'y'"],
          ["OP", "+"],
          ["STRING", 'r"raw\\path"'],
          ["OP", "+"],
          ["STRING", 'f"""multi\nline"""'],
          ["NEWLINE", ""],
        ],
      },
      {
        name: "comments (inline and comment-only indented lines)",
        input: "x = 1 # inline comment\n  # indented comment\ny = 2\n",
        expected: [
          ["IDENT", "x"],
          ["OP", "="],
          ["NUMBER", "1"],
          ["COMMENT", "# inline comment"],
          ["NEWLINE", "\n"],
          ["COMMENT", "# indented comment"],
          ["IDENT", "y"],
          ["OP", "="],
          ["NUMBER", "2"],
          ["NEWLINE", "\n"],
        ],
      },
      {
        name: "operators longest-match and decorators",
        input: "a //= b **= c <<= d >>= e := f @= g // h ** i -> j\n@dec\ndef f(): pass",
        expected: [
          ["IDENT", "a"],
          ["OP", "//="],
          ["IDENT", "b"],
          ["OP", "**="],
          ["IDENT", "c"],
          ["OP", "<<="],
          ["IDENT", "d"],
          ["OP", ">>="],
          ["IDENT", "e"],
          ["OP", ":="],
          ["IDENT", "f"],
          ["OP", "@="],
          ["IDENT", "g"],
          ["OP", "//"],
          ["IDENT", "h"],
          ["OP", "**"],
          ["IDENT", "i"],
          ["OP", "->"],
          ["IDENT", "j"],
          ["NEWLINE", "\n"],
          ["AT", "@"],
          ["IDENT", "dec"],
          ["NEWLINE", "\n"],
          ["DEF", "def"],
          ["IDENT", "f"],
          ["LPAREN", "("],
          ["RPAREN", ")"],
          ["COLON", ":"],
          ["PASS", "pass"],
          ["NEWLINE", ""],
        ],
      },
      {
        name: "error tokens (unexpected char, unterminated single/triple strings, bad dedent)",
        input: 'x = $ + "unclosed\n"""still open\nnext',
        expected: [
          ["IDENT", "x"],
          ["OP", "="],
          ["ERROR", "$"],
          ["OP", "+"],
          ["ERROR", '"unclosed'],
          ["NEWLINE", "\n"],
          ["ERROR", '"""still open\nnext'],
          ["NEWLINE", ""],
        ],
      },
      {
        name: "inconsistent dedent emits ERROR token",
        input: "if True:\n    x = 1\n  y = 2",
        expected: [
          ["IF", "if"],
          ["TRUE", "True"],
          ["COLON", ":"],
          ["NEWLINE", "\n"],
          ["INDENT", "    "],
          ["IDENT", "x"],
          ["OP", "="],
          ["NUMBER", "1"],
          ["NEWLINE", "\n"],
          ["DEDENT", ""],
          ["ERROR", "  "],
          ["IDENT", "y"],
          ["OP", "="],
          ["NUMBER", "2"],
          ["NEWLINE", ""],
        ],
      },
    ];

    it.each(cases)("$name", ({ input, expected }) => {
      expect(pairs(input, "python")).toEqual(expected);
    });

    it("tracks accurate lines and columns after multi-line triple-quoted string and line continuation", () => {
      const toks = tokens('s = """line1\nline2\n  end"""\nx = 1 \\\n  + 2', "python");
      const endTok = toks.find((t) => t.type === "IDENT" && t.value === "x");
      const num2 = toks.find((t) => t.type === "NUMBER" && t.value === "2");
      expect(endTok).toMatchObject({ line: 4, column: 1 });
      expect(num2).toMatchObject({ line: 5, column: 5 });
    });
  });

  describe("C", () => {
    const cases: LexTableCase[] = [
      {
        name: "keywords and identifiers",
        input: "static inline const int my_var_1 = sizeof(void *);",
        expected: [
          ["STATIC", "static"],
          ["INLINE", "inline"],
          ["CONST", "const"],
          ["INT", "int"],
          ["IDENT", "my_var_1"],
          ["OP", "="],
          ["SIZEOF", "sizeof"],
          ["LPAREN", "("],
          ["VOID", "void"],
          ["OP", "*"],
          ["RPAREN", ")"],
          ["SEMICOLON", ";"],
        ],
      },
      {
        name: "all number forms (int suffixes, hex/bin, floats, hex floats, exponents)",
        input: "0 42 10u 20L 30UL 40ULL 0xFFu 0xFFL 0xFFUL 0b1010u 3.14f .5 1. 1e5 1.5e-3 0x1.8p3f",
        expected: [
          ["NUMBER", "0"],
          ["NUMBER", "42"],
          ["NUMBER", "10u"],
          ["NUMBER", "20L"],
          ["NUMBER", "30UL"],
          ["NUMBER", "40ULL"],
          ["NUMBER", "0xFFu"],
          ["NUMBER", "0xFFL"],
          ["NUMBER", "0xFFUL"],
          ["NUMBER", "0b1010u"],
          ["NUMBER", "3.14f"],
          ["NUMBER", ".5"],
          ["NUMBER", "1."],
          ["NUMBER", "1e5"],
          ["NUMBER", "1.5e-3"],
          ["NUMBER", "0x1.8p3f"],
        ],
      },
      {
        name: "string and char literals with escapes and prefixes",
        input: 'L"wide\\n" u"u16\\"" U"u32" u8"utf8" \'a\' \'\\n\' \'\\\'\' L\'\\x41\'',
        expected: [
          ["STRING", 'L"wide\\n"'],
          ["STRING", 'u"u16\\""'],
          ["STRING", 'U"u32"'],
          ["STRING", 'u8"utf8"'],
          ["CHAR", "'a'"],
          ["CHAR", "'\\n'"],
          ["CHAR", "'\\''"],
          ["CHAR", "L'\\x41'"],
        ],
      },
      {
        name: "comments (terminated line/block and unterminated block)",
        input: "// line\n/* block\nmulti */ int a; /* oops\nstill open",
        expected: [
          ["COMMENT", "// line"],
          ["COMMENT", "/* block\nmulti */"],
          ["INT", "int"],
          ["IDENT", "a"],
          ["SEMICOLON", ";"],
          ["ERROR", "/* oops\nstill open"],
        ],
      },
      {
        name: "operators longest-match and ellipsis",
        input: "<<= >>= ++ -- -> == != <= >= && || << >> += -= ... .",
        expected: [
          ["OP", "<<="],
          ["OP", ">>="],
          ["OP", "++"],
          ["OP", "--"],
          ["OP", "->"],
          ["OP", "=="],
          ["OP", "!="],
          ["OP", "<="],
          ["OP", ">="],
          ["OP", "&&"],
          ["OP", "||"],
          ["OP", "<<"],
          ["OP", ">>"],
          ["OP", "+="],
          ["OP", "-="],
          ["ELLIPSIS", "..."],
          ["DOT", "."],
        ],
      },
      {
        name: "error tokens and multiline preprocessor directive",
        input: '#define ADD(a, b) \\\n  ((a) + (b))\nL"unterm\nint x = $;',
        expected: [
          ["PREPROC", "#define ADD(a, b) \\\n  ((a) + (b))"],
          ["ERROR", 'L"unterm'],
          ["INT", "int"],
          ["IDENT", "x"],
          ["OP", "="],
          ["ERROR", "$"],
          ["SEMICOLON", ";"],
        ],
      },
    ];

    it.each(cases)("$name", ({ input, expected }) => {
      expect(pairs(input, "c")).toEqual(expected);
    });

    it("tracks accurate lines and columns after multi-line comment and preprocessor continuation", () => {
      const toks = tokens("/* a\n  b */ int x;\n#define F \\\n  1\n  return x;", "c");
      const intTok = toks.find((t) => t.type === "INT");
      const retTok = toks.find((t) => t.type === "RETURN");
      const errBlock = tokens("/* oops", "c")[0];
      expect(intTok).toMatchObject({ line: 2, column: 8 });
      expect(retTok).toMatchObject({ line: 5, column: 3 });
      expect(errBlock).toMatchObject({
        type: "ERROR",
        category: "error",
        message: "Unterminated block comment",
      });
    });
  });

  describe("C++", () => {
    const cases: LexTableCase[] = [
      {
        name: "keywords and identifiers",
        input: "namespace ns { constexpr bool flag = true; static_cast<int>(nullptr); }",
        expected: [
          ["NAMESPACE", "namespace"],
          ["IDENT", "ns"],
          ["LBRACE", "{"],
          ["CONSTEXPR", "constexpr"],
          ["BOOL", "bool"],
          ["IDENT", "flag"],
          ["OP", "="],
          ["TRUE", "true"],
          ["SEMICOLON", ";"],
          ["STATIC_CAST", "static_cast"],
          ["OP", "<"],
          ["INT", "int"],
          ["OP", ">"],
          ["LPAREN", "("],
          ["NULLPTR", "nullptr"],
          ["RPAREN", ")"],
          ["SEMICOLON", ";"],
          ["RBRACE", "}"],
        ],
      },
      {
        name: "all number forms (digit separators, hex/bin, suffixes, floats)",
        input: "1'000'000 0xFF'FFUL 0b1010'0101u 1'000.5'5e+1'0f .25L 1. 0x1'0.8p-2",
        expected: [
          ["NUMBER", "1'000'000"],
          ["NUMBER", "0xFF'FFUL"],
          ["NUMBER", "0b1010'0101u"],
          ["NUMBER", "1'000.5'5e+1'0f"],
          ["NUMBER", ".25L"],
          ["NUMBER", "1."],
          ["NUMBER", "0x1'0.8p-2"],
        ],
      },
      {
        name: "string, char, and raw string literals with escapes",
        input: 'u8"hi\\t" R"(raw\nline)" u8R"d(a)b)"c)d" L\'\\n\'',
        expected: [
          ["STRING", 'u8"hi\\t"'],
          ["STRING", 'R"(raw\nline)"'],
          ["STRING", 'u8R"d(a)b)"c)d"'],
          ["CHAR", "L'\\n'"],
        ],
      },
      {
        name: "comments (terminated and unterminated)",
        input: "// c++\n/* ok */ auto x = 1; /* bad",
        expected: [
          ["COMMENT", "// c++"],
          ["COMMENT", "/* ok */"],
          ["AUTO", "auto"],
          ["IDENT", "x"],
          ["OP", "="],
          ["NUMBER", "1"],
          ["SEMICOLON", ";"],
          ["ERROR", "/* bad"],
        ],
      },
      {
        name: "operators longest-match (<=>, ->*, .*, ::, <<=, ...)",
        input: "a <=> b <= c ->* d -> e .* f . g :: h : i <<= ...;",
        expected: [
          ["IDENT", "a"],
          ["OP", "<=>"],
          ["IDENT", "b"],
          ["OP", "<="],
          ["IDENT", "c"],
          ["OP", "->*"],
          ["IDENT", "d"],
          ["OP", "->"],
          ["IDENT", "e"],
          ["OP", ".*"],
          ["IDENT", "f"],
          ["DOT", "."],
          ["IDENT", "g"],
          ["OP", "::"],
          ["IDENT", "h"],
          ["COLON", ":"],
          ["IDENT", "i"],
          ["OP", "<<="],
          ["ELLIPSIS", "..."],
          ["SEMICOLON", ";"],
        ],
      },
      {
        name: "error tokens (unterminated raw string, unterminated string, mismatch)",
        input: 'auto x = $;\n"unterm\nR"tag(unclosed\nline2',
        expected: [
          ["AUTO", "auto"],
          ["IDENT", "x"],
          ["OP", "="],
          ["ERROR", "$"],
          ["SEMICOLON", ";"],
          ["ERROR", '"unterm'],
          ["ERROR", 'R"tag(unclosed\nline2'],
        ],
      },
    ];

    it.each(cases)("$name", ({ input, expected }) => {
      expect(pairs(input, "cpp")).toEqual(expected);
    });

    it("tracks accurate lines and columns after multi-line raw string", () => {
      const toks = tokens('auto s = R"(l1\nl2\n  end)";\n  return 0;', "cpp");
      const semi = toks.find((t) => t.type === "SEMICOLON");
      const ret = toks.find((t) => t.type === "RETURN");
      expect(semi).toMatchObject({ line: 3, column: 8 });
      expect(ret).toMatchObject({ line: 4, column: 3 });
    });
  });

  describe("Java", () => {
    const cases: LexTableCase[] = [
      {
        name: "keywords, identifiers ($), and annotations",
        input: "@Override public final class App$1 implements Runnable {}",
        expected: [
          ["ANNOTATION", "@Override"],
          ["PUBLIC", "public"],
          ["FINAL", "final"],
          ["CLASS", "class"],
          ["IDENT", "App$1"],
          ["IMPLEMENTS", "implements"],
          ["IDENT", "Runnable"],
          ["LBRACE", "{"],
          ["RBRACE", "}"],
        ],
      },
      {
        name: "all number forms (underscores, L/f/d suffixes, hex/bin/hex-float, exponents)",
        input: "1_000_000 100L 0xFF_FFL 0b1010_0101 1.5f 1e3d .5d 1. 0x1.0p4f",
        expected: [
          ["NUMBER", "1_000_000"],
          ["NUMBER", "100L"],
          ["NUMBER", "0xFF_FFL"],
          ["NUMBER", "0b1010_0101"],
          ["NUMBER", "1.5f"],
          ["NUMBER", "1e3d"],
          ["NUMBER", ".5d"],
          ["NUMBER", "1."],
          ["NUMBER", "0x1.0p4f"],
        ],
      },
      {
        name: "strings, text blocks, and char literals with escapes",
        input: '"esc\\n\\"" """line1\n\\"\\"\\"\nline3""" \'a\' \'\\n\' \'\\\'\'',
        expected: [
          ["STRING", '"esc\\n\\""'],
          ["STRING", '"""line1\n\\"\\"\\"\nline3"""'],
          ["CHAR", "'a'"],
          ["CHAR", "'\\n'"],
          ["CHAR", "'\\''"],
        ],
      },
      {
        name: "comments (terminated and unterminated)",
        input: "// java\n/* multi\nline */ int n = 1; /* unterminated",
        expected: [
          ["COMMENT", "// java"],
          ["COMMENT", "/* multi\nline */"],
          ["INT", "int"],
          ["IDENT", "n"],
          ["OP", "="],
          ["NUMBER", "1"],
          ["SEMICOLON", ";"],
          ["ERROR", "/* unterminated"],
        ],
      },
      {
        name: "operators longest-match (>>>=, >>>, <<=, >>=, ::, ->) and varargs",
        input: "a >>>= b >>> c >>= d >> e <<= f :: g -> h String... args",
        expected: [
          ["IDENT", "a"],
          ["OP", ">>>="],
          ["IDENT", "b"],
          ["OP", ">>>"],
          ["IDENT", "c"],
          ["OP", ">>="],
          ["IDENT", "d"],
          ["OP", ">>"],
          ["IDENT", "e"],
          ["OP", "<<="],
          ["IDENT", "f"],
          ["OP", "::"],
          ["IDENT", "g"],
          ["OP", "->"],
          ["IDENT", "h"],
          ["IDENT", "String"],
          ["ELLIPSIS", "..."],
          ["IDENT", "args"],
        ],
      },
      {
        name: "error tokens (mismatch #, unterminated string, unterminated text block)",
        input: '# "unterm\n"""open block\nline2',
        expected: [
          ["ERROR", "#"],
          ["ERROR", '"unterm'],
          ["ERROR", '"""open block\nline2'],
        ],
      },
    ];

    it.each(cases)("$name", ({ input, expected }) => {
      expect(pairs(input, "java")).toEqual(expected);
    });

    it("categorizes ANNOTATION as 'annotation' and tracks accurate lines/columns after text block", () => {
      const toks = tokens('@Deprecated\nString s = """a\nb\n  c""";\n  int y;', "java");
      const ann = toks[0];
      const semi = toks.find((t) => t.type === "SEMICOLON");
      const intTok = toks.find((t) => t.type === "INT");
      expect(ann.category).toBe("annotation");
      expect(semi).toMatchObject({ line: 4, column: 7 });
      expect(intTok).toMatchObject({ line: 5, column: 3 });
    });
  });
});
