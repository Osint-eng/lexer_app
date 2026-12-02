import express from "express";
import path from "path";
import { fileURLToPath } from "url";
import { InputBuffer } from "./buffer.js";
import { isSupportedLanguage, lex, SupportedLanguage, Token } from "./lexer.js";
import { parse } from "./parser.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
// When compiled to dist/server.js, resolve public/ from project root
const ROOT_DIR =
  path.basename(__dirname) === "dist" ? path.resolve(__dirname, "..") : __dirname;

const app = express();
const PORT = 3000;
const HOST = "0.0.0.0";

app.use(express.json());

app.get("/", (_req, res) => {
  res.sendFile(path.join(ROOT_DIR, "public", "index.html"));
});

interface LexerError {
  value: string;
  line: number;
  column: number;
  message: string;
}

function tokenizeCode(code: string, language: SupportedLanguage): {
  buffer: string[];
  tokens: Token[];
  errors: LexerError[];
} {
  const inputBuffer = new InputBuffer(code);
  const buffer: string[] = [];

  while (true) {
    const ch = inputBuffer.nextChar();
    if (ch === null) {
      break;
    }
    buffer.push(ch);
  }

  const tokens: Token[] = [];
  const errors: LexerError[] = [];

  for (const tok of lex(code, language)) {
    const token: Token = {
      type: tok.type,
      value: tok.value,
      line: tok.line,
      column: tok.column,
      category: tok.category,
      ...(tok.message !== undefined ? { message: tok.message } : {}),
    };
    tokens.push(token);

    if (tok.type === "ERROR" || tok.category === "error") {
      errors.push({
        value: tok.value,
        line: tok.line,
        column: tok.column,
        message:
          tok.message ??
          `Unexpected token ${JSON.stringify(tok.value)} at line ${tok.line}, column ${tok.column}`,
      });
    }
  }

  return { buffer, tokens, errors };
}

function summarizeLexerErrors(errors: LexerError[]): {
  errorCount: number;
  firstError: { line: number; column: number; value: string; message: string } | null;
  error: string | null;
} {
  const first = errors[0] ?? null;
  if (!first) {
    return { errorCount: 0, firstError: null, error: null };
  }

  const baseMessage = /at line \d+/i.test(first.message)
    ? first.message
    : `${first.message} at line ${first.line}, column ${first.column}`;
  const error =
    errors.length > 1
      ? `${baseMessage} (+${errors.length - 1} more)`
      : baseMessage;

  return {
    errorCount: errors.length,
    firstError: {
      line: first.line,
      column: first.column,
      value: first.value,
      message: first.message,
    },
    error,
  };
}

app.post("/run", (req, res) => {
  const code = typeof req.body?.code === "string" ? req.body.code : "";
  const rawLang = req.body?.language;
  const language: SupportedLanguage = isSupportedLanguage(rawLang)
    ? rawLang
    : "python";

  const { buffer, tokens, errors } = tokenizeCode(code, language);
  const parseResult = parse(tokens, language);
  const summary = summarizeLexerErrors(errors);

  res.status(200).json({
    language,
    buffer,
    tokens,
    errors,
    errorCount: summary.errorCount,
    firstError: summary.firstError,
    error: summary.error,
    ast: parseResult.ast,
    parserSupported: parseResult.supported,
    parseError: parseResult.error,
  });
});

app.post("/parse", (req, res) => {
  const code = typeof req.body?.code === "string" ? req.body.code : "";
  const rawLang = req.body?.language;
  const language: SupportedLanguage = isSupportedLanguage(rawLang)
    ? rawLang
    : "python";

  const { tokens, errors } = tokenizeCode(code, language);
  const parseResult = parse(tokens, language);
  const summary = summarizeLexerErrors(errors);

  res.status(200).json({
    language,
    tokens,
    errors,
    errorCount: summary.errorCount,
    firstError: summary.firstError,
    error: summary.error,
    ast: parseResult.ast,
    parserSupported: parseResult.supported,
    parseError: parseResult.error,
  });
});

app.listen(PORT, HOST, () => {
  console.log(`Server running at http://${HOST}:${PORT}`);
});
