// VIA 12 / Studio v1. Only access the vendor-defined Raw HID collection.
const equal = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const copy = (x) => JSON.parse(JSON.stringify(x));
const defaults = () => ({ rows: [1, 2, 3, 4], term: 55, combos: [] });
function validate(p) {
  const word = (x) => Number.isInteger(x) && x >= 0 && x <= 65535;
  if (
    !p ||
    !Array.isArray(p.layers) ||
    !p.layers.length ||
    p.layers.length > 8 ||
    !p.layers.every((l) => Array.isArray(l) && l.length === 48 && l.every(word))
  )
    throw Error("Keyball39 の配列形式ではありません");
  const e = p.extra;
  if (e === null) return;
  if (
    !e ||
    !Array.isArray(e.rows) ||
    e.rows.length !== 4 ||
    !e.rows.every((n) => word(n) && n <= 6) ||
    !word(e.term) ||
    e.term < 15 ||
    e.term > 200 ||
    !Array.isArray(e.combos) ||
    e.combos.length > 8 ||
    !e.combos.every(
      (c) =>
        Array.isArray(c) &&
        c.length === 3 &&
        c.every((n) => word(n) && n > 1) &&
        c[0] !== c[1],
    )
  )
    throw Error("拡張設定の形式が正しくありません");
  if (
    new Set(e.combos.map(([a, b]) => [a, b].sort().join())).size !==
    e.combos.length
  )
    throw Error("同じ組み合わせが登録済みです");
}
function encode(e) {
  let a = [57, e.term, ...e.rows];
  for (const n of e.combos.flat()) a.push(n >> 8, n & 255);
  return a.concat(Array(54 - a.length).fill(0));
}
function decode(a) {
  if (a[0] !== 57) throw Error("拡張データを確認できません");
  let combos = [];
  for (let i = 6; i < 54 && a[i] + a[i + 1]; i += 6)
    combos.push([0, 2, 4].map((j) => 256 * a[i + j] + a[i + j + 1]));
  return { rows: a.slice(2, 6), term: a[1], combos };
}
function changes(base, p) {
  let result = [];
  p.layers.forEach((l, i) =>
    l.forEach((k, j) => {
      if (k !== base?.layers[i]?.[j]) result.push([i, j, k]);
    }),
  );
  return result;
}
class Keyboard {
  constructor(device) {
    this.device = device;
  }
  static async connect() {
    if (!navigator.hid)
      throw Error("WebHID対応のPC版 Chrome / Edge で開いてください");
    const [d] = await navigator.hid.requestDevice({
      filters: [
        { vendorId: 0x5957, productId: 0x200, usagePage: 0xff60, usage: 0x61 },
      ],
    });
    if (!d) throw Error("接続をキャンセルしました");
    if (!d.opened) await d.open();
    return new Keyboard(d);
  }
  async query(req) {
    const d = this.device,
      packet = new Uint8Array(32);
    packet.set(req);
    return new Promise((ok, fail) => {
      function finish(err, data) {
        clearTimeout(timer);
        d.removeEventListener("inputreport", read);
        err ? fail(err) : ok(data);
      }
      function read(ev) {
        let a = Array.from(
          new Uint8Array(
            ev.data.buffer,
            ev.data.byteOffset,
            ev.data.byteLength,
          ),
        );
        if (ev.reportId !== 0 || a.length !== 32) return;
        if (a[0] === req[0] || a[0] === 255) finish(null, a);
      }
      const timer = setTimeout(
        () =>
          finish(
            Error("応答がありません。Remapなどを閉じて再接続してください"),
          ),
        1800,
      );
      d.addEventListener("inputreport", read);
      d.sendReport(0, packet).catch((err) => finish(err));
    });
  }
  async ack(...req) {
    let r = await this.query(req);
    if (!equal(r.slice(0, req.length), req))
      throw Error("応答不一致のため停止しました");
    return r;
  }
  async macroUsage() {
    // Count only. Never persist macro data in the project or backup.
    const slots = (await this.ack(12))[1],
      r = await this.ack(13);
    const size = r[1] * 256 + r[2];
    if (!slots || size > 4096 || slots > size) return null;
    let found = 0,
      used = null,
      last;
    for (let i = 0; i < size; i += 28) {
      const n = Math.min(28, size - i),
        a = await this.ack(14, i >> 8, i & 255, n);
      for (let j = 0; j < n; j++) {
        last = a[4 + j];
        if (!last && ++found === slots) used = i + j + 1;
      }
    }
    return last === 0 && used ? { size, slots, used } : null;
  }
  async read() {
    const version = await this.ack(1);
    if (version[1] || version[2] !== 12)
      throw Error("VIA protocol 12 のみ対応しています");
    const n = (await this.ack(17))[1];
    if (!n || n > 8) throw Error("対応外のレイヤー数です");
    const layers = [];
    for (let i = 0; i < n; i++) {
      let l = [];
      for (let pos = i * 96; pos < (i + 1) * 96; pos += 24) {
        let r = await this.ack(18, pos >> 8, pos & 255, 24);
        for (let j = 4; j < 28; j += 2) l.push(256 * r[j] + r[j + 1]);
      }
      layers.push(l);
    }
    let extra = null;
    const id = n === 8 ? await this.query([243, 57, 0, 0]) : [];
    this.variant = equal(id.slice(0, 6), [243, 57, 0, 0, 75, 83]) ? id[6] : 0;
    if (this.variant === 1 || this.variant === 2) {
      let a = [];
      for (let i = 0; i < 3; i++)
        a.push(...(await this.ack(243, 57, 1, i)).slice(4, 22));
      extra = decode(a);
    }
    let p = { layers, extra };
    validate(p);
    return p;
  }
  async write(base, p) {
    validate(p);
    if (
      !base ||
      base.layers.length !== p.layers.length ||
      !!base.extra !== !!p.extra
    )
      throw Error("実機と構成が一致しません");
    if (!equal(await this.read(), base))
      throw Error("接続後に実機の設定が変化しました。再接続してください");
    for (const [l, j, k] of changes(base, p)) {
      let pos = [l, Math.floor(j / 6), j % 6],
        key = [k >> 8, k & 255];
      await this.ack(5, ...pos, ...key);
      let r = await this.ack(4, ...pos);
      if (!equal(r.slice(4, 6), key))
        throw Error("キーの書き込み確認に失敗しました");
    }
    if (!equal(base.extra, p.extra)) {
      let a = encode(p.extra);
      for (let i = 0; i < 3; i++)
        await this.ack(243, 57, 2, i, ...a.slice(i * 18, i * 18 + 18));
      await this.ack(243, 57, 3, 0);
    }
    if (!equal(await this.read(), p))
      throw Error("書き込み後の照合に失敗しました");
  }
}
