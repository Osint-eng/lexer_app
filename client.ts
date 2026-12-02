import { BufferEntry, InputBuffer } from "./buffer.js";
import { isSupportedLanguage, lex, SupportedLanguage, Token } from "./lexer.js";
import { parse, ProgramNode } from "./parser.js";

export { InputBuffer, isSupportedLanguage, lex, parse };
export type { BufferEntry, ProgramNode, SupportedLanguage, Token };

export interface LexerError {
  value: string;
  line: number;
  column: number;
  message: string;
}

export interface AnalysisResult {
  language: SupportedLanguage;
  buffer: BufferEntry[];
  tokens: Token[];
  errors: LexerError[];
  errorCount: number;
  firstError: LexerError | null;
  error: string | null;
  ast: ProgramNode | null;
  parserSupported: boolean;
  parseError: string | null;
}

function summarizeLexerErrors(errors: LexerError[]): {
  errorCount: number;
  firstError: LexerError | null;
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
    firstError: { ...first },
    error,
  };
}

export function analyzeCode(
  code: string,
  rawLanguage: unknown = "python",
): AnalysisResult {
  const language: SupportedLanguage = isSupportedLanguage(rawLanguage)
    ? rawLanguage
    : "python";

  const inputBuffer = new InputBuffer(code);
  const tokens: Token[] = [];
  const errors: LexerError[] = [];

  for (const tok of lex(inputBuffer, language)) {
    tokens.push(tok);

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

  const parseResult = parse(tokens, language);
  const summary = summarizeLexerErrors(errors);

  return {
    language,
    buffer: inputBuffer.getBuffer(),
    tokens,
    errors,
    errorCount: summary.errorCount,
    firstError: summary.firstError,
    error: summary.error,
    ast: parseResult.ast,
    parserSupported: parseResult.supported,
    parseError: parseResult.error,
  };
}
