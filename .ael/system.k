import ael
import ael.impl
import ael.ref

# docs/package-boundaries.md の直接依存のみ許可する。
_deps = {
    "config" = []
    "contracts" = []
    "registry" = []
    "transport" = ["contracts"]
    "bot" = ["registry","discord_js"]
    "voice" = ["discord_voice"]
    "backend" = ["contracts"]
    "elysia" = ["backend","contracts","elysia_framework"]
    "frontend" = ["contracts","transport"]
    "svelte" = ["frontend","svelte_framework"]
}
_packages = [name for name in _deps]
_targets = _packages + ["discord_js", "discord_voice", "elysia_framework", "svelte_framework", "tooling"]
_allowed = lambda owner: str {
    [ref.component(name) for name in _deps[owner]]
}
_denied = lambda owner: str {
    # voice は discord.js の VoiceBasedChannel を型として参照する。
    _types = ["discord_js"] if owner == "voice" else []
    [ref.component(name) for name in _targets if name != owner and name not in _deps[owner] and name not in _types]
}

ael.Decision("core_adapters") {
    title = "ADR 0001: コアとアダプターの分離"
    statement = "機能ごとに JSR パッケージを分け、フレームワークとの接続は専用アダプターに閉じ込める。"
    rationale = "利用者が必要な機能だけを導入でき、フレームワークの更新が無関係なコアへ波及しない。"
    governs = [ref.component(name) for name in _packages]
}

ael.Invariant("package_edges") {
    title = "依存方向の維持"
    statement = "各パッケージのマニフェストと実装は docs/package-boundaries.md の範囲でのみ他の Kit パッケージに依存する。"
    category = "consistency"
    scope = [ref.component(name) for name in _packages]
}
impl.Bind(ref.invariant("package_edges")) {
    verified_by = [impl.file("tests/package-boundaries.test.ts")]
}

ael.Component("config") {
    title = "設定の統合と検証"
    statement = "YAML、環境変数、秘密ファイルを読み込み、上書き後の設定をスキーマで検証する。"
    uses = _allowed("config")
    forbids = _denied("config")
    preserves = [ref.invariant("package_edges")]
}
impl.Bind(ref.component("config")) {
    owns = [impl.glob("packages/config/src/**")]
}

ael.Component("contracts") {
    title = "通信契約"
    statement = "HTTP とイベントのデータ形式、実行時検証、標準エラーを共有する。"
    uses = _allowed("contracts")
    forbids = _denied("contracts")
    preserves = [ref.invariant("package_edges")]
}
impl.Bind(ref.component("contracts")) {
    owns = [impl.glob("packages/contracts/src/**")]
}

ael.Component("registry") {
    title = "静的レジストリ"
    statement = "生成時にモジュールを検出し、静的 import を含む TypeScript を出力する。"
    uses = _allowed("registry")
    forbids = _denied("registry")
    preserves = [ref.invariant("package_edges")]
}
impl.Bind(ref.component("registry")) {
    owns = [impl.glob("packages/registry/src/**")]
}

ael.Component("transport") {
    title = "HTTP・SSE クライアント"
    statement = "Fetch による契約付きリクエストと SSE の解析、切断、再接続を管理する。"
    uses = _allowed("transport")
    forbids = _denied("transport")
    preserves = [ref.invariant("package_edges")]
}
impl.Bind(ref.component("transport")) {
    owns = [impl.glob("packages/transport/src/**")]
}

ael.Component("bot") {
    title = "Discord Bot"
    statement = "静的なコマンドとイベントを登録し、Discord クライアントの実行と終了を管理する。"
    uses = _allowed("bot")
    forbids = _denied("bot")
    preserves = [ref.invariant("package_edges")]
}
impl.Bind(ref.component("bot")) {
    owns = [impl.glob("packages/bot/src/**")]
}

ael.Component("voice") {
    title = "音声接続"
    statement = "一つの Guild の接続、Ready 待機、回復と破棄を管理する。再生やキューは利用側が持つ。"
    uses = _allowed("voice")
    forbids = _denied("voice")
    preserves = [ref.invariant("package_edges")]
}
impl.Bind(ref.component("voice")) {
    owns = [impl.glob("packages/voice/src/**")]
}

ael.Component("backend") {
    title = "HTTP サーバー基盤"
    statement = "Web 標準の Request と Response を使い、ルートの入出力検証、認証、SSE 配信を担う。"
    uses = _allowed("backend")
    forbids = _denied("backend")
    preserves = [ref.invariant("package_edges")]
}
impl.Bind(ref.component("backend")) {
    owns = [impl.glob("packages/backend/src/**")]
}

ael.Component("elysia") {
    title = "Elysia アダプター"
    statement = "Elysia から認証済みのリクエストと購読をバックエンドへ渡す。"
    uses = _allowed("elysia")
    forbids = _denied("elysia")
    preserves = [ref.invariant("package_edges")]
}
impl.Bind(ref.component("elysia")) {
    owns = [impl.glob("packages/elysia/src/**")]
}

ael.Component("frontend") {
    title = "フロントエンド基盤"
    statement = "通信結果とリアルタイム状態を UI から独立した購読可能な値として提供する。"
    uses = _allowed("frontend")
    forbids = _denied("frontend")
    preserves = [ref.invariant("package_edges")]
}
impl.Bind(ref.component("frontend")) {
    owns = [impl.glob("packages/frontend/src/**")]
}

ael.Component("svelte") {
    title = "Svelte アダプター"
    statement = "フロントエンドの購読と接続の寿命を Svelte ストアに接続する。"
    uses = _allowed("svelte")
    forbids = _denied("svelte")
    preserves = [ref.invariant("package_edges")]
}
impl.Bind(ref.component("svelte")) {
    owns = [impl.glob("packages/svelte/src/**")]
}

ael.Component("tooling") {
    title = "開発とリリース"
    statement = "Chromium での検証と、依存順に従った JSR の公開を実行する。"
}
impl.Bind(ref.component("tooling")) {
    owns = [impl.glob("scripts/**")]
    verified_by = [impl.file("tests/release.test.ts")]
}

ael.Component("discord_js") {
    title = "discord.js"
    statement = "外部パッケージ discord.js の API を提供する。"
    external = True
}
impl.Bind(ref.component("discord_js")) {
    packages = ["discord.js"]
}

ael.Component("discord_voice") {
    title = "@discordjs/voice"
    statement = "外部パッケージ @discordjs/voice の API を提供する。"
    external = True
}
impl.Bind(ref.component("discord_voice")) {
    packages = ["@discordjs/voice"]
}

ael.Component("elysia_framework") {
    title = "elysia"
    statement = "外部パッケージ elysia の API を提供する。"
    external = True
}
impl.Bind(ref.component("elysia_framework")) {
    packages = ["elysia"]
}

ael.Component("svelte_framework") {
    title = "svelte"
    statement = "外部パッケージ svelte の API を提供する。"
    external = True
}
impl.Bind(ref.component("svelte_framework")) {
    packages = ["svelte"]
}
