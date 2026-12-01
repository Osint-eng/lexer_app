export class InputBuffer {
  private readonly chars: string[];
  private pos: number = 0;
  private readonly bufferOutput: string[] = [];

  constructor(text: string) {
    this.chars = Array.from(text);
  }

  nextChar(): string | null {
    if (this.pos < this.chars.length) {
      const ch = this.chars[this.pos];
      this.bufferOutput.push(ch);
      this.pos += 1;
      return ch;
    }
    return null;
  }

  getBuffer(): string[] {
    return this.bufferOutput;
  }
}
