# yuiami.jp Hidden Blocks

@~/.claude/standards/wordpress.md を読むこと

## プロジェクト概要

任意のブロックを日時指定（表示開始・表示終了）で表示・非表示するプラグイン。
競合（Block Visibility等）は多機能で複雑。本プラグインは「設定画面ゼロ・項目2つだけ」の
シンプルさが差別化の中核。実装判断に迷ったら、機能を足す方向ではなく削る方向を選ぶ。

## 識別子

| 用途 | 値 |
|---|---|
| 表示名 | yuiami.jp Hidden Blocks |
| slug / テキストドメイン | `yuiamijp-hidden-blocks` |
| 定数接頭辞 | `YUIAMIJP_HIDDEN_BLOCKS_` |
| 関数・オプション接頭辞 | `yuiamijp_hidden_blocks_` |
| スクリプトハンドル・CSSクラス・JSフィルター名前空間 | `yuiamijp-hidden-blocks` |
| PHP 名前空間 | 使わない（関数ベース） |
| GitHub | `ejointjp/yuiamijp-hidden-blocks` |
| wordpress.org slug | `yuiamijp-hidden-blocks` |

2026-09-23の初回審査で「Hidden Blocks」は一般的すぎると指摘され、承認済みのMedia Link Cardsと
同じく先頭にブランド名を付けて改名した（旧slugは`hidden-blocks`）。表示名は`yuiami.jp`、
slugと識別子はドットを使えないので`yuiamijp`と書く。ブロック属性名
`hiddenBlocksStart` / `hiddenBlocksEnd`は変えていない。GitHubのリポジトリ名とローカルのフォルダー名も、
2026-10-10に`yuiamijp-hidden-blocks`へ揃えた。

## 構成

- `yuiamijp-hidden-blocks.php` — エントリ（定数定義・render_blockフィルタ・エディタアセット登録）
- `includes/attributes.php` — 属性のサーバー側登録の純粋関数（WP非依存。スタンドアロンテスト対象）
- `includes/visibility.php` — 表示判定の純粋関数（WP非依存。スタンドアロンテスト対象）
- `src/index.js` — エディタ拡張（属性注入・サイドバーパネル・バッジ）
- `build/` — wp-scripts の出力。**gitignore 済みで、CI が `pnpm build` で生成する**
- `tests/` — スタンドアロンテスト（`pnpm test:php` で実行。PHPUnit・wp-env・composer は使わない）
- `.wordpress-org/` — wordpress.orgのプラグインページ用のアイコンとバナー。原本は`bin/wordpress-org-assets/`のSVGで、
  `render.sh`がPNGを作る（`bash bin/wordpress-org-assets/render.sh`）。配布物には含めない。
  リリースせずに画像だけwordpress.orgへ反映するときは`gh workflow run assets.yml`（手動実行のworkflow）
- 仕様の詳細は docs/superpowers/specs/ と readme.txt を正とする

## 開発ルール（プロジェクト固有）

- i18n: **する**（表示文字列は英語で書き `__()` 系に通す。テキストドメイン `yuiamijp-hidden-blocks`）
  - 文字列を追加・変更したら `bin/i18n.sh` を実行して .pot / ja.po / .mo / .json / .l10n.php を追従させる
- phpcs の ruleset ファイル名: `.phpcs.xml.dist`
- **`src/` を触ったら `pnpm build` を通すこと。** enqueue は `build/index.asset.php` から
  依存と版を読むため、ビルドしないと変更が反映されない
- 配布物は `build/` `languages/` に加えて `src/` と `package.json` を含む（.distignore 参照）。
  wordpress.org のガイドライン4がビルド前のソースとビルド手順への公開アクセスを求めているので
  同梱する。同じソースはGitHubでも公開していて、readme.txtのDevelopment節で案内している
- このリポジトリは公開している。設計書や計画書などの内部文書は`docs/private`（非公開の
  internal-docsへのリンク）に置き、`docs/`にはコミットしない。コミット済みの4件はそのまま残す
- `languages/`から配布物に入れるのは`.pot`だけ。`.po` / `.mo` / `.json` / `.l10n.php`は
  translate.wordpress.orgが言語パックとして配信するので同梱しない（初回審査で指摘された）。
  `.pot`を残すのは、`Domain Path`が指す`languages/`を配布物に残すため
- 属性名 `hiddenBlocksStart` / `hiddenBlocksEnd` と日時形式 `Y-m-d\TH:i:s`（サイトタイムゾーンの
  ローカル日時）は公開後変更不可（保存済み投稿を壊すため）
- DBに独自データを持たない方針（オプション・テーブル・トランジェント禁止）。
  この方針が守られている限り uninstall.php は不要
- 公開は`/wp-plugin-publish`で行う。`v*`のタグをpushすると`.github/workflows/deploy.yml`が
  wordpress.orgのSVNへ反映する。workflowでは`SLUG`を明示している
