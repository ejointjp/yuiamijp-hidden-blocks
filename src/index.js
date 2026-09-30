/**
 * yuiami.jp Hidden Blocks エディタ拡張。
 *
 * 全ブロックにスケジュール属性を注入し、サイドバーに
 * 「Visibility schedule」パネルを追加する。
 */

/**
 * WordPress dependencies
 */
import { addFilter } from '@wordpress/hooks';
import { BlockControls, InspectorControls } from '@wordpress/block-editor';
import {
	BaseControl,
	Button,
	DateTimePicker,
	Dropdown,
	Notice,
	PanelBody,
	ToolbarButton,
} from '@wordpress/components';
import { createHigherOrderComponent, useInstanceId } from '@wordpress/compose';
import { date as formatDate, getSettings } from '@wordpress/date';
import { __ } from '@wordpress/i18n';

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
 * 属性の日時文字列が形式・実在の両方を満たすかを判定する。
 *
 * 形式外・実在しない日時は false を返す。呼び出し側はその条件を無視する
 * （PHP側の yuiamijp_hidden_blocks_parse_datetime() と同じフェイルオープン）。
 *
 * @param {?string} value 属性値。
 * @return {boolean} 妥当な日時ならtrue。
 */
function isValidDateValue( value ) {
	if ( typeof value !== 'string' ) {
		return false;
	}

	const matched = DATE_PATTERN.exec( value );
	if ( ! matched ) {
		return false;
	}

	const [ , year, month, day, hour, minute, second ] = matched.map( Number );
	// 組み立てるのはブラウザのローカル時刻。属性値はサイトタイムゾーンの
	// 壁時計時刻なので絶対時刻としては正しくないが、ここでは日付が実在するかを
	// 見るだけなので影響しない。
	const parsed = new Date( year, month - 1, day, hour, minute, second );

	// 実在しない日付（2026-02-30 等）や範囲外の値はロールオーバーして別の日時に
	// なるため、日付は組み立て後の値と突き合わせ、時刻は範囲で弾く。時刻を
	// 突き合わせないのは、夏時間で存在しない時刻（例: 02:30）をPHP側が
	// ロールオーバー後の時刻として受理するため。判定を食い違わせない。
	return (
		hour <= 23 &&
		minute <= 59 &&
		second <= 59 &&
		parsed.getFullYear() === year &&
		parsed.getMonth() === month - 1 &&
		parsed.getDate() === day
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
 * 形式外の値はその条件を無視する（PHP側のフェイルオープンと同じ）。
 * 検証を通った値は同一形式のゼロ埋め文字列なので、辞書順比較が
 * 時系列比較になる。
 *
 * @param {?string} startValue 表示開始日時の属性値。
 * @param {?string} endValue   表示終了日時の属性値。
 * @return {boolean} 期間外（フロントで非表示）ならtrue。
 */
function isHiddenNow( startValue, endValue ) {
	const start = isValidDateValue( startValue ) ? startValue : undefined;
	const end = isValidDateValue( endValue ) ? endValue : undefined;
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
	'yuiamijp-hidden-blocks/add-attributes',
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
	const id = useInstanceId( ScheduleField, 'yuiamijp-hidden-blocks-field' );
	return (
		<BaseControl
			__nextHasNoMarginBottom
			id={ id }
			label={ label }
			className="yuiamijp-hidden-blocks-field"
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
						{ __( 'Clear', 'yuiamijp-hidden-blocks' ) }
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
					{ __( 'Set date and time', 'yuiamijp-hidden-blocks' ) }
				</Button>
			) }
		</BaseControl>
	);
}

/**
 * スケジュールの入力欄一式（開始・終了の2欄と、開始が終了以降のときの警告）。
 *
 * サイドバーのパネルとツールバーのドロップダウンの両方で使う。
 *
 * @param {Object}   props                   コンポーネントprops。
 * @param {?string}  props.hiddenBlocksStart 表示開始日時の属性値。
 * @param {?string}  props.hiddenBlocksEnd   表示終了日時の属性値。
 * @param {Function} props.setAttributes     属性更新コールバック。
 * @return {Element} 入力欄一式。
 */
function ScheduleFields( {
	hiddenBlocksStart,
	hiddenBlocksEnd,
	setAttributes,
} ) {
	return (
		<>
			<ScheduleField
				label={ __( 'Show from', 'yuiamijp-hidden-blocks' ) }
				value={ hiddenBlocksStart }
				onChange={ ( next ) =>
					setAttributes( { hiddenBlocksStart: next } )
				}
			/>
			<ScheduleField
				label={ __( 'Show until', 'yuiamijp-hidden-blocks' ) }
				value={ hiddenBlocksEnd }
				onChange={ ( next ) =>
					setAttributes( { hiddenBlocksEnd: next } )
				}
			/>
			{ /* 形式外の値はフロントでその条件ごと無視されるため、警告の
			     対象にもしない。検証を通った値は同一形式のゼロ埋め
			     文字列なので、辞書順比較が時系列比較になる。 */ }
			{ isValidDateValue( hiddenBlocksStart ) &&
				isValidDateValue( hiddenBlocksEnd ) &&
				hiddenBlocksStart >= hiddenBlocksEnd && (
					<Notice status="warning" isDismissible={ false }>
						{ __(
							'The start is at or after the end, so this block is never shown.',
							'yuiamijp-hidden-blocks'
						) }
					</Notice>
				) }
		</>
	);
}

/**
 * ブロックのサイドバーに「Visibility schedule」パネルを追加し、スケジュール
 * 設定済みのブロックのツールバーに同じ入力欄をドロップダウンで開くボタンを
 * 足すHOC。
 *
 * ツールバーからサイドバーのパネルを開く形にしていないのは、WP 7.x の
 * インスペクタが「コンテンツ」タブを持つブロック（画像など）でそちらを先に
 * 開くため。タブを切り替えるアクション（requestInspectorTab）は非公開APIで、
 * プラグインからは使えない。
 */
const withSchedulePanel = createHigherOrderComponent( ( BlockEdit ) => {
	return ( props ) => {
		const { setAttributes } = props;
		const { hiddenBlocksStart, hiddenBlocksEnd } = props.attributes || {};
		// 形式外の値は目印（withScheduleIndicator）側でも無視されるため、
		// ツールバーボタンの出し分けも検証を通った値だけで判断する。
		const hasSchedule =
			isValidDateValue( hiddenBlocksStart ) ||
			isValidDateValue( hiddenBlocksEnd );
		const fields = (
			<ScheduleFields
				hiddenBlocksStart={ hiddenBlocksStart }
				hiddenBlocksEnd={ hiddenBlocksEnd }
				setAttributes={ setAttributes }
			/>
		);

		return (
			<>
				<BlockEdit { ...props } />
				{ hasSchedule && (
					<BlockControls group="block">
						<Dropdown
							contentClassName="yuiamijp-hidden-blocks-dropdown"
							popoverProps={ { placement: 'bottom-start' } }
							renderToggle={ ( { isOpen, onToggle } ) => (
								<ToolbarButton
									// ブロック右上の目印（非表示中は目隠し、
									// 表示中は時計）と同じアイコンを出す。
									icon={
										isHiddenNow(
											hiddenBlocksStart,
											hiddenBlocksEnd
										)
											? 'hidden'
											: 'clock'
									}
									label={ __(
										'Visibility schedule',
										'yuiamijp-hidden-blocks'
									) }
									onClick={ onToggle }
									aria-expanded={ isOpen }
									aria-haspopup="true"
								/>
							) }
							renderContent={ () => fields }
						/>
					</BlockControls>
				) }
				<InspectorControls>
					<PanelBody
						title={ __(
							'Visibility schedule',
							'yuiamijp-hidden-blocks'
						) }
						initialOpen={ hasSchedule }
					>
						{ fields }
					</PanelBody>
				</InspectorControls>
			</>
		);
	};
}, 'withSchedulePanel' );
addFilter(
	'editor.BlockEdit',
	'yuiamijp-hidden-blocks/schedule-panel',
	withSchedulePanel
);

/**
 * スケジュール設定済みブロックにエディタ内で目印を付けるHOC。
 *
 * - yuiamijp-hidden-blocks-scheduled: 設定あり（破線の枠＋右上に時計アイコン）
 * - yuiamijp-hidden-blocks-hidden-now: 現在が期間外（上に加えて薄表示にし、枠を
 *   グレー・アイコンを目隠しに差し替える）
 */
const withScheduleIndicator = createHigherOrderComponent(
	( BlockListBlock ) => {
		return ( props ) => {
			const { hiddenBlocksStart, hiddenBlocksEnd } =
				props.attributes || {};

			// 形式外の値はその条件を無視する（PHP側のフェイルオープンと同じ）。
			if (
				! isValidDateValue( hiddenBlocksStart ) &&
				! isValidDateValue( hiddenBlocksEnd )
			) {
				return <BlockListBlock { ...props } />;
			}

			const className =
				'yuiamijp-hidden-blocks-scheduled' +
				( isHiddenNow( hiddenBlocksStart, hiddenBlocksEnd )
					? ' yuiamijp-hidden-blocks-hidden-now'
					: '' );

			// 他プラグインが同じeditor.BlockListBlockフィルタで付けたクラスを
			// 消さないよう、上書きせず連結する。
			return (
				<BlockListBlock
					{ ...props }
					className={
						props.className
							? props.className + ' ' + className
							: className
					}
				/>
			);
		};
	},
	'withScheduleIndicator'
);
addFilter(
	'editor.BlockListBlock',
	'yuiamijp-hidden-blocks/schedule-indicator',
	withScheduleIndicator
);
