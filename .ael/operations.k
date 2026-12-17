import ael
import ael.impl
import ael.ref

ael.Operation(ref.component("transport"), "request") {
    title = "HTTP リクエスト"
    statement = "既定の fetch は globalThis に束縛し、注入関数は単独で呼ぶ。従来形式を変換した後も出力を検証する。"
}
impl.Bind(ref.component("transport").operation("request")) {
    code = [impl.symbol("HttpClient::request", file="packages/transport/src/http.ts")]
    verified_by = [
        impl.symbol("default_fetch_uses_the_global_receiver_and_injected_fetch_is_called_standalone", file="packages/transport/test/transport.test.ts")
        impl.symbol("legacy_normalization_cannot_bypass_the_output_schema", file="packages/transport/test/transport.test.ts")
    ]
}

ael.Operation(ref.component("config"), "secret") {
    title = "秘密ファイルの検査"
    statement = "既定では通常ファイル、0600、最終要素のリンク拒否、64 KiB 上限を適用し、開いた記述子から読み取る。"
}
impl.Bind(ref.component("config").operation("secret")) {
    code = [impl.symbol("readSecretFile", file="packages/config/src/secret-file.ts")]
    verified_by = [
        impl.symbol("secret_file_policy_dynamic_bindings_conflicts_and_cli", file="packages/config/test/config.test.ts")
    ]
}

ael.Operation(ref.component("contracts"), "event") {
    title = "イベント検証"
    statement = "イベントの型、バージョン、ペイロードを契約と照合する。"
}
impl.Bind(ref.component("contracts").operation("event")) {
    code = [impl.symbol("parseEventEnvelope", file="packages/contracts/src/events.ts")]
    verified_by = [
        impl.symbol("contracts::validates_event_type_version_and_payload", file="packages/contracts/test/contracts.test.ts")
    ]
}

ael.Operation(ref.component("backend"), "revoke") {
    title = "スコープの失効"
    statement = "指定したスコープの購読と未読データを破棄し、他のスコープへの配信を維持する。"
}
impl.Bind(ref.component("backend").operation("revoke")) {
    code = [impl.symbol("SseEventBroker::disconnectScope", file="packages/backend/src/sse.ts")]
    verified_by = [
        impl.symbol("disconnects_stalled_readers_and_revokes_only_the_selected_scope", file="packages/backend/test/sse.test.ts")
    ]
}

ael.Operation(ref.component("elysia"), "authenticate") {
    title = "リクエスト単位の認証"
    statement = "HTTP と SSE の認証結果はリクエスト間で共有しない。拒否時はハンドラーや購読処理を開始しない。"
}
impl.Bind(ref.component("elysia").operation("authenticate")) {
    code = [impl.symbol("createAuthenticatedElysiaApp", file="packages/elysia/src/adapter.ts")]
    verified_by = [
        impl.symbol("keeps_auth_local_to_http_and_sse_requests", file="packages/elysia/test/elysia.test.ts")
    ]
}

ael.Operation(ref.component("bot"), "buttons") {
    title = "本人限定の操作"
    statement = "所有者だけがページを操作でき、確定または取消を一度だけ受け付ける。"
}
impl.Bind(ref.component("bot").operation("buttons")) {
    code = [impl.symbol("OwnerButtons::handle", file="packages/bot/src/buttons.ts")]
    verified_by = [
        impl.symbol("owner_only_navigation_and_one_shot_confirmation", file="packages/bot/test/controls.test.ts")
    ]
}

ael.Operation(ref.component("registry"), "generate") {
    title = "静的モジュールの生成"
    statement = "既定エクスポートを決定的な順序の読み取り専用レジストリにまとめる。"
}
impl.Bind(ref.component("registry").operation("generate")) {
    code = [impl.symbol("buildStaticRegistryModule", file="packages/registry/src/generator.ts")]
    verified_by = [
        impl.symbol("static_registry_generator::builds_a_deterministic_readonly_default_export_registry", file="packages/registry/test/registry.test.ts")
    ]
}

ael.Operation(ref.component("voice"), "connect") {
    title = "音声接続の開始"
    statement = "同時の接続要求をまとめ、Ready まで待機する。"
}
impl.Bind(ref.component("voice").operation("connect")) {
    code = [impl.symbol("VoiceConnectionController::connect", file="packages/voice/src/controller.ts")]
    verified_by = [
        impl.symbol("voiceconnectioncontroller::waits_for_ready_and_coalesces_concurrent_connect_calls", file="packages/voice/test/voice.test.ts")
    ]
}

ael.Operation(ref.component("frontend"), "realtime") {
    title = "接続状態の通知"
    statement = "接続失敗を購読者に通知し、停止時には失敗状態を解除する。"
}
impl.Bind(ref.component("frontend").operation("realtime")) {
    code = [impl.symbol("RealtimeController::start", file="packages/frontend/src/client.ts")]
    verified_by = [
        impl.symbol("realtimecontroller::publishes_terminal_connection_failures_and_clears_them_on_stop", file="packages/frontend/test/frontend.test.ts")
    ]
}

ael.Operation(ref.component("svelte"), "stores") {
    title = "ストアの購読と解放"
    statement = "最初の購読で接続を開始し、最後の購読解除で停止する。"
}
impl.Bind(ref.component("svelte").operation("stores")) {
    code = [impl.symbol("createRealtimeStores", file="packages/svelte/src/adapter.ts")]
    verified_by = [
        impl.symbol("svelte_adapter::starts_on_first_subscription_and_stops_after_the_last", file="packages/svelte/test/svelte.test.ts")
    ]
}

ael.Operation(ref.component("tooling"), "publish_order") {
    title = "JSR 公開順序"
    statement = "依存先を利用側より先に公開する。未定義の依存先と循環を拒否する。"
}
impl.Bind(ref.component("tooling").operation("publish_order")) {
    code = [impl.symbol("orderReleasePackages", file="scripts/release-packages.ts")]
    verified_by = [
        impl.symbol("release_configuration::publishes_workspace_dependencies_before_their_consumers", file="tests/release.test.ts")
        impl.symbol("release_configuration::rejects_invalid_workspace_dependency_graphs", file="tests/release.test.ts")
    ]
}
