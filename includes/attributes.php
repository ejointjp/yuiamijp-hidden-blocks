<?php
/**
 * スケジュール属性のサーバー側登録。
 *
 * WordPress関数に依存しない純粋関数のみを置く（スタンドアロンテスト対象）。
 * register_block_type_args フィルタへの登録は hidden-blocks.php が行う。
 *
 * @package Hidden_Blocks
 */

if ( ! defined( 'ABSPATH' ) && ! defined( 'HIDDEN_BLOCKS_TEST_PLUGIN_DIR' ) ) {
	exit;
}

/**
 * ブロック登録の引数にスケジュール属性2つを足す。
 *
 * 属性名とスキーマは src/index.js の addScheduleAttributes() と対。
 * 同名の属性を既に持つブロックには手を出さない（そのブロック側の定義を優先する）。
 *
 * @param mixed $args register_block_type() の引数。
 * @return mixed 属性を足した引数。配列以外はそのまま返す。
 */
function hidden_blocks_add_schedule_attributes( $args ) {
	if ( ! is_array( $args ) ) {
		return $args;
	}

	if ( ! isset( $args['attributes'] ) || ! is_array( $args['attributes'] ) ) {
		$args['attributes'] = array();
	}

	foreach ( array( 'hiddenBlocksStart', 'hiddenBlocksEnd' ) as $name ) {
		if ( ! array_key_exists( $name, $args['attributes'] ) ) {
			$args['attributes'][ $name ] = array( 'type' => 'string' );
		}
	}

	return $args;
}
