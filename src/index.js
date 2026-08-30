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
 * スケジュール設定済みブロックにエディタ内で目印クラスを付けるHOC。
 *
 * - hidden-blocks-scheduled: 設定あり（時計バッジを表示）
 * - hidden-blocks-hidden-now: 現在が期間外（薄表示＋バッジを非表示アイコンに）
 */
const withScheduleIndicator = createHigherOrderComponent(
	( BlockListBlock ) => {
		return ( props ) => {
			const { hiddenBlocksStart, hiddenBlocksEnd } =
				props.attributes || {};

			if ( ! hiddenBlocksStart && ! hiddenBlocksEnd ) {
				return <BlockListBlock { ...props } />;
			}

			const className =
				'hidden-blocks-scheduled' +
				( isHiddenNow( hiddenBlocksStart, hiddenBlocksEnd )
					? ' hidden-blocks-hidden-now'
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
	'hidden-blocks/schedule-indicator',
	withScheduleIndicator
);
