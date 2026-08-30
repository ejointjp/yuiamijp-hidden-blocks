# Hidden Blocks 実装計画

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 任意のブロックを日時指定（表示開始・表示終了）で表示・非表示するWordPressプラグインを作り、wordpress.org公開可能な状態（lint・テスト・CI・i18n・readme完備）にする。

**Architecture:** エディタ側で全ブロックに属性2つ（`hiddenBlocksStart` / `hiddenBlocksEnd`）を注入しサイドバーにパネルを追加。フロント側は`render_block`フィルタで判定し期間外はHTML出力を空にする。判定ロジックはWP非依存の純粋関数として`includes/visibility.php`に分離し、スタンドアロンPHPテストで検証する。

**Tech Stack:** PHP 7.4+（開発機は8.5）、`@wordpress/scripts`（pnpm）、phpcs+WPCS（グローバル運用）、スタンドアロンテスト（`php tests/test-*.php`方式。PHPUnit・wp-env・composer.jsonは使わない）。

**specからの差分:** specは「PHPUnit（wp-env）」としていたが、このリポジトリ群の確立された慣習（suite-form等）に合わせ、スタンドアロン`php tests/test-*.php`方式に変更。判定関数をWP非依存にするため`includes/visibility.php`を追加（specのファイル構成に無かったファイル）。

## Global Constraints

- 表示文字列はすべて英語で書き`__()`系に通す。テキストドメイン`hidden-blocks`
- 接頭辞: 関数`hidden_blocks_`、定数`HIDDEN_BLOCKS_`、テストヘルパー`hb_`
- `composer.json` / `composer.lock` / `vendor/` をリポジトリに作らない（phpcs・phpunitはグローバル運用）
- lint設定ファイルは`.phpcs.xml.dist`1枚のみ。eslint / stylelint / prettierの個別設定ファイルを作らない
- PHP・JSのインデントはタブ（editorconfig / WPCS準拠）。YAMLはスペース2
- コミットメッセージは日本語
- パッケージマネージャはpnpm。`wp-scripts format`は必ず対象を指定（`wp-scripts format src`）
- PHPを変更したら`php -l`と`phpcs`、JS/CSSを変更したら`pnpm lint:all`、`src/`を変更したら`pnpm build`を通してからコミット
- 属性名`hiddenBlocksStart` / `hiddenBlocksEnd`と日時形式`Y-m-d\TH:i:s`（サイトタイムゾーンのローカル日時、秒あり）は全タスク共通の公開契約。変更禁止
- コード内コメントは日本語で書く（このリポジトリ群の慣習）

---

### Task 1: プラグイン骨格とlint環境

**Files:**
- Create: `hidden-blocks.php`
- Create: `.gitignore`
- Create: `.editorconfig`
- Create: `.phpcs.xml.dist`
- Create: `package.json`
- Create: `CLAUDE.md`
- Create: `src/index.js`（プレースホルダ）
- Create: `src/editor.scss`（空。lint:cssのマッチ対象を先に確保）

**Interfaces:**
- Consumes: なし
- Produces: 定数`HIDDEN_BLOCKS_VERSION` / `HIDDEN_BLOCKS_PLUGIN_DIR` / `HIDDEN_BLOCKS_PLUGIN_URL`、pnpmスクリプト`build` / `lint:js` / `lint:css` / `lint:php` / `lint:all` / `test:php`

- [ ] **Step 1: 環境前提の確認**

```bash
php -v && node -v && pnpm -v && phpcs -i
```

`phpcs -i`の出力に`WordPress`が含まれることを確認する。含まれない場合はここで停止し、`/wp-lint-setup`でグローバルWPCSを導入してから再開する（リポジトリにcomposerを入れてはいけない）。

- [ ] **Step 2: `hidden-blocks.php`を作成**

```php
<?php
/**
 * Plugin Name: Hidden Blocks
 * Plugin URI: https://github.com/ejointjp/hidden-blocks
 * Description: Show or hide any block on a schedule. No settings screen — just two fields on every block.
 * Version: 0.1.0
 * Requires at least: 6.6
 * Requires PHP: 7.4
 * Author: Takashi Fujisaki
 * License: GPLv2 or later
 * License URI: https://www.gnu.org/licenses/gpl-2.0.html
 * Text Domain: hidden-blocks
 *
 * @package Hidden_Blocks
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

define( 'HIDDEN_BLOCKS_VERSION', '0.1.0' );
define( 'HIDDEN_BLOCKS_PLUGIN_DIR', plugin_dir_path( __FILE__ ) );
define( 'HIDDEN_BLOCKS_PLUGIN_URL', plugin_dir_url( __FILE__ ) );
```

- [ ] **Step 3: `.gitignore`を作成**

```
/node_modules/
/build/
.phpcs-cache
.DS_Store
*.zip
```

- [ ] **Step 4: `.editorconfig`を作成**

wp-plugin-initテンプレート（`~/.claude/skills/wp-plugin-init/assets/common/editorconfig`）をそのままコピーする。

```bash
cp ~/.claude/skills/wp-plugin-init/assets/common/editorconfig .editorconfig
```

- [ ] **Step 5: `.phpcs.xml.dist`を作成**

`~/.claude/skills/wp-lint-setup/assets/phpcs.xml.dist`をコピーし、`PROJECT_NAME`を`Hidden Blocks`に置換する。さらに`<exclude-pattern>*/docs/*</exclude-pattern>`を既存のexclude-pattern群の並びに追加する（設計書・計画書のMarkdown内PHPコード片を走査させない。extensionsがphpのみなので実害は薄いが明示する）。

- [ ] **Step 6: `package.json`を作成**

```json
{
	"name": "hidden-blocks",
	"version": "0.1.0",
	"private": true,
	"packageManager": "pnpm@11.22.0",
	"description": "Show or hide any block on a schedule.",
	"scripts": {
		"start": "wp-scripts start",
		"build": "wp-scripts build",
		"format": "wp-scripts format src",
		"i18n": "bash bin/i18n.sh",
		"lint:js": "wp-scripts lint-js src",
		"lint:css": "wp-scripts lint-style \"src/**/*.scss\"",
		"lint:php": "phpcs",
		"format:php": "phpcbf",
		"test:php": "bash -c 'for f in tests/test-*.php; do php \"$f\" || exit 1; done'",
		"lint:all": "pnpm run lint:js && pnpm run lint:css && pnpm run lint:php",
		"packages-update": "wp-scripts packages-update"
	},
	"devDependencies": {
		"@wordpress/scripts": "^33.0.0"
	},
	"author": "Takashi Fujisaki",
	"license": "GPL-2.0-or-later"
}
```

注意: `packageManager`のpnpmバージョンはStep 1で確認したローカル実バージョンに合わせる（上記はpnpm 11.22.0の場合）。

- [ ] **Step 7: `src/index.js`と`src/editor.scss`をプレースホルダで作成**

`src/index.js`:

```js
/**
 * Hidden Blocks エディタ拡張のエントリポイント。
 * 実装はTask 4・5で行う。
 */
```

`src/editor.scss`:

```scss
/* Hidden Blocks エディタ内スタイル。実装はTask 5で行う。 */
```

- [ ] **Step 8: `CLAUDE.md`を作成**

```markdown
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
- 配布物は `build/` と `languages/` を含み、`src/` は含めない（.distignore 参照）
- 属性名 `hiddenBlocksStart` / `hiddenBlocksEnd` と日時形式 `Y-m-d\TH:i:s`（サイトタイムゾーンの
  ローカル日時）は公開後変更不可（保存済み投稿を壊すため）
- DBに独自データを持たない方針（オプション・テーブル・トランジェント禁止）。
  この方針が守られている限り uninstall.php は不要
```

- [ ] **Step 9: 依存導入とビルド・lint確認**

```bash
pnpm install
pnpm build
pnpm lint:all
php -l hidden-blocks.php
```

期待: すべて成功（exit 0）。`build/index.js`と`build/index.asset.php`が生成される。phpcsの指摘が出たら`pnpm format:php`と手修正で0件にする。

- [ ] **Step 10: コミット**

```bash
git add -A
git commit -m "プラグイン骨格とlint環境を追加"
```

---

### Task 2: 表示判定ロジック（TDD）

**Files:**
- Create: `tests/bootstrap.php`
- Create: `tests/test-visibility.php`
- Create: `includes/visibility.php`

**Interfaces:**
- Consumes: なし（素PHPのみ。WP関数を一切呼ばない）
- Produces: `hidden_blocks_is_hidden( array $attrs, DateTimeImmutable $now, DateTimeZone $timezone ): bool`（Task 3が使う）、`hidden_blocks_parse_datetime( $value, DateTimeZone $timezone ): ?DateTimeImmutable`（内部用）、テストヘルパー`hb_assert` / `hb_assert_same` / `hb_test_done`

- [ ] **Step 1: `tests/bootstrap.php`を作成**

```php
<?php
/**
 * スタンドアロンテスト用のassertヘルパー。
 *
 * 実行: php tests/test-<name>.php （各テストが先頭でこれをrequireする）
 * includes/visibility.php はWP非依存の素PHPなので、WordPressスタブは不要。
 *
 * @package Hidden_Blocks
 */

// phpcs:ignoreFile -- テスト補助ファイルのためWPCSの対象外とする。

define( 'HIDDEN_BLOCKS_TEST_PLUGIN_DIR', dirname( __DIR__ ) . '/' );

$GLOBALS['hb_test_failures'] = 0;
$GLOBALS['hb_test_count']    = 0;

function hb_assert( $cond, $label ) {
	$GLOBALS['hb_test_count']++;
	if ( $cond ) {
		echo "  ok: {$label}\n";
	} else {
		$GLOBALS['hb_test_failures']++;
		echo "  FAIL: {$label}\n";
	}
}

function hb_assert_same( $expected, $actual, $label ) {
	$GLOBALS['hb_test_count']++;
	if ( $expected === $actual ) {
		echo "  ok: {$label}\n";
	} else {
		$GLOBALS['hb_test_failures']++;
		echo "  FAIL: {$label}\n    expected: " . var_export( $expected, true ) . "\n    actual:   " . var_export( $actual, true ) . "\n";
	}
}

function hb_test_done() {
	$total = $GLOBALS['hb_test_count'];
	$fails = $GLOBALS['hb_test_failures'];
	echo $fails ? "RESULT: {$fails}/{$total} FAILED\n" : "RESULT: {$total} passed\n";
	exit( $fails ? 1 : 0 );
}
```

- [ ] **Step 2: 失敗するテスト`tests/test-visibility.php`を書く**

```php
<?php
/**
 * hidden_blocks_is_hidden() のテスト。
 *
 * @package Hidden_Blocks
 */

// phpcs:ignoreFile -- スタンドアロンテストのためWPCSの対象外とする。

require __DIR__ . '/bootstrap.php';
require HIDDEN_BLOCKS_TEST_PLUGIN_DIR . 'includes/visibility.php';

echo "test-visibility\n";

$tz  = new DateTimeZone( 'Asia/Tokyo' );
$now = new DateTimeImmutable( '2026-08-30 12:00:00', $tz );

// 属性なし → 表示。
hb_assert_same( false, hidden_blocks_is_hidden( array(), $now, $tz ), 'no attrs -> visible' );

// 開始が未来 → 非表示。
hb_assert_same( true, hidden_blocks_is_hidden( array( 'hiddenBlocksStart' => '2026-08-30T12:00:01' ), $now, $tz ), 'start in future -> hidden' );

// 開始が現在ちょうど → 表示（境界は表示側に含める）。
hb_assert_same( false, hidden_blocks_is_hidden( array( 'hiddenBlocksStart' => '2026-08-30T12:00:00' ), $now, $tz ), 'start exactly now -> visible' );

// 開始が過去 → 表示。
hb_assert_same( false, hidden_blocks_is_hidden( array( 'hiddenBlocksStart' => '2026-08-30T11:59:59' ), $now, $tz ), 'start in past -> visible' );

// 終了が未来 → 表示。
hb_assert_same( false, hidden_blocks_is_hidden( array( 'hiddenBlocksEnd' => '2026-08-30T12:00:01' ), $now, $tz ), 'end in future -> visible' );

// 終了が現在ちょうど → 非表示（境界は非表示側に含める）。
hb_assert_same( true, hidden_blocks_is_hidden( array( 'hiddenBlocksEnd' => '2026-08-30T12:00:00' ), $now, $tz ), 'end exactly now -> hidden' );

// 終了が過去 → 非表示。
hb_assert_same( true, hidden_blocks_is_hidden( array( 'hiddenBlocksEnd' => '2026-08-30T11:59:59' ), $now, $tz ), 'end in past -> hidden' );

// 期間中 → 表示。
hb_assert_same( false, hidden_blocks_is_hidden( array( 'hiddenBlocksStart' => '2026-08-30T00:00:00', 'hiddenBlocksEnd' => '2026-08-31T00:00:00' ), $now, $tz ), 'inside window -> visible' );

// 開始>終了の逆転指定 → 非表示（開始前かつ終了後になる時刻が存在する）。
hb_assert_same( true, hidden_blocks_is_hidden( array( 'hiddenBlocksStart' => '2026-09-01T00:00:00', 'hiddenBlocksEnd' => '2026-08-01T00:00:00' ), $now, $tz ), 'inverted window -> hidden' );

// 不正な文字列 → その条件を無視して表示（フェイルオープン）。
hb_assert_same( false, hidden_blocks_is_hidden( array( 'hiddenBlocksStart' => 'banana' ), $now, $tz ), 'invalid start ignored' );
hb_assert_same( false, hidden_blocks_is_hidden( array( 'hiddenBlocksEnd' => 'not-a-date' ), $now, $tz ), 'invalid end ignored' );

// 形式違い（秒なし）も不正扱い → 無視して表示。
hb_assert_same( false, hidden_blocks_is_hidden( array( 'hiddenBlocksStart' => '2026-08-30T12:00' ), $now, $tz ), 'seconds-less format ignored' );

// 文字列以外の型 → 無視して表示。
hb_assert_same( false, hidden_blocks_is_hidden( array( 'hiddenBlocksStart' => 123 ), $now, $tz ), 'non-string ignored' );

// 空文字 → 無視して表示。
hb_assert_same( false, hidden_blocks_is_hidden( array( 'hiddenBlocksStart' => '', 'hiddenBlocksEnd' => '' ), $now, $tz ), 'empty strings ignored' );

// タイムゾーン考慮: UTC正午 = 東京21:00。東京20:00開始は過去 → 表示。
$now_utc = new DateTimeImmutable( '2026-08-30 12:00:00', new DateTimeZone( 'UTC' ) );
hb_assert_same( false, hidden_blocks_is_hidden( array( 'hiddenBlocksStart' => '2026-08-30T20:00:00' ), $now_utc, $tz ), 'tz-aware: Tokyo 20:00 already past at UTC noon' );

// タイムゾーン考慮: 東京22:00開始は未来 → 非表示。
hb_assert_same( true, hidden_blocks_is_hidden( array( 'hiddenBlocksStart' => '2026-08-30T22:00:00' ), $now_utc, $tz ), 'tz-aware: Tokyo 22:00 still future at UTC noon' );

hb_test_done();
```

- [ ] **Step 3: テストを実行して失敗を確認**

```bash
pnpm test:php
```

期待: FAIL（`includes/visibility.php`が存在しないためrequireでFatal error、exit code非0）。

- [ ] **Step 4: `includes/visibility.php`を実装**

```php
<?php
/**
 * 表示スケジュールの判定ロジック。
 *
 * WordPress関数に依存しない純粋関数のみを置く（スタンドアロンテスト対象）。
 * 現在日時とタイムゾーンは呼び出し側（hidden-blocks.php）が
 * current_datetime() / wp_timezone() から渡す。
 *
 * @package Hidden_Blocks
 */

if ( ! defined( 'ABSPATH' ) && ! defined( 'HIDDEN_BLOCKS_TEST_PLUGIN_DIR' ) ) {
	exit;
}

/**
 * 属性の日時文字列をDateTimeImmutableに変換する。
 *
 * 形式は Y-m-d\TH:i:s 固定（エディタのDateTimePickerが出力する形式）。
 * 形式外の値はnullを返し、呼び出し側でその条件を無視する。壊れた値のせいで
 * 本来表示すべきコンテンツを消さないためのフェイルオープン。
 *
 * @param mixed        $value    属性値。
 * @param DateTimeZone $timezone サイトのタイムゾーン。
 * @return DateTimeImmutable|null 変換結果。形式外はnull。
 */
function hidden_blocks_parse_datetime( $value, DateTimeZone $timezone ) {
	if ( ! is_string( $value ) || '' === $value ) {
		return null;
	}

	$parsed = DateTimeImmutable::createFromFormat( 'Y-m-d\TH:i:s', $value, $timezone );

	return ( false === $parsed ) ? null : $parsed;
}

/**
 * ブロックを今隠すべきかを判定する。
 *
 * 境界の扱い: 開始日時ちょうどは表示、終了日時ちょうどは非表示（半開区間 [start, end)）。
 *
 * @param array             $attrs    ブロック属性。
 * @param DateTimeImmutable $now      現在日時。
 * @param DateTimeZone      $timezone サイトのタイムゾーン。
 * @return bool 隠すべきならtrue。
 */
function hidden_blocks_is_hidden( array $attrs, DateTimeImmutable $now, DateTimeZone $timezone ) {
	$start = hidden_blocks_parse_datetime( isset( $attrs['hiddenBlocksStart'] ) ? $attrs['hiddenBlocksStart'] : null, $timezone );
	if ( null !== $start && $now < $start ) {
		return true;
	}

	$end = hidden_blocks_parse_datetime( isset( $attrs['hiddenBlocksEnd'] ) ? $attrs['hiddenBlocksEnd'] : null, $timezone );
	if ( null !== $end && $now >= $end ) {
		return true;
	}

	return false;
}
```

- [ ] **Step 5: テストを実行して成功を確認**

```bash
pnpm test:php
```

期待: `RESULT: 16 passed`、exit 0。

注意: 「秒なし形式」のテストが失敗する場合、`createFromFormat`が`Y-m-d\TH:i:s`で`2026-08-30T12:00`をfalseにしているか確認する（末尾に`|`が無いフォーマットでは入力が短いとfalseになるのが正しい挙動。falseにならない環境の場合はテストの期待値ではなく実装を`!`付きフォーマット等で厳密化する）。

- [ ] **Step 6: lintとコミット**

```bash
php -l includes/visibility.php && phpcs
git add includes tests
git commit -m "表示判定ロジックとスタンドアロンテストを追加"
```

---

### Task 3: render_blockフィルタとエディタアセット登録

**Files:**
- Modify: `hidden-blocks.php`（Task 1の末尾に追記）

**Interfaces:**
- Consumes: `hidden_blocks_is_hidden( array $attrs, DateTimeImmutable $now, DateTimeZone $timezone ): bool`（Task 2）
- Produces: フロントで期間外ブロックの出力が空になる動作。スクリプトハンドル`hidden-blocks-editor`（Task 6のJS翻訳が参照）

- [ ] **Step 1: 統合テストを`tests/test-visibility.php`とは別に書かないことの確認**

このタスクのPHPはWPフックへの薄い接続（判定はTask 2でテスト済み）。スタンドアロンテストは追加せず、動作はTask 8のwpdocker手動確認で検証する。

- [ ] **Step 2: `hidden-blocks.php`の定数定義の直後に追記**

```php
require HIDDEN_BLOCKS_PLUGIN_DIR . 'includes/visibility.php';

/**
 * スケジュール期間外のブロックの出力を空にする。
 *
 * 属性を持たないブロックは即returnするため、通常のページ表示への
 * オーバーヘッドは実質ゼロ。
 *
 * @param string $block_content ブロックのHTML出力。
 * @param array  $block         パース済みブロック（attrs含む）。
 * @return string 期間外なら空文字、それ以外は元の出力。
 */
function hidden_blocks_filter_render_block( $block_content, $block ) {
	if ( empty( $block['attrs']['hiddenBlocksStart'] ) && empty( $block['attrs']['hiddenBlocksEnd'] ) ) {
		return $block_content;
	}

	if ( hidden_blocks_is_hidden( $block['attrs'], current_datetime(), wp_timezone() ) ) {
		return '';
	}

	return $block_content;
}
add_filter( 'render_block', 'hidden_blocks_filter_render_block', 10, 2 );

/**
 * ブロックエディタ用のスクリプトとスタイルを読み込む。
 */
function hidden_blocks_enqueue_editor_assets() {
	$asset_file = HIDDEN_BLOCKS_PLUGIN_DIR . 'build/index.asset.php';
	if ( ! file_exists( $asset_file ) ) {
		return;
	}
	$asset = require $asset_file;

	wp_enqueue_script(
		'hidden-blocks-editor',
		HIDDEN_BLOCKS_PLUGIN_URL . 'build/index.js',
		$asset['dependencies'],
		$asset['version'],
		true
	);
	wp_set_script_translations( 'hidden-blocks-editor', 'hidden-blocks', HIDDEN_BLOCKS_PLUGIN_DIR . 'languages' );

	if ( file_exists( HIDDEN_BLOCKS_PLUGIN_DIR . 'build/index.css' ) ) {
		wp_enqueue_style(
			'hidden-blocks-editor',
			HIDDEN_BLOCKS_PLUGIN_URL . 'build/index.css',
			array( 'dashicons' ),
			$asset['version']
		);
	}
}
add_action( 'enqueue_block_editor_assets', 'hidden_blocks_enqueue_editor_assets' );
```

- [ ] **Step 3: lintとコミット**

```bash
php -l hidden-blocks.php && phpcs
git add hidden-blocks.php
git commit -m "render_blockフィルタとエディタアセット登録を追加"
```

---

### Task 4: エディタ拡張 — 属性注入とスケジュールパネル

**Files:**
- Modify: `src/index.js`（プレースホルダを全置換）

**Interfaces:**
- Consumes: なし（`@wordpress/*`パッケージのみ。依存は`build/index.asset.php`に自動反映され、Task 3のenqueueが読む）
- Produces: 全ブロックの属性`hiddenBlocksStart` / `hiddenBlocksEnd`（string、デフォルトなし）、定数`DATE_FORMAT = 'Y-m-d\\TH:i:s'`と関数`isHiddenNow( start, end )`（Task 5が同ファイル内で使う）

- [ ] **Step 1: `src/index.js`を実装**

```jsx
/**
 * Hidden Blocks エディタ拡張。
 *
 * 全ブロックにスケジュール属性を注入し、サイドバーに
 * 「Visibility schedule」パネルを追加する。
 */

/**
 * WordPress dependencies
 */
import { addFilter } from '@wordpress/hooks';
import { InspectorControls } from '@wordpress/block-editor';
import {
	BaseControl,
	Button,
	DateTimePicker,
	Notice,
	PanelBody,
} from '@wordpress/components';
import { createHigherOrderComponent } from '@wordpress/compose';
import { date as formatDate, getSettings } from '@wordpress/date';
import { __ } from '@wordpress/i18n';

import './editor.scss';

/**
 * 属性に保存する日時形式（サイトタイムゾーンのローカル日時）。
 * PHP側（includes/visibility.php）のパース形式と対。変更禁止。
 */
const DATE_FORMAT = 'Y-m-d\\TH:i:s';

/**
 * サイトの時刻書式が12時間制かを判定する（Gutenbergコアと同じ方法）。
 *
 * @return {boolean} 12時間制ならtrue。
 */
function is12HourTime() {
	const { formats } = getSettings();
	return /a(?!\\)/i.test(
		formats.time
			.toLowerCase()
			.replace( /\\\\/g, '' )
			.split( '' )
			.reverse()
			.join( '' )
	);
}

/**
 * 現在（サイトタイムゾーン）がスケジュール期間外かを判定する。
 *
 * 同一形式のゼロ埋め文字列同士なので、辞書順比較が時系列比較になる。
 *
 * @param {?string} start 表示開始日時。
 * @param {?string} end   表示終了日時。
 * @return {boolean} 期間外（フロントで非表示）ならtrue。
 */
function isHiddenNow( start, end ) {
	const now = formatDate( DATE_FORMAT, new Date(), undefined );
	return ( !! start && now < start ) || ( !! end && now >= end );
}

/**
 * 全ブロックにスケジュール属性を追加する。
 *
 * @param {Object} settings ブロック登録設定。
 * @return {Object} 属性を追加した設定。
 */
function addScheduleAttributes( settings ) {
	return {
		...settings,
		attributes: {
			...( settings.attributes || {} ),
			hiddenBlocksStart: { type: 'string' },
			hiddenBlocksEnd: { type: 'string' },
		},
	};
}
addFilter(
	'blocks.registerBlockType',
	'hidden-blocks/add-attributes',
	addScheduleAttributes
);

/**
 * スケジュール日時1件分の入力欄。
 *
 * 未設定時は「Set date and time」ボタンだけを出し、押した瞬間に現在日時で
 * 属性をセットしてピッカーを表示する（開閉のローカル状態を持たない）。
 *
 * @param {Object}   props          コンポーネントprops。
 * @param {string}   props.label    欄のラベル。
 * @param {?string}  props.value    現在の属性値。
 * @param {Function} props.onChange 属性更新コールバック。
 * @return {Element} 入力欄。
 */
function ScheduleField( { label, value, onChange } ) {
	return (
		<BaseControl
			__nextHasNoMarginBottom
			label={ label }
			className="hidden-blocks-field"
		>
			{ value ? (
				<>
					<DateTimePicker
						currentDate={ value }
						onChange={ ( next ) => onChange( next || undefined ) }
						is12Hour={ is12HourTime() }
					/>
					<Button
						variant="link"
						isDestructive
						onClick={ () => onChange( undefined ) }
					>
						{ __( 'Clear', 'hidden-blocks' ) }
					</Button>
				</>
			) : (
				<Button
					variant="secondary"
					onClick={ () =>
						onChange( formatDate( DATE_FORMAT, new Date(), undefined ) )
					}
				>
					{ __( 'Set date and time', 'hidden-blocks' ) }
				</Button>
			) }
		</BaseControl>
	);
}

/**
 * ブロックのサイドバーに「Visibility schedule」パネルを追加するHOC。
 */
const withSchedulePanel = createHigherOrderComponent( ( BlockEdit ) => {
	return ( props ) => {
		const { attributes, setAttributes } = props;
		const { hiddenBlocksStart, hiddenBlocksEnd } = attributes;
		const hasSchedule = !! ( hiddenBlocksStart || hiddenBlocksEnd );

		return (
			<>
				<BlockEdit { ...props } />
				<InspectorControls>
					<PanelBody
						title={ __( 'Visibility schedule', 'hidden-blocks' ) }
						initialOpen={ hasSchedule }
					>
						<ScheduleField
							label={ __( 'Show from', 'hidden-blocks' ) }
							value={ hiddenBlocksStart }
							onChange={ ( next ) =>
								setAttributes( { hiddenBlocksStart: next } )
							}
						/>
						<ScheduleField
							label={ __( 'Show until', 'hidden-blocks' ) }
							value={ hiddenBlocksEnd }
							onChange={ ( next ) =>
								setAttributes( { hiddenBlocksEnd: next } )
							}
						/>
						{ !! hiddenBlocksStart &&
							!! hiddenBlocksEnd &&
							hiddenBlocksStart >= hiddenBlocksEnd && (
								<Notice status="warning" isDismissible={ false }>
									{ __(
										'The start is at or after the end, so this block is never shown.',
										'hidden-blocks'
									) }
								</Notice>
							) }
					</PanelBody>
				</InspectorControls>
			</>
		);
	};
}, 'withSchedulePanel' );
addFilter( 'editor.BlockEdit', 'hidden-blocks/schedule-panel', withSchedulePanel );

export { DATE_FORMAT, isHiddenNow };
```

注意: `export`はTask 5で同ファイル内に統合するときに削除してよい（別ファイルへ分けるならそのまま）。Task 5をこのファイルへの追記で行う場合、`isHiddenNow`はそのまま使い、exportは外す。

- [ ] **Step 2: ビルドとlint**

```bash
pnpm build && pnpm lint:all
```

期待: 成功。`build/index.asset.php`のdependenciesに`wp-hooks` / `wp-block-editor` / `wp-components` / `wp-compose` / `wp-date` / `wp-i18n`系が並ぶ。lint-jsの指摘（import順・JSDoc等）が出たら`pnpm format`と手修正で0件にする。

- [ ] **Step 3: コミット**

```bash
git add src/index.js
git commit -m "全ブロックへの属性注入とスケジュールパネルを追加"
```

---

### Task 5: エディタ拡張 — スケジュールバッジと期間外の薄表示

**Files:**
- Modify: `src/index.js`（末尾に追記、`export`行を削除）
- Modify: `src/editor.scss`（プレースホルダを全置換）

**Interfaces:**
- Consumes: `isHiddenNow( start, end )`（Task 4、同ファイル内）
- Produces: エディタ内CSSクラス`hidden-blocks-scheduled` / `hidden-blocks-hidden-now`

- [ ] **Step 1: `src/index.js`の末尾の`export { DATE_FORMAT, isHiddenNow };`行を削除し、代わりに以下を追記**

```jsx
/**
 * スケジュール設定済みブロックにエディタ内で目印クラスを付けるHOC。
 *
 * - hidden-blocks-scheduled: 設定あり（時計バッジを表示）
 * - hidden-blocks-hidden-now: 現在が期間外（薄表示＋バッジを非表示アイコンに）
 */
const withScheduleIndicator = createHigherOrderComponent( ( BlockListBlock ) => {
	return ( props ) => {
		const { hiddenBlocksStart, hiddenBlocksEnd } = props.attributes || {};

		if ( ! hiddenBlocksStart && ! hiddenBlocksEnd ) {
			return <BlockListBlock { ...props } />;
		}

		const className =
			'hidden-blocks-scheduled' +
			( isHiddenNow( hiddenBlocksStart, hiddenBlocksEnd )
				? ' hidden-blocks-hidden-now'
				: '' );

		return <BlockListBlock { ...props } className={ className } />;
	};
}, 'withScheduleIndicator' );
addFilter(
	'editor.BlockListBlock',
	'hidden-blocks/schedule-indicator',
	withScheduleIndicator
);
```

- [ ] **Step 2: `src/editor.scss`を実装**

```scss
/*
 * エディタ内の目印。
 * バッジはdashiconsフォントで描く（エディタ画面では読み込み済み。
 * enqueue側でも依存に指定している）。
 */

.hidden-blocks-scheduled {
	position: relative;

	// 時計バッジ（スケジュール設定あり）。
	&::after {
		content: "\f145";
		position: absolute;
		top: 4px;
		right: 4px;
		z-index: 10;
		padding: 2px;
		border-radius: 2px;
		background: var(--wp-admin-theme-color, #3858e9);
		color: #fff;
		font-family: dashicons, sans-serif;
		font-size: 16px;
		line-height: 1;
		pointer-events: none;
	}
}

.hidden-blocks-hidden-now {
	opacity: 0.55;

	// 非表示アイコンに切り替え、グレーに。
	&::after {
		content: "\f530";
		background: #757575;
	}
}
```

- [ ] **Step 3: ビルドとlint**

```bash
pnpm build && pnpm lint:all
```

期待: 成功。`build/index.css`が生成される。

- [ ] **Step 4: コミット**

```bash
git add src
git commit -m "エディタ内のスケジュールバッジと期間外の薄表示を追加"
```

---

### Task 6: i18n（.pot生成と日本語翻訳）

**Files:**
- Create: `bin/i18n.sh`
- Create: `languages/hidden-blocks.pot`（生成物）
- Create: `languages/hidden-blocks-ja.po`（訳出）
- Create: `languages/hidden-blocks-ja.mo` / `languages/hidden-blocks-ja-*.json` / `languages/hidden-blocks-ja.l10n.php`（生成物）

**Interfaces:**
- Consumes: スクリプトハンドル`hidden-blocks-editor`が`build/index.js`をenqueueしている構成（Task 3）、`src/index.js`内の`__()`文字列（Task 4・5）
- Produces: 表示文字列変更時に回す`pnpm i18n`コマンド

- [ ] **Step 1: `bin/i18n.sh`を作成**

syntax-highlight-nanoの`bin/i18n.sh`の簡略版。JSエントリが`src/index.js`→`build/index.js`の1本だけなので、参照パス付け替えは1パターンで済む（`admin.js`→`a.js`化けの補正は不要）。

```bash
#!/usr/bin/env bash
#
# 翻訳カタログ（.pot / .po / .mo / .json / .l10n.php）を再生成する。
#
# wp i18n make-json が探すJSONのファイル名は md5( プラグインルートからの相対パス )
# で決まる。enqueueしているのは build/index.js なので、.pot の参照を
# src/index.js から build/index.js に付け替えてから .po / .json を作る。
# 手で make-pot し直さないこと。
#
set -euo pipefail

cd "$(dirname "$0")/.."

SLUG="hidden-blocks"
POT="languages/${SLUG}.pot"
TMP_POT="$(mktemp -t "${SLUG}.pot")"
TMP_PO="$(mktemp -t "${SLUG}.po")"
trap 'rm -f "$TMP_POT" "$TMP_PO"' EXIT

mkdir -p languages

echo "==> .pot を生成"
wp i18n make-pot . "$TMP_POT" --slug="$SLUG" --exclude=build,node_modules,docs,tests,languages

echo "==> JS の参照を src/index.js から build/index.js に付け替え"
sed -E 's|^#: src/index\.js(:[0-9]+)?$|#: build/index.js|' "$TMP_POT" |
	awk '!(($0 ~ /^#: /) && $0 == prev) { print } { prev = $0 }' >"$POT"

echo "==> 各 .po を .pot に追従"
for po in languages/"${SLUG}"-*.po; do
	[ -e "$po" ] || continue
	msgmerge --update --backup=none "$po" "$POT"
	msgattrib --no-obsolete "$po" -o "$TMP_PO" && cp "$TMP_PO" "$po"
done

echo "==> .mo を再ビルド"
for po in languages/"${SLUG}"-*.po; do
	[ -e "$po" ] || continue
	msgfmt --check --check-format --statistics -o "${po%.po}.mo" "$po"
done

echo "==> .json を再生成（--no-purge で .po から JS 文字列を消させない）"
rm -f languages/"${SLUG}"-*-*.json
wp i18n make-json languages/ --no-purge

echo "==> .l10n.php を再ビルド"
rm -f languages/"${SLUG}"-*.l10n.php
wp i18n make-php languages/

echo "==> 検証: JSON のファイル名が enqueue しているパスの md5 と一致するか"
php -r '
$slug = $argv[1];
$ng   = 0;
foreach ( glob( "languages/$slug-*-*.json" ) as $file ) {
	$data = json_decode( file_get_contents( $file ), true );
	$src  = isset( $data["source"] ) ? $data["source"] : "";
	$ok   = basename( $file ) === preg_replace( "/-[0-9a-f]{32}\.json$/", "-" . md5( $src ) . ".json", basename( $file ) );
	printf( "    [%s] %s (%s)\n", $ok ? "OK" : "NG", basename( $file ), $src );
	$ng += $ok ? 0 : 1;
}
if ( $ng ) {
	fwrite( STDERR, "JSON のファイル名が md5( 相対パス ) と一致しません\n" );
	exit( 1 );
}
' "$SLUG"

echo "==> 完了"
```

```bash
chmod +x bin/i18n.sh
```

- [ ] **Step 2: .potを生成し、ja.poの骨組みを作る**

```bash
pnpm i18n
msginit --no-translator --locale=ja_JP.UTF-8 --input=languages/hidden-blocks.pot --output-file=languages/hidden-blocks-ja.po
```

`msginit`が無い環境なら`cp languages/hidden-blocks.pot languages/hidden-blocks-ja.po`し、ヘッダの`Language:`を`ja`に、`Plural-Forms:`を`nplurals=1; plural=0;`に手で直す。

- [ ] **Step 3: `languages/hidden-blocks-ja.po`を訳出**

全msgidを日本語にする。対象文字列と訳（この時点の全表示文字列）:

| msgid | msgstr |
|---|---|
| `Visibility schedule` | `表示スケジュール` |
| `Show from` | `表示開始` |
| `Show until` | `表示終了` |
| `Set date and time` | `日時を設定` |
| `Clear` | `クリア` |
| `The start is at or after the end, so this block is never shown.` | `開始が終了以降のため、このブロックは表示されません。` |
| `Show or hide any block on a schedule. No settings screen — just two fields on every block.` | `ブロックを日時指定で表示・非表示にします。設定画面はなく、各ブロックに2つの項目が付くだけです。` |

（`Plugin Name`のHidden Blocksは固有名詞のため訳さずそのまま）

- [ ] **Step 4: 再生成して未訳ゼロを確認**

```bash
pnpm i18n
msgcmp languages/hidden-blocks-ja.po languages/hidden-blocks.pot
```

期待: `pnpm i18n`が最後まで通り（JSON検証OK）、`msgcmp`がエラーなし（未訳・不一致ゼロ）。

- [ ] **Step 5: コミット**

```bash
git add bin languages
git commit -m "i18n環境と日本語翻訳を追加"
```

---

### Task 7: readme.txt・.distignore・CI

**Files:**
- Create: `readme.txt`
- Create: `.distignore`
- Create: `.github/workflows/ci.yml`
- Create: `.github/dependabot.yml`

**Interfaces:**
- Consumes: pnpmスクリプト`lint:js` / `lint:css` / `build` / `test:php`（Task 1）
- Produces: wordpress.org配布用メタデータとCI

- [ ] **Step 1: `readme.txt`を作成**

`Tested up to:`は現時点のWordPress最新安定版を確認して入れる（`curl -s https://api.wordpress.org/core/version-check/1.7/ | head -c 300`で確認できる。メジャー.マイナーまで、例: `6.9`）。

```
=== Hidden Blocks ===
Contributors: ejointjp
Tags: blocks, schedule, visibility, hide, date
Requires at least: 6.6
Tested up to: 6.9
Stable tag: 0.1.0
Requires PHP: 7.4
License: GPLv2 or later
License URI: https://www.gnu.org/licenses/gpl-2.0.html

Show or hide any block on a schedule. No settings screen — just two fields on every block.

== Description ==

Hidden Blocks adds a simple visibility schedule to every block. Pick a start date, an end date, or both, and the block is shown only inside that window. Outside the window, the block's HTML is not rendered at all.

Built to stay simple:

* No settings screen. Install it and every block gets a "Visibility schedule" panel.
* Two fields per block: "Show from" and "Show until". That's it.
* Works with every block — core, third-party, and nested blocks.
* Output is removed server-side, so hidden content never leaks into HTML, feeds, or search results.
* A clock badge marks scheduled blocks in the editor, and blocks currently hidden on the front end are dimmed.
* Times follow your site's timezone setting.
* No settings, no database tables. Nothing is left behind on uninstall.

== Installation ==

1. Upload the plugin files to the `/wp-content/plugins/hidden-blocks` directory, or install the plugin through the WordPress plugins screen directly.
2. Activate the plugin through the 'Plugins' screen in WordPress.
3. Select any block in the editor and open the "Visibility schedule" panel in the sidebar.

== Frequently Asked Questions ==

= A block did not appear or disappear at the scheduled time =

If you use a page cache (a caching plugin or server-side cache), the change appears when the cached page expires. Shorten the cache lifetime or purge the cache after the scheduled time.

= Does hiding a block delete its content? =

No. The content stays in the editor. Only the front-end output is suppressed while the block is outside its schedule.

= Which timezone is used? =

The site timezone from Settings → General.

== Screenshots ==

1. The "Visibility schedule" panel in the block sidebar.
2. Scheduled blocks are marked with a badge in the editor.

== Changelog ==

= 0.1.0 =
* Initial release.
```

- [ ] **Step 2: `.distignore`を作成**

配布物は`hidden-blocks.php` / `includes/` / `build/` / `languages/` / `readme.txt`のみ（`src/`は含めない方針。CLAUDE.mdに明記済み）。

```
/.git
/.github
/bin
/docs
/node_modules
/src
/tests
.distignore
.editorconfig
.gitignore
.phpcs.xml.dist
CLAUDE.md
package.json
pnpm-lock.yaml
*.zip
```

- [ ] **Step 3: actionsの最新メジャー版を確認**

```bash
gh api repos/actions/checkout/releases/latest --jq .tag_name
gh api repos/actions/setup-node/releases/latest --jq .tag_name
gh api repos/pnpm/action-setup/releases/latest --jq .tag_name
gh api repos/shivammathur/setup-php/releases/latest --jq .tag_name
```

以下のci.ymlの`uses:`のメジャー版（v7 / v7 / v6 / v2）が古ければ最新に置き換える。

- [ ] **Step 4: `.github/workflows/ci.yml`を作成**

```yaml
name: CI

on:
  push:
    branches:
      - main
  pull_request:

# 連続 push で古い実行を打ち切る（実行時間の節約）
concurrency:
  group: ci-${{ github.ref }}
  cancel-in-progress: true

jobs:
  lint-and-test:
    name: Lint and test
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v7

      # pnpm のバージョンは package.json の packageManager に解決させる
      # （with: version: を併記すると "Multiple versions of pnpm specified" で落ちる）。
      - uses: pnpm/action-setup@v6

      - name: Setup Node.js
        uses: actions/setup-node@v7
        with:
          node-version: 24
          cache: 'pnpm'

      - name: Install dependencies
        run: pnpm install

      - name: Lint JS
        run: pnpm run lint:js

      - name: Lint CSS
        run: pnpm run lint:css

      - name: Build
        run: pnpm run build

      - name: Setup PHP
        uses: shivammathur/setup-php@v2
        with:
          php-version: '8.5'
          coverage: none

      - name: Syntax check
        run: |
          find . -path ./node_modules -prune -o -name '*.php' -print0 | xargs -0 -n1 php -l

      - name: Run standalone tests
        run: |
          for f in tests/test-*.php; do
            [ -e "$f" ] || continue
            php "$f" || exit 1
          done

      # composer のグローバル領域はワークスペース外に置く。
      # .phpcs.xml.dist が <file>.</file> の場合、ワークスペース内に入れると
      # phpcs が WPCS 自身のソースまで走査対象に含めてしまう。
      - name: Install PHP_CodeSniffer and WPCS
        run: |
          composer global config --no-plugins allow-plugins.dealerdirect/phpcodesniffer-composer-installer true
          composer global require --no-interaction --no-progress \
            squizlabs/php_codesniffer:^3.13 \
            wp-coding-standards/wpcs:^3.4
          echo "$(composer config --global home)/vendor/bin" >> "$GITHUB_PATH"

      - name: Lint PHP
        run: phpcs
```

- [ ] **Step 5: `.github/dependabot.yml`を作成**

```yaml
version: 2

updates:
  - package-ecosystem: github-actions
    directory: /
    schedule:
      interval: weekly
      day: monday
    open-pull-requests-limit: 5
    commit-message:
      prefix: ci
    labels:
      - dependencies
    # 1件ずつ PR が立つとレビューが分散するのでまとめる
    groups:
      actions:
        patterns:
          - '*'
```

- [ ] **Step 6: 全チェックをローカルで通してコミット**

```bash
pnpm lint:all && pnpm test:php && pnpm build
git add readme.txt .distignore .github
git commit -m "readme.txt・.distignore・CIを追加"
```

---

### Task 8: 手動確認とGitHubリポジトリ作成（メインセッションで実行）

**Files:**
- なし（検証と公開のみ。修正が出たら該当タスクの流儀で直す）

**Interfaces:**
- Consumes: 全タスクの成果物
- Produces: GitHubリポジトリ`ejointjp/hidden-blocks`とpush済みmain

このタスクはブラウザ操作を伴うためsubagentに委譲しない。

- [ ] **Step 1: wpdockerにプラグインを配置**

```bash
ls /Users/fujisaki/Dev/wpdocker
```

wpdocker内のWordPressの`wp-content/plugins`の実パスを確認し、symlinkを張って有効化する（symlinkが効かない構成ならコピーで配置。パスは実環境に合わせる）:

```bash
ln -s /Users/fujisaki/Dev/wordpress-plugins/hidden-blocks <wpdockerのplugins実パス>/hidden-blocks
```

管理画面 → プラグイン → Hidden Blocks を有効化。

- [ ] **Step 2: エディタでの手動確認チェックリスト**

投稿を新規作成して確認:

1. 段落ブロック選択 → サイドバーに「表示スケジュール」パネルが出る（サイト言語日本語で訳が出ることも同時に確認）
2. パネルはデフォルト閉じ。開いて「日時を設定」→ ピッカー表示、「クリア」→ ボタンに戻る
3. 表示開始を未来に設定 → ブロックに時計→非表示アイコンのバッジ＋薄表示になる
4. 投稿を保存 → プレビュー（フロント）でそのブロックが出ない。ページのHTMLソースにも中身が無い
5. 表示開始を過去に変更 → バッジが時計に戻り薄表示解除 → フロントで表示される
6. 表示終了を過去に設定 → フロントで非表示
7. 開始＞終了に設定 → パネルに警告Noticeが出る
8. グループブロックの中の段落に設定 → ネストでも同様に動く
9. 画像・見出し・サードパーティブロック（haku-blocks等が入っていれば）でもパネルが出る
10. 再読込しても設定値が保持されている
11. スケジュール未設定の通常ブロックの表示・保存に影響がない

- [ ] **Step 3: 問題があれば修正**

修正は該当タスクのファイル・流儀に従い、`pnpm lint:all && pnpm test:php && pnpm build`を通してからコミットする。

- [ ] **Step 4: GitHubリポジトリを作成してpush**

既存プラグインの公開範囲に合わせる:

```bash
gh repo view ejointjp/syntax-highlight-nano --json visibility --jq .visibility
```

```bash
gh repo create ejointjp/hidden-blocks --source=. --push $( [ "$(gh repo view ejointjp/syntax-highlight-nano --json visibility --jq .visibility)" = "PUBLIC" ] && echo --public || echo --private )
```

- [ ] **Step 5: CIが通ることを確認**

```bash
gh run watch --repo ejointjp/hidden-blocks --exit-status
```

期待: CI成功。失敗したらログを読み修正してpush（ここまでやって導入完了）。

- [ ] **Step 6: 完了報告**

wordpress.org公開（初回申請・デプロイ環境）はこの計画の対象外。次の作業として`/wp-plugin-publish`のセットアップ（references/setup.md）を案内する。申請前にwordpress.orgで「Hidden Blocks」の同名プラグインが無いか検索することを忘れない。
