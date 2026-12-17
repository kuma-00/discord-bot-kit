# パッケージ境界

## 許可する依存

| Package | 内部依存 |
| --- | --- |
| `config` | なし |
| `contracts` | なし |
| `registry` | なし |
| `transport` | `contracts` |
| `bot` | `registry` |
| `voice` | なし |
| `backend` | `contracts` |
| `elysia` | `backend`, `contracts` |
| `frontend` | `contracts`, `transport` |
| `svelte` | `frontend` |

`tests/package-boundaries.test.ts`がmanifestとsource importの両方を検証します。

## 禁止事項

- Coreからadapterへの依存
- Runtime app同士に相当する`bot`、`backend`、`frontend`間の直接依存
- `contracts`からDiscord.js、Elysia、Svelteへの依存
- `registry`へのDiscord.jsやBot固有型の流入
- `voice`へのPlayer、Queue、DB、Bot runtimeの流入
- `backend`へのElysia型の流入
- `frontend`へのSvelte型やDOM UIの流入
- 公開sourceでのリポジトリ固有alias

## 追加packageの判断

新しい責務が既存packageの全利用者に必要でなければ、既存packageへ追加せずadapterまたは独立packageにします。特定Botの用語、永続化schema、外部サービス設定を含むものは原則として利用側へ残します。

境界を変更する場合は、manifestだけでなく境界testと[初期設計ADR](decisions/0001-initial-architecture.md)を更新します。

## AEL の更新

- 正本はこの表です。依存方向を変更する場合は `tests/package-boundaries.test.ts`、
  ADR、`.ael/system.k` の `_deps` を一緒に変更します。新規パッケージには
  Component と所有するソースの glob を追加します。対象外の依存は自動的に禁止されます。
- `ael reconcile` で所有漏れと実際の import を確認します。型だけの参照や
  manifest 上の依存は AEL の解析結果だけで判断せず、境界テストも実行します。
- 主要な操作や検証対象が変わる場合は `ael scan --anchors --path <ファイル>` で
  実装とテストの名前を確認し、`.ael/operations.k` の対応を更新します。
  シグネチャやテストの変更理由を確認した後に `ael lock` を実行します。
- `ael diff --base HEAD` と `git diff -- .ael` で差分をレビューします。
  初回導入時など比較元に仕様がない場合は新規ファイルも直接確認します。
  意図した仕様変更を確認したら `bun run check:ael --yes` を実行し、
  `.ael/ael.lock` を仕様と一緒に管理します。`.gen/` は自動生成されます。
