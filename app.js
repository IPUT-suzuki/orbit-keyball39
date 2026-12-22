const $ = (id) => document.getElementById(id),
  range = (n, start = 0) => Array.from({ length: n }, (_, i) => i + start);
const names = {
  0: "なし",
  1: "▽",
  40: "Enter",
  41: "Esc",
  42: "BS",
  43: "Tab",
  44: "Space",
  49: "\\",
  50: "#",
  57: "Caps",
  70: "PrtSc",
  71: "ScrLk",
  72: "Pause",
  73: "Ins",
  74: "Home",
  75: "PgUp",
  76: "Del",
  77: "End",
  78: "PgDn",
  79: "→",
  80: "←",
  81: "↓",
  82: "↑",
  144: "かな",
  145: "英数",
  0x7700: "M0",
  0x7e00: "KB RST",
  0x7e01: "保存",
  0x7e02: "CPI+",
  0x7e03: "CPI−",
  0x7e06: "Scroll",
  0x7e07: "Scr MO",
  0x7e0a: "Auto",
  0x7e0b: "＋50ms",
  0x7e0c: "−50ms",
  0x5080: "LM(4)",
  0x2291: "英数 / S",
};
function seq(start, arr) {
  Array.from(arr).forEach((v, i) => (names[i + start] = v));
}
seq(4, "ABCDEFGHIJKLMNOPQRSTUVWXYZ1234567890");
seq(45, "-=[]");
seq(51, ";'\x60,./");
seq(
  58,
  range(12, 1).map((i) => "F" + i),
);
seq(224, ["Ctrl", "Shift", "Alt", "Win", "RCtrl", "RShift", "RAlt", "RWin"]);
seq(
  209,
  range(5, 1).map((i) => "Btn" + i),
);
const hex = (k) => "0x" + k.toString(16).toUpperCase().padStart(4, "0");
const isLT = (k) => k >> 12 === 4;
function nameOf(k) {
  if (names[k]) return names[k];
  if (isLT(k)) return nameOf(k & 255) + " / L" + ((k >> 8) & 15);
  for (let [n, t] of [
    [0x5220, "MO"],
    [0x5260, "TG"],
    [0x5200, "TO"],
  ])
    if (k >= n && k < n + 8) return t + "(" + (k - n) + ")";
  if (k > 255 && k < 0x4000 && names[k & 255])
    return (
      (k >= 0x2000 ? "Hold " : "") +
      ["C", "S", "A", "W"].filter((_, i) => k & (256 << i)).join("") +
      "+" +
      names[k & 255]
    );
  return hex(k);
}
const esc = (v) =>
  String(v)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const label = (k) => esc(nameOf(k));
const pages = ["キーマップ", "コンボ", "OLED 表示", "容量・性能"];
const icons = [
  "M2 5h20v14H2z M5 9h2m2 0h2m2 0h2m2 0h2M5 12h2m2 0h2m2 0h2m2 0h2M8 15h8",
  "M9 9V6a3 3 0 1 0-3 3h12a3 3 0 1 0-3-3v12a3 3 0 1 0 3-3H6a3 3 0 1 0 3 3Z",
  "M2 4h20v13H2z M12 17v3M8 20h8M6 9h6m-6 4h10",
  "M3 20v-6h4v6zM10 20V9h4v11zM17 20V4h4v16z",
];
const btn = (t, fn, cl = "", off = false) =>
  '<button class="' +
  cl +
  '" onclick="' +
  fn +
  '" ' +
  (off ? "disabled" : "") +
  ">" +
  t +
  "</button>";
const opts = (list, val) =>
  list
    .map(
      ([n, t]) =>
        '<option value="' +
        n +
        '" ' +
        (n === val ? "selected" : "") +
        ">" +
        esc(t) +
        "</option>",
    )
    .join("");
const options = (list, val) =>
  opts(
    list.map((i) => [i, nameOf(i)]),
    val,
  );
const gap = '<span class="grow"></span>';
let p = { layers: copy(initial.slice(0, 6)), extra: defaults() },
  base = null,
  kb = null,
  origin = copy(p);
let page = 0,
  layer = 0,
  selected = 0,
  ball = 1,
  tab = 0,
  pair = [],
  historyList = [],
  output = 41;
const msg = (t) => ($("message").textContent = t);
const dirty = () => !equal(origin, p);
function edit(fn) {
  const prev = copy(p);
  try {
    fn();
    validate(p);
  } catch (e) {
    p = prev;
    msg(e.message);
    return;
  }
  if (!equal(p, prev)) {
    historyList.push(prev);
    if (historyList.length > 100) historyList.shift();
  }
  render();
}
function go(i) {
  page = i;
  pair = [];
  render();
}
function pick(j) {
  if (page === 1) {
    const k = p.layers[layer][j];
    if (k < 2) return msg("透明・無効キーは選べません");
    pair = pair.includes(k)
      ? pair.filter((x) => x !== k)
      : [...pair.slice(-1), k];
  } else selected = j;
  render();
}
function shiftLayer(i) {
  layer = i;
  pair = [];
  render();
}
function addLayer() {
  if (p.layers.length >= 8) return;
  if (kb)
    return modal(
      "レイヤーを増やす",
      "<p>現在の実機は " +
        p.layers.length +
        " 層です。Studio ファームウェアの導入後は 8 層すべてが表示されます。オフラインでは追加した配列を JSON に保存できます。</p>" +
        btn("導入手順", "closeModal();go(3)", "primary"),
    );
  edit(() => p.layers.push(Array(48).fill(1)));
  shiftLayer(p.layers.length - 1);
}
function board() {
  let html = "";
  for (let side of [0, 1]) {
    const hasBall = ball === (side ? 1 : 2);
    for (let r = 0; r < 4; r++)
      for (let c = 0; c < (r === 3 ? 6 : 5); c++) {
        if (hasBall && r === 3 && c >= 1 && c <= 3) continue;
        let x = r === 3 ? [0, 1, 2, 3.12, 4.25, 5.39][c] : c;
        let y =
          r === 3
            ? [3.65, 3.36, 3.2, 3.4, 3.69, 3.96][c]
            : r * 1.04 + [0.53, 0.22, 0, 0.11, 0.24][c];
        let j = side * 24 + r * 6 + c,
          k = p.layers[layer][j],
          lt = isLT(k),
          t = lt ? label(k & 255) : label(k);
        let angle = (side ? -1 : 1) * (r === 3 && c > 3 ? (c - 3) * 10 : 0);
        html +=
          '<button title="' +
          j +
          " · " +
          hex(k) +
          '" class="key ' +
          (lt ? "lt" : k < 2 ? "blank" : r === 3 || k >= 224 ? "mod" : "") +
          (t.length > 2 ? " long" : "") +
          ((page === 1 ? pair.includes(k) : selected === j) ? " chosen" : "") +
          '" style="left:' +
          ((side ? 13.08 - x : x) / 14) * 100 +
          "%;top:" +
          (y / 4.95) * 100 +
          "%;transform:rotate(" +
          angle +
          'deg)" onclick="pick(' +
          j +
          ')">' +
          t +
          (lt ? "<small>HOLD L" + ((k >> 8) & 15) + "</small>" : "") +
          "</button>";
      }
    if (hasBall)
      html +=
        '<div class="ball" style="' +
        (side ? "right" : "left") +
        ':9.3%"></div>';
  }
  return (
    '<div class="panel"><div class="layers row"><b>レイヤー</b>' +
    p.layers
      .map((_, i) =>
        btn(i, "shiftLayer(" + i + ")", layer === i ? "active" : ""),
      )
      .join("") +
    (p.layers.length < 8 ? btn("＋", "addLayer()") : "") +
    gap +
    '<select aria-label="ボール位置" onchange="ball=+this.value;selected=0;pair=[];render()">' +
    opts(
      [
        [1, "右トラックボール"],
        [2, "左トラックボール"],
      ],
      ball,
    ) +
    '</select></div><div class="board"><div class="deck">' +
    html +
    '</div></div><div class="hint row">' +
    (page === 1
      ? "同時に押すキーを2つ選択してください。"
      : '<span class="badge">L' +
        layer +
        "</span> 選択中　<kbd>" +
        label(p.layers[layer][selected]) +
        "</kbd> " +
        hex(p.layers[layer][selected]) +
        gap +
        "▽ 下のレイヤーを使用　・　HOLD 長押し") +
    "</div></div>"
  );
}
function assign(k) {
  edit(() => {
    p.layers[layer][selected] = k;
  });
}
function raw() {
  let s = $("raw").value.trim();
  if (!/^(0x)?[0-9a-f]{1,4}$/i.test(s))
    return msg("16進数を4桁以内で指定してください");
  assign(parseInt(s, 16));
}
const basics = range(53, 4),
  mods = range(8, 224),
  special = [0, 1, 57, ...range(25, 58), 144, 145],
  mouse = [
    ...range(5, 209),
    0x7e01,
    0x7e02,
    0x7e03,
    0x7e06,
    0x7e07,
    0x7e0a,
    0x7e0b,
    0x7e0c,
  ];
function palette() {
  let ls = range(p.layers.length),
    bins = [
      basics,
      [...mods, ...special],
      ls.flatMap((i) => [0x5220 + i, 0x5260 + i, 0x5200 + i]),
      mouse,
      [],
    ];
  let tools = [
    "",
    "",
    '<p>MO は押している間、TG はオン・オフ、TO は移動。LT で短押しと長押しを使い分けます。</p><div class="row">短押し<select id="tap">' +
      options([...basics, ...special.slice(2)], 44) +
      '</select>長押し<select id="hold">' +
      opts(
        ls.map((x) => [x, "Layer " + x]),
        1,
      ) +
      "</select>" +
      btn(
        "LT を割り当てる",
        "assign(16384+256*Number($('hold').value)+Number($('tap').value))",
        "tint",
      ) +
      "</div><br>",
    "<p>ボタン 1〜5、CPI 調整、スクロール切り替え、長押しスクロール。Auto は自動マウスレイヤー切替、±50ms はその時間調整です。保存は Keyball 本体の設定保存キーです。</p>",
    '<div class="row"><select id="modifier">' +
      opts(
        [
          [256, "Ctrl"],
          [512, "Shift"],
          [1024, "Alt"],
          [2048, "Win"],
          [2560, "Win + Shift"],
        ],
        256,
      ) +
      '</select> + <select id="shortcut">' +
      options(basics, 6) +
      "</select>" +
      btn(
        "割り当てる",
        "assign(Number($(\'modifier\').value)+Number($(\'shortcut\').value))",
      ) +
      gap +
      'QMK 16進数 <input id="raw" size="7" maxlength="6" value="' +
      hex(p.layers[layer][selected]) +
      '">' +
      btn("適用", "raw()") +
      "</div>",
  ];
  return (
    '<div class="panel pad"><div class="row"><h2>キーを割り当てる</h2>' +
    gap +
    btn("透明 ▽", "assign(1)") +
    btn("無効", "assign(0)") +
    '</div><div class="tabs row">' +
    ["基本キー", "修飾・機能", "レイヤー", "マウス", "ショートカット・コード"]
      .map((t, i) => btn(t, "tab=" + i + ";render()", i === tab ? "sel" : ""))
      .join("") +
    "</div>" +
    tools[tab] +
    '<div class="palette">' +
    bins[tab]
      .map((k) =>
        btn(
          label(k),
          "assign(" + k + ")",
          k === p.layers[layer][selected] ? "tint" : "",
        ),
      )
      .join("") +
    "</div></div>"
  );
}
function addCombo() {
  if (pair.length !== 2) return;
  edit(() => p.extra.combos.push([...pair, output]));
  pair = [];
  render();
}
function combos() {
  let e = p.extra;
  return (
    '<div class="panel pad"><div class="row"><h2>同時押し　' +
    e.combos.length +
    " / 8</h2>" +
    gap +
    '判定時間 <input aria-label="判定時間" type="range" min="15" max="200" value="' +
    e.term +
    '" oninput="$(\'ms\').textContent=this.value" onchange="edit(()=>p.extra.term=+this.value)"><b><span id="ms">' +
    e.term +
    '</span> ms</b></div><p>全レイヤーで同じキーコードの組に反応します。長押し付きのキーもそのまま登録できます。判定を長くすると単打の確定も遅くなります。</p><div class="row">' +
    [0, 1]
      .map(
        (i) =>
          "<kbd>" + (pair[i] ? label(pair[i]) : "キー " + (i + 1)) + "</kbd>",
      )
      .join(" ＋ ") +
    ' → <select aria-label="出力" onchange="output=+this.value">' +
    options(
      [
        ...basics,
        ...special.slice(2),
        ...mods,
        0x106,
        0x119,
        0x11d,
        0x116,
        0xa16,
      ],
      output,
    ) +
    "</select>" +
    btn(
      "＋ コンボを追加",
      "addCombo()",
      "primary",
      pair.length !== 2 || e.combos.length >= 8,
    ) +
    "</div>" +
    e.combos
      .map(
        ([a, b, c], i) =>
          '<div class="entry row"><kbd>' +
          label(a) +
          "</kbd> ＋ <kbd>" +
          label(b) +
          "</kbd> → <b>" +
          label(c) +
          "</b>" +
          gap +
          (![a, b].every((k) => p.layers.some((l) => l.includes(k)))
            ? "配列にないキーがあります"
            : "") +
          btn("削除", "edit(()=>p.extra.combos.splice(" + i + ",1))") +
          "</div>",
      )
      .join("") +
    "</div>"
  );
}
function oled() {
  let r = p.extra.rows,
    items = [
      "空白",
      "現在のレイヤー",
      "ボール感度（CPI）",
      "カーソル / スクロール",
      "Caps Lock",
      "最終キー ID（下位8ビット）",
      "Keyball ロゴ文字",
    ],
    demo = [
      "",
      "LAYER     " + layer,
      "CPI         500",
      "MODE      CURSOR",
      "CAPS      OFF",
      "KEY ID      41",
      "KEYBALL  /  39",
    ];
  return (
    '<div class="grid"><div class="panel pad"><h2>OLED の行設定</h2><p>USB 接続側の 128 × 32 OLED に表示する情報を選びます。</p>' +
    r
      .map(
        (v, i) =>
          '<div class="entry row">' +
          (i + 1) +
          " 行目" +
          gap +
          '<select onchange="edit(()=>p.extra.rows[' +
          i +
          ']=+this.value)">' +
          opts(
            items.map((t, n) => [n, t]),
            v,
          ) +
          "</select></div>",
      )
      .join("") +
    '</div><div class="panel pad"><h2>プレビュー</h2><div class="oled">' +
    r.map((i) => demo[i] || " ").join("\n") +
    "</div><p>数値は表示例です。反対側は標準ロゴです。100 ms 間隔で更新し、無操作時は60秒で消灯します。</p></div></div>"
  );
}
