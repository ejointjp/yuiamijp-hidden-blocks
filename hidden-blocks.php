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
 * Domain Path: /languages
 *
 * @package Hidden_Blocks
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

define( 'HIDDEN_BLOCKS_VERSION', '0.1.0' );
define( 'HIDDEN_BLOCKS_PLUGIN_DIR', plugin_dir_path( __FILE__ ) );
define( 'HIDDEN_BLOCKS_PLUGIN_URL', plugin_dir_url( __FILE__ ) );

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
