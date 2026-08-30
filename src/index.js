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
import { createHigherOrderComponent, useInstanceId } from '@wordpress/compose';
import { date as formatDate, dateI18n, getSettings } from '@wordpress/date';
import { __, sprintf } from '@wordpress/i18n';

import './editor.scss';

/**
 * 属性に保存する日時形式（サイトタイムゾーンのローカル日時）。
 * PHP側（includes/visibility.php）のパース形式と対。変更禁止。
 */
const DATE_FORMAT = 'Y-m-d\\TH:i:s';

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
	const parsed = new Date( year, month - 1, day, hour, minute, second );

	// 実在しない日付（2026-02-30 等）や範囲外の値はロールオーバーして別の日時に
	// なるため、日付は組み立て後の値と突き合わせ、時刻は範囲で弾く。時刻を
	// 突き合わせないのは、夏時間で存在しない時刻（例: 02:30）をPHP側が
	// ロールオーバー後の時刻として受理するため。判定を食い違わせない。
	if (
		hour > 23 ||
		minute > 59 ||
		second > 59 ||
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
 * 呼び出し側で形式を検証済みの値だけを渡すこと（形式外はundefinedにする）。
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
	// BaseControlはlabel指定時にidも必須（未指定はeslintの
	// no-base-control-with-label-without-idで検出される）。1ブロックにつき
	// 本欄が2つ（開始・終了）同時に描画されるため、固定文字列だと衝突する。
	const id = useInstanceId( ScheduleField, 'hidden-blocks-field' );
	return (
		<BaseControl
			__nextHasNoMarginBottom
			id={ id }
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
						onChange(
							formatDate( DATE_FORMAT, new Date(), undefined )
						)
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
		const { setAttributes } = props;
		const { hiddenBlocksStart, hiddenBlocksEnd } = props.attributes || {};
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
								<Notice
									status="warning"
									isDismissible={ false }
								>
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
addFilter(
	'editor.BlockEdit',
	'hidden-blocks/schedule-panel',
	withSchedulePanel
);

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
addFilter(
	'editor.BlockListBlock',
	'hidden-blocks/schedule-indicator',
	withScheduleIndicator
);
