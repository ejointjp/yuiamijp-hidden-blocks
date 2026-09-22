# Hidden Blocks

@~/.claude/standards/wordpress.md を読むこと

## プロジェクト概要

任意のブロックを日時指定（表示開始・表示終了）で表示・非表示するプラグイン。
競合（Block Visibility等）は多機能で複雑。本プラグインは「設定画面ゼロ・項目2つだけ」の
シンプルさが差別化の中核。実装判断に迷ったら、機能を足す方向ではなく削る方向を選ぶ。

## 識別子

| 用途 | 値 |
|---|---|
| 表示名 | Hidden Blocks |
| slug / テキストドメイン | `hidden-blocks` |
| 定数接頭辞 | `HIDDEN_BLOCKS_` |
| 関数・オプション接頭辞 | `hidden_blocks_` |
| PHP 名前空間 | 使わない（関数ベース） |
| GitHub | `ejointjp/hidden-blocks` |
| wordpress.org slug | `hidden-blocks` |

## 構成

- `hidden-blocks.php` — エントリ（定数定義・render_blockフィルタ・エディタアセット登録）
- `includes/attributes.php` — 属性のサーバー側登録の純粋関数（WP非依存。スタンドアロンテスト対象）
- `includes/visibility.php` — 表示判定の純粋関数（WP非依存。スタンドアロンテスト対象）
- `src/index.js` — エディタ拡張（属性注入・サイドバーパネル・バッジ）
- `build/` — wp-scripts の出力。**gitignore 済みで、CI が `pnpm build` で生成する**
- `tests/` — スタンドアロンテスト（`pnpm test:php` で実行。PHPUnit・wp-env・composer は使わない）
- 仕様の詳細は docs/superpowers/specs/ と readme.txt を正とする

## 開発ルール（プロジェクト固有）

- i18n: **する**（表示文字列は英語で書き `__()` 系に通す。テキストドメイン `hidden-blocks`）
  - 文字列を追加・変更したら `bin/i18n.sh` を実行して .pot / ja.po / .mo / .json / .l10n.php を追従させる
- phpcs の ruleset ファイル名: `.phpcs.xml.dist`
- **`src/` を触ったら `pnpm build` を通すこと。** enqueue は `build/index.asset.php` から
  依存と版を読むため、ビルドしないと変更が反映されない
- 配布物は `build/` `languages/` に加えて `src/` と `package.json` を含む（.distignore 参照）。
  wordpress.org のガイドライン4がビルド前のソースとビルド手順への公開アクセスを求めており、
  GitHub リポジトリが private のため配布物側に同梱して満たしている
- 属性名 `hiddenBlocksStart` / `hiddenBlocksEnd` と日時形式 `Y-m-d\TH:i:s`（サイトタイムゾーンの
  ローカル日時）は公開後変更不可（保存済み投稿を壊すため）
- DBに独自データを持たない方針（オプション・テーブル・トランジェント禁止）。
  この方針が守られている限り uninstall.php は不要
