# Hidden Blocks 設計書

作成日: 2026-08-30

## 概要

任意のブロックを日時指定で表示・非表示するWordPressプラグイン。競合（Block Visibility等）は多機能ゆえに重く複雑。本プラグインは「設定画面ゼロ・項目2つだけ」のシンプルさを売りにする。

- プラグイン名: Hidden Blocks
- slug: `hidden-blocks`
- 配布先: wordpress.org（申請前に同名プラグインが既存でないか検索確認する）
- v1スコープ: 表示開始日時・表示終了日時のみ。逆モード（期間中だけ非表示）や曜日・時間帯の繰り返しは対象外（将来バージョン候補）

## 実装方式

ブロック属性＋サーバーサイド`render_block`フィルタ方式。

- エディタ側で全ブロックに属性を注入し、サイドバーにスケジュール設定パネルを追加する
- フロント側は`render_block`フィルタで判定し、期間外はHTML出力自体を空にする
- 出力そのものが消えるためSEO安全・コンテンツ漏洩なし。コア・サードパーティの全ブロックとネストブロックに自動対応

## ファイル構成

```
hidden-blocks/
├── hidden-blocks.php   # メイン。render_blockフィルタ＋属性のサーバー側登録＋エディタアセット登録
├── includes/
│   ├── attributes.php  # 属性のサーバー側登録（純粋関数。スタンドアロンテスト対象）
│   └── visibility.php  # 表示判定（純粋関数。スタンドアロンテスト対象）
├── src/
│   ├── index.js        # 属性注入＋サイドバーパネル＋ツールバーボタン＋エディタ内の目印
│   └── editor.scss     # 目印（枠・アイコン・薄表示）のスタイル
├── build/              # wp-scripts build出力
├── readme.txt
└── languages/          # .pot
```

- ビルドは`@wordpress/scripts`一本（エディタ拡張型。create-blockの雛形は使わない）
- 接頭辞: PHP関数`hidden_blocks_`、定数`HIDDEN_BLOCKS_`

## データ設計

- 全ブロック型に属性2つを注入する: `hiddenBlocksStart` / `hiddenBlocksEnd`（type: string、デフォルトなし）
- 属性はエディタ側（`blocks.registerBlockType`）だけでなく、サーバー側のブロック登録（`register_block_type_args`フィルタ）にも足す。エディタのServerSideRenderが叩く`/wp/v2/block-renderer/<name>`はリクエストの`attributes`をサーバー登録済みのスキーマで`additionalProperties: false`として検証するため、サーバーに未登録の属性が付いているとダイナミックブロック（`core/archives`・`core/rss`等）のプレビューが400で落ちる
- 値はサイトタイムゾーンのローカル日時文字列`YYYY-MM-DDTHH:mm:ss`（Gutenberg標準DateTimePickerの出力形式）。UTC変換せず保存し、サイトのタイムゾーン変更後も「壁時計時刻」を維持する
- 属性はブロックのHTMLコメントデリミタに保存される。DB追加テーブルなし、post_content内で完結。ダイナミックブロックでも`render_block`の`$block['attrs']`で読める
- 未設定ブロックは属性自体を持たない。保存データを汚染せず、プラグイン無効化後もブロックは壊れない

## エディタUI

`src/index.js`で以下のフィルタを使う。

- `blocks.registerBlockType`: 全ブロックに属性2つを追加
- `editor.BlockEdit`（HOC）: InspectorControlsに「表示スケジュール」パネルを追加。スケジュール未設定なら閉じた状態で出す
  - パネル中身は「表示開始」「表示終了」のDateTimePicker各1。未設定時は「設定」ボタンでピッカー展開、設定済みは日時表示＋クリアボタン
  - 開始≧終了の場合はパネル内に警告文を表示する（保存は妨げない）
  - スケジュール設定済みのブロックには、同じ入力欄一式をドロップダウンで開くボタンをブロックツールバーにも出す。ツールバーからサイドバーのパネルを開く形にしないのは、WP 7.x のインスペクタが「コンテンツ」タブを持つブロック（画像など）でそちらを先に開くため。タブを切り替えるアクション（`requestInspectorTab`）は非公開APIでプラグインからは使えない
  - インスペクター内に置いたDateTimePickerは、コアの`.block-editor-block-inspector .components-base-control:where(:not(:last-child))`への`margin-bottom: 16px`で内部の時・日の入力欄だけが下に余白を持ち、横並びの高さが崩れる。`editor.scss`でピッカー内の`.components-base-control`の`margin-bottom`を0にして打ち消す
- `editor.BlockListBlock`: スケジュール設定済みブロックにCSSクラスを付与
  - 設定あり: 破線の枠（管理画面テーマ色）でコンテンツを囲い、右上に時計アイコンを重ねる（`::before`＋dashicons。`::after` はコアが選択枠に使うため使わない）
  - 現在日時が期間外: 同じ`::before`を、白60%の膜・グレーの破線の枠・右上の目隠しアイコン（白い円の上）に差し替える。「今フロントに出ていない」ことが編集中に一目でわかる
  - 日時そのものはエディタ内に出さない。値はサイドバーのパネルかツールバーのドロップダウンで読む（経緯は`2026-08-30-editor-schedule-badge-design.md`）
- 対象外ブロックはなし（全ブロック対応）。再利用ブロック（`core/block`）は中身側で設定する運用（ラッパー自体にも設定可、両方効く）

## フロント判定

`hidden-blocks.php`の`render_block`フィルタ。

```
$attrsにhiddenBlocksStart/Endがない → そのまま返す（早期return、オーバーヘッド実質ゼロ）
now = current_datetime()（サイトタイムゾーン）
startあり かつ now < start  → return ''
endあり   かつ now ≧ end   → return ''
それ以外 → そのまま返す
```

- 不正な日時文字列（手書き改変等）はその条件を無視して表示する（フェイルオープン。編集者の意図のデフォルトはコンテンツ表示のため、表示側に倒す）
- 管理画面・REST経由の編集時は`render_block`が発火しないため、エディタでは常に中身が見える（意図通り）

## エッジケース

- ページキャッシュ環境では切替が即時反映されない。readme.txtのFAQに明記する（キャッシュ寿命の短縮または切替時刻後のパージを案内）。プラグイン側の対策コードはv1では入れない
- 期間外に消すのは出力のみで、post_content内にデータは残る。`render_block`はフィード出力にも効くため、RSS・検索インデックス経由の漏洩はない
- ウィジェットエリアでもブロックであれば`render_block`が効く。クラシックエディタ本文は対象外
- アンインストール: DBに独自データがないためuninstall処理は不要。属性はpost_contentに残るが無害（WPは未知の属性を無視する）

## テスト

- 判定ロジックのユニットテスト: 開始前・期間中・終了後・境界値・不正文字列・属性なし
- テストはスタンドアロン（`tests/test-*.php`を`php`で直接実行）。PHPUnit・wp-env・composerは使わない。`includes/`をWP非依存の純粋関数だけに保っているため、素のPHPで読み込める。テスト側は`tests/bootstrap.php`で`ABSPATH`を定義して直アクセス防止のガードを通す
- E2Eはv1では書かない。エディタUIはwpdocker実サイトで手動確認する

## lint / CI / 配布

- `/wp-lint-setup`でphpcs（WPCS）＋wp-scripts lintを導入
- `.github/`にci.yml（lint＋test）とdependabot.ymlを置く
- i18n: `Text Domain: hidden-blocks`。表示文字列は英語で書き、.potを生成。日本語カタログ（ja.po/mo）を同梱する
- 公開は`/wp-plugin-publish`のGitHub Actionsデプロイ（10up action）
- readme.txt: 「設定画面ゼロ。項目2つだけ」をタグラインにする
