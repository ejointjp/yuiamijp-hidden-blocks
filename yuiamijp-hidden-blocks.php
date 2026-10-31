<?php
/**
 * Plugin Name: yuiami.jp Hidden Blocks
 * Description: Show or hide any block on a schedule. No settings screen — just two fields on every block.
 * Version: 1.0.1
 * Requires at least: 6.6
 * Requires PHP: 7.4
 * Author: Takashi Fujisaki
 * Author URI: https://yuiami.jp
 * License: GPLv2 or later
 * License URI: https://www.gnu.org/licenses/gpl-2.0.html
 * Text Domain: yuiamijp-hidden-blocks
 * Domain Path: /languages
 *
 * @package Yuiamijp_Hidden_Blocks
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

define( 'YUIAMIJP_HIDDEN_BLOCKS_VERSION', '1.0.1' );
define( 'YUIAMIJP_HIDDEN_BLOCKS_PLUGIN_DIR', plugin_dir_path( __FILE__ ) );
define( 'YUIAMIJP_HIDDEN_BLOCKS_PLUGIN_URL', plugin_dir_url( __FILE__ ) );

require YUIAMIJP_HIDDEN_BLOCKS_PLUGIN_DIR . 'includes/visibility.php';
require YUIAMIJP_HIDDEN_BLOCKS_PLUGIN_DIR . 'includes/attributes.php';

/**
 * スケジュール期間外のブロックの出力を空にする。
 *
 * 属性を持たないブロックは即returnするため、通常のページ表示への
 * オーバーヘッドは実質ゼロ。block-rendererルート（エディタのプレビュー）は
 * yuiamijp_hidden_blocks_is_block_renderer_request() で除外する。
 *
 * @param string $block_content ブロックのHTML出力。
 * @param array  $block         パース済みブロック（attrs含む）。
 * @return string 期間外なら空文字、それ以外は元の出力。
 */
function yuiamijp_hidden_blocks_filter_render_block( $block_content, $block ) {
	if ( empty( $block['attrs']['hiddenBlocksStart'] ) && empty( $block['attrs']['hiddenBlocksEnd'] ) ) {
		return $block_content;
	}

	if ( yuiamijp_hidden_blocks_is_block_renderer_request() ) {
		return $block_content;
	}

	if ( yuiamijp_hidden_blocks_is_hidden( $block['attrs'], current_datetime(), wp_timezone() ) ) {
		return '';
	}

	return $block_content;
}
add_filter( 'render_block', 'yuiamijp_hidden_blocks_filter_render_block', 10, 2 );

// 属性はエディタ側（src/index.js の blocks.registerBlockType）だけでなく、サーバー側の
// ブロック登録にも足す。エディタのServerSideRenderが叩く /wp/v2/block-renderer/<name> は
// リクエストの attributes をサーバー登録済みのスキーマで additionalProperties: false として
// 検証するため、サーバーに未登録の属性が付いているとダイナミックブロック（core/archives・
// core/rss 等）のプレビューが400で落ちる。プラグイン読み込み時点でフックしておけば、
// コアブロックを含む全ブロックの登録（init）に間に合う。
add_filter( 'register_block_type_args', 'yuiamijp_hidden_blocks_add_schedule_attributes' );

/**
 * 現在のリクエストがブロックエディタのプレビュー描画（block-rendererルート）かを判定する。
 *
 * なぜblock-rendererだけ除外するのか: `/wp/v2/block-renderer/<name>` はエディタが
 * ServerSideRender用に叩く専用エンドポイントで、内部で render_block() を通す。ここに
 * スケジュール判定を効かせたままだと、core/rss・core/archives・core/calendar・
 * core/latest-comments などSSRに依存するブロックはスケジュール設定中エディタ上で
 * ずっと空欄になり、中身を見ながら設定できなくなる。
 *
 * なぜREST全体を除外しないのか: 他のRESTルート（例: /wp/v2/posts の content.rendered）は
 * ヘッドレス配信などでそのまま外部に公開されうる。REST全体でフィルタを外すと、期間外の
 * ブロックの内容がAPI経由で漏れてしまう。そのため除外はblock-rendererルートに限定する。
 *
 * ルート判定は名前空間を決め打ちせず、パスに `/block-renderer/` を含むかで見る。現在の
 * RESTルートが取得できない場合（$GLOBALS['wp']が無い等）は「block-rendererではない」と
 * 扱い、通常どおりフィルタを効かせる（フェイルセーフ側）。
 *
 * @return bool block-rendererルートへのRESTリクエスト中ならtrue。
 */
function yuiamijp_hidden_blocks_is_block_renderer_request() {
	if ( ! defined( 'REST_REQUEST' ) || ! REST_REQUEST ) {
		return false;
	}

	$route = isset( $GLOBALS['wp']->query_vars['rest_route'] )
		? $GLOBALS['wp']->query_vars['rest_route']
		: '';

	if ( ! is_string( $route ) || '' === $route ) {
		return false;
	}

	return false !== strpos( $route, '/block-renderer/' );
}

/**
 * build/index.asset.php から依存と版を読む。
 *
 * @return array|null dependencies と version。読めなければnull。
 */
function yuiamijp_hidden_blocks_get_editor_asset() {
	$asset_file = YUIAMIJP_HIDDEN_BLOCKS_PLUGIN_DIR . 'build/index.asset.php';
	if ( ! file_exists( $asset_file ) ) {
		return null;
	}

	$asset = require $asset_file;
	if ( ! is_array( $asset ) ) {
		return null;
	}

	return array(
		'dependencies' => isset( $asset['dependencies'] ) ? $asset['dependencies'] : array(),
		'version'      => isset( $asset['version'] ) ? $asset['version'] : YUIAMIJP_HIDDEN_BLOCKS_VERSION,
	);
}

/**
 * ブロックエディタ用のスクリプトを読み込む。
 */
function yuiamijp_hidden_blocks_enqueue_editor_assets() {
	$asset = yuiamijp_hidden_blocks_get_editor_asset();
	if ( null === $asset ) {
		return;
	}

	wp_enqueue_script(
		'yuiamijp-hidden-blocks-editor',
		YUIAMIJP_HIDDEN_BLOCKS_PLUGIN_URL . 'build/index.js',
		$asset['dependencies'],
		$asset['version'],
		true
	);
	wp_set_script_translations( 'yuiamijp-hidden-blocks-editor', 'yuiamijp-hidden-blocks', YUIAMIJP_HIDDEN_BLOCKS_PLUGIN_DIR . 'languages' );
}
add_action( 'enqueue_block_editor_assets', 'yuiamijp_hidden_blocks_enqueue_editor_assets' );

/**
 * エディタ内の目印のスタイルを読み込む。
 *
 * WordPress 6.3以降、投稿エディタのキャンバスはiframeで描画される。
 * enqueue_block_editor_assets で登録したスタイルはiframeの外側にしか入らないため、
 * ブロックに付けた目印のCSSがまったく効かない。iframeの中まで届くのは
 * enqueue_block_assets なので、スタイルだけそちらで読み込む。
 * このフックはフロントでも発火するが、目印はエディタ専用のためis_admin()で限定する。
 */
function yuiamijp_hidden_blocks_enqueue_editor_styles() {
	if ( ! is_admin() ) {
		return;
	}

	if ( ! file_exists( YUIAMIJP_HIDDEN_BLOCKS_PLUGIN_DIR . 'build/index.css' ) ) {
		return;
	}

	$asset   = yuiamijp_hidden_blocks_get_editor_asset();
	$version = null === $asset ? YUIAMIJP_HIDDEN_BLOCKS_VERSION : $asset['version'];

	wp_enqueue_style(
		'yuiamijp-hidden-blocks-editor',
		YUIAMIJP_HIDDEN_BLOCKS_PLUGIN_URL . 'build/index.css',
		array( 'dashicons' ),
		$version
	);
	// RTLサイトではbuild/index-rtl.css（バッジが左側）に差し替える。
	wp_style_add_data( 'yuiamijp-hidden-blocks-editor', 'rtl', 'replace' );
}
add_action( 'enqueue_block_assets', 'yuiamijp_hidden_blocks_enqueue_editor_styles' );
