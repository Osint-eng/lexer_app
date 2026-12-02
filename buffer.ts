export interface BufferEntry {
  char: string;
  index: number;
}

export class InputBuffer {
  private readonly text: string;
  private readonly entries: BufferEntry[];
  private pos: number = 0;

  constructor(text: string) {
    this.text = text;
    this.entries = [];

    let utf16Index = 0;
    for (const ch of text) {
      this.entries.push({ char: ch, index: utf16Index });
      utf16Index += ch.length;
    }
  }

  getText(): string {
    return this.text;
  }

  nextChar(): BufferEntry | null {
    if (this.pos < this.entries.length) {
      const entry = this.entries[this.pos];
      this.pos += 1;
      return entry;
    }
    return null;
  }

  getBuffer(): BufferEntry[] {
    return this.entries;
  }
}
