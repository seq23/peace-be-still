// Proof only: each Node process's wall clock starts at FAKE_NOW (ISO, UTC) and runs on from there.
const at = process.env.FAKE_NOW;
if (at) {
  const Real = Date;
  const offset = Real.parse(at) - Real.now();
  const now = () => Real.now() + offset;
  class Fake extends Real {
    constructor(...args) { if (args.length) super(...args); else super(now()); }
    static now() { return now(); }
    static [Symbol.hasInstance](value) { return value instanceof Real; }
  }
  globalThis.Date = Fake;
}
