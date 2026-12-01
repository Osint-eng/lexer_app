import express from "express";
import path from "path";
import { fileURLToPath } from "url";
import { InputBuffer } from "./buffer.js";
import { isSupportedLanguage, lex, SupportedLanguage, Token } from "./lexer.js";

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

app.post("/run", (req, res) => {
  const code = typeof req.body?.code === "string" ? req.body.code : "";
  const rawLang = req.body?.language;
  const language: SupportedLanguage = isSupportedLanguage(rawLang)
    ? rawLang
    : "python";

  const buffer = new InputBuffer(code);
  const bufferStream: string[] = [];

  while (true) {
    const ch = buffer.nextChar();
    if (ch === null) {
      break;
    }
    bufferStream.push(ch);
  }

  try {
    const tokens: Token[] = [];
    for (const tok of lex(code, language)) {
      tokens.push({
        type: tok.type,
        value: tok.value,
        line: tok.line,
        column: tok.column,
        category: tok.category,
      });
    }

    res.json({
      language,
      buffer: bufferStream,
      tokens,
    });
  } catch (err) {
    res.status(400).json({
      error: err instanceof Error ? err.message : "Lexer error",
      language,
      buffer: bufferStream,
      tokens: [],
    });
  }
});

app.listen(PORT, HOST, () => {
  console.log(`Server running at http://${HOST}:${PORT}`);
});
