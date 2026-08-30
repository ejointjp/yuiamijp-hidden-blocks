# エディタ内バッジへの日時表示 実装プラン

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** エディタ内のスケジュール済みブロックのバッジに、設定した日時そのものを表示する。

**Architecture:** 既存の `editor.BlockListBlock` フィルタの HOC を拡張し、`wrapperProps` に `data-hidden-blocks-label` 属性を足す。CSS は `content: attr(data-hidden-blocks-label)` でその値を描く。あわせて属性値のパース処理を JS 側にも入れ、形式外の値を無視するフェイルオープンの挙動を PHP 側と揃える。

**Tech Stack:** WordPress ブロックエディタ（`@wordpress/hooks` / `@wordpress/compose` / `@wordpress/date` / `@wordpress/i18n`）、SCSS、`@wordpress/scripts`（ビルドと lint）、WP-CLI（i18n）。

**設計書:** `docs/superpowers/specs/2026-08-30-editor-schedule-badge-design.md`

## Global Constraints

- 属性名 `hiddenBlocksStart` / `hiddenBlocksEnd` と日時形式 `Y-m-d\TH:i:s`（サイトタイムゾーンのローカル日時）は変更しない。保存済み投稿を壊すため
- DB に独自データを持たない（オプション・テーブル・トランジェント禁止）
- 表示文字列は英語で書き `__()` / `sprintf()` に通す。テキストドメインは `hidden-blocks`
- 表示文字列を追加・変更したら `bin/i18n.sh` を実行してカタログを追従させる。未訳を残してコミットしない
- `src/` を触ったら `pnpm build` を通す。enqueue は `build/index.asset.php` から依存と版を読むため、ビルドしないと反映されない
- 機能を足す方向ではなく削る方向を選ぶ。このプランの範囲を超える機能追加はしない
- プラグインのバージョンは上げない（0.1.0 は未公開のため、この変更も初回リリースに含める）
- ドキュメント（readme.txt・設計書）は通常の日本語または英語で書く。チャットの圧縮文体を持ち込まない

---

### Task 1: バッジに日時を出す（エディタ実装）

**Files:**
- Modify: `src/index.js`（import 行、`isHiddenNow`、`withScheduleIndicator`。ヘルパー関数を追加）
- Modify: `src/editor.scss`（`.hidden-blocks-scheduled::after` と `.hidden-blocks-hidden-now::after`）

**Interfaces:**
- Consumes: 既存の定数 `DATE_FORMAT`（`'Y-m-d\\TH:i:s'`）と `@wordpress/date` の `date`（`formatDate` としてインポート済み）
- Produces:
  - `parseAttributeDate( value: ?string ): Date|null` — 属性値を検証してブラウザローカルの `Date` を返す。形式外・実在しない日付は `null`
  - `utcOffsetString( parsed: Date ): string` — `Date` のUTCオフセットを `"+09:00"` 形式で返す
  - `formatScheduleDate( parsed: Date ): string` — サイト設定の日付・時刻書式で整形した文字列
  - `buildScheduleLabel( start: Date|null, end: Date|null, hiddenNow: boolean ): string` — バッジに出す文言
  - DOM 属性 `data-hidden-blocks-label` — CSS が `attr()` で読む

- [ ] **Step 1: import 行に `dateI18n` と `sprintf` を足す**

`src/index.js` の import 部分を次の2行に差し替える。

```js
import { date as formatDate, dateI18n, getSettings } from '@wordpress/date';
import { __, sprintf } from '@wordpress/i18n';
```

- [ ] **Step 2: 属性値のパースと整形のヘルパーを追加する**

`DATE_FORMAT` の定義の直後（`is12HourTime()` の手前）に次を挿入する。

```js
/**
 * 属性値の形式を検証する正規表現。DATE_FORMAT と対。
 */
const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})$/;

/**
 * 属性の日時文字列を Date に変換する。
 *
 * 形式外・実在しない日時は null を返す。呼び出し側はその条件を無視する
 * （PHP側の hidden_blocks_parse_datetime() と同じフェイルオープン）。
 *
 * 返す Date はブラウザのローカル時刻として組み立てたもの。属性値は
 * サイトタイムゾーンの壁時計時刻なので、絶対時刻としては正しくない。
 * 表示専用（formatScheduleDate）に使い、期間の判定には使わない。
 *
 * @param {?string} value 属性値。
 * @return {Date|null} 変換結果。形式外はnull。
 */
function parseAttributeDate( value ) {
	if ( typeof value !== 'string' ) {
		return null;
	}

	const matched = DATE_PATTERN.exec( value );
	if ( ! matched ) {
		return null;
	}

	const [ , year, month, day, hour, minute, second ] = matched.map( Number );
	if ( hour > 23 || minute > 59 || second > 59 ) {
		return null;
	}

	// 実在しない日付（2026-02-30 等）はロールオーバーして別の日になるため、
	// 組み立て後の値と突き合わせて弾く。
	const parsed = new Date( year, month - 1, day, hour, minute, second );
	if (
		parsed.getFullYear() !== year ||
		parsed.getMonth() !== month - 1 ||
		parsed.getDate() !== day
	) {
		return null;
	}

	return parsed;
}

/**
 * Date のUTCオフセットを "+09:00" 形式で返す。
 *
 * @param {Date} parsed 対象の日時。
 * @return {string} UTCオフセット。
 */
function utcOffsetString( parsed ) {
	const offset = -parsed.getTimezoneOffset();
	const sign = offset < 0 ? '-' : '+';
	const absolute = Math.abs( offset );
	const hours = String( Math.floor( absolute / 60 ) ).padStart( 2, '0' );
	const minutes = String( absolute % 60 ).padStart( 2, '0' );
	return `${ sign }${ hours }:${ minutes }`;
}

/**
 * 属性の日時をサイト設定の日付・時刻書式で整形する。
 *
 * dateI18n はタイムゾーンを省略するとサイトのタイムゾーンへ変換してしまう。
 * parseAttributeDate が返す Date はブラウザのローカル時刻として組み立てた
 * 壁時計時刻なので、ブラウザとサイトのタイムゾーンが違う環境では変換の分だけ
 * ずれる。ブラウザ自身のオフセットを渡して変換を起こさせない。
 *
 * @param {Date} parsed 整形する日時。
 * @return {string} 表示用の日時文字列。
 */
function formatScheduleDate( parsed ) {
	const { formats } = getSettings();
	return dateI18n(
		formats.date + ' ' + formats.time,
		parsed,
		utcOffsetString( parsed )
	);
}
```

- [ ] **Step 3: バッジ文言を組み立てるヘルパーを追加する**

Step 2 で追加したブロックの直後に続けて挿入する。

```js
/**
 * バッジに出す文言を組み立てる。
 *
 * @param {?Date}   start     表示開始日時（無効ならnull）。
 * @param {?Date}   end       表示終了日時（無効ならnull）。
 * @param {boolean} hiddenNow 現在フロントで非表示ならtrue。
 * @return {string} バッジの文言。
 */
function buildScheduleLabel( start, end, hiddenNow ) {
	let label;

	if ( start && end ) {
		label = sprintf(
			/* translators: 1: start date and time. 2: end date and time. */
			__( '%1$s → %2$s', 'hidden-blocks' ),
			formatScheduleDate( start ),
			formatScheduleDate( end )
		);
	} else if ( start ) {
		label = sprintf(
			/* translators: %s: start date and time. */
			__( 'From %s', 'hidden-blocks' ),
			formatScheduleDate( start )
		);
	} else {
		label = sprintf(
			/* translators: %s: end date and time. */
			__( 'Until %s', 'hidden-blocks' ),
			formatScheduleDate( end )
		);
	}

	if ( ! hiddenNow ) {
		return label;
	}

	return sprintf(
		/* translators: %s: the schedule, already formatted. */
		__( 'Hidden now: %s', 'hidden-blocks' ),
		label
	);
}
```

- [ ] **Step 4: `withScheduleIndicator` を差し替える**

`src/index.js` 末尾の HOC 本体（`const withScheduleIndicator = ...` から `);` まで）を次に差し替える。`addFilter( 'editor.BlockListBlock', ... )` の呼び出しはそのまま残す。

```js
/**
 * スケジュール設定済みブロックにエディタ内で目印を付けるHOC。
 *
 * - hidden-blocks-scheduled: 設定あり（時計アイコン＋設定日時のバッジ）
 * - hidden-blocks-hidden-now: 現在が期間外（薄表示＋バッジを非表示アイコンに）
 * - data-hidden-blocks-label: バッジに描く文言（CSSがattr()で読む）
 */
const withScheduleIndicator = createHigherOrderComponent(
	( BlockListBlock ) => {
		return ( props ) => {
			const { hiddenBlocksStart, hiddenBlocksEnd } =
				props.attributes || {};

			// 形式外の値はその条件を無視する（PHP側のフェイルオープンと同じ）。
			const start = parseAttributeDate( hiddenBlocksStart );
			const end = parseAttributeDate( hiddenBlocksEnd );

			if ( ! start && ! end ) {
				return <BlockListBlock { ...props } />;
			}

			// 判定は属性の文字列同士で行う（同一形式のゼロ埋め文字列なので
			// 辞書順比較が時系列比較になる）。Date は表示にだけ使う。
			const hiddenNow = isHiddenNow(
				start ? hiddenBlocksStart : undefined,
				end ? hiddenBlocksEnd : undefined
			);

			const className =
				'hidden-blocks-scheduled' +
				( hiddenNow ? ' hidden-blocks-hidden-now' : '' );

			// 他プラグインが同じeditor.BlockListBlockフィルタで付けたクラスや
			// wrapperPropsを消さないよう、上書きせず連結・展開する。
			return (
				<BlockListBlock
					{ ...props }
					className={
						props.className
							? props.className + ' ' + className
							: className
					}
					wrapperProps={ {
						...props.wrapperProps,
						'data-hidden-blocks-label': buildScheduleLabel(
							start,
							end,
							hiddenNow
						),
					} }
				/>
			);
		};
	},
	'withScheduleIndicator'
);
```

- [ ] **Step 5: `isHiddenNow` のコメントを実態に合わせる**

`isHiddenNow` は本体を変えない。呼び出し側で検証済みの値だけを渡すようになったため、JSDoc の引数説明を次に差し替える。

```js
/**
 * 現在（サイトタイムゾーン）がスケジュール期間外かを判定する。
 *
 * 同一形式のゼロ埋め文字列同士なので、辞書順比較が時系列比較になる。
 * 呼び出し側で形式を検証済みの値だけを渡すこと（形式外はundefinedにする）。
 *
 * @param {?string} start 表示開始日時。
 * @param {?string} end   表示終了日時。
 * @return {boolean} 期間外（フロントで非表示）ならtrue。
 */
```

- [ ] **Step 6: CSS をテキスト入りバッジに差し替える**

`src/editor.scss` の全体を次に差し替える。

```scss
/*
 * エディタ内の目印。
 * バッジのアイコンはdashiconsフォントで描く（エディタ画面では読み込み済み。
 * enqueue側でも依存に指定している）。dashiconsは私用領域のアイコングリフしか
 * 持たないため、続く日時テキストは次のフォントにフォールバックして描かれる。
 * 日時の文言はJS側がdata-hidden-blocks-label属性に入れる。
 */

.hidden-blocks-scheduled {
	position: relative;

	// 時計アイコン＋設定日時（スケジュール設定あり）。
	&::after {
		content: "\f145\00a0" attr(data-hidden-blocks-label);
		position: absolute;
		top: 4px;
		right: 4px;
		z-index: 10;
		max-width: calc(100% - 8px);
		overflow: hidden;
		padding: 2px 6px;
		border-radius: 2px;
		background: var(--wp-admin-theme-color, #3858e9);
		color: #fff;
		font-family: dashicons, sans-serif;
		font-size: 11px;
		line-height: 1.6;
		white-space: nowrap;
		text-overflow: ellipsis;
		pointer-events: none;
	}
}

.hidden-blocks-hidden-now {
	opacity: 0.55;

	// 非表示アイコンに切り替え、グレーに。
	&::after {
		content: "\f530\00a0" attr(data-hidden-blocks-label);
		background: #757575;
	}
}
```

- [ ] **Step 7: ビルドする**

Run: `pnpm build`
Expected: エラーなく終了し、`build/index.js` と `build/index.css`、`build/index-rtl.css`、`build/index.asset.php` が更新される。

- [ ] **Step 8: lint を通す**

Run: `pnpm run lint:js && pnpm run lint:css`
Expected: どちらもエラーなし。

`@wordpress/i18n-translator-comments` ルールは、プレースホルダを含む文字列の直前に `/* translators: ... */` コメントを要求する。Step 3 のコードはこれを満たしている。指摘が出た場合はコメントの位置（`__()` の呼び出しの直前）を確認する。

- [ ] **Step 9: 実サイトで目視確認する**

wpdocker のテストサイトで、1つの投稿に段落ブロックを4つ置いて確認する。

1. 開始・終了の両方を過去〜未来にまたぐよう設定 → バッジが `開始 → 終了` の形になり、ブロックは淡色でないこと
2. 開始のみを未来に設定 → バッジが `Hidden now: <開始>から` の形（日本語カタログ適用後は Task 2 の訳文）になり、ブロックが淡色になること
3. 終了のみを過去に設定 → バッジが `Hidden now: <終了>まで` の形になり、ブロックが淡色になること
4. 設定なし → バッジが出ないこと

続けて次も確認する。

- 2カラムブロックの狭い方に3のブロックを入れ、バッジが本文を覆い尽くさず末尾が `…` で省略されること
- 設定 → 一般で日付形式・時刻形式を変えるとバッジの表記も変わること

- [ ] **Step 10: コミットする**

```bash
git add src/index.js src/editor.scss
git commit -m "エディタのバッジに設定日時を表示する"
```

`build/` は .gitignore 済みのため、コミット対象に入らないのが正しい。

---

### Task 2: 翻訳カタログを追従させる

**Files:**
- Modify: `languages/hidden-blocks.pot`（`bin/i18n.sh` が再生成）
- Modify: `languages/hidden-blocks-ja.po`（新規4件の訳を書く）
- Modify: `languages/hidden-blocks-ja.mo` / `languages/hidden-blocks-ja-*.json` / `languages/hidden-blocks-ja.l10n.php`（`bin/i18n.sh` が再生成）

**Interfaces:**
- Consumes: Task 1 で追加した4つの原文 `%1$s → %2$s` / `From %s` / `Until %s` / `Hidden now: %s`
- Produces: なし（カタログのみ）

- [ ] **Step 1: カタログを再生成する**

Run: `pnpm run i18n`
Expected: 最後に `==> 完了` が出る。途中の検証で JSON のファイル名がすべて `[OK]` であること。

`bin/i18n.sh` は `.pot` の JS 参照を `src/index.js` から `build/index.js` に付け替えてから `.po` と `.json` を作る。手で `wp i18n make-pot` をやり直さないこと。

- [ ] **Step 2: 未訳が4件になっていることを確認する**

Run: `msgattrib --untranslated languages/hidden-blocks-ja.po | grep -c '^msgid "'`
Expected: `4`（`From %s` / `Until %s` / `%1$s → %2$s` / `Hidden now: %s`）

- [ ] **Step 3: 日本語訳を書く**

`languages/hidden-blocks-ja.po` の該当4件の `msgstr` を埋める。

```po
#: build/index.js
msgid "%1$s → %2$s"
msgstr "%1$s → %2$s"

#: build/index.js
msgid "From %s"
msgstr "%sから"

#: build/index.js
msgid "Until %s"
msgstr "%sまで"

#: build/index.js
msgid "Hidden now: %s"
msgstr "非表示中: %s"
```

和欧混植に半角スペースを入れない方針のため、`%sから` / `%sまで` はスペースなしで書く。

- [ ] **Step 4: 訳を反映して未訳ゼロを確認する**

Run: `pnpm run i18n && msgattrib --untranslated languages/hidden-blocks-ja.po | grep -c '^msgid "'`
Expected: `0`（`grep -c` は該当なしで終了コード1を返すため、`0` が出力されれば成功）

- [ ] **Step 5: コミットする**

```bash
git add languages
git commit -m "バッジの日時表示の文字列を翻訳カタログに追従"
```

---

### Task 3: readme.txt のバッジの説明を更新する

**Files:**
- Modify: `readme.txt`（Description の箇条書き1行、Screenshots の2番）

**Interfaces:**
- Consumes: Task 1 のバッジ仕様
- Produces: なし

- [ ] **Step 1: Description の箇条書きを差し替える**

現在の行:

```
* A clock badge marks scheduled blocks in the editor. Blocks that are currently hidden on the front end appear dimmed in the editor, so you can spot them at a glance.
```

差し替え後:

```
* Scheduled blocks are badged in the editor with the dates you set, so you can read the schedule without opening the sidebar. Blocks that are currently hidden on the front end are dimmed and labelled "Hidden now".
```

- [ ] **Step 2: Screenshots の2番を差し替える**

現在の行:

```
2. Scheduled blocks are marked with a badge in the editor.
```

差し替え後:

```
2. Scheduled blocks show their dates on a badge in the editor.
```

- [ ] **Step 3: Changelog を触らないことを確認する**

`Stable tag: 0.1.0` は未公開の初回リリース。`== Changelog ==` の `= 0.1.0 = * Initial release.` はそのまま残す。バージョン番号（`readme.txt` / `hidden-blocks.php` / `package.json`）も上げない。

- [ ] **Step 4: PHP 側の lint とテストが通ることを確認する**

Run: `pnpm run lint:php && pnpm run test:php`
Expected: どちらもエラーなし。今回 PHP は変更していないため、変更前と同じ結果になる。

- [ ] **Step 5: コミットする**

```bash
git add readme.txt
git commit -m "readme.txtのバッジの説明を日時表示に合わせて更新"
```
