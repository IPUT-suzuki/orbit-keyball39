function stat(title, n, max, note) {
  return (
    '<div class="stat"><div class="row"><b>' +
    title +
    "</b>" +
    gap +
    n +
    " / " +
    max +
    ' B</div><progress value="' +
    n +
    '" max="' +
    max +
    '"></progress><p>' +
    note +
    "</p></div>"
  );
}
let macros = null,
  showOLED = false;
function usage() {
  const n = p.layers.length,
    m = p.extra.combos.length;
  return (
    '<div class="grid"><div class="panel pad"><h2>編集中の設定</h2><p>1 層は 8 行 × 6 列 × 2 バイト。未使用位置と透明キーも含みます。</p>' +
    stat(
      "配列データ",
      96 * n,
      768,
      n +
        " 層分。Studio の残り " +
        (8 - n) +
        " 層。実機の上限は " +
        (base ? base.layers.length + " 層" : "未確認") +
        "。",
    ) +
    stat(
      "コンボ・OLED",
      6 + 6 * m,
      54,
      "共通設定 6 B とコンボ 1 組あたり 6 B。あと " + (8 - m) + " 組。",
    ) +
    (kb && macros
      ? stat(
          "実機のマクロ領域",
          macros.used,
          macros.size,
          "残り " +
            (macros.size - macros.used) +
            " B。終端 " +
            macros.slots +
            " B を含む。マクロ内容は JSON に保存しません。",
        )
      : "") +
    "<h3>実機の確認範囲</h3><p>" +
    (base
      ? base.extra
        ? "Studio v1 応答あり。ビルドの選択で両版の使用量を比較できます。"
        : "VIA 12 ・ キーマップ " +
          base.layers.length * 96 +
          " B を読み取りました。現在のファームウェアの Flash / RAM 空きは取得できません。"
      : "未接続です。右の値は同梱ビルドの実測値です。") +
    "</p></div>" +
    '<div class="panel pad"><div class="row"><h2>ATmega32U4</h2>' +
    gap +
    '<select aria-label="ビルド" onchange="showOLED=this.value===&apos;1&apos;;render()">' +
    opts(
      [
        [0, "Lite ・ OLED なし"],
        [1, "OLED あり"],
      ],
      +showOLED,
    ) +
    "</select></div>" +
    stat(
      "Flash",
      showOLED ? 27128 : 23224,
      28672,
      "空き " +
        (showOLED ? "1,544" : "5,448") +
        " B。ブートローダー 4 KiB を除外。",
    ) +
    stat(
      "静的 RAM",
      showOLED ? 1351 : 751,
      2560,
      "残り " +
        (showOLED ? "1,209" : "1,809") +
        " B はスタック等と共有。動作中の最小空き量は未測定。",
    ) +
    stat(
      "EEPROM 固定領域",
      863,
      1024,
      "システム 41 B、配列 768 B、拡張 54 B。残り 161 B は VIA マクロ領域。自由領域は 0 B。",
    ) +
    "<small>設定枠は事前に確保されます。編集しても Flash や静的 RAM のサイズは変わりません。</small></div></div>" +
    '<div class="panel pad"><h2>応答速度とファームウェア</h2><p>USB ポーリング設定 1 ms ・ キー別の即時判定と 5 ms のチャタリング抑制 ・ ' +
    (showOLED ? "OLED 10 Hz" : "OLED 無効") +
    " ・ RGB 無効。コンボ判定は " +
    p.extra.term +
    ' ms。これらは設定値で、実測遅延ではありません。</p><p class="warn">初回導入専用。ATmega32U4 / 16 MHz / Caterina の Keyball39 専用です。左右の機種とブートローダーを確認し、元のファームと設定を確保してください。導入で配列・マクロ等が初期化されます。</p><p>配列 JSON を保存 → USB を外して左右を分離 → QMK Toolbox で左右に同じ HEX を個別に書き込み → 電源を切って再接続 → このアプリで接続し JSON を読み込みます。既存のマクロ内容は復元されません。</p><a class="btn" href="firmware/keyball_keyball39_' +
    (showOLED ? "studio" : "orbitlite") +
    '.hex" download>Studio ' +
    (showOLED ? "OLED" : "Lite") +
    ' HEX を保存</a>　<a href="README.md">説明書</a></div>'
  );
}
function render() {
  layer = Math.min(layer, p.layers.length - 1);
  $("nav").innerHTML = pages
    .map((t, i) =>
      btn(
        '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="' +
          icons[i] +
          '"/></svg>' +
          t,
        "go(" + i + ")",
        i === page ? "sel" : "",
      ),
    )
    .join("");
  $("view").innerHTML =
    (page === 2 && kb?.variant === 2
      ? '<p class="warn">Lite 版では行設定が保存されても表示されません。OLED 駆動処理は無効です。</p>'
      : "") +
    (page < 2 ? board() : "") +
    [palette, combos, oled, usage][page]() +
    ((page === 1 || page === 2) && !base?.extra
      ? '<p class="warn">拡張設定の書き込みには Studio v1 が必要です。JSON への保存はできます。 ' +
        btn("導入手順", "go(3)") +
        "</p>"
      : "");
  $("connect").textContent = kb ? "切断" : "USB 接続";
  $("status").className = kb ? "on" : "";
  $("status").textContent = kb
    ? (base.extra
        ? kb.variant === 2
          ? "Studio Lite"
          : "Studio OLED"
        : "VIA 12") +
      " ・ " +
      base.layers.length +
      " 層"
    : "オフライン";
  $("undo").disabled = !historyList.length;
  const n = base ? changes(base, p).length : 0,
    ext = !equal(origin.extra, p.extra);
  $("save").disabled = !kb || !(n || (ext && base.extra));
  $("save").textContent = "↑　書き込む" + (n ? " (" + n + ")" : "");
  $("usage").textContent =
    "配列 " +
    p.layers.length * 96 +
    " B　/　コンボ " +
    p.extra.combos.length +
    " 枠　›";
  msg(
    !kb
      ? dirty()
        ? "オフライン編集中です。接続前に JSON を保存してください。"
        : "保存済みの初期配列です。USB 接続で実機から読み取ります。"
      : !base.extra && ext
        ? "コンボと OLED は未対応です。配列の変更だけ書き込めます。"
        : dirty()
          ? "未反映の変更があります。"
          : "実機の配列を読み込みました。",
  );
}
function modal(title, body) {
  $("dialog").innerHTML =
    "<h2>" + title + "</h2>" + body + "<br>" + btn("閉じる", "closeModal()");
  $("dialog").showModal();
}
function closeModal() {
  $("dialog").close();
}
function download(data, tag) {
  let a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }),
  );
  a.download = "keyball39-" + tag + "-" + Date.now() + ".json";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 3000);
}
function reset(data) {
  p = copy(data);
  p.extra ??= defaults();
  origin = copy(p);
  historyList = [];
  layer = selected = 0;
  pair = [];
  render();
}
async function disconnect() {
  let dev = kb?.device;
  kb = base = null;
  if (dev?.opened) await dev.close().catch(() => {});
  render();
  msg("切断しました。編集内容はこの画面に残っています。");
}
async function exclusive(fn) {
  if (document.body.inert) return;
  document.body.inert = true;
  document.body.classList.add("busy");
  try {
    await fn();
  } catch (e) {
    msg(e.message);
  } finally {
    document.body.inert = false;
    document.body.classList.remove("busy");
  }
}
$("connect").onclick = () =>
  exclusive(async () => {
    if (kb) return disconnect();
    if (dirty() && !confirm("現在の編集内容を破棄して実機を読み取りますか？"))
      return;
    const conn = await Keyboard.connect();
    try {
      const state = await conn.read();
      const loc = (await conn.ack(2, 2))[5] & 3;
      if (loc === 1 || loc === 2) ball = loc;
      macros = await conn.macroUsage().catch(() => null);
      showOLED = conn.variant === 1;
      kb = conn;
      base = state;
      reset(base);
    } catch (e) {
      await conn.device.close();
      throw e;
    }
  });
navigator.hid?.addEventListener("disconnect", (ev) => {
  if (ev.device === kb?.device) disconnect();
});
$("save").onclick = () => {
  let diff = changes(base, p),
    ext = base.extra && !equal(p.extra, base.extra);
  let lines = diff
    .slice(0, 8)
    .map(
      ([l, j, k]) =>
        "L" +
        l +
        " · " +
        Math.floor(j / 6) +
        "," +
        (j % 6) +
        "　" +
        label(base.layers[l][j]) +
        " → " +
        label(k),
    )
    .join("<br>");
  modal(
    "実機への書き込み",
    "<p>配列 " +
      diff.length +
      " 件" +
      (ext ? "、コンボと OLED の設定" : "") +
      "を変更します。キーを離したままお待ちください。</p>" +
      lines +
      (diff.length > 8 ? "<br>ほか " + (diff.length - 8) + " 件" : "") +
      (!base.extra && !equal(origin.extra, p.extra)
        ? '<p class="warn">拡張設定は書き込まれません。</p>'
        : "") +
      "<p>変更前の設定を JSON でダウンロードし、書き込み後に読み戻して照合します。</p>" +
      btn("保存して書き込む", "commit()", "primary"),
  );
};
function commit() {
  closeModal();
  exclusive(async () => {
    const target = {
      layers: copy(p.layers),
      extra: base.extra ? copy(p.extra) : null,
    };
    download(base, "before");
    msg("書き込みと照合中…");
    try {
      await kb.write(base, target);
    } catch (e) {
      await disconnect();
      throw Error(
        e.message + " 一部反映の可能性があります。再接続して確認してください。",
      );
    }
    base = target;
    origin = copy(target);
    origin.extra ??= defaults();
    render();
    msg(
      "書き込みと照合が完了しました。" +
        (dirty() ? "拡張設定は未反映です。" : ""),
    );
  });
}
$("undo").onclick = () => {
  if (historyList.length) {
    p = historyList.pop();
    pair = [];
    render();
  }
};
$("usage").onclick = () => go(3);
$("files").onclick = () =>
  modal(
    "ファイル",
    "<p>JSON には配列と対応する拡張設定を保存します。マクロ本体とファームウェアは含みません。</p>" +
      btn("編集中の設定を保存", "download(p,'draft');closeModal()") +
      btn(
        "実機の設定を保存",
        "download(base,'backup');closeModal()",
        "",
        !base,
      ) +
      btn("JSON を読み込む", "closeModal();$('file').click()") +
      btn("ファームウェア情報", "closeModal();go(3)"),
  );
$("file").onchange = async (ev) => {
  try {
    const f = ev.target.files[0];
    if (!f) return;
    if (f.size > 100000) throw Error("ファイルが大きすぎます");
    const src = JSON.parse(await f.text());
    validate(src);
    if (kb && src.layers.length > base.layers.length)
      throw Error("レイヤー数が実機の上限を超えています");
    const e = src.extra;
    edit(() => {
      if (kb) src.layers.forEach((l, i) => (p.layers[i] = l));
      else p.layers = src.layers;
      if (e) p.extra = { rows: e.rows, term: e.term, combos: e.combos };
    });
    pair = [];
    render();
    msg(
      "読み込みました。既存の上位レイヤーは接続時に保持されます。書き込みは未実行です。",
    );
  } catch (e) {
    msg(e.message);
  } finally {
    ev.target.value = "";
  }
};
window.addEventListener("beforeunload", (e) => {
  if (dirty()) {
    e.preventDefault();
    e.returnValue = true;
  }
});
render();
